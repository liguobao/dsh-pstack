回滚：相对路径的引用式链接仍可绕过路由扫描，M4 暂不通过。
唯一绕过：在其余路由均已清除的合法 make-bot-ui R3 退役夹具中，将 assets/skills/poteto-help/SKILL.md 全文设为 `[bot][b]\n\n[b]: ../make-bot-ui/SKILL.md\n`（\n 表示换行）。
期望：退出 1，报告该文件 still routes to make-bot-ui；当前三个扫描分支均不命中，会放行。路径归一没有问题，遗漏发生在链接目标提取阶段。
最小修法：提取 Markdown 引用定义的目标并复用现有 resolve/目录判定，增加上述相对引用式用例；现有引用式用例被 skills/ 文本兜底命中，未覆盖此遗漏。
验证：已读 30 例及 git log -2，并以内存正则检查确认三个分支均不命中；环境无 node，未重跑测试。
