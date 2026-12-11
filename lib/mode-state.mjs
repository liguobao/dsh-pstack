import { createEntryAuthorization } from './entry-authorization.mjs'

function sessionKey(id) {
  return typeof id === 'string' && id.trim() !== ''
    ? `session-${id.trim().replace(/^session-/, '')}` : undefined
}

/** Only an exact session identity can answer which mode that conversation used. */
export function createModeState() {
  const entries = new Map()
  return {
    record(id, mode) {
      const key = sessionKey(id)
      if (key === undefined) return
      entries.set(key, { mode, at: Date.now() })
      if (entries.size > 64) {
        for (const [entryKey, value] of entries) {
          if (Date.now() - value.at > 12 * 60 * 60 * 1000) entries.delete(entryKey)
        }
      }
    },
    query(id) {
      const entry = entries.get(sessionKey(id))
      return {
        ok: true,
        mode: entry?.mode ?? '',
        at: entry?.at ?? 0,
        known: entry !== undefined,
        fallback: false,
        asked: id,
        onRecord: [...entries.keys()].slice(-3),
      }
    },
  }
}

export const modeState = createModeState()

/** Observe committed skill instructions, never skill discovery or body previews. */
export function registerModeTracking(ctx, settings = {}, state = modeState) {
  const authorization = createEntryAuthorization(ctx, settings)
  if (typeof ctx.on !== 'function') return authorization
  const names = new Set(['pstack', ...(settings.aliases ?? [])])
  const observe = (session, message, live = false) => {
    const source = message?.source
    if (source?.kind !== 'skill-invocation' || source.form !== 'instructions') return
    if (source.name === 'pstack-off') state.record(session.id, 'off')
    else if (names.has(source.name)) {
      state.record(session.id, 'on')
      if (live) return authorization.enter(session)
    }
  }
  const restore = session => {
    for (const message of session.deriveMessages()) observe(session, message)
  }
  ctx.on('session/event', (session, event) => {
    if (event.type === 'user/message') return observe(session, event.data, true)
  })
  ctx.on('session/created', restore)
  // Linked-plugin reloads can occur after sessions have already been announced.
  for (const session of ctx.get('sessions')?.list?.() ?? []) restore(session)
  return authorization
}
