# Retirement

pstack's author calls hers a disappearing plugin: a temporary patch until the model, the type system, or a check does the same work without the text. This file is how a skill here leaves, and it is deliberately harder to satisfy than to write.

The bar: **a deletion is a claim about coverage.** You may delete the text of an obligation you have replaced. You may not delete a body because one of its obligations has a check.

## Step 0 — write the obligation register first

Before any gate runs, list what the skill actually promises, one line each, in claims a machine or a reviewer can test. `no-comments` promises "no commented-out code survives a diff", not "comments are bad".

The register lives with the retirement entry in `assets/retirements.json`. A gate deletes obligations by name. Text that no gate covers stays.

## R1 — a check replaces an obligation

- **Who**: whoever writes checks.
- **Signal**: a committed check fails on a saved historical sample of the failure and passes on the fixed sample. The check runs on a path that actually executes here, which means it is listed in `package.json`'s `check` script. A script nobody calls is not coverage.
- **Scope**: delete only the obligations whose checks are committed and wired. If the skill had four obligations and you replaced one, three paragraphs stay.
- **Also**: any operational exception the check does not cover keeps its sentence. A check that only catches the easy half does not license the hard half to leave.

## R2 — ablation, for judgment no check replaces

- **Who**: the skill's owner, before a model upgrade or a pruning pass.
- **Setup**: pin the model, its configuration, the skill revision, and the repository commit. Change exactly one variable.
- **Protocol**: preregister at least five real tasks including one historical failure, the scoring rubric, the aggregation rule, and the tolerance. Run each task with and without the skill, three times each, in isolated worktrees **and isolated sessions**, so memory does not leak between arms. Strip the arm labels before scoring.
- **Veto**: one severe regression on any single task blocks the removal regardless of the median. Preregister that threshold too.
- **Artifacts**: keep every run's output and scores, plus one command that reproduces the comparison. A conclusion without a rerun command is an opinion.
- **Scope**: a pass on this model does not carry to the next one. Re-run after a model upgrade before deleting anything new.

## R3 — the host cannot reach it (never deletes behavior)

When a capability has no equivalent on this host, stop routing to it. That is an exposure decision, not a deletion: the body stays, the registry entry goes, and `retirements.json` records gate `R3` with status `unrouted`.

What makes it checkable, since this host keeps no per-skill invocation log:

- a capability record naming the missing primitive and a minimal failing reproduction, saved as an artifact;
- the routing scan after the change: `node scripts/check-retirement.mjs` proves the name is absent from `registry.json` and from every link in `assets/`;
- an honest `UNKNOWN` where usage would be the evidence. "I could not find a record" is not "nobody used it", and it is not grounds for deleting behavior text.

## R4 — merge retirement

Fold the body into a skill or playbook that already carries the obligation, then delete the standalone entry. The obligation survives; the second copy does not. Use this when a body is duplicate rather than wrong, and when an ablation would be more ceremony than the question deserves.

## Enforcement

`assets/retirements.json` holds the entries. `scripts/check-retirement.mjs` enforces, for every entry:

1. the gate is `R1`, `R2`, `R3`, or `R4`;
2. `R1` names obligations whose check exists and appears in the `check` script;
3. `R2` names a results artifact that exists and records the pinned versions;
4. `R4` names a live skill that carries the obligation;
5. `R3` keeps the body on disk and marks status `unrouted`;
6. the skill name resolves nowhere in `registry.json`, and `scripts/build-registry.mjs` refuses to register a retired name — so a later build cannot resurrect it;
7. `decisions.tsv` has a `retire(<skill>): <gate>` row whose evidence points at the same artifact.

## What never qualifies

- Unused this month. That is an `UNKNOWN`, not evidence.
- Feeling long. That is a reason to shorten, which `no-prose` owns.
- A model release, without the R2 run.
- One replaced obligation out of four.
- A weak gate chosen because a strong one is inconvenient. The gates are alternatives only when each one individually fits the obligation being removed.
