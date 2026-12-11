function sessionKey(id) {
  return typeof id === 'string' && id.trim() !== ''
    ? `session-${id.trim().replace(/^session-/, '')}` : undefined
}

/** Process-local mode records; keep the existing session-id compatibility rules. */
export function createModeState() {
  const entries = new Map()
  return {
    record(invocation, mode) {
      const candidates = [
        invocation?.agent?.session?.id,
        invocation?.agent?.sessionId,
        invocation?.agent?.id,
        invocation?.sessionId,
        invocation?.session?.id,
      ]
      const id = candidates.find(value => sessionKey(value) !== undefined) ?? 'latest'
      entries.set(sessionKey(id), { mode, at: Date.now() })
      if (entries.size > 64) {
        for (const [key, value] of entries) {
          if (Date.now() - value.at > 12 * 60 * 60 * 1000) entries.delete(key)
        }
      }
    },
    query(id) {
      let entry = entries.get(sessionKey(id))
      let fallback = false
      // Preserve the installed shell's fallback when its id differs from the
      // only recorded agent. Multiple records always require an exact match.
      if (entry === undefined && entries.size === 1) {
        entry = entries.values().next().value
        fallback = entry !== undefined
      }
      return {
        ok: true,
        mode: entry?.mode ?? '',
        at: entry?.at ?? 0,
        known: entry !== undefined,
        fallback,
        asked: id,
        onRecord: [...entries.keys()].slice(-3),
      }
    },
  }
}

export const modeState = createModeState()
