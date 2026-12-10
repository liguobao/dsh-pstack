---
name: deslop
description: Remove AI-generated slop from a diff, in code rather than in prose.
disable-model-invocation: true
---

# Remove AI code slop

`unslop` fixes writing. This fixes code. The two are not the same edit and are not
interchangeable: a comment can be perfectly readable prose and still be slop in the
file it sits in.

Read the branch diff against its base before touching anything. Only the lines this
branch introduced are candidates; slop that predates the branch is not this skill's
work.

## What counts as slop

- **Comments that restate the line below them.** A comment earns its place by
  recording a constraint the code cannot express, not by narrating it.
- **Defensive checks on paths that cannot fail.** A try/catch around a trusted
  in-process call hides the failure instead of handling it.
- **`any` and casts used only to silence a type error.** Fix the type or state the
  invariant; a cast is a claim with no evidence.
- **Nesting that an early return would flatten.** Deep bodies hide the exit
  conditions, and the reader pays for it on every visit.
- **Patterns the surrounding file does not use.** The local style is the standard,
  not the style of the model that wrote the diff.

## Guardrails

- **Behavior stays put.** Unless the diff contains a proven defect, the refactor
  changes shape only. Run the tests that cover the touched code before and after.
- **Small focused edits.** No broad rewrites, no renaming sprees, no reformatting
  a file to match your preferences.
- **Say what you removed and why,** one to three sentences. A removal nobody can
  check is a removal nobody asked for.
- **Report the diff, not the intent.** If a change cannot be shown, it did not
  happen.
