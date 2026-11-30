# 发布流程（dsh-prompt-enhance → GitHub → dsh 插件市场）

本文件是「每次更新都要走一遍」的发布纪律，以及市场接入的现状与门槛。命令都假设当前目录是插件源码根。

## 一条命令

```bash
node tools/release.mjs 0.8.3            # 指定版本
node tools/release.mjs patch --yes      # 自动 patch +1
node tools/release.mjs minor --dry-run  # 只看计划
```

它会依次做：版本校验 → `npm run build` → `npm test`（三套必须全绿）→ `npm pack` → commit → push →
GitHub Release + tgz 附件 → 刷新 `awesome-dsh-plugin` 目录条目（缺文件开新 PR，内容不同提示人工确认）→
打印发布报告。

**发布报告固定字段**（也用于向用户回禀）：

| 字段 | 含义 |
| --- | --- |
| 版本 | 本次 `package.json` 的 `version` |
| 时间 | `completed_at`，同时给 UTC 与 `Asia/Shanghai` |
| 提交 | push 后的短 SHA |
| Release | `https://github.com/qingqingqinqin/dsh-prompt-enhance/releases/tag/v<版本>` |
| 附件 | 容器包文件名与字节数 |
| 市场同步 | PR 链接 / 已存在且一致 / 失败原因 |
| 待处理 | CI 结论、被卡住的门槛（例如仓库年龄）、下一步动作 |

## 市场是怎么发的

- 插件市场 App（`dshmarket`）**只读**精选列表 `awesome-dsh-plugin`，自己不收包。所以「上架」= 往
  `awesome-dsh-plugin` 提一个 PR，只新增/修改一个文件
  `data/plugins/<owner>__<repo>.yml`。
- 条目字段：`url`（必须是 `https://github.com/owner/repo`）、`name`（`owner/repo`）、`category`（枚举）、
  `description.en`（单行）、可选 `description.zh` / `icon`（必须 GitHub raw 图床位图）/ `tarball`。
- 机器校验项：文件名 slug、url 形状、category 枚举、description、icon/tarball 类型、仓库 topic `dsh-plugin`、
  包内 `dsh.bundle` 清单、**仓库创建满 1 天**。

## 已知门槛与坑

1. **仓库年龄门槛**：`repository is N days old (needs 1)`。这是唯一会「等」的检查项，CI 会自己重跑，
   不需要重新提交 PR。实测 2026-11-30 那次 PR 除年龄外全绿。
2. **本机 git 镜像劫持**：全局 `url.https://ghfast.top/https://github.com/.insteadof` 会把 push 改写成镜像，
   报 `Invalid username or token`。发布脚本已用 `GIT_CONFIG_GLOBAL=/dev/null` + 显式 token URL 绕开。
3. **pnpm 构建脚本白名单**：包内若有 `prepare`，git 源安装会报 `ERR_PNPM_GIT_DEP_PREPARE_NOT_ALLOWED`。
   因此 `lib/` 预构建随仓库提交、`prepare` 保持移除状态，发布前必须 `npm run build`。
4. **npm 包名已被占用**：`dsh-prompt-enhance` 在 npm 上是别人的包，不发 npm，只走 git 源 + 目录条目。
5. **`/api/*` 下未注册路径会被 401**：插件路由必须是精确注册的路径，job id 之类不能拼在路径段里。

## 版本语义

- `patch`：修 bug、改文案、调参数。
- `minor`：新增设置项 / 新交互（按钮状态机变了）。
- `major`：宿主槽位或路由契约不兼容。

每次发布都要更新 `CHANGELOG.md`（`## <版本>` 段），否则发布脚本仍会跑，但报告里「待处理」应写明补记账。