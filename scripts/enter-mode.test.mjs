import assert from 'node:assert/strict'
import test from 'node:test'
import { registerEnterCommand } from '../lib/enter-mode.mjs'

function fixture({ body = 'pstack body', messages = [{ role: 'system', content: [] }], idle = Promise.resolve(), missing = [], onMode } = {}) {
  const calls = []
  let handler, teardown
  const session = {
    id: 'session-enter-test',
    deriveMessages: () => messages,
    append: (type, message) => { calls.push(type); messages.push(message) },
  }
  const agent = { session, whenIdle: () => idle }
  const services = {
    commands: { register: definition => { handler = definition.handler; return () => calls.push('unregister') } },
    skills: { get: async () => ({ name: 'pstack', content: body }) },
    sessions: { flush: async () => calls.push('flush') },
  }
  for (const key of missing) delete services[key]
  const ctx = { get: key => services[key], effect: factory => { teardown = factory() } }
  const registered = registerEnterCommand(ctx, { onMode })
  const invoke = (options = {}) => handler({ agent, commandId: 'enter-1', rawInput: '', signal: new AbortController().signal, ...options })
  return { calls, messages, invoke, registered, teardown: () => teardown() }
}

test('entry appends the mode body as a skill instruction and saves', async () => {
  const f = fixture()
  const result = await f.invoke()
  assert.equal(result.kind, 'success')
  assert.match(result.text, /已进入 pstack/)
  const appended = f.messages.at(-1)
  assert.equal(appended.source.kind, 'skill-invocation')
  assert.equal(appended.source.name, 'pstack')
  assert.equal(appended.content[0].text, 'pstack body')
  assert.ok(f.calls.includes('flush'))
})

test('every successful entry reports its session, including repeated entry', async () => {
  const seen = []
  const f = fixture({ onMode: invocation => seen.push(invocation.agent.session.id) })
  assert.equal((await f.invoke()).kind, 'success')
  assert.equal((await f.invoke()).kind, 'success')
  assert.deepEqual(seen, ['session-enter-test', 'session-enter-test'])
  assert.equal((await f.invoke({ rawInput: 'invalid' })).kind, 'error')
  assert.equal(seen.length, 2)
  const failed = fixture({ body: '', onMode: () => assert.fail('failed entry reported a transition') })
  assert.equal((await failed.invoke()).kind, 'error')
})

test('a second entry does not duplicate the body', async () => {
  const f = fixture({ messages: [{ role: 'system', content: [] }, { role: 'user', source: { kind: 'skill-invocation', name: 'pstack' }, content: [] }] })
  const result = await f.invoke()
  assert.equal(result.kind, 'success')
  assert.match(result.text, /已在模式中/)
  assert.equal(f.messages.length, 2)
})

test('arguments are refused before anything is written', async () => {
  const f = fixture()
  const result = await f.invoke({ rawInput: ' --force' })
  assert.equal(result.kind, 'error')
  assert.equal(f.messages.length, 1)
})

test('a host without commands leaves the skill as the command', () => {
  const f = fixture({ missing: ['commands'] })
  assert.equal(f.registered, false)
})

test('an empty body refuses entry instead of entering nothing', async () => {
  const f = fixture({ body: '' })
  const result = await f.invoke()
  assert.equal(result.kind, 'error')
  assert.match(result.text, /正文为空/)
})

test('a host without skill service reports it rather than entering silently', async () => {
  const f = fixture({ missing: ['skills'] })
  const result = await f.invoke()
  assert.equal(result.kind, 'error')
  assert.match(result.text, /技能服务/)
})

test('duplicate invocations share one operation and unload unregisters', async () => {
  const f = fixture()
  const first = f.invoke()
  const second = f.invoke()
  assert.equal(first, second)
  await first
  f.teardown()
  assert.ok(f.calls.includes('unregister'))
})
