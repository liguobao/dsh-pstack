# Cursor r9 — M4 第五轮验收

读：`check-retirement.mjs`、`test-check-retirement.mjs`、`retirement.md`、`git log -2`（`5d3db672` partial/清单钉死 → `195621c` experiment 结构 + code-span）。

## 裁决
**继续：本轮四项新增已落到字段与负例，不回滚；无异议。**

## 四项是否闭合
| 本轮新增 | 落到 | 闭合？ |
|---|---|---|
| R2 结构化 experiment + 否决线重算 | `experiment.pinned.{model,config,skillRevision,commit}`、`tasks`(≥5+`historicalFailure`)、`runs`(3/臂、`score`/`isolated`/`blind`)、`tolerance`/`veto`/`verdict`/`rerun`；checker 重算 median/mean/单任务 veto | **是**（含 veto 负例） |
| R3 capability 五字段 | `hostVersion`/`pluginVersion`/`missingPrimitive`/`repro`/`alternatives`；`repro` 须在盘 | **是** |
| code-span 路由扫描 | 除豁免外扫 `` `skill` ``；残 span 负例 | **是** |
| obligation.`source` + R1 红绿 `samples` | `source` 非空；`samples[{check,input,expect}]` 须含 fail+pass 且路径在盘 | **是** |

## 还差什么
无异议。
