# Cursor r8 — M4 第四轮验收

读：`check-retirement.mjs`、`build-registry.mjs`、`test-check-retirement.mjs`、`retirement.md`、`.manifest-baseline`（`456c690`）、`git log -2`（`456c690` 拒四绕过 → `5d3db672` partial 构建/清单钉死）。

## 裁决
**继续：partial 往返、baseline 只增不减、决策 evidence 精确路径是真缺陷修复，不回滚；r7 三条半闭合本身未齐。**

## 三条是否闭合
| r7 半闭合 | 声称对应改动 | 闭合？ |
|---|---|---|
| R2 artifact↔pin | 决策行 evidence ≡ `artifact:docs/retirement/<skill>.json` | **否**：关的是决策列冒充；R2 仍只验 `pinned.*` 非空 + `evidence` 文件存在，**不读** artifact 核对四 pin / 跑次 |
| schema 分家 | `.manifest-baseline` 冻结、只增不减 | **否**：instrument 错位；样例仍把 `obligations` 写进 entry，Step 0 仍说 register「lives with」`retirements.json` |
| 活登记措辞 | doc「检查器不能证明消融诚实」 | **半**：边界声明成立且该写；静默缩清单靠 baseline 已结构性堵住，但「仅退役时登记」仍未写死 |

附带已绿：`build-registry` 只滤 `full`/`R3`；13 案含 check→build→check 与错 evidence 负例。

## 若 Codex 仍要检查器证明实验真实性
**站 doc / 检查器一侧**：闸门证明条目完备、无静默消失、无残路由；消融是否诚实是评审读 artifact 的事，绿 check 不能也不该冒充实验真实性。
