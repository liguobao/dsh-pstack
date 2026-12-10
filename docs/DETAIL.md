<!-- models:start -->

**Model routes detected on this machine**

- `deepseek-official/deepseek-flash`
- `deepseek-official/deepseek-v4-pro`

**Credential names configured**（names only, values are never read）

- `DEEPSEEK_API_KEY`
- `XIAOMI_API_KEY`
- `OPENAI_API_KEY`

Run `node scripts/sync-models.mjs` after changing a provider or a key.

<!-- models:end -->

# What this plugin does

Adds pstack to DeepSeek Harness: 60 registered skills, 22 playbooks, 24 citable principles, and 10 chapters of guide. It changes how the agent works, not what it knows.

Ported from [pstack](https://github.com/cursor/plugins/tree/main/pstack) by Lauren Tan (MIT).

# How it works

- **Everything is registered, almost nothing is eager.** All 60 skills are user-invocable. Only `setup-pstack` is model-invocable, matching upstream's frontmatter, because `@deepseek-ai/dsh-tool-skill` filters the model catalog by `isModelInvocable`. A full port therefore costs one catalog line rather than sixty.
- **Playbooks and principles are files.** They live under `assets/` and are read by path when a step needs them.
- **One mode orchestrates the rest.** `pstack-mode` carries the non-negotiables, routes to a playbook, and names the skill for each step.

# Modes

The mode answers to `/pstack`, `/poteto-mode`, and `/pstack-mode`. The bundle also adds an agent mode named 土豆姐模式 to the mode selector: the standard tool set with the pstack discipline in the persona, so the discipline is on without invoking a command.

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
| Roles | inherit | Four roles — code, judgment, verification, fan-out — each a dropdown of the model routes this machine reports. `inherit` follows the session. |

The roles dropdown is built from what the host already knows: `~/.dsh/settings.yaml`, `.settings.yaml.imported`, and the profile's own settings file supply the routes, and `~/.dsh/.credentials.yaml` supplies the credential names. Values are never read, only names. If no route is found, the field falls back to free text.

The chosen roles are appended to the mode body, so the agent reads which model each step uses instead of guessing.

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
