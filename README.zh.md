# dsh-pstack

把 [pstack](https://github.com/cursor/plugins/tree/main/pstack)（作者 Lauren Tan）全量移植到 DeepSeek Harness。60 个注册技能、22 份 playbook、24 条可按名字引用的原则、一个 provider、零构建。

## 为什么是这个形状

pstack 有 60 个技能。在 Cursor 上不贵，因为 catalog 按需加载。在 DSH 上，`@deepseek-ai/dsh-tool-skill` 按 `isModelInvocable` 过滤模型 catalog（第 229 行），所以标了 `modelInvocable: false` 的技能在 catalog 里成本是 0，但仍然出现在人用的命令面（第 199 行）。

上游自己就有 34/35 个能力技能写着 `disable-model-invocation: true`。照抄这个 frontmatter，就能零 catalog 成本地完成全量移植。所以 60 个全部注册，其中只有 `setup-pstack` 一个会进模型 catalog。

playbook 和原则叶子是 `assets/` 下的普通文件，哪一步需要就读那一个。除了 `SKILL.md` 正文，没有东西被提前加载。

## 安装

```
plugin_manager install_bundle target=/Users/zhaozian/code/dsh-plugin/dsh-pstack
```

或者在 profile 里当链接包：

```json
{ "dsh-pstack": "link:/Users/zhaozian/code/dsh-plugin/dsh-pstack" }
```

## 设置

插件页有四个字段，保存任一字段都会重载插件：

- **别名** —— 逗号分隔的附加指令名。默认 `pstack-mode,poteto-mode`，清空后只保留 `/pstack`。
- **允许模型自动调用** —— 打开后模型可以不经人点名选中该模式。默认关，因为打开会让模式说明每轮占一行 catalog。
- **决策日志路径** —— 长任务与无人值守运行写决策行的位置，默认 `decisions.tsv`。
- **验证门槛** —— `standard` 或 `strict`。strict 下，没有命令输出的「完成」声明一律按未验证处理。

provider 会把当前生效值追加到模式正文末尾，模型读到的是你设的值。

## 验证

```
node scripts/check-assets.mjs      # 没有漏改的 Cursor 原语
node scripts/build-registry.mjs    # 60 条
node scripts/build-coverage.mjs    # 重新生成覆盖表
```

`check-assets.mjs` 的存在理由：残留的 Cursor 原语不会报错，agent 读到一步做不了的事，然后照常往下走。这个脚本让它变成可见的失败。

装好后的活体检查：`skill(name="pstack")` 必须返回 `not available for model invocation`（已注册且策略生效），命令面里能看到 `/pstack`。

## 里面有什么

```
index.js                        provider：读 assets/registry.json，按需返回正文
cordis.patch.yml                一行：skill-pstack
assets/SKILL.md                 模式本体：非协商项、技能路由、playbook、自治边界
assets/skills/<name>/SKILL.md   35 个能力技能，各自带资源根
assets/playbooks/*.md           22 份 playbook
assets/references/principles/   24 条原则叶子
assets/agents/                  委派简报模板、Comment Sicko
assets/guides/                  上游指南 10 章
assets/automations/             benny 包，原样保留未移植
assets/references/coverage.md   逐文件移植状态，生成的
assets/references/dsh-mapping.md  翻译索引
scripts/                        注册表、覆盖表、DSH 语言检查
```

## 移植状态

`assets/references/coverage.md` 是权威表。概要：大部分文件本来就不含 Cursor 原语，原样落地。15 个文件需要改写，DSH 上不存在的入口在 `assets/references/dsh-mapping.md` 的 "deliberately not ported" 里点名：`ketchup-video`、`make-bot-ui` 的唤醒链、Cursor 云端验证通道、Cursor 规则文件。

## 署名

pstack 是 MIT，版权归 Lauren Tan。原则正文逐字复制，playbook 与技能正文为 DSH 翻译改写。见 `NOTICE`。
