# Autonomous run

**You own the exit condition.** Define done, then drive to it without stopping.

1. **State the exit condition as a checkable predicate** before the first iteration: tests green, repro fixed, zero old callers, pixel diff zero. If it cannot pass or fail, it is not an exit condition.
2. **Choose the wake mechanism.** An event worth watching (CI, a merge, a file appearing) gets a watcher, with a long heartbeat as fallback. No event gets a fixed interval sized to when the result is worth re-checking. `schedule_create` with `this_session` carries the heartbeat.
3. **Each iteration makes the smallest change the evidence justifies.** Verify it against the predicate, commit if it advanced, discard it if it did not. Belt-and-suspenders that "might help" gets reverted, not left to ride.
4. **Mid-run discoveries that support the goal are yours.** Broken tooling, flaky verifiers, missing checks, and fixable drift get fixed, in their own commit. Do not park reversible work for the human. Surface only irreversible actions, genuine product or preference calls, or a real dead end.
5. **Log every iteration** per `references/decision-log.md`: what changed and whether the predicate moved.
6. **Stop when the predicate is met.** A plateau is not a stop: pivot the approach. Never relax the predicate to declare victory. A genuine dead end is reported, not padded.

The trust this requires is earned before the run, not during it: the harness exists, the predicate is real, and the work has been done once by hand or watched once end to end.

**Reply:** the exit condition, iterations run, what landed, what was discarded, the final predicate state, and an `Attention` section listing what a reviewer should check first.
