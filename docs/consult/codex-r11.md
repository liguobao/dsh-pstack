回滚：仍复现 R2 非有限阈值绕过，声明数字合法性与否决计算尚未闭合。

基线：已读两脚本、r8/r10 与 git log -2；验收期间新增 71834c7，最终按 71834c7 → ed4628b 验证。
方法：VM 执行原检查器，夹具变更仅在内存，git show 只读；未执行会写磁盘的验收夹具。

唯一列报反例：完整 R2 full 退役 no-prose，五个不同任务、每任务两臂各三次、产物存在、隔离与盲评均 true。
所有评分均有限：with=7、without=9，verdict=remove；tolerance=1、veto=1 时退出 1，命中单任务否决。
仅将 JSON 中 tolerance、veto 都改为数值 1e400，检查器退出 0，允许删除。
原因：JSON.parse 将 1e400 解析为 Infinity；两阈值只验 typeof，所有差值 2 与 Infinity 比较均不超线。
最小修法：tolerance、veto 均改用 Number.isFinite 校验，并仅在两者有限时执行聚合及否决；补上述拒绝回归例。
本项只涉及数字结构与比较，不涉及消融诚实性、任务代表性、义务穷尽或迁移等价。
