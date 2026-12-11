import { randomUUID } from 'node:crypto'

/**
 * Enter the mode as a host command, without giving up the skill.
 *
 * The command owns the *timing*: it waits for the agent to be idle, refuses to
 * duplicate an entry, and writes the body as one message. The message keeps
 * `source.kind = 'skill-invocation'`, so the model still sees a skill and not a
 * user request - that is the difference between this and typing the text by hand.
 *
 * Returns false when the host has no command service; the caller then leaves the
 * skill user-invocable, exactly as `/pstack-off` does.
 */
export function registerEnterCommand(ctx, { modeName = 'pstack', onMode } = {}) {
  const commands = ctx.get('commands')
  if (typeof commands?.register !== 'function') return false
  const active = new Map()
  const shutdown = new AbortController()

  function waitForIdle(agent, signal) {
    signal.throwIfAborted()
    return new Promise((resolve, reject) => {
      const abort = () => {
        signal.removeEventListener('abort', abort)
        reject(signal.reason)
      }
      signal.addEventListener('abort', abort, { once: true })
      Promise.resolve().then(() => agent.whenIdle()).then(resolve, reject)
        .finally(() => signal.removeEventListener('abort', abort))
    })
  }

  /** The newest mode record in this conversation, by name. */
  function latestMode(agent) {
    const messages = agent.session.deriveMessages()
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const source = messages[index]?.source
      if (source?.kind !== 'skill-invocation') continue
      if (source.name === modeName || source.name === `${modeName}-off`) return source.name
    }
    return undefined
  }

  async function enter(invocation) {
    const { agent } = invocation
    const signal = AbortSignal.any([invocation.signal, shutdown.signal])
    try {
      await waitForIdle(agent, signal)
      signal.throwIfAborted()

      if (latestMode(agent) === modeName) {
        if (typeof onMode === 'function') onMode(invocation)
        return { kind: 'success', text: `${modeName} 已在模式中；没有重复写入。` }
      }

      const skills = ctx.get('skills')
      if (typeof skills?.get !== 'function') throw new Error('宿主未提供技能服务，无法取到模式正文')
      const definition = await skills.get(modeName)
      const text = definition?.content ?? definition?.body
      if (typeof text !== 'string' || text === '') throw new Error('模式正文为空，未进入')

      agent.session.append('user/message', {
        id: randomUUID(),
        role: 'user',
        source: { kind: 'skill-invocation', name: modeName, form: 'instructions' },
        content: [{ type: 'text', text }],
      }, { surfaceOp: 'append' })

      const sessions = ctx.get('sessions')
      if (typeof sessions?.flush !== 'function') {
        return { kind: 'error', text: `已进入 ${modeName}，但宿主未提供会话保存服务，无法确认已保存。` }
      }
      await sessions.flush(agent.session)
      if (typeof onMode === 'function') onMode(invocation)
      return { kind: 'success', text: `已进入 ${modeName}。用 /${modeName}-off 退出。` }
    } catch (error) {
      return { kind: 'error', text: signal.aborted ? '进入操作已取消。' : `进入未完成：${error.message}` }
    }
  }

  const dispose = commands.register({
    definitionId: `${modeName}/enter`,
    name: modeName,
    description: '进入 pstack；等待空闲后写入模式正文，继续使用当前 Agent',
    handler(invocation) {
      if (invocation.rawInput.trim() !== '') {
        return Promise.resolve({ kind: 'error', text: `用法：/${modeName}（不带参数）` })
      }
      const pending = active.get(invocation.agent)
      if (pending !== undefined) return pending
      const operation = enter(invocation)
      active.set(invocation.agent, operation)
      void operation.finally(() => active.delete(invocation.agent))
      return operation
    },
  })

  ctx.effect(() => async () => {
    dispose()
    shutdown.abort(new Error('pstack plugin unloaded'))
    await Promise.allSettled(active.values())
  })
  return true
}
