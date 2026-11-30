/**
 * Offline harness for the host half's pure pieces: the settings schema, the
 * resolver that reads it, and the token ledger. No DSH process, no provider —
 * `lib/index.js` itself is left out because importing it pulls in the Host's
 * schemastery at module scope.
 *
 * Run: node tools/host-selftest.mjs
 */

import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CONFIG_DEFAULTS, makeConfig, resolveSettings } from '../lib/config.js'
import { emptyLedger, readLedger, recordUsage, resetUsage, summarize, usageFilePath } from '../lib/usage.js'
import { describeSettings, isConflict, ownSettingsRow, settingsPatch, settingsService, SETTING_KEYS } from '../lib/settings.js'
import { resolveTarget, validateTarget } from '../lib/target.js'

// --- schema shape ------------------------------------------------------------
/** A schemastery stand-in that records what the schema asked for. */
function shimZ() {
  const field = (kind) => {
    const record = { kind }
    const api = {
      default(value) { record.default = value; return api },
      min(value) { record.min = value; return api },
      max(value) { record.max = value; return api },
      volatile() { record.volatile = true; return api },
    }
    api.record = record
    return api
  }
  return {
    boolean: () => field('boolean'),
    number: () => field('number'),
    string: () => field('string'),
    object: (shape) => ({ kind: 'object', shape }),
  }
}

const schema = makeConfig(shimZ())
assert.equal(schema.kind, 'object')
const fields = schema.shape
assert.deepEqual(Object.keys(fields).sort(), Object.keys(CONFIG_DEFAULTS).sort(), 'schema covers every default')

for (const [key, entry] of Object.entries(fields)) {
  assert.equal(entry.record.volatile, true, `${key} is volatile, so a settings save stays on the live path`)
  assert.deepEqual(entry.record.default, CONFIG_DEFAULTS[key], `${key} defaults to the shipped behaviour`)
}
assert.equal(fields.enabled.record.kind, 'boolean')
assert.equal(fields.provider.record.kind, 'string')
assert.equal(fields.model.record.kind, 'string')
assert.equal(fields.maxInputChars.record.kind, 'number')
assert.deepEqual([fields.maxInputChars.record.min, fields.maxInputChars.record.max], [1, 200000])
assert.deepEqual([fields.maxOutputChars.record.min, fields.maxOutputChars.record.max], [0, 8000])
assert.deepEqual([fields.timeoutMs.record.min, fields.timeoutMs.record.max], [5000, 600000])

// --- resolver ----------------------------------------------------------------
const defaults = resolveSettings(undefined)
assert.deepEqual(defaults, CONFIG_DEFAULTS, 'an activation with no config behaves exactly like before')

const live = resolveSettings({
  enabled: { get: () => false },
  provider: { get: () => ' aliyun ' },
  model: { get: () => ' qwen-max ' },
  maxInputChars: { get: () => 1234 },
  maxOutputChars: { get: () => 300 },
  timeoutMs: { get: () => 9000 },
  trackUsage: { get: () => false },
  usageInTooltip: { get: () => false },
  showWhenEmpty: { get: () => true },
})
assert.equal(live.enabled, false)
assert.equal(live.provider, 'aliyun', 'provider is trimmed')
assert.equal(live.model, 'qwen-max', 'model is trimmed')
assert.equal(live.maxInputChars, 1234)
assert.equal(live.maxOutputChars, 300)
assert.equal(live.timeoutMs, 9000)
assert.equal(live.trackUsage, false)
assert.equal(live.usageInTooltip, false)
assert.equal(live.showWhenEmpty, true)

const clamped = resolveSettings({ maxInputChars: 0, maxOutputChars: 999999, timeoutMs: 10 })
assert.equal(clamped.maxInputChars, 1, 'a hand-edited patch cannot go below the minimum')
assert.equal(clamped.maxOutputChars, 8000, 'nor above the maximum')
assert.equal(clamped.timeoutMs, 5000)

const junk = resolveSettings({ enabled: 'yes', maxInputChars: 'abc', maxOutputChars: null, model: 42 })
assert.equal(junk.enabled, true, 'a non-boolean falls back to the default')
assert.equal(junk.maxInputChars, 8000, 'a non-number falls back to the default')
assert.equal(junk.maxOutputChars, 0)
assert.equal(junk.model, '', 'a non-string falls back to the default')

// --- target resolution -------------------------------------------------------
// A host stub shaped like this deployment: providers report metadata objects,
// discovery returns nothing, and only the adapter's own model table knows a
// model id.
const ADVERTISED = { aliyun: ['deepseek-v4.1-flash-1017'], beichen: ['gpt-6.1-terra'] }
function fakeCtx(selection) {
  return {
    get: (service) => service === 'agentDefaultModel' && selection !== undefined
      ? { currentSelection: () => selection }
      : undefined,
    llm: {
      listProviders: () => Object.keys(ADVERTISED).map(id => ({ id, displayName: id })),
      listModels: async () => [],
      resolveModelInfo: async (provider, model) => {
        if (ADVERTISED[provider]?.includes(model) === true) return { provider, model }
        throw new Error('UNKNOWN_MODEL')
      },
    },
  }
}
const empty = resolveSettings(undefined)
const selection = { provider: 'aliyun', model: 'deepseek-v4.1-flash-1017' }

assert.deepEqual(await resolveTarget(fakeCtx(selection), { ...empty, provider: 'beichen', model: 'gpt-6.1-terra' }),
  { provider: 'beichen', model: 'gpt-6.1-terra', source: 'config' }, 'both pinned are used verbatim')
assert.deepEqual(await resolveTarget(fakeCtx(selection), { ...empty, model: 'gpt-6.1-terra' }),
  { provider: 'beichen', model: 'gpt-6.1-terra', source: 'model' }, 'a pinned model finds its provider')
assert.deepEqual(await resolveTarget(fakeCtx(undefined), { ...empty, model: 'deepseek-v4.1-flash-1017' }),
  { provider: 'aliyun', model: 'deepseek-v4.1-flash-1017', source: 'model' }, 'without a session selection the model table still decides')
assert.ok('error' in await resolveTarget(fakeCtx(selection), { ...empty, model: 'nope' }), 'an unknown model is an error, not a substitution')
assert.deepEqual(await resolveTarget(fakeCtx(selection), { ...empty, provider: 'aliyun' }),
  { provider: 'aliyun', model: 'deepseek-v4.1-flash-1017', source: 'provider' }, 'a pinned provider borrows the session model')
assert.ok('error' in await resolveTarget(fakeCtx(selection), { ...empty, provider: 'beichen' }), 'a provider with no list and no session match cannot guess a model')
assert.deepEqual(await resolveTarget(fakeCtx(selection), empty),
  { provider: 'aliyun', model: 'deepseek-v4.1-flash-1017', source: 'session' }, 'nothing pinned follows the session')

// --- ledger ------------------------------------------------------------------
const dir = await mkdtemp(join(tmpdir(), 'dsh-pe-'))
const path = join(dir, 'usage.json')
try {
  assert.equal(usageFilePath({ DSH_HOME: dir }, dir), join(dir, 'prompt-enhance', 'usage.json'))

  const empty = await readLedger(path)
  assert.deepEqual(empty.totals, emptyLedger().totals, 'a missing file reads as an empty ledger')

  const first = await recordUsage({ provider: 'aliyun', model: 'm1', inputChars: 12, outputChars: 40, inputTokens: 100, outputTokens: 60, ok: true }, path)
  const second = await recordUsage({ provider: 'aliyun', model: 'm1', inputChars: 8, outputChars: 30, inputTokens: 50, outputTokens: 20, ok: true }, path)
  assert.equal(second.totals.calls, 2)
  assert.equal(second.totals.inputTokens, 150)
  assert.equal(second.totals.outputTokens, 80)
  assert.equal(second.byModel['aliyun/m1'].calls, 2)
  assert.equal(first.recent.length, 1)

  await recordUsage({ provider: 'aliyun', model: 'm1', inputTokens: 0, outputTokens: 0, ok: false, code: 'LLM_ERROR' }, path)
  const afterFailure = await readLedger(path)
  assert.equal(afterFailure.totals.calls, 3, 'a failed call still counts as an attempt')
  assert.equal(afterFailure.totals.failures, 1)
  assert.equal(afterFailure.recent.at(-1).ok, false)

  const summary = summarize(afterFailure)
  assert.equal(summary.calls, 3)
  assert.equal(summary.inputTokens, 150)
  assert.equal(summary.outputTokens, 80)
  assert.equal(summary.byModel['aliyun/m1'].outputTokens, 80)
  assert.equal(Object.hasOwn(summary, 'recent'), false, 'the public view omits per-call history')

  const onDisk = JSON.parse(await readFile(path, 'utf8'))
  assert.equal(onDisk.totals.calls, 3, 'totals are persisted, not just in memory')

  const cleared = await resetUsage(path)
  assert.equal(cleared.totals.calls, 0)
  assert.equal((await readLedger(path)).totals.inputTokens, 0)

  await recordUsage({ provider: 'p', model: 'm', inputTokens: 5, outputTokens: 5, ok: true }, path)
  assert.equal((await readLedger(path)).totals.calls, 1, 'recording resumes after a reset')
} finally {
  await rm(dir, { recursive: true, force: true })
}

// --- settings document lookup ------------------------------------------------
{
  const rows = [
    { ns: 'ui-settings', value: { enabled: true }, schema: { dict: { enabled: {} } } },
    {
      ns: 'some-renamed-entry',
      revision: 7,
      value: { enabled: true, usageInTooltip: true },
      base: {},
      schema: { dict: { enabled: {}, usageInTooltip: {} } },
    },
  ]
  const settings = { describe: () => rows }

  assert.equal(ownSettingsRow(settings).ns, 'some-renamed-entry', 'the document is found by its field set, not its id')
  assert.equal(ownSettingsRow({ describe: () => [] }, 'prompt-enhance'), undefined, 'no document, no row')

  const described = describeSettings(settings, 'prompt-enhance')
  assert.equal(described.available, true)
  assert.equal(described.ns, 'some-renamed-entry')
  assert.equal(described.revision, 7, 'the revision travels to the page')
  assert.deepEqual(describeSettings({ describe: () => [] }, 'prompt-enhance'), {
    available: false,
    reason: 'no_configurable_entry',
  })

  const service = settingsService({ get: (key) => key === 'settings' ? settings : undefined })
  assert.equal(service, settings)
  assert.equal(settingsService({ get: () => { throw new Error('not composed') } }), undefined)
  assert.equal(settingsService({}), undefined)

  assert.deepEqual(SETTING_KEYS.length, 9)
  assert.deepEqual(settingsPatch({ values: { enabled: false, model: '', maxInputChars: 4000 } }), {
    enabled: false,
    model: '',
    maxInputChars: 4000,
  }, 'known keys pass, unknown ones are dropped')
  assert.deepEqual(settingsPatch({ showWhenEmpty: true }), { showWhenEmpty: true }, 'a bare values object also works')
  assert.throws(() => settingsPatch({ values: { nope: 1 } }), /no known settings/)
  assert.throws(() => settingsPatch({ values: { enabled: {} } }), /unsupported value/)
  assert.throws(() => settingsPatch({ values: null }), /must be an object/)
  assert.throws(() => settingsPatch({ values: { model: Number.NaN } }), /unsupported value/)

  const conflict = Object.assign(new Error('settings namespace "x" changed since it was read (expected revision 1, now 2)'), { name: 'SettingsConflictError' })
  assert.equal(isConflict(conflict), true)
  assert.equal(isConflict(new Error('Config field "x" is not volatile')), false)
}

// --- provider/model validation -----------------------------------------------
{
  const providers = [
    { id: 'aliyun', models: [{ id: 'deepseek-v4.1-flash-1017', name: 'Flash' }] },
    { id: 'other', models: [] },
  ]
  assert.equal(validateTarget({ provider: 'aliyun' }, { provider: 'aliyun', model: '' }, providers), undefined, 'a reported provider passes')
  assert.equal(validateTarget({ model: 'deepseek-v4.1-flash-1017' }, { provider: 'aliyun', model: 'deepseek-v4.1-flash-1017' }, providers), undefined, 'a reported model passes')
  const badProvider = validateTarget({ provider: 'nope' }, { provider: 'nope', model: '' }, providers)
  assert.equal(badProvider?.code, 'unknown_provider')
  assert.equal(badProvider?.value, 'nope', 'the offending value travels back for local wording')
  const badModel = validateTarget({ model: 'gpt-9' }, { provider: 'aliyun', model: 'gpt-9' }, providers)
  assert.equal(badModel?.code, 'unknown_model')
  assert.equal(badModel?.value, 'gpt-9')
  assert.equal(badModel?.soft, true, 'a model the catalogue cannot confirm is only a warning')
  assert.equal(validateTarget({ model: 'anything' }, { provider: 'other', model: 'anything' }, providers), undefined, 'a provider with no catalogue cannot reject a model')
  assert.equal(validateTarget({ maxInputChars: 5000 }, { provider: 'nope', model: '' }, providers), undefined, 'an unrelated save is never blocked')
  assert.equal(validateTarget({ provider: 'nope' }, { provider: '' }, []), undefined, 'no reported providers means no validation')
  const sessionOnly = [{ id: 'aliyun', models: [{ id: 'deepseek-v4.1-flash-1017', name: 'x' }], merged: true }]
  assert.equal(validateTarget({ model: 'some-other-model' }, { provider: 'aliyun', model: 'some-other-model' }, sessionOnly), undefined, 'a merged provider has no catalogue, so any model name passes')
}

console.log('host-selftest: ok — schema defaults/volatility, resolver clamping, target rules, ledger totals, failures, reset, target validation')