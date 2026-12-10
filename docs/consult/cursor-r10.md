# Cursor r10 — M4 第六轮验收

读：`check-retirement.mjs`、`test-check-retirement.mjs`、`git log -2`（`195621c` experiment/code-span → `4789e05` 关四绕过）。

## 裁决
**继续：本轮四项拒绝已落到字段与负例，不回滚；无异议。**

## 四项是否闭合
| 本轮新增 | 落到 | 闭合？ |
|---|---|---|
| keep 不得授权删除 | `deletesText`（full 或任一 `ablated`）且 `verdict !== 'remove'` → 拒；负例「keep while deleting」 | **是** |
| 任务 id 须 5 个不同 | `taskIds.size < 5` + `size !== tasks.length`；负例「repeats one task five times」 | **是** |
| 每条 run 的 artifact 须在盘 | `run.artifact` 为字符串且 `existsSync`；负例「missing artifacts」 | **是** |
| 路由扫任何 `skills/<name>/` 字面量 | `text.includes(skills/${skill}/)`；负例 reference-style 链 | **是** |

## 还差什么
无异议。
