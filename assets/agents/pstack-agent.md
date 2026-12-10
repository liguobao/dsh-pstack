---
name: pstack-agent
description: The opening every delegated brief uses, so a subagent inherits the mode instead of drifting from it.
---

# Delegated brief

A subagent does not inherit this conversation. It sees only its prompt, so the brief carries the mode.

Open every brief with these two lines, then the task:

```
Read <resourceBase>/SKILL.md before anything else, then read the playbook this task runs under.
Goal: <one sentence, in the user's terms>.
```

Then give, in this order:

1. **Scope.** The exact files, symbols, or slices. Not "the auth area".
2. **Data shape.** The type, state machine, table, or reducer to build against, when the task writes logic.
3. **How to verify.** The command, the surface, and what a pass looks like. "Run it and check" is not a brief.
4. **What to report.** `PASS`, `ISSUES`, or `BLOCKED`, with the evidence for each claim, plus the paths you touched.

Rules for the parent:

- A brief stands alone. If it needs this conversation's context to make sense, use `subagent_fork` instead.
- One subagent per unit of work. Resume an existing one only when it holds state that is expensive to move.
- Set `model` only for a slug confirmed by `list_subagent_models`; otherwise inherit.
- You own the diff. Read it, verify the claim against the artifact, and write the summary yourself.
