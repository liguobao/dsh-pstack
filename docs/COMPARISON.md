# Compared with the published dsh-pstack

A second head-to-head after the first one (`decisions.tsv`, 2026-12-11T04:1x),
this time against `dsh-pstack@0.6.0-rc.3` rather than `0.5.2`. Reviewed by Codex
and Cursor against our 0.42.3, each reading both trees independently. Where both
named the same thing it is marked **both**; a single source is named.

## What they do better

**1. Delegation is refused at the tool boundary - both.**
`pstack_subagent` requires `provider` and `model` as a pair and rejects a lone
`reasoning_effort` (`dist/subagent.mjs:87`), caps spawn depth before starting a
child (`:101`), and runs `preflightRoute` so an unavailable route never reaches a
process (`:323`). We state the same rule in the mode body (`index.js:342`) and
enforce nothing.

Their effort check is also stricter than ours. Ours validates an effort only when
discovery succeeded **and** returned a non-empty list (`index.js:804`), so a
provider error or an effortless model silently permits any string. Their
`role-service.mjs:61` refuses discovery errors, unknown models and unadvertised
efforts outright.

**2. Read-only is a sandbox, not a sentence - both.**
`dist/readonly.mjs:4` calls `setSandboxMode(session, 'read-only')` on
`agent/created`, and that preset's file tools are `write: false`, `edit: false`
(`cordis.patch.yml:168`). Our reviewer's read-only guarantee is instructional
(`docs/DETAIL.md:73`); a reviewer that misreads its task can still write.

**3. Role lookups carry the live catalogue - Cursor.**
`pstack_roles` marks a route `served: false` when its provider errors or the model
is absent (`dist/role-catalog.mjs:159`), and attaches `efforts` and `defaultEffort`
on success. A session therefore learns at call time that a configured route no
longer exists. Our body carries the effort a human saved (`index.js:329`) and
never re-checks it.

## What we do better

**1. One skill read carries the whole contract - both.**
Our `get()` appends Active settings to the mode body (`index.js:444`): decision
log, verification bar, collaboration gate, five single roles, three pools, and the
fixed job-to-pool map (`:305`). Nothing is injected into a system prompt, and the
provider stays out of the catalogue unless `autoInvoke` is set (`:154`, `:392`).
Their toggle injects the entire poteto-mode document into the system prompt every
turn in an enabled session (`dist/poteto-toggle.mjs:684`).

**2. Five single roles plus three pools beat a role file of route lists - both.**
The division of labour is written down once (`index.js:349`) instead of being
re-derived by each caller from a list role (`role-catalog.mjs:156`). The card
suggests a division by scoring `contextWindow`, `defaultMaxTokens` and the
advertised efforts (`client.js:199`).

**3. Writes are checked against this machine - Cursor.**
An unknown route is a 400 (`index.js:761`), an effort the adapter does not offer is
a 400 (`:804`), one failing provider does not empty the catalogue (`:491`), and
`cli:` routes plus a separate verification CLI are first-class (`:363`, `:867`).
Their subagent parameters are a bare provider/model pair.

## What 0.6.0-rc.3 changed since 0.5.2

- Pins DSH `>=0.2.3-alpha.3` and Node `24.22.3` (0.5.2: `>=0.2.2-rc.2`); built-in
  pstack `0.15.51` versus `0.15.43`.
- Consolidates state into `$DSH_HOME/pstack/{models,settings,repair}.json` and
  migrates old `provider/model [effort]` strings on start.
- New per-session switch: restrict explicit subagent models, default off.
- Checkpointing: fires at 50% context and every tenth user turn thereafter.
- `reasoningEffort` renamed to `reasoning_effort` in the role tool schema.
- Drops `cwd` from delegation.
- Skills: adds `domain-modeling`, removes `decision-write` and `decision-audit`.
- Adds `docs/compatibility-history.md` plus a Chinese twin: a table of which
  dsh-pstack release targets which pstack and DSH version.

## What to adopt, in order

**1. Cheap, no new surface.** Resolve `efforts`, `defaultEffort` and a
`served` verdict for every route already in use when the body is built, using the
`collectCatalogue` and `routeEfforts` we have (`index.js:499`, `:557`). The model
then reads, at the moment it reads the skill, which of its configured routes this
machine can still serve - the thing their `served=no` solves.

**2. Cheap, and it closes a real hole.** Tighten effort validation so a discovery
failure or an empty effort list refuses an explicit effort instead of allowing it
(`index.js:804`). This is the concrete defect both reviewers found.

**3. Cheap, and we have no equivalent.** Add a compatibility table like their
`docs/compatibility-history.md`: which of our releases targets which DSH build.
Our `docs/FIDELITY.md` tracks the upstream skill tree, not the host.

**4. Expensive, needs a decision.** Plan step 5 from `docs/HANDOFF.md`: a
delegation tool with paired parameters, depth cap, preflight, and a read-only
child enforced by `setSandboxMode` plus file tools turned off. This widens the
capability surface and was held for explicit approval.

**5. Most expensive.** Plan step 7: separate "the skill was read" from "the step
happened". Our `check-*` scripts prove the files agree with each other; nothing
proves behaviour.

## What not to take, and why

- **`@deepseek-ai/dsh-skill-filesystem` rows.** They serve skills through three
  official rows (`cordis.patch.yml:22`). That buys file watching and path
  resolution from the host, but it is a plain file provider: it cannot append
  per-session settings to a body, which is the mechanism our whole design rests
  on. Adopting it would cost us finding 1 in "what we do better".
- **System-prompt injection, checkpointing, `$DSH_HOME` state files, a mode table,
  persona-prefixed sub-presets.** Each was rejected earlier for the same reason:
  the skill is the only carrier of the workflow, and nothing is persisted
  server-side.

## Is their `/pstack` a subagent? No - checked twice

An operator reading the published package concluded that their mode runs inside a
child agent rather than in the conversation. Codex and Cursor both checked the
claim independently and both rejected it. Recorded because it sounds plausible and
is easy to re-derive wrongly.

What actually happens:

- The mode is installed into the **main** session as a system-prompt section every
  turn: `skills.get('poteto-mode')` then `systemPrompt.section('pstack:poteto-workflow')`
  (`poteto-toggle.mjs:684`, `:691`). `potetoWorkflowApplies` (`:507`) explicitly
  excludes sessions whose origin is `subagent`.
- Their implementation child is told to **re-read the same file from disk** by
  absolute path (`subagent.mjs:303`), because that preset's skill catalogue hides
  the skill. That re-read is the impression of "the mode runs in the child".
- The preset rows the operator noticed (`cordis.patch.yml:53`, `:94`, `:151`) only
  call `agentPresets.register` (`preset.mjs:89`); registering a preset starts
  nothing.

So the workflow sits in the main session, and the child gets a second copy of it.
The child earns its keep for other reasons: a curated tool inventory, a real
sandbox (`setSandboxMode` plus `write: false`, `cordis.patch.yml:169`), and a
delegation wrapper that refuses unpaired routes before a process starts.

What we take from it is one line of our own skill: a child that reads the packaged
`SKILL.md` sees no Active settings, because our settings are rendered into the body
at read time. The brief has to carry them. Also recorded: a thin dispatcher that
moves the whole orchestrator into one child is possible, but it hands the playbook
to a session the human is not watching, so it is not a gain here.
