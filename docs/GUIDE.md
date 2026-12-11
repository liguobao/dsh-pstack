# dsh-pstack

[中文](GUIDE.zh.md) · [README](../README.md)

A port of [pstack](https://github.com/cursor/plugins/tree/main/pstack) by Lauren Tan to DeepSeek Harness: the role split, the playbooks, the citable principles, and every skill, entry point: `/pstack`.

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

## Entry and exit

`/pstack` loads the workflow skill and active settings. You can include the task
in the same request. Typing previews the composer mark; the actual skill load
confirms entry. `Aliases` adds optional entry names.

`/pstack-off` exits through a native host command and can compact long history.

## Settings

The plugin page carries a card with every value the provider injects into the mode body, so the model reads what you set.

`/pstack` uses ordinary skill invocation and accepts an accompanying task. No native entry command is registered. `/pstack-off` remains a native exit and compaction command. The mark observes committed skill instructions for its exact session; previews and other conversations do not activate it.

### Roles

Five roles each select one route. Multi-model tasks use three capability pools:

| Role | Shape | What it decides |
|---|---|---|
| feature-refactoring | single | Writes and restructures code (upstream: feature, refactoring) |
| bug-fix | single | Finds and fixes one defect |
| perf-issue | single | Measures before optimizing |
| hillclimb | single | Walks a metric toward a target, one step at a time |
| judgment-and-prose | single | Reviews, decides, writes the words |



### Switching per task

Three gates, chosen in the card:

- **gated** - `/pstack` once, and the rest of that conversation runs in the mode.
- **per-task** - `/pstack` covers the task that declared it. When the task is reported finished the mode ends; the next request is handled as one model until it declares `/pstack` again. This is the one to pick when a single conversation holds both disciplined work and quick questions.
- **always** - no declaration needed.

The mark follows the gate you chose: under per-task it lights for the declaring request only, so an idle composer means the mode is off.

A skill, once read, stays in the conversation history and cannot be unloaded. The gate therefore works by telling the model, in the settings block appended to the body, whether the discipline covers the current request, this whole conversation, or both.

### Context after leaving the mode

`/pstack-off` is a host command that starts no model turn. It waits for the
current agent to become idle, records an exit instruction, and calls DSH's native
compactor once when history reaches `exitCompactMinTokens` (default 8000 tokens,
excluding system messages). Short conversations skip summarization. Subsequent
requests use the same agent and the reduced model-facing history; the original
session log remains intact. No classifier or execution child is spawned. Send
this command without arguments, then send the next request after it finishes.
Compaction failure is reported separately; the exit instruction is still saved.
The threshold can be changed in plugin configuration.

### Model pools

方案竞选 takes one strong and one medium route, different vendors. 交叉评审 takes strong, never the author's vendor. 并行执行 takes weak. 对抗评审 takes medium, different vendors. A route in a pool can carry a reasoning level as `provider/model@high`. Inside a pool the first route that resolves wins; an empty pool falls back to the session model.

The model list is asked of the host's `llm` service, not read from a settings file, so it is what this machine can actually call. The effort list comes from each model's own adapter: `mimo-v2.6-flash` offers `off, high`; `deepseek-v4-pro` offers `off, low, high, max`. Leave a role on `跟随会话` and it follows the session's model.

### Local CLIs

A role can be assigned to a local command-line agent instead of a model route — Codex, Cursor, or anything you add. The mode body then says to run that binary with its own non-interactive flags rather than `subagent(model=…)`.

A CLI that is not on this machine does not exist as far as this card is concerned: it never appears. Installing it, or adding its absolute path, is what brings it into being. Sources are labelled `ACP` (configured by `ds-harness-remote`), `扫描` (found on `PATH` or inside an app bundle), or `自加` (you added it).

### When collaboration is allowed

Multi-model collaboration is off until you ask for it. Default `gated`: the roles, the review panel and the verification CLI only apply after `/pstack` is declared in that session; before that, one model does the work. Set `always` to allow it from the first turn.

After `/pstack`, an 18px 土豆姐姐 mark appears below the composer (`conversation.composer.dock`), served from `/dsh-pstack/avatar.png`. DSH's own status dot is shell chrome with no seat to occupy, so the chip rides beside it rather than pretending to replace it.

### Verification CLI

Independent review by a different vendor, for the step where a model grading its own work proves nothing.

### Provider fields

- **Aliases** — comma-separated extra command names. Empty by default.
- **Auto-invoke** — let the model select the mode without a human typing it. Off by default: on costs one catalog line per turn.
- **Decision log** — where long unattended runs write decision rows. Default `decisions.tsv`.
- **Verification bar** — `standard` or `strict`. Strict refuses a completion claim that arrives without pasted command output.

## Why it is shaped this way

pstack is 60 skills. On Cursor that is cheap because the catalog loads on demand. On DSH, `@deepseek-ai/dsh-tool-skill` filters the model catalog by `isModelInvocable` (line 229), so a skill marked `modelInvocable: false` costs nothing there and stays reachable from the human command surface (line 199).

Upstream already marks 34 of its 35 capability skills `disable-model-invocation: true`. Mirroring that frontmatter gives a full port at almost zero catalog cost — which is why all 60 are registered and why exactly one, `setup-pstack`, appears in the model catalog.

Playbooks and principle leaves are plain files under `assets/`, read by path when a step needs one. Nothing but `SKILL.md` bodies loads eagerly.

## Layout

```
index.js                          Host: schema, skill provider and plugin wiring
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
lib/settings.mjs                  defaults, migration and Active settings
lib/settings-route.mjs            authenticated HTTP settings and diagnostics
lib/model-catalog.mjs             model discovery, efforts and route health
lib/mode-command.mjs              shared native command lifecycle
lib/exit-mode.mjs                 /pstack-off and native compaction
lib/mode-state.mjs                process-local session mode records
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

[Development guide](DEVELOPMENT.md): module boundaries and test entry points.
