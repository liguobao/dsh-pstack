# Cursor r2

## 结论
1. **Q1：全量注册 60（拓扑 A）**。§7 推翻了「3.6k catalog 税」：`modelInvocable:false` 不进模型 catalog。按上游 frontmatter 设 flag，成本≈0（仅 `setup-pstack` 进 catalog）。「功能全量」= 用户可显式调全部 skill/playbook；与 catalog 成本同时满足。无理由为省税而选 B/C。
2. **Q2**：多数改写成 DSH 流程；transcript/像素/TLA 语料类「保留流程+标注替代」；`ketchup-video`/`make-bot-ui` 明确不做。
3. **Q3**：精确改写加载路径指令 + 一份翻译索引；禁止全量散文重写。
4. **Q4**：见下可执行断言。同意 §6 分工，但**先定索引再并行**，且双方审样以本目录两个 sample 为范式。

## Q1 拓扑
选 **A 全注册**，flag 镜像上游：34/35 能力 skill + 路由 skill `modelInvocable:false`/`userInvocable:true`；`setup-pstack` 可保持 model-invocable。原则仍作资源叶子，不必为省税拆注册。B/C 在正确前提下只丢直接调用面（`/interrogate`），无成本收益。旧 `dsh-mapping`「60 条进首轮」陈述作废，应随移植改正。

## Q2 Cursor 独占处置
| 项 | 结论 | 一句 |
|---|---|---|
| autopilot-full | 改写 | owner=`subagent`+worktree；审计=`schedule_create`；证明=`browser_*`/`bash`/项目 verify skill |
| autopilot-stack | 改写 | 同上；堆叠是流程，非 cloud 原语 |
| shipping | 改写 | `git patch-id`+`gh` 可移植 |
| babysit | 改写 | `gh` 清评论/冲突/CI |
| setup-pstack | 改写 | `list_subagent_models`+`ask_user_question`；写入 `assets/references/models.md`（或项目约定规则），禁 `~/.cursor/rules` |
| automate-me | 改写 | 写 `.dsh/skills/*-mode/` 或插件 assets；无 `/create-skill` |
| create/maintain-verification-skill | 改写 | 生成项目 skill，驱动面用 `browser_*`/`bash` |
| create/maintain-formal-verification-skill | 改写 | 同上，输出证明/模型检查脚本入口 |
| no-comments | 改写 | `subagent`+内联 comment-sicko brief（无 `subagent_type`） |
| eval | 保留+标注 | 流程保留；transcript 卫生改 `cordis_inspect_*`/会话轨迹，路径非 Cursor |
| visual-parity | 保留+标注 | 金标 harness 必须在仓内；驱动用 `browser_*`，像素 diff 仍靠仓内工具 |
| recall | 保留+标注 | 挖历史改 `cordis_inspect_*`+git/gh+decision trail；禁 `~/.cursor/.../agent-transcripts` |
| statechart | 保留+标注 | 流程+scripts 可随包；TLC/Lean/mise 作宿主前置，缺则报停 |
| ketchup-video | 不做 | 无视频合成原语；用 ketchup+`present` |
| make-bot-ui | 不做 | Cursor webhook/routines/Tailscale bot UI 无对等物 |

## Q3 改写策略
**精确改写加载路径 + 翻译索引**（~1260 行不散文重写）。
- **必须改（静默空转）：** `Task`/`subagent_type`→`subagent`/`subagent_fork`/`workflow`；`environment:cloud`→本机+worktree；`/loop`→`schedule_create`；`control-ui`/`control-cli`→`browser_*`/`bash`/verify skill；`AskQuestion`→`ask_user_question`；todolist→`todo_write`；`~/.cursor/rules`→models 资源；`/create-skill`→写 skill 文件；Cursor transcript 路径；`/deslop`→unslop；cloud id 探活→trail 侧效应判据。
- **可原样留：** 门禁判据、patch-id 规则、原则名引用、平台无关纪律、步骤编号与验收句。
- 索引一处维护；样本即本目录两个 `cursor-sample-*`。

## Q4 验收（可检查）
1. 资产面：22 playbook + 35 能力 skill + 1 路由 + 24 原则叶子均在包内；Q2「不做」两项在索引标 `wont-port` 且路由不链死调用。
2. 注册面：`plugin_manager`/Inspect 可见全部 user-invocable；模型 catalog 仅含允许 model-invocable 的条目（期望 `setup-pstack`，其余 false）。
3. 禁词面：对 `assets/` 跑断言——无未标注的 `Task(`、`/loop`、`control-ui`、`environment: "cloud"`、`~/.cursor/rules`、`agent-transcripts`。
4. 烟测：显式调 `pstack-mode`→读 playbook；调 `arena` 能 `todo_write`+`subagent`/`workflow` fan-out；调改写后的 autopilot-full 步骤 2/4/6 原语名均为 DSH。
5. 索引面：翻译表覆盖 §Q2 全部改写项，且与 `dsh-mapping.md` 一致（含 §7 对 catalog 的更正）。

## §6 分工
同意 Lead / Codex playbooks / Cursor skills；**反对「未锁范式就开写」**——以本轮 sample + 索引为唯一风格源，再并行；互审只报可证伪问题。
