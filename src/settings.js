/**
 * The Host-side half of this plugin's settings page.
 *
 * The page itself lives in the browser (`./client.js`), and it needs three
 * things this module supplies: *where* the editable document is, *what* it
 * currently holds, and *how* to write a change back through the Host settings
 * service (which persists into the active profile's Cordis patch).
 *
 * Finding the document is the subtle part. The Host keys a settings document by
 * profile entry id, and that id belongs to whoever mounted the entry — a bundle
 * patch, a hand-written line, a rename — not to this package. So the document is
 * located by the field set it carries, which the schema here owns.
 */

/** Keys this plugin exposes as editable settings, in page order. */
export const SETTING_KEYS = [
  'enabled',
  'provider',
  'model',
  'maxInputChars',
  'maxOutputChars',
  'timeoutMs',
  'trackUsage',
  'usageInTooltip',
  'showWhenEmpty',
]

/** A field every settings document of this plugin carries, used as its marker. */
const MARKER = 'usageInTooltip'

/**
 * The Host settings service, when the deployment composes it. It is what turns
 * an edit into a line in the profile patch, so a page without it can only show
 * values, not store them.
 * @param ctx - the plugin context.
 * @returns the service, or undefined when this composition has none.
 */
export function settingsService(ctx) {
  try {
    return ctx.get?.('settings')
  } catch {
    return undefined
  }
}

/**
 * This plugin's own settings document, found by its field set.
 * @param settings - the Host settings service.
 * @param fallbackId - entry id used when nothing carries the marker.
 * @returns the descriptor row for this plugin, or undefined.
 */
export function ownSettingsRow(settings, fallbackId) {
  const rows = settings.describe()
  const bySchema = rows.find((row) => row?.schema?.dict !== undefined && Object.hasOwn(row.schema.dict, MARKER))
  if (bySchema !== undefined) return bySchema
  const byValue = rows.find((row) => row?.value !== undefined && Object.hasOwn(row.value, MARKER))
  if (byValue !== undefined) return byValue
  return fallbackId === undefined ? undefined : rows.find((row) => row?.ns === fallbackId)
}

/**
 * Settings payload a client page renders: the live values, the schema the Host
 * derived from `Config`, and the revision a write has to quote.
 * @param settings - the Host settings service.
 * @param fallbackId - entry id used when nothing carries the marker.
 * @returns the page payload, or a reason the page cannot edit anything.
 */
export function describeSettings(settings, fallbackId) {
  const row = ownSettingsRow(settings, fallbackId)
  if (row === undefined) return { available: false, reason: 'no_configurable_entry' }
  return {
    available: true,
    ns: row.ns,
    revision: row.revision,
    value: row.value,
    base: row.base,
    schema: row.schema,
  }
}

/**
 * Keep only known keys and the shapes the schema accepts, so a malformed body
 * reaches the schema as a schema error rather than as a corrupt patch.
 * @param body - the parsed request body (`{ values }` or the values alone).
 * @returns the patch to merge.
 */
export function settingsPatch(body) {
  const source = body !== null && typeof body === 'object' && Object.hasOwn(body, 'values') ? body.values : body
  if (source === null || typeof source !== 'object') throw new Error('values must be an object')
  const patch = {}
  for (const key of SETTING_KEYS) {
    if (!Object.hasOwn(source, key)) continue
    const value = source[key]
    if (typeof value === 'boolean' || typeof value === 'string') patch[key] = value
    else if (typeof value === 'number' && Number.isFinite(value)) patch[key] = value
    else if (value === null) patch[key] = ''
    else throw new Error(`unsupported value for ${key}`)
  }
  if (Object.keys(patch).length === 0) throw new Error('no known settings in the request')
  return patch
}

/**
 * Whether a thrown write failed only because the document moved on.
 * @param error - whatever the settings service threw.
 * @returns true for a revision conflict.
 */
export function isConflict(error) {
  const message = error instanceof Error ? error.message : String(error)
  return error?.name === 'SettingsConflictError' || /changed since it was read/.test(message)
}