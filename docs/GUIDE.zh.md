# dsh-pstack

[English](GUIDE.md) · [README](../README.zh.md)

把 Lauren Tan 的 [pstack](https://github.com/cursor/plugins/tree/main/pstack) 移植到 DeepSeek Harness：角色分工、playbooks、可引用的原则、全部 skills，入口只有一个：`/pstack`。

没有构建步骤。Host 侧是一个普通 ES 模块，设置卡片是一个浏览器模块。

```
60 个已注册 skills · 22 个 playbooks · 24 条可引用原则 · 10 章上游指南
598 个文件与上游逐字相同 · 39 个翻译 · 6 个新增 · 0 个缺失
```

## 安装

```sh
plugin_manager install_bundle target=/本仓库/路径
```

或者在某个 profile 的 `cordis.patch.yml` 里以链接包形式引入：

```json
{ "dsh-pstack": "link:/本仓库/路径" }
```

链接包不会热重载：改完代码要 `remove_bundle` 再 `install_bundle`。

## 进入与退出

`/pstack` 载入工作流程技能与生效设置，可以在同一条请求里附上任务。
输入时预览标识，技能实际载入后确认开启。需要入口别名时，在 `Aliases` 中添加。

`/pstack-off` 通过宿主原生命令退出，长历史会按门槛压缩。

## 设置

插件页上有一张卡片，列出 provider 会注入到模式正文里的每一项，所以模型读到的就是你设的。

`/pstack` 通过普通技能入口载入，支持 `/pstack 任务描述`；没有同名原生命令。`/pstack-off` 仍是原生退出与压缩命令。标识根据当前会话实际写入的技能指令更新，预览正文或在其他会话载入技能都不会开启当前会话。

### 角色

五个角色各指一个模型，另有三档模型池，给需要多个模型的任务用：

| 角色 | 形状 | 它决定什么 |
|---|---|---|
| feature-refactoring | single | 写代码与重构（上游名 feature, refactoring） |
| bug-fix | single | 定位并修一个缺陷 |
| perf-issue | single | 先测量，再优化 |
| hillclimb | single | 一步步把指标推向目标 |
| judgment-and-prose | single | 评审、做取舍、写字 |

### 按任务切换

卡片里三档：

- **gated**：`/pstack` 声明一次，本次会话一直有效。
- **per-task**：`/pstack` 只覆盖声明它的那个任务。任务报告完成后模式结束，下一条请求按单模型处理，要再打一次 `/pstack` 才回到模式。一个会话里既有严肃活又有随手问题，选这一档。
- **always**：不用声明。

标识跟着你选的档位走：per-task 下只对声明的那次请求点亮，输入框空着就是模式已关。

技能一旦被读进会话就留在历史里，无法"卸载"。所以档位的作用方式是——正文末尾的设置块告诉模型：纪律覆盖当前这次请求，还是覆盖整个会话。

`/pstack-off` 是宿主命令，不需要先让模型读取整段历史来执行退出。它等待当前 Agent 空闲，记录退出指令；历史达到 `exitCompactMinTokens` 门槛（默认 8000 Token，不计系统消息）时调用一次 DSH 原生压缩，短对话跳过。压缩会缩短后续请求实际携带的历史，原始会话日志保留。后续由当前 Agent 正常处理，不再启动判断或执行子代理。命令不带参数，完成后再发送下一条请求；压缩失败会明确报告，退出指令仍会保存。门槛可在插件配置中调整。

### 模型池

方案竞选取强池与中池各一条，且不同厂商；交叉评审取强池，且不是作者厂商；并行执行取弱池；对抗评审取中池，且不同厂商。池里的路由可以带推理等级，写成 `provider/model@high`。池内按顺序取第一条能解析的路由；池为空则回退到会话模型。哪类活用哪个池是写死的，不再让你维护九套映射。

模型清单是问宿主 `llm` 服务要的，不是读配置文件，所以列出来的就是这台机器真正能调的。推理等级来自每个模型自己的适配器：`mimo-v2.6-flash` 只给 `off, high`，`deepseek-v4-pro` 给 `off, low, high, max`。角色留在「跟随会话」就跟当前会话同一个模型。

### 本地 CLI

一个角色可以不指模型路由，而指一个本地命令行 agent——Codex、Cursor，或你自己加的任何东西。模式正文会说明：去跑那个二进制、用它自己的非交互参数，不要走 `subagent(model=…)`。

这台机器上没有的 CLI，对这张卡片来说不存在：它不会出现在列表里。装好它、或者填入它的绝对路径，它才"诞生"。来源有三种标签：`ACP`（`ds-harness-remote` 配的）、`扫描`（在 `PATH` 或应用包里找到的）、`自加`（你手动添加的）。

### 协作时机

多模型协作默认不开。默认 `gated`：只有本次会话里声明过 `/pstack` 之后，角色、模型池和验证用 CLI 才生效；在那之前一个模型干活。改成 `always` 则不要求先声明。

一轮正在跑的时候，编辑框下方会出现一个 16px 的土豆姐小档标（`conversation.composer.dock`），头像由 `/dsh-pstack/avatar.png` 提供。DSH 自己的状态圆点是外壳 chrome，没有可占的座位，所以这个小档标是「并排出现」而不是「替换」。

### 验证用 CLI

换一个厂商做独立评审。这一步的意义在于：作者给自己的产物发签证不算签证。

### Provider 字段

- **Aliases** — 逗号分隔的额外命令名，默认留空。
- **Auto-invoke** — 允许模型自己选中该模式，不必人来打。默认关：开了每轮多一行目录开销。
- **Decision log** — 长任务和无人值守运行写决策行的地方，默认 `decisions.tsv`。
- **Verification bar** — `standard` 或 `strict`。`strict` 拒绝任何没有粘贴命令输出的完成声明。

## 为什么是这个形状

pstack 是 60 个 skills。在 Cursor 上这很便宜，因为目录按需加载。在 DSH 上，`@deepseek-ai/dsh-tool-skill` 按 `isModelInvocable` 过滤模型目录（第 229 行），所以标了 `modelInvocable: false` 的 skill 在模型侧零开销，同时仍然能从人类命令面到达（第 199 行）。

上游自己已经把 35 个能力型 skill 里的 34 个标成 `disable-model-invocation: true`。照抄这个 frontmatter，就能以几乎零目录成本做完整移植——所以 60 个全部注册，而只有 `setup-pstack` 出现在模型目录里。

playbooks 和原则叶子是 `assets/` 下的普通文件，哪一步用到才按路径读。只有 `SKILL.md` 正文是预先加载的。

## 目录结构

```
index.js                          Host：schema、技能 provider 与插件组装
client.js                         浏览器：设置卡片（十二栏栅格）
cordis.patch.yml                  两行：skill-pstack、preset-poteto
assets/SKILL.md                   模式正文
assets/skills/<name>/SKILL.md     35 个能力型 skill，各自带资源基址
assets/playbooks/*.md             22 个 playbook
assets/references/principles/     24 条原则叶子
assets/references/coverage.md     逐文件移植状态，生成物
assets/references/dsh-mapping.md  Cursor → DSH 的翻译索引
assets/agents/                    delegated-brief 模板、Comment Sicko
assets/guides/                    上游指南 10 章
assets/automations/               benny 包，保留但未移植
lib/detect-models.mjs             读已配置路由、凭据名、本地 CLI
lib/settings.mjs                  defaults, migration and Active settings
lib/settings-route.mjs            authenticated HTTP settings and diagnostics
lib/model-catalog.mjs             model discovery, efforts and route health
lib/mode-command.mjs              shared native command lifecycle
lib/exit-mode.mjs                 /pstack-off and native compaction
lib/mode-state.mjs                process-local session mode records
scripts/                          注册表、覆盖率、fidelity、DSH 用语检查
docs/FIDELITY.md                  与上游的权威比对
docs/consult/                     与 Codex、Cursor 的评审记录
```

## 验证

```sh
node scripts/check-assets.mjs      # 没有遗留未标注的 Cursor 原语
node scripts/check-links.mjs       # 每个被引用的路径都存在
node scripts/check-decisions.mjs   # 决策日志符合它自己的规则
node scripts/build-registry.mjs    # 60 条
node scripts/build-coverage.mjs    # 重新生成覆盖率表
node scripts/report-fidelity.mjs   # 重新生成 docs/FIDELITY.md
```

`check-assets.mjs` 存在的理由：遗留原语不会大声失败——agent 读到一个它做不到的步骤，然后继续往下走。检查让它变得大声。

装好后的活体检查：`skill(name="pstack")` 必须报 `not available for model invocation`（已注册，且策略生效），`/pstack` 必须出现在命令面。设置卡片在插件那一行上：行内渲染一句话摘要，进条目页渲染完整表单。

## 移植状态

`docs/FIDELITY.md` 是与上游 checkout（提交 `ea36ce9a`）的比对，由 `scripts/report-fidelity.mjs` 生成：

```
598 相同 · 39 变更 · 6 新增 · 0 缺失
```

翻译只做一件事：把 Cursor 原语换成等价的 DSH 原语，其余不动；`assets/references/dsh-mapping.md` 列了对照表。有四项在 DSH 里没有等价物，在使用处都写明了：`ketchup-video`、`make-bot-ui` 的唤醒路径、Cursor 的云端验证通道、Cursor 规则文件。

## 致谢

pstack 是 MIT 许可，版权归 Lauren Tan。原则文本逐字复制；playbook 与 skill 正文为适配 DSH 做了翻译。见 `NOTICE` 与 `LICENSES`。

[维护指南](DEVELOPMENT.md)说明宿主模块边界与测试入口。
