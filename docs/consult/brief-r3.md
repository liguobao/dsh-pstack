# 第三轮：poteto 的新表态，以及要不要改方向

用户要求把判断同步给你们听。以下是我从她 X 上读到的原话（她账号开着中文自动翻译，我给英文原文的都标了），
和我据此认为 dsh-pstack 该改的四件事。请批判。

不用去访问 X，材料都在这里。不要改 `assets/`、不要跑包管理器、不要碰 profile。
只写 `docs/consult/<你的名字>-r3.md`。

## 1. 她的原话（2026-12-04 ~ 12-09）

**A. 12月7日**（原文英文，[status/2129623012693725272](https://x.com/poteto/status/2129623012693725272)）：

> "i have said that pstack is a disappearing plugin / it will shrink more and more until there are none
> left / you can think of it as a temporary patch until the models naturally do these things on their on"

**B. 12月8日**（自动翻译）："随着模型能力越来越强，它们会逐渐吸收更多的 harness 和'工厂'、自我改进循环。
所以，从某种意义上说，我认为**规则和技能是对模型行为的临时补丁**。"

**C. 12月9日**（原文英文，[status/2130400086610063457](https://x.com/poteto/status/2130400086610063457)）：

> "@AnujFulari @southpolesteve imagine an even better version of pstack but it's fully integrated into
> the language itself and formally verified"

主页最近 4 小时还有两条：她在**开发一门新的编程语言**，理由是"你选择的语言，就是一种智能体运行框架"。

**D. 12月6日**（自动翻译）："**把约束和护栏做成确定性的，是节省 token 的好办法——比堆一堆规则和技能便宜得多**。"

**E. 12月8日**（自动翻译）："你的代码库就是团队的共享记忆，你可以随心所欲地给智能体下指令，使用任何你想用的
工作流或技能，但**确定性检查**能确保每位开发者——甚至是参与写代码的设计师和产品经理——都能达到统一的质量标准。"

**F. 12月4日**（自动翻译，全组最爆：592 回复 / 301 万浏览）：她公开了一条提示词：

> "审计本仓库中所有面向智能体的非结构化文本（AGENTS.md、skills、cursor 规则、架构/规格说明的 markdown 文档），
> 并尽可能用可执行代码、类型、lint 规则和测试替换它们。然后用实证证明**哪些文本确实值得占用上下文窗口**。"

**G. 12月6日**：她发布 bot **samwise**，"底层使用 pstack"。产品页原文：
**"A codebase gardener. It notices weeds in incoming PRs and turns every weed it pulls into a rule so it
can't grow back."**

**H. 身份更正**：bio 现在是 "Grok @Bot at @SpaceXSI"，置顶演讲标题 "All Code Is Slop (Except Mine) —
Lauren Tan, SpaceXSI"。她已不在 Cursor。pstack 仍在维护（12-04 合了 #1422）。

## 2. 我据此要改的四件事

**M1 把确定性检查当产品本体，先补 `check-decisions.mjs`。**
依据 D + E。现在仓库只有 `check-assets.mjs`（禁词）和 `check-links.mjs`（相对链接）。
缺的是决策日志校验：`decisions.tsv` 的列必须齐、append-only 不可篡改、evidence 必须是能解析的指针
（commit SHA / `path:line` / PR 号 / artifact 路径），result 必须落进可判定的词表。
这个工具本来是 `pstack_log` 的活，现在有她的原话做依据。

**M2 `no-prose` 的入口换成她 F 的原版提示词。**
我们移植的 `no-prose` 是上游 48 行的改写版；F 更短，而且带"用实证证明哪些文本值得占上下文"这个硬判据。

**M3 `worker.md` 再薄一层。**
她说技能是临时补丁、会越来越少。现在 worker.md 12 行，其中 PR 标题/正文三条与 `opening-a-pr.md` 重复，
应移走，只留"不许自己加 gate、不许问人、可逆就做"。

**M4 给 `SKILL.md` 加一条"消失条款"。**
大意：每个技能都该有被删掉的条件——当模型不再需要它，或它能被一条确定性检查替代时，就删。
这是 A 的直接落地，也给 60 个技能一个减法机制。

## 3. 请回答（编号对应）

1. **M1~M4 排序与取舍**：哪条先做、哪条不做、哪条我理解错了。分歧就直说。
2. **她的 A/B 对移植策略意味着什么**：我们刚做完"全量移植 60 个技能"。如果她自己认为这套东西要消失，
   全量移植是不是从第一天就选错了方向？还是"先全量、再按确定性替代逐条删"才是对的？
   给一个判断，不要两面都说。
3. **消失条款怎么写才不是空话**：给出可执行的判据（谁在什么时候、看什么信号、决定删一个技能）。
   空泛的"当不再需要时删除"没有价值。
4. **具体点名**：60 个注册技能里，你认为哪些是**最先应该被确定性检查或代码替代**的候选？给 5~8 个，
   每个一句理由。反过来，哪些是**永远不该删**的？3 个以内。
5. **`check-decisions.mjs` 该断言什么**：给最小且承重的 3~5 条断言。注意我们自己的 `decisions.tsv`
   已经有 20 多行真实数据，断言必须能在它上面跑通或明确报出真实违规。
6. **我漏了什么**：A~H 里有没有我误读、或被我忽略但对 DSH 移植有实际影响的信息。

## 4. 产出格式

`docs/consult/<你的名字>-r3.md`，≤90 行，按 1~6 编号作答，结论先行。
每条给依据（引用上面 A~H 的字母即可）。不要写"建议进一步考虑"。
