# dsh-pstack 第二轮：全量移植

v0.1 已经装上了（`plugin_manager` 返回 `application: applied`），但它是**裁剪版**：1 个 skill、10 份 playbook、24 条原则。
用户现在要求 **pstack 的功能全量移植**。这是第二轮简报，读它，然后按第 5 节产出。

不要改 `assets/` 之外的东西。不要跑 pnpm / npm。不要碰 profile。

## 1. 现状（已核实）

```
/Users/zhaozian/code/dsh-plugin/dsh-pstack
index.js                provider，77 行，注册单个 skill `pstack-mode`
assets/SKILL.md         99 行路由正文
assets/playbooks/       10 份（bug-fix feature refactoring investigation prototype
                        perf-issue hillclimb multi-phase-plan autonomous-run opening-a-pr）
assets/references/      原则索引 + 24 叶子（逐字移植）+ dsh-mapping + models + decision-log
```

已生效证据：Inspect `Config` 有 `include:skill-pstack`；`skill(name="pstack-mode")` 返回
`not available for model invocation`，说明注册成功且策略在生效。

## 2. 全量意味着什么（清单，来自上游）

上游 pstack 有：

| 类别 | 数量 | 说明 |
|---|---|---|
| routing skill | 1 | `poteto-mode`，110 行，含 22 playbook 路由 + 24 原则内联索引 |
| playbooks | 22 | 共 320 行 |
| 能力 skill | 35 | 共约 940 行 SKILL.md（不含 poteto-mode） |
| principles | 24 | 已全量移植 |
| subagent 定义 | 2 | `poteto-agent`（10 行）、`comment-sicko`（32 行） |
| 指南 | 10 章 + README | 2.3 MB（含配图） |
| automations | 1 包 | benny（11 个文件，Slack 报告分诊） |

35 个能力 skill 的名单（括号是本轮要判的移植难点）：

`architect` `arena` `swarm` `interrogate` `figure-it-out` `blast-radius` `benchmark-checklist`
`tdd` `unslop` `no-comments` `no-prose` `how` `why` `teach` `recall` `sharpen` `reframe`
`in-your-own-words` `bro` `ketchup` `ketchup-video`(视频合成) `show-me-your-work`
`reflect` `correct` `automate-me` `setup-pstack`(写 ~/.cursor/rules)
`create-verification-skill` `maintain-verification-skill`
`create-formal-verification-skill` `maintain-formal-verification-skill` `statechart`(TLA+/Lean + 4.6MB 语料)
`make-bot-ui`(Tailscale + webhook) `technical-writing` `typescript-best-practices`

## 3. 关键数据：catalog 税是真的

60 个 skill 的 frontmatter description 合计 **14,327 字符 ≈ 3.6k tokens**。DSH 把它渲染进首轮，
每个会话、每个项目都付。上游在 Cursor 上敢这么干，是因为 Cursor 的 catalog 按需加载。

三种拓扑，成本与保真度不同：

| 拓扑 | catalog 条目 | 成本 | 代价 |
|---|---|---|---|
| A 全注册 | 60 | ~3.6k tokens/会话 | 忠实；陌生项目也要付 |
| B 路由 + 能力 skill 注册，原则沉资源 | 36 | ~2.5k | 少 24 条，原则靠名字引用 |
| C 只注册路由，其余全资源 | 1 | ~60 tokens | 零税；但 `/interrogate` 这种直接调用没了，得 `/pstack-mode interrogate ...` |

## 4. 四个待决问题

**Q1 拓扑。** 在「全量移植」的约束下选 A/B/C，还是别的形状？给出一个可辩护的答案，并说明
「功能全量」与「catalog 成本」怎么同时满足。如果你选 B 或 C，说清楚那个差异对用户是损失还是
可接受的等价物。

**Q2 Cursor 独占功能的处置。** 逐条给结论，三选一：`改写成 DSH 等价流程` / `保留流程但标注替代物` / `明确不做并记录原因`：
`autopilot-full` `autopilot-stack` `shipping` `eval` `babysit` `visual-parity`
`ketchup-video` `make-bot-ui` `setup-pstack` `automate-me` `statechart`
`create-formal-verification-skill` `maintain-formal-verification-skill`
`create-verification-skill` `maintain-verification-skill` `recall` `no-comments`
（`control-ui`/`control-cli`、cloud subagent、`/loop`、`~/.cursor/rules`、Cursor `/create-skill` 都不存在。
DSH 有：`subagent` `subagent_fork` `workflow` `schedule_create` `browser_*` `ask_user_question`
`todo_write` `create_goal`/`update_goal` `present` `cordis_inspect_*` `plugin_manager`）

**Q3 改写策略。** 35 个 skill + 22 个 playbook 约 1260 行。是全量重写，还是「精确改写加载路径上的
指令 + 一份翻译索引」？给出判据：哪些句子必须改（会静默空转的），哪些可以原样留（平台无关的纪律）。

**Q4 验收标准。** 「全量移植完成」的可检查定义是什么？给出 3~5 条可执行断言。

## 5. 本轮产出（两件事，都要做）

**A. 设计答案** 写进 `docs/consult/<你的名字>-r2.md`，≤100 行，按上面 Q1~Q4 编号作答，结论先行。

**B. 风格样本** 直接改写**两个文件**，作为后续批量改写的范式，写进：
- `docs/consult/<你的名字>-sample-playbook.md` ← 改写上游 `skills/poteto-mode/playbooks/autopilot-full.md`
- `docs/consult/<你的名字>-sample-skill.md` ← 改写上游 `skills/arena/SKILL.md`

样本要求：保留原有步骤结构和判据，把每个 Cursor 原语换成 DSH 原语或明确标注的替代物；
不新增步骤；不写解释性前言；长度不超过原文 1.3 倍。

## 6. 分工提案（你可以反对）

- **Lead（我）**：拓扑定案、provider 与注册表、路由正文、翻译索引、最终验收、安装与提交。
- **Codex**：playbooks 全部 22 份的 DSH 化改写（320 行，结构稳定，适合一次做完）。
- **Cursor**：35 个能力 skill 的 DSH 化改写（按上游原文逐份处理）。
- **双方**：审对方改完的产物一轮，只报能证明的问题。

反对就说反对，并给出你认为更省时间的切法。

不要动其他文件，不要安装任何东西。

## 7. 追加事实（Q1 的前提被推翻了，以此为准）

我读了宿主源码 `@deepseek-ai/dsh-tool-skill/src/index.ts`（asar 内，`read` 工具可读）：

- 第 229 行：`const skills = snapshot.skills.filter(isModelInvocable)` 之后才生成 catalog。
  **所以 `modelInvocable: false` 的 skill 不进模型 catalog，成本是 0，不是「仍在 catalog 里」。**
- 第 142/149 行：`skill` 工具对非 modelInvocable 的技能直接报 `not available for model invocation`（已实测到这条报错）。
- 第 199 行：另一条路径按 `isUserInvocable` 收集，供人用的命令面。
- 第 28 行：`DEFAULT_CATALOG_DESCRIPTION_MAX_LENGTH = 500`，catalog 里 description 会被截断。

再对照上游：35 个能力 skill 里 **34 个自带 `disable-model-invocation: true`**，只有 `setup-pstack` 没有。
也就是说上游自己的设计就是「人显式调用」，只有 setup 允许模型自动触发。

推论：**全量注册 60 个 skill 并把 modelInvocable 按上游 frontmatter 设置，catalog 成本是 0（只有 setup-pstack 那一条会进 catalog）。**
Q1 的「3.6k tokens」是错的前提。请按这个事实重答 Q1：现在还有理由不注册全部 60 个吗？
