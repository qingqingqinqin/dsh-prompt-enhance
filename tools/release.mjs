#!/usr/bin/env node
/**
 * dsh-prompt-enhance 发布流水线。
 *
 *   node tools/release.mjs 0.8.3              # 全流程
 *   node tools/release.mjs patch --yes        # 自动 bump patch
 *   node tools/release.mjs 0.8.3 --dry-run    # 只打印计划
 *
 * 步骤：版本校验 → 构建 → 三套测试 → npm pack → 提交 → push → GitHub Release + tgz
 *      → 刷新 awesome-dsh-plugin 目录条目（缺文件则开 PR，内容变化则开更新 PR）→ 打印发布报告。
 *
 * GitHub 凭证：优先 process.env.GITHUB_TOKEN，其次 `git credential fill`（host=github.com）。
 * 注意本机全局 git 配置把 github.com 改写到 ghfast.top 镜像，push 必须显式带 token URL。
 */
import { execFileSync, execSync } from 'node:child_process'
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OWNER = 'qingqingqinqin'
const REPO = 'dsh-prompt-enhance'
const UPSTREAM = 'awesome-dsh-plugin/awesome-dsh-plugin'
const ENTRY_PATH = `data/plugins/${OWNER}__${REPO}.yml`
const ICON = `https://raw.githubusercontent.com/${OWNER}/${REPO}/main/assets/icon-180.png`

const argv = process.argv.slice(2)
const flags = new Set(argv.filter(a => a.startsWith('--')))
const target = argv.find(a => !a.startsWith('--'))
const DRY = flags.has('--dry-run')
const YES = flags.has('--yes')

// Windows 上 npm 只能经 shell 调用（npm.cmd + execFileSync 会 EINVAL）；
// git 反过来必须不开 shell，否则带空格的提交信息会被拆开。
const sh = (cmd, args, opts = {}) => {
  const out = execFileSync(cmd, args, { cwd: ROOT, encoding: 'utf8', stdio: opts.quiet ? 'pipe' : 'inherit', ...opts })
  return out ? String(out) : ''
}
const shq = (cmd, args) => execFileSync(cmd, args, { cwd: ROOT, encoding: 'utf8' }).trim()
const npm = (line, opts = {}) => {
  const out = execSync(`npm ${line}`, { cwd: ROOT, encoding: 'utf8', stdio: opts.quiet ? 'pipe' : 'inherit' })
  return out ? String(out) : ''
}
const say = (...a) => console.log(...a)
const die = (msg) => { console.error(`✗ ${msg}`); process.exit(1) }

function gitToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN
  const out = execFileSync('git', ['credential', 'fill'], {
    input: 'protocol=https\nhost=github.com\n\n', encoding: 'utf8',
  })
  const m = out.match(/^password=(.+)$/m)
  if (!m) die('拿不到 GitHub token：请设 GITHUB_TOKEN，或先 `git credential approve` 存一次。')
  return m[1].trim()
}

function tlsHint(e) {
  if (/UNABLE_TO_VERIFY_LEAF_SIGNATURE|certificate/i.test(String(e?.cause?.code || e?.cause?.message || e?.message || ''))) {
    return new Error('本机 TLS 被中间代理签发，node 的 fetch 不认系统证书。请用：node --use-system-ca tools/release.mjs <版本>')
  }
  return e
}

async function api(token, path, init = {}) {
  const url = path.startsWith('http') ? path : `https://api.github.com${path}`
  let res
  try {
    res = await fetch(url, {
      ...init,
      headers: {
        authorization: `token ${token}`,
        accept: 'application/vnd.github+json',
        'user-agent': 'dsh-prompt-enhance-release',
        'content-type': 'application/json',
        ...(init.headers || {}),
      },
    })
  } catch (e) {
    throw tlsHint(e)
  }
  const text = await res.text()
  if (!res.ok) throw new Error(`${init.method || 'GET'} ${url} → ${res.status} ${text.slice(0, 300)}`)
  return text.trim() ? JSON.parse(text) : {}
}

/* ---------------- 1. 版本 ---------------- */
const pkgPath = join(ROOT, 'package.json')
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
const current = pkg.version
if (!target) die('用法：node tools/release.mjs <x.y.z|patch|minor|major> [--yes] [--dry-run]')

let next = target
if (['patch', 'minor', 'major'].includes(target)) {
  const [maj, min, pat] = current.split('.').map(Number)
  next = target === 'patch' ? `${maj}.${min}.${pat + 1}`
    : target === 'minor' ? `${maj}.${min + 1}.0`
      : `${maj + 1}.0.0`
}
if (!/^\d+\.\d+\.\d+$/.test(next)) die(`版本号不合法：${next}`)
// 上一次跑挂在中途时 package.json 已经 bump 过了：--resume 允许从当前版本继续。
if (next === current && !flags.has('--resume')) die(`版本没变化（当前已是 ${current}）；如果是上次中断后继续，加 --resume`)

const dirty = shq('git', ['status', '--porcelain'])
if (dirty && !DRY) say(`! 工作区有未提交改动，会一并收进本次提交：\n${dirty}`)

say(`\n=== 发布 ${current} → ${next} ${DRY ? '(dry-run)' : ''} ===`)
if (DRY) { say('计划：bump → build → test → pack → commit → push → release → market 条目'); process.exit(0) }

/* ---------------- 2. 构建 + 测试 ---------------- */
pkg.version = next
writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`)
say('\n[1/7] 构建')
npm('run build --silent', { quiet: true })

say('[2/7] 测试')
const t = npm('test', { quiet: true })
if (!/: ok/.test(t)) die(`测试未全绿：\n${t.slice(-800)}`)
say(`    ${(t.match(/.*: ok.*/g) || []).length} 个套件通过`)

say('[3/7] 打包')
const tgz = `dsh-prompt-enhance-${next}.tgz`
rmSync(join(ROOT, tgz), { force: true })
execSync('npm pack --silent', { cwd: ROOT, encoding: 'utf8' }).trim()

/* ---------------- 3. 提交 + push ---------------- */
say('[4/7] 提交并推送')
sh('git', ['add', '-A'])
try {
  sh('git', ['-c', `user.name=${OWNER}`, '-c', `user.email=${OWNER}@users.noreply.github.com`,
    'commit', '-m', `chore(release): v${next}`])
} catch (e) {
  say('    （工作区已干净，跳过提交）')
}
const token = gitToken()
execFileSync('git', ['push', `https://${OWNER}:${token}@github.com/${OWNER}/${REPO}.git`, 'HEAD:refs/heads/main'],
  { cwd: ROOT, env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_TERMINAL_PROMPT: '0' }, stdio: 'pipe' })
const sha = shq('git', ['rev-parse', '--short', 'HEAD'])
say(`    pushed ${sha}`)

/* ---------------- 4. GitHub Release ---------------- */
say('[5/7] GitHub Release')
const desc = pkg.description
const release = await api(token, `/repos/${OWNER}/${REPO}/releases`, {
  method: 'POST',
  body: JSON.stringify({ tag_name: `v${next}`, name: `v${next}`, body: desc, draft: false, prerelease: false }),
})
const blob = readFileSync(join(ROOT, tgz))
let up
try {
  up = await fetch(
    `https://uploads.github.com/repos/${OWNER}/${REPO}/releases/${release.id}/assets?name=${tgz}`,
    { method: 'POST', headers: { authorization: `token ${token}`, 'content-type': 'application/gzip', 'user-agent': 'dsh-prompt-enhance-release' }, body: blob },
  )
} catch (e) {
  throw tlsHint(e)
}
say(`    ${release.html_url} | asset ${up.status}`)

/* ---------------- 5. 市场条目 ---------------- */
say('[6/7] 同步 awesome-dsh-plugin 条目')
const entry = [
  `url: https://github.com/${OWNER}/${REPO}`,
  `name: ${OWNER}/${REPO}`,
  'category: ui',
  'description:',
  `  en: ${pkg.description}`,
  `  zh: 在 DSH 输入框工具栏上加一个魔杖按钮，点一下把当前草稿改写为结构化提示词并原地回填，可一键撤回原文。`,
  `icon: ${ICON}`,
  '',
].join('\n')
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64')

let market = 'pending'
try {
  const ref = await api(token, `/repos/${UPSTREAM}/git/ref/heads/main`)
  const base = ref.object.sha
  let existing = null
  try {
    existing = await api(token, `/repos/${UPSTREAM}/contents/${ENTRY_PATH}`)
  } catch (e) {
    if (!/404/.test(e.message)) throw e
  }
  // 已有未合并的市场 PR 时只追加版本评论，不再开重复 PR。
  // 必须用 search：上游开着几千个 PR，列表接口前 100 条里根本翻不到自己的。
  const found = await api(token,
    `/search/issues?q=${encodeURIComponent(`repo:${UPSTREAM} is:pr is:open author:${OWNER} ${REPO}`)}&per_page=20`)
  const mine = (found.items || []).find(p => (p.title || '').includes(REPO))
  if (existing) {
    const cur = Buffer.from(existing.content, 'base64').toString('utf8')
    if (cur === entry) market = `已存在且一致（${existing.html_url}）`
    else market = `条目已存在但内容不同，需人工确认后更新：${existing.html_url}`
  } else if (mine) {
    await api(token, `/repos/${UPSTREAM}/issues/${mine.number}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body: `版本更新到 v${next}：https://github.com/${OWNER}/${REPO}/releases/tag/v${next}（条目 url 指向仓库主分支，安装不受影响）` }),
    })
    market = `复用开放 PR #${mine.number}（已追加 v${next} 评论）：${mine.html_url}`
  } else {
    const branch = `release-${REPO}-v${next}`
    const mineRepo = UPSTREAM.split('/')[1]
    const fork = `${OWNER}/${mineRepo}`
    let have = true
    try { await api(token, `/repos/${fork}`) } catch { have = false }
    if (!have) {
      await api(token, `/repos/${UPSTREAM}/forks`, { method: 'POST', body: JSON.stringify({ default_branch_only: true }) })
      for (let i = 0; i < 20; i++) {
        await new Promise(r => setTimeout(r, 3000))
        try { await api(token, `/repos/${fork}`); break } catch {}
      }
    }
    try { await api(token, `/repos/${fork}/git/refs`, { method: 'POST', body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: base }) }) } catch {}
    await api(token, `/repos/${fork}/contents/${ENTRY_PATH}`, {
      method: 'PUT',
      body: JSON.stringify({
        message: `Update ${OWNER}/${REPO} to v${next}`,
        content: b64(entry),
        branch,
        committer: { name: OWNER, email: `${OWNER}@users.noreply.github.com` },
      }),
    })
    const pr = await api(token, `/repos/${UPSTREAM}/pulls`, {
      method: 'POST',
      body: JSON.stringify({
        title: `Update ${OWNER}/${REPO} to v${next}`,
        head: `${OWNER}:${branch}`,
        base: 'main',
        body: `Version update to v${next}.\n\n- release: https://github.com/${OWNER}/${REPO}/releases/tag/v${next}\n- changes: see CHANGELOG.md`,
      }),
    })
    market = `已开 PR ${pr.html_url}`
  }
} catch (e) {
  market = `失败：${e.message}`
}

/* ---------------- 6. 报告 ---------------- */
const at = new Date().toISOString()
say('\n[7/7] 发布报告')
say(`  版本      : ${next}`)
say(`  时间(UTC) : ${at}`)
say(`  时间(本地): ${new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}`)
say(`  提交      : ${sha}`)
say(`  Release   : ${release.html_url}`)
say(`  附件      : ${tgz}`)
say(`  市场同步  : ${market}`)
say(`  安装验证  : dsh plugin --profile <profile> add github:${OWNER}/${REPO}#v${next}`)
if (market.startsWith('失败')) process.exitCode = 1