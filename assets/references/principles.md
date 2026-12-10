# Principles

One rule each, named so a human can redirect you mid-task. Read a leaf only when its trigger fires: `<resourceBase>/references/principles/<name>.md`.

## Core

- **laziness-protocol** — Refactoring, sizing a diff, or tempted to add an abstraction or a layer. Bias to deletion and the smallest change that solves the problem.
- **foundational-thinking** — Before writing logic: core types and data structures, scaffold versus feature ordering, what concurrent actors share.
- **redesign-from-first-principles** — Integrating a new requirement into an existing design. Redesign as if it had been foundational from day one.
- **attack-the-premise** — Two or more fixes sharing one premise have failed the same gate. Write the premise down and test it directly before another fix that assumes it.
- **subtract-before-you-add** — Sequencing an addition, refactor, or rewrite. Remove dead weight, redundant validators, and stub references first.
- **minimize-reader-load** — Code that is hard to trace. Count layers between question and answer, collapse one-caller wrappers, shrink mutable scope.
- **outcome-oriented-execution** — Planned rewrites and migrations with phase boundaries. Converge on the target architecture; do not preserve throwaway compatibility states.
- **experience-first** — Product, UX, or scope tradeoffs. User delight over implementation convenience.
- **exhaust-the-design-space** — A novel interaction or architectural decision with no precedent. Build two or three competing prototypes and compare before committing.
- **build-the-lever** — Any non-trivial work, not just bulk work. Build the tool that does it or proves it, so a reviewer can rerun the artifact.

## Architecture

- **model-the-domain** — Stateful logic, or code that branches a lot or repeats a shape assumption across files. Encode the domain in a structure, not scattered conditionals.
- **boundary-discipline** — Wiring validation, error handling, or framework adapters. Guards at system boundaries, trust internal types, keep business logic pure.
- **type-system-discipline** — Designing types or a signature in any typed language. Make illegal states unrepresentable, brand primitives, parse external data at boundaries.
- **make-operations-idempotent** — Commands, lifecycle steps, or loops that run amid crashes and retries. Converge to the same end state.
- **migrate-callers-then-delete-legacy-apis** — Introducing a new internal API while old callers exist. Migrate and delete in one wave.
- **separate-before-serializing-shared-state** — Concurrent actors might write the same file, branch, key, or object. Eliminate the sharing first.

## Verification

- **prove-it-works** — After a task, before declaring done. Verify against the real artifact, not a proxy or "it compiles".
- **fix-root-causes** — Debugging. Trace each symptom to the first place the system went wrong and fix it there.
- **sequence-verifiable-units** — Multi-step work, and how you stack commits and pull requests. Each unit ends in a check before the next.
- **test-behavior-not-implementation** — Writing, changing, or keeping a test. Assert what users observe.
- **explain-the-number** — Before you trust, report, or act on a measured number. Find what limits it and rule out that it measured something else.

## Delegation

- **guard-the-context-window** — Context filling with large outputs, long files, or repeated reads. Route bulk to subagents, keep summaries in the main thread.
- **never-block-on-the-human** — Tempted to ask "should I do X?" on reversible work. Proceed, present the result, let the human course-correct.

## Meta

- **encode-lessons-in-structure** — You are about to write the same instruction a second time. Encode it as a lint, metadata flag, runtime check, or script instead of more text.

## Related references

- `decision-log.md` — the trail a long or unattended run leaves for a reviewer.
- `dsh-mapping.md` — how pstack's original Cursor primitives map onto DSH tools.
