/**
 * Where an enhancement call goes: turning the two settings fields into one
 * provider/model route. Pure on purpose — every branch is exercised by
 * `tools/host-selftest.mjs` without a DSH process.
 */

/** Provider ids as plain strings; `listProviders()` reports objects, not names. */
function providerIds(ctx) {
  const entries = ctx.llm.listProviders()
  const ids = []
  for (const entry of Array.isArray(entries) ? entries : []) {
    const id = typeof entry === 'string' ? entry : entry?.id
    if (typeof id === 'string' && id.length > 0) ids.push(id)
  }
  return ids
}

/**
 * The model the session itself is running on, when the host exposes it.
 * @param ctx - host plugin context.
 * @returns `{provider, model}` or undefined.
 */
function currentSelection(ctx) {
  try {
    const selection = ctx.get('agentDefaultModel')?.currentSelection?.()
    if (selection === undefined || selection === null) return undefined
    const { provider, model } = selection
    if (typeof provider !== 'string' || provider.length === 0) return undefined
    if (typeof model !== 'string' || model.length === 0) return undefined
    return { provider, model }
  } catch {
    return undefined
  }
}

/**
 * Find the provider offering a model id.
 *
 * Three passes, cheapest first:
 * 1. the session's own selection — the common case when the user types the
 *    model id they are already using;
 * 2. `listModels()`, which adapters with discovery fill in;
 * 3. `resolveModelInfo()`, which validates against the adapter's real model
 *    table even when discovery is absent (this deployment's adapters are of
 *    exactly that kind).
 * @param ctx - host plugin context.
 * @param model - model id as configured.
 * @returns the provider name, or undefined.
 */
async function findProviderForModel(ctx, model) {
  const selection = currentSelection(ctx)
  if (selection !== undefined && selection.model === model) return selection.provider
  const ids = providerIds(ctx)
  for (const provider of ids) {
    try {
      const models = await ctx.llm.listModels(provider)
      if (Array.isArray(models) && models.some(entry => entry?.id === model)) return provider
    } catch {
      // An adapter that cannot list simply contributes no match.
    }
  }
  for (const provider of ids) {
    try {
      const info = await ctx.llm.resolveModelInfo(provider, model)
      if (info !== undefined && info !== null) return provider
    } catch {
      // This provider does not know the model; try the next one.
    }
  }
  return undefined
}

/**
 * Resolve the provider/model route an enhancement call should use.
 *
 * Rules, in order:
 * 1. `provider` + `model` both configured → that pair, verbatim.
 * 2. Only `model` configured → the provider that can serve it (session
 *    selection, then discovery, then model-info validation). Unresolvable is an
 *    error, never a silent substitution: the user named a model and deserves to
 *    hear that it is unavailable.
 * 3. Only `provider` configured → its first advertised model; for the session's
 *    own provider, the session's model.
 * 4. Nothing configured → `agentDefaultModel.currentSelection()`, i.e. the
 *    model the session is actually running on.
 * 5. Still nothing → the first model any provider advertises.
 * @param ctx - host plugin context.
 * @param settings - resolved settings.
 * @returns `{provider, model, source}` or `{error}`; `source` is one of
 *   `config` (both pinned), `model` (model pinned, provider derived),
 *   `provider` (provider pinned, model derived), `session` (followed the
 *   session), `fallback` (last resort).
 */
export async function resolveTarget(ctx, settings) {
  const { provider, model } = settings
  if (provider.length > 0 && model.length > 0) return { provider, model, source: 'config' }
  if (model.length > 0) {
    const found = await findProviderForModel(ctx, model)
    if (found === undefined) return { error: `model "${model}" is not offered by any provider` }
    return { provider: found, model, source: 'model' }
  }
  if (provider.length > 0) {
    try {
      const models = await ctx.llm.listModels(provider)
      const first = Array.isArray(models) ? models[0]?.id : undefined
      if (typeof first === 'string' && first.length > 0) return { provider, model: first, source: 'provider' }
    } catch {
      // Fall through to the session's own model.
    }
    const selection = currentSelection(ctx)
    if (selection !== undefined && selection.provider === provider) {
      return { provider, model: selection.model, source: 'provider' }
    }
    return { error: `provider "${provider}" advertises no model; set a model as well` }
  }
  const selection = currentSelection(ctx)
  if (selection !== undefined) return { provider: selection.provider, model: selection.model, source: 'session' }
  for (const candidate of providerIds(ctx)) {
    try {
      const models = await ctx.llm.listModels(candidate)
      const first = Array.isArray(models) ? models[0]?.id : undefined
      if (typeof first === 'string' && first.length > 0) return { provider: candidate, model: first, source: 'fallback' }
    } catch {
      // An adapter that cannot list leaves no fallback route.
    }
  }
  return { error: 'no provider/model available' }
}

/**
 * Reject a provider/model pair that this deployment cannot route.
 * `provider` must be one of the reported ids; `model` must belong to the
 * provider in effect (the patch's own, or the one already configured). Only
 * the keys in `patch` are judged, so an unrelated save is never blocked by an
 * older value.
 * @param patch - the values being written.
 * @param merged - the configuration after the patch.
 * @param providers - reported catalogue.
 * @returns `{code, message}` for the first violation, otherwise undefined.
 */
export function validateTarget(patch, merged, providers) {
  if (providers.length === 0) return undefined
  const providerInPatch = Object.hasOwn(patch, 'provider')
  const modelInPatch = Object.hasOwn(patch, 'model')
  const provider = typeof merged.provider === 'string' ? merged.provider.trim() : ''
  const model = typeof merged.model === 'string' ? merged.model.trim() : ''
  if (providerInPatch && provider.length > 0 && !providers.some(entry => entry.id === provider)) {
    return {
      code: 'unknown_provider',
      value: provider,
      message: `unknown provider "${provider}"; available: ${providers.map(entry => entry.id).join(', ')}`,
    }
  }
  if (modelInPatch && model.length > 0) {
    const scope = provider.length > 0 ? providers.filter(entry => entry.id === provider) : providers
    const ids = new Set(scope.flatMap(entry => entry.models.map(item => item.id)))
    const discovered = scope.some(entry => entry.merged !== true)
    if (discovered && ids.size > 0 && !ids.has(model)) {
      const where = provider.length > 0 ? `provider "${provider}"` : 'this deployment'
      return {
        code: 'unknown_model',
        value: model,
        soft: true,
        message: `unknown model "${model}" for ${where}; available: ${[...ids].join(', ')}`,
      }
    }
  }
  return undefined
}
