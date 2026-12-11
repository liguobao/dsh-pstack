---
name: arena
description: "Spawn N parallel candidates at the same task, pick a base, graft the strongest parts of the losers into it. Use for /arena, 'arena this', 'throw it in the arena', or when one attempt at a non-trivial artifact would lock in the wrong shape."
disable-model-invocation: true
---

# Arena

Open a todolist with `todo_write` with one entry per phase (Frame, Fan out, Cross-judge, Pick, Graft, Verify) before launching anything.

## Phase A: Frame

Every candidate gets the same prompt, so the prompt is the contract.

1. State the artifact each candidate is producing.
2. Derive the rubric, 3-6 concrete gradeable criteria for what success looks like on *this* task. It is the picker's tool in Phase D. Candidates only see the task.
3. Pick the runners from the strong and medium pools (`[strong]` and `[medium]`) in this skill's Active settings, preferring different vendors after confirming routes with `list_subagent_models`. Use `pstack_preflight` for the pool and pass its complete `invocation` to `subagent`: `provider` and `model` together, plus `reasoning_effort` when specified. For an intentional inherited route, omit all three fields. Launch the configured discussion participant count, using separate briefs when a model repeats. A rejected route is not permission to choose another model silently: report the failure, resolve an authorized alternative, and record `fallbackReason` before substitution. Pick each subagent's reasoning level per the Subagents section of the **pstack** skill.
4. Give each candidate its own output location (a git worktree where possible, otherwise `/tmp/arena-<slug>/candidate-<n>/`), per the **separate-before-serializing-shared-state** principle skill.

## Phase B: Fan out

Spawn all N subagents in one turn via `subagent` (or `workflow` past about three), each with the task, the path to the shared grounding, its own output path, and instructions to produce the artifact and a short rationale naming the alternatives it considered and what it rejected. Prefer background / non-blocking spawn so they run in parallel.

If a candidate produces no output, report the dropout and resolve it explicitly. Do not claim the configured participant count or a completed review was satisfied by a missing candidate.

## Phase C: Cross-judge

After all Phase B candidates complete, spawn one readonly judge from the strong pool (`[strong]`) in this skill's Active settings. Resolve its route with `pstack_preflight` and use the complete invocation as in Phase A. Prefer a different vendor from the parent; if unavailable, explain the limitation. Route failures require an explicit authorized alternative or a reported skipped judge. While you read in Phase D, the judge scores each candidate, by path label, on each rubric criterion and recommends a base.

## Phase D: Pick a base

Read every candidate end to end before picking. Score each against the rubric criterion by criterion, not on holistic feel, and compare with the cross-judge when Phase C ran one. Agreement on the base confirms the pick. Disagreement means one of you is biased or the rubric was ambiguous. Read both rationales before deciding.

Pick the base a future maintainer can extend most easily without breaking invariants. When two feel tied, prefer the cleaner boundary or smaller API, per the Laziness Protocol.

## Phase E: Graft

Walk each losing candidate once more for what is worth porting into the base, usually one or two things per candidate, not most of it. Fold each graft in by hand, per the **redesign-from-first-principles** principle skill, so the result stays coherent under one mental model. Don't paste mechanically.

If the candidates converge on one shape, that is strong agreement. Note it and ship the consensus shape. No graft is needed. If they wildly diverge, Phase A was under-specified. Reframe and re-run rather than averaging the divergence.

## Phase F: Verify

Verify the synthesized artifact like any other output, per the **prove-it-works** principle skill. If verification finds a problem the arena missed, either Phase A was wrong (re-frame and re-run) or a candidate caught it and you missed the graft (go back to Phase E). Don't paper over it.

## Outputs

One synthesized artifact, with a short synthesis note alongside naming the base and why, the cross-judge's verdict or that Phase C skipped the judge, each graft with its source candidate, what was rejected and why, any convergence or dropouts, and the verification result.
