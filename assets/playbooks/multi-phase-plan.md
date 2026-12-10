# Multi-phase plan

**You own the sequence.** For work that spans phases, stacked pull requests, or several days, or that a human will review after you stop.

1. **Write the phase list before the first change.** Each phase names one outcome and the check that proves it. A phase without a check is a wish.
2. **Order riskiest-unknown first.** Anything that could invalidate the rest of the plan runs first, even when it is not the most valuable. Scaffold and verification come before features.
3. **Build the verification harness before the work**, with a baseline captured from the pre-change state, so each later check reads as old value versus new value.
4. **Present the plan and the tradeoffs before committing to a long run.** Reversible steps proceed without asking. A multi-hour run earns one checkpoint, and this is it.
5. **Execute a phase at a time.** Each phase ends with its check, a commit, and a row in the decision log (`references/decision-log.md`). Move on only when the check passes.
6. **Re-plan at each boundary.** A phase's result can invalidate the next one. Rewrite the remaining list rather than pushing through a stale plan.
7. **Hand back the plan, the phase results, and the remaining work.** If everything landed, `opening-a-pr.md` closes it out.

**Reply:** the plan as written, which phases landed with their checks, what changed in the plan and why, and what remains.
