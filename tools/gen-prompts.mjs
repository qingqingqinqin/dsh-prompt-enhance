/**
 * Extract WorkBuddy's own enhance-prompt instructions out of its Electron
 * bundle and write them as a plugin module, so the port uses the exact same
 * words the original product shipped (byte-for-byte, only the \uXXXX escapes
 * decoded).
 *
 * Run once at authoring time: node tools/gen-prompts.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ASAR = 'D:/WorkBuddy/versions/5.12.1/resources/app.asar'
/** Byte window that holds `di` (system prompt) and `fi` (user template). */
const FROM = 17882500
const TO = 17890000

const here = dirname(fileURLToPath(import.meta.url))
const out = join(here, '..', 'src', 'prompts.js')

const buf = readFileSync(ASAR)
const text = buf.subarray(FROM, TO).toString('utf8')

/** Pull one `name=` + backtick template literal out of the minified source. */
function grab(name) {
  const marker = `${name}=\``
  const start = text.indexOf(marker)
  if (start < 0) throw new Error(`marker ${name} not found in asar window`)
  const from = start + marker.length
  const end = text.indexOf('`', from)
  if (end < 0) throw new Error(`unterminated template for ${name}`)
  return text.slice(from, end)
}

/** Decode the \uXXXX escapes the original bundle stores its Chinese as. */
function decode(raw) {
  return raw.replace(/\\u([0-9a-fA-F]{4})/gu, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)))
}

const systemPrompt = decode(grab('di'))
if (!systemPrompt.includes('Prompt Engineering Expert')) throw new Error('di did not look like the enhance system prompt')
const userTemplate = decode(grab('fi'))
if (!userTemplate.includes('{input}')) throw new Error('fi lost its {input} placeholder')

const body = `/**
 * WorkBuddy's own prompt-enhance instructions, extracted verbatim from
 * D:/WorkBuddy/versions/5.12.1/resources/app.asar (minified bundle), with the
 * \\uXXXX escapes decoded. Do not reword: the enhanced prompts users see are
 * the output of exactly these two strings.
 */

/** System prompt the enhance agent runs with (the di string in the original bundle). */
export const ENHANCE_SYSTEM_PROMPT = ${JSON.stringify(systemPrompt)}

/** User message template; \`{input}\` is replaced by the user draft (the fi string). */
export const ENHANCE_USER_TEMPLATE = ${JSON.stringify(userTemplate)}

/**
 * Render the user message for one draft.
 * @param input - the raw draft text from the composer.
 * @returns the template with its input placeholder replaced.
 */
export function renderEnhancePrompt(input) {
  return ENHANCE_USER_TEMPLATE.replace('{input}', input)
}

/**
 * Strip one layer of wrapping quotes, matching the original client.
 * @param text - model output.
 * @returns trimmed text without surrounding quotation marks.
 */
export function stripWrappingQuotes(text) {
  return text.trim().replace(/^["'\u201c\u201d\u2018\u2019]|["'\u201c\u201d\u2018\u2019]$/gu, '')
}
`

writeFileSync(out, body, 'utf8')
console.log(`wrote ${out}`)
console.log(`system prompt: ${systemPrompt.length} chars, template: ${userTemplate.length} chars`)