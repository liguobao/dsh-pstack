# Codex r6 — M4 第二轮验收

**回滚：规则文字修正了 r5 的方向，但执行器仍放行未覆盖的整篇删除、漏检 R3 路由，并阻断合法的非 R3 构建。**

审阅：r5 原文、重写版 retirement.md、retirements.json、check-retirement.mjs、build-registry.mjs 的过滤及 SKILL.md Retirement 段。
提交链：e3fc7cb 初版 → 58b9739 revert → 6eaf9f8 重建；当前 retired=[]，尚无实际退役可验。

1. **逐义务覆盖：文字通过，执行不通过。**
- Step 0/R1 和根 SKILL 已禁止“一项替代授权整篇删除”；但 check-retirement:69–70 对所有非 R3 强制正文不存在，合法的局部删除反而报错。
- 具体绕过：删除 no-comments 正文及 registry 条目，只登记一条 claim，check 填现成的 scripts/check-assets.mjs，再加对应决策行；检查器退出 0，不核验旧正文完整义务、红绿样本或删除段落映射。
- 更短路径：删除正文及入口但不登记，retired=[] 时该检查器完全不看删除 diff；它无法发现漏报。
- 必补：固定删除前版本的完整义务表，逐项映射保留/替代段落与证据；允许局部退役保留正文，并从基线 diff 拒绝未登记的删除。不能只审查申报人挑出的义务子集。

2. **R2 版本钉住/复跑/单任务否决/会话隔离：四项均已写回，数据约束未落实。**
- 文档明确模型、配置、技能和仓库版本，复跑命令、单任务严重退化否决线、独立会话/工区及去标签盲评；此处不是缺少条款。
- 具体绕过：evidence=artifact:assets/references/retirement.md、pinned=x、rerun=true，加正文/registry 删除及决策行，检查器退出 0；没有任务、运行、评分、阈值也过闸。
- 必补：结构化四类版本、预注册任务/阈值、每任务两臂各三次的产物和评分、会话隔离记录；检查完整性及单任务否决结果，再由评审核验实验含义。非空字符串不能代表执行证据。
- 重写还丢掉了旧流程的反例恢复要求；须明确真实反例触发恢复，而非仅规定升级后对“新删除”重跑。

3. **R3 降级为取消暴露 + UNKNOWN：文字通过，可达性验收不通过。**
- 正文保留及 status=unrouted 有硬检查；但 retirement.md 宣称该脚本扫描 assets/ 每个链接，实际只查 registry 名字，既不遍历链接也不要求能力复现或 UNKNOWN 记录。
- 具体绕过：保留 no-comments 正文，只去 registry，登记 R3/unrouted；根 SKILL:77 仍指示使用它，coverage.md:69 的正文链接仍有效，缺少能力证据仍退出 0。check-links 只查链接存在，无法补洞。
- 必补：要求固定宿主/插件版本、缺失原语、最小失败复现及替代路径审查；实际扫描根路由/playbook/暴露入口，拒绝残留可调用入口，区分参考引用，并保存 UNKNOWN 与扫描结果。

4. **生成器复活：R3 的通常目录路径已堵住，但实现还有构建阻断。**
- 内存构建验证：退休 no-comments/R3 后不再进入 registry；该进展成立。
- build-registry:93–94 却对每条非 R3 无条件 throw，根本不检查正文是否确实已删除；合法 R1/R2/R4 永远无法 build。须改为核验实际正文状态，再过滤退役项。
- 过滤使用目录名而注册使用 frontmatter name；须在最终 entries 上按退休身份拒绝注册，避免换目录或其他来源重现同名条目。

**新增弱闸也必须补：** R4 只要求 mergedInto 是现存 registry 名，未证明义务已迁入；任指一个 live skill 即退出 0。须逐义务验证目标正文/版本与迁移 diff。决策行还须核验 evidence 与条目一致及 PASS，当前仅匹配 decision 前缀。

验证边界：用 Node REPL 执行原脚本的内存文件系统夹具，未修改输入文件或生成 registry；上述 R1/R2/R3/R4 放行、R1 局部保留拒绝均已复现。空清单基线为 60 项通过；shell 缺 node/npm，未声称完整 npm check 通过。
