# Maintaining dsh-pstack

The host entry point is `index.js`: it loads the host schema, registers the skill
provider and connects skill-load events and the native exit command to the HTTP surface.

Implementation boundaries:

- `lib/settings.mjs`: role and pool definitions, defaults, legacy migration and
  the Active settings text appended to the mode skill.
- `lib/settings-route.mjs`: authenticated settings, catalogue, avatar and mode
  HTTP endpoints. It owns the capability-response cache.
- `lib/model-catalog.mjs`: provider discovery, advertised reasoning levels and
  health annotations for the routes already in use.
- `lib/detect-models.mjs`: local configuration and CLI discovery. Credential
  values are never returned by discovery.
- `lib/mode-command.mjs`: command registration, cancellation, deduplication,
  idle waiting and skill-instruction messages used by the exit command.
- `lib/exit-mode.mjs`: native exit behavior and history compaction. `/pstack`
  entry is handled by the host's normal skill invocation path.
- `lib/session-runtime.mjs`: per-session authorization preflight, delegation
  failure/fallback audit, observed model routes and closeout gates. Reads host
  policy; never creates or broadens a model-selection authorization.
- `lib/project-checks.mjs`: Git/Node prerequisites, source fingerprints and
  decision-log execution with an honest format-only fallback.
- `lib/verification.mjs`: the configured independent CLI execution, bounded
  read-only Codex adapter, reviewer report and evidence row.
- `lib/collaboration.mjs`: the optional `pstack_collaboration` tool, durable
  presentation events and per-session live public subagent output. It never
  stores reasoning deltas or raw tool arguments/results.
- `lib/mode-state.mjs`: observes committed `skill-invocation` messages, restores
  live sessions on reload and answers only exact normalized session identities.
  Skill body discovery and previews never record entry.
- `client.js`: the browser module, settings card and mode mark. `useHostMode`
  owns polling and teardown. Keep the browser entry self-contained: the shell's
  module loader and asset forwarding differ from a normal web server.

The skill provider appends active settings when `/pstack` is loaded. Changing a
setting must update the mode body as well as the card or its schema.

Run `npm run check` before committing. It includes resource/link/log checks,
client rendering and the `scripts/*.test.mjs` suite. `npm test` runs the unit
suite alone. Without npm, run those Node commands from `package.json` directly.

The native compaction test requires `DSH_HOST_MODULE_ROOT` to point to an
installed DSH `node_modules/@deepseek-ai` directory. For an ASAR installation,
run the test with the packaged Electron executable in Node mode, as described
in `COMPATIBILITY.md`. Its deterministic summary tests the host's history
replacement mechanism without spending API tokens.

The client render fixture checks code paths, not the installed application's
appearance. Changes to host integration or visual layout also need an installed
application check. Linked packages require reinstallation and an application
restart to load changed browser code reliably.

## Collaboration presentation

The main agent explains the task and assignment in ordinary assistant text,
opens `pstack_collaboration` before spawning participants, and finishes it with
an evidenced public summary after they settle. The tool owns presentation only;
ordinary subagent tools still own execution. One active round per parent session
keeps membership unambiguous. New parallel/reviewer rounds use new containers.

`client.js` registers `tool.call.toolview` with key `pstack_collaboration`.
The start call anchors a visible container in the transcript. It polls the
existing authenticated HTTP surface at `/api/dsh-pstack/collaboration`, scoped
by exact session and group id. Real participants share equal horizontal columns;
narrow containers scroll horizontally. The main-agent selection and summary sit
below the columns. Finish calls update the original container rather than adding
another panel. Unmount aborts polling; terminal settled panels stop polling.

Presentation facts use log-only `pstack/collaboration` events. Transient public
text arrives through `agent/assistant-stream`; `reasoning-delta`, tool argument
fragments and tool-result bodies are excluded. Completed lifecycle snapshots
keep results replayable without injecting worker transcripts into model context.
Public text is capped to its latest 16000 characters per field; tool activity
keeps the latest six calls. External providers may supply only a final result.
After reload an unfinished worker is unknown until a real event confirms it.

`node scripts/check-client.mjs --preview /tmp/pstack-preview.html` also writes an
HTML layout snapshot from the actual component using clearly labeled fixture
data. This is a browser layout check, separate from a live installed-app run.

## Session authorization and delivery

The skill provider has no calling-session identity. Its global model metadata
is explicitly a catalogue, never a spawn authorization. At `agent/pre-step`,
the runtime supplies session-specific diagnostics before work. The first
`subagent/model-selection-policy` event uses **allowedModels**, not routes.
Without it only the current parent provider/model may be explicitly selected,
as in DSH's own guard. Global settings do not retroactively authorize a session.
User-controlled host model-selection settings must be enabled/configured for a
fresh session to receive a wider policy; pstack does not write one itself.

`pstack_preflight` resolves a role/extra binding or `pool:<tier>`. Its eligible
pool entries exclude blocked and unknown routes. An empty pool is intentional
inheritance; a nonempty blocked pool never silently becomes inheritance.
`tools/pre-execute` refuses unauthorized explicit routes and hidden inherited
retries. `tools/result` records rejected delegation, including child failures.
A deliberate parent-route substitute requires a public `fallbackReason` and
remains visible as a degraded outcome. Actual model identities come from
assistant message sources in the current task and its registered child runs.

`pstack_verify` executes the configured Codex binary with `exec --sandbox
read-only --ephemeral --skip-git-repo-check`, a structured output schema and
an explicit output file. No shell interpolation or approval bypass is used.
The current adapter supports `verificationCli=codex`; unsupported CLIs return
BLOCKED. The process is drained on cancellation, timeout or plugin unload.
Exit zero without a valid verdict does not pass; any findings mean ISSUES.
This verifies an independent process, not a different model vendor.

Reports live in `.pstack/verification/<id>.json`. Their decision row names
`reviewer=cli:<id>` and `verification=<uuid>`. `pstack_closeout` checks that exact
PASS row, the report identity and the current source fingerprint. Changed code,
missing evidence, a failed/missing review or unresolved routing failure means
NOT_VERIFIED. A declared single-model substitute can be VERIFIED_WITH_DEGRADATION.
The turn-stopping hook rechecks automatically without another model turn;
collaboration finish also rechecks and cannot mark an unverified group completed.
Unchanged read-only work needs no paid code review or invented log.

Without Git or a baseline, `check-decisions.mjs --format-only` checks the log
while explicitly saying append-only history is NOT VERIFIED. `--require-verifier
<verification-id>` requires the exact reviewer row and existing evidence. The
preflight reports a working Node command, including Electron's environment
flag, so a broken Desktop PATH wrapper does not prevent the check.

The authenticated `/api/dsh-pstack/audit?session=<id>` route and composer notice
show failures, actual routes and verification state even without a collaboration
panel. Completed panels retain their closeout audit. Additional model keys are
preserved verbatim in settings/body; explicit canonical roles and pools retain
precedence. CLI path overrides also work for scanned and custom executables.
