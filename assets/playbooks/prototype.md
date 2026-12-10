# Prototype

**You own the decision, not the code.** The prototype is a throwaway instrument; the real build goes through `feature.md`.

This is the one place where "smallest change" and "verified on the real artifact" invert. Speed over polish, code quality does not matter, no planning. The rigor is in settling the decision cheaply.

1. **Scope the decision the prototype exists to make**: which layout, which interaction, which density, or which behavior and timing. No decision means no prototype, so route to `feature.md`.
2. **Gather references** when the design space is open: prior art, themes, palettes, layouts. Let the user pick a direction before building. Skip when the direction is already set.
3. **Build throwaway in an isolated scratch directory**, separate from production source. For a visual decision, the lightest thing that renders the idea. For a behavioral or timing decision, the smallest script that exercises the question. No production framework, no tests, no abstractions.
4. **Compare alternatives behind one switcher**, each variant labeled, so the differences are visible side by side.
5. **Observe the thing you are deciding.** A visual decision gets a screenshot per variant and the interaction driven once. A behavioral decision gets its timing logged or its output printed. The observation is the test here, not an assertion.
6. **Report the decision**, not the code: variants, tradeoffs, recommendation, and the scratch path. State plainly that the prototype is throwaway and hand the chosen direction to `feature.md`.

**Reply:** the variants, the evidence, the tradeoffs, your recommendation, and the scratch path.
