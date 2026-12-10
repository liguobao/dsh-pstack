# Fidelity against the upstream checkout

The repository is the standard. This table is the audit surface: every file this bundle ships, compared with the pstack checkout it came from.

Upstream: `/tmp/pstack-repo/pstack`

## Counts

- **changed**: 35
- **extra**: 1
- **identical**: 48

## Per file

| File | Status |
|---|---|
| `SKILL.md (the mode body)` | changed (+34 lines) |
| `playbooks/authoring-a-skill.md` | changed (+0 lines) |
| `playbooks/autonomous-run.md` | changed (+1 lines) |
| `playbooks/autopilot-full.md` | changed (+0 lines) |
| `playbooks/autopilot-stack.md` | identical |
| `playbooks/babysit.md` | changed (+0 lines) |
| `playbooks/bug-fix.md` | changed (+0 lines) |
| `playbooks/eval.md` | changed (+0 lines) |
| `playbooks/feature.md` | changed (-2 lines) |
| `playbooks/hillclimb.md` | changed (-1 lines) |
| `playbooks/investigation.md` | changed (-2 lines) |
| `playbooks/multi-phase-plan.md` | changed (+2 lines) |
| `playbooks/opening-a-pr.md` | changed (+0 lines) |
| `playbooks/pause-safely.md` | identical |
| `playbooks/perf-issue.md` | changed (-3 lines) |
| `playbooks/prototype.md` | changed (+0 lines) |
| `playbooks/refactoring.md` | changed (-1 lines) |
| `playbooks/runtime-forensics.md` | identical |
| `playbooks/session-pickup.md` | changed (+0 lines) |
| `playbooks/shipping.md` | changed (+0 lines) |
| `playbooks/trace-forensics.md` | identical |
| `playbooks/visual-parity.md` | changed (+0 lines) |
| `playbooks/worktree-cleanup.md` | changed (+0 lines) |
| `skills/architect` | identical |
| `skills/arena` | changed (+0 lines) |
| `skills/automate-me` | changed (-1 lines) |
| `skills/benchmark-checklist` | identical |
| `skills/blast-radius` | identical |
| `skills/bro` | identical |
| `skills/correct` | identical |
| `skills/create-formal-verification-skill` | identical |
| `skills/create-verification-skill` | changed (+0 lines) |
| `skills/figure-it-out` | changed (+0 lines) |
| `skills/how` | changed (+0 lines) |
| `skills/in-your-own-words` | identical |
| `skills/interrogate` | identical |
| `skills/ketchup` | identical |
| `skills/ketchup-video` | identical |
| `skills/maintain-formal-verification-skill` | identical |
| `skills/maintain-verification-skill` | changed (+0 lines) |
| `skills/make-bot-ui` | identical |
| `skills/no-comments` | changed (+0 lines) |
| `skills/no-prose` | changed (+0 lines) |
| `skills/poteto-help` | changed (-8 lines) |
| `skills/recall` | changed (+0 lines) |
| `skills/reflect` | changed (+0 lines) |
| `skills/reframe` | identical |
| `skills/setup-pstack` | changed (-3 lines) |
| `skills/sharpen` | identical |
| `skills/show-me-your-work` | changed (+0 lines) |
| `skills/statechart` | identical |
| `skills/swarm` | changed (-2 lines) |
| `skills/tdd` | identical |
| `skills/teach` | identical |
| `skills/technical-writing` | identical |
| `skills/typescript-best-practices` | identical |
| `skills/unslop` | identical |
| `skills/why` | identical |
| `references/principles/attack-the-premise.md` | identical |
| `references/principles/boundary-discipline.md` | identical |
| `references/principles/build-the-lever.md` | identical |
| `references/principles/encode-lessons-in-structure.md` | identical |
| `references/principles/exhaust-the-design-space.md` | identical |
| `references/principles/experience-first.md` | identical |
| `references/principles/explain-the-number.md` | changed (+0 lines) |
| `references/principles/fix-root-causes.md` | identical |
| `references/principles/foundational-thinking.md` | identical |
| `references/principles/guard-the-context-window.md` | changed (+7 lines) |
| `references/principles/laziness-protocol.md` | identical |
| `references/principles/make-operations-idempotent.md` | identical |
| `references/principles/migrate-callers-then-delete-legacy-apis.md` | identical |
| `references/principles/minimize-reader-load.md` | identical |
| `references/principles/model-the-domain.md` | identical |
| `references/principles/never-block-on-the-human.md` | identical |
| `references/principles/outcome-oriented-execution.md` | identical |
| `references/principles/prove-it-works.md` | identical |
| `references/principles/redesign-from-first-principles.md` | identical |
| `references/principles/separate-before-serializing-shared-state.md` | identical |
| `references/principles/sequence-verifiable-units.md` | identical |
| `references/principles/subtract-before-you-add.md` | identical |
| `references/principles/test-behavior-not-implementation.md` | identical |
| `references/principles/type-system-discipline.md` | identical |
| `agents/comment-sicko.md` | identical |
| `agents/pstack-agent.md` | extra (we ship it, upstream does not) |

## What a change means

A changed file is one of two things, and both are deliberate:

- **Translation.** Cursor primitives replaced with the DSH equivalent, so the instruction can actually run here. `assets/references/dsh-mapping.md` lists the substitutions.
- **Port scaffolding.** Files the upstream checkout does not have, such as the provider, the registry, and the checks.

Anything else is a defect. Regenerate this report after changing a bundled file:

```
node scripts/report-fidelity.mjs /path/to/pstack
```
