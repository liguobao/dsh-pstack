# dsh-pstack

[English](README.md) · **中文**

pstack 的 DeepSeek Harness 版本：一个可安装的 bundle，装上就有 `/pstack` 命令、五个可配置角色与三档模型池、一张设置卡片，以及一枚 Lauren Tan 标识——你在输入框里打出命令的那一刻，它就出现在输入框左侧。

## 安装

```sh
# 在要装它的 profile 里执行
plugin_manager install_bundle target=/本仓库的绝对路径
```

或者自己在 profile 的 `cordis.patch.yml` 里加一行：

```yaml
- id: skill-pstack
  name: dsh-pstack
```

发布到 npm 之后：`plugin_manager install_bundle target=dsh-pstack`。

链接安装的包不会热重载，改完代码要 `remove_bundle` 再 `install_bundle`。

## 使用

- **`/pstack`** —— 技能入口，可以直接写 `/pstack 你的任务`，在当前会话载入工作流程与生效设置。输入时显示标识预览，技能实际载入后才记录为开启。
- **入口即授权** —— 提交 `/pstack` 时，若顶层会话尚无授权策略，就一次授权设置中通过目录验证的原生子模型路由。已有策略不变，CLI 与不可用模型不写入；进入时说明实际结果，无需第二条命令。
- **`/pstack-off`** —— 原生命令，不带参数。等当前工作结束后退出；长历史调用一次原生压缩，短对话跳过，后续继续使用当前 Agent。
- **并行协作** —— 正文里的独立「多 Agent 讨论」标题可折叠 A/B/C 横排讨论，不再藏在「调用工具」中。各列展示模型、公开进展、工具活动与结论，下方保留主 Agent 汇总。窄窗口横向滚动，旧宿主保留工具面板作为回退。
- **讨论设置** —— 同时参与的 Agent 数量可选 1–5 个，默认 3 个。可勾选“讨论结果由用户二次确认”，在各方案底部通过“我更倾向这个方案”选择后继续。
- **会话预检与收尾** —— `pstack_preflight` 区分模型存在和当前会话授权，委派失败与明确降级会显示出来。配置验证 CLI 后，`pstack_verify` 执行独立评审，`pstack_closeout` 核对验证者、日志证据与当前代码。缺失、失败或过期验证显示 `NOT_VERIFIED`。当前只读适配器支持 Codex；其他 CLI 明确报告不支持。
- **设置** —— 设置 → 插件，点本插件那一行打开卡片：五个角色使用「厂商 → 模型 → 推理等级」，多模型任务从强／中／弱三档模型池取路由；本地 CLI 也能当角色；一个验证用 CLI；以及「未声明 `/pstack` 就不进入协作模式」的闸门。

## 验证

```sh
node scripts/check-assets.mjs
node scripts/check-links.mjs
node scripts/check-decisions.mjs
```

## 文档

- [文档目录](docs/README.md) —— 当前指南与维护入口
- [使用指南](docs/GUIDE.zh.md) —— 角色、授权、协作与交付
- [开发说明](docs/DEVELOPMENT.md) —— 模块边界与验证命令
- [兼容性说明](docs/COMPATIBILITY.md) —— 宿主协议、验证范围与限制

## 致谢

pstack 是 MIT 许可，版权归 Lauren Tan。见 `NOTICE` 与 `LICENSES`。
