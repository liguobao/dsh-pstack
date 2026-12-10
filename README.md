# dsh-pstack

Full port of [pstack](https://github.com/cursor/plugins/tree/main/pstack) by Lauren Tan to DeepSeek Harness. 60 registered skills, 22 playbooks, 24 citable principles, one provider, no build step.

## Why it is shaped this way

pstack is 60 skills. On Cursor that is cheap because the catalog loads on demand. On DSH, `@deepseek-ai/dsh-tool-skill` filters the model catalog by `isModelInvocable` (line 229), so a skill marked `modelInvocable: false` costs nothing there and is still reachable from the human command surface (line 199).

Upstream already marks 34 of its 35 capability skills `disable-model-invocation: true`. Mirroring that frontmatter gives a full port at almost zero catalog cost. That is why all 60 are registered, and why exactly one of them, `setup-pstack`, appears in the model catalog.

Playbooks and principle leaves are plain files under `assets/`, read by path when a step needs them. Nothing but `SKILL.md` bodies is loaded eagerly.

## Install

```
plugin_manager install_bundle target=/Users/zhaozian/code/dsh-plugin/dsh-pstack
```

Or as a linked package in a profile:

```json
{ "dsh-pstack": "link:/Users/zhaozian/code/dsh-plugin/dsh-pstack" }
```

## Settings

The plugin page carries four fields, and saving one reloads the plugin:

- **Alias** — a second command name for the mode. Default `pstack-mode`; empty it to keep only `/pstack`.
- **Auto-invoke** — let the model select the mode without the human typing it. Off by default, because on costs one catalog line per turn.
- **Decision log** — where long and unattended runs write their decision rows. Default `decisions.tsv`.
- **Verification bar** — `standard` or `strict`. Strict refuses a completion claim that arrives without pasted command output.

The provider appends the active values to the mode body, so the model reads what you set.

## Verify

```
node scripts/check-assets.mjs      # no Cursor primitive left unannotated
node scripts/build-registry.mjs    # 60 entries
node scripts/build-coverage.mjs    # regenerate the coverage table
```

`scripts/check-assets.mjs` exists because a stale primitive does not fail loudly: the agent reads a step it cannot perform and continues. The check makes that loud.

Live checks after install: `skill(name="pstack")` must report `not available for model invocation` (registered, and the policy holds), and `/pstack` must appear in the command surface.

## What is inside

```
index.js                        provider: reads assets/registry.json, serves bodies
cordis.patch.yml                one row: skill-pstack
assets/SKILL.md                 the mode: non-negotiables, skill routing, playbooks, autonomy
assets/skills/<name>/SKILL.md   35 capability skills, each with its own resource base
assets/playbooks/*.md           22 playbooks
assets/references/principles/   24 principle leaves
assets/agents/                  delegated-brief template, Comment Sicko
assets/guides/                  10 chapters of the upstream guide
assets/automations/             the benny pack, unported but preserved
assets/references/coverage.md   per-file port status, generated
assets/references/dsh-mapping.md  the translation index
scripts/                        registry, coverage, and the DSH-speech check
```

## Port status

`assets/references/coverage.md` is the authoritative table. Summary: most of the tree carried no Cursor primitive and shipped unchanged. Fifteen files needed translation, and the entry points that cannot exist here are named in `assets/references/dsh-mapping.md` under "deliberately not ported": `ketchup-video`, the wake path of `make-bot-ui`, Cursor cloud verifier lanes, and Cursor rule files.

## Credit

pstack is MIT, copyright Lauren Tan. Principle texts are reproduced verbatim; playbook and skill bodies were translated for DSH. See `NOTICE`.
