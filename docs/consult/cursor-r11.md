# Cursor r11 — M4 第七轮验收

读：`check-retirement.mjs`、`git log -2`（`4789e05` 关四绕过 → `ed4628b` 相对路由 + 有限分）。

## 裁决
**继续：本轮两处已落到字段与负例，不回滚；score 闭合，路由仍有一处实质缺口。**

## 两处是否闭合
| 本轮新增 | 落到 | 闭合？ |
|---|---|---|
| 路由 `skills/<name>(?![\w-])` | `pathPattern`；负例 `../skills/<name>/…` | **半**：含 `skills/` 段的相对链已拒；`../<name>/SKILL.md` 兄弟链仍逃逸（树内 `poteto-help` 即此形） |
| `run.score` 须有限 | `Number.isFinite(run?.score)`；负例 null | **是**（亦拒 Infinity/`1e400`） |

## 还差什么
1. 路由按来源文件解析并规范化相对链接目标，拒 `../make-bot-ui/SKILL.md` 这类无 `skills/` 字面量却仍达退役正文的链。
