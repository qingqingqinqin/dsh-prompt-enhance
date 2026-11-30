/**
 * dsh-prompt-enhance — the settings surface.
 *
 * Two things live here, on purpose: the schema the Host turns into this
 * plugin's settings page, and the pure resolver that reads the values an
 * activation was handed. Keeping both free of runtime imports lets the offline
 * harness exercise them without a DSH process.
 */

/** Every config value as a plain value, defaults filled in. */
export const CONFIG_DEFAULTS = {
  enabled: true,
  provider: '',
  model: '',
  maxInputChars: 8000,
  maxOutputChars: 0,
  timeoutMs: 120000,
  trackUsage: true,
  usageInTooltip: true,
  showWhenEmpty: false,
}

/**
 * Build the config schema.
 *
 * Under the 0.1.7+ settings model the schema IS the plugin's settings page:
 * the Host generates one form per profile entry from it, and `volatile()` is
 * what admits a write while keeping the edit on the live path (the value is
 * committed into the field's reference instead of remounting the fiber).
 *
 * Defaults reproduce the shipped behaviour exactly, with one deliberate
 * exception: `maxInputChars` is a limit that did not exist before, so it is set
 * high enough (8000) to leave ordinary drafts untouched.
 *
 * @param z - the schemastery namespace.
 * @returns the schema object the Host expects as `Config`.
 */
export function makeConfig(z) {
  return z.object({
    /** Master switch: false hides the button and refuses calls. */
    enabled: z.boolean().default(true).volatile(),
    /** Provider for the enhancement call; empty means "decide automatically". */
    provider: z.string().default('').volatile(),
    /** Model for the enhancement call; empty follows the session default model. */
    model: z.string().default('').volatile(),
    /** Longest accepted draft, in characters; longer input is refused, not truncated. */
    maxInputChars: z.number().min(1).max(200000).default(8000).volatile(),
    /** Appended length instruction for the result; 0 keeps the ported prompt untouched. */
    maxOutputChars: z.number().min(0).max(8000).default(0).volatile(),
    /** Ceiling for one enhancement call. */
    timeoutMs: z.number().min(5000).max(600000).default(120000).volatile(),
    /** Whether calls are folded into the token ledger. */
    trackUsage: z.boolean().default(true).volatile(),
    /** Whether the button tooltip shows the accumulated totals. */
    usageInTooltip: z.boolean().default(true).volatile(),
    /** Whether the button stays visible with an empty draft. */
    showWhenEmpty: z.boolean().default(false).volatile(),
  })
}

/**
 * Read one config field: the Host may hand over a live reference (`volatile()`)
 * or a plain value (profile patch, test).
 * @param field - the field as received.
 * @returns its current value, or undefined.
 */
export function readField(field) {
  if (field === undefined || field === null) return undefined
  if (typeof field === 'object' && typeof field.get === 'function') return field.get()
  return field
}

/**
 * Resolve the config the Host handed this activation into plain values.
 *
 * Read per request, so a settings save applies to the next click without a
 * remount and without a restart. Out-of-range numbers are clamped here as a
 * second line of defence behind the schema — a hand-edited profile patch can
 * carry anything.
 * @param config - the activation config.
 * @returns `{enabled, provider, model, maxInputChars, maxOutputChars, timeoutMs, trackUsage, usageInTooltip, showWhenEmpty}`.
 */
export function resolveSettings(config) {
  const out = { ...CONFIG_DEFAULTS }
  for (const key of Object.keys(CONFIG_DEFAULTS)) {
    const value = readField(config?.[key])
    if (value === undefined) continue
    const fallback = CONFIG_DEFAULTS[key]
    if (typeof fallback === 'number') {
      const n = Number(value)
      if (Number.isFinite(n)) out[key] = n
    } else if (typeof fallback === 'boolean') {
      if (typeof value === 'boolean') out[key] = value
    } else if (typeof value === 'string') {
      out[key] = value
    }
  }
  out.maxInputChars = Math.min(200000, Math.max(1, Math.round(out.maxInputChars)))
  out.maxOutputChars = Math.min(8000, Math.max(0, Math.round(out.maxOutputChars)))
  out.timeoutMs = Math.min(600000, Math.max(5000, Math.round(out.timeoutMs)))
  out.provider = out.provider.trim()
  out.model = out.model.trim()
  return out
}