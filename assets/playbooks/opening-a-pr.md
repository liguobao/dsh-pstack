# Opening a pull request

Runs at the end of every code change.

Work from a branch or worktree off the base branch, keeping unrelated work out of it. Rebase into small, landable commits.

Title: `type(scope): subject`, naming a real symbol when one carries the change. Body: at most 40 lines with these `##` headings in order, dropping the empty ones: `## Why`, `## What changed`, `## Scope`, `## Tradeoffs` (only rejected alternatives a reviewer would otherwise ask about), `## Blast Radius`, `## Verification`. Evidence logs and long tables go in a file or a pull request comment, linked from the body.

Stack follow-ups by base branch rather than opening one large pull request. Open it ready for review, not as a draft. Use `gh pr create` after confirming which forge resolves. Opening a pull request does not start a watch.
