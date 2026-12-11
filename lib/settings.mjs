import { detectModels, detectLocalClis, mergedClis } from './detect-models.mjs'

export const MODE_SKILL = 'pstack'
export const MODE_OFF_SKILL = 'pstack-off'
export const DETECTED = detectModels()
export const LOCAL_CLIS = detectLocalClis()

export const ROLES = [
  { key: 'feature-refactoring', label: '开发重构', shape: 'single', upstream: 'feature, refactoring' },
  { key: 'bug-fix', label: '缺陷修复', shape: 'single', upstream: 'bug-fix' },
  { key: 'perf-issue', label: '性能优化', shape: 'single', upstream: 'perf-issue' },
  { key: 'hillclimb', label: '持续优化', shape: 'single', upstream: 'hillclimb' },
  { key: 'judgment-and-prose', label: '评审撰文', shape: 'single', upstream: 'judgment and prose' },
]

/**
 * The multi-model jobs used to be roles. They are not the same kind of thing: a
 * role names one model, a multi-model job names a capability tier and lets the
 * pool supply the members. Three tiers cover every job, and the mapping from job
 * to tier is fixed rather than configurable - that is the part a human should not
 * have to keep consistent.
 */
export const POOLS = [
  { key: 'strong', label: '强', hint: '错了代价高：开发重构、性能优化、评审撰文' },
  { key: 'medium', label: '中', hint: '要推理但范围窄：缺陷修复、对抗评审' },
  { key: 'weak', label: '弱', hint: '反复跑的活：持续优化、并行执行' },
]

/** Which pool each multi-model job draws from, and the vendor rule it carries. */
const POOL_USE = [
  ['方案竞选', '一条强、一条中，且两者不同厂商'],
  ['交叉评审', '强池，且不是作者的厂商'],
  ['并行执行', '弱池，分片之间不必不同'],
  ['对抗评审', '中池，且不同厂商'],
]

/** Keys a profile written before this change may still carry, and where they land. */
export const LEGACY_ROLES = {
  code: 'feature-refactoring',
  judgment: 'judgment-and-prose',
  verification: 'interrogate-reviewers',
  requirements: 'judgment-and-prose',
  fanout: 'swarm-workers',
}

/** Retired multi-model roles, and the pool their stored routes move into. */
export const LEGACY_POOLS = {
  'arena-runners': 'strong',
  'arena-cross-judge': 'strong',
  'swarm-workers': 'weak',
  'interrogate-reviewers': 'medium',
}

export const DEFAULTS = {
  aliases: '',
  autoInvoke: false,
  decisionLog: 'decisions.tsv',
  verificationBar: 'standard',
  verificationCli: '',
  extraClis: '',
  pools: { strong: '', medium: '', weak: '' },
  efforts: {},
  collaboration: 'gated',
  exitCompactMinTokens: 8000,
}

export function normalizeConfig(config) {
  const merged = { ...DEFAULTS, ...(config ?? {}) }
  // `alias` was the single-name field before the aliases list existed.
  const rawAliases = typeof merged.aliases === 'string' ? merged.aliases : String(merged.alias ?? DEFAULTS.aliases)
  return {
    exitCompactMinTokens: Number.isFinite(merged.exitCompactMinTokens) && merged.exitCompactMinTokens >= 0
      ? Math.floor(merged.exitCompactMinTokens) : DEFAULTS.exitCompactMinTokens,
    aliases: rawAliases
      .split(',')
      .map((name) => name.trim())
      .filter((name) => name !== '' && name !== MODE_SKILL),
    autoInvoke: merged.autoInvoke === true,
    decisionLog: typeof merged.decisionLog === 'string' && merged.decisionLog.trim() !== ''
      ? merged.decisionLog.trim()
      : DEFAULTS.decisionLog,
    verificationBar: merged.verificationBar === 'strict' ? 'strict' : 'standard',
    cliPaths: Object.fromEntries(
      LOCAL_CLIS.map((cli) => {
        const value = merged.cliPaths?.[cli.id]
        return [cli.id, typeof value === 'string' ? value.trim() : '']
      }),
    ),
    extraClis: typeof merged.extraClis === 'string' ? merged.extraClis : '',
    pools: Object.fromEntries(
      POOLS.map(({ key }) => {
        const written = Object.prototype.hasOwnProperty.call(merged.pools ?? {}, key)
        const own = merged.pools?.[key]
        const resolved = typeof own === 'string' ? own.trim() : ''
        // a written pool is the answer even when empty; emptying a pool must stick
        if (written) return [key, resolved]
        // a profile written while these were roles still holds real routes
        for (const [oldKey, pool] of Object.entries(LEGACY_POOLS)) {
          if (pool !== key) continue
          const legacy = merged.models?.[oldKey]
          if (typeof legacy === 'string' && legacy !== '' && legacy !== 'inherit') return [key, legacy]
        }
        // the retired review panel was a free-form member list; its members are
        // the medium tier by definition
        if (key === 'medium' && typeof merged.reviewPanel === 'string' && merged.reviewPanel.trim() !== '') {
          return [key, merged.reviewPanel.trim()]
        }
        return [key, '']
      }),
    ),
    collaboration: ['always', 'per-task'].includes(merged.collaboration) ? merged.collaboration : 'gated',
    efforts: Object.fromEntries(
      ROLES.map(({ key }) => {
        const value = merged.efforts?.[key]
        return [key, typeof value === 'string' ? value.trim() : '']
      }),
    ),
    verificationCli: typeof merged.verificationCli === 'string' && LOCAL_CLIS.some((cli) => cli.id === merged.verificationCli)
      ? merged.verificationCli
      : '',
    models: Object.fromEntries(
      ROLES.map(({ key }) => {
        const written = Object.prototype.hasOwnProperty.call(merged.models ?? {}, key)
        if (written) {
          const value = merged.models[key]
          return [key, typeof value === 'string' && value !== '' ? value : 'inherit']
        }
        // Never written under this key: an older profile may hold the same intent
        // under a retired name, and that value fills the role once.
        for (const [oldKey, target] of Object.entries(LEGACY_ROLES)) {
          if (target !== key) continue
          const legacy = merged.models?.[oldKey]
          if (typeof legacy === 'string' && legacy !== '' && legacy !== 'inherit') return [key, legacy]
        }
        return [key, 'inherit']
      }),
    ),
  }
}

export function renderSettings(settings, health, collaborationPanel = false) {
  const lines = [
    '',
    '## Active settings',
    '',
    `- Command: \`/${MODE_SKILL}\` to enter, \`/${MODE_OFF_SKILL}\` to leave${settings.aliases.length === 0 ? '' : ` (also ${settings.aliases.map((a) => `\`/${a}\``).join(', ')})`}.`,
    `- Decision log: \`${settings.decisionLog}\`. One row per decision, append only.`,
  ]
  if (settings.verificationBar === 'strict') {
    lines.push('- Verification bar: strict. Never report a task complete without pasting the command output that proves it. A claim without output is reported as NOT VERIFIED.')
  } else {
    lines.push('- Verification bar: standard. State what you ran and what it showed.')
  }
  lines.push('- Auto-invoke: ' + (settings.autoInvoke ? 'on. This mode may be selected without the human typing it.' : 'off. The human starts it by name.'))
  lines.push(collaborationPanel
    ? '- Collaboration display: `pstack_collaboration` is available. Follow the panel protocol in Show the collaboration: start before spawning, finish after results and verification. The panel observes real child events.'
    : '- Collaboration display: live panels are unavailable in this host. Use attributed public progress and results in ordinary replies; never claim a live panel exists.')
  lines.push('- An explicit `/pstack-off` ends this discipline until the user explicitly re-enters, including under the always gate. Continue in the same agent; do not spawn a classifier or execution child for ordinary follow-ups. Afterwards each request stands on what it needs: one that names what it wants is answered from itself, one that points at earlier work is answered from the compacted summary rather than the full transcript.')
  if (settings.models !== undefined) {
    // Each route is named by its three parts, which is the shape a delegation
    // takes: a joined `provider/model` string hides whether the effort was
    // chosen or inherited, and hides when two routes were meant.
    const one = (route, effort) => {
      if (route === 'inherit') return 'inherit (the session model, no override)'
      if (route.startsWith('cli:')) return `local CLI \`${route.slice(4)}\``
      const cut = route.indexOf('/')
      if (cut === -1) return `\`${route}\``
      const suffix = effort === undefined || effort === '' ? '' : ` reasoningEffort=${effort}`
      return `provider=${route.slice(0, cut)} model=${route.slice(cut + 1)}${suffix}`
    }
    const chosen = ROLES.map(({ key, label }) => {
      const value = settings.models[key] ?? 'inherit'
      const parts = value.split(',').map((part) => part.trim()).filter((part) => part !== '')
      const effort = settings.efforts?.[key]
      const described = parts.length > 1
        ? parts.map((part) => one(part, '')).join(' + ')
        : one(value, effort)
      return `${label} [${key}] → ${described}`
    }).join('; ')
    lines.push(`- Roles: ${chosen}.`)
    lines.push('- Passing a role to a delegation means naming `provider`, `model` and, when set, `reasoning_effort`; omitting all three is what inheritance means. A role holding several routes is run route by route, and its answer is the comparison, not an average.')
  }
  if (settings.collaboration === 'gated') {
    lines.push('- Collaboration gate: gated. Single-model until `/pstack` is declared in this session; once declared, the roles and pools above stay live for the rest of the conversation. Without a declaration, work as one model and do not fan out.')
  } else if (settings.collaboration === 'per-task') {
    lines.push('- Collaboration gate: per-task. You are in the mode because the request that opened this task declared `/pstack`. Apply the discipline to that task only. When you report it finished, the mode ends: the next request is handled as one model unless it declares `/pstack` again. Do not carry checklists, gates or delegation habits into the next task.')
  } else {
    lines.push('- Collaboration gate: open. The roles above may be used even before `/pstack` is declared.')
  }
  if (Array.isArray(health) && health.length > 0) {
    const described = health.map((row) => {
      if (!row.served) return `\`${row.route}\` served=no (${row.error})`
      const effort = row.efforts.length === 0
        ? 'no reasoning levels'
        : `${row.efforts.join(',')}${row.defaultEffort === '' ? '' : ` default=${row.defaultEffort}`}`
      return `\`${row.route}\` served=yes ${effort}`
    }).join('; ')
    lines.push(`- Route health, asked of the host just now: ${described}. A route reported served=no is dead for this session; say so instead of delegating to it.`)
  }
  if (settings.pools !== undefined) {
    const described = POOLS.map(({ key, label }) => {
      const value = String(settings.pools[key] ?? '').trim()
      if (value === '') return `${label}池 → (empty, fall back to the session model)`
      return `${label}池 → ${value.split(',').map((entry) => {
        const trimmed = entry.trim()
        const at = trimmed.indexOf('@')
        if (at === -1) return `\`${trimmed}\``
        return `\`${trimmed.slice(0, at)}\` (reasoningEffort=${trimmed.slice(at + 1)})`
      }).join(', ')}`
    }).join('; ')
    lines.push(`- Model pools: ${described}.`)
    lines.push(`- Who draws from what: ${POOL_USE.map(([job, rule]) => `${job} takes ${rule}`).join('; ')}. Inside a pool, take the first route that resolves; an empty pool means the session model.`)
  }
  const cliRoles = ROLES.filter(({ key }) => String(settings.models[key] ?? '').startsWith('cli:'))
  if (cliRoles.length > 0) {
    const names = cliRoles.map(({ key, label }) => {
      const cli = mergedClis(settings).find((c) => `cli:${c.id}` === settings.models[key])
      return `${label} → \`${cli?.id ?? String(settings.models[key]).slice(4)}\` (${cli?.path ?? 'not on PATH'})`
    }).join('; ')
    lines.push(`- Delegated to a local CLI: ${names}. Run that binary with its own non-interactive flags instead of \`subagent(model=…)\`; ask the human once if a flag is unclear.`)
  }
  if (settings.verificationCli !== '') {
    lines.push(`- Verification side: the \`${settings.verificationCli}\` CLI, run as an independent reviewer, because a verdict from the author's own model is not a verdict.`)
  }
  if (DETECTED.routes.length > 0) {
    lines.push(`- Routes this host reports: ${DETECTED.routes.map((r) => `\`${r}\``).join(', ')}. Keys configured: ${DETECTED.keys.join(', ') || 'none'}.`)
  }
  lines.push('')
  return lines.join('\n')
}
