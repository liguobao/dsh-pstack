# Perf issue

**You own the measurement story.** Every fix ties to a measurement. Do not read source instead of measuring, and do not claim a ceiling without running the workload.

1. **Capture a baseline** on a workload that reproduces the user's complaint. If no case reproduces it, fix the repro before optimizing anything.
2. **Vet the number before trusting it.** Find what limits it, confirm the work actually happened, rule out that you measured a cache hit, a warm-up artifact, or a different code path, and repeat enough runs to see the noise. A single run is a rumor.
3. **Trace to ground hypotheses.** Take a profile, not a guess. Try these in order, cheapest first, and stop when one meets the target:
   1. Don't do it. Stop work whose result nothing uses.
   2. Do it, but don't do it again.
   3. Do it less.
   4. Do it later.
   5. Do it when nobody is looking.
   6. Do it concurrently.
   7. Do it cheaper.
4. **Plan the fix from the trace.** If it crosses a function boundary, settle the shape first. Delegate implementation with the measurement attached.
5. **Re-measure with the same harness and workload**, then compare artifacts. Inconclusive or a wrong surface is not a pass: flag it.
6. **Cite the measurement in the pull request**, including the command that produced it.
7. **Run `opening-a-pr.md`.**

For sustained improvement against a target rather than a one-off fix, use `hillclimb.md` instead.

**Reply:** baseline number, post-fix number, delta, the artifact path, and the one sentence that explains what limits the number now.
