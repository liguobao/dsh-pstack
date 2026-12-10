回滚：仍有斜杠命令代码跨度绕过路由检查，属于 r8 已枚举的根调度边界。

基线：git log -2 为 ef6b177 → 71834c7；已读两脚本及 r8/r11。
Number.isFinite(tolerance/veto) 和相对/兄弟路径修复已确认。
唯一反例：合法 R3 partial 退役 make-bot-ui，移除注册及其他路由，保留正文、能力块、义务表和 PASS 决策行。
在 assets/SKILL.md 加入 Invoke `make-bot-ui` for bot UI，原检查器退出 1；仅改为 Invoke `/make-bot-ui` for bot UI，退出 0。
原因：pathPattern 的代码跨度分支只匹配裸名称，未匹配斜杠命令；最近提交虽声称覆盖，当前实现仍遗漏。
最小修法：仅将代码跨度分支改为匹配反引号内的可选 `/` 加 skill；补上述无路径链接的斜杠命令拒绝用例。
验证：VM 执行原检查器，夹具仅在内存；未运行写磁盘的验收脚本，未计入语义项。
