import assert from 'node:assert/strict'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { registerCollaboration } from '../lib/collaboration.mjs'
import { registerConfigRoute } from '../lib/settings-route.mjs'
import { normalizeConfig, renderSettings } from '../lib/settings.mjs'

function fixture(options = {}) {
  const listeners = new Map()
  const sessions = new Map()
  let tool, registration
  const sent = []
  let sendError = false
  const emit = (name, ...args) => listeners.get(name)?.(...args)
  const ctx = {
    on: (name, callback) => listeners.set(name, callback),
    get: name => name === 'sessions' ? { get: id => sessions.get(id), list: () => [...sessions.values()] }
      : name === 'tools' ? { register: (definition, options) => { tool = definition; registration = options } }
      : name === 'agents' ? { get: id => sessions.has(id) ? { send: (...args) => { if (sendError) throw new Error('delivery failed'); sent.push(args) } } : undefined } : undefined,
  }
  const session = (id, seed = [], inherited = 0) => {
    const log = [...seed]
    const value = { id, header: {}, snapshotEvents: () => log,
      isOwnSeq: seq => seq >= inherited,
      deriveMessages: () => [{ source: { kind: 'skill-invocation', name: 'pstack' } }],
      append(type, data) {
        const event = { type, data, seq: log.length, time: Date.now() }
        log.push(event)
        emit('session/event', value, event)
        return event
      },
    }
    sessions.set(id, value)
    emit('session/created', value)
    return value
  }
  const parent = session('parent')
  const panel = registerCollaboration(ctx, options)
  const call = (args, id = 'panel-1', owner = parent) => tool.execute(args, {
    agent: { session: owner }, callId: id, signal: new AbortController().signal,
  })
  const startChild = (id, runId = `run-${id}`, owner = parent) => {
    const child = session(id)
    owner.append('subagent/catalog', { childId: id, name: id, label: `Task ${id}`, version: 3 })
    emit('subagent/start', { parentSessionId: owner.id, id, runId, local: true, provider: 'local' })
    return child
  }
  const endChild = (id, stopReason = 'completed', blocks = [{ type: 'text', text: `Result ${id}` }], runId = `run-${id}`) =>
    emit('subagent/end', { parentSessionId: parent.id, id, runId, stopReason, lastAssistantMessage: blocks })
  return { ctx, emit, session, parent, panel, call, startChild, endChild, tool: () => tool, registration: () => registration, sent, failSend: () => { sendError = true } }
}

test('human confirmation waits for a real choice, gates tools and submits exactly one follow-up', async () => {
  const f = fixture({ humanConfirmation: true, discussionAgents: 3 })
  await f.call({ action: 'start', title: 'Three proposals' })
  f.startChild('a'); f.endChild('a')
  await assert.rejects(f.call({ action: 'finish', groupId: 'panel-1', summary: 'Too few' }), /requires 3/)
  for (const id of ['b', 'c']) { f.startChild(id); f.endChild(id) }
  const result = await f.call({ action: 'finish', groupId: 'panel-1', summary: 'Compare three proposals', selected: ['a'], selectionReason: 'Model recommendation' })
  assert.equal(result.status, 'awaiting-user')
  assert.deepEqual(f.panel.query('parent', 'panel-1').selected, [])
  f.parent.append('turn/end', { reason: { kind: 'cancelled' } })
  assert.equal(f.panel.query('parent', 'panel-1').status, 'awaiting-user')
  assert.equal((await f.emit('tools/pre-execute', { agent: { session: f.parent }, name: 'write' }, async () => ({ kind: 'allow' }))).kind, 'deny')
  assert.throws(() => f.panel.select('other-parent', 'panel-1', 'b'), /不在等待/)
  assert.throws(() => f.panel.select('parent', 'panel-1', 'missing'), /只能选择/)
  const chosen = f.panel.select('parent', 'panel-1', 'b')
  assert.equal(chosen.humanChoice, 'b')
  assert.deepEqual(chosen.selected, ['b'])
  assert.equal(f.sent.length, 1)
  assert.equal((await f.emit('tools/pre-execute', { agent: { session: f.parent }, name: 'write' }, async () => ({ kind: 'allow' }))).kind, 'allow')
  assert.match(f.sent[0][0].content[0].text, /agentId=b/)
  assert.deepEqual(f.sent[0].slice(1), ['next-step', true])
  assert.throws(() => f.panel.select('parent', 'panel-1', 'a'), /已经选择/)
  assert.equal(f.sent.length, 1)
  assert.equal(f.parent.snapshotEvents().some(event => event.type.startsWith('pstack/')), false)
})

test('failed choice delivery leaves confirmation pending and failed proposals cannot be selected', async () => {
  const f = fixture({ humanConfirmation: true, discussionAgents: 2 })
  await f.call({ action: 'start', title: 'Two proposals' })
  f.startChild('a'); f.endChild('a')
  f.startChild('b'); f.endChild('b', 'error')
  await f.call({ action: 'finish', groupId: 'panel-1', summary: 'One viable proposal' })
  assert.throws(() => f.panel.select('parent', 'panel-1', 'b'), /只能选择/)
  f.failSend()
  assert.throws(() => f.panel.select('parent', 'panel-1', 'a'), /delivery failed/)
  assert.equal(f.panel.query('parent', 'panel-1').status, 'awaiting-user')
  assert.deepEqual(f.panel.query('parent', 'panel-1').selected, [])
})

test('discussion settings default to three and clamp invalid persisted counts without enabling confirmation', () => {
  assert.equal(normalizeConfig({}).discussionAgents, 3)
  assert.equal(normalizeConfig({}).humanConfirmation, false)
  for (const count of [0, 6, 1.5, '3']) assert.equal(normalizeConfig({ discussionAgents: count }).discussionAgents, 3)
  for (const count of [1, 5]) assert.equal(normalizeConfig({ discussionAgents: count, humanConfirmation: true }).discussionAgents, count)
  assert.match(renderSettings(normalizeConfig({ humanConfirmation: true, discussionAgents: 5 }), []), /launch 5 distinct agents/)
})

test('settings API validates integer discussion counts and selection API binds session, round and child', async () => {
  const f = fixture({ humanConfirmation: true, discussionAgents: 1 })
  await f.call({ action: 'start', title: 'One proposal' })
  f.startChild('a'); f.endChild('a')
  await f.call({ action: 'finish', groupId: 'panel-1', summary: 'Ready' })
  let handler, saved
  registerConfigRoute({ ...f.ctx, fiber: { entry: {} }, effect() {}, get: key => key === 'webServer' ? { register: spec => { handler = spec.handler } }
    : key === 'configEditor' ? { edit: async (_entry, change) => { saved = change({}) } } : f.ctx.get(key) }, normalizeConfig({}), f.panel)
  const request = async (url, body) => {
    let status, data
    await handler({ method: 'POST', url, async *[Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify(body)) } },
      { writeHead: code => { status = code }, end: bytes => { data = JSON.parse(bytes) } })
    return { status, data }
  }
  for (const count of [0, 6, 2.5, '3']) assert.equal((await request('/api/dsh-pstack/config', { discussionAgents: count })).status, 400)
  assert.equal((await request('/api/dsh-pstack/config', { discussionAgents: 5, humanConfirmation: true })).status, 200)
  assert.equal(saved.discussionAgents, 5); assert.equal(saved.humanConfirmation, true)
  assert.equal((await request('/api/dsh-pstack/collaboration/select', { session: 'wrong', group: 'panel-1', agent: 'a' })).status, 409)
  assert.equal((await request('/api/dsh-pstack/collaboration/select', { session: 'parent', group: 'panel-1', agent: 'a' })).status, 200)
  assert.equal(f.sent.length, 1)
})

test('three real participants stream public text and tools, then receive an evidenced selection below the columns', async () => {
  const f = fixture()
  assert.deepEqual(await f.call({ action: 'start', title: '并行评审' }), { groupId: 'panel-1', status: 'running' })
  assert.equal(f.panel.query('parent', 'panel-1').agents.length, 0)
  assert.equal(f.panel.query('another-parent', 'panel-1'), null)
  const children = ['agent-a', 'agent-b', 'agent-c'].map(id => f.startChild(id))
  const child = children[0]
  child.append('request/context', { provider: 'provider-a', model: 'model-a' })
  f.emit('agent/assistant-stream', { agent: { session: child }, frame: { type: 'start', attemptId: 'attempt', revision: 1 } })
  const chunk = (revision, type, text) => f.emit('agent/assistant-stream', { agent: { session: child },
    frame: { type: 'chunk', attemptId: 'attempt', revision, chunk: { type, text } } })
  chunk(2, 'reasoning-delta', 'PRIVATE REASONING')
  chunk(3, 'text-delta', '正在核对接口')
  chunk(3, 'text-delta', 'DUPLICATE')
  chunk(4, 'tool-call-delta', 'SECRET ARGUMENT')
  child.append('tool/call', { callId: 't-1', name: 'read', arguments: 'PRIVATE PATH AND CONTENT' })
  child.append('tool/result', { message: { source: { callId: 't-1' }, content: [{ type: 'text', text: 'PRIVATE TOOL OUTPUT' }] } })
  let view = f.panel.query('parent', 'panel-1')
  assert.equal(view.agents.length, 3)
  assert.equal(view.agents[0].progress, '正在核对接口')
  assert.equal(view.agents[0].model, 'provider-a/model-a')
  assert.equal(view.agents[0].activity[0].status, 'completed')
  assert.ok(!JSON.stringify(view).includes('PRIVATE'))
  assert.ok(!JSON.stringify(view).includes('SECRET'))
  assert.ok(!JSON.stringify(view).includes('DUPLICATE'))
  await assert.rejects(f.call({ action: 'finish', groupId: 'panel-1', summary: 'Too early' }), /not settled/)
  child.append('assistant/message', { message: { content: [{ type: 'reasoning', text: 'PRIVATE REASONING' }, { type: 'text', text: '接口检查通过' }] } })
  f.endChild('agent-a')
  f.endChild('agent-b', 'error', [{ type: 'text', text: '接口不支持，无法完成' }])
  f.endChild('agent-c')
  await assert.rejects(f.call({ action: 'finish', groupId: 'panel-1', summary: 'Pick', selected: ['agent-b'], selectionReason: 'invalid' }), /completed members/)
  await assert.rejects(f.call({ action: 'finish', groupId: 'panel-1', summary: 'Pick', selected: ['agent-a'] }), /Explain/)
  await f.call({ action: 'finish', groupId: 'panel-1', summary: '采用 A 并补充 C 的边界检查。B 未完成。', selected: ['agent-a'], selectionReason: 'A 提供了可重跑的验证，且改动范围最小。' })
  view = f.panel.query('parent', 'panel-1')
  assert.equal(view.status, 'completed')
  assert.deepEqual(view.selected, ['agent-a'])
  assert.equal(view.agents[1].status, 'error')
  assert.equal(view.agents[0].conclusion, 'Result agent-a')
  assert.ok(!JSON.stringify(view).includes('PRIVATE'))
  child.append('request/context', { provider: 'unrelated', model: 'later-run' })
  child.append('assistant/message', { message: { content: [{ type: 'text', text: 'A later task outside the panel' }] } })
  assert.equal(f.panel.query('parent', 'panel-1').agents[0].model, 'provider-a/model-a')
  assert.equal(f.panel.query('parent', 'panel-1').agents[0].progress, '接口检查通过')
  view.agents.length = 0
  assert.equal(f.panel.query('parent', 'panel-1').agents.length, 3)
})

test('lifecycle epochs, separate rounds, interruptions and explicit exit stay distinct', async () => {
  const f = fixture()
  await f.call({ action: 'start', title: 'Round one' })
  const child = f.startChild('agent-a')
  await assert.rejects(f.call({ action: 'start', title: 'overlap' }, 'other-panel'), /current collaboration/)
  f.endChild('agent-a', 'aborted')
  await f.call({ action: 'finish', groupId: 'panel-1', summary: 'Agent A 已取消，未验证。' })
  await f.call({ action: 'start', title: 'Round two' }, 'panel-2')
  f.emit('subagent/start', { parentSessionId: 'parent', id: child.id, runId: 'second-run' })
  f.endChild('agent-a', 'completed') // A late end from the old run cannot settle a new run.
  assert.equal(f.panel.query('parent', 'panel-2').agents[0].status, 'running')
  f.parent.append('user/message', { source: { kind: 'skill-invocation', name: 'pstack-off' } })
  assert.equal(f.panel.query('parent', 'panel-2').status, 'exited')
  assert.equal(f.panel.query('parent', 'panel-2').agents[0].status, 'running')
  assert.equal(f.panel.query('parent', 'panel-1').status, 'completed')
  f.endChild('agent-a', 'aborted', [], 'second-run')
  assert.equal(f.panel.query('parent', 'panel-2').agents[0].status, 'cancelled')
  await f.call({ action: 'start', title: 'Round three' }, 'panel-3')
  f.parent.append('turn/end', { reason: { kind: 'cancelled' } })
  assert.equal(f.panel.query('parent', 'panel-3').status, 'interrupted')
})

test('the panel is live presentation only and never writes a custom event type', async () => {
  const f = fixture()
  await f.call({ action: 'start', title: 'Live only' })
  f.startChild('agent-a')
  f.endChild('agent-a')
  await f.call({ action: 'finish', groupId: 'panel-1', summary: 'Verified result' })
  // A custom event type cannot carry the `ignorable` marker through
  // Session.append(), so writing one made the whole log unreadable to this
  // harness. The panel therefore keeps its state in memory and leaves the log alone.
  assert.ok(f.parent.snapshotEvents().every(event => !String(event.type).startsWith('pstack/')))
  assert.equal(f.panel.query('parent', 'panel-1').summary, 'Verified result')
  // A reload starts empty rather than replaying, and never inherits another session.
  const restored = registerCollaboration(f.ctx)
  assert.equal(restored.query('parent', 'panel-1'), null)
  f.session('fork', f.parent.snapshotEvents(), f.parent.snapshotEvents().length)
  assert.equal(restored.query('fork', 'panel-1'), null)
  f.emit('session/disposed', f.parent)
  assert.equal(restored.query('parent', 'panel-1'), null)
})

test('the panel API requires the exact session and refuses mutations', async () => {
  const f = fixture()
  await f.call({ action: 'start', title: 'Authenticated route' })
  let handler, route
  registerConfigRoute({ get: key => key === 'webServer' ? { register: spec => { route = spec; handler = spec.handler } } : undefined,
    effect: () => {} }, normalizeConfig({}), f.panel)
  assert.equal(route.auth, 'required')
  const request = async (session, method = 'GET') => {
    let status, data
    await handler({ url: `/api/dsh-pstack/collaboration?session=${session}&group=panel-1`, method },
      { writeHead: value => { status = value }, end: value => { data = JSON.parse(value) } })
    return { status, data }
  }
  assert.equal((await request('parent')).data.group.title, 'Authenticated route')
  assert.equal((await request('other')).status, 404)
  assert.equal((await request('parent', 'POST')).status, 405)
})

test('a plugin reload starts empty and never replays the previous panel', async () => {
  const f = fixture()
  await f.call({ action: 'start', title: 'In flight' })
  f.startChild('agent-a')
  // Nothing is written to the log, so a reload has nothing to replay. That is the
  // price of never emitting an unmarked custom event type, and it is the right
  // trade: a replayed panel is worth less than a readable session.
  const restored = registerCollaboration(f.ctx)
  assert.equal(restored.query('parent', 'panel-1'), null)
  // The live instance keeps what it folded in memory; registering a second
  // instance replaces the listeners, which this fixture models faithfully.
  assert.equal(f.panel.query('parent', 'panel-1').agents[0].status, 'running')
})

test('unsupported hosts advertise an honest fallback; tool activation respects mode and child ownership', () => {
  const unavailable = registerCollaboration({ get: () => undefined })
  assert.equal(unavailable.enabled, false)
  const settings = normalizeConfig({})
  assert.match(renderSettings(settings, [], false), /live panels are unavailable/)
  assert.match(renderSettings(settings, [], true), /pstack_collaboration.*available/)
  const f = fixture()
  assert.equal(f.registration().when({ agent: { session: f.parent } }), true)
  assert.equal(f.registration().when({ agent: { session: { ...f.parent, header: { origin: 'subagent' } } } }), false)
  assert.equal(f.registration().when({ agent: { session: { ...f.parent,
    deriveMessages: () => [{ source: { kind: 'skill-invocation', name: 'pstack-off' } }] } } }), false)
})

test('native DSH Tool registry, SessionStore and event carrier support live collaboration without log writes', { skip: !process.env.DSH_HOST_MODULE_ROOT }, async () => {
  const root = process.env.DSH_HOST_MODULE_ROOT.replace(/\/?$/, '/')
  const host = name => import(pathToFileURL(root + name + '/lib/index.js').href)
  const { Context } = await host('cordis')
  const { SessionStore } = await host('dsh-session')
  const { ToolsService } = await host('dsh-tools')
  const { agentEvents } = await host('dsh-agent')
  const ctx = new Context()
  const sessions = new SessionStore(ctx)
  ctx.provide('systemPrompt', { tools: () => () => {} })
  const tools = new ToolsService(ctx)
  const panel = registerCollaboration(ctx)
  assert.equal(panel.enabled, true)
  const parent = sessions.create('session-panel-native')
  parent.append('user/message', { id: 'prompt', role: 'user', source: { kind: 'skill-invocation', name: 'pstack', form: 'instructions' }, content: [{ type: 'text', text: 'Instructions' }] }, { surfaceOp: 'append' })
  const definition = tools.get('pstack_collaboration')
  await definition.execute({ action: 'start', title: 'Native panel' }, { agent: { session: parent }, callId: 'native-call', signal: new AbortController().signal })
  const child = sessions.create('session-panel-native-child', { meta: { parentSession: parent.id, origin: 'subagent' } })
  parent.append('subagent/catalog', { version: 3, mode: 'continuable', childId: child.id, childCreatedAt: Date.now(), name: 'agent-a', label: 'Native worker' })
  ctx.emit('subagent/start', { id: child.id, parentSessionId: parent.id, runId: 'native-run', provider: 'local', local: true })
  const agent = { id: 'native-agent', sessionId: child.id, session: child, ctx }
  const dispatch = agentEvents(ctx, agent)
  dispatch.emit('agent/assistant-stream', { frame: { type: 'start', attemptId: 'native-attempt', revision: 1, turn: 1, step: 1 } })
  dispatch.emit('agent/assistant-stream', { frame: { type: 'chunk', attemptId: 'native-attempt', revision: 2, index: 0, time: Date.now(), chunk: { type: 'text-delta', index: 0, text: 'Native public progress' } } })
  assert.equal(panel.query(parent.id, 'native-call').agents[0].progress, 'Native public progress')
  ctx.emit('subagent/end', { id: child.id, parentSessionId: parent.id, runId: 'native-run', stopReason: 'completed', lastAssistantMessage: [{ type: 'text', text: 'Native conclusion' }] })
  await definition.execute({ action: 'finish', groupId: 'native-call', summary: 'Native summary', selected: ['agent-a'], selectionReason: 'Verified evidence' }, { agent: { session: parent }, signal: new AbortController().signal })
  assert.equal(panel.query(parent.id, 'native-call').status, 'completed')
  assert.equal(parent.deriveMessages().length, 1) // Presentation facts never inflate model-facing history.
  const replay = registerCollaboration({ get: name => name === 'tools' ? { register: () => {} } : ctx.get(name), on: () => {} })
  assert.equal(replay.query(parent.id, 'native-call'), null)
  assert.ok(parent.snapshotEvents().every(event => !event.type.startsWith('pstack/')))
})
