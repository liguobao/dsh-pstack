---
name: pstack-off
description: Leave pstack mode. The discipline, gates and delegation habits stop applying from the next request on. Use when the work no longer needs reproduction, verification evidence or a decision trail.
disable-model-invocation: true
---

# Leaving pstack mode

This command exists so the mode can end inside the conversation that started it.
A skill cannot be unloaded once read, so leaving is a decision the conversation
makes, not a state the host clears.

From this request on:

- **Drop the discipline.** No mandatory reproduction step, no verification bar, no
  decision-log row, no todo list unless the work itself needs one, no role or pool
  routing, no "who said what" summary.
- **Answer like a plain model.** Same care, none of the ceremony. Short questions
  get short answers.
- **Keep what is already true.** Anything you already proved stays proved; the
  decision log already written stays written. Leaving the mode does not retract
  evidence, it stops generating more.
- **Say it once.** One line - that the mode is off - and then get on with the
  request. Do not enumerate what you are dropping.

Coming back is the same door: `/pstack` re-enters for the request that declares it.
