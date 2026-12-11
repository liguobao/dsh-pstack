import { appendModeInstruction, latestMode, registerModeCommand, waitForIdle } from './mode-command.mjs'

export const EXIT_INSTRUCTION = 'pstack mode is off. Handle subsequent requests normally in this same agent. Do not apply pstack playbooks, gates, model pools or routine delegation. Preserve user constraints, verified facts and pending work. Resume the mode only when the user explicitly enters it again. For each request, read what it needs: a request that names what it wants is answered from itself, without walking back through the earlier task; a request that points at earlier work is answered from the compacted summary, not from the full transcript. Say which one you did in a clause.'

function historyTokens(meter, session) {
  const systemTokens = session.deriveMessages().filter(message => message.role === 'system')
    .reduce((total, message) => total + meter.estimateMessage(message), 0)
  return Math.max(0, meter.measure(session).surfaceTokens - systemTokens)
}

/** Register a human command; no model turn is needed to leave the mode. */
export function registerExitCommand(ctx, { exitCompactMinTokens = 8000, onMode } = {}) {
  async function exit(invocation, signal) {
    const { agent, commandId } = invocation
    try {
      await waitForIdle(agent, signal)
      signal.throwIfAborted()
      const meter = ctx.get('tokenMeter')
      const compaction = ctx.get('compaction')
      const sessions = ctx.get('sessions')
      if (latestMode(agent.session) === 'pstack-off') {
        if (typeof sessions?.flush !== 'function') throw new Error('宿主未提供会话保存服务')
        await sessions.flush(agent.session)
        if (typeof onMode === 'function') onMode(invocation)
        return { kind: 'success', text: 'pstack 已关闭；未重复生成摘要。' }
      }
      appendModeInstruction(agent.session, 'pstack-off', EXIT_INSTRUCTION)
      let result
      let text = '已退出 pstack，后续由当前 Agent 正常处理。'
      try {
        const before = meter === undefined ? null : historyTokens(meter, agent.session)
        if (before === null || typeof compaction?.compactNow !== 'function') {
          text += ' 当前宿主未提供压缩或 Token 计量服务，未压缩历史。'
        } else if (before < exitCompactMinTokens) {
          text += ` 历史约 ${Math.round(before)} Token，低于 ${exitCompactMinTokens}，跳过压缩。`
        } else {
          result = await compaction.compactNow(agent, signal, commandId)
          text += result === null
            ? ' 没有可安全压缩的历史。'
            : ` 历史已压缩：约 ${Math.round(before)} → ${Math.round(historyTokens(meter, agent.session))} Token。`
        }
      } catch (error) {
        text += ` 压缩未完成：${signal.aborted ? '操作已取消' : error.message}。退出指令已保留。`
      }
      if (typeof sessions?.flush !== 'function') {
        return { kind: 'error', text: `${text} 宿主未提供会话保存服务，无法确认退出指令已保存。` }
      }
      await sessions.flush(agent.session)
      if (typeof onMode === 'function') onMode(invocation)
      return { kind: 'success', text, ...(result === null || result === undefined ? {} : { sourceEventSeq: result.summarySeq }) }
    } catch (error) {
      return { kind: 'error', text: signal.aborted ? '退出操作已取消。' : `退出未完成：${error.message}` }
    }
  }

  return registerModeCommand(ctx, {
    definitionId: 'dsh-pstack/exit',
    name: 'pstack-off',
    description: '退出 pstack；长对话在空闲后压缩一次，继续使用当前 Agent',
    usage: '用法：/pstack-off（不带参数），完成后再发送新请求。',
    execute: exit,
  })
}
