# Cursor r3

## 结论
1. **先 M1，再 M4，同周做 M3；M2 只改入口句、不砍正文。** 不做「只加消失条款不写检查」。(D,E,F,A)
2. **全量移植没选错**——正确路径是「先全量库存 → 用确定性检查逐条删」。没有库存就无法做 F 的实证删减。(A,B,F)
3. **消失条款必须绑替换物 + 实证信号**，否则是空话。(A,D,F)
4. **最先可被检查吃掉的是规范/格式类 skill**；编排与对抗类几乎永不删。(D,E,F)

## 1. M1~M4
- **先做 M1。** D/E 的产品本体是确定性护栏；没有 `check-decisions.mjs`，M4 没有可替对象，show-me-your-work 的格式半边也删不掉。
- **次做 M4。** A 的落地；但条款正文必须引用第 3 题判据，禁止「模型够强就删」这种不可执行句。
- **同批做 M3。** 与 opening-a-pr 重复的三条是纯浪费；薄化成本低、立刻省子代理上下文。
- **M2 部分反对。** F 应成为 `no-prose` 的首段/description；不要用 F 那一行提示词替换现有 4 步（尤其 Step 3 盲测消融）。F 是目标句，现移植版是可执行程序。
- **理解偏差：** 把 A 读成「少移植」是错的；A/B 说的是生命周期终点，不是 Day-0 砍库存。

## 2. A/B × 全量移植
**判断：先全量、再按确定性替代逐条删，才是对的。** 全量不是信仰膨胀，是 F 要求的待审计语料；没有 60 条就无法证明「哪些文本值得占窗口」。A/B 说补丁会消失，前提是先有补丁可被检查/模型吸收。Day-0 稀疏移植只会把减法变成猜测。

## 3. 消失条款（可执行）
每个 `SKILL.md`（或 registry 元数据）必须有 `retire-when:`，满足**任一删除闸**才可开删 PR：

| 闸 | 谁 | 何时 | 信号 | 动作 |
|---|---|---|---|---|
| R1 替换 | 改检查的人 / CI | 替换检查合入且主分支绿 ≥1 个发布周期 | 存在脚本/lint/测试，对 skill 文档里点名的历史失败用例 `exit≠0`；skill 正文无「检查未覆盖」的操作例外 | 删 skill + registry + 所有链接；CI 挂上该检查 |
| R2 消融 | `/no-prose` 执行者 | 一次预注册剪枝评测结束 | 按 F：无该 skill 的臂在预注册规则下不差于有它的臂（中位数+探针）；transcript 证明该 skill 未被打开或打开无增量 | 按规则删；禁止评测后找理由留 |
| R3 宿主不可达 | 移植维护者 | 覆盖率审计 | coverage/`wont-port`：无 DSH 原语对等且 90 天无成功调用证据（如 ketchup-video、make-bot-ui） | 移出 registry，正文可留 `assets/` 作参考 |

**硬禁：** 无 R1/R2/R3 证据不得删；R1 的检查必须进 CI，不可只活在聊天里。(A,D,E,F)

## 4. 点名
**最先被确定性检查替代（7）：**
1. **typescript-best-practices** — `as`/`any`/exhaustiveness 等本就是 tsc/ESLint 域。(D,F)
2. **show-me-your-work**（格式半边）— 列齐、单行、指针、词表 = `check-decisions.mjs`；审计/跨模审查半边可缩成短 playbook。(D,E)
3. **no-comments** — 评论禁令/密度可 lint；Sicko 审美判断另挂。(D,F)
4. **technical-writing** — 标题层级、句长、禁词用 Vale/markdownlint；Diátaxis 判断留文档。(D,F)
5. **unslop** — AI 套话词表进 `check-assets` 类禁词表；修辞品味不可全自动化。(D,F)
6. **benchmark-checklist** — 「有无基线/重复次数/限位器」可对产物做 schema 断言。(D,E)
7. **opening-a-pr / worker 内 PR 标题正文规则** — `type(scope)` 与六标题可用 PR lint；应从 skill/worker 迁出。(D,E)（playbook 规则，但占子代理上下文，优先吃掉）

**永远不该删（≤3）：**
1. **pstack** — 路由与证据优先入口；删了只剩散装检查，无任务编排。(A 的「消失」指叶子，不是拔根)
2. **arena**（或 **interrogate**）— 多模型对抗/嫁接是判断，不是 lint。(B)
3. **correct** — 与 G 的 samwise 同构：把野草变成规则的工厂；删了就停写检查。(G,F)

## 5. `check-decisions.mjs` 最小断言
对照本仓已提交的 `decisions.tsv`（~30 行）：
1. **表头与列数**：首行恰为 `ts/phase/decision/why/evidence/result`；每行恰好 6 个 tab 字段、无空行。→ 当前应通过。
2. **单元格单行**：字段内禁止 `\t`/`\n`。→ 当前应通过。
3. **`ts` 可解析为 ISO8601**（允偏移）。→ 当前应通过。
4. **`evidence` 指针语法**：匹配 `^[0-9a-f]{7,40}$` 或 `path(:line)?` 或 `#?\d+`/`PR \d+` 或已存在的 artifact 路径；**拒绝整句叙述**。→ **应对当前日志报真实违规**（如 `provider returned 1 candidate...`、`du -sh assets = 7.4M`、`candidates 60, bodies ok 60...`）。
5. **`result` 受控词表**：起步用 `decision-log.md` 的谓词（`tests green|reverted|INCONCLUSIVE|open|PASS|applied|done|fixed|…` 先收编本仓已出现的短词，禁止逗号从句）。→ **严格按文档四词会几乎全军覆没——必须先扩词表再执法，或首版只 warn 词表、fail 指针**。
6. （可选承重）**append-only**：`git log -p -- decisions.tsv` 中对已推送行的修改/删除 ⇒ fail；只允许文件尾追加。

不要断言「why 必须引用原则名」——那是散文，违背 D。

## 6. 漏读 / 误读
- **G（samwise）被低估：** 方向不仅是「少 skill」，而是 **weed→rule 闭环**；M1 + `correct` 才是产品，单纯 M3/M4 减法不够。(G,D)
- **C + 新语言：** 终局是「语言内嵌 + 形式化验证的 harness」，不是永恒维护 60 份 Markdown。移植 KPI 应改成「每年有多少 skill 行被检查替换」，而非「注册数接近上游」。(C,A)
- **F 强于 M4 草稿：** 删除信号是消融分数，不是「感觉模型变强了」。(F)
- **H：** 她已不在 Cursor；不要赌 Cursor 原生吸收 pstack。DSH 应优先宿主无关的检查与脚本，减少对 Cursor 原语翻译层的长期依赖。(H)
