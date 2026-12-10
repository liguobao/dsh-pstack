# Hillclimb

**You own the metric and the integrity of the experiment.** For sustained improvement of one measurable thing against a target. A one-off fix is `bug-fix.md` or `perf-issue.md`.

Core discipline: one change, one measurement, keep or revert. Never stack untested changes. Never claim a win from reading code.

1. **Fix one metric, one direction, and a stop predicate.** The predicate pairs a target with a floor on attempts, so an early lucky win cannot end the run ("at least 40% better and at least 10 iterations"). Use the user's numbers when given. Never relax the predicate to declare victory.
2. **Build the measurement harness, prove it is sensitive, then freeze it.** Run contrasting realistic workloads and confirm the target case reproduces the symptom while easier cases separate as expected. If the harness cannot tell them apart, fix the harness. Once frozen, one repeatable command emits the metric, sampled enough to clear noise, and prints its error count and a count of the work done.
3. **Open a decision log** per `references/decision-log.md`. One row per attempt: hypothesis, change, before, after, delta, gate, verdict, note. Read it before each attempt.
4. **Ground each hypothesis in the architecture**, naming a mechanism ("defer the index build because it blocks first paint"), not a vague intention ("try memoizing").
5. **Loop, one hypothesis per iteration.**
   - Hand the change to a subagent with a tight scope, or run several independent hypotheses as parallel subagents in separate worktrees.
   - Measure before and after with the frozen harness and run the regression gate.
   - Accept only when the metric moves past noise and the gate stays green. Otherwise revert the whole change.
   - One commit per accepted fix, staging only the files you changed.
   - Log the row either way, kept or reverted.
6. **Push past the first plateau.** On several rejects in a row, change category, combine near misses, re-read the source, or try something more radical. Correctness and simplicity outrank the number.
7. **Stop when the predicate is met**, or when the remaining ideas are marginal and not worth their cost. If you are stuck, surface it rather than spinning.

**Reply:** metric and target, baseline to final with percent delta, iterations kept versus reverted, each accepted fix on one line, the log path, and the best idea you would try next.
