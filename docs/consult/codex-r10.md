回滚：仍实际复现相对路由漏扫和非有限评分绕过聚合两项机器可判缺口。

1. R3 相对链接仍可到达退役正文。以完整合法的 make-bot-ui 退役为底，移除注册和原路由，保留正文与 capability。
   在 assets/skills/architect/SKILL.md 加入 `[the bot UI skill](../make-bot-ui/SKILL.md)`，检查器退出 0；该链接解析到仍存在的退役正文。
   仅把链接改为等价的 `../../skills/make-bot-ui/SKILL.md` 即退出 1，报告 still references。
   应按来源文件解析、规范化相对链接目标；只匹配 `skills/<name>/` 字面量不能证明路由移除。
2. R2 非有限评分使聚合失效。五任务、每任务两臂各三次、产物存在、remove、tolerance=1、veto=3；各任务 with=7、without=9 时退出 1，mean drop 2.00。
   仅把 t1 两臂六条 score 的 JSON 数值改为 `1e400`，其他四任务保持差值 2，检查器反而退出 0，允许 full 删除。
   JSON.parse 将该数值读成 Infinity，typeof 仍为 number；t1 差值 Infinity-Infinity 得 NaN，均值亦为 NaN，阈值比较全部失效。
   应要求评分、阈值和计算结果为有限数；这是声明数字的合法性与计算正确性，不涉及消融诚实性。

复现：读取指定两脚本及 git log -2（4789e05 → 195621c）；Node REPL/VM 执行原检查器，输入变更仅在内存、git show 只读；同法执行现有 20 项验收均符合预期。
