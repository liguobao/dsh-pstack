# 这个插件做什么

给 DeepSeek Harness 加一个技能 `pstack-mode`。它改的是工作方式，不是知识：先复现再修、在真东西上验证、留决策轨迹、复杂任务走具名 playbook。

移植自 [pstack](https://github.com/cursor/plugins/tree/main/pstack)（作者 Lauren Tan，MIT），按 DSH 的原语重排。

# 怎么工作

- **只注册一个技能。** 模型 catalog 里只有 `pstack-mode` 一条，正文是 `assets/SKILL.md`。
- **playbook 按需读。** 八份放在 `assets/playbooks/`，任务匹配时才按路径读取，不占首轮上下文。
- **一套可按名字引用的词汇。** 24 条原则在 `assets/references/principles/`，由一份索引串起来。人用名字纠偏，是这套东西的主要用法。

# 用法

```
/pstack-mode 导出从昨天上线开始丢最后一行。先复现，再修。
```

agent 会匹配 playbook，把步骤逐条抄进 todo 列表，然后按顺序做。也可以只在消息里点名这个模式。

# 局限

- 效果停在指令层。没有强制门禁，模型仍可能跳步。todo 列表和贴出来的命令输出就是审计面。
- playbook 假定有终端、有 git、项目能跑。涉及页面时视觉证据走浏览器工具。
- 这一版不带模型路由表：当前安装只暴露一条 subagent 路由，所以委派继承父路由。
- `pstack_log` 和 `pstack_verdict` 还没实现。决策日志是一个文件加规则，不是工具。
- 已验证：provider 成功注册、正文可加载、模型调用被策略拒绝。未验证：全新会话里人可用的命令入口是否渲染出这一条。重启后手动调用一次即可确认。
