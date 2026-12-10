# Investigation

**You own the answer. Plan, route, write.** Read-only: it produces a cited explanation or a recommendation, not a code change.

1. **Trace the code the question is about.** Read the actual implementations, not just the names. For a motivation question ("why is it built this way"), route through the `why` skill: it answers from the commits, pull request discussion, and docs that introduced the change, and marks its own inferences as inferences.
2. **Check the premise.** If the question assumes something the code contradicts, say so before answering it. A wrong premise answered politely is worse than a correction.
3. **Keep the throughput checkpoint to one line**: `throughput checkpoint: n/a, read-only investigation`.
4. **Produce the answer** as Overview, Key Concepts, How It Works, Where Things Live, and Gotchas. For a decision between alternatives, produce the options with a tradeoffs table and a recommendation with reasons.
5. **Cite** file paths with line numbers for every claim about behavior. A claim without a citation is a guess and gets labeled as one.
6. **Apply the `unslop` skill** to the reply.

No pull request, no commit, no refactor. If the investigation reveals that code should change, hand the finding back and let the user route it to `bug-fix.md`, `refactoring.md`, or `feature.md`.

**Reply:** the answer itself, the citations, what you could not verify, and, for "are we sure?" questions, your real judgment including a recommendation to stop.
