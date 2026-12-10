---
name: principle-guard-the-context-window
description: "Apply when context is filling up: large outputs, long files, repeated reads, fan-out planning. Route bulk to subagents; keep summaries in the main thread, not raw payloads."
disable-model-invocation: true
---

# Guard the Context Window

**Why:** context overflow degrades reasoning quality, produces compaction artifacts, and halts progress mid-task.

**Pattern:**

- **Route bulk out.** A large file, a long log, or a wide sweep goes to a subagent that returns a summary plus pointers. The main thread keeps the conclusion, not the payload.
- **Size the phases.** Cap files per phase and set a budget per turn. Work that needs the whole tree gets a script, not a reading session.
- **Summarize at the boundary.** When a phase ends, write the current state down before starting the next one, so compaction cannot lose it.
- **Read once, cite paths.** Prefer `read` with an offset over repeated full reads, and refer to paths in later steps instead of re-pasting content.
- **Keep the catalog small.** Every skill description is spent on every turn of every session. Register what is used, and leave the rest as resources.

*This leaf was rewritten for DeepSeek Harness; the upstream pstack file is truncated mid-list.*
