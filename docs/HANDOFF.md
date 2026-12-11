# Handoff

## Current update — 0.54.0 (2026-12-11)

User feedback showed catalogue availability being mistaken for session spawn
permission, silent inherited retries and skipped independent verification.
Session checks now read the exact host policy before work, separate blocked
pools from empty pools, log failed delegation and require an explicit fallback.
`pstack_preflight`, `pstack_verify` and `pstack_closeout` expose executable gates.
The configured Codex reviewer runs read-only; its structured result, decision
row and source fingerprint must agree. Turn stopping and collaboration finish
recheck, with NOT_VERIFIED displayed when the gate fails.

Extra model keys and scanned CLI overrides survive normalization and saving.
Non-Git projects can check log format while append-only history stays explicitly
unverified. PR opening now has prerequisites and local-delivery alternatives.
See DEVELOPMENT.md for implementation boundaries and limitations. Host policy
is never broadened automatically. Tests use offline fixtures, not paid reviews.

## Previous update — 0.53.0 (2026-12-11)

Collaboration display is split between main-body narration and an optional
`pstack_collaboration` tool panel. `lib/collaboration.mjs` captures real child
lifecycle and public stream events; `client.js` renders parallel columns and a
main-agent summary below. Start and finish calls delimit a round; the finish
call updates the original panel. Selection is explicit, never inferred.
Reasoning blocks, tool arguments and raw tool output are not exposed. See
`docs/DEVELOPMENT.md` for event and replay details.

Native integration and fixture tests pass against installed DSH 0.2.2-rc.5.
The component snapshot was checked at desktop and narrow widths in a browser.
This version has not been reinstalled or exercised with live model runs in DSH.

## Previous update — 0.52.0 (2026-12-11)

The original handover below records historical state. The current entry is the
ordinary `/pstack` skill (supports an accompanying task); only `/pstack-off`
registers a native command and retains exit-time history compaction. Entry no
longer lives in `lib/enter-mode.mjs`.

`lib/mode-state.mjs` observes committed skill messages, restores live sessions
and matches exact normalized session ids. Skill previews never record entry.
The browser only persists host-confirmed state, under a new `confirmed` storage
key so older draft-written notes cannot activate a conversation.

All 18 tests passed using the installed DSH 0.2.2-rc.5 runtime, including real
SessionStore events and deterministic native compaction. Resource, link,
decision-log and client-render checks passed. This release has not been
reinstalled or visually checked in the desktop UI.

Written because the previous agent lost the operator's confidence over a run of
self-inflicted regressions. This is the state of the repository as handed over,
what went wrong, and what has not been done. It is deliberately blunt.

Read `docs/DETAIL.md` for the design and `docs/FIDELITY.md` for the comparison
with upstream. `decisions.tsv` is the claim log: 75 rows, append-only, checked by
`scripts/check-decisions.mjs`.

## State at handover

```
version      0.36.0
HEAD         38486cb  feat(skills): deslop is its own skill, and the team binding is written down
origin/main  38486cb  (in sync, public repo, MIT)
worktree     clean
```

Four checks, all passing:

```sh
node scripts/check-assets.mjs      # no unannotated Cursor primitive
node scripts/check-links.mjs       # every referenced path resolves
node scripts/check-decisions.mjs   # decision log conforms to its own rules
node scripts/check-client.mjs      # renders the browser half: loading, ready, mark states
```

Installed in the `desktop` profile as a linked package at version 0.36.0. The
operator's settings are intact on disk in
`~/.dsh/profiles/desktop/cordis.patch.yml` under `skill-pstack`, and were
verified after the last install.

## What the thing is

A DSH bundle. Two halves:

- `index.js` - a skill provider serving 60 skill bodies from `assets/`, plus the
  mode body that carries the workflow, plus an HTTP surface under
  `/dsh-pstack` and `/api/dsh-pstack` for the settings card.
- `client.js` - the settings card (registered into `plugins.row.config` and
  `plugins.bundle.config`) and a mode mark in the composer's first cell
  (`conversation.input.left`).

Mode entry is `/pstack` only. The preset that used to ship was deleted: it was 139
lines and 41 plugin rows copied from the cordis preset, and its only unique
content was three sentences in the persona.

Nine roles, matching upstream's manifest by name and shape: five `single`
(`feature-refactoring`, `bug-fix`, `perf-issue`, `hillclimb`,
`judgment-and-prose`) and four `list` (`arena-runners`, `arena-cross-judge`,
`swarm-workers`, `interrogate-reviewers`). Route values are `inherit`,
`provider/model`, or `cli:<id>`; a list role holds a comma-separated set.

## Regressions this agent caused, and why they were invisible

Four separate bugs shipped that made the settings card vanish or lie. All four
passed `node --check`, and three were only caught by the operator's browser
console.

1. **A truncated file.** A scripted edit cut the body out of `SettingsCard` while
   leaving the reference in `apply()`. `ReferenceError` on apply meant zero
   registrations, so the card and the mark both disappeared.
2. **A dangling constant.** The CSS breathing animation was replaced by the real
   GIF, and one `h('style', null, MOTION)` survived the deletion. Render-time
   `ReferenceError`, caught by the slot error boundary.
3. **A variable removed from one place, still read in another.** `routes` was
   replaced by a catalogue-derived count in one line of the status row and left
   in the next.
4. **A relative fetch the shell cannot serve.** The bundle is served from
   `dsh-app://app`, which forwards `/api` but not arbitrary paths. A probe and an
   avatar URL both 404ed silently; the card's own data load hung on "读取中".

The lesson worth keeping: **a syntax check says nothing about the render path.**
`scripts/check-client.mjs` now renders the real file against a fake slot registry
in two passes - loading, and ready over a payload carrying every field the host
serves - and asserts the mark's four states. It exists because of bugs 1-3. Any
edit to `client.js` should be gated on it.

## Decisions that may look wrong without history

- **No system-prompt injection, no server-side mode state.** The operator's
  constraint. The mark therefore reads only per-session evidence: the composer
  draft, a remembered declaration in `localStorage` keyed by session id, and an
  observed declaration in the conversation log. A process-global `last served`
  timestamp was added and then removed: it lit the mark in conversations that had
  never declared the mode.
- **No `setup-pstack`, no aliases.** Both removed at the operator's request.
  `Aliases` remains as an opt-in field, defaulting to empty.
- **`fanout` deleted.** It duplicated `swarm-workers` and no skill body ever read
  it. Old profiles keep the key in the schema and its value migrates.
- **Suggestion ranks by reported capability, not by name.** The host reports
  context window, per-request output cap and accepted reasoning tiers; it does
  not report price, so "cheap" in the planner means "least capable that can still
  finish". Ties resolve toward `pro`/`max`/`opus`/`sol` in the name, because a
  family reports one identical set of numbers.

## Not done

Steps 5 and 7 of the plan agreed after comparing with the published
`dsh-pstack@0.5.2`:

- **Step 5 - delegation preflight and read-only enforcement.** A
  `lib/delegate.mjs` plus a registered tool: validate `provider` and `model` as a
  pair, check the backend can serve the route, preflight before spawning, and
  attribute the adapter's effort list. The read-only child would use
  `setSandboxMode(session, 'read-only')` rather than a persona prefix. This is the
  only change that widens the plugin's capability surface, which is why it was
  held for explicit approval.
- **Step 7 - behavioural verification harness.** `check-*` proves the files are
  consistent; nothing proves that a skill, once read, produces the behaviour it
  describes. The competitor ships capability scenarios with separate reachability
  and behaviour verdicts.

Also open, smaller:

- The mark's running/idle state reads `useSessions((state) => state.byId[id].status)`
  and matches a small vocabulary of phase words. A build that names the field or
  the values differently will read as idle. This was never verified against a real
  turn on the operator's machine.
- `assets/references/coverage.md` is generated; regenerate it after any asset
  change (`scripts/build-coverage.mjs`).

## How to verify a change end to end

```sh
node scripts/check-client.mjs                 # the render path
node scripts/check-assets.mjs
node scripts/check-links.mjs
node scripts/check-decisions.mjs
plugin_manager remove_bundle target=dsh-pstack
plugin_manager install_bundle target=/Users/zhaozian/code/dsh-plugin/dsh-pstack
# then restart the app; the browser half is loaded at process start and a page
# refresh alone does not pick up a new client.js
```

Restart is not optional. Every claim about the card or the mark in this session
required an application restart, and several rounds were spent discovering that.

## Where the review history lives

`docs/consult/` holds the transcripts with Codex and Cursor. The comparison that
produced the plan is summarised in the commit messages between `7e9b7e4` and
`38486cb`.
