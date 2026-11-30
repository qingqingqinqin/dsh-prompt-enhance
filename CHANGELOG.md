# Changelog

## 0.8.3
- 新增 `tools/release.mjs`：一条命令完成 构建 → 三套测试 → 打包 → 提交 → push → GitHub Release + tgz → 市场条目同步，并输出固定字段的发布报告。
- 新增 `docs/release.md`：发布纪律、市场门槛（仓库满 1 天）、git 镜像劫持与 pnpm 白名单两个坑的处理方式。
- 市场条目同步加了去重：已有未合并 PR 时只追加版本评论，不再重复开 PR。
- 运行时逻辑无改动。

## 0.8.2
- 发布形态定稿：`lib/` 预构建随仓库提交，移除 `prepare` 钩子 —— 从 git 源安装（`dsh plugin add github:qingqingqinqin/dsh-prompt-enhance`）不再触发构建脚本，无需 `allowBuilds` 白名单即可一键装上。
- 包元数据补齐：`repository` / `bugs` / `homepage` / `author` / `engines` / `publishConfig` / 更多关键词，`docs/` 一并入包。
- 新增 `assets/icon-180.png`（市场卡片图标）与 GitHub Release 产物附件。

## 0.8.1
- 点击链路双通道：先 POST body，失败后退回 GET 查询串；状态轮询同样双通道。
- 任务 id 改由客户端生成并随 kickoff 一起发出，kickoff 不再等超时（挂在队列里也照样成事）。

## 0.8.0
- kickoff 与状态查询改走 POST body：本页上查询串、自定义头、未注册路径段都拿不到响应。

## 0.7.0
- 状态路由改为精确路径 + 客户端生成 job id，避免 `/api/*` 下未注册路径被 401 拦截。

## 0.3.0

### 修复

- 设置页改动（草稿模式、主开关、上限）保存后立即广播到所有已挂载的输入框，不再需要切换会话或刷新页面。
- 草稿变化改为订阅 composer store，首次输入同帧出现按钮；保留 500ms 轮询兜底。
- 会话 scope 首次解析失败不再永久隐藏按钮，1.5s 自动重试。
- 设置页不再每敲一个字符就发一次写请求（本地编辑 + 失焦/回车提交）。
- 设置页读不到账本结构导致「累计用量」恒为 0（`totals` 与扁平字段并存，客户端两种都兼容）。
- 增强后继续编辑草稿，回退按钮自动失效，避免覆盖用户新输入。
- 空草稿快照每次返回新对象导致的 `useSyncExternalStore` 抖动。

### 变更

- 工程结构重整：`src/` 可读源码、`lib/` 构建产物、`tools/build.mjs` 组装 `__ModuleLoader__` 信封。
- 新增 `docs/behavior.md`（按钮状态矩阵）与 `docs/troubleshooting.md`。

## 0.2.9

- 设置页：蓝色开关、候选下拉、按模型聚合的用量卡片、保存错误的本地化提示。
- 模型校验：provider 不在目录内硬拒绝，model 不在目录内仅告警。

## 0.2.0

- 配置 schema（9 项，全部 volatile 热更新）、token 账本、设置页（`settings.section`）。

## 0.1.0

- 首个可用版本：按钮长在 `conversation.input.right`，提示词提取自 WorkBuddy。
