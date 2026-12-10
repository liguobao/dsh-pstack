# dsh-pstack

[English](README.md) · **中文**

pstack 的 DeepSeek Harness 版本：一个可安装的 bundle，装上就有「土豆姐姐模式」agent 预设、`/pstack` 命令、五个可配置角色，以及一张设置卡片。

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

- **土豆姐姐模式** —— 在 agent 选择器里选它。第一句话开始纪律就在，编辑框左边会出现一个小土豆姐姐头像，告诉你现在在哪个模式里。
- **`/pstack`** —— 同一份模式，做成 skill，给已经跑在别的预设里的会话用。
- **设置** —— 设置 → 插件，点本插件那一行打开卡片：五个角色（写代码 / 判断评审 / 验证复核 / 需求评审 / 任务分配），每个都是「厂商 → 模型 → 推理等级」；本地 CLI 也能当角色；一个验证用 CLI；一个多模型评审面板；以及「未声明 `/pstack` 就不进入协作模式」的闸门。

## 验证

```sh
node scripts/check-assets.mjs
node scripts/check-links.mjs
node scripts/check-decisions.mjs
```

## 文档

- [使用指南](docs/GUIDE.zh.md) —— 角色、CLI 检测、评审面板，以及这个移植为什么长这样
- [设计说明](docs/DETAIL.zh.md) —— provider、预设、约束
- [移植比对](docs/FIDELITY.md) —— 与上游逐文件对照

## 致谢

pstack 是 MIT 许可，版权归 Lauren Tan。见 `NOTICE` 与 `LICENSES`。
