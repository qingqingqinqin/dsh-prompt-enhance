/**
 * dsh-prompt-enhance — token ledger.
 *
 * Every enhancement call reports the provider's own usage numbers. They are
 * accumulated here and persisted next to the rest of the DSH state, so the
 * totals survive restarts and stay comparable across models.
 *
 * The file is the whole store: one JSON document, rewritten atomically, with a
 * short recent-calls ring for diagnostics. Writes are serialized through one
 * promise chain, because two sessions can enhance at the same time.
 */

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, posix } from 'node:path'

/** Bumped only when the stored shape stops being readable as-is. */
const LEDGER_VERSION = 1

/** Recent calls kept for inspection; totals are unbounded. */
const RECENT_LIMIT = 100

/**
 * Resolve the DSH home directory (DSH_HOME wins, `~/.dsh` otherwise).
 * @param env - environment to read.
 * @param home - platform home fallback.
 * @returns absolute DSH home path.
 */
export function resolveDshHome(env = process.env, home = homedir()) {
  const isPosixHome = home.startsWith('/')
  const j = isPosixHome ? posix.join : join
  const raw = env.DSH_HOME
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const trimmed = raw.trim()
    const expanded = trimmed === '~' ? home : trimmed.startsWith('~/') || trimmed.startsWith('~\\') ? j(home, trimmed.slice(2)) : trimmed
    return isAbsolute(expanded) || (isPosixHome && expanded.startsWith('/')) ? expanded : j(process.cwd(), expanded)
  }
  return join(home, '.dsh')
}

/**
 * The ledger file this plugin owns.
 * @param env - environment to read.
 * @param home - platform home fallback.
 * @returns absolute ledger path.
 */
export function usageFilePath(env = process.env, home = homedir()) {
  return join(resolveDshHome(env, home), 'prompt-enhance', 'usage.json')
}

/**
 * A ledger with nothing recorded yet.
 * @returns a fresh ledger object.
 */
export function emptyLedger() {
  return {
    version: LEDGER_VERSION,
    totals: { calls: 0, failures: 0, inputTokens: 0, outputTokens: 0 },
    byModel: {},
    recent: [],
    updatedAt: null,
  }
}

/**
 * Coerce whatever sits on disk into a usable ledger.
 * @param value - parsed JSON, possibly from an older or damaged file.
 * @returns a complete ledger; unknown shapes collapse to empty.
 */
function normalizeLedger(value) {
  const base = emptyLedger()
  if (value === null || typeof value !== 'object') return base
  const totals = value.totals
  if (totals !== null && typeof totals === 'object') {
    for (const key of ['calls', 'failures', 'inputTokens', 'outputTokens']) {
      const n = Number(totals[key])
      if (Number.isFinite(n) && n >= 0) base.totals[key] = Math.round(n)
    }
  }
  if (value.byModel !== null && typeof value.byModel === 'object') {
    for (const [model, entry] of Object.entries(value.byModel)) {
      if (entry === null || typeof entry !== 'object') continue
      base.byModel[model] = {
        calls: Math.max(0, Math.round(Number(entry.calls) || 0)),
        inputTokens: Math.max(0, Math.round(Number(entry.inputTokens) || 0)),
        outputTokens: Math.max(0, Math.round(Number(entry.outputTokens) || 0)),
      }
    }
  }
  if (Array.isArray(value.recent)) base.recent = value.recent.slice(-RECENT_LIMIT)
  if (typeof value.updatedAt === 'string') base.updatedAt = value.updatedAt
  return base
}

/**
 * Read the ledger, tolerating a missing or damaged file.
 * @param path - override for tests.
 * @returns the ledger.
 */
export async function readLedger(path = usageFilePath()) {
  try {
    const raw = await readFile(path, 'utf8')
    return normalizeLedger(JSON.parse(raw))
  } catch {
    return emptyLedger()
  }
}

/** Serialize writes so two concurrent calls cannot lose each other's totals. */
let writeQueue = Promise.resolve()

/**
 * Persist a ledger atomically (temp file + rename).
 * @param ledger - the document to store.
 * @param path - override for tests.
 * @returns the write result.
 */
async function writeLedger(ledger, path) {
  const task = async () => {
    await mkdir(dirname(path), { recursive: true })
    const temp = `${path}.${process.pid}.${Date.now()}.tmp`
    await writeFile(temp, `${JSON.stringify(ledger, null, 2)}\n`, 'utf8')
    await rename(temp, path)
  }
  writeQueue = writeQueue.then(task, task)
  return writeQueue
}

/**
 * Fold one call into the ledger and persist it.
 * @param entry - `{provider, model, inputChars, outputChars, inputTokens, outputTokens, ok, code?}`.
 * @param path - override for tests.
 * @returns the ledger after the update.
 */
export async function recordUsage(entry, path = usageFilePath()) {
  const ledger = await readLedger(path)
  const key = `${entry.provider ?? '?'}/${entry.model ?? '?'}`
  const bucket = ledger.byModel[key] ?? { calls: 0, inputTokens: 0, outputTokens: 0 }
  const inputTokens = Math.max(0, Math.round(Number(entry.inputTokens) || 0))
  const outputTokens = Math.max(0, Math.round(Number(entry.outputTokens) || 0))
  ledger.totals.calls += 1
  if (entry.ok === false) ledger.totals.failures += 1
  ledger.totals.inputTokens += inputTokens
  ledger.totals.outputTokens += outputTokens
  bucket.calls += 1
  bucket.inputTokens += inputTokens
  bucket.outputTokens += outputTokens
  ledger.byModel[key] = bucket
  ledger.recent.push({
    at: new Date().toISOString(),
    provider: entry.provider ?? '',
    model: entry.model ?? '',
    inputChars: Math.max(0, Math.round(Number(entry.inputChars) || 0)),
    outputChars: Math.max(0, Math.round(Number(entry.outputChars) || 0)),
    inputTokens,
    outputTokens,
    ok: entry.ok !== false,
    ...(typeof entry.code === 'string' ? { code: entry.code } : {}),
  })
  if (ledger.recent.length > RECENT_LIMIT) ledger.recent = ledger.recent.slice(-RECENT_LIMIT)
  ledger.updatedAt = new Date().toISOString()
  await writeLedger(ledger, path)
  return ledger
}

/**
 * Drop every recorded call and persist the empty ledger.
 * @param path - override for tests.
 * @returns the ledger after the reset.
 */
export async function resetUsage(path = usageFilePath()) {
  const ledger = emptyLedger()
  ledger.updatedAt = new Date().toISOString()
  await writeLedger(ledger, path)
  return ledger
}

/**
 * The public view of a ledger: totals only, no per-call history.
 * @param ledger - stored ledger.
 * @returns `{calls, failures, inputTokens, outputTokens, updatedAt, byModel}`.
 */
export function summarize(ledger) {
  const safe = normalizeLedger(ledger)
  return {
    calls: safe.totals.calls,
    failures: safe.totals.failures,
    inputTokens: safe.totals.inputTokens,
    outputTokens: safe.totals.outputTokens,
    updatedAt: safe.updatedAt,
    byModel: safe.byModel,
    // Older clients read the nested shape; keep it for them.
    totals: { ...safe.totals },
  }
}