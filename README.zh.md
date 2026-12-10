# dsh-pstack

给 DeepSeek Harness 的工程纪律层。移植自 [pstack](https://github.com/cursor/plugins/tree/main/pstack)（作者 Lauren Tan），按 DSH 的 skill catalog 约束重排。

一个技能、十份 playbook、二十四条可按名字引用的原则。目标是更少的代码和更多的证据，不是更多的流程。

## 它改什么

没有它，agent 看到 bug 报告会去改"看起来可疑"的代码。有它，agent 先复现、用运行时证据逐个排除假设、只修那条活下来的机制，然后把"修之前失败、修之后通过"的输出贴出来。

## 安装

在这个目录下：

```
plugin_manager install_bundle target=/Users/zhaozian/code/dsh-plugin/dsh-pstack
```

或者在 profile 里当链接包加：

```json
{ "dsh-pstack": "link:/Users/zhaozian/code/dsh-plugin/dsh-pstack" }
```

在新会话里验证：斜杠菜单里出现 `pstack-mode`，调用后的正文里十份 playbook 都带真实路径。

## 用法

```
/pstack-mode 导出从昨天上线开始丢最后一行。先复现，再修。
/pstack-mode 为什么任务结束后调度器还占着租约 30 秒
/pstack-mode 把冷启动从 900ms 压到 400ms 以下
```

不需要点名 playbook。"先复现"加一个能过或不能过的结果，就够路由了。

这个技能是**按名字调用**，不自动发现：DSH 会把每条 skill description 渲染进首轮，一个常驻的"工程纪律"技能会给永远用不上它的会话上税。想让它自动触发，把 `index.js` 里的 `modelInvocable` 改回 `true`。

## 目录

```
index.js                              provider，约 80 行，无需构建
cordis.patch.yml                      一行：skill-pstack
assets/SKILL.md                        正文：非协商项、路由、自治边界
assets/playbooks/*.md                  十份 playbook，按需读取
assets/references/principles.md        人用来纠偏的索引
assets/references/principles/*.md      24 个叶子，共 337 行，逐字移植
assets/references/dsh-mapping.md       Cursor 原语在这里变成了什么
assets/references/models.md            当前安装的模型角色策略
assets/references/decision-log.md      长跑留给审阅者的轨迹
docs/consult/                          这份设计所依据的三方评审
```

## 故意没有的东西

- **没有工具。** 没有 `pstack_log`，没有 `pstack_verdict`。决策日志是一个文件加规则。等 Markdown 层证明自己值得，再写代码。
- **没有模型路由表。** 当前安装只暴露一条 subagent 路由，委派一律继承。
- **没有 autopilot、shipping、eval、visual-parity。** 它们依赖 Cursor 的 cloud agent、独立验证 VM 或 transcript 检查，DSH 没有对等物。理由写在 `assets/references/dsh-mapping.md`。

## 署名

pstack 是 MIT，版权归 Lauren Tan。原则正文逐字复制，其余全部重写。见 `NOTICE`。
