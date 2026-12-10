# Refactoring

**You own the contract. The structure changes. The behavior does not.** A missing feature or a real bug discovered along the way gets split out and shipped separately, after the structural change lands against the pinned contract.

1. **Pin the behavior contract first.** Trace the area, then write a characterization test, snapshot, or equivalence harness that captures current behavior before any structure moves. If the area has no coverage, write the pin before touching structure. A type check and a lint are not a pin.
2. **Name the structure the code is missing.** Boring code stays when the shape is already clear and local. The reshape must delete branches or invalid states, not add indirection.
3. **Name the target shape.** State what the module layout, types, and call graph would be if the code were built today. If the target crosses a function boundary, settle it as `feature.md` step 2 describes before the move.
4. **Subtract before you add.** Delete dead code, collapse one-caller wrappers, drop redundant validators, remove orphan references. Then build on the simpler base.
5. **Move in small behavior-preserving steps**, each keeping the pin green. For an API reshape, migrate every caller and delete the old API in the same wave. No compatibility shims, no parallel old-and-new paths.
6. **Spot-check every rename against the actual files.** Renames silently miss usages in strings, prose, config, and documentation.
7. **Prove behavior is unchanged on the real artifact**, not "it compiles". For a larger reshape run an equivalence check: a script that diffs old against new output, a recorded baseline replayed against the new code, or a smoke run on the matching surface.
8. **Confirm the change earns its place.** The measure is reduced reader load. If the diff does not lower reader load somewhere, revert it.
9. **Run `opening-a-pr.md`.**

**Reply:** the structure that changed, the pin you held it against, the equivalence proof, the reader-load delta, and what shipped versus what got reverted. No new behavior.
