回滚：R2 仍可凭 keep 删除正文、重复任务凑数或缺失运行产物过关，R3 仍漏扫引用式调度链接。

基线：git log -2 为 195621c → 5d3db67；已读指定三文件及 r8 边界。
方法：Node REPL/VM 执行原检查器，输入删改仅在内存，git show 只读；未执行会写磁盘夹具的验收脚本。
以下四项均独立复现退出 0，输出为 1 recorded / 59 skills still registered / all obligations dispositioned。

1. R2 的 keep 未约束退役动作。no-prose 设 full、移除正文和注册、义务为 ablated；五任务各两臂三次，t1 的 with=2、without=8、veto=3。
   verdict=remove 时退出 1；仅改为 keep 即退出 0，同一严重回退仍完成删除。应让退役动作要求 remove，keep 不得授权消融。
2. R2 未校验任务 ID 唯一性。tasks 放五个相同的 {id:"t1", historicalFailure:true}，runs 仅保留 t1 两臂各三次，共六条，仍退出 0。
   同一个桶被重复计算五次；应要求至少五个不同任务，并校验任务与运行记录的关联。
3. R2 未校验运行产物存在。保留五个不同任务及三十条完整评分记录，将每条 run.artifact 改为不存在的 samples/does-not-exist-output.json，仍退出 0。
   应校验每次运行的产物引用及存在性；这只证明材料齐全，不要求机器证明实验诚实。
4. R3 漏扫 Markdown 引用式链接。make-bot-ui 保留正文、移除注册，填写完整 capability，在 assets/SKILL.md 增加以下实际调度，仍退出 0：
   For bot UI, invoke [make-bot-ui][retired-bot].
   [retired-bot]: skills/make-bot-ui/SKILL.md
   当前正则仅识别内联链接及精确单反引号名称；应解析引用式链接并检查目标。
