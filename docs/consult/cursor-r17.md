# Cursor r17 — M4 第十三轮验收
读：`check-retirement.mjs` 路由扫描段、`git log -2`（`6fcc8051` 不动点折叠 → `898f6de1` 改为 resolve）。
## 裁决
**回滚：`resolvePath` 只处理 `](` 内无空白的目标，以及含 `/` 的代码跨度，整文件上的 `<name>/SKILL.md` 退出扫描。同级引用式 `[id]: ../make-bot-ui/SKILL.md` 指向退役正文，扫描沉默；带标题或尖括号的内联目标也进不了 resolve。`//` 与折返两条新负例追加在 `assets/SKILL.md`（该文件已有 `` `make-bot-ui` ``），且 `../make-bot-ui//SKILL.md` 解析到仓库根下的 `make-bot-ui/SKILL.md`，到不了 `assets/skills/make-bot-ui/`，30 例锁不住这次归一。**
