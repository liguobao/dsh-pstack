# Codex r7 — M4 第三轮验收

**回滚：新增结构检查有效，但仍放行无覆盖删除、无实验消融和无迁移合并，并在构建时破坏局部退役。**

基线：git log -2 为 456c690 → 6eaf9f8；按工作树 retirement.md（含未提交增补）验收，retired=[]。
方法：Node REPL/VM 执行原检查器、构建器和十项验收，文件系统及子进程替换为内存适配；未运行真实 npm check，未生成磁盘 registry。
结果：空清单 60 项通过；现有十项验收全部符合预期。以下绕过均独立夹具实跑，非推测。
共同设置：登记项 approver=YG；除专测决策证据外，添加指向 docs/retirement/<skill>.json 的 PASS 行。

1. **逐义务覆盖与局部退役：未闭合。**
复现：删 no-comments 正文及注册，只列 `no commented-out code survives a diff → replaced:scripts/check-assets.mjs`，R1/full 退出 0；原六步中的复核、重跑、授权和报告义务全部未登记，也无红绿样本。
清单固定时，未登记删除确实退出 1；但同时从 manifest 删去 no-comments 行，保留 retired=[]，删除正文及注册后退出 0（59 项），所谓 frozen 没有基线约束。
最小必改：把完整义务表绑定删除前提交及正文段落，核对前后 diff 和每项处置；R1 附可执行红绿样本；从可信基线拒绝清单缩减及漏报正文删改。

2. **R2 版本钉住／复跑／否决：未闭合。**
复现：删 no-prose 正文及注册，R2/full；四个 pinned 值全填 `x`，rerun=`node scripts/check-assets.mjs`，evidence 指向仅含一条 `judgment → ablated` 的义务表，退出 0；任务、运行、评分、否决线均不存在。
最小必改：读取并校验四类实际版本、预注册任务/评分/聚合/阈值、至少五任务×两臂×三次产物及隔离/盲评记录；关联专用复跑器并计算单任务否决；补回真实反例触发恢复。

3. **R3 可达性与 UNKNOWN：部分闭合。**
复现：no-comments 保留正文、移出 registry，R3/partial、unrouted、UNKNOWN，capability 指向仅含 `all → retained` 的义务表，退出 0；assets/SKILL.md:77 的 `no-comments` 调度指示原样存在。
普通 Markdown 链接负例已退出 1；UNKNOWN 缺失负例也被拒绝，但能力文件只验存在、不验内容，代码跨度路由未扫描。
最小必改：校验宿主/插件版本、缺失原语、失败复现和替代路径审查；把根调度代码跨度等实际入口纳入扫描并保存结果，保留 UNKNOWN 和正文。

4. **生成器复活与构建阻断：前者已补，后者换了形态。**
复现：full R1/R2/R4 均可构建 59 项；R3 亦不复活；另目录 alias 的 frontmatter 仍叫 no-comments 时，构建明确拒绝。
但 partial R1 保留正文并删一句、保持注册，check 先退出 0；build 却过滤所有 retired 名，产出 59 项；再 check 退出 1：`a partial retirement keeps the skill registered`。
最小必改：构建器仅过滤 full 或 R3；最终身份检查允许仍应注册的 partial；验收增加 partial 的 check→build→check 往返。

5. **新增 R4：未闭合。** 删 no-comments 正文及注册，R4/full、mergedInto=architect，义务仅写 `all original obligations → moved:architect`；architect 正文完全不改，仍退出 0。
最小必改：逐项绑定源义务、目标版本和目标段落，核验迁移 diff 或已存在覆盖证据；不能以目标名字在 registry 代替迁移。

6. **决策行：PASS 已补，证据一致性未补。** R1 把唯一决策行 evidence 换为 retirement.md，仍退出 0；R2 换成不存在的 `artifact:fake/retirement/no-prose.json` 也退出 0；FAIL 负例退出 1。
最小必改：所有 gate 精确解析并核对决策 artifact 路径、存在性及其与义务表/实验产物的关联，替换 R2 的 includes 子串检查；把上述实际绕过各补成拒绝用例。
