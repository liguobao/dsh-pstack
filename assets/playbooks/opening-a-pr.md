# Opening a pull request

Runs at the end of every code change.

Work from a branch or worktree off the base branch, with unrelated work left out. Rebase into small, landable commits that each pass on their own.

**Title.** `type(scope): subject`, naming a real symbol when one carries the change.

**Body.** A one-minute briefing under 40 lines, with these headings in order, dropping the empty ones:

```
## Why
## What changed
## Scope
## Tradeoffs
## Blast Radius
## Verification
```

- **Why** — the problem in the user's terms, not the solution in yours.
- **What changed** — the behavior difference, not a file list.
- **Scope** — what this deliberately leaves out.
- **Tradeoffs** — only rejected alternatives a reviewer would otherwise ask about.
- **Blast Radius** — what else this can affect, and the one fact that proves it is safe, established by running something.
- **Verification** — the commands, the before and after, and the artifact paths.

Open it ready for review, not as a draft, unless the user asked for a draft. Stack follow-ups by base branch rather than opening one large pull request.

Opening a pull request does not start a watch. Reports about its status are a separate request.
