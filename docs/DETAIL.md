# What this plugin does

Adds pstack to DeepSeek Harness: 60 registered skills, 22 playbooks, 24 citable principles, and 10 chapters of guide. It changes how the agent works, not what it knows.

Ported from [pstack](https://github.com/cursor/plugins/tree/main/pstack) by Lauren Tan (MIT).

# How it works

- **Everything is registered, almost nothing is eager.** All 60 skills are user-invocable. Only `setup-pstack` is model-invocable, matching upstream's frontmatter, because `@deepseek-ai/dsh-tool-skill` filters the model catalog by `isModelInvocable`. A full port therefore costs one catalog line rather than sixty.
- **Playbooks and principles are files.** They live under `assets/` and are read by path when a step needs them.
- **One mode orchestrates the rest.** `pstack-mode` carries the non-negotiables, routes to a playbook, and names the skill for each step.

# Usage

```
/pstack this export drops its last row since yesterday's deploy. repro first, then fix.
/interrogate review this branch.
/arena two shapes for the markdown renderer, then graft the better parts.
```

Any skill can be invoked on its own. `pstack` is the orchestrator, not a gate. `pstack-mode` also answers, unless you empty the alias.

# Settings

The plugin page carries four fields, and each one changes what the provider serves.

| Setting | Default | Effect |
|---|---|---|
| Aliases | `pstack-mode,poteto-mode` | Comma-separated extra command names. Empty it to keep only `/pstack`. |
| Auto-invoke | off | Lets the model select the mode without the human typing it. On, the mode description enters the model catalog every turn. |
| Decision log | `decisions.tsv` | The path long and unattended runs write their decision rows to. |
| Verification bar | standard | `strict` requires pasted command output before any completion claim; a claim without output is reported as NOT VERIFIED. |

The provider appends the active values to the mode body, so the model reads the configured settings instead of assuming defaults. Saving a field reloads the plugin.

# Checks

```
node scripts/check-assets.mjs    # no Cursor primitive left in an instruction
node scripts/check-links.mjs     # every relative link resolves
node scripts/build-registry.mjs  # regenerate after editing frontmatter
node scripts/build-coverage.mjs  # regenerate the per-file port table
```

# Limitations

- Instruction-level enforcement only. No gate blocks a model that skips a step. The todo list and pasted command output are the audit surface.
- Four capabilities have no DSH equivalent and say so where they are used: `ketchup-video`, the wake path of `make-bot-ui`, Cursor's cloud verifier lanes, and Cursor rule files. `assets/references/dsh-mapping.md` names each replacement.
- The upstream watcher and worktree-audit scripts ship under `assets/scripts/`, but they are TypeScript and shell from the Cursor era: they need a Node or bun runtime this bundle does not install.
- The benny automation pack ships preserved but unwired, because Cursor automations have no counterpart here.
- `pstack_log` and `pstack_verdict` are not implemented. The decision log is a file plus rules.
- Verified: the provider serves all 60 bodies, rejects a foreign locator, and the DSH-speech and link checks pass. Not yet verified: the human command surface in a fresh session. Confirm it by invoking `/pstack-mode` once after a restart.
