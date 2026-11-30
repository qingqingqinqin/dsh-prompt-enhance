/**
 * dsh-prompt-enhance — host half.
 *
 * Serves the loopback-only routes behind the composer's "增强提示词" button:
 * one call that turns a raw draft into a better-engineered prompt, one that
 * reports the live settings + accumulated token totals, and one that clears
 * the totals.
 *
 * The instructions are WorkBuddy's own: the port keeps the product's system
 * prompt and user template verbatim (see `./prompts.js`, extracted from the
 * original Electron bundle), so the same draft produces the same kind of
 * rewrite it does there.
 *
 * The model call goes through `ctx.llm.stream()` — the only supported path
 * into provider adapters. Which provider/model it uses is configuration: an
 * explicit pair, an explicit model found on some provider, or the deployment's
 * current default model (see {@link resolveTarget}).
 *
 * Every field of {@link Config} is `volatile()`: the Host derives this plugin's
 * settings page from the schema, and a save commits the new value into the
 * field's reference without remounting this fiber, so the route registrations
 * and the ledger survive an edit. Values are read per request, which is what
 * makes "改变即生效" true for the next click.
 */

import z from '@deepseek-ai/schemastery'
import { makeConfig, resolveSettings } from './config.js'
import { ENHANCE_SYSTEM_PROMPT, renderEnhancePrompt, stripWrappingQuotes } from './prompts.js'
import { readLedger, recordUsage, resetUsage, summarize } from './usage.js'
import { describeSettings, isConflict, ownSettingsRow, settingsPatch, settingsService } from './settings.js'
import { resolveTarget, validateTarget } from './target.js'

/** Stable cordis plugin name. */
export const name = 'prompt-enhance'

/** Services the routes need: the web listener and the model-call service. */
export const inject = ['webServer', 'llm']

/**
 * Plugin config. Under the 0.1.7+ settings model this schema IS the plugin's
 * settings page: the Host generates one form per profile entry from it, and
 * `volatile()` is what admits a write while keeping the edit on the live path.
 */
export const Config = makeConfig(z)

export { resolveSettings }

/** The enhancement route. */
export const ROUTE_PATH = '/api/dsh-prompt-enhance/enhance'

/** Poll route for one running enhancement: the job id rides the path, never a query. */
export const STATUS_PATH = '/api/dsh-prompt-enhance/enhance-status'

/** The live settings + usage totals route. */
export const STATE_PATH = '/api/dsh-prompt-enhance/state'

/** The usage reset route. */
export const USAGE_RESET_PATH = '/api/dsh-prompt-enhance/usage/reset'

/** The settings read/write route behind this plugin's settings page. */
export const SETTINGS_PATH = '/api/dsh-prompt-enhance/settings'

/** Re-exported so tests and the page share one list. */
export { SETTING_KEYS } from './settings.js'

/** Largest accepted request body (a draft, not a transcript). */
const MAX_BODY_BYTES = 256 * 1024

/**
 * Whether a request comes from this machine. The route spends the user's
 * model quota, so a LAN-exposed dsh web deployment must not serve it.
 * @param req - the incoming request.
 * @returns true for a loopback peer.
 */
function isLoopbackRequest(req) {
  const address = req.socket?.remoteAddress ?? ''
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1'
}

/**
 * Read and parse a JSON request body.
 * @param req - the incoming request.
 * @returns the parsed body, or undefined when it is missing or unparsable.
 */
async function readJsonBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw new Error('body too large')
    chunks.push(chunk)
  }
  if (size === 0) return undefined
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    return undefined
  }
}

/**
 * Write one JSON response.
 * @param res - the response to fill.
 * @param status - HTTP status code.
 * @param payload - JSON-serializable body.
 */
function writeJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
  })
  res.end(body)
}

/**
 * Run one enhancement call.
 * @param ctx - host plugin context.
 * @param target - provider/model route.
 * @param text - the user's draft.
 * @param settings - resolved settings (timeout and optional length ceiling).
 * @returns `{text, usage}`: the enhanced prompt (unquoted, trimmed) and the provider's usage numbers.
 * @throws when the model call fails or returns nothing usable.
 */
async function enhance(ctx, target, text, settings) {
  /** Streamed text per block index; the block-end text is the fallback. */
  const deltas = new Map()
  const finals = new Map()
  let finish
  let usage
  const system = settings.maxOutputChars > 0
    ? `${ENHANCE_SYSTEM_PROMPT}\n\nKeep the enhanced prompt under ${settings.maxOutputChars} characters.`
    : ENHANCE_SYSTEM_PROMPT
  const controller = new AbortController()
  const timer = setTimeout(() => { controller.abort() }, settings.timeoutMs)
  try {
    for await (const chunk of ctx.llm.stream({
      provider: target.provider,
      model: target.model,
      messages: [
        { role: 'system', content: [{ type: 'text', text: system }] },
        { role: 'user', content: [{ type: 'text', text: renderEnhancePrompt(text) }] },
      ],
      purpose: 'prompt-enhance',
      signal: controller.signal,
    })) {
      switch (chunk.type) {
        case 'text-delta': {
          const index = typeof chunk.index === 'number' ? chunk.index : 0
          deltas.set(index, (deltas.get(index) ?? '') + (typeof chunk.text === 'string' ? chunk.text : ''))
          break
        }
        case 'block-end': {
          const block = chunk.block
          if (block?.type === 'text' && typeof block.text === 'string') {
            const index = typeof chunk.index === 'number' ? chunk.index : 0
            finals.set(index, block.text)
          }
          break
        }
        case 'usage': usage = chunk.usage
        break
        case 'finish': finish = chunk.reason
        break
        default: break
      }
    }
  } finally {
    clearTimeout(timer)
  }
  if (finish?.kind === 'error' || finish?.kind === 'aborted') {
    const failure = finish.failure ?? {}
    const error = new Error(typeof failure.message === 'string' ? failure.message : 'enhancement failed')
    error.code = typeof failure.code === 'string' ? failure.code : 'LLM_ERROR'
    throw error
  }
  const indexes = [...new Set([...deltas.keys(), ...finals.keys()])].sort((a, b) => a - b)
  const raw = indexes
    .map(index => {
      const streamed = deltas.get(index)
      return streamed !== undefined && streamed.length > 0 ? streamed : (finals.get(index) ?? '')
    })
    .join('\\n')
  const cleaned = stripWrappingQuotes(raw)
  if (cleaned.length === 0) {
    const error = new Error('the model returned no text')
    error.code = 'EMPTY_RESULT'
    throw error
  }
  return {
    text: cleaned,
    usage: {
      inputTokens: Math.max(0, Math.round(Number(usage?.inputTokens) || 0)),
      outputTokens: Math.max(0, Math.round(Number(usage?.outputTokens) || 0)),
    },
  }
}

/**
 * The providers and models this deployment can actually route a call to.
 * @param ctx - host plugin context.
 * @returns `[{id, models: [{id, name}]}]`; an adapter that fails to list models
 *          still appears, with an empty list, so the page can name it.
 */
async function reportedModels(ctx) {
  const providers = []
  let list
  try {
    list = ctx.llm.listProviders()
  } catch {
    return providers
  }
  for (const entry of Array.isArray(list) ? list : []) {
    const id = typeof entry === 'string' ? entry : entry?.id
    if (typeof id !== 'string' || id.length === 0) continue
    const models = []
    try {
      for (const model of (await ctx.llm.listModels(id)) ?? []) {
        const modelId = typeof model === 'string' ? model : model?.id
        if (typeof modelId === 'string' && modelId.length > 0) {
          models.push({ id: modelId, name: typeof model?.name === 'string' ? model.name : modelId })
        }
      }
    } catch {
      // A provider whose catalogue cannot be listed is still a legal answer.
    }
    providers.push({ id, models })
  }
  // A provider without model discovery still works: the session's own pair is
  // a legal answer, so it joins the list instead of being reported as unknown.
  const inUse = sessionTarget(ctx)
  if (inUse !== undefined && !providers.some(entry => entry.id === inUse.provider)) {
    providers.push({
      id: inUse.provider,
      models: [{ id: inUse.model, name: inUse.model }],
      // Its catalogue is unknown: only the session's own model is visible here,
      // so a model name must not be rejected on this list's evidence.
      merged: true,
    })
  }
  return providers
}

/**
 * The provider/model the next call would use with an empty configuration.
 * @param ctx - host plugin context.
 * @returns `{provider, model}` when the deployment's default model is known.
 */
function sessionTarget(ctx) {
  try {
    const selection = ctx.get('agentDefaultModel')?.currentSelection?.()
    if (typeof selection?.provider === 'string' && typeof selection?.model === 'string') {
      return { provider: selection.provider, model: selection.model }
    }
  } catch {
    // No default-model service: the page simply omits the session line.
  }
  return undefined
}

/**
 * Mount the enhance, state and usage-reset routes.
 * @param ctx - host plugin context carrying webServer and llm.
 * @param config - the activation config (fields may be live references).
 */
export function apply(ctx, config) {
  const guard = (req, res, method) => {
    if (!isLoopbackRequest(req)) {
      writeJson(res, 403, { ok: false, code: 'forbidden', message: 'loopback-only route' })
      return false
    }
    if (req.method !== method) {
      writeJson(res, 405, { ok: false, code: 'method_not_allowed', message: `method not allowed: ${req.method}` })
      return false
    }
    return true
  }

  // Traffic probe. The browser cannot tell us whether a click's POST left
  // the page, so the Host counts what actually arrived: `requests` rises even
  // when the model call later fails or is aborted, `inflight` shows a call
  // still running, and `lastCode` is the outcome of the most recent one.
  const probe = { requests: 0, state: 0, inflight: 0, lastCode: '' }

  // One enhancement is a job, not a long-held response: the browser's request
  // returns the job id at once and the page polls for the answer. A response
  // that stays open for the length of a model call is exactly what a busy
  // same-origin page drops.
  const jobs = new Map()
  const JOB_TTL_MS = 10 * 60 * 1000
  let jobSeq = 0
  const pruneJobs = () => {
    const cutoff = Date.now() - JOB_TTL_MS
    for (const [id, entry] of jobs) if (entry.at < cutoff) jobs.delete(id)
  }

  const enhanceRoute = {
    kind: 'exact',
    path: ROUTE_PATH,
    handler: async (req, res) => {
      // GET with `?text=` is the fallback transport: some in-page HTTP layers
      // drop cross-plugin POSTs, while a plain same-origin GET always lands.
      if (!isLoopbackRequest(req)) {
        writeJson(res, 403, { ok: false, code: 'forbidden', message: 'loopback-only route' })
        return
      }
      if (req.method !== 'POST' && req.method !== 'GET') {
        writeJson(res, 405, { ok: false, code: 'method_not_allowed', message: `method not allowed: ${req.method}` })
        return
      }
      probe.requests += 1
      pruneJobs()
      await serveEnhance(req, res)
    },
  }

  /** The enhance body, split out so the probe brackets every exit path. */
  const serveEnhance = async (req, res, pathText) => {
      let body
      if (typeof pathText === 'string') {
        body = { text: pathText }
      } else if (req.method === 'GET') {
        // The draft arrives base64url-encoded in `?text=`, next to the job id the
        // page chose. Every browser call has to stay on an exact route with a
        // query: a path segment or a custom header never reaches the handler.
        const query = new URL(req.url ?? '/', 'http://127.0.0.1').searchParams
        const packed = query.get('text') ?? ''
        body = { text: unpackDraft(packed) }
      } else {
        try {
          body = await readJsonBody(req)
        } catch {
          writeJson(res, 413, { ok: false, code: 'body_too_large', message: 'request body too large' })
          return
        }
      }
      const settings = resolveSettings(config)
      if (!settings.enabled) {
        writeJson(res, 409, { ok: false, code: 'disabled', message: 'prompt enhancement is switched off' })
        return
      }
      const text = typeof body?.text === 'string' ? body.text.trim() : ''
      if (text.length === 0) {
        writeJson(res, 400, { ok: false, code: 'empty_input', message: 'empty input' })
        return
      }
      if (text.length > settings.maxInputChars) {
        writeJson(res, 400, {
          ok: false,
          code: 'input_too_long',
          limit: settings.maxInputChars,
          length: text.length,
          message: `input is ${text.length} characters; the limit is ${settings.maxInputChars}`,
        })
        return
      }
      const target = await resolveTarget(ctx, settings)
      if (target.error !== undefined) {
        writeJson(res, 503, { ok: false, code: 'no_model', message: target.error })
        return
      }
      const wanted = typeof body?.job === 'string'
        ? body.job
        : new URL(req.url ?? '/', 'http://127.0.0.1').searchParams.get('job') ?? ''
      const job = /^[A-Za-z0-9_-]{4,64}$/.test(wanted) ? wanted : `j${++jobSeq}`
      jobs.set(job, { state: 'running', at: Date.now() })
      probe.inflight += 1
      void runJob(job, target, text, settings)
      writeJson(res, 200, { ok: true, job, pollMs: 600 })
  }

  /**
   * Run one enhancement to completion and park its answer in the job table.
   * @param job - the id handed to the page.
   * @param target - resolved provider/model.
   * @param text - the draft to enhance.
   * @param settings - the live settings snapshot for this call.
   */
  const runJob = async (job, target, text, settings) => {
    try {
      const result = await enhance(ctx, target, text, settings)
      let totals
      if (settings.trackUsage) {
        try {
          const ledger = await recordUsage({
            provider: target.provider,
            model: target.model,
            inputChars: text.length,
            outputChars: result.text.length,
            inputTokens: result.usage.inputTokens,
            outputTokens: result.usage.outputTokens,
            ok: true,
          })
          totals = summarize(ledger)
        } catch (error) {
          ctx.logger?.warn?.(`prompt-enhance: usage ledger write failed: ${error instanceof Error ? error.message : String(error)}`)
        }
      }
      probe.lastCode = 'ok'
      jobs.set(job, {
        state: 'done',
        at: Date.now(),
        payload: {
          ok: true,
          text: result.text,
          provider: target.provider,
          model: target.model,
          modelSource: target.source,
          usage: result.usage,
          ...(totals === undefined ? {} : { totals }),
        },
      })
    } catch (error) {
      const code = typeof error?.code === 'string' ? error.code : 'unknown'
      const message = error instanceof Error ? error.message : String(error)
      probe.lastCode = code
      ctx.logger?.warn?.(`prompt-enhance: ${code}: ${message}`)
      if (settings.trackUsage) {
        try {
          await recordUsage({
            provider: target.provider,
            model: target.model,
            inputChars: text.length,
            outputChars: 0,
            inputTokens: 0,
            outputTokens: 0,
            ok: false,
            code,
          })
        } catch {
          // The failure being recorded is already the answer; a ledger miss must not mask it.
        }
      }
      jobs.set(job, { state: 'error', at: Date.now(), payload: { ok: false, code, message } })
    } finally {
      probe.inflight -= 1
    }
  }

  const statusRoute = {
    // Exact, with the job id in a POST body. On the app's page a path segment
    // this plugin did not register answers 401 and a query string never gets an
    // answer at all, so a body is the only carrier left.
    kind: 'exact',
    path: STATUS_PATH,
    handler: async (req, res) => {
      if (!guard(req, res, 'POST')) return
      pruneJobs()
      let asked
      try {
        asked = await readJsonBody(req)
      } catch {
        writeJson(res, 413, { ok: false, code: 'body_too_large', message: 'request body too large' })
        return
      }
      const job = typeof asked?.job === 'string' ? asked.job : ''
      const entry = jobs.get(job)
      if (entry === undefined) {
        writeJson(res, 404, { ok: false, code: 'unknown_job', message: 'unknown job id' })
        return
      }
      writeJson(res, 200, entry.state === 'running' ? { ok: true, state: 'running' } : { ok: true, state: entry.state, payload: entry.payload })
    },
  }

  const stateRoute = {
    kind: 'exact',
    path: STATE_PATH,
    handler: async (req, res) => {
      if (!guard(req, res, 'GET')) return
      probe.state += 1
      const settings = resolveSettings(config)
      let usage
      try {
        usage = summarize(await readLedger())
      } catch {
        usage = summarize(undefined)
      }
      writeJson(res, 200, {
        ok: true,
        config: {
          enabled: settings.enabled,
          provider: settings.provider,
          model: settings.model,
          maxInputChars: settings.maxInputChars,
          maxOutputChars: settings.maxOutputChars,
          timeoutMs: settings.timeoutMs,
          trackUsage: settings.trackUsage,
          usageInTooltip: settings.usageInTooltip,
          showWhenEmpty: settings.showWhenEmpty,
        },
        usage,
        probe: { ...probe },
      })
    },
  }

  const resetRoute = {
    kind: 'exact',
    path: USAGE_RESET_PATH,
    handler: async (req, res) => {
      if (!guard(req, res, 'POST')) return
      try {
        const ledger = await resetUsage()
        writeJson(res, 200, { ok: true, usage: summarize(ledger) })
      } catch (error) {
        writeJson(res, 500, { ok: false, code: 'reset_failed', message: error instanceof Error ? error.message : String(error) })
      }
    },
  }

  const settingsRoute = {
    kind: 'exact',
    path: SETTINGS_PATH,
    handler: async (req, res) => {
      if (!isLoopbackRequest(req)) {
        writeJson(res, 403, { ok: false, code: 'forbidden', message: 'loopback-only route' })
        return
      }
      if (req.method !== 'GET' && req.method !== 'POST') {
        writeJson(res, 405, { ok: false, code: 'method_not_allowed', message: `method not allowed: ${req.method}` })
        return
      }
      const service = settingsService(ctx)
      if (service === undefined) {
        writeJson(res, 503, {
          ok: false,
          code: 'settings_unavailable',
          message: 'this deployment does not compose the Host settings service',
        })
        return
      }
      if (req.method === 'GET') {
        try {
          const providers = await reportedModels(ctx)
          writeJson(res, 200, { ok: true, ...describeSettings(service, name), providers, session: sessionTarget(ctx) })
        } catch (error) {
          writeJson(res, 500, {
            ok: false,
            code: 'describe_failed',
            message: error instanceof Error ? error.message : String(error),
          })
        }
        return
      }
      let body
      try {
        body = await readJsonBody(req)
      } catch (error) {
        writeJson(res, 400, {
          ok: false,
          code: 'bad_body',
          message: error instanceof Error ? error.message : String(error),
        })
        return
      }
      let patch
      try {
        patch = settingsPatch(body)
      } catch (error) {
        writeJson(res, 400, {
          ok: false,
          code: 'bad_values',
          message: error instanceof Error ? error.message : String(error),
        })
        return
      }
      const expected = typeof body?.revision === 'number' ? body.revision : undefined
      const row = (() => {
        try {
          return ownSettingsRow(service, name)
        } catch {
          return undefined
        }
      })()
      if (row === undefined) {
        writeJson(res, 503, { ok: false, code: 'no_configurable_entry', message: 'no settings document for this plugin' })
        return
      }
      try {
        const providers = await reportedModels(ctx)
        const problem = validateTarget(patch, { ...(row.value ?? {}), ...patch }, providers)
        // A provider that does not exist is a hard error; a model name the
        // adapter cannot enumerate is a warning, since gateways accept ids they
        // never list.
        if (problem !== undefined && problem.soft !== true) {
          writeJson(res, 400, { ok: false, ...problem })
          return
        }
        await service.update(row.ns, patch, expected)
        writeJson(res, 200, {
          ok: true,
          ...describeSettings(service, name),
          providers,
          session: sessionTarget(ctx),
          ...(problem === undefined ? {} : { warning: problem }),
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        const conflict = isConflict(error)
        writeJson(res, conflict ? 409 : 400, {
          ok: false,
          code: conflict ? 'conflict' : 'write_failed',
          message,
          ...(conflict ? { ...describeSettings(service, name) } : {}),
        })
      }
    },
  }

  ctx.effect(() => ctx.webServer.register(enhanceRoute), 'prompt-enhance: enhance route')
  ctx.effect(() => ctx.webServer.register(statusRoute), 'prompt-enhance: status route')
  ctx.effect(() => ctx.webServer.register(stateRoute), 'prompt-enhance: state route')
  ctx.effect(() => ctx.webServer.register(resetRoute), 'prompt-enhance: usage reset route')
  ctx.effect(() => ctx.webServer.register(settingsRoute), 'prompt-enhance: settings route')
}