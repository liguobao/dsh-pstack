# dsh-pstack

**English** · [中文](README.zh.md)

A port of [pstack](https://github.com/cursor/plugins/tree/main/pstack) by Lauren Tan to DeepSeek Harness: the role split, the playbooks, the citable principles, and every skill, plus a **土豆姐模式** agent preset that carries them without typing `/pstack`.

No build step. The Host half is one plain ES module; the settings card is one browser module.

```
60 registered skills · 22 playbooks · 24 citable principles · 10 guide chapters
598 files identical to upstream · 39 translated · 6 added · 0 missing
```

## Install

```sh
plugin_manager install_bundle target=/path/to/this/checkout
```

Or as a linked package inside a profile's `cordis.patch.yml`:

```json
{ "dsh-pstack": "link:/path/to/this/checkout" }
```

A linked package does not hot-reload: after editing, `remove_bundle` then `install_bundle` again.

## Two ways to use it

| | What it is | When |
|---|---|---|
| **土豆姐模式** (preset `poteto`) | A full agent preset cloned from the shipped `cordis` preset, with the pstack discipline appended to its persona | Always-on. Pick it in the agent selector and the discipline is present from the first turn |
| **`/pstack`** (skill `pstack`) | The mode as a skill body: non-negotiables, skill routing, playbooks, autonomy rules | Sessions already running under another preset |

The command surface also answers `/pstack-mode` and `/poteto-mode`; `Aliases` changes that.

## Settings

The plugin page carries a card with every value the provider injects into the mode body, so the model reads what you set.

### Roles

Five roles, each one **provider → model → reasoning effort**:

| Role | What it decides |
|---|---|
| 写代码 / code | Writes and restructures code |
| 判断评审 / judgment | Reviews, writes docs, makes the call |
| 验证复核 / verification | Checks someone else's work; must differ from the author |
| 需求评审 / requirements | Takes a requirement apart and reviews the shape before code exists |
| 任务分配 / fanout | Hands slices to parallel subagents |

The model list is asked of the host's `llm` service, not read from a settings file, so it is what this machine can actually call. The effort list comes from each model's own adapter: `mimo-v2.6-flash` offers `off, high`; `deepseek-v4-pro` offers `off, low, high, max`. Leave a role on `跟随会话` and it follows the session's model.

### Local CLIs

A role can be assigned to a local command-line agent instead of a model route — Codex, Cursor, or anything you add. The mode body then says to run that binary with its own non-interactive flags rather than `subagent(model=…)`.

A CLI that is not on this machine does not exist as far as this card is concerned: it never appears. Installing it, or adding its absolute path, is what brings it into being. Sources are labelled `ACP` (configured by `ds-harness-remote`), `扫描` (found on `PATH` or inside an app bundle), or `自加` (you added it).

### When collaboration is allowed

Multi-model collaboration is off until you ask for it. Default `gated`: the roles, the review panel and the verification CLI only apply after `/pstack` is declared in that session; before that, one model does the work. Set `always` to allow it from the first turn.

While a turn is running, a 16px 土豆姐 chip appears below the composer (`conversation.composer.dock`), served from `/dsh-pstack/avatar.png`. DSH's own status dot is shell chrome with no seat to occupy, so the chip rides beside it rather than pretending to replace it.

### Verification CLI

Independent review by a different vendor, for the step where a model grading its own work proves nothing.

### Review panel

An add-a-row list of models and CLIs. When a requirement has to be taken apart or a plan judged, each panel member answers separately and the answers are compared. Different vendors disagree usefully; the same vendor twice does not.

### Provider fields

- **Aliases** — comma-separated extra command names. Default `pstack-mode,poteto-mode`.
- **Auto-invoke** — let the model select the mode without a human typing it. Off by default: on costs one catalog line per turn.
- **Decision log** — where long unattended runs write decision rows. Default `decisions.tsv`.
- **Verification bar** — `standard` or `strict`. Strict refuses a completion claim that arrives without pasted command output.

## Why it is shaped this way

pstack is 60 skills. On Cursor that is cheap because the catalog loads on demand. On DSH, `@deepseek-ai/dsh-tool-skill` filters the model catalog by `isModelInvocable` (line 229), so a skill marked `modelInvocable: false` costs nothing there and stays reachable from the human command surface (line 199).

Upstream already marks 34 of its 35 capability skills `disable-model-invocation: true`. Mirroring that frontmatter gives a full port at almost zero catalog cost — which is why all 60 are registered and why exactly one, `setup-pstack`, appears in the model catalog.

Playbooks and principle leaves are plain files under `assets/`, read by path when a step needs one. Nothing but `SKILL.md` bodies loads eagerly.

## Layout

```
index.js                          Host: registry, mode body, settings route, effort lookup
client.js                         Browser: the settings card (twelve-column grid)
cordis.patch.yml                  two rows: skill-pstack, preset-poteto
assets/SKILL.md                   the mode body
assets/skills/<name>/SKILL.md     35 capability skills, each with its own resource base
assets/playbooks/*.md             22 playbooks
assets/references/principles/     24 principle leaves
assets/references/coverage.md     per-file port status, generated
assets/references/dsh-mapping.md  the Cursor → DSH translation index
assets/agents/                    delegated-brief template, Comment Sicko
assets/guides/                    10 chapters of the upstream guide
assets/automations/               the benny pack, preserved but unported
lib/detect-models.mjs             reads configured routes, credential names, local CLIs
scripts/                          registry, coverage, fidelity, and the DSH-speech check
docs/FIDELITY.md                  the authoritative comparison with upstream
docs/consult/                     review transcripts with Codex and Cursor
```

## Verify

```sh
node scripts/check-assets.mjs      # no Cursor primitive left unannotated
node scripts/check-links.mjs       # every referenced path resolves
node scripts/check-decisions.mjs   # decision log conforms to its own rules
node scripts/build-registry.mjs    # 60 entries
node scripts/build-coverage.mjs    # regenerate the coverage table
node scripts/report-fidelity.mjs   # regenerate docs/FIDELITY.md
```

`check-assets.mjs` exists because a stale primitive does not fail loudly: the agent reads a step it cannot perform and continues. The check makes that loud.

Live checks after install: `skill(name="pstack")` must report `not available for model invocation` (registered, and the policy holds), and `/pstack` must appear in the command surface. The settings card lives on the plugin's row: it renders a one-line summary in the row and the full form on the entry page.

## Port status

`docs/FIDELITY.md` is the comparison with the upstream checkout, generated by `scripts/report-fidelity.mjs` against commit `ea36ce9a`:

```
598 identical · 39 changed · 6 extra · 0 missing
```

Translation replaces Cursor primitives with the DSH equivalent and nothing else; `assets/references/dsh-mapping.md` lists the pairs. Four capabilities have no DSH equivalent and say so where they are used: `ketchup-video`, the wake path of `make-bot-ui`, Cursor's cloud verifier lanes, and Cursor rule files.

## Credit

pstack is MIT, copyright Lauren Tan. Principle texts are reproduced verbatim; playbook and skill bodies were translated for DSH. See `NOTICE` and `LICENSES`.
