/**
 * Build the shipped `lib/` from `src/`.
 *
 * The Host half is plain ESM and is copied as-is. The browser half needs one
 * transformation: DSH loads client modules through `window.__ModuleLoader__`,
 * so `src/client.js` (a factory body using `require("react")`) is wrapped in
 * that loader envelope. No bundler, no minifier, no source maps — the artifact
 * stays readable, which is what a plugin this size wants.
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const src = join(root, 'src')
const lib = join(root, 'lib')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

/** Host modules, copied verbatim. */
const HOST_FILES = ['index.js', 'config.js', 'target.js', 'usage.js', 'settings.js', 'prompts.js']

mkdirSync(lib, { recursive: true })
for (const file of HOST_FILES) copyFileSync(join(src, file), join(lib, file))

const body = readFileSync(join(src, 'client.js'), 'utf8')
  .replace(/\r\n/g, '\n')
  .replace(/\n+$/, '\n')
const indented = body
  .split('\n')
  .map((line) => (line.length === 0 ? '' : `\t\t${line}`))
  .join('\n')

const wrapped = [
  'window.__ModuleLoader__.load({',
  `\tid: ${JSON.stringify(pkg.name)},`,
  '\tfactory: (require) => {',
  '\t\tvar module = { exports: {} };',
  '\t\tvar exports = module.exports;',
  '\t\tObject.defineProperty(exports, Symbol.toStringTag, { value: "Module" });',
  indented,
  '\t\treturn module.exports;',
  '\t}',
  '});',
  '',
].join('\n')

writeFileSync(join(lib, 'client.js'), wrapped, 'utf8')

const lines = wrapped.split('\n').length
console.log(`build: ${HOST_FILES.length} host modules + lib/client.js (${lines} lines) from src/`)