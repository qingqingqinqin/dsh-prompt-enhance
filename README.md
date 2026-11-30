# dsh-prompt-enhance

把 WorkBuddy 输入框里那个「增强提示词」按钮搬到 DeepSeek Harness（DSH）里：一个圆形魔杖按钮长在会话输入框的工具栏上，点一下就把你随手写的草稿改写成结构清晰、约束完整、可以直接交给编码助手的提示词。

它不发送消息，只改输入框里的文字；改完还能一键换回原文。

```
输入框： 帮我写个网页
点 ✦：  请编写一个可直接运行的 HTML 网页，包含清晰的结构分区、内联样式与必要交互……
再点 ↺： 帮我写个网页
```

- **位置一致**：占 `conversation.input.right` 槽位——发送按钮左边、模型选择器左边那一簇，与 WorkBuddy 的原生席位相同。
- **提示词一致**：系统提示与用户模板从 WorkBuddy `app.asar` 逐字提取（`tools/gen-prompts.mjs`），不是另写一套。
- **可配置**：宿主侧一张 9 项 schema ＋ 插件自带设置页，改完即时生效并落盘到 profile 的 `cordis.patch.yml`。

## 主要功能

| 能力 | 说明 |
| --- | --- |
| 一键增强 | 读当前草稿 → 调模型 → 把结果写回输入框（不发送） |
| 恢复原文 | 增强后按钮变成回退图标，点一下换回增强前的草稿；手动改过文本后回退自动失效，避免覆盖新输入 |
| 长度守卫 | 超过「输入字符上限」直接提示，不发起请求 |
| 用量账本 | 每次调用记录输入/输出 token，累计写入 `~/.dsh/prompt-enhance/usage.json`，按钮提示与设置页都能看到 |
| 草稿模式 | 关（默认）：空草稿藏起来、有字才出现；开：常显，空草稿时置灰并说明原因 |
| 主开关 | 关掉后按钮从所有会话消失，也不调模型 |
| 异步作业 | 点击立刻返回 job id，前端按 `pollMs` 轮询结果——长时间模型调用不占用页面连接 |
| 离线可测 | 三套测试全部脱离 DSH 运行时执行（最小 React 钩子 + 宿主 schema 桩） |

按钮状态与草稿模式、会话运行状态的关系见 [docs/behavior.md](docs/behavior.md)；排查手册见 [docs/troubleshooting.md](docs/troubleshooting.md)。

## 环境要求

| 项 | 要求 |
| --- | --- |
| DSH | 桌面版（Electron），profile 由应用托管（本插件在 `desktop` profile 上开发验证） |
| Node.js | ≥ 20（`npm run build` / `npm test` 需要；Node 26 实测通过） |
| 模型 | 任意已接入 DSH 的 provider；未配置时沿用会话当前模型 |
| 操作系统 | Windows / macOS / Linux 均可（开发机为 Windows 11） |

插件自身没有运行时依赖：`@deepseek-ai/schemastery` 由宿主提供，`react` 走 peer（由 DSH 的模块系统注入）。

## 安装与配置

### 方式 A：从插件市场或 git 源安装（推荐）

插件已提交到 awesome-dsh-plugin 目录（PR [#20095](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/20095)），收录后可在 **插件 → 插件市场** 搜索 `dsh-prompt-enhance` 一键安装；不等收录也可以直接用 git 源装：

```bash
dsh plugin --profile <你的 profile> add github:qingqingqinqin/dsh-prompt-enhance
```

装完刷新页面即可，**不需要手工改任何配置**：

- `package.json` 声明了 `dsh.bundle.patch`，安装时 DSH 自动把 `prompt-enhance` 这一行加进 profile 的 bundle 列表，profile 自己的 `cordis.patch.yml` 保持 `[]` 不动。
- 默认配置（`provider` / `model` 留空）会沿用会话当前模型，所以不填任何设置也能直接点。
- `lib/` 预构建随仓库提交，且没有 `prepare` 脚本，安装期不会触发构建、不需要 `allowBuilds` 白名单。

> 发布纪律、市场门槛与踩过的坑见 [docs/release.md](docs/release.md)；一条命令完成「构建 → 测试 → 打 tag → Release → 刷新市场条目」：`node tools/release.mjs patch`。

### 方式 B：本地打包安装（改过代码时）

#### 1. 打包

```bash
npm install          # 只装 peer/开发依赖，插件本身无 runtime 依赖
npm run build        # src/ → lib/（prepare 钩子也会自动跑）
npm pack             # 产出 dsh-prompt-enhance-<version>.tgz
```

### 2. 安装到 profile

DSH 桌面版的 profile 只接受宿主自己的安装器，命令行 `dsh plugin add` 会被拒绝
（`profile "desktop" is managed exclusively by the Electron application`）。在 DSH 会话里用插件管理器安装刚打出来的 tgz：

```
plugin_manager install_bundle(target="<绝对路径>/dsh-prompt-enhance-0.8.1.tgz")
```

返回 `application: "applied"` 表示清单已改且实时生效。**装完刷新一次页面**：客户端模块在文档加载时注入，SPA 内跳转不会重新取模块。

### 3. 配置

设置 → 增强提示词（`settings.section`，order 45）。所有项都写进 profile 的 `cordis.patch.yml`，可纳入版本管理：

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

模型解析顺序：`provider` + `model` 都填 → 用配置；只填 `model` → 沿用会话 provider；只填 `provider` → 该 provider 第一个可发现模型；都空 → 会话当前模型。设置页的两个输入框带候选列表；provider 写错会被拒绝，model 写错只给告警（网关类 provider 允许未列出的模型 id）。

## 运行与使用

### 基本流程

1. 刷新页面后，输入框工具栏右侧出现 ✦ 按钮（草稿模式下需先输入文字）。
2. 写入草稿，点 ✦，按钮转为转圈状态。
3. 结果回填到输入框，按钮变为 ↺。
4. 满意就直接发送；不满意点 ↺ 换回原文，或手动编辑（此时回退自动失效）。

### 示例

| 草稿 | 增强后（示意） |
| --- | --- |
| `帮我写个网页` | `请编写一个可直接运行的 HTML 网页，包含清晰的结构分区、内联样式与必要交互；页面需自适应，并在关键处加注释说明。` |
| `分析这个报错` | `请分析我在运行时遇到的报错，说明可能原因、定位步骤与修复方案；如果信息不足，先列出你需要确认的内容。` |
| `写个脚本` | `请编写一个脚本完成任务，先说明输入输出与运行方式，再给出带错误处理的完整代码。` |

增强遵循 WorkBuddy 的原始约束：保持原意、只扩写不回答问题、不臆造技术栈、语言必须与输入一致、约 800 字上限、只输出增强后的 prompt。

### 调试开关

页面地址加 `?pe=debug` 后，按钮 tooltip 会附带一行动态状态：

```
[d<草稿长度> r<就绪> p<进行中> s<常显> en<启用> m<上限> e<错误长度> t<最后一次传输结果>]
```

`t:` 段直接给出最后一次请求的方法、URL 与结果，排查「点了没反应」时先看它。

### HTTP 接口

宿主半注册了四个 loopback-only 路由（非本机请求返回 403）：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `POST` | `/api/dsh-prompt-enhance/enhance` | 提交草稿，立刻返回 `{ ok, job, pollMs }`；也接受 `GET ?text=` |
| `POST` | `/api/dsh-prompt-enhance/enhance-status` | 用 `{ job }` 查进度：`running` 或 `done/error` + payload |
| `GET` / `POST` | `/api/dsh-prompt-enhance/state` | 配置 + 累计用量 + 运行探针 |
| `GET` / `POST` | `/api/dsh-prompt-enhance/settings` | 设置读写（带 revision 的乐观锁） |
| `POST` | `/api/dsh-prompt-enhance/usage/reset` | 清零账本 |

```bash
curl -s -X POST http://127.0.0.1:<port>/api/dsh-prompt-enhance/enhance \
  -H 'content-type: application/json' -d '{"job":"demo1","text":"帮我写个落地页"}'
# {"ok":true,"job":"demo1","pollMs":600}

curl -s -X POST http://127.0.0.1:<port>/api/dsh-prompt-enhance/enhance-status \
  -H 'content-type: application/json' -d '{"job":"demo1"}'
# {"ok":true,"state":"done","payload":{"ok":true,"text":"请帮我制作一个结构完整、可直接运行的落地页……"}}
```

## 目录结构

```
dsh-prompt-enhance/
├─ src/
│  ├─ index.js        宿主半：路由装配、作业表、探针
│  ├─ config.js       配置 schema 与取值钳制
│  ├─ target.js       provider/model 解析与校验
│  ├─ usage.js        token 账本（读改写、按模型聚合）
│  ├─ settings.js     宿主 settings 服务的读写适配
│  ├─ prompts.js      从 WorkBuddy 提取的提示词（生成物）
│  └─ client.js       浏览器半：按钮、设置页、样式（factory 体）
├─ lib/               构建产物（随包发布，勿手改）
├─ tools/
│  ├─ build.mjs       把 src/client.js 包进 __ModuleLoader__ 信封，产出 lib/
│  ├─ gen-prompts.mjs 从 WorkBuddy app.asar 重新提取提示词
│  ├─ selftest.mjs            浏览器半离线回归
│  ├─ host-selftest.mjs       宿主半离线回归
│  └─ page-render-test.mjs    设置页渲染回归
├─ docs/
│  ├─ behavior.md     按钮行为矩阵
│  └─ troubleshooting.md 排查手册
├─ cordis.patch.yml   插件挂载行
├─ CHANGELOG.md
└─ LICENSE
```

```bash
npm run build        # src → lib
npm test             # 三套离线测试
npm run gen:prompts  # 重新提取提示词（需要本机装有 WorkBuddy）
```

## 常见问题

**Q：点按钮一直转圈，最后「增强失败」。**
先看 `?pe=debug` 的 `t:` 段，再 `curl` 同一个路由（见上方 HTTP 接口）。`curl` 通、页面不通 → 是页面到宿主的通道问题（同源连接被长轮询占满、或中转层丢弃请求），不是插件逻辑；0.8.x 已内置 POST body / GET 查询串双通道重试。详见 [docs/troubleshooting.md](docs/troubleshooting.md)。

**Q：按钮是灰的，提示「先输入内容再增强」。**
草稿为空。要么先输入文字，要么在设置里打开「草稿模式」让按钮常显。

**Q：改了代码但界面没变。**
客户端模块在文档加载时注入，必须刷新页面（`Ctrl+R`），SPA 内跳转不算。

**Q：增强结果不是中文。**
提示词强制「语言与输入一致」。如果输入本身没有语言特征（例如纯符号），模型会按英文处理。

**Q：能换成自己的提示词吗？**
可以。改 `tools/gen-prompts.mjs` 里的提取逻辑，或直接调整 `src/prompts.js` 中的 `ENHANCE_SYSTEM_PROMPT` / `ENHANCE_USER_TEMPLATE`，再 `npm run build`。

**Q：会不会把草稿发到不该去的地方？**
只会发给你自己在设置里选定的 provider（默认沿用会话模型）；路由仅绑定 loopback，账本只写本地 `~/.dsh/prompt-enhance/usage.json`。

## 贡献

1. Fork 并新建分支：`git checkout -b feat/your-idea`。
2. 改 `src/`，**不要**直接改 `lib/`（构建产物）。
3. 跑 `npm run build && npm test`，三套测试必须全绿。
4. 提交信息用 `feat:` / `fix:` / `docs:` 前缀，PR 里说明场景与验证方式。
5. 涉及交互变化的，请同步更新 `docs/behavior.md`；新增行为请补 `tools/selftest.mjs` 断言。

## 许可证

MIT，见 [LICENSE](LICENSE)。提示词文本提取自本机安装的 WorkBuddy，仅用于个人使用场景；如需公开分发请自行确认上游许可。