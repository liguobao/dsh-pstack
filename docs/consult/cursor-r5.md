# Cursor r5 — 验收第 3 项（M4 退役条款）

对照：`assets/references/retirement.md`、`assets/SKILL.md` Retirement、`coverage.md`、`cursor-r3.md` §3、`git log -2`（`f872ab69` 关 check 洞 → `e3fc7cba` 三闸）。registry / playbook / `npm run check` 均无 retire 元数据或接线。

## 1) 裁决
**继续：条款已从口号变成可点名的三闸 + 无证据不删 + 同变更接线，方向对，不回滚。**

## 2) 相对我 r3 三闸表的落地改动（逐条）
| 闸 | 改了什么 | 对不对 |
|---|---|---|
| R1 谁 | 去掉「/ CI」共署，只留写检查的人 | 对；CI 应落在 Then，不必当 Who |
| R1 何时 | 删「主分支绿 ≥1 发布周期」 | 对；浸泡是日历，不是证据 |
| R1 信号 | 收成 fail/pass 样本 exit 码；**丢掉「正文无检查未覆盖的操作例外」** | **错**；可在残留例外仍活着时删 skill |
| R1 动作 | 「进 CI」弱化为「挂到真会跑的路径」 | 可接受（`npm run check` 算），但须可核验 |
| R2 谁 | `/no-prose` 执行者 → skill owner | 对；所有权比绑死一个 skill 名清楚 |
| R2 何时 | 扩到模型升级 / 剪枝前 | 对 |
| R2 信号 | 写成 ≥5 任务×±skill×3 worktree + 盲评 + 容差；丢掉 transcript「未打开」证明 | **对且更可执行**；「未打开」易与 R3 混淆 |
| R2 动作 | 强制 `decisions.tsv` PASS + evidence | 对，比我原文硬 |
| R3 信号 | `wont-port` → coverage 标记 + `preserved` | **命名对**（贴合本仓词表）；但「marks it」仍模糊 |
| 总入口 | 全局 Retirement 段，**未**落 per-skill `retire-when:` | 半对：Codex 反对照抄口号；但缺可机器读的元数据（见下） |

## 3) 少了什么才『可执行』
1. **per-skill 元数据**：目标闸、历史失败夹具路径、R2 任务清单/容差指针（不必散文口号）。
2. **CI/check**：`retire(*)` PR 必须带 gate id + 可解析 evidence；R1 替换检查须进 `npm run check`。
3. **批准人**：谁 merge（owner ≠ approver）；现只有 Who runs。
4. **R2 runner / R3 会话查询**：90 天「无成功调用」今日不可证伪。

## 4) 三闸外 / 该删的
- **不要删任一闸**；也不要加「本月未用」（文件已正确禁止）。
- **补回 R1 例外覆盖句**（属 R1 修补，非新闸）。
- **可选 R4 合并退役**：正文并入另一 skill/playbook 且链接清零——消融过重时的出口。
- **R3 收紧**：须显式 `preserved`/不可达标记 + 90 天证据，禁止用 as-is 注册项的沉默当信号。
