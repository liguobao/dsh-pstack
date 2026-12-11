# Compatibility

Which of our releases is known to work against which DeepSeek Harness build.

Our plugin depends on DSH surface that has moved between releases: the skill
provider contract (`skills.registerProvider`), the client slot registry
(`plugins.row.config`, `plugins.bundle.config`, `conversation.input.left`), the
host route API (`webServer.register`), and the agent-preset record. A build that
renames one of them will not fail loudly - the provider keeps answering while the
card or the mark silently disappears - so the tested pair is recorded here.

Newest first. Only combinations actually installed and exercised are listed.

| our version | DSH build | notes |
|---|---|---|
| `0.42.x` | `0.2.2-rc.5` | five single roles + three pools; settings card; mode mark in the composer's first cell |
| `0.40.x` - `0.41.x` | `0.2.2-rc.5` | pools became three columns; review panel retired |
| `0.38.x` - `0.39.x` | `0.2.2-rc.5` | multi-model roles replaced by strong/medium/weak pools |
| `0.32.x` - `0.37.x` | `0.2.2-rc.5` | nine upstream-named roles; deslop added |
| `0.30.x` - `0.31.x` | `0.2.2-rc.5` | `poteto` preset removed; `/pstack` became the only entry |
| `0.1.x` - `0.29.x` | `0.2.2-rc.5` | port from `cursor/plugins/pstack`; 59 skill bodies, decision log, checks |

## 0.54.0 session routing and independent verification

Session-aware checks use `agent/pre-step`, `tools/pre-execute`, `tools/result`,
`agent/turn-stopping` and the recorded `subagent/model-selection-policy` event.
The installed DSH 0.2.2-rc.5 policy payload is `allowedModels`. An absent policy
permits only the current parent route. pstack does not grant missing permissions.

Native registry/session tests and the installed host's own authorization
assertion reproduce the missing-policy case. CLI tests use deterministic
executable fixtures, including failure, issue-bearing output, cancellation and
stale evidence. The installed Codex `exec --help` confirms the adapter flags;
these checks do not claim a live paid Codex review or real cross-model run.

## 0.53.0 collaboration panels

Optional host services `tools` and `sessions` enable `pstack_collaboration`.
The client uses the installed DSH `tool.call.toolview` extension point. Participants
are observed through `subagent/start`, `subagent/end`, `session/event` and
`agent/assistant-stream`; only public assistant text and tool names/status enter
the view. The main agent supplies the selection and summary explicitly.

Native Tool registry, SessionStore, scoped stream dispatch and replay tests pass
against DSH `0.2.2-rc.5`. A rendered component snapshot was visually checked at
1000px and 375px, including horizontal scrolling. This does not claim a live
multi-model run in a reinstalled DSH. Unsupported hosts use attributed text.

## 0.52.0 entry change

`/pstack` is a user-invocable skill again; `/pstack-off` remains a native command.
The mode mark follows committed skill-instruction events and exact session ids,
including restored sessions and configured aliases. An unknown id never borrows
another conversation's record. Skill previews do not count as entry.

This path was verified offline against DSH `0.2.2-rc.5` using real SessionStore
events and the native compaction engine with a deterministic summary. A fresh
application UI run is a separate check.

## What is verified, and how

`0.46.0` adds native exit-time compaction. Its command and native surface
replacement were tested offline against DSH `0.2.2-rc.5`, with a deterministic
summary in place of a paid model call. This verifies history replacement and
retention of the exit instruction, not live summary quality or client rendering
in a restarted application. The native command needs `commands`; automatic
compaction additionally needs `compaction`, `tokenMeter` and `sessions`.

Run `node --test scripts/exit-mode.test.mjs` for command behavior. The companion
`scripts/native-exit.test.mjs` runs when `DSH_HOST_MODULE_ROOT` names the installed
DSH `node_modules/@deepseek-ai` directory; otherwise it explicitly skips. For an
ASAR-packaged desktop build, use its Electron executable in Node mode so imports
inside the archive resolve.

`scripts/check-client.mjs` renders the real `client.js` against a fake slot
registry: it proves the card and the mark can render against the slot contract the
plugin expects, not that this DSH build provides it. The registry is faked because
the client half needs a browser and a live host.

Everything below that line was verified by installing into the `desktop` profile
and restarting the application:

- the settings card appears and saves
- `/pstack` is the only command in the palette
- the mark renders idle and animates during a turn
- `/api/dsh-pstack/config`, `/models`, `/efforts`, `/skills` answer

## What this build does not give us

Two services the exit path would like are not reachable from a plugin context on
`0.2.2-rc.5`: `ctx.get('compaction')` and `ctx.get('tokenMeter')` both come back
undefined, so `/pstack-off` reports "未压缩" and leaves history alone. The strings
`compactNow` and `get('tokenMeter')` do exist inside the application archive, so the
services exist - they are simply not exposed on the context a bundle receives.

The exit path treats that as a supported outcome, not an error: the exit instruction
is still written and saved, and the reported text says the history was not compacted.

## When upgrading DSH

1. Install the same pair from the table above.
2. Restart the application - the browser half loads at process start, so a page
   refresh does not pick up a new `client.js`.
3. If the card is missing, check the renderer console first: an exception inside
   `apply()` unregisters the whole client half and leaves no message in the UI.
4. Run `node scripts/check-client.mjs` before blaming the host. A green run means
   the failure is in the slot contract or the module loader, not in our markup.
