# Cursor r6 — M4 第二轮验收

读：`retirement.md`、`retirements.json`、`check-retirement.mjs`、`build-registry.mjs`、`SKILL.md` Retirement、`git log -3`（…`e3fc7cba` 三闸 → `58b9739d` revert → `6eaf9f88` 义务覆盖闸）。

## 裁决
**继续：义务覆盖 + 强制 check 方向对，不回滚；四点未全闭合，先补字段再收样。**

## 四点是否闭合
| r5 缺口 | 声称落到 | 闭合？ |
|---|---|---|
| per-skill 元数据 | `retirements.json` 义务清单 | **半**：仅 R1 退时强制 `obligations[{claim,check}]`；活 skill 无 `retire-when`/夹具/R2 任务指针；R2/R4 无义务数组 |
| CI/check 接线 | `check-retirement` 进 `npm run check` | **是**：`package.json` `check` 已挂；R1 还校验 `check` 字符串含脚本路径 |
| 批准人 | R2 `pinned`+`rerun` | **否**：可复跑 ≠ owner≠approver；无 `approver` 字段 |
| R2 runner / R3 会话查询 | R3 → `unrouted`+UNKNOWN | **半**：R3 正确降级（禁删正文）；无 runner；`UNKNOWN` 只在散文，checker 不读 |

## 还差什么（字段 / 命令）
1. **`approver`**（或 `decisions.tsv` 独立角色行）≠ R2 `Who: owner`。
2. **R2**：除非空 `pinned`/`rerun` 字符串外，校验 artifact 内含 pin；缺 `node scripts/…` 级 runner（现只存复跑口令）。
3. **R3**：强制字段如 `usage: "UNKNOWN"` + `capability`/`repro` artifact；现只查 `status==="unrouted"` 与正文在盘。
4. **链接**：`retirement.md` 称 check 证明 `assets/` 无链；`check-retirement.mjs` 只查 `registry.json`——补扫描或改口。
5. **schema 样例**：`retirements.json` note 写「every field below」但 `retired: []` 无字段表；给一条注释样例（R1/R2/R3/R4）。
6. **活登记**：若放弃 per-skill `retire-when:`，在 Step 0 写明「仅退役时登记」；否则 R2 仍缺任务清单/容差指针字段。
