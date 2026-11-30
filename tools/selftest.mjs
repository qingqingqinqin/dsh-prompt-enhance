/**
 * Offline harness for the browser half: loads `lib/client.js` through the same
 * `__ModuleLoader__` bootstrap the page uses, with a fake slot registry, a fake
 * composer shell, a stubbed fetch covering both host routes, and checks the
 * settings-driven behaviour (toggle, input limit, usage tooltip).
 *
 * Run: node tools/selftest.mjs
 */

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const source = await readFile(join(here, '..', 'lib', 'client.js'), 'utf8')

/** Captured bootstrap payload. */
let boot

globalThis.window = { __ModuleLoader__: { load: (entry) => { boot = entry } } }
globalThis.document = {
  head: { appendChild() {} },
  getElementById: () => null,
  createElement: () => ({ set textContent(v) {}, id: '' }),
}
Object.defineProperty(globalThis, 'navigator', { value: { language: 'zh-CN' }, configurable: true })

const settle = () => new Promise(resolve => setTimeout(resolve, 20))
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

/** Minimal React shim: enough for createElement and a store subscription. */
const react = {
  createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
  Fragment: Symbol('fragment'),
  useSyncExternalStore: (subscribe, getSnapshot) => {
    subscribe(() => {})
    return getSnapshot()
  },
}

const requireShim = (id) => {
  if (id === 'react') return react
  throw new Error(`unexpected require(${id})`)
}

/**
* Minimal XMLHttpRequest stand-in. The enhance transport rides XHR, so the
* harness routes it through the same stub table as fetch.
*/
class FakeXHR {
  constructor() {
    this.status = 0
    this.responseText = ''
    this.timeout = 0
    this.headers = {}
  }
  open(method, url) {
    this.method = method
    this.url = url
  }
  setRequestHeader(name, value) {
    this.headers[name] = value
  }
  send(body) {
    Promise.resolve(globalThis.fetch(this.url, { method: this.method, body, headers: this.headers }))
      .then(async (response) => {
        this.status = response.status ?? 200
        this.responseText = JSON.stringify(await response.json())
        this.onload?.()
      })
      .catch(() => this.onerror?.())
  }
}
globalThis.XMLHttpRequest = FakeXHR
// The stub must exist before the module body runs: the plugin captures the
// `fetch` it is handed at load time, exactly as it does in the browser.
let enhancePayload = { ok: true, text: '请编写一个可直接运行的网页，包含结构、样式与交互。', totals: { calls: 4, inputTokens: 1500, outputTokens: 900 } }
let stateCalls = 0
let enhanceCalls = 0
let settingsCalls = 0
// Filled from DEFAULT_CONFIG further down, once that table is defined.
const settingsValue = {}
const posted = []
// Answers the status route hands back, in order; each test pushes what its call should return.
const pending = []

globalThis.fetch = async (url, init) => {
  if (url === '/api/dsh-prompt-enhance/state') {
    assert.ok(init.method === undefined || init.method === 'GET')
    stateCalls += 1
    return { ok: true, json: async () => ({ ok: true, config: stateConfig, usage: stateUsage }) }
  }
  if (url === '/api/dsh-prompt-enhance/settings') {
    assert.ok(init.method === undefined || init.method === 'GET')
    settingsCalls += 1
    return {
      ok: true,
      json: async () => ({
        ok: true,
        available: true,
        ns: 'prompt-enhance',
        revision: 3,
        value: settingsValue,
        base: settingsValue,
        providers: [{ id: 'aliyun', models: [{ id: 'deepseek-v4.1-flash-1017', name: 'Flash' }] }],
        session: { provider: 'aliyun', model: 'deepseek-v4.1-flash-1017' },
      }),
    }
  }
  if (url === '/api/dsh-prompt-enhance/enhance') {
    // The draft rides a path segment, base64url-packed.
    assert.equal(init.method, 'POST')
    enhanceCalls += 1
    posted.push(JSON.parse(init.body))
    return { ok: true, json: async () => ({ ok: true, job: 'j1', pollMs: 1 }) }
  }
  if (url === '/api/dsh-prompt-enhance/enhance-status') {
    assert.equal(init.method, 'POST')
    const answer = pending.shift() ?? enhancePayload
    return { ok: true, json: async () => ({ ok: true, state: 'done', payload: answer }) }
  }
  throw new Error(`unexpected url ${url}`)
}

// eslint-disable-next-line no-new-func
new Function('window', 'document', 'navigator', source)(globalThis.window, globalThis.document, globalThis.navigator)
assert.ok(boot !== undefined, 'module loader received the plugin entry')
assert.equal(boot.id, 'dsh-prompt-enhance')

const plugin = boot.factory(requireShim)
assert.equal(plugin.name, 'prompt-enhance')
assert.deepEqual(plugin.inject, ['slots', 'sessions', 'uiSession'])
assert.equal(plugin.formatTokens(812), '812')
assert.equal(plugin.formatTokens(12345), '12k')
assert.equal(plugin.formatTokens(1500), '1.5k')

// --- fake session/composer ---------------------------------------------------
let draft = '帮我写个网页'
const subscribers = new Set()
const shell = {
  state: {
    getSnapshot: () => ({ draft, phase: 'plain' }),
    subscribe: (listener) => {
      subscribers.add(listener)
      return () => subscribers.delete(listener)
    },
  },
  setDraft: (text) => {
    draft = text
    for (const listener of subscribers) listener()
  },
}
const publishDraft = (text) => {
  draft = text
  for (const listener of subscribers) listener()
}

let running = false
const actx = { get: (service) => service === 'conversation' ? { input: { for: () => shell } } : undefined }
/** The session status store the button reads to know a turn is in flight. */
const sessionStatus = {
  getSnapshot: () => new Map([[sessionId, { running, pendingInteraction: undefined, completionUnread: false }]]),
  subscribe: () => () => {},
}
const sessionId = 'session-test'
const ctx = {
  slots: {
    inject: (name, factory) => {
      if (ctx.captured === undefined) ctx.captured = { name, factory }
      ctx.registrations.push({ name, factory })
    },
    register: (spec, component) => {
      if (ctx.spec === undefined) { ctx.spec = spec; ctx.component = component }
      ctx.specs.push({ spec, component })
      return () => {}
    },
  },
  registrations: [],
  specs: [],
  sessions: { scope: (id) => id === sessionId ? actx : undefined },
  get: (service) => service === 'uiSession' ? { sessionStatus } : undefined,
}

// --- host stub: one state payload the test can rewrite, one enhance payload --
const DEFAULT_CONFIG = {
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
Object.assign(settingsValue, DEFAULT_CONFIG, { maxInputChars: 6000 })
let stateConfig = { ...DEFAULT_CONFIG }
let stateUsage = { calls: 3, failures: 0, inputTokens: 1200, outputTokens: 600, updatedAt: null, byModel: {} }

plugin.apply(ctx)
assert.equal(ctx.captured.name, 'conversation.input.right')
ctx.captured.factory()
assert.equal(ctx.spec.name, 'conversation.input.right')
assert.equal(ctx.spec.id, 'prompt-enhance')
assert.equal(ctx.spec.order, 14)

// The settings page must be warm before its first open.
await new Promise((resolve) => setTimeout(resolve, 20))
assert.equal(settingsCalls, 1)

// --- face wiring -------------------------------------------------------------
const face = ctx.spec.inject(sessionId)
assert.equal(face.sessionId, sessionId)
assert.equal(face.getSnapshot().ready, false, 'shell resolves on subscribe, not on inject')

let notifications = 0
face.subscribe(() => { notifications += 1 })
await settle()
const ready = face.getSnapshot()
assert.equal(ready.ready, true)
assert.equal(ready.draft, '帮我写个网页')
assert.equal(ready.maxInputChars, 8000, 'settings arrive from the host state route')
assert.ok(stateCalls >= 1)

// The button polls the composer instead of subscribing to its store, so an
// identical draft never wakes it, and a real edit shows the next tick.
const before = notifications
await sleep(1400)
assert.equal(notifications, before, 'unchanged draft does not emit')

publishDraft('帮我写个网页，要能跑')
await sleep(1400)
assert.equal(notifications, before + 1, 'a real edit reaches the button on the next poll')
assert.equal(face.getSnapshot().draft, '帮我写个网页，要能跑')

// --- render states -----------------------------------------------------------
const idle = ctx.component(face)
assert.equal(idle.type, 'button')
assert.equal(idle.props.className, 'dsh-pe-btn')
assert.equal(idle.props['data-state'], 'idle')
assert.ok(idle.props['aria-label'].startsWith('增强提示词'), 'idle label')
assert.ok(idle.props['aria-label'].includes('累计 ↑1.2k ↓600'), 'usage totals ride along in the tooltip')

// --- enhance / revert --------------------------------------------------------
await face.enhance()
await settle()
assert.equal(enhanceCalls, 1)
assert.deepEqual({ text: posted[0].text }, { text: '帮我写个网页，要能跑' })
assert.ok(typeof posted[0].job === 'string' && posted[0].job.length >= 4, 'kickoff carries a job id')
assert.equal(draft, '请编写一个可直接运行的网页，包含结构、样式与交互。')
assert.equal(face.getSnapshot().enhanced, true)
assert.equal(face.getSnapshot().totals.calls, 4, 'totals come back with the response')
const enhanced = ctx.component(face)
assert.equal(enhanced.props['data-state'], 'enhanced')
assert.ok(enhanced.props['aria-label'].startsWith('恢复原文'))
assert.ok(enhanced.props['aria-label'].includes('↑1.5k'), 'the new totals replace the old ones')

face.revert()
await settle()
assert.equal(draft, '帮我写个网页，要能跑', 'revert restores the pre-enhance draft')
assert.equal(face.getSnapshot().enhanced, false)

// --- failure path ------------------------------------------------------------
enhancePayload = { ok: false, code: 'llm_error', message: 'boom' }
await face.enhance()
assert.equal(face.getSnapshot().error, '增强失败')
assert.equal(face.getSnapshot().pending, false)
assert.equal(ctx.component(face).props['aria-label'], '增强失败')

// --- input limit -------------------------------------------------------------
stateConfig = { ...DEFAULT_CONFIG, maxInputChars: 5 }
await face.refreshState()
assert.equal(face.getSnapshot().maxInputChars, 5)
const callsBeforeLimit = enhanceCalls
await face.enhance()
assert.equal(enhanceCalls, callsBeforeLimit, 'an over-long draft never reaches the host')
assert.equal(face.getSnapshot().error, '超出 5 字符上限')

// --- master switch -----------------------------------------------------------
stateConfig = { ...DEFAULT_CONFIG, enabled: false }
await face.refreshState()
assert.equal(ctx.component(face), null, 'the switch removes the button')

// --- showWhenEmpty -----------------------------------------------------------
publishDraft('   ')
await sleep(1400)
stateConfig = { ...DEFAULT_CONFIG, showWhenEmpty: false }
await face.refreshState()
assert.equal(ctx.component(face), null, 'an empty draft hides the button by default')
stateConfig = { ...DEFAULT_CONFIG, showWhenEmpty: true }
await face.refreshState()
const always = ctx.component(face)
assert.equal(always.type, 'button', 'showWhenEmpty keeps it visible')
assert.equal(always.props.disabled, true, 'and disabled while there is nothing to enhance')

// --- a turn in flight keeps the button even with an empty draft --------------
publishDraft('')
await sleep(1400)
stateConfig = { ...DEFAULT_CONFIG, showWhenEmpty: false }
running = true
await sleep(1400)
assert.equal(face.getSnapshot().processing, true, 'the status store reports the running turn')
const busy = ctx.component(face)
assert.equal(busy?.type, 'button', 'a running turn keeps the button visible')
assert.equal(busy.props.disabled, true, 'but it stays disabled with nothing to enhance')
running = false

// --- editing the enhanced draft retires revert -------------------------------
enhancePayload = { ok: true, text: '请编写一个可直接运行的网页，包含结构、样式与交互。', totals: { calls: 4, inputTokens: 1500, outputTokens: 900 } }
publishDraft('帮我写个网页')
await sleep(1400)
await face.enhance()
await sleep(20)
const enhancedDraft = draft
assert.equal(face.getSnapshot().enhanced, true, 'a successful call offers revert')
publishDraft(`${enhancedDraft} 再加一个按钮`)
await sleep(1400)
assert.equal(face.getSnapshot().enhanced, false, 'a user edit drops the stale revert target')

// --- settings broadcast: no session switch, no reload ------------------------
// Root cause of the stale-button report: the face read `showWhenEmpty` only from
// its own fetch, so a toggle made in the settings page never reached a composer
// that was already mounted.
publishDraft('把这张表导出成 CSV')
await settle()
assert.equal(face.getSnapshot().draft, '把这张表导出成 CSV', 'typing lands without waiting for a poll')
assert.equal(ctx.component(face)?.type, 'button', 'the first keystroke shows the button')

plugin.publishSettings({ config: { ...DEFAULT_CONFIG, showWhenEmpty: true } })
await settle()
assert.equal(face.getSnapshot().showWhenEmpty, true, 'a settings save reaches the mounted composer')

// A session that never fetched state must hear it too.
const otherId = 'session-other'
const other = plugin.faceFor(ctx, otherId)
// Let the face's own first state read land before broadcasting: that read is
// authoritative, and a later broadcast is what the page does on save.
await settle()
assert.equal(other.getSnapshot().showWhenEmpty, false, 'a new session starts from the defaults')
plugin.publishSettings({ config: { ...DEFAULT_CONFIG, showWhenEmpty: true } })
await settle()
assert.equal(other.getSnapshot().showWhenEmpty, true, 'and receives the broadcast')

// Draft mode off: empty hides, typing shows.
plugin.publishSettings({ config: { ...DEFAULT_CONFIG, showWhenEmpty: false } })
await settle()
assert.equal(ctx.component(face)?.type, 'button', 'off + text keeps it')

publishDraft('')
await settle()
assert.equal(ctx.component(face), null, 'off + empty hides it')

publishDraft('重新输入')
await settle()
assert.equal(ctx.component(face)?.type, 'button', 'first keystroke after clearing shows it again')

// Draft mode on: always visible, grey until there is something to enhance.
plugin.publishSettings({ config: { ...DEFAULT_CONFIG, showWhenEmpty: true } })
await settle()
const visibleWhileTyped = ctx.component(face)
assert.equal(visibleWhileTyped?.type, 'button', 'on + text keeps it visible')
assert.equal(visibleWhileTyped.props.disabled, false, 'and usable')

publishDraft('')
await settle()
const visibleWhenEmpty = ctx.component(face)
assert.equal(visibleWhenEmpty?.type, 'button', 'on + empty keeps it visible')
assert.equal(visibleWhenEmpty.props.disabled, true, 'but grey')
assert.equal(visibleWhenEmpty.props['aria-label'].includes('先输入内容'), true, 'with an explanation')

// Turning the master switch off removes it everywhere at once.
plugin.publishSettings({ config: { ...DEFAULT_CONFIG, enabled: false, showWhenEmpty: true } })
await settle()
assert.equal(ctx.component(face), null, 'the switch wins over draft mode')
plugin.publishSettings({ config: { ...DEFAULT_CONFIG, enabled: true, showWhenEmpty: true } })
await settle()
assert.equal(ctx.component(face)?.type, 'button', 'and comes back without a reload')

// --- settings page registration ---------------------------------------------
const seats = ctx.registrations.map((row) => row.name).sort()
assert.deepEqual(seats, ['conversation.input.right', 'settings.section'], 'both seats are claimed')
const sectionSeat = ctx.registrations.find((row) => row.name === 'settings.section')
const specCountBefore = ctx.specs.length
sectionSeat.factory()
assert.equal(ctx.specs.length, specCountBefore + 1, 'the settings factory registers on demand')
const section = ctx.specs[ctx.specs.length - 1].spec
assert.equal(section.name, 'settings.section')
assert.equal(section.id, 'prompt-enhance')
assert.equal(typeof section.label, 'function')
assert.equal(section.label().length > 0, true, 'the nav label resolves')
assert.equal(typeof ctx.specs[ctx.specs.length - 1].component, 'function', 'the settings page is a component')
assert.equal(plugin.FIELDS.length, 9, 'nine editable fields')
assert.deepEqual(plugin.FIELDS.map((field) => field.key), [
  'enabled', 'provider', 'model', 'maxInputChars', 'maxOutputChars',
  'timeoutMs', 'trackUsage', 'usageInTooltip', 'showWhenEmpty',
])

console.log('selftest: ok — slot wiring, draft sync, settings, usage totals, enhance, revert, failure, input limit, master switch, empty state, running turn, stale revert, settings broadcast, draft-mode matrix, cross-session sync')