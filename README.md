# dsh-pstack

Evidence-first engineering discipline for DeepSeek Harness. A port of [pstack](https://github.com/cursor/plugins/tree/main/pstack) by Lauren Tan, restructured for DSH's skill catalog.

One skill, ten playbooks, twenty-four citable principles. The point is less code and more proof, not more process.

## What it changes

Without it, an agent answers a bug report by editing code that looks suspicious. With it, the agent reproduces the bug, eliminates hypotheses with runtime evidence, fixes the one mechanism that survived, and pastes the failing-then-passing output.

## Install

From this directory:

```
plugin_manager install_bundle target=/Users/zhaozian/code/dsh-plugin/dsh-pstack
```

Or add it to a profile as a linked package:

```json
{ "ds-harness-remote": "link:/…", "dsh-pstack": "link:/Users/zhaozian/code/dsh-plugin/dsh-pstack" }
```

Verify in a new session: `pstack-mode` appears in the slash menu, and invoking it loads a body that names the ten playbooks with their real paths.

## Use

```
/pstack-mode this export drops its last row since yesterday's deploy. repro first, then fix.
/pstack-mode why does the scheduler hold a lease for 30s after the job finishes
/pstack-mode take the cold-start time from 900ms to under 400ms
```

You do not name a playbook. "repro first" plus a checkable outcome is enough for routing.

The skill is invoke-by-name, not auto-discovered: DSH renders every skill description into the first turn, so an always-on discipline skill would tax sessions that never need it. If you want it auto-triggering, flip `modelInvocable` in `index.js`.

## Layout

```
index.js                              provider, ~80 lines, no build step
cordis.patch.yml                      one row: skill-pstack
assets/SKILL.md                        the body: non-negotiables, routing, autonomy
assets/playbooks/*.md                  ten playbooks, read on demand
assets/references/principles.md        the index a human steers with
assets/references/principles/*.md      24 leaves, 337 lines total, ported verbatim
assets/references/dsh-mapping.md       what Cursor primitive became what here
assets/references/models.md            model-role policy for this install
assets/references/decision-log.md      the trail an unattended run leaves
docs/consult/                          the design review this was built from
```

## What is deliberately missing

- **No tools.** No `pstack_log`, no `pstack_verdict`. The decision log is a file plus rules. Code comes after the Markdown proves it earns its place.
- **No model routing table.** This install exposes one subagent route, so delegates inherit.
- **No autopilot, shipping, eval, or visual-parity playbooks.** They depend on Cursor cloud agents, isolated verifier VMs, or transcript inspection that DSH does not provide. Reasons are in `assets/references/dsh-mapping.md`.

## Credit

pstack is MIT, copyright Lauren Tan. Principle texts are reproduced verbatim; everything else was rewritten. See `NOTICE`.
