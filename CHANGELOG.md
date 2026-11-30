# Changelog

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
