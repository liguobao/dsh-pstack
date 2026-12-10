# Retirement

A skill earns its place only while it changes behavior that nothing cheaper already guarantees. pstack's author calls hers a disappearing plugin: a temporary patch until the model, the type system, or a check does the same thing without the text. This file is how a skill here leaves.

The rule that makes it real: **no evidence, no deletion.** "The model got better" is not evidence. A gate below is.

## Three gates

Any one of them qualifies a removal pull request. Each names who runs it, when, and what signal counts.

### R1 — a check replaces it

- **Who** runs it: whoever writes checks.
- **When**: a committed script, test, lint rule, or type now fails on the exact historical failure the skill named, and passes on the fixed case.
- **Signal**: run the check against the failing sample and the passing sample; the first exits non-zero, the second exits zero.
- **Then**: delete the skill body, its registry entry, and every link to it in the same change. The check must be wired into a path that actually runs, not left as a script nobody invokes.

### R2 — ablation says the text does not pay for itself

- **Who** runs it: whoever owns the skill, before a model upgrade or a pruning pass.
- **When**: you want to remove guidance that no check can replace, such as a judgment rule.
- **Signal**: preregister the tasks first, then run them. At least five real tasks, including at least one historical failure. Each runs with and without the skill, three times each, in isolated worktrees. Score blind against the rubric you wrote before running. The removal holds only when automatic checks and permission boundaries show zero new violations and the median quality drop stays inside the preregistered tolerance.
- **Then**: delete in the same change, and log the run as a `PASS` row whose `evidence` points at the results file. Do not go looking for a reason to keep the skill after the numbers land.

### R3 — the host cannot reach it

- **Who** runs it: whoever maintains the port.
- **When**: a coverage audit finds a capability with no equivalent here and no successful invocation in ninety days.
- **Signal**: `assets/references/coverage.md` marks it, and the session records show no successful call in the window.
- **Then**: remove it from the registry so it stops costing anything. The body may stay under `assets/` as reference material, marked `preserved`.

## What retirement looks like in the tree

1. One pull request per skill or per coherent group. Title `retire(<name>): <gate>`.
2. The body changes, and so do `assets/registry.json`, every reference in `SKILL.md`, and any playbook that routed to it. Regenerate with `node scripts/build-registry.mjs` and `node scripts/build-coverage.mjs`.
3. One row in `decisions.tsv`: `evidence` points at the check, the ablation results, or the coverage entry; `result` is `PASS`.
4. If a later run reproduces the failure the skill prevented, restore the skill from git and reopen the question. That is not a failure of the process; it is the process.

## What never qualifies

- A skill nobody has used this month. Unused is not evidence; it may be the only thing standing between the agent and a repeat of an old bug.
- A skill that feels long. Length is a reason to shorten, and `no-prose` already owns that.
- A model release. Measure first, per R2.
- A hunch that the new model "already knows this". The ablation is the test of that hunch, and it is cheap.

## The loop this belongs to

Every failure that a skill was supposed to prevent is a leaf that grew back. Turn it into a check (R1), and the skill text that described it can retire. That is the same loop the author's `samwise` bot runs on pull requests: pull the weed, write the rule.
