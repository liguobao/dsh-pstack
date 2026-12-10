<!-- models:start -->

**这台机器上检测到的模型路由**

- `deepseek-official/deepseek-flash`
- `deepseek-official/deepseek-v4-pro`

**已配置的凭据名**（只列名字，不读值）

- `DEEPSEEK_API_KEY`
- `XIAOMI_API_KEY`
- `OPENAI_API_KEY`

改完 provider 或密钥后运行 `node scripts/sync-models.mjs` 刷新这一段。

<!-- models:end -->

# 这个插件做什么

把 pstack 装进 DeepSeek Harness：60 个注册技能、22 份 playbook、24 条可按名字引用的原则、10 章指南。它改的是工作方式，不是知识。

移植自 [pstack](https://github.com/cursor/plugins/tree/main/pstack)（作者 Lauren Tan，MIT）。

# 怎么工作

- **全部注册，几乎不预加载。** 60 个技能都可以被人显式调用，只有 `setup-pstack` 允许模型自动触发，对齐上游的 frontmatter。原因是 `@deepseek-ai/dsh-tool-skill` 按 `isModelInvocable` 过滤模型 catalog，所以全量移植的代价是一行 catalog，不是六十行。
- **playbook 和原则是文件。** 放在 `assets/` 下，哪一步需要就读那一个。
- **一个模式编排其余全部。** `pstack-mode` 带非协商项、路由到 playbook、为每一步点名技能。

# 模式

模式响应 `/pstack`、`/poteto-mode`、`/pstack-mode` 三个名字。插件还往模式选择器里加了一个「土豆姐姐模式」：标准模式的工具集 + persona 里写死的 pstack 纪律，不用先调命令就已经在纪律里。

# 用法

```
/pstack 导出从昨天上线开始丢最后一行。先复现，再修。
/interrogate 审一下这个分支。
/arena 给 markdown 渲染器做两种形状，然后把好的部分嫁接过去。
```

任何技能都能单独调用。`pstack` 是编排者，不是闸门。`pstack-mode` 作为别名同样可用，除非你把别名清空。

# 设置

插件页有四个字段，每一个都真的改变 provider 的行为。

| 设置 | 默认 | 作用 |
|---|---|---|
| 别名 | `pstack-mode,poteto-mode` | 逗号分隔的附加指令名。清空后只保留 `/pstack`。 |
| 允许模型自动调用 | 关 | 打开后模型可以不经人点名就选中该模式，代价是模式说明每轮进模型 catalog。 |
| 决策日志路径 | `decisions.tsv` | 长任务与无人值守运行时写决策行的位置。 |
| 验证门槛 | standard | 选 strict 时，任何「完成」声明都必须贴出命令输出，没有输出按未验证上报。 |
| 角色模型 | inherit | 四个角色（写代码 / 判断评审 / 验证复核 / 扇出），每个都是下拉框，选项就是这台机器上检测到的模型路由。`inherit` 表示跟随当前会话。 |

下拉框的内容不是写死的：路由来自 `~/.dsh/settings.yaml`、`.settings.yaml.imported` 和 profile 自己的 settings 文件，密钥名来自 `~/.dsh/.credentials.yaml`（只读名字，不读值）。检测不到路由时退化成自由输入。

选好的角色会追加到模式正文，agent 读到的是你设的值，不用猜。

provider 会把当前生效的设置追加到模式正文末尾，所以模型读到的是你设的值，不是默认值。保存后插件会重载。

# 检查

```
node scripts/check-assets.mjs    # 指令里没有残留的 Cursor 原语
node scripts/check-links.mjs     # 相对链接都能解析
node scripts/build-registry.mjs  # 改过 frontmatter 后重新生成
node scripts/build-coverage.mjs  # 重新生成逐文件移植表
```

# 局限

- 只在指令层生效。没有门禁能拦住跳步的模型。todo 列表和贴出来的命令输出是审计面。
- 五个文件是「有据可查的替代」而非翻译：`ketchup-video`、`make-bot-ui` 的唤醒链、Cursor 云端验证通道、Cursor 规则文件、跨厂商评审裁判。`assets/references/dsh-mapping.md` 逐个点名替代物。
- benny 自动化包原样保留但不接线，因为 DSH 没有 Cursor automations 的对等物。
- `pstack_log` 和 `pstack_verdict` 未实现。决策日志是文件加规则。
- 已验证：provider 能返回全部 60 份正文、拒绝外来 locator、DSH 语言检查与链接检查全绿。未验证：全新会话里人用的命令面。重启后调用一次 `/pstack-mode` 即可确认。
