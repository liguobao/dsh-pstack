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

## What an entry carries

One object in `assets/retirements.json`, plus an obligation register at `docs/retirement/<skill>.json`:

```json
{
  "skill": "no-comments",
  "gate": "R1",
  "scope": "partial",
  "approver": "someone other than the author where possible",
  "obligations": [
    { "claim": "no commented-out code survives a diff", "source": "Steps 1-3", "disposition": "replaced:scripts/check-assets.mjs" },
    { "claim": "a suppression must name a faulty rule", "source": "Step 4", "disposition": "retained" }
  ],
  "samples": [
    { "check": "scripts/check-assets.mjs", "input": "samples/fail.md", "expect": "fail" },
    { "check": "scripts/check-assets.mjs", "input": "samples/pass.md", "expect": "pass" }
  ]
}
```

An R2 register carries `experiment` with `pinned.model/config/skillRevision/commit`, `tasks` (at least five, one marked `historicalFailure`), `runs` (three per arm per task, each with `score`, `isolated`, `blind`), `tolerance`, `veto`, `verdict`, and `rerun`. An R3 register carries `capability` with `hostVersion`, `pluginVersion`, `missingPrimitive`, `repro`, and `alternatives`.

The checker recomputes the median per task, the mean drop, and the single-task veto. A verdict of `remove` that contradicts its own numbers is refused.

A disposition is one of `replaced:<check path>`, `retained`, `ablated` (R2 only), or `moved:<skill>`. Every obligation the skill ever carried gets one. `scope` is `partial` when the body survives with fewer obligations, `full` when it does not.

## Enforcement

`scripts/check-retirement.mjs` refuses an entry that:

1. names a gate other than `R1`, `R2`, `R3`, or `R4`, or no approver;
2. leaves an obligation without a disposition, or cites a check that does not exist or is not wired into the `check` script;
3. claims `scope: "full"` while the body still exists, or `scope: "partial"` while the body is gone;
4. still has the skill registered when the entry removes it, or dropped the registration while keeping the skill live;
5. claims R2 with a placeholder pin, a rerun command that is not `node scripts/…`, or a results artifact that does not exist;
6. claims R3 without `status: "unrouted"`, `usage: "UNKNOWN"`, and a capability artifact;
7. claims R4 without every obligation moved to a live skill;
8. leaves a route to a skill it removed from play: the root `SKILL.md`, a playbook, or another skill still links to `skills/<name>` or names it in a code span. A partial retirement keeps its routes, since the skill is still live. Upstream guides and the generated coverage index are exempt, because they record history rather than route work;
9. has no `retire(<skill>): <gate>` row in `decisions.tsv`, has one that does not end in `PASS`, or one whose evidence does not name the register.

Adding a skill works the other way round: a name that appears in `registry.json` but not in the manifest is treated as a silent change, so the manifest edit rides in the same commit as the skill.

**What this cannot do.** The checker proves an entry is complete, that nothing vanished silently, and that no route survived. It cannot prove an ablation was honest or that a moved obligation actually moved. That is the reviewer's job, and a green check is not a substitute for reading the artifact.

Two structural guards sit outside the entry. `assets/skills.manifest.json` is the frozen inventory: a name that leaves the tree or the registry without an entry is a silent deletion and fails. `scripts/build-registry.mjs` refuses to build a retired name, so a later build cannot resurrect it.

## What never qualifies

- Unused this month. That is an `UNKNOWN`, not evidence.
- Feeling long. That is a reason to shorten, which `no-prose` owns.
- A model release, without the R2 run.
- One replaced obligation out of four.
- A weak gate chosen because a strong one is inconvenient. The gates are alternatives only when each one individually fits the obligation being removed.
