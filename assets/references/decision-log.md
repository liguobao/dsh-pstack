# Decision log

A trail for work a human will review after stepping away, and for any run long enough that you will not remember why you turned.

## Format

One TSV file, one row per decision. Cells stay single line. Evidence is a pointer, never prose.

```
ts	phase	decision	why	evidence	result
```

- **ts** — ISO8601 timestamp.
- **phase** — the phase or workstream.
- **decision** — what was chosen or done, one line.
- **why** — the reason in plain words. If a principle drove it, say it plainly, not as a tag.
- **evidence** — commit SHA, `file:line`, pull request number, or artifact path.
- **result** — the predicate state: `tests green`, `reverted`, `INCONCLUSIVE`, `open`.

Write a row at decision points only: a fork chosen, a unit completed with its verification result, a pivot or revert with its trigger, a blocker surfaced, a gate fixed. For a loop, one row per iteration.

## Rules

- Append only. A wrong call gets a new row that supersedes it. Never edit or delete history.
- A row that claims a check must name where the output lives.
- Prefer evidence produced by a committed script over a hand-made one-off.
- Keep it at `decisions.tsv` in the work directory, or `.audit/<task-slug>.tsv` when several efforts share a directory. Leave it out of git unless a reviewer needs the trail to trust the result.

## Close out honestly

Before handing back, walk your own rows against what actually happened. Every row must map to a real decision, and every evidence pointer must resolve and show what the row claims. A fork or pivot that shaped the work but is missing is a gap: add it. Correct the log, never the story.

Then state the risks plainly in the reply, in a short `Attention` section: decisions logged with weak evidence, verifications claimed without output, and choices that look risky in hindsight. "No flags" is a valid value.
