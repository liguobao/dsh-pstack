/**
 * Render the browser half outside a browser.
 *
 * This exists because three separate regressions shipped with a green syntax
 * check: a truncated function body, a dangling constant, and a variable removed
 * from one place while a later line still read it. `node --check` cannot see any
 * of them, and the sandbox that only exercised registration could not either -
 * they all live in the render path. So: load the real file, apply it against a
 * fake slot registry, and render both the loading pass and a pass against a
 * realistic payload of every value the host serves.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import vm from 'node:vm'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

/** A payload shaped like the host's GET /config response. */
const PAYLOAD = {
  ok: true,
  routes: ['openai/gpt-6.1-sol', 'deepseek-official/deepseek-flash'],
  catalogue: [
    { provider: 'deepseek-official', models: ['deepseek-flash', 'deepseek-v4-pro'] },
    { provider: 'openai', models: ['gpt-5.4', 'gpt-6.1-sol'] },
  ],
  discoveryErrors: [{ provider: 'xiaomi', message: 'unreachable in this fixture' }],
  annotations: { 'openai/gpt-6.1-sol': { efforts: ['off', 'low', 'high'], defaultEffort: 'high', error: '' } },
  keys: ['DEEPSEEK_API_KEY'],
  acp: [{ id: 'codex', available: true, path: '/fixture/codex', source: 'acp' }],
  config: {
    aliases: [],
    autoInvoke: false,
    decisionLog: 'decisions.tsv',
    verificationBar: 'standard',
    cliPaths: { codex: '/fixture/codex', cursor: '' },
    extraClis: '',
    reviewPanel: 'openai/gpt-6.1-sol',
    collaboration: 'gated',
    verificationCli: 'codex',
    efforts: { code: 'high' },
    models: {
      'feature-refactoring': 'openai/gpt-6.1-sol',
      'bug-fix': 'inherit',
      'perf-issue': 'inherit',
      hillclimb: 'inherit',
      'judgment-and-prose': 'deepseek-official/deepseek-flash',
    },
    pools: { strong: '', medium: '', weak: '' },
  },
}

/** Load the client half against stub React and a fake slot registry. */
function loadClient({ gate = 'gated' } = {}) {
  const source = readFileSync(join(ROOT, 'client.js'), 'utf8')
  const store = []
  let hookIndex = 0
  const react = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState: (initial) => {
      const slot = hookIndex++
      if (store[slot] === undefined) store[slot] = { value: initial }
      const box = store[slot]
      return [box.value, (next) => { box.value = typeof next === 'function' ? next(box.value) : next }]
    },
    // Real React runs an effect once per mount; the stub must too, or the card's
  // initial load overwrites a draft the suggest button just wrote.
  useEffect: (run) => { const slot = hookIndex - 1; if (!react.__ran.has(slot)) { react.__ran.add(slot); run() } },
  __ran: new Set(),
  }
  const sandbox = {
    window: {
      __ModuleLoader__: { load: ({ factory }) => { sandbox.loaded = factory((name) => (name === 'react' ? react : {})) } },
      localStorage: { getItem: key => key === 'dsh-pstack:collaboration' ? gate : null, setItem: () => {} },
    },
    console: { info: () => {}, error: () => {}, warn: () => {} },
    fetch: async (url) => ({
      ok: true,
      status: 200,
      json: async () => (String(url).includes('/models')
        ? {
          ok: true,
          models: [
            { route: 'deepseek-official/deepseek-v4-pro', provider: 'deepseek-official', model: 'deepseek-v4-pro', contextWindow: 1048576, maxTokens: 256000, efforts: ['off', 'low', 'high', 'max'] },
            { route: 'deepseek-official/deepseek-flash', provider: 'deepseek-official', model: 'deepseek-flash', contextWindow: 1048576, maxTokens: 256000, efforts: ['off', 'low', 'high', 'max'] },
            { route: 'openai/gpt-6.1-sol', provider: 'openai', model: 'gpt-6.1-sol', contextWindow: 400000, maxTokens: 32000, efforts: ['off', 'low', 'medium', 'high', 'xhigh'] },
            { route: 'xiaomi/mimo-v2.6-flash', provider: 'xiaomi', model: 'mimo-v2.6-flash', contextWindow: 256000, maxTokens: 8000, efforts: ['off', 'high'] },
          ],
        }
        : PAYLOAD),
    }),
    AbortSignal: { timeout: () => undefined },
  }
  vm.createContext(sandbox)
  vm.runInContext(source, sandbox)

  const seats = {}
  sandbox.loaded.apply({
    slots: {
      inject: (_name, callback) => callback(),
      register: (spec, component) => {
        seats[spec.key ?? spec.id ?? spec.name] = component
        return () => {}
      },
    },
  })
  return {
    seats,
    render: (component, props) => {
      hookIndex = 0
      return component(props)
    },
    settle: () => new Promise((resolve) => setTimeout(resolve, 25)),
  }
}

const failures = []
const { seats, render, settle } = loadClient()

const expected = ['dsh-pstack#skill-pstack', 'dsh-pstack', 'dsh-pstack-mode-mark']
for (const key of expected) {
  if (typeof seats[key] !== 'function') failures.push(`no component registered for ${key}`)
}

for (const key of ['dsh-pstack#skill-pstack', 'dsh-pstack']) {
  const component = seats[key]
  if (component === undefined) continue
  for (const view of ['summary', 'page']) {
    try {
      render(component, { view })
      await settle()
      render(component, { view })
    } catch (error) {
      failures.push(`${key} ${view}: ${error.message}`)
    }
  }
}

const mark = seats['dsh-pstack-mode-mark']
if (mark !== undefined) {
  const cases = [
    ['typed command', { useInput: (select) => select({ draft: '\uFFFCpstack ' }), useChat: (select) => select({ nodes: [] }) }, true],
    ['empty composer', { useInput: (select) => select({ draft: '' }), useChat: (select) => select({ nodes: [] }) }, false],
    ['history only', { useInput: (select) => select({ draft: '' }), useChat: (select) => select({ nodes: [{ kind: 'command', data: { name: 'pstack' } }] }) }, true],
    ['typed exit', { useInput: (select) => select({ draft: '\uFFFCpstack-off ' }), useChat: (select) => select({ nodes: [] }) }, false],
    ['exited in history', { useInput: (select) => select({ draft: '' }), useChat: (select) => select({ nodes: [{ kind: 'user', data: { text: '/pstack-off' } }] }) }, false],
    ['native exit after entering', { useInput: select => select({ draft: '' }), useChat: select => select({ nodes: [{ kind: 'user', data: { text: '/pstack' } }, { kind: 'command', data: { name: 'pstack-off' } }] }) }, false],
    ['ordinary request after native exit', { useInput: select => select({ draft: '' }), useChat: select => select({ nodes: [{ kind: 'user', data: { text: '/pstack' } }, { kind: 'command', data: { name: 'pstack-off' } }, { kind: 'user', data: { text: 'hello' } }] }) }, false],
    ['hostile props', { useInput: () => { throw new Error('no input') }, useChat: () => { throw new Error('no chat') } }, false],
  ]
  for (const [label, props, shouldShow] of cases) {
    try {
      // Each case gets a fresh module instance: hook state is per-mount in the real
      // shell, and sharing a store across cases modelled something that cannot happen.
      const fresh = loadClient()
      const shown = fresh.render(fresh.seats['dsh-pstack-mode-mark'], { sessionId: 'fixture', ...props }) !== null
      if (shown !== shouldShow) failures.push(`mark ${label}: expected ${shouldShow ? 'shown' : 'hidden'}, got ${shown ? 'shown' : 'hidden'}`)
    } catch (error) {
      failures.push(`mark ${label}: ${error.message}`)
    }
  }
}

for (const gate of ['per-task', 'always']) {
  const instance = loadClient({ gate })
  const component = instance.seats['dsh-pstack-mode-mark']
  for (const [label, nodes, expected] of [
    ['ordinary request', [{ kind: 'user', data: { text: 'hello' } }], gate === 'always'],
    ['declared request', [{ kind: 'user', data: { text: '/pstack implement this' } }], true],
    ['native exit', [{ kind: 'user', data: { text: '/pstack' } }, { kind: 'command', data: { name: 'pstack-off' } }], false],
    ['ordinary request after exit', [{ kind: 'command', data: { name: 'pstack-off' } }, { kind: 'user', data: { text: 'hello' } }], false],
    ['re-entry after exit', [{ kind: 'command', data: { name: 'pstack-off' } }, { kind: 'user', data: { text: '/pstack do work' } }], true],
  ]) {
    try {
      const shown = instance.render(component, { sessionId: 'fixture', useInput: select => select({ draft: '' }), useChat: select => select({ nodes }) }) !== null
      if (shown !== expected) failures.push(`${gate} ${label}: unexpected marker visibility`)
    } catch (error) {
      failures.push(`${gate} ${label}: ${error.message}`)
    }
  }
}

// The suggest button is the only control that writes eight fields at once; a role
// it forgets would silently stay on inherit.
const card = seats['dsh-pstack#skill-pstack']
if (card === undefined) {
  failures.push('suggest: no settings card registered')
} else {
  try {
    let latest = null
    const buttonText = (node, out = []) => {
      if (!node || typeof node !== 'object') return out
      if (node.type === 'button') out.push(node)
      for (const child of node.children ?? []) buttonText(child, out)
      return out
    }
    const before = render(card, { view: 'page' })
    await settle()
    const ready = render(card, { view: 'page' })
    const suggest = buttonText(ready).find((node) => (node.children ?? []).includes('推荐'))
    if (suggest === undefined) {
      failures.push('suggest: no 推荐 button on the roles heading')
    } else {
      await suggest.props.onClick()
      await settle()
      const after = render(card, { view: 'page' })
      if (buttonText(after).length === 0) failures.push('suggest: nothing rendered after clicking')
      // every role the manifest names must have left inherit
      const stillInherit = ['feature-refactoring', 'bug-fix', 'perf-issue', 'hillclimb', 'judgment-and-prose',
        '强', '中', '弱']
      const text = JSON.stringify(after)
      for (const role of stillInherit) {
        if (!text.includes(role)) failures.push(`suggest: ${role} missing from the rendered plan`)
      }
      // a filled role must show up as a select value, not only as an option in
      // some picker, or the card looks empty right after suggesting
      const collect = (node, type, out = []) => {
        if (!node || typeof node !== 'object') return out
        if (node.type === type) out.push(node)
        for (const child of node.children ?? []) collect(child, type, out)
        return out
      }
      // both halves count: a provider select holding 'openai' and a model select
      // holding 'gpt-6.1-sol' are one filled role between them
      const empty = new Set(['', '—', 'inherit', '跟随会话', '选择厂商', '选择模型'])
      const filled = collect(after, 'select')
        .map((node) => node.props?.value)
        .filter((value) => typeof value === 'string' && !empty.has(value))
      if (filled.length < 12) failures.push(`suggest: only ${filled.length} selects carry a choice after the click`)
      if (!text.includes('deepseek-v4-pro')) failures.push('suggest: a tie did not resolve toward the stronger sibling')
      if (!text.includes('openai/gpt-6.1-sol')) failures.push('suggest: the second vendor was not used for a comparison role')
    }
  } catch (error) {
    failures.push(`suggest: ${error.message}`)
  }
}

// The pool columns: three of them, each with an add button that opens a dialog.
if (card !== undefined) {
  try {
    const byTag = (node, tag, out = []) => {
      if (!node || typeof node !== 'object') return out
      if (node.type === tag) out.push(node)
      for (const child of node.children ?? []) byTag(child, tag, out)
      return out
    }
    const addButtons = byTag(render(card, { view: 'page' }), 'button')
      .filter((node) => (node.children ?? []).includes('增加'))
    if (addButtons.length !== 3) failures.push(`pools: expected three add buttons, found ${addButtons.length}`)
    else {
      addButtons[0].props.onClick()
      const opened = JSON.stringify(render(card, { view: 'page' }))
      if (!opened.includes('添加模型')) failures.push('pools: the add dialog did not open')
      // the dialog must offer all three choices, not just provider and model
      if (!opened.includes('推理强度')) failures.push('pools: the add dialog has no reasoning level select')
    }
  } catch (error) {
    failures.push(`pools: ${error.message}`)
  }
}


// The documented hook shape: views.grouped('chat').entries. The mark must read it,
// because that is what the shell actually exposes.
{
  const instance = loadClient()
  const component = instance.seats['dsh-pstack-mode-mark']
  const rowsOf = (entries) => (select) => select({ views: { grouped: (kind) => (kind === 'chat' ? { entries } : undefined) } })
  for (const [label, entries, expected] of [
    ['grouped: entered then exited', [{ kind: 'command', data: { name: 'pstack' } }, { kind: 'command', data: { name: 'pstack-off' } }], false],
    ['grouped: entered', [{ kind: 'command', data: { name: 'pstack' } }], true],
    ['grouped: exit then ordinary request', [{ kind: 'command', data: { name: 'pstack-off' } }, { kind: 'user', data: { text: 'hello' } }], false],
  ]) {
    const tree = render(component, {
      sessionId: 'grouped',
      useInput: (select) => select({ draft: '' }),
      useChat: rowsOf(entries),
      useSessions: (select) => select({ byId: { grouped: { status: 'idle' } } }),
    })
    const shown = tree !== null && tree !== undefined
    if (shown !== expected) failures.push(`grouped rows: ${label} expected ${expected ? 'shown' : 'hidden'}`)
  }
}


// Both hooks exist in this shell. useConversation may come back without rows while
// useChat carries them; the reader must not stop at the first empty snapshot.
{
  const instance = loadClient()
  const component = instance.seats['dsh-pstack-mode-mark']
  const tree = render(component, {
    sessionId: 'both-hooks',
    useInput: (select) => select({ draft: '' }),
    useConversation: (select) => select({ views: { grouped: () => ({ entries: [] }) } }),
    useChat: (select) => select({ nodes: [
      { kind: 'command', data: { name: 'pstack' } },
      { kind: 'command', data: { name: 'pstack-off' } },
    ] }),
    useSessions: (select) => select({ byId: { 'both-hooks': { status: 'idle' } } }),
  })
  if (tree !== null && tree !== undefined) failures.push('both hooks: an exit in useChat was ignored when useConversation was empty')
}

// The rendered echo this shell writes for a command is also an exit signal.
{
  const instance = loadClient()
  const component = instance.seats['dsh-pstack-mode-mark']
  const tree = render(component, {
    sessionId: 'echo',
    useInput: (select) => select({ draft: '' }),
    useChat: (select) => select({ nodes: [
      { kind: 'user', data: { text: 'hello' } },
      { kind: 'command', data: { text: 'pstack-off · pstack 已关闭；未重复生成摘要。' } },
    ] }),
    useSessions: (select) => select({ byId: { echo: { status: 'idle' } } }),
  })
  if (tree !== null && tree !== undefined) failures.push('echo: a rendered pstack-off row did not close the mark')
}

if (failures.length === 0) {
  console.log('client half renders: card, pools, and enter/exit markers across all three gates')
} else {
  for (const failure of failures) console.error(failure)
  process.exitCode = 1
}
