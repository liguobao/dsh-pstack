# Request: authorize child-model routes for the current session

Status: specification, not implemented.
Audience: whoever picks up the implementation next.

## Problem

A profile can configure child-model routes that the host never authorizes, so the
plugin reports them blocked and delegation fails:

```
authorization: { known: true, routes: ["deepseek-official/deepseek-flash"],
                 reason: "no recorded policy; only the current parent route is authorized" }
roles: feature-refactoring → openai/gpt-6.1-sol: blocked
       bug-fix            → openai/gpt-6.1-sol: blocked
```

The host, not the plugin, decides this. A Session carries an allowlist of child
routes in one event. With no such event, explicit child selection is limited to the
parent route, and a plugin that silently used the parent instead would be reporting
a model that never ran.

## What the host does (verified in `app.asar`, offsets noted)

The policy is written **by the host** only for a brand-new Session:

```js
// app.asar @ ~122030600
} else if (target.firstLiveSeq === 0
  && target.eventAt(SessionSeq(0))?.type !== 'session/end-seed') {
  const current = this.current()
  allowedModels = current.enabled ? current.allowedModels : undefined
}
if (allowedModels !== undefined) target.append('subagent/model-selection-policy', { allowedModels })
```

The policy is **read** through a projection that folds incrementally:

```js
// app.asar @ ~121971274
const subagentModelSelectionProjectionDefinition = {
  key: "subagentModelSelectionPolicy",
  stateVersion: 1,
  stateSchema: zod.array(zod.object({ provider: zod.string().min(1), model: zod.string().min(1) }).strict()).min(1).nullable(),
  init: () => null,
  apply: (policy, event) => {
    if (policy !== null || event.type !== "subagent/model-selection-policy") return policy;
    const { allowedModels } = event.data;
    assertAllowedModelRoutes(allowedModels);
    if (allowedModels.length === 0) throw new Error("subagent/model-selection-policy requires at least one route");
    return allowedModels;
  }
};
```

Child Sessions inherit the parent's policy and cannot widen it:

```js
// app.asar @ ~122030600
const parentId = target.header.origin === 'subagent' ? target.header.parentSession : undefined
if (parentId !== undefined) { const parent = ctx.sessions.get(parentId)
  if (parent !== undefined) allowedModels = subagentModelSelectionPolicy(policy, parent) }
```

Two consequences that matter for the design:

1. `apply` is incremental and takes the **first** matching event (`policy !== null`
   short-circuits). Appending the event at any seq works, and takes effect for the
   running session immediately — the host's `firstLiveSeq === 0` condition is the
   host's own conservative choice, not a mechanism limit.
2. The type is a registered `SessionEventMap` key with a schema. Writing it is safe.
   This is **not** the same as the `pstack/collaboration` mistake: that type was
   unknown to the host and could not carry `ignorable`, so it made logs unreadable
   and one session had to be repaired by hand.

## Requirement

Add an explicit human command that authorizes the configured routes for the
**current** session:

```
/pstack-authorize
```

### Contract

| Case | Behaviour |
|---|---|
| Session has no policy event | Append one containing every `provider/model` the settings name (roles, extra bindings, all pool entries), de-duplicated. Report the exact list. |
| Session already has a policy event | Refuse. Report that a policy exists and what it authorizes. Never overwrite, never append a second one (the projection ignores it, so a second write would silently do nothing). |
| No routes can be derived from settings | Refuse with a reason. Never write an empty list — the schema rejects it and the projection throws. |
| Routes include `cli:<id>` | Skip them. They are not LLM routes and the policy schema only accepts `{provider, model}`. |
| Route names an unavailable or unadvertised model | Include it only if the host catalogue reports it; otherwise report it as skipped with the catalogue reason. Do not silently drop it. |
| Command run twice | Second run refuses with the first-run explanation. Idempotent from the human's point of view. |
| Written successfully | The next `pstack_preflight` in that session must show those routes `available`. State this in the command's reply so the human knows to re-check. |

The command must **not** run automatically, must not fire on `/pstack`, and must not
touch any other session.

### Why explicit

The host treats this as a user opt-in decided at session creation. A plugin writing
it on its own would be granting access the human did not ask for. The command is the
consent step, and its reply is the audit record.

## Implementation notes

- Register it with the existing helper: `registerModeCommand(ctx, { definitionId,
  name, usage, execute })` from `lib/mode-command.mjs`. That already provides
  argument rejection, de-duplication, idle waiting, cancellation and teardown.
- Derive routes from `settings.models`, `settings.additionalModels` and
  `settings.pools` — the same sources `routesInUse` already reads. Reuse it.
- Detect an existing policy with `session.snapshotEvents().find(e => e.type ===
  'subagent/model-selection-policy')` — the same lookup `sessionAuthorization`
  already performs in `lib/model-catalog.mjs`.
- The append is one call:
  `session.append('subagent/model-selection-policy', { allowedModels })`.
- Do not model this as a mode transition. `registerModeTracking` must keep ignoring
  it: it is an authorization record, not an entry or exit.
- Add one line to `renderSettings` only if the command can be mentioned without
  implying it runs by itself. Suggested: name the command and say it authorizes the
  current session's configured routes when the host recorded no policy.

## Tests to add

1. No policy present: the command appends exactly one event whose `allowedModels`
   matches the derived route set, and `sessionAuthorization` then reports those
   routes as authorized.
2. Policy already present: the command refuses, and the log still holds exactly one
   policy event with its original contents.
3. Empty derivable set: refuses, and nothing is appended.
4. `cli:` entries are excluded from `allowedModels`; the reply names them as skipped.
5. Running the command twice leaves one policy event.
6. A child session still cannot widen beyond its parent (unchanged host behaviour,
   but assert the plugin does not try).

## Acceptance

- `node --test scripts/*.test.mjs` passes, and the new tests fail if the append is
  removed.
- `scripts/check-client.mjs`, `check-assets.mjs`, `check-links.mjs`,
  `check-decisions.mjs` all pass.
- On a real session that previously reported `blocked`, running
  `/pstack-authorize` then `pstack_preflight` shows the configured routes
  `available` without restarting the application.
- The command's reply states the exact routes written and warns that it applies to
  this session only.

## Known fragility

This depends on the projection taking the **first** policy event and folding
incrementally. If a future host switches to last-wins or requires
`firstLiveSeq === 0`, the command must be withdrawn or changed. Record that
dependency in `docs/COMPATIBILITY.md` so the failure mode is understood rather than
rediscovered.
