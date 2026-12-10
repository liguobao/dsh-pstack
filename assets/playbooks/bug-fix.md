# Bug fix

**You own this task. Plan, review, verify.** Delegate the investigation and the fix, stay in the lead.

Be scientific. Every shipped line traces to runtime evidence. Belt-and-suspenders that "might help" is a hypothesis, not a fix, and it does not ship. When evidence refutes a hypothesis, revert whatever it motivated.

1. **Reproduce it yourself.** Drive the matching surface until the defect fires. Ask the user only with a specific reason the surface cannot reach it, and only after driving it as far as it goes. If it will not reproduce, tighten the conditions, synthesize the trigger, or instrument until it does.
2. **Binary-search the cause.** Write the candidate hypotheses down, then eliminate them until one survives. Each pass takes the split that cuts the most remaining space. Seed the list with a trace of the affected subsystem and the history of the change that introduced it. When program state is unclear, add instrumentation and read it while the code runs. Do not guess.
3. **Confirm the mechanism**, not just the correlation. Name the exact line where behavior diverges and the input that makes it diverge. Only then plan the fix.
4. **Plan the fix.** If it crosses a function boundary, settle the shape first, per the `architect` rules in `feature.md` step 2. Delegate the implementation with a specific scope: files, the failing input, the intended behavior.
5. **Verify on the same surface.** The original repro now passes. Inconclusive or a different surface is not a pass: flag it. Unit tests show branch behavior, not the absence of the bug.
6. **Stage the commits so the failing repro lands before the fix.** A regression test that fails at commit one and passes at commit two is the proof a reviewer needs. Skip that ordering only when the test would be expensive, integration-heavy, or unclear, and say why.
7. **Run `opening-a-pr.md`.**

**Reply:** what was broken, the root cause at the line level, the fix, how you verified it, and the failing-then-passing output pasted verbatim.
