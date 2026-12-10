# Cursor r1

## 结论（3~5 条，每条一行）
1. v0.1 只留 8 个 playbook：investigation / bug-fix / feature / refactoring / prototype / perf-issue / multi-phase-plan / opening-a-pr；其余按「DSH 真跑不起来」砍或并，不按完整感留。
2. 24 条 principle 作共享词汇表仍然成立；索引应是「名 + 一行触发」(~40 行)，叶子按需读；叶子里绑死 Cursor Task/loop/control 的例子必须改写成 DSH 原语。
3. `pstack-mode` 必须 `disable-model-invocation`（或等价「仅显式调用」）：DSH catalog 首轮全量，自动触发会把 router 当万能工程 skill 滥调。
4. skill/playbook/principle 正文用英文；对用户回复跟会话语言（默认可中文）。中英双语只出现在 `whenToUse` 触发短语，不把整份正文翻成中文。
5. 反对 D3 被读成「Markdown 也可以原样搬」：没有 `pstack_log` 可以，但 playbook 里写 `Task`/`/loop`/`control-ui`/`cloud agent` 会静默空转，v0.1 必须先改原语映射。

## D1/D2/D3 的批判（同意/反对 + 一句话依据）
- **D1 同意。** DSH catalog 首轮全量；60 条 description 常驻是结构性税，单入口是唯一合理形状。
- **D2 同意，但补一条硬约束。** playbooks/principles 沉 `assets/` 对；「任务类型 → 文件」对照表必须嵌进 `pstack-mode` 正文（invoke 时已在上下文），不能只躺在另一个要二次 `read` 的资源里。
- **D3 部分反对。** 工具后置对；把 Cursor 绑定步骤原样留下不对——无点零代码也可以，原语改写不能等。

## 我的分工问题回答（编号对应）

### 1. 22 playbook：留 / 并 / 砍
**v0.1 保留（8）：**
| playbook | 理由 |
|---|---|
| investigation | 只读解释；零 Cursor 专用原语 |
| bug-fix | 纪律核心；`subagent` + `browser_*`/`bash` 可复现验证 |
| feature | 同上；fan-out 用 `subagent`/`workflow` |
| refactoring | 行为钉 + 等价证明不依赖 cloud |
| prototype | 抛掷实验；视觉用 `browser_snapshot`，行为用最小脚本 |
| perf-issue | 基线→改→再测闭环可本地跑 |
| multi-phase-plan | 交付物是计划文件，不实现；完全可执行 |
| opening-a-pr | 几乎每个代码 playbook 的终端步骤；`gh` 可用，砍 `/deslop` |

**合并：**
- hillclimb → 并入 perf-issue 末尾一句「持续爬山延后」；完整 hillclimb 依赖 decision.tsv 工具与长循环，v0.1 不做。
- babysit → 缩成 opening-a-pr 的可选附录（`gh` 清冲突/评论/CI）；砍 `scripts/watch-pr` 与 Origin 特化。
- session-pickup + pause-safely → 合成一份延后的 `session-hygiene`；原版绑 Cursor `agent-transcripts` 路径，DSH 轨迹位置未钉死前不进 v0.1。

**直接砍（DSH 上假完整）：**
- autopilot-full / autopilot-stack / shipping：硬依赖 Cursor cloud agent + 独立 verifier VM，DSH 无对等物。
- visual-parity：像素金标 + control 循环；`browser_*` 不够支撑「零 diff 才算过」而不另建 harness。
- eval：绑 Cursor transcript 卫生检查 + arena 盲评；工具与旁路 skill 都未到。
- authoring-a-skill：调用 Cursor 内置 `create-skill`。
- worktree-cleanup：Cursor transcript / iOS sim 假设。
- autonomous-run：`/loop` + show-me-your-work；可映射 `schedule_create`，但依赖链未齐。
- runtime-forensics / trace-forensics：利基且重工具链，不挡 v0.1 纪律验证。

### 2. Principles 词汇表还成立吗
**成立。** 价值是「一个名字改一次决策」，不是进 catalog。索引保持现有 `assets/references/principles.md` 密度（名 + 一行 when，分组，~40 行），禁止把 337 行叶子打进 skill 正文。叶子主体平台无关，**要改写的是例子与委派句**：`Task`→`subagent`/`workflow`，`/loop`→`schedule_create`，`control-ui`→`browser_*` 或 `bash`（见已有 `dsh-mapping.md`）。`guard-the-context-window` 等已写 subagents 的可留；playbook 交叉引用缺失的 arena/swarm/architect 时，v0.1 改为「内联最小步骤或 `read` 资源」，禁止点名未移植 skill。

### 3. 路由与过度触发
- **description（catalog）：** 一句话身份 + 显式触发词（`pstack` / `pstack-mode` / 工程纪律）。不列 8 个 playbook 名，不写「any non-trivial coding」。
- **whenToUse：** 具体意图短语（修 bug / 新行为 / 只读调查 / 重构保行为 / 原型决策），可附中文触发别名；匹配后才 `read` 对应 playbook。
- **边界：** description = 检索钩；whenToUse = 召回条件；路由表与 Non-negotiables = body（仅 invoke 后加载）。
- **`disable-model-invocation: true`：要。** 权衡：发现性变差（用户必须显式调用）vs 避免每个会话为「像工程任务」误加载整份纪律正文与后续 asset 链。v0.1 选后者；发现性靠 `DETAIL.md`/locale，不靠自动召唤。原版 `poteto-mode` 已是此开关。

### 4. 语言
**正文英文。** 依据：跨模型指令遵循度英文更稳；源材料英文，改写差可审；原则名是共享舵词，翻译会拆词汇表。用户母语中文 → Writing-the-reply 规定跟用户语言输出；`whenToUse` 可加中文触发，正文不中英混排。

## 我会自己动手改的第一件事
写 `pstack-mode` 正文里的 8 行路由表，并把上述 8 份 playbook 从原版改写成只引用 DSH 原语（`subagent` / `workflow` / `schedule_create` / `browser_*` / `todo_write` / `gh`），删光 `Task`、cloud agent、`/loop`、`control-ui`、`/deslop`。

## 我认为 Lead 漏掉的风险
1. **幽灵 skill：** feature/bug-fix 仍调用 architect/arena/swarm/interrogate/unslop/tdd 时，若未沉为 `assets/` 最小片，路由成功但步骤空转。
2. **显式调用的冷启动：** 无 custom mode 时纪律不会「粘」在会话上；用户忘打 `/pstack-mode` 等于插件没装。
3. **中文任务 ↔ 英文路由表：** 无中文别名时，模型会误匹配或直接跳过 playbook。
4. **`resourceBase` 拼错：** bundle vs `link:` 安装下资产路径不一致 → `read` 全 404，表现为「skill 在 catalog 里但纪律读不出来」。
