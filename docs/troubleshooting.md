# 排查手册

## 点了按钮一直转圈

1. `curl -s http://127.0.0.1:<GUI端口>/dsh-prompt-enhance/state` —— 能返回 `{ok:true,...}` 说明宿主半活着。
2. `curl -s -X POST .../enhance -d '{"text":"你好"}'` —— `ok:true` 说明模型链路通。
3. 页面里转圈超过 60s 会自己超时（客户端 `CLIENT_TIMEOUT_MS`），到时显示「增强失败」。

## 改完代码界面没变化

客户端模块在**文档加载**时注入一次，SPA 内跳转不会重新取模块。用浏览器地址栏刷新（Ctrl+R）而不是点应用内导航；桌面端可以关掉窗口再开。

## 设置页显示「读取设置…」不动

历史上出现过：浏览器标签挂着大量 1s 长轮询（`/dsh-whale/wait.json` 等），连接额度耗尽后新请求在进网络栈前就 `ERR_INSUFFICIENT_RESOURCES` 失败。刷新页面即可；插件本身已做「缓存预热」——打开设置页时先用上次结果渲染，再后台刷新。

## 设置页报 `unknown provider`

「模型供应方」要填 provider 的 **id**（`aliyun`、`deepseek-official` 这种），不是显示名。设置页输入框的候选列表就是本机实际可路由的那几个。

## 按钮出现在错误的会话 / 状态不对

按钮的每个会话一个 store，状态由三处驱动：设置（广播）、草稿（store 订阅 + 500ms 轮询）、运行状态（`uiSession.sessionStatus`）。如果观察到错位，先在控制台看 `[prompt-enhance]` 前缀的告警，再对照 [behavior.md](behavior.md) 的矩阵。

## 回滚

安装前的 profile 备份在 `~/.dsh/backup-<时间戳>/`（`package.json` + `pnpm-lock.yaml`）。把这两个文件放回 `~/.dsh/profiles/desktop/` 即可，随后重启 DSH。