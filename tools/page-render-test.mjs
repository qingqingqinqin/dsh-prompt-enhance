// Renders the settings page through a minimal React-compatible hook loop and
// asserts that the effect fires, the two routes are fetched, and the rows plus
// the usage summary reach the tree. Guards the link that a starved browser
// cannot show: mount -> effect -> fetch -> setState -> render.
import fs from 'node:fs'
import vm from 'node:vm'

let dirty = false
let cursor = 0
let slots = []
let effects = []

const react = {
  createElement(type, props, ...children) {
    return { type, props: props ?? {}, children: children.flat().filter((c) => c !== null && c !== undefined && c !== false) }
  },
  useState(initial) {
    const index = cursor++
    if (slots.length <= index) slots[index] = typeof initial === 'function' ? initial() : initial
    const set = (next) => {
      const value = typeof next === 'function' ? next(slots[index]) : next
      if (JSON.stringify(value) !== JSON.stringify(slots[index])) {
        slots[index] = value
        dirty = true
      }
    }
    return [slots[index], set]
  },
  useCallback(fn) {
    cursor++
    return fn
  },
  useEffect(fn) {
    effects.push(fn)
    cursor++
  }
}

function text(node) {
  if (node === null || node === undefined || node === false) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(text).join(' ')
  return text(node.children)
}

const calls = []
globalThis.fetch = async (url, init) => {
  calls.push({ url, method: init?.method ?? 'GET' })
  const body = String(url).endsWith('/settings')
    ? { ok: true, available: true, ns: 'prompt-enhance', revision: 7, value: { enabled: true, provider: '', model: '', maxInputChars: 8000, maxOutputChars: 0, timeoutMs: 120000, trackUsage: true, usageInTooltip: true, showWhenEmpty: false } }
    : { ok: true, usage: { totals: { calls: 3, failures: 0, inputTokens: 1234, outputTokens: 4567 } } }
  return { ok: true, status: 200, json: async () => body }
}
globalThis.document = { documentElement: { lang: 'zh-CN' }, head: { appendChild() {} }, createElement: () => ({}), getElementById: () => null, querySelector: () => null }

let boot
globalThis.window = { __ModuleLoader__: { load: (value) => { boot = value } } }
vm.runInThisContext(fs.readFileSync('lib/client.js', 'utf8'), { filename: 'lib/client.js' })
const plugin = boot.factory((specifier) => {
  if (specifier === 'react') return react
  if (specifier === 'react/jsx-runtime') return { jsx: react.createElement, jsxs: react.createElement }
  throw new Error(`unexpected require: ${specifier}`)
})

const Page = plugin.SettingsPage
if (typeof Page !== 'function') throw new Error('SettingsPage is not exported')

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

let tree
for (let pass = 0; pass < 8; pass += 1) {
  cursor = 0
  dirty = false
  effects = []
  tree = Page()
  for (const effect of effects) effect()
  await settle()
  await settle()
  if (!dirty) break
}

const flat = text(tree)
const problems = []
if (calls.length < 2) problems.push(`expected both routes to be fetched, got ${calls.length}`)
if (!calls.some((call) => call.url.endsWith('/api/dsh-prompt-enhance/settings'))) problems.push('settings route not fetched')
if (!flat.includes('启用增强按钮')) problems.push('boolean row missing')
if (!flat.includes('输入字符上限')) problems.push('number row missing')
if (!flat.includes('1.2k') && !flat.includes('1234')) problems.push('usage totals missing')
if (!flat.includes('增强提示词')) problems.push('page title missing')
if (problems.length > 0) throw new Error(`page render problems: ${problems.join('; ')}`)
console.log(`page-render-test: ok — ${calls.length} fetches, ${slots.length} state slots, rows + usage rendered`)
