import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { latestMode } from './mode-command.mjs'
import { routeHealth, sessionAuthorization } from './model-catalog.mjs'
import { resolveCli } from './detect-models.mjs'
import { projectChecks, projectFingerprint, checkDecisionLog } from './project-checks.mjs'
import { verifyProject } from './verification.mjs'

const EVENT = 'pstack/audit'
const notice = text => ({ id: randomUUID(), role: 'user', source: { kind: 'pstack-audit', form: 'notice', summary: 'pstack 会话编排与验证检查' }, content: [{ type: 'text', text }] })
const plain = value => JSON.parse(JSON.stringify(value))
const cwdOf = agent => agent.session.header?.cwd ?? process.cwd()

export async function preflightSession(ctx, settings, agent, selection, signal = new AbortController().signal) {
  const health = await routeHealth(ctx, settings, agent, selection)
  const authorization = sessionAuthorization(agent, selection)
  const tools = ctx.get('tools'), llm = ctx.get('llm')
  const native = tools?.get?.('subagent', agent)
  const parent = selection ?? agent.session.requestHeader?.()?.config ?? agent.options
  const parentRoute = `${parent?.provider}/${parent?.model}`
  const resolveRoute = async (value, effort = '') => {
    if (value === '' || value === 'inherit') return { route: 'inherit', status: 'inherit', reason: 'deliberately follows the parent model' }
    if (value.startsWith('cli:')) {
      const cli = resolveCli(settings, value.slice(4))
      return { route: value, status: cli.available ? 'available' : 'blocked', mechanism: 'cli', path: cli.path,
        reason: cli.available ? 'executable CLI, not a native subagent LLM route' : 'CLI is not executable' }
    }
    const [route, inlineEffort] = value.split('@')
    const row = health.find(item => item.route === route)
    const selectedEffort = inlineEffort || effort
    const status = row?.status ?? 'unknown'
    const result = { route, effort: selectedEffort, status: status === 'available' && selectedEffort && !row.efforts.includes(selectedEffort) ? 'blocked' : status,
      reason: status === 'available' && selectedEffort && !row.efforts.includes(selectedEffort) ? 'reasoning effort is not advertised by this route' : row?.reason ?? 'route is not in the current catalogue', spawnVerified: false }
    if (result.status !== 'available') return result
    if (typeof tools?.get !== 'function' || typeof llm?.resolveCallConfig !== 'function') return { ...result, status: 'unknown', reason: 'native tool or call-configuration preflight unavailable' }
    if (!native) return { ...result, status: 'blocked', reason: 'subagent tool is not available in this agent scope' }
    const explicit = !!native.parameters?.properties?.provider && !!native.parameters?.properties?.model
    if ((!explicit && route !== parentRoute) || (selectedEffort && !native.parameters?.properties?.reasoning_effort)) {
      return { ...result, status: 'blocked', reason: 'subagent backend does not expose the requested model/effort selection' }
    }
    const [provider, model] = route.split('/')
    try {
      await llm.resolveCallConfig({ provider, model, ...(selectedEffort ? { reasoningEffort: selectedEffort } : {}) }, signal)
      return { ...result, mechanism: explicit ? 'native-explicit' : 'native-inherit-only', invocation: explicit
        ? { provider, model, ...(selectedEffort ? { reasoning_effort: selectedEffort } : {}) } : {} }
    } catch (error) { return { ...result, status: 'blocked', reason: `native route preflight rejected: ${error.message}` } }
  }
  const roles = Object.fromEntries(await Promise.all(Object.entries(settings.models).map(async ([key, route]) => [key, await resolveRoute(route, settings.efforts[key])])))
  const extraBindings = Object.fromEntries(await Promise.all(Object.entries(settings.additionalModels ?? {}).map(async ([key, route]) => [key, await resolveRoute(route)])))
  const pools = Object.fromEntries(await Promise.all(Object.entries(settings.pools).map(async ([key, value]) => {
    const candidates = await Promise.all(value.split(',').map(part => part.trim()).filter(Boolean).map(part => resolveRoute(part)))
    const selected = candidates.find(row => row.status === 'available' || row.status === 'inherit')
    return [key, { status: candidates.length === 0 ? 'empty' : selected ? 'available' : 'blocked', candidates,
      eligible: candidates.filter(row => row.status === 'available' || row.status === 'inherit'), selected: selected ?? null }]
  })))
  const blocked = Object.entries(roles).filter(([, row]) => !['available', 'inherit'].includes(row.status)).map(([key, row]) => `${key} → ${row.route}: ${row.status}`)
  const project = await projectChecks(cwdOf(agent), settings.decisionLog)
  return { status: blocked.length ? 'degraded' : 'ready', authorization, roles, extraBindings, pools, health, project,
    message: blocked.length ? `本会话模型编排受限：${blocked.join('；')}。这些配置模型尚未参与，不能静默改由父模型冒充。请检查授权、模型目录与原生工具支持，或明确记录替代方案；已有授权列表不会被 pstack 扩大。` : '会话路由预检通过；实际参与模型仍以运行事件为准。' }
}

/** Preflight waits for entry consent, then reads the host's effective policy. */
export function registerSessionRuntime(ctx, settings, entryAuthorization) {
  const sessions = ctx.get('sessions'), tools = ctx.get('tools')
  const enabled = typeof ctx.on === 'function' && typeof tools?.register === 'function' && typeof sessions?.get === 'function'
  const states = new Map()
  const shutdown = new AbortController(), reviews = new Set()
  const active = agent => latestMode(agent.session, 'pstack', settings.aliases) === 'pstack'
  const stateOf = session => {
    if (!states.has(session.id)) states.set(session.id, { taskId: randomUUID(), issues: [], actualRoutes: {}, verification: null, preflight: null,
      prepared: null, fallbackReason: '', closeout: null, startFingerprint: null, codeChanged: false, childRuns: {} })
    return states.get(session.id)
  }
  const fold = (session, event) => {
    if (event.type !== EVENT) return
    if (event.data.kind === 'task') {
      states.delete(session.id)
      Object.assign(stateOf(session), { taskId: event.data.taskId, startFingerprint: event.data.fingerprint })
      return
    }
    const state = stateOf(session), data = event.data
    if (data.taskId !== state.taskId) return
    if (data.kind === 'preflight') state.preflight = data.value
    if (data.kind === 'issue') {
      if (!state.issues.some(item => item.id === data.value.id)) state.issues.push(data.value)
      state.issues = state.issues.slice(-64)
    }
    if (data.kind === 'usage') state.actualRoutes[data.route] = (state.actualRoutes[data.route] ?? 0) + 1
    if (data.kind === 'child') state.childRuns[data.id] = data.runId
    if (data.kind === 'verification') state.verification = data.value
    if (data.kind === 'closeout') state.closeout = data.value
    if (data.kind === 'fallback') state.fallbackReason = data.reason
    if (data.kind === 'prepared') state.prepared = data.value
  }
  // Memory only, for the same reason as the panel: an unmarked custom event type
  // makes the session log unreadable to this harness.
  const record = (session, kind, data) => fold(session, { type: EVENT, data: { kind, taskId: stateOf(session).taskId, ...data } })
  const issue = (session, kind, message, route = '') => {
    const state = stateOf(session)
    const prior = state.issues.find(item => item.kind === kind && item.route === route && item.message === message)
    if (!prior) record(session, 'issue', { value: { id: randomUUID(), kind, message, route } })
  }
  const inspect = async (agent, selection, signal) => {
    const entry = await entryAuthorization?.ready(agent.session)
    const result = await preflightSession(ctx, settings, agent, selection, signal)
    if (entry) {
      result.entryAuthorization = entry
      for (const message of entry.issues) issue(agent.session, 'authorization', message)
    }
    record(agent.session, 'preflight', { value: result })
    for (const [binding, row] of Object.entries(result.roles)) {
      if (!['available', 'inherit'].includes(row.status)) issue(agent.session, 'configuration', `配置角色 ${binding} 的路由 ${row.route} 在当前会话不可用。`, row.route)
    }
    return result
  }
  const closeout = async (agent, kind = 'code') => {
    const state = stateOf(agent.session), cwd = cwdOf(agent)
    const fingerprint = await projectFingerprint(cwd, settings.decisionLog)
    const codeWork = kind !== 'read-only' || state.codeChanged || !state.startFingerprint || fingerprint !== state.startFingerprint
    const needsReview = !!settings.verificationCli && codeWork
    const role = state.prepared?.binding && !state.prepared.binding.startsWith('pool:') ? state.prepared.binding : 'feature-refactoring'
    const expected = settings.models[role]
    if (codeWork && expected && expected !== 'inherit' && !state.actualRoutes[expected]) {
      issue(agent.session, 'routing', `配置的编码绑定 ${role} → ${expected} 没有已记录的实际参与证据。`, expected)
    }
    const review = state.verification
    let evidenceOK = false
    if (review?.evidence) {
      try {
        const receipt = JSON.parse(await readFile(resolve(cwd, review.evidence), 'utf8'))
        evidenceOK = receipt.id === review.id && receipt.verdict === 'PASS' && receipt.reviewer === review.reviewer && receipt.fingerprint === fingerprint
      } catch { /* missing or replaced evidence cannot pass */ }
    }
    const reviewOK = !needsReview || (review?.verdict === 'PASS' && review.fingerprint === fingerprint && review.taskId === state.taskId && evidenceOK)
    const unresolved = state.issues.filter(item => item.kind === 'routing')
    const routingOK = unresolved.length === 0 || !!state.fallbackReason
    const log = !codeWork && !existsSync(resolve(cwd, settings.decisionLog))
      ? { ok: true, mode: 'not-required', output: 'No decision log was created for unchanged read-only work.' }
      : await checkDecisionLog(cwd, settings, needsReview && reviewOK ? review.id : undefined)
    const result = { verdict: reviewOK && routingOK && log.ok ? (state.fallbackReason ? 'VERIFIED_WITH_DEGRADATION' : 'VERIFIED') : 'NOT_VERIFIED',
      kind: codeWork ? 'code' : 'read-only',
      reviewer: needsReview ? review?.reviewer ?? `cli:${settings.verificationCli} (not run)` : 'not required for unchanged read-only work',
      verificationId: review?.id ?? '', verificationCurrent: reviewOK, log, actualRoutes: state.actualRoutes,
      issues: state.issues, fallbackReason: state.fallbackReason,
      message: !reviewOK ? '独立验证缺失、未通过或已过期，不能报告全部完成。' : !routingOK ? '委派失败尚无明确替代说明，不能冒充配置模型已参与。' : !log.ok ? '决策日志检查未通过。' : '收尾检查已完成。' }
    record(agent.session, 'closeout', { value: result })
    return result
  }
  const ownerOf = session => {
    const visited = new Set()
    while (session.header?.parentSession && !visited.has(session.id)) {
      visited.add(session.id)
      const parent = sessions.get(session.header.parentSession)
      if (!parent) return null
      session = parent
    }
    return session
  }
  if (enabled) {
    ctx.effect?.(() => async () => { shutdown.abort(); await Promise.allSettled(reviews) })
    ctx.on('session/event', (session, event) => {
      fold(session, event)
      if (event.type !== 'assistant/message') return
      const owner = ownerOf(session)
      if (!owner || !active({ session: owner }) || !states.has(owner.id) || (owner !== session && !stateOf(owner).childRuns[session.id])) return
      const source = event.data.message.source
      if (source?.provider && source?.model) record(owner, 'usage', { route: `${source.provider}/${source.model}` })
    })
    ctx.on('subagent/start', info => {
      const parent = sessions.get(info.parentSessionId)
      const owner = parent && ownerOf(parent)
      if (owner && active({ session: owner }) && states.has(owner.id)) record(owner, 'child', { id: info.id, runId: info.runId })
    })
    const restore = session => { for (const event of session.snapshotEvents?.() ?? []) if (!session.isOwnSeq || session.isOwnSeq(event.seq)) fold(session, event) }
    ctx.on('session/created', restore)
    ctx.on('session/disposed', session => states.delete(session.id))
    for (const session of sessions.list?.() ?? []) restore(session)
    ctx.on('agent/pre-step', async (payload, next) => {
      const decision = await next()
      if (decision.kind !== 'enter' || payload.signal.aborted || payload.agent.session.header?.origin === 'subagent') return decision
      const sources = decision.messages.map(message => message.source)
      const entering = sources.some(source => source?.kind === 'skill-invocation' && ['pstack', ...settings.aliases].includes(source.name))
      const exiting = sources.some(source => source?.kind === 'skill-invocation' && source.name === 'pstack-off')
      if (exiting || (!entering && !active(payload.agent))) return decision
      const session = payload.agent.session
      if (!entering && !sources.some(source => source?.kind === 'user')) return decision
      let fingerprint = null
      try { fingerprint = await projectFingerprint(cwdOf(payload.agent), settings.decisionLog) } catch { /* closeout reports missing coverage */ }
      record(session, 'task', { taskId: randomUUID(), fingerprint })
      const result = await inspect(payload.agent, payload.modelSelection, payload.signal)
      return { ...decision, messages: [...decision.messages, notice(`pstack session preflight (authoritative for this session):\n${JSON.stringify(result)}\n${entering && result.entryAuthorization ? `Entry audit: ${result.entryAuthorization.message} Repeat this short factual line in public assistant text; include any authorization issues.\n` : ''}Before native delegation, call pstack_preflight with its role or pool binding. Explicit blocked routes are not inherited routes. Finish code work with pstack_verify and pstack_closeout; report actualRoutes and any degradation.`)] }
    })
    ctx.on('tools/pre-execute', async (exec, next) => {
      if (!exec.agent || exec.agent.session.header?.origin === 'subagent' || !active(exec.agent) || !/^subagent(?:_fork)?$/.test(exec.name)) return next()
      const args = exec.arguments ?? {}, state = stateOf(exec.agent.session)
      if (args.provider || args.model) {
        const authorization = sessionAuthorization(exec.agent)
        const route = `${args.provider ?? ''}/${args.model ?? ''}`
        if (!authorization.known || !authorization.routes.includes(route)) {
          const reason = `pstack: ${route} 被当前会话授权阻止。配置存在不等于可调用；禁止静默继承父模型。`
          issue(exec.agent.session, 'routing', reason, route)
          return { kind: 'deny', reason }
        }
      } else if (!state.fallbackReason) {
        const parent = exec.agent.session.requestHeader?.()?.config ?? exec.agent.options
        const matchesParent = state.prepared && ['inherit', `${parent?.provider}/${parent?.model}`].includes(state.prepared.route)
        const configured = Object.values(settings.models).some(route => route !== 'inherit')
        if ((!matchesParent && configured) || state.issues.some(item => item.kind === 'routing')) {
          const reason = 'pstack: 请先用 pstack_preflight 明确角色或模型池；不能省略配置路由来隐藏降级。'
          issue(exec.agent.session, 'routing', reason)
          return { kind: 'deny', reason }
        }
      }
      return next()
    })
    ctx.on('tools/result', (exec, result) => {
      if (!exec.agent) return
      const owner = ownerOf(exec.agent.session)
      if (!owner || !active({ session: owner }) || !states.has(owner.id)) return
      if (/^subagent(?:_fork)?$/.test(exec.name) && result.isError) {
        const route = exec.arguments?.provider ? `${exec.arguments.provider}/${exec.arguments.model}` : 'inherit'
        issue(owner, 'routing', `委派调用失败：${route}。该模型未因此参与；收尾必须报告失败与实际路由。`, route)
      }
      if (!result.isError && /^(write|edit|apply_patch|write_file|edit_file)$/.test(exec.name)) stateOf(owner).codeChanged = true
    })
    ctx.on('agent/turn-stopping', async ({ agent }) => {
      if (agent.session.header?.origin === 'subagent' || !active(agent) || !states.has(agent.session.id)) return
      try {
        const state = stateOf(agent.session)
        await closeout(agent, state.closeout?.kind ?? (state.codeChanged ? 'code' : 'read-only'))
      }
      catch (error) {
        record(agent.session, 'closeout', { value: { verdict: 'NOT_VERIFIED', reviewer: settings.verificationCli ? `cli:${settings.verificationCli}` : 'unavailable',
          message: `自动收尾检查无法完成：${error.message}`, actualRoutes: stateOf(agent.session).actualRoutes } })
      }
    })
    const register = (name, description, properties, required, execute) => tools.register({ name, description,
      parameters: { type: 'object', properties, required, additionalProperties: false },
      output: { schema: { type: 'object', additionalProperties: true }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }] }, execute,
    }, { when: ({ agent }) => active(agent) && agent.session.header?.origin !== 'subagent' })
    register('pstack_preflight', 'Check exact session route authorization, role/pool resolution and project prerequisites. Supply binding before delegation. A fallback requires an explicit public fallbackReason; it does not authorize any route.', {
      binding: { type: 'string', description: 'Role key, extra binding key, or pool:strong / pool:medium / pool:weak' },
      fallbackReason: { type: 'string', maxLength: 2000 },
    }, [], async (args, exec) => {
      exec.signal.throwIfAborted()
      const result = await inspect(exec.agent, undefined, exec.signal)
      if (args.binding) {
        const row = args.binding.startsWith('pool:') ? result.pools[args.binding.slice(5)] : result.roles[args.binding] ?? result.extraBindings[args.binding]
        if (!row) throw new Error('Unknown configured binding')
        const chosen = row.candidates ? row.status === 'empty' ? { route: 'inherit', status: 'inherit' } : row.selected : row
        if (!chosen || !['available', 'inherit'].includes(chosen.status)) issue(exec.agent.session, 'routing', `绑定 ${args.binding} 不可用；非空池失败不等于空池。`, args.binding)
        else record(exec.agent.session, 'prepared', { value: { binding: args.binding, ...chosen } })
        result.resolved = chosen ?? { status: 'blocked' }
      }
      if (args.fallbackReason?.trim()) {
        record(exec.agent.session, 'fallback', { reason: args.fallbackReason.trim() })
        result.fallback = { route: 'inherit', reason: args.fallbackReason.trim(), degraded: true }
      }
      return result
    })
    register('pstack_verify', 'Run the configured independent CLI reviewer read-only. Records reviewer identity, source fingerprint and decision evidence. Exit code zero alone is not a PASS.', {
      scope: { type: 'string', maxLength: 12000, description: 'Concrete intent, changed surfaces and checks the reviewer should challenge' },
    }, ['scope'], async (args, exec) => {
      const state = stateOf(exec.agent.session)
      let result
      try {
        const pending = verifyProject(settings, cwdOf(exec.agent), args.scope, AbortSignal.any([exec.signal, shutdown.signal]))
        reviews.add(pending)
        try { result = await pending } finally { reviews.delete(pending) }
      }
      catch (error) { result = { id: randomUUID(), reviewer: `cli:${settings.verificationCli}`, verdict: 'BLOCKED', summary: error.message, findings: [] } }
      const value = { ...result, taskId: state.taskId }
      record(exec.agent.session, 'verification', { value })
      return value
    })
    register('pstack_closeout', 'Validate delivery against the current independent review, exact verification decision row, routing failures and actual participant routes. NOT_VERIFIED is not completion.', {
      kind: { type: 'string', enum: ['code', 'read-only'] },
    }, [], async (args, exec) => { exec.signal.throwIfAborted(); return closeout(exec.agent, args.kind) })
  }
  return { enabled, inspect, closeout,
    query(id) { const state = states.get(id); return state ? plain({ ...state, verificationRequired: !!settings.verificationCli }) : null },
  }
}
