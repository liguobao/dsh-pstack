# dsh-pstack 设计简报（给 Codex 与 Cursor 的同一份底稿）

我们要一起做一个 DeepSeek Harness（DSH）插件：`dsh-pstack`。仓库 `git init` 过，位置
`/Users/zhaozian/code/dsh-plugin/dsh-pstack`。

读这份简报后再动手。你的产出写进 `docs/consult/<你的名字>-r1.md`，不要改其他文件。

## 1. 目标

把 [pstack](https://github.com/cursor/plugins/tree/main/pstack)（作者 Lauren Tan，MIT）
那套"工程纪律层"搬到 DSH 上，做成一个可 `install_bundle` 的插件。核心不是把 Markdown
复制过来，是让它对齐 DSH 的原语，并且比原版更省上下文。

源材料在 `/tmp/pstack-repo/pstack`（稀疏克隆，只含 pstack 子树，README、skills/ 60 个、
playbooks/ 22 个、agents/ 2 个、docs/guide 10 章）。可以直接读，但**不要修改它**。

## 2. 运行环境事实（已核实，不要凭记忆推翻）

- DSH Desktop，profile `desktop`，profile 目录 `~/.dsh/profiles/desktop`。
- 已装 bundle：`@deepseek-ai/dsh-base`、`@deepseek-ai/dsh-web-app`、`@deepseek-ai/dsh-experimental-auto-review`、
  `dsh-purge`、`ds-harness-remote`、`@yuxianglin/dsh-bridge-browser`。
- skill 注册：`@deepseek-ai/dsh-skill` 是注册表，插件里写
  `export const inject = ['skills']` + `ctx.skills.registerProvider(() => provider)`，
  provider 是 `{ name, list(): SkillCandidate[], get(c): SkillDefinition }`。
  参考实现只有 60 行：`.../node_modules/@deepseek-ai/dsh-skill-badge/src/index.ts`（在
  `/Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/` 下，`read` 工具能读，
  原生 `cat/ls` 不能）。
- 本地文件系统 skill provider（`dsh-skill-filesystem`）扫描 5 个根：
  `<项目根>/.dsh/skills`(100)、`<项目根>/.agents/skills`(200)、`customSkillDirs`(300)、
  `~/.dsh/skills`(400)、`~/.agents/skills`(500)。只扫一层：`<根>/<name>/SKILL.md` 或 `<根>/<name>.md`。
  frontmatter 必填 `name`(kebab-case)、`description`，可选 `whenToUse`、`metadata`、
  `disable-model-invocation`、`user-invocable`。
- **skill catalog 是首轮全量进 prompt 的**。60 个 skill 就是 60 条 description 常驻，直接吃掉上下文。
  pstack 在 Cursor 上敢开 60 个顶层 skill，是因为 Cursor 的 catalog 按需加载；DSH 不是。
  这是我们和原版最大的结构性差异。
- DSH 有而 Cursor 没有/不同的原语：
  - `subagent(prompt, provider?, model?, reasoning_effort?, name?)` 与 `subagent_fork`（继承对话）
  - `workflow`（JS 脚本编排大规模 fan-out，`agent()/pipeline()/parallel()/phase()`，可用 JSON Schema 校验返回值）
  - `schedule_create`（等价于 Cursor 的 `/loop`）
  - `browser_snapshot/click/screenshot` 等（等价于 `control-ui`）
  - `todo_write`、`create_goal`/`update_goal`（等价于 todolist）
  - 没有 `Task(subagent_type, environment: cloud)`、没有 custom mode、没有 `control-cli`。

## 3. 我（Lead）已经定的三个决定，请直接批判

**D1｜只注册一个 skill。**
`pstack-mode` 是唯一进 catalog 的条目，playbooks 和 principles 全部沉到 `assets/` 当资源，
由 router 按需 `read`。理由：DSH catalog 首轮全量，60 条会长期占位。

**D2｜playbooks 是资源不是 skill。**
`assets/playbooks/*.md`，router 里给一张"任务类型 → 文件"的对照表。principles 同理：
`assets/references/principles.md` 做索引，`assets/references/principles/<name>.md` 做叶子，
24 个叶子共 337 行，只在命中时才读。

**D3｜代码点后置。**
v0.1 插件只有 provider（约 60 行），不带工具。`pstack_log`（decision.tsv 写入）、
`pstack_verdict`（`git patch-id` 复用 verdict）、盲测评判编排这些等 Markdown 层验证有效再做。
理由：Laziness Protocol，先证明纪律有用，再写代码。

## 4. 分工

**Codex：插件工程与注册拓扑。** 请回答：

1. `index.js` 的 provider 该怎么写才既满足契约又最少代码？`resourceBase` 该指向
   哪个目录才能让模型用 `read` 正确拼路径？`list()` 返回多个候选（比如再加一个
   `pstack-review`）值不值？
2. `dsh-plugin.json`、`cordis.patch.yml`、`package.json` 的 `files`/`exports`、`locale/*.json`、
   `docs/DETAIL.md`、`icon.svg` 这一套，最小正确集合是什么？本地 `link:` 安装和
   `install_bundle` 有什么区别会影响 `files` 吗？
3. 安装与验证路径：`plugin_manager install_bundle` 之后，怎么用一条命令证明
   "新会话里 `pstack-mode` 出现在 catalog 且 body 能加载"？如果 install 被拒绝
   （本 session 审批已禁用），退路是什么？
4. 风险清单：这个包在 HMR、重启、`overrides`、多会话隔离上会踩什么坑。

**Cursor：内容移植与路由设计。** 请回答：

1. pstack 的 22 个 playbook，在 DSH 上应该保留哪些、合并哪些、直接砍哪些？给出
   v0.1 的 6~8 份清单和理由（按"DSH 上能不能真的执行"判，不按"看起来完整"判）。
2. 24 条 principle 做共享词汇表这件事，在 DSH 的 catalog 约束下还成立吗？索引该多长？
   叶子该不该改写（原版有些例子绑定 Cursor 的 Task/loop/control-ui）？
3. 路由规则怎么写才不会过度触发？`description` 与 `whenToUse` 的边界在哪？
   要不要 `disable-model-invocation`（只有人显式 `/pstack-mode` 才进）？权衡是什么？
4. 语言：skill 正文用英文还是中文？给出你的判断和理由（用户母语中文，但模型指令
   遵循度和跨模型一致性要考虑）。

## 5. 输出格式

`docs/consult/<你的名字>-r1.md`，≤120 行：

```
# <Codex|Cursor> r1
## 结论（3~5 条，每条一行）
## D1/D2/D3 的批判（同意/反对 + 一句话依据）
## 我的分工问题回答（编号对应）
## 我会自己动手改的第一件事
## 我认为 Lead 漏掉的风险
```

结论先行，每条给依据。不许写"建议进一步考虑"这种话。反对就直说反对。
不要动其他文件，不要跑 `pnpm`/npm，不要改 profile。
