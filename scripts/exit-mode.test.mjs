import assert from 'node:assert/strict'
import test from 'node:test'
import { registerExitCommand, EXIT_INSTRUCTION } from '../lib/exit-mode.mjs'
import { apply } from '../index.js'

function fixture({ tokens = 16000, idle = Promise.resolve(), compact, threshold, missing = [], onMode } = {}) {
  const messages = [{ role: 'system', content: [], source: { kind: 'system-prompt' } },
    { role: 'user', content: [], source: { kind: 'skill-invocation', name: 'pstack' } }]
  const calls = []
  let handler, teardown
  const session = {
    id: 'session-exit-test',
    deriveMessages: () => messages,
    append: (type, message) => { calls.push(type); messages.push(message) },
  }
  const agent = { session, whenIdle: () => idle }
  const services = {
    commands: { register: definition => { handler = definition.handler; return () => calls.push('unregister') } },
    tokenMeter: { estimateMessage: () => 100000, measure: () => ({ surfaceTokens: 100000 + tokens }) },
    compaction: { compactNow: async (...args) => {
      calls.push('compact')
      if (compact) return compact(...args)
      tokens = 500
      return { summarySeq: 42 }
    } },
    sessions: { flush: async () => calls.push('flush') },
  }
  for (const key of missing) delete services[key]
  const ctx = { get: key => services[key], effect: factory => { teardown = factory() } }
  const registered = registerExitCommand(ctx, { ...(threshold === undefined ? {} : { exitCompactMinTokens: threshold }), onMode })
  const invoke = (options = {}) => handler({ agent, commandId: 'exit-1', rawInput: '', signal: new AbortController().signal, ...options })
  return { calls, messages, agent, services, invoke, registered, teardown: () => teardown() }
}

test('long history compacts once in the original agent and reports the measured reduction', async () => {
  const f = fixture()
  const result = await f.invoke()
  assert.equal(result.kind, 'success')
  assert.match(result.text, /16000 → 500/)
  assert.equal(result.sourceEventSeq, 42)
  assert.equal(f.messages.at(-1).content[0].text, EXIT_INSTRUCTION)
  assert.deepEqual(f.calls, ['user/message', 'compact', 'flush'])
  await f.invoke()
  assert.equal(f.calls.filter(call => call === 'compact').length, 1)
  f.messages.push({ role: 'user', source: { kind: 'skill-invocation', name: 'pstack' } })
  f.services.tokenMeter.measure = () => ({ surfaceTokens: 140000 })
  await f.invoke()
  assert.equal(f.calls.filter(call => call === 'compact').length, 2)
})

test('every successful exit reports its session, including repeated exit', async () => {
  const seen = []
  const f = fixture({ onMode: invocation => seen.push(invocation.agent.session.id) })
  assert.equal((await f.invoke()).kind, 'success')
  assert.equal((await f.invoke()).kind, 'success')
  assert.deepEqual(seen, ['session-exit-test', 'session-exit-test'])
  const failed = fixture({ onMode: () => assert.fail('failed exit reported a transition') })
  failed.services.sessions.flush = async () => { throw new Error('disk full') }
  assert.equal((await failed.invoke()).kind, 'error')
})

test('apply wires both command callbacks to the per-session mode route', async () => {
  const commands = new Map()
  let route
  const f = fixture({ tokens: 100 })
  const services = { ...f.services,
    commands: { register: definition => { commands.set(definition.name, definition); return () => {} } },
    skills: { get: async () => ({ content: 'mode skill body' }) },
    webServer: { register: spec => { route = spec.handler; return () => {} } },
  }
  apply({ get: key => services[key], effect: () => {}, skills: { registerProvider: () => {} } }, {})
  const query = async id => {
    let body
    await route({ url: `/api/dsh-pstack/mode?session=${encodeURIComponent(id)}` },
      { writeHead: status => assert.equal(status, 200), end: text => { body = JSON.parse(text) } })
    return body
  }
  for (const [index, identity] of [
    { session: 'session-wiring-a' },
    { sessionId: 'wiring-b' },
    { id: 'session-wiring-c' },
  ].entries()) {
    const asked = `session-wiring-${String.fromCharCode(97 + index)}`
    const agent = { ...f.agent, session: { ...f.agent.session, id: identity.session },
      sessionId: identity.sessionId, id: identity.id }
    for (const [name, mode] of [['pstack', 'on'], ['pstack-off', 'off']]) {
      const result = await commands.get(name).handler({ agent, rawInput: '', commandId: name,
        signal: new AbortController().signal })
      assert.equal(result.kind, 'success')
      const answer = await query(asked)
      assert.equal(answer.mode, mode)
      assert.equal(answer.known, true)
      assert.equal(answer.fallback, false)
      assert.equal(answer.asked, asked)
      if (index === 0 && mode === 'on') {
        const mismatch = await query('session-different-browser-id')
        assert.equal(mismatch.mode, 'on')
        assert.equal(mismatch.fallback, true)
      }
    }
  }
  assert.equal((await query('session-wiring-a')).mode, 'off')
  assert.equal((await query('session-unrelated')).known, false)
})

test('large system prompts do not force a short conversation to summarize', async () => {
  const f = fixture({ tokens: 100 })
  assert.match((await f.invoke()).text, /跳过压缩/)
  assert.deepEqual(f.calls, ['user/message', 'flush'])
})

test('busy turns finish before exit is appended; duplicate invocations share the operation', async () => {
  let settle
  const idle = new Promise(resolve => { settle = resolve })
  const f = fixture({ idle })
  const first = f.invoke()
  assert.equal(first, f.invoke())
  await Promise.resolve()
  assert.deepEqual(f.calls, [])
  settle()
  await first
  assert.deepEqual(f.calls, ['user/message', 'compact', 'flush'])
})

test('cancellation while waiting changes no history and unregisters cleanly', async () => {
  const controller = new AbortController()
  const f = fixture({ idle: new Promise(() => {}) })
  const operation = f.invoke({ signal: controller.signal })
  controller.abort()
  assert.equal((await operation).kind, 'error')
  assert.deepEqual(f.calls, [])
  await f.teardown()
  assert.deepEqual(f.calls, ['unregister'])
})

test('unloading cancels queued exit without mutating a running conversation', async () => {
  const f = fixture({ idle: new Promise(() => {}) })
  const operation = f.invoke()
  await f.teardown()
  assert.equal((await operation).kind, 'error')
  assert.deepEqual(f.calls, ['unregister'])
})

test('failed compaction still saves the exit instruction and reports failure honestly', async () => {
  const f = fixture({ compact: () => { throw new Error('summary failed') } })
  const result = await f.invoke()
  assert.match(result.text, /压缩未完成：summary failed/)
  assert.equal(result.sourceEventSeq, undefined)
  assert.equal(f.messages.at(-1).source.name, 'pstack-off')
  assert.equal(f.calls.at(-1), 'flush')
})

test('no useful native range is a no-op, not a successful compression claim', async () => {
  const f = fixture({ compact: () => null })
  const result = await f.invoke()
  assert.match(result.text, /没有可安全压缩/)
  assert.equal(result.sourceEventSeq, undefined)
})

test('missing compactor, failed metering and unavailable persistence have distinct outcomes', async () => {
  const absent = fixture({ missing: ['compaction'] })
  assert.match((await absent.invoke()).text, /未压缩历史/)
  assert.equal(absent.calls.at(-1), 'flush')
  const broken = fixture()
  broken.services.tokenMeter.measure = () => { throw new Error('meter failed') }
  assert.match((await broken.invoke()).text, /meter failed/)
  assert.equal(broken.messages.at(-1).source.name, 'pstack-off')
  assert.equal(broken.calls.at(-1), 'flush')
  const unsaved = fixture()
  unsaved.services.sessions.flush = async () => { throw new Error('disk full') }
  const result = await unsaved.invoke()
  assert.equal(result.kind, 'error')
  assert.match(result.text, /disk full/)
})

test('arguments are rejected before mutating history; unsupported hosts retain the skill fallback', async () => {
  const f = fixture()
  assert.equal((await f.invoke({ rawInput: ' do work' })).kind, 'error')
  assert.deepEqual(f.calls, [])
  assert.equal(fixture({ missing: ['commands'] }).registered, false)
})

test('the provider exposes one exit entry, using the native command or the fallback skill', async () => {
  for (const native of [true, false]) {
    let provider
    const commands = []
    const ctx = {
      get: key => key === 'commands' && native
        ? { register: definition => { commands.push(definition); return () => {} } } : undefined,
      effect: () => {},
      skills: { registerProvider: create => { provider = create() } },
    }
    apply(ctx, {})
    const entries = await provider.list()
    const visible = entries.filter(entry => entry.invocation.userInvocable).map(entry => entry.name)
    // Both doors are commands when the host has a command service; neither comes
    // from the skill catalogue then. Without one, both remain skill commands.
    assert.deepEqual(visible, native ? [] : ['pstack', 'pstack-off'])
    assert.equal(commands.length, native ? 2 : 0)
    if (native) assert.deepEqual(commands.map(entry => entry.name).sort(), ['pstack', 'pstack-off'])
    const exit = await provider.get(entries.find(entry => entry.name === 'pstack-off'))
    assert.ok(exit.content.includes('native compaction'))
    assert.ok(!exit.content.includes('Create a fresh'))
  }
})
