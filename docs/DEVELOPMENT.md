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
