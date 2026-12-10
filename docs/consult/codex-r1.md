# Codex r1

## 结论（3~5 条，每条一行）
1. 保留单候选 provider；当前入口已具备注入、注册、按需读正文的骨架，但具体字段类型及注册释放语义未在获准材料中得到验证。
2. `resourceBase` 指向安装后的 `assets/`；正文路径统一写 `playbooks/...`、`references/...`，否则会拼出重复的 `assets/assets/`。
3. 反驳 Cursor 的零开销推论：禁止模型调用不等于从 catalog 删除；brief 已确认全量注入，当前冗长 description/whenToUse 仍可能常驻。
4. store v10/v11 冲突先绕行 filesystem skill provider；不要在真实 profile 上强制重装整棵依赖来验证一个无依赖插件。
5. provider 单测、bundle 安装成功、新会话实际加载是三层不同证据；只读这四个文件不能宣称后两层已通过。

## D1/D2/D3 的批判（同意/反对 + 一句话依据）
- D1 同意：第二个候选就是第二份常驻元数据，v0.1 不增加 `pstack-review`，review 放正文路由。
- D2 同意：资源必须随包发布，并以模块位置定位；相对当前工作目录定位会在切项目时失效。
- D3 同意但附验收门槛：可不做新工具，不能省掉包内容、注册生命周期和实际加载验收。

## 我的分工问题回答（编号对应）
### 1. provider 契约与路径
- 保留 `export const inject = ['skills']` 和 `apply(ctx)` 内 `ctx.skills.registerProvider(() => provider)`；不用额外工具层。
- 当前 `list()` 返回 Promise；brief 的简写是 `list(): SkillCandidate[]`，异步是否允许仍待宿主类型确认；无异步需求可直接返回 `[CANDIDATE]`。
- `get(c)` 应只接受本 provider 的 `pstack-mode`，正文与定义元数据来自同一个常量；现在任意 c 都会被套上固定正文，存在身份错配。
- `locator: URL`、`rank: 600`、`invocation`、`content` 都不能仅凭当前代码认定为已验证契约；不要凭猜测增加字段或复制文件系统 frontmatter 的键名。
- `new URL('./assets/', import.meta.url)` 转绝对路径的方向正确；`readFile` 延迟到 `get()` 保留，缺文件时明确报错，不返回空正文。
- 缩短 `WHEN_TO_USE`，删除“every session ... pays nothing”；显式调用策略可以保留，但开关是否影响 catalog 必须另验。

### 2. bundle 元数据最小集合
- 运行核心：ESM `package.json`、入口 `index.js`、完整 `assets/`；bundle 还需被宿主识别的 patch 声明及能实际启用入口的 `cordis.patch.yml`。
- 当前 `dsh.bundle.patch` 和 patch 子路径 export 是现成声明；补核 patch 引用的包名/入口与 `dsh-pstack`、根 export 一致，不能只验文件存在。
- `dsh-plugin.json` 是否强制、locale 的键结构、DETAIL/icon 是否安装门槛，四份材料没有给规范；保留现有声明，不能把它们写成已证实的硬要求。
- 当前 `files` 已列 assets、patch、manifest、locale、图标与许可证；`docs` 整目录会把 consult 草稿打包，发布前收窄为所需文档（如 `docs/DETAIL.md`）。
- 根 export 用于加载入口；patch/locale/icon 子路径供宿主按包路径解析；assets 由绝对文件路径读取，无需逐个 export，`files` 与 `exports` 不能互相替代。
- `link:` 直接暴露工作树，缺失 `files` 项仍可能正常；打包安装才暴露漏文件。`install_bundle` 若接收本地 link 也不能证明发布包完整。
- `private: true` 不妨碍本地使用，但会阻止 npm publish；保留 MIT 及上游归属文件，不能因“最小集合”删掉授权材料。

### 3. 安装、验证与 store 冲突
- 已知根因是 profile 的现有 node_modules 属于 pnpm store v10，而 DSH 安装器使用 v11；重试同一 install_bundle 不会修复这份关联。
- 最稳妥绕行：手工把插件 `assets/` 的内容完整复制到项目 `.dsh/skills/pstack-mode/`，令 `SKILL.md` 位于该目录第一层；不运行包管理器、不改 profile。
- 复制前核实/补齐 frontmatter 的 `name: pstack-mode`、`description`，按既定策略设 `disable-model-invocation: true`、`user-invocable: true`；JS provider 的元数据不会自动迁移进 Markdown。
- 保持 playbooks/references 与 SKILL.md 的相对目录关系，正文不得依赖仓库绝对路径；启动新会话显式调用并实际 read 一个叶子，验证 filesystem provider 的资源基址。
- 风险：这只覆盖当前项目，绕过 bundle 的启停/升级管理；项目 rank 100 会遮蔽以后装好的 bundled 同名项，正式安装后必须撤掉副本再验。
- 不推荐 `--force`、删 store、改 lockfile/overrides 或直接删除 profile/node_modules；这些会扩大到全部已装 bundle。修根因须停 DSH、备份整个 profile，再用宿主匹配版本统一重建并验全部插件，另行安排。
- 审批禁用时，停止调用被拒绝的安装接口；上述手工副本是可审查退路，由有权限的操作者落地，不修改审批配置。
- “一条命令证明新会话 catalog+body”：获准材料没有 DSH 新会话 CLI/查询接口，不能捏造命令；`node import` 或 `provider.get()` 只能证明入口/文件可读。
- 真正验收须由已核实的新会话执行接口一次启动，检查 catalog 中候选来源及名称、显式调用后的正文特征和资源读取；模型口头说“已加载”不算证据。

## 我会自己动手改的第一件事
先把入口的“未使用会话零开销”表述删掉并压缩 catalog 元数据，再给 `get(c)` 加候选身份校验；此轮仅提交评审，不修改入口。

## 我认为 Lead 漏掉的风险
1. HMR：重复 apply 若不随 Cordis context 清理会留下多份 provider；先确认注册是否自动绑定生命周期，再决定是否显式释放，不能臆造 dispose API。
2. 重启：已有会话可能缓存 catalog/正文；热更新成功不能代替全新会话验收，切换安装来源后也要检查实际来源。
3. overrides：profile 级依赖覆盖会影响其他 bundle；不要为零运行依赖的包覆盖整个宿主的 Cordis/skills 版本，也不要捆绑第二份注册表。
4. 多会话：模块级 CANDIDATE/provider 可被共享；不要把会话开关、路由选择或 verdict 写进单例，避免 list 返回对象被调用方修改后污染其他会话。
5. 半安装：install_bundle 报错不证明 profile 未变；以后修复前需检查依赖声明、锁文件和启用配置，不能把失败当作原子回滚。
