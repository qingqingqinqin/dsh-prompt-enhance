# dsh-prompt-enhance

把 WorkBuddy 输入框里那个「增强提示词」按钮搬到 DeepSeek Harness（DSH）里：一个圆形魔杖按钮长在会话输入框的工具栏上，点一下就把你随手写的草稿改写成结构清晰、约束完整、可直接交给编码助手的提示词。

- **位置一致**：占的是 `conversation.input.right` 槽位——发送按钮左边、模型选择器左边那一簇，与 WorkBuddy 的原生席位相同。
- **提示词一致**：系统提示与用户模板是从 WorkBuddy `app.asar` 里逐字提取的（`tools/gen-prompts.mjs`），不是自己另写一套。
- **可配置**：主机侧一张 schema（9 项）＋插件自带的设置页，改了即时生效、落盘到 profile 的 `cordis.patch.yml`。

## 功能

| 行为 | 说明 |
| --- | --- |
| 一键增强 | 读当前草稿 → 调模型 → 把结果写回输入框（不发送） |
| 恢复原文 | 增强后按钮变成回退图标，点一下换回增强前的草稿；一旦你手动改过文本，回退自动失效，避免覆盖新输入 |
| 长度守卫 | 超过「输入字符上限」直接提示，不发起请求 |
| 用量账本 | 每次调用记录输入/输出 token，累计写入 `~/.dsh/prompt-enhance/usage.json`，按钮提示与设置页都能看到 |
| 草稿模式 | 关（默认）：空草稿藏起来、有字才出现；开：常显，空草稿时置灰并解释原因 |
| 主开关 | 关掉后按钮从所有会话消失，也不调模型 |

按钮状态与草稿模式、会话运行状态的关系见 [docs/behavior.md](docs/behavior.md)。

## 安装

DSH 桌面版的 profile 只接受宿主自己的安装器，命令行 `dsh plugin add` 会被拒：

```bash
npm pack                       # 产出 dsh-prompt-enhance-<version>.tgz
# 然后在会话里用插件管理器安装这个 tgz：
#   plugin_manager install_bundle(target="<绝对路径>/dsh-prompt-enhance-0.3.0.tgz")
```

装完需要**刷新一次页面**（客户端模块在文档加载时注入，SPA 内跳转不会重新取模块）。插件清单会写进 profile 的 `package.json` 与 `cordis.patch.yml`。

## 配置

设置 → 增强提示词（`settings.section`，order 45）。所有项都写在 profile 的 `cordis.patch.yml`，可版本管理：

| 字段 | 默认 | 范围 | 作用 |
| --- | --- | --- | --- |
| `enabled` | `true` | 布尔 | 主开关 |
| `provider` | `""` | provider id | 留空表示沿用当前会话的模型 |
| `model` | `""` | model id | 与 provider 成对使用；只填 model 时沿用会话 provider |
| `maxInputChars` | `8000` | 1–200000 | 超限直接提示，不调模型 |
| `maxOutputChars` | `0` | 0–8000 | 0 表示不限制 |
| `timeoutMs` | `120000` | 5000–600000 | 单次请求上限 |
| `trackUsage` | `true` | 布尔 | 是否写本地账本 |
| `usageInTooltip` | `true` | 布尔 | 按钮提示里是否追加累计用量 |
| `showWhenEmpty` | `false` | 布尔 | 草稿模式：空输入也显示按钮 |

模型解析顺序：`provider`+`model` 都填 → 用配置；只填 `model` → 沿用会话 provider；只填 `provider` → 该 provider 第一个可发现模型；都空 → 会话当前模型。设置页的两个输入框带候选列表，provider 写错会被拒绝，model 写错只给告警（网关类 provider 允许未列出的模型 id）。

## 开发

```
src/
  index.js      宿主半：路由装配（/dsh-prompt-enhance/{enhance,state,settings,usage/reset}）
  config.js     配置 schema 与取值钳制
  target.js     provider/model 解析与校验
  usage.js      token 账本（读改写、按模型聚合）
  settings.js   宿主 settings 服务的读写适配
  prompts.js    从 WorkBuddy 提取的提示词（生成物）
  client.js     浏览器半：按钮、设置页、样式（factory body）
tools/
  build.mjs     把 src/client.js 包进 __ModuleLoader__ 信封，产出 lib/
  gen-prompts.mjs  从 app.asar 重新提取提示词
  selftest.mjs / host-selftest.mjs / page-render-test.mjs  离线回归
lib/            构建产物（随包发布，勿手改）
```

```bash
npm run build      # src → lib
npm test           # 三套离线测试
npm run gen:prompts  # 需要本机装有 WorkBuddy
```

离线测试不需要 DSH 运行时：浏览器半用最小 React 钩子循环驱动真实组件，宿主半用 schema/服务桩驱动真实模块。

## 已知限制

- 客户端模块按文档注入，**改代码后必须刷新页面**才看得到。
- `conversation.input.right` 所在的工具行在 `activity` 为真时会被上游隐藏；本插件不占用 `conversation.input.activity`，因此处理中按钮仍在。
- 提示词面向「开发类」请求调优（WorkBuddy 原样），非技术类请求的增强效果会偏工程口吻。

## 许可

MIT，见 [LICENSE](LICENSE)。提示词文本提取自本机安装的 WorkBuddy，仅用于个人使用场景；如需公开分发请自行确认上游许可。