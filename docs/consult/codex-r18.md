# Codex r18
1) 撤销正确，retirement 机制及其 30 例没有撤多，无须恢复；上游没有要求逐技能退役协议，旧检查器的绕过也不再是迁移验收项。
但回归仓库标准尚未完成：`assets/playbooks/feature.md` 去掉了 architect、arena、interrogate 路由，`assets/playbooks/investigation.md` 去掉了 why、unslop 与 throughput checkpoint；这些不是 DSH 原语翻译，应恢复上游语义并审完其余差异。
2) `scripts/report-fidelity.mjs`、`docs/FIDELITY.md` 须固定上游 URL 与 commit（本地 checkout 为 `ea36ce9a157adb2d05bcf9b7aa757e5c4b259edc`），按两树并集递归核对，覆盖 worker、技能附属脚本/资源、guides、automations；当前 48/35/1 仅覆盖 84 个选定条目，不能发现整项漏迁。
比较时显式映射 `agents/poteto-agent.md` → `assets/agents/pstack-agent.md`，不能只把后者算 extra；`docs/FIDELITY.md` 为各项差异补具体翻译理由，不能由行数差推出“全部刻意且正确”。
`assets/skills/show-me-your-work/SKILL.md`、`assets/references/decision-log.md`、`scripts/check-decisions.mjs`、`scripts/test-check-decisions.mjs` 须对齐：上游结果是开放文本，示例含 `saved 120 reference screenshots`，start 行 evidence 可为 agent ID；当前封闭词表与仅文件/commit/PR 指针规则仍拒绝合法上游输入，且移植正文擅改了两条示例。
`scripts/build-coverage.mjs`、`assets/references/coverage.md`、`assets/references/dsh-mapping.md` 须如实区分原样、翻译、替代与未实现；例如 worktree-cleanup 实有差异却标 as-is，show-me-your-work 的格式也并非 unchanged。
`README.md`、`README.zh.md`、`docs/DETAIL.md`、`docs/DETAIL.zh.md`、`NOTICE` 须同步上述范围；NOTICE 仍称部分 playbook 被丢弃，与现树不符。
完成还需真实宿主证据，写入 `docs/FIDELITY.md`：新会话显式入口、60 项调用策略/resourceBase、设置重载，以及改写原语的实际流程；视频、webhook、benny、跨厂商评审等缺口逐项标未实现/降级，不能计成功能全迁移。
3) 保留 `scripts/check-assets.mjs`、`scripts/check-links.mjs`、registry/provider、fidelity 报告及决策日志检查的结构/历史保护部分：它们分别证明翻译可执行、路径可达、资产可加载、差异可追溯和 append-only，均有移植或上游规则依据；不保留额外的退役门禁或封闭结果语法。
旧 `decisions.tsv` 与 `.decisions-baseline` 保留历史，不为消除已撤文件的旧指针重写记录；当前冻结前缀通过不等于那些旧证据已复验。
核验为只读源码与本地上游 diff；宿主 PATH 无 node，未运行 JS 检查/测试，也未把旧自报当本轮实测。仅写本文件。
