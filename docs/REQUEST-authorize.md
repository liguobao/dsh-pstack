# Request: authorize child-model routes automatically when `/pstack` starts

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

**The operator does not want a second command for this.** Entering the mode is the
consent step. Typing `/pstack` must be enough.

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

The policy is **read** through a projection that folds incrementally and takes the
first match:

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

Three consequences that matter:

1. `apply` is incremental and short-circuits on the first match, so appending the
   event at any seq takes effect for the running session immediately. The host's
   `firstLiveSeq === 0` condition is the host's own conservative choice, not a
   mechanism limit.
2. The type is a registered `SessionEventMap` key with a schema. Writing it is safe.
   This is **not** the `pstack/collaboration` mistake: that type was unknown to the
   host and could not carry `ignorable`, so it made a log unreadable.
3. A second policy event is ignored entirely, so a duplicate write is a silent
   no-op. Never claim success from a second write; check first.

## Requirement

When a session enters the mode, write the policy if the session has none.

### Where to hook

`lib/mode-state.mjs` → `registerModeTracking` already observes committed skill
instructions:

```js
ctx.on('session/event', (session, event) => {
  if (event.type === 'user/message') observe(session, event.data)
})
```

`observe` already detects `source.kind === 'skill-invocation'` with
`source.name === 'pstack'` or an alias. That is the exact moment the human
consented by typing the command. Extend it: on entering, before anything else,
ensure the policy exists.

Do not add a command, do not add a tool, do not touch the client half.

### Ordering

The host appends the skill-invocation message first and then emits
`session/event`, so the policy lands at a later seq than the entry message. That is
fine: the projection folds events in order and accepts the first policy it meets.
The subsequent `agent/pre-step` preflight in the same turn already sees the written
policy, because the append is synchronous.

### Contract

| Case | Behaviour |
|---|---|
| Entering, session has no policy event | Append one policy event containing every `provider/model` the settings name (roles, extra bindings, all pool entries), de-duplicated. |
| Entering, session already has a policy event | Do nothing. Do not append a second one, do not report a change. |
| No routes can be derived from settings | Skip the append. Record an issue so the preflight and closeout report that children stay limited to the parent route. |
| Routes include `cli:<id>` | Exclude them; the schema accepts only `{provider, model}`. Name them as skipped in the issue text if nothing else qualified. |
| A route names a model the catalogue does not report | Exclude it and record why. Never write an unverified route and call it authorized. |
| The append throws | Catch it. Entering the mode must still succeed - a failed authorization must not block the workflow, but it must be visible. |
| Alias entry (`/pstack` aliases) | Same behaviour as the primary command. |

The authorization must not fire on `/pstack-off`, and must not fire for sessions
whose `header.origin === 'subagent'`.

### Why this is acceptable without a separate command

The operator's position is that entering the mode is the consent. The reply of
`/pstack` is the audit record, so the mode body must state one line making it
explicit, for example:

> This session authorized child models: provider/model, provider/model. Skip if the
> host already recorded a policy.

Keep it short and factual. Do not imply the plugin grants anything beyond the
routes the human configured.

## Implementation notes

- Derive routes with `routesInUse(settings)` from `lib/settings.mjs`, which already
  unions roles, extra bindings and pools, and already strips `@effort`. Filter to
  entries containing `/` and drop anything starting with `cli:`.
- Verify each candidate against the catalogue before writing it, using
  `routeEfforts` from `lib/model-catalog.mjs`. Exclude routes the host reports as
  unavailable.
- Detect an existing policy with the same lookup `sessionAuthorization` uses:
  `session.snapshotEvents().find(e => e.type === 'subagent/model-selection-policy')`.
- Write with one call: `session.append('subagent/model-selection-policy',
  { allowedModels })`.
- `registerModeTracking` currently takes `(ctx, aliases, state)`. It needs the
  settings object to derive routes; change the signature to accept settings, and
  update the single call site in `index.js`.
- `index.js` already calls `registerModeTracking(ctx, settings.aliases)`. Adjust.

## Tests to add

1. Entering with no policy: exactly one policy event is appended, its
   `allowedModels` matches the derived set, and `sessionAuthorization` then reports
   those routes as authorized.
2. Entering with a policy already present: no append happens, the existing one is
   unchanged, and the log still holds exactly one.
3. Empty derivable set: no append, and an issue is recorded.
4. `cli:` entries never appear in `allowedModels`.
5. A route the catalogue does not serve is excluded, and the reason is recorded.
6. Exiting (`/pstack-off`) never writes a policy.
7. A subagent-origin session never writes a policy.
8. The append throwing does not prevent the entry from succeeding, and the failure
   is recorded.
9. Alias entry behaves exactly like the primary command.

## Acceptance

- `node --test scripts/*.test.mjs` passes, and the new tests fail if the append is
  removed.
- `scripts/check-client.mjs`, `check-assets.mjs`, `check-links.mjs` and
  `check-decisions.mjs` pass.
- On a real session that previously reported every configured route `blocked`,
  typing `/pstack` and then checking `pstack_preflight` shows those routes
  `available`, with no restart and no second command.
- The mode body states which routes this session authorized.

## Known fragility

This depends on the projection taking the first policy event and folding
incrementally. If a future host switches to last-wins or requires
`firstLiveSeq === 0`, the automatic write stops helping. Record that dependency in
`docs/COMPATIBILITY.md` so the failure mode is understood rather than rediscovered.
