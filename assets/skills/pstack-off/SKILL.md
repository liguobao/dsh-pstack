---
name: pstack-off
description: Leave pstack mode and continue with the current agent. The native host command waits for idle and compacts long history once; short conversations skip summarization.
disable-model-invocation: true
---

# Leaving pstack mode

The native `/pstack-off` command closes the mode without a model turn. It waits
for the current agent to become idle, records a short exit instruction, and uses
DSH's native compaction service once when history reaches the configured
`exitCompactMinTokens` threshold (default 8000, excluding system messages).
Short conversations skip summarization. Successful compaction replaces older
model-facing history with a checkpoint; the original session log remains intact.
The host's summarizer preserves user constraints, files, verified state, pending
work and corrections. Its own shrink and tool-pairing checks decide what can be
safely replaced.

After exiting, handle requests normally in this same agent. Do not apply pstack
playbooks, verification gates, decision logging, model-pool routing or routine
subagent delegation. Keep user instructions, permissions, verified facts and
pending work. `/pstack` re-enters the mode.

This command takes no arguments. Send the next request after it finishes. A busy
agent is allowed to finish its current work; exiting does not cancel that work.
Compaction errors are reported separately from exiting: a failed summary never
means history was compressed, and the exit instruction is still saved when the
host's session storage is available.

If this body arrives through a skill-only host without native command support,
acknowledge the exit once and continue normally. Explain that automatic history
compaction is unavailable there; do not claim a written summary cleared the
context. Do not spawn a classifier or an execution child to simulate compaction.
