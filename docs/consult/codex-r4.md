# Codex r4 — 第 1+2 项验收（转述）

Codex 这次跑在只读沙箱里，写 `docs/consult/codex-r4.md` 的权限申请被拒（`approval request failed`），
所以下面逐字转述它的输出，未做改写。被审文件未被它修改。

> 偏离判断：指针字符集收窄可接受，但越界路径、#0、未解析 PR 放行不可接受；四词结果与 r3⑤一致。
> --strict 无基线仅用于全量协议诊断可接受，不能作为②的验收；普通模式缺基线继续不可接受。
> 冻结精确前缀豁免③④⑤正是 r3 方案，可接受；①仍须全量运行，②保护前缀，不随 HEAD 扩大豁免。

它没有给出单行「继续/回滚」裁决，因为没有写成文件。按上面的逐条判断读，结论是：方向继续，
但三处放行必须收紧（越界路径、`pr:…#0`、未解析 PR），以及普通模式缺基线不能静默降级。

## 逐条处置

| Codex 指出 | 处置 | 位置 |
|---|---|---|
| `#0` 放行 | 文法改成 `#[1-9]\d*`，`#0` 现在落到「not a pointer」 | `scripts/check-decisions.mjs` POINTERS |
| 未解析 PR 放行 | 默认判违例；要放行必须显式 `--allow-unverified-pr`，否则报 `cannot be verified offline` | 同上，pr 分支 |
| 普通模式缺基线静默降级 | 改为 exit 2 并说明原因；`--strict` 保留为唯一的全协议诊断入口 | 同上，baseline 判定 |
| 冻结前缀豁免 | 已经是 r3 方案：前缀只做 ① 结构检查，不随 HEAD 扩大 | `.decisions-baseline` 单文件单提交 |
| 越界路径 | 已拒（`pointer leaves the repository`），本轮补了对应断言覆盖 | 路径分支 |

补充：`--strict` 下的 34 条历史违规仍照实输出，不改写历史。
