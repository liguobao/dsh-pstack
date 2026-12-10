# DSH primitive mapping

pstack was written for Cursor. This is how each of its primitives lands here, and what is deliberately absent.

| pstack (Cursor) | DSH | Notes |
|---|---|---|
| `/poteto-mode` custom mode | `pstack-mode` skill | No custom-mode equivalent, so the skill description carries the opt-in trigger. |
| `Task(subagent_type: "poteto-agent")` | `subagent` | A brief is standalone text, not an inherited style. Every brief must open by naming `<resourceBase>/SKILL.md`. |
| `environment: "cloud"` worker | not available | Workers run in the same process and filesystem. Isolation comes from git worktrees, not VMs. |
| Spawn N workers in one message | `workflow` | The script owns fan-out, ordering, retries, and schema validation. Prefer it past about three slices. |
| `/loop 1h` | `schedule_create` | `this_session` target for a recurring heartbeat; `target: new` for an independent recurring report. |
| `control-ui` / `control-cli` | `browser_*` tools, or `bash` driving the app | Proof of UI behavior is a snapshot or screenshot, not an assertion. |
| `todolist` tool | `todo_write` | Playbook steps are copied in verbatim, so the list is auditable against the playbook. |
| `AskQuestion` | `ask_user_question` | Same bar: only for preference, product judgment, or irreversible actions. |
| Cursor model slugs in `~/.cursor/rules/pstack-models.mdc` | `list_subagent_models` plus `subagent(model, reasoning_effort)` | Never invent a slug. Confirm it, then pass it. |
| `git patch-id` verdict reuse | unchanged | Still the correct way to decide whether an old verdict covers a rebased head. |

## What did not come over

- **The 60-skill catalog.** DSH renders every skill description into the first turn, so pstack's flat 60-entry layout would tax every unrelated session. One registered skill plus on-demand resources replaces it.
- **Skill-specific subagents.** `poteto-agent` and `comment-sicko` were separate subagent types with pinned models. Here the brief carries the rules and the model stays a parameter, so the same behavior costs no extra registration.
- **Automations and the benny pack.** Cursor-only scheduling and delivery. If this is wanted later it becomes a `schedule_create` task plus a playbook, not a copied pack.
- **`/deslop`, `control-cli`, `/create-skill`.** Shipped elsewhere or nonexistent here. Use `refactoring` steps and the reply rules instead.
