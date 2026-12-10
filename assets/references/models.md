# Model roles

Roles are configured in the plugin card and appear in the mode body's Active settings; this page is the policy behind those choices, not a table the skills read.

This install exposes one subagent route, `deepseek-official/deepseek-flash`, confirmed with `list_subagent_models`. So the honest policy is short.

## Default

Omit `model` and `reasoning_effort`. Inherit the parent route. This is correct for almost every task and is the only choice that keeps working when routes change.

## When more routes exist

pstack splits roles because model families differ: one for code, one for prose and judgment, a panel of different vendors for review. If those routes appear, apply this rule instead of a fixed table.

- **Code and mechanical edits** — the strongest route available at a high reasoning level.
- **Judgment, prose, and review** — a different vendor from the one that wrote the code. A second opinion from the same vendor is not a second opinion.
- **Verification** — never the author's route at the author's reasoning level. Verification that costs the same as writing is how self-reports slip through.
- **Wide fan-out** — the cheapest route that can still follow a brief, because the parent reads the reports, not the transcripts.

## Hard rules

- Confirm a slug with `list_subagent_models` before passing it. Never guess one from another environment or from memory.
- If a route rejects a slug, do not retry it. Fall back to inherit and say so in the reply.
- Reasoning effort is spent per delegate, not globally. Spending it on a verifier that only reruns a command wastes the budget that a hard design pass needed.
