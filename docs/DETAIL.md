# What this plugin does

Adds one skill, `pstack-mode`, to DeepSeek Harness. It changes how the agent works, not what it knows: reproduce before fixing, prove behavior on the real artifact, keep a decision trail, and route multi-step work through a named playbook.

Ported from [pstack](https://github.com/cursor/plugins/tree/main/pstack) by Lauren Tan (MIT), restructured for DSH.

# How it works

- **One registered skill.** `pstack-mode` is the only entry in the model's skill catalog. Its body is `assets/SKILL.md`.
- **Playbooks on demand.** Eight files under `assets/playbooks/`, read by path when a task matches. They never sit in the first-turn prompt.
- **A citable vocabulary.** Twenty-four principle leaves under `assets/references/principles/`, indexed by one file. Naming a principle is how a human redirects the agent mid-task.

# Usage

```
/pstack-mode this export drops its last row since yesterday's deploy. repro first, then fix.
```

The agent matches a playbook, copies its steps into the todo list, and works them. You can also just name the mode in a message.

# Limitations

- The effect is instruction-level. There is no enforcement gate, so a model can still skip a step. The todo list and the pasted command output are the audit surface.
- Playbooks assume a terminal with git and a runnable project. Visual proof falls back to the browser tools when a page is involved.
- No model routing table ships with this version: the install exposes one subagent route, so delegates inherit.
- `pstack_log` and `pstack_verdict` are not implemented. The decision log is a file plus rules, not a tool.
- Verified so far: the provider registers, the body loads, and the model-invocation guard rejects `pstack-mode`. Not yet verified: that a fresh session renders the entry in the human command surface. Confirm it by invoking the skill once after a restart.
