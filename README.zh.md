# dsh-pstack

[English](README.md) · **中文**

pstack 的 DeepSeek Harness 版本：一个可安装的 bundle，装上就有 `/pstack` 命令、八个可配置角色、一张设置卡片，以及一枚土豆姐姐标识——你在输入框里打出命令的那一刻，它就出现在输入框左侧。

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

- **`/pstack`** 进入，**`/pstack-off`** 退出。打出 `/pstack` 就算声明了模式：provider 会把你选的角色追加进正文，输入框左侧出现那枚土豆姐姐（空闲时静止，模型运行时才开始动）。`/pstack-off` 等当前工作结束后退出；长历史调用一次原生压缩，短对话跳过，后续继续使用当前 Agent。退出命令不带参数。
- **设置** —— 设置 → 插件，点本插件那一行打开卡片：八个角色，单路由角色是「厂商 → 模型 → 推理等级」，多路由角色（交叉评审 / 并行执行 / 对抗评审）可以挂多条路由；本地 CLI 也能当角色；一个验证用 CLI；以及「未声明 `/pstack` 就不进入协作模式」的闸门。

## 验证

```sh
node scripts/check-assets.mjs
node scripts/check-links.mjs
node scripts/check-decisions.mjs
```

## 文档

- [使用指南](docs/GUIDE.zh.md) —— 角色、模型池、CLI 检测，以及这个移植为什么长这样
- [设计说明](docs/DETAIL.zh.md) —— provider、预设、约束
- [移植比对](docs/FIDELITY.md) —— 与上游逐文件对照

## 致谢

pstack 是 MIT 许可，版权归 Lauren Tan。见 `NOTICE` 与 `LICENSES`。
