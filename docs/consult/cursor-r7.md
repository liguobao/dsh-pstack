# Cursor r7 — M4 第三轮验收

读：`retirement.md`、`retirements.json`、`skills.manifest.json`、`check-retirement.mjs`、`test-check-retirement.mjs`、`build-registry.mjs`、`git log -2`（`6eaf9f88` 义务闸 → `456c690` 拒四条绕过）。`retired: []`；工作区 `retirement.md` 有未提交改动。

## 裁决
**继续：r6 六点已落到字段/扫描/样例，不回滚；R2 artifact↔pin 与活登记措辞、schema 分家未齐。**

## 六点是否闭合
| r6 缺口 | 声称落到 | 闭合？ |
|---|---|---|
| approver | `entry.approver` 非空 | **是**（≠author 仍散文） |
| R2 pin + runner | `pinned.{model,config,skillRevision,commit}` + `rerun`=`node scripts/…` 且脚本在盘 | **半**：未验 `evidence` artifact **内含**四 pin；`rerun` 可指任意现存 script，非 ablation runner |
| R3 UNKNOWN+capability | `usage==='UNKNOWN'` + `capability` 文件存在 | **是** |
| 链接扫描 | routing-only：`assets/**/*.md` 链 `skills/<name>`，豁免 guides/coverage/dsh-mapping/retirement | **是** |
| schema 样例 | doc JSON 样例含 approver/obligations | **半**：样例把 `obligations` 写在 entry 上；真源是 `docs/retirement/<skill>.json`；`retirements.json` 仍无字段表 |
| 活登记 | manifest 冷冻 + 静默删除失败 | **半**：放弃了 `retire-when`，但 Step 0 未写死「仅退役时登记」 |

## 还差什么（字段 / 命令）
1. R2：`evidence`=`artifact:<path>` 内嵌/对得上 `pinned` 四键；或 checker 读 artifact 交叉比对；可选专用 `node scripts/rerun-ablation.mjs`（勿复用 `check-assets`）。
2. schema：样例拆成 `retirements.json` entry（无内联 obligations）+ `docs/retirement/<skill>.json`；note 列 R1/R2/R3/R4 字段。
3. 活登记：Step 0 明示「仅退役时写 register」；或补 live `retire-when`/任务指针。
4. 小漏：Enforcement §9 称 evidence 须点 register，代码仅 R2 查 `retirement/${skill}.json`；补齐全闸或改口。`test-check-retirement.mjs` 缺缺 `approver`、坏 `rerun`、缺 `capability` 用例。
