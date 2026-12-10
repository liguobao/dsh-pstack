# Codex r2

## Q1. 选 B：36 个可调用入口，原则与大资源按需读取

- 注册 `pstack-mode` + 35 个能力 skill；保留 `/arena`、`/interrogate` 等独立入口，先验宿主实际调用语法，不靠正文声称支持。
- 24 条原则保留完整正文、稳定名字与索引，能力正文明确读取相应资源；失去原则的独立 slash 入口是入口损失，不是零差异；原则推理内容与引用能力不减。
- 不选 C：把全部直接调用改成路由参数，对已经习惯上游入口的用户是实质退步。不选 A：原则主要是被引用的纪律，不值得另付 24 个 catalog 条目。
- B 仍付约 2.5k tokens，不能宣称零税。把 36 条 description 压成触发条件，长说明移入正文；以宿主首轮实际渲染测量税额，不用禁模型调用冒充不注入。
- 全量按能力与交付物定义：22 playbook、35 skill、24 原则、2 agent 行为定义、10 章指南与 README/图片、benny 11 文件及所有脚本/语料/许可证均入清单；路由另计。大文件只随包交付，不塞首轮。
- Cursor 的入口名、云隔离、跨供应商席位、历史检索、webhook 唤醒须逐项披露差异；资源存在不等于能力完成。外部依赖未接通的条目标为 blocked，不算已通过功能验收。

## Q2. 逐项处置

以下原语按 brief 的 DSH 清单使用；清单没证明的参数、持久化、隔离与交付能力一律先探测，不编造 API。

- `autopilot-full`：**改写成 DSH 等价流程**。`subagent` 分配 owner、`workflow` 扇出、worktree 隔离；`schedule_create` 心跳，保留授权、head/CI/合并与停写门槛。没有云 VM 故障隔离，必须披露。
- `autopilot-stack`：**改写成 DSH 等价流程**。复用 full，但心跳每次读 stack 覆盖规则；只到 verified，保持父分支、restack 与 patch-id 判据，禁止自动合并。
- `shipping`：**改写成 DSH 等价流程**。独立 `subagent` 验证，真实驱动用 `browser_*` 或已验证终端驱动；保留连续 verified 前缀、逐个合并、读回状态与 ceiling，调度不代替实际 merged 证据。
- `eval`：**保留流程但标注替代物**。用独立 `subagent` + 隔离目录/worktree 与 `workflow`；禁用继承实验上下文的 `subagent_fork`。候选工具轨迹须由宿主可用记录提供；无轨迹不能证明零污染，无异厂模型则披露跳过 judge。
- `babysit`：**改写成 DSH 等价流程**。保留三种 mode、forge CLI/watcher 与冲突即停；持续轮询由 `schedule_create` 承载，不授予 merge/rebase 权限。远端回复仍须用户授权。
- `visual-parity`：**改写成 DSH 等价流程**。`browser_*` 抓相同状态，现有图像 diff 工具判零；有界修复循环交给 `workflow`，长期任务才调度。非浏览器表面要求具名可用驱动，不能拿浏览器替代桌面证明。
- `ketchup-video`：**保留流程但标注替代物**。保留真实素材、字幕、hold 测量和逐页 QA；外部本地渲染器替代 Cursor 渲染，`present` 交付须验证视频支持；无内嵌能力给文件链接，失败按原文只报 calls，不能称视频完成。
- `make-bot-ui`：**保留流程但标注替代物**。替换 routine/密钥卡为外接 webhook→已验证 DSH 运行入口与服务器端密钥配置，保留 UI、本地转发、Tailscale 和无害探测；`schedule_create` 不是 webhook 接收器。没有该入口则 blocked，不杜撰 routine API。
- `setup-pstack`：**改写成 DSH 等价流程**。角色/预算写普通项目文件 `.dsh/pstack-models.md`，路由与能力显式读取；用当前 `subagent` schema/已暴露模型清单确认 model 与 effort，探测不到用继承或询问。它不是宿主自动加载规则，不写 profile。
- `automate-me`：**改写成 DSH 等价流程**。保留挖掘、访谈、归类、起草、unslop、PR；`ask_user_question` 访谈，按已验证 DSH skill provider 路径/格式生成文件并验证发现。缺历史时仅用用户提供材料并披露覆盖范围；此名称不是定时任务。
- `statechart`：**保留流程但标注替代物**。原有 TLA+/Lean 脚本、语料与 soundness/退出码保留；终端运行，`present` 展示已生成图，Pele 改为可用的具名 Mermaid 渲染器；Java/Lean/渲染器缺失明确 blocked。
- `create-formal-verification-skill`：**改写成 DSH 等价流程**。生成宿主可发现的项目 skill；保留真实代码映射、边界、sync commit、破坏性变体必须失败、还原复验与 statechart 资源读取。
- `maintain-formal-verification-skill`：**改写成 DSH 等价流程**。改 skill 查找路径，保留逐 commit 对齐、先运行、区分 drift/bug、不得弱化属性与 blocked 不推进 sync commit。
- `create-verification-skill`：**改写成 DSH 等价流程**。直接生成 DSH 项目 skill 和 feature map，`browser_*`/现有具名驱动取证；保留 launch/doctor/drive/evidence/cleanup 与运行一次才交付的标准。
- `maintain-verification-skill`：**改写成 DSH 等价流程**。`workflow` 扇出只读源码审查，协调者独占 live 驱动；保留每 feature 覆盖、失败后 doctor、证据跨 cleanup 存活与 clean/changed/blocked。
- `recall`：**保留流程但标注替代物**。只读宿主实际提供的当前工作区历史/导出记录及可用共享数据源；找不到历史就披露缺口，不能扫描 Cursor 路径或把当前对话称为全历史。
- `no-comments`：**改写成 DSH 等价流程**。把完整 `agents/comment-sicko.md` 行为文件路径交给 `subagent` 读取，不假装注册了同名类型；保留六步、拒绝/重跑、精确例外、范围与约束编码审批。

benny 同样纳入全量：分诊/复现/修复流程改成 `workflow`，周期入口用 `schedule_create`；Slack 读写和报告渠道依赖已连接且获授权的适配器，缺失就是 blocked。两份 agent 定义随包保留，作为 worker brief 加载。

## Q3. 精确改写所有可达指令 + 翻译索引，逐份审读，不全文重写

- 必改：工具名/参数、spawn 类型与模型 slug、规则与历史路径、资源相对路径、skill 调用语法、调度生命周期、云隔离假设、密钥卡/webhook/展示动作，以及安装后失效的上游脚本位置。
- 「加载路径」包括路由→playbook→能力→agent→reference→helper→生成产物与心跳 prompt；只改入口会把旧命令留给子任务，翻译索引不能代替现场指令。
- 原样留：rubric、盲测、patch-id/CI/head 绑定、真实表面证明、只修可证实问题、授权/停写、边界纪律、形式验证 soundness、普通 Git/forge 命令（先确认 CLI 可用）。
- 索引逐项记录原语→替代物→能力差异→依赖→证据，不藏 unsupported；2 个样本保留原步骤、门槛和 reply，只改必要指令。
- 同意第 6 节分工；Codex 22 playbook、Cursor 35 skill、Lead 负责共享路径/模型配置/registry/agent/指南/benny 适配与集成。交叉审只报有原文或运行证据的问题。

## Q4. 五条可执行验收断言（后续落地执行，本轮不冒充已通过）

1. **覆盖闭包**：用固定上游 commit 的 manifest 逐项比对 22/35/24/2、指南/图片、benny 11 文件及递归依赖；脚本解析全部本地链接并断言目标随包存在，资源按哈希验证，指令按改写记录验证，无缺项/悬空路径。
2. **入口与税额**：在两个不同 cwd 的全新 DSH 会话枚举 catalog，断言恰有 36 个本插件入口且无重复；逐个显式加载并检查正文和实际资源基址，抽测 `/arena`、`/interrogate`；记录首轮实际 token 增量与模型不可调用策略，不以 provider 单测替代。
3. **无静默旧原语**：对正文、agent、helper、生成模板、调度 prompt 扫描 `Task`、`control-ui`、`control-cli`、`/loop`、`~/.cursor`、`/create-skill` 及旧 slug；每个命中必须是标明的历史说明或迁移案例，可执行位置零命中；35 skill + 22 playbook 逐份核对原步骤与判据。
4. **真实运行**：对 Q2 每项留下通过/blocked 与证据；arena 至少两路隔离产物→judge 或披露跳过→graft→验证，autopilot 在临时仓库验证新 head 重验/停写/不越权合并，stack 验证 no-merge；另实跑调度恢复、视频、webhook、两类验证生成及维护、statechart、recall、benny，不能用工具名替换计作通过。
5. **可复用交付**：在干净临时目标安装发布包并验证启停/重载无重复注册，回归既有 10 playbook/24 原则；确认不写 Cursor 规则或 profile、不引入未披露后台任务，列出所有外部依赖/入口损失；必要能力 blocked 未清零前只能报「资源齐备、功能未全验」。
