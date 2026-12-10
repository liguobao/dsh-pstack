# Cursor r4 — 验收第 1+2 项（只读）

对照：`scripts/check-decisions.mjs`、`scripts/test-check-decisions.mjs`、`.decisions-baseline`（→ `33cc524`）、`decisions.tsv`（33 数据行）、`assets/references/decision-log.md`、`git log -3`（`33cc524` 纳入日志+检查 → `366ec4b` 冻基线 → `930434c` 验收测试）。本轮 shell 不可用，未实跑 exit 码；裁决基于源码与提交消息只读核对。

## 1) 裁决
**继续：M1 的机器半边已落地（检查器 + 入 git + 字节冻结 + 反例测试 + 挂上 `npm run check`），不应回滚。**

## 2) 必须马上补的缺口
1. **写入器与检查器分裂**：`show-me-your-work` 仍教 `tests green` / `reverted` / `INCONCLUSIVE` / `open` 与软指针句式；按 skill 新写的行会被检查器直接 FAIL。同步 skill 与 `decision-log.md`（后者还写着「默认不进 git」，与本仓已冻结的产品轨迹矛盾）。
2. **缺基线未 fail-closed**：文件头声称 missing baseline → exit 2，实现却静默变成「无祖父、全表严审」——丢失 append-only 承诺，或把历史叙述行打成违规洪水。应缺标即 exit 2。
3. **验收缺口**：测试未覆盖无效 `commit:`（Codex r3 明示的六类反例之一）；`pr:` 永久只 warn，离线不可核验的证据永远不会红。
4. **（次急）** 检查只证指针存在，不证内容支撑 `decision`——这本属判断半边，但 Close-out / Attention 若不同步，PASS 行会给人「已审过对错」的错觉。

## 3) 四指针 + 四词会不会丢掉「哪些决策值得记」？
**不会。** r3 把 show-me-your-work 拆成格式半边（现由检查器吃）与判断/审计半边；「记什么」仍在 `decision`/`why` 与 writer 规则（只记分叉、完成+验证、转向/回滚、阻塞、修闸），检查器自己写明不评判对错。收窄 evidence/result 反而把叙述逼回 `why`，避免证据格变成散文垃圾桶。真风险是作者只写易 PASS 的路径行、少记 pivots/blockers——那是纪律问题，不是词表造成的信息丢失。
