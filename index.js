/**
 * dsh-pstack: bundled skill provider.
 *
 * Registers every skill listed in `assets/registry.json`, which
 * `scripts/build-registry.mjs` generates from the bundled SKILL.md frontmatter.
 * The mode skill is registered under the configured command name, and its body
 * carries the active settings so the model reads them instead of guessing.
 *
 * @module dsh-pstack
 */

import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { detectModels, detectLocalClis, scanLocalClis } from './lib/detect-models.mjs'
import { registerExitCommand } from './lib/exit-mode.mjs'
import { registerEnterCommand } from './lib/enter-mode.mjs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const PROVIDER_NAME = 'pstack'

/**
 * Rank of packaged skill providers, matching `BUNDLED_SKILL_RANK` in
 * `@deepseek-ai/dsh-skill`. Local roots (project 100/200, custom 300, user
 * 400/500) win a name collision, so a workspace copy can override this one.
 */
const BUNDLED_RANK = 600

const ASSETS_DIR = fileURLToPath(new URL('./assets/', import.meta.url))
const REGISTRY_FILE = new URL('./assets/registry.json', import.meta.url)

/** The skill whose body is the mode, and the command name it must answer to. */
const MODE_SKILL = 'pstack'
/** The one other command: the door out of the mode. */
const MODE_OFF_SKILL = 'pstack-off'

/** What this machine reports: model routes, credential names, and where that came from. */
const DETECTED = detectModels()

/**
 * Which door each session used last, newest first.
 *
 * Memory only, per session, gone on restart. The mark needs one authoritative
 * answer and the conversation transcript is a shape this build keeps changing; a
 * value that cannot outlive the process cannot lie across sessions.
 */
const MODE_STATE = new Map()

function modeSessionId(id) {
  return typeof id === 'string' && id.trim() !== ''
    ? `session-${id.trim().replace(/^session-/, '')}` : undefined
}

/** Remember the last door this session used, and drop anything ancient. */
function rememberMode(sessionId, mode) {
  if (typeof sessionId !== 'string' || sessionId === '') return
  MODE_STATE.set(modeSessionId(sessionId), { mode, at: Date.now() })
  if (MODE_STATE.size > 64) {
    for (const [key, value] of MODE_STATE) {
      if (Date.now() - value.at > 12 * 60 * 60 * 1000) MODE_STATE.delete(key)
    }
  }
}

/** Cached capability rows, so a suggestion does not re-interrogate every model. */
let CAPABILITY = { at: 0, data: null }

/** Local coding-agent CLIs DSH is configured to drive over ACP. */
const LOCAL_CLIS = detectLocalClis()

/** A route list role holds several routes; a single role holds exactly one. */
/**
 * The configured roles use upstream names, with the same split between one route and a
 * list. Upstream spells two of them with a comma and a conjunction; these keys
 * are kebab-case so a key never looks like a route list, and each description
 * carries the upstream name.
 */
const ROLES = [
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
const POOLS = [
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
const LEGACY_ROLES = {
  code: 'feature-refactoring',
  judgment: 'judgment-and-prose',
  verification: 'interrogate-reviewers',
  requirements: 'judgment-and-prose',
  fanout: 'swarm-workers',
}

/** Retired multi-model roles, and the pool their stored routes move into. */
const LEGACY_POOLS = {
  'arena-runners': 'strong',
  'arena-cross-judge': 'strong',
  'swarm-workers': 'weak',
  'interrogate-reviewers': 'medium',
}

const DEFAULTS = {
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

/**
 * Load the host's schemastery so the settings form is a native Config graph.
 * Packages shipped with dsh resolve from the installation, not from this
 * package, so the specifier is resolved from there rather than imported bare.
 * @returns the schema factory, or undefined when the host cannot supply it.
 */
function installAnchors() {
  const anchors = new Set()
  const push = (path) => {
    if (typeof path === 'string' && path !== '') anchors.add(path)
  }
  push(process.env.DSH_INSTALL_DIR)
  // Desktop ships the CLI inside app.asar; the Host process has no DSH_INSTALL_DIR.
  push(join(process.resourcesPath ?? '', 'app.asar', 'dsh', 'node_modules', '@deepseek-ai', 'dsh'))
  push(join(process.resourcesPath ?? '', 'app', 'node_modules', '@deepseek-ai', 'dsh'))
  return [...anchors]
}

async function loadSchema() {
  const require = createRequire(import.meta.url)
  for (const anchor of installAnchors()) {
    try {
      const entry = require.resolve('@deepseek-ai/schemastery', { paths: [anchor] })
      const module = await import(pathToFileURL(entry).href)
      const factory = module.default ?? module
      if (typeof factory?.object === 'function') return factory
    } catch {
      // try the next anchor
    }
  }
  return undefined
}

const schema = await loadSchema()

/**
 * Plugin settings, rendered by the plugin settings page.
 * Every field changes what the provider serves; none is decorative.
 */
export const Config = schema === undefined
  ? undefined
  : schema.object({
    aliases: schema
      .string()
      .default(DEFAULTS.aliases)
      .description('备用指令名，逗号分隔，与 /pstack 等价。默认留空：只保留 /pstack。'),
    autoInvoke: schema
      .boolean()
      .default(DEFAULTS.autoInvoke)
      .description('允许模型自动触发该模式。开启后 /pstack 的说明会进入每轮模型 catalog，占用上下文。'),
    decisionLog: schema
      .string()
      .default(DEFAULTS.decisionLog)
      .description('决策日志路径。长任务与无人值守运行时，模式按这个路径写 decisions.tsv。'),
    collaboration: schema
      .union([schema.const('gated'), schema.const('always'), schema.const('per-task')])
      .default('gated')
      .description('多模型协作什么时候启用。gated：本次会话里声明过 /pstack 之后一直有效；per-task：只对声明它的那次任务有效，任务结束即回到普通行为；always：随时可协作。'),
    exitCompactMinTokens: schema.number().min(0).default(8000)
      .description('退出模式时触发原生压缩的历史 Token 门槛，不计系统提示。默认 8000；短对话不付摘要成本。'),
    efforts: schema
      .object(
        Object.fromEntries(
          ROLES.map(({ key, label }) => [key, schema.string().default('').description(`${label} 的推理等级；留空跟随模型默认`)]),
        ),
      )
      .description('每个角色的推理等级。可选值来自模型的适配器；留空表示不指定。'),
    pools: schema
      .object(
        Object.fromEntries(
          POOLS.map((pool) => [
            pool.key,
            schema.string().default('').description(`${pool.label}档模型池，逗号分隔。${pool.hint}`),
          ]),
        ),
      )
      .description('多模型任务的模型池。角色只指定单个模型，需要多个模型的任务从这三档里取。'),
    extraClis: schema
      .string()
      .default('')
      .description('额外添加的本地 CLI，每行 `id=/绝对路径`。扫描到的和 ACP 配置里的不用写进来。'),
    cliPaths: schema
      .object(
        Object.fromEntries(
          LOCAL_CLIS.map((cli) => [cli.id, schema.string().default('').description(`${cli.id} 的可执行文件路径；留空则用 PATH 里的 ${cli.command}`)]),
        ),
      )
      .description('本地 CLI（ACP 后端）的路径修正。填了就以它为准，用来补 PATH 里找不到的 codex / kimi。'),
    verificationCli: schema
      .string()
      .default('')
      .description('验证侧用哪个本地 CLI 做独立评审（与作者不同厂商）。留空表示用「验证复核」角色选的模型。'),
    models: schema
      .object(
        Object.fromEntries(
          ROLES.map(({ key, label, shape }) => [
            key,
            schema.string().default('inherit')
              .description(`${label}。${shape === 'list' ? '可逗号分隔多条路由。' : '只允许一条路由。'}可选：inherit 或 provider/model。`),
          ]),
          ...Object.keys(LEGACY_ROLES).map((key) => [
            key,
            schema.string().default('inherit').description(`已废弃：旧键，值会迁移到「${LEGACY_ROLES[key]}」。`),
          ]),
        ),
      )
      .description(
        DETECTED.routes.length === 0
          ? '这台机器上没有检测到模型路由，全部继承父会话。'
          : `检测到的模型路由：${DETECTED.routes.join('、')}。已配置的密钥：${DETECTED.keys.join('、') || '(无)'}。每个角色选一个，inherit 表示跟随父会话。`,
      ),
    verificationBar: schema
      .union([schema.const('standard'), schema.const('strict')])
      .default(DEFAULTS.verificationBar)
      .description('验证门槛。strict 要求每次声明完成前贴出命令输出，没有输出一律按未验证上报。'),
  })

/** @type {Map<string, object> | undefined} */
let registryCache = undefined

async function loadRegistry() {
  if (registryCache !== undefined) return registryCache
  const registry = JSON.parse(await readFile(REGISTRY_FILE, 'utf8'))
  registryCache = registry.entries
  return registryCache
}

function normalizeConfig(config) {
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

/**
 * Ask the host what it can still serve for every route this profile names.
 *
 * A saved route can rot: a provider loses its key, a model is retired. The model
 * reads the skill once and keeps working from that text, so the text has to say
 * which of its own routes are alive right now.
 */
async function routeHealth(ctx, settings) {
  const rows = []
  for (const route of routesInUse(settings)) {
    if (!route.includes('/')) continue
    const info = await routeEfforts(ctx, route)
    rows.push({
      route,
      served: info.error === '',
      efforts: info.efforts,
      defaultEffort: info.defaultEffort ?? '',
      error: info.error,
    })
  }
  return rows
}

/** The settings block appended to the mode body, so the model reads what the human set. */
function renderSettings(settings, health) {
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

function buildCandidates(entries, settings, nativeExit, nativeEnter) {
  const byName = new Map()
  for (const entry of entries) {
    const isMode = entry.group === 'router' || entry.name === MODE_SKILL
    const name = isMode ? MODE_SKILL : entry.name
    const bodyPath = `${ASSETS_DIR}${entry.body}`
    byName.set(name, {
      name,
      description: entry.description,
      ...(entry.whenToUse === undefined ? {} : { whenToUse: entry.whenToUse }),
      invocation: {
        // Native exit owns its palette entry; skill-only hosts keep a fallback.
        modelInvocable: isMode ? settings.autoInvoke : entry.modelInvocable === true,
        // A command that registers takes the palette slot; the skill keeps serving
        // the body, and stays a command only when no command could be registered.
        userInvocable: isMode ? !nativeEnter : (entry.name === MODE_OFF_SKILL && !nativeExit),
      },
      provider: PROVIDER_NAME,
      source: 'bundled',
      resourceBase: { kind: 'directory', path: entry.resourceBase === './' ? ASSETS_DIR : `${ASSETS_DIR}${entry.resourceBase}` },
      rank: BUNDLED_RANK,
      locator: { name, body: bodyPath, mode: isMode },
      path: bodyPath,
    })
  }

  const mode = byName.get(MODE_SKILL)
  if (mode !== undefined) {
    for (const alias of settings.aliases) {
      if (byName.has(alias)) continue
      byName.set(alias, { ...mode, name: alias, locator: { ...mode.locator, name: alias } })
    }
  }

  return byName
}

function createProvider(ctx, settings, nativeExit, nativeEnter) {
  let cachedNames = undefined

  async function candidates() {
    if (cachedNames !== undefined) return cachedNames
    cachedNames = buildCandidates(await loadRegistry(), settings, nativeExit, nativeEnter)
    return cachedNames
  }

  return {
    name: PROVIDER_NAME,
    async list() {
      return [...(await candidates()).values()]
    },
    async get(candidate) {
      const known = (await candidates()).get(candidate.name)
      if (known === undefined || known.locator.body !== candidate.locator?.body) {
        throw new Error(`pstack does not serve a skill named ${String(candidate.name)}`)
      }
      const body = await readFile(known.locator.body, 'utf8')
      return {
        name: known.name,
        description: known.description,
        ...(known.whenToUse === undefined ? {} : { whenToUse: known.whenToUse }),
        invocation: known.invocation,
        provider: known.provider,
        source: known.source,
        resourceBase: known.resourceBase,
        path: known.path,
        content: known.locator.mode ? `${body}${renderSettings(settings, await routeHealth(ctx, settings))}` : body,
      }
    },
  }
}

const ROUTE = '/dsh-pstack'

/**
 * The CLIs worth showing: what settings configured, what the human added, and
 * what a scan found. Configured entries win, because their path is a decision.
 * @param {object} settings - normalized plugin config.
 * @returns {{ id: string, command?: string, path?: string, available: boolean, source: string }[]}
 */
function mergedClis(settings) {
  const byId = new Map()
  for (const cli of detectLocalClis({ overrides: settings.cliPaths })) {
    byId.set(cli.id, { ...cli, source: 'acp' })
  }
  for (const line of String(settings.extraClis ?? '').split('\n')) {
    const [rawId, ...rest] = line.split('=')
    const id = (rawId ?? '').trim()
    const path = rest.join('=').trim()
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id) || path === '' || byId.has(id)) continue
    byId.set(id, { id, command: path, path, available: existsSync(path), source: 'extra' })
  }
  for (const cli of scanLocalClis()) {
    if (!byId.has(cli.id)) byId.set(cli.id, cli)
  }
  // A CLI that is not on this machine does not exist as far as this card is
  // concerned. It never reaches the payload, so nothing downstream has to hide
  // it; installing it, or adding a path, is what brings it into being.
  return [...byId.values()]
    .filter((cli) => cli.available === true)
    .sort((a, b) => a.id.localeCompare(b.id))
}

/**
 * Every model route this host can actually call, asked of the `llm` service.
 * The settings files only record what was picked; the provider adapters are the
 * authority on what exists.
 * @param ctx - Cordis context.
 * @returns {Promise<string[]>} `provider/model` routes, or the file-detected ones.
 */
/**
 * What this host can actually call, asked of the `llm` service.
 *
 * Each provider answers separately so one unreachable provider cannot erase the
 * others, and a provider that fails is reported instead of being silently
 * dropped - an empty model list and a broken provider look identical in a
 * dropdown, and only one of them is the user's fault.
 *
 * @param ctx - Cordis context.
 * @returns {Promise<{providers: object[], errors: object[]}>}
 */
async function collectCatalogue(ctx) {
  const llm = ctx.get('llm')
  const providers = []
  const errors = []
  if (llm === undefined) {
    return { providers: [], errors: [{ provider: '*', message: 'this profile exposes no llm service' }] }
  }
  let declared
  try {
    declared = llm.listProviders()
  } catch (error) {
    return { providers: [], errors: [{ provider: '*', message: String(error?.message ?? error) }] }
  }
  for (const entry of declared) {
    const provider = typeof entry === 'string' ? entry : entry.id
    try {
      const models = await llm.listModels(provider)
      providers.push({
        provider,
        models: models.map((model) => (typeof model === 'string' ? model : model.id)),
      })
    } catch (error) {
      errors.push({ provider, message: String(error?.message ?? error) })
    }
  }
  return { providers, errors }
}

/** Flatten a catalogue into `provider/model` routes. */
function routesOf(catalogue) {
  const routes = []
  for (const entry of catalogue.providers) {
    for (const model of entry.models) routes.push(`${entry.provider}/${model}`)
  }
  return routes
}

/**
 * What one model advertises for reasoning effort, or why it could not say.
 * @param ctx - Cordis context.
 * @param route - `provider/model`.
 */
async function routeEfforts(ctx, route) {
  const llm = ctx.get('llm')
  const cut = route.indexOf('/')
  if (llm === undefined || cut === -1) return { efforts: [], defaultEffort: '', error: 'no llm service' }
  try {
    const info = await llm.resolveModelInfo(route.slice(0, cut), route.slice(cut + 1))
    return {
      efforts: (info.reasoning?.efforts ?? []).map((effort) => effort.id),
      defaultEffort: info.reasoning?.defaultEffort ?? '',
      error: '',
    }
  } catch (error) {
    return { efforts: [], defaultEffort: '', error: String(error?.message ?? error) }
  }
}

/** Routes the current settings actually name, so effort lookups stay bounded. */
function routesInUse(settings) {
  const found = new Set()
  for (const [role, value] of Object.entries(settings.models ?? {})) {
    if (typeof value !== 'string' || value === 'inherit' || value.startsWith('cli:')) continue
    for (const part of value.split(',')) {
      const route = part.trim()
      if (route.includes('/')) found.add(route)
    }
  }
  // pool entries carry an optional effort, so strip it before asking about routes
  for (const value of Object.values(settings.pools ?? {})) {
    for (const part of String(value).split(',')) {
      const route = part.trim().split('@')[0]
      if (route.includes('/')) found.add(route)
    }
  }
  return [...found]
}

/**
 * Serves the configuration card's data and accepts its writes.
 *
 * The browser half cannot read this machine, and a client plugin has no host
 * channel here, so the Host publishes one authorized loopback route. Values are
 * validated against what detection actually reported, so the card cannot write
 * a route this machine does not have.
 *
 * @param ctx - Cordis context.
 */
function registerConfigRoute(ctx, settings) {
  const webServer = ctx.get('webServer')
  if (webServer === undefined || typeof webServer.register !== 'function') return

  const handler = async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://dsh.internal')
    const send = (status, body) => {
      const payload = JSON.stringify(body)
      res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) })
      res.end(payload)
    }

    const sub = url.pathname.startsWith(`/api${ROUTE}`) ? url.pathname.slice(4) : url.pathname
    if (sub === `${ROUTE}/avatar.webp` || sub === `${ROUTE}/avatar.png`) {
      try {
        const bytes = await readFile(new URL('./assets/avatar/potato-sister.webp', import.meta.url))
        res.writeHead(200, { 'content-type': 'image/webp', 'content-length': bytes.length, 'cache-control': 'max-age=3600' })
        res.end(bytes)
      } catch {
        res.writeHead(404)
        res.end('no avatar')
      }
      return
    }

    if (sub === `${ROUTE}/mode`) {
      const id = url.searchParams.get('session') ?? ''
      let entry = MODE_STATE.get(modeSessionId(id))
      let fallback = false
      if (entry === undefined && MODE_STATE.size === 1) {
        // One session on record and the browser asked about another id: that single
        // record is the answer, and saying so keeps a mismatch diagnosable.
        entry = [...MODE_STATE.values()][0]
        fallback = entry !== undefined
      }
      // `known: false` plus the ids actually on record is what makes a mismatch
      // between the browser's session id and the agent's visible in one line.
      send(200, {
        ok: true,
        mode: entry === undefined ? '' : entry.mode,
        at: entry?.at ?? 0,
        known: entry !== undefined,
        fallback,
        asked: id,
        onRecord: [...MODE_STATE.keys()].slice(-3),
      })
      return
    }

    if (sub === `${ROUTE}/models`) {
      const llm = ctx.get('llm')
      if (llm === undefined) {
        send(503, { ok: false, reason: 'no llm service in this context' })
        return
      }
      if (CAPABILITY.data !== null && Date.now() - CAPABILITY.at < 10 * 60 * 1000) {
        send(200, { ok: true, models: CAPABILITY.data, cached: true })
        return
      }
      const catalogue = await collectCatalogue(ctx)
      const rows = []
      for (const entry of catalogue.providers) {
        for (const model of entry.models) {
          const route = `${entry.provider}/${model}`
          try {
            const info = await llm.resolveModelInfo(entry.provider, model)
            rows.push({
              route,
              provider: entry.provider,
              model,
              name: typeof info.name === 'string' ? info.name : model,
              contextWindow: info.context?.contextWindow ?? 0,
              maxTokens: info.defaultMaxTokens ?? 0,
              efforts: (info.reasoning?.efforts ?? []).map((effort) => effort.id),
              defaultEffort: info.reasoning?.defaultEffort ?? '',
              modalities: info.inputModalities ?? [],
            })
          } catch (error) {
            rows.push({ route, provider: entry.provider, model, error: String(error?.message ?? error) })
          }
        }
      }
      CAPABILITY = { at: Date.now(), data: rows }
      send(200, { ok: true, models: rows, errors: catalogue.errors, cached: false })
      return
    }

    if (sub === `${ROUTE}/skills`) {
      const skills = ctx.get('skills')
      if (skills === undefined || typeof skills.list !== 'function') {
        send(503, { ok: false, reason: 'no skills service in this context' })
        return
      }
      try {
        const summaries = await skills.list()
        send(200, {
          ok: true,
          total: summaries.length,
          skills: summaries.map((entry) => ({
            name: entry.name,
            provider: entry.provider,
            source: entry.source,
            path: entry.path ?? '',
            modelInvocable: entry.invocation?.modelInvocable === true,
            userInvocable: entry.invocation?.userInvocable === true,
            description: entry.description,
          })),
        })
      } catch (error) {
        send(500, { ok: false, reason: String(error?.message ?? error) })
      }
      return
    }

    if (sub === `${ROUTE}/efforts`) {
      const route = url.searchParams.get('route') ?? ''
      const cut = route.indexOf('/')
      if (cut === -1) {
        send(400, { ok: false, reason: 'route must be provider/model' })
        return
      }
      const llm = ctx.get('llm')
      if (llm === undefined) {
        send(200, { ok: true, efforts: [] })
        return
      }
      try {
        const info = await llm.resolveModelInfo(route.slice(0, cut), route.slice(cut + 1))
        send(200, { ok: true, efforts: (info.reasoning?.efforts ?? []).map((e) => e.id), default: info.reasoning?.defaultEffort ?? '' })
      } catch (error) {
        send(200, { ok: false, efforts: [], reason: String(error?.message ?? error) })
      }
      return
    }

    if (sub !== `${ROUTE}/config`) {
      res.writeHead(404)
      res.end('not found')
      return
    }

    if (req.method === 'GET') {
      const catalogue = await collectCatalogue(ctx)
      const annotations = {}
      for (const route of routesInUse(settings)) {
        annotations[route] = await routeEfforts(ctx, route)
      }
      send(200, {
        ok: true,
        routes: routesOf(catalogue),
        catalogue: catalogue.providers,
        discoveryErrors: catalogue.errors,
        annotations: annotations,
        keys: DETECTED.keys,
        acp: mergedClis(settings),

        config: settings,
      })
      return
    }

    if (req.method !== 'POST') {
      send(405, { ok: false, reason: 'method not allowed' })
      return
    }

    const editor = ctx.get('configEditor')
    if (editor === undefined || typeof editor.edit !== 'function') {
      send(503, { ok: false, reason: 'this profile cannot save configuration' })
      return
    }

    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    let body
    try {
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    } catch {
      send(400, { ok: false, reason: 'body is not JSON' })
      return
    }

    const cliIds = mergedClis(settings).filter((cli) => cli.available).map((cli) => `cli:${cli.id}`)
    const liveCatalogue = await collectCatalogue(ctx)
    const allowed = new Set(['inherit', ...routesOf(liveCatalogue), ...cliIds])
    const models = {}
    for (const { key, shape } of ROLES) {
      const value = body?.models?.[key]
      if (value === undefined) continue
      if (typeof value !== 'string') {
        send(400, { ok: false, reason: `models.${key} must be a string` })
        return
      }
      const parts = value.split(',').map((part) => part.trim()).filter((part) => part !== '')
      if (shape === 'single' && parts.length > 1) {
        send(400, { ok: false, reason: `models.${key}: a single-route role cannot hold a comma-separated list` })
        return
      }
      for (const part of parts) {
        if (!allowed.has(part)) {
          send(400, { ok: false, reason: `models.${key}: ${part} is not one of ${[...allowed].join(', ')}` })
          return
        }
      }
      models[key] = shape === 'list' ? parts.join(',') : value
    }

    const patch = { models: { ...(body?.models ?? {}) } }

    if (body?.cliPaths !== undefined) {
      const paths = {}
      for (const cli of LOCAL_CLIS) {
        const value = body.cliPaths[cli.id]
        if (value === undefined) continue
        if (typeof value !== 'string') {
          send(400, { ok: false, reason: `cliPaths.${cli.id} must be a string` })
          return
        }
        paths[cli.id] = value.trim()
      }
      patch.cliPaths = paths
    }

    if (body?.pools !== undefined) {
      const pools = {}
      for (const { key } of POOLS) {
        const value = body.pools[key]
        if (value === undefined) continue
        if (typeof value !== 'string') {
          send(400, { ok: false, reason: `pools.${key} must be a comma-separated string` })
          return
        }
        const parts = value.split(',').map((part) => part.trim()).filter((part) => part !== '')
        for (const part of parts) {
          const at = part.indexOf('@')
          const route = at === -1 ? part : part.slice(0, at)
          const effort = at === -1 ? '' : part.slice(at + 1).trim()
          if (!allowed.has(route)) {
            send(400, { ok: false, reason: `pools.${key}: ${route} is not one of ${[...allowed].join(', ')}` })
            return
          }
          if (effort !== '' && route.includes('/')) {
            const info = await routeEfforts(ctx, route)
            if (info.error !== '') {
              send(400, { ok: false, reason: `pools.${key}: cannot verify ${route} - ${info.error}` })
              return
            }
            if (info.efforts.length === 0) {
              send(400, {
                ok: false,
                reason: `pools.${key}: ${route} advertises no reasoning levels, so drop the level or pick another route`,
              })
              return
            }
            if (!info.efforts.includes(effort)) {
              send(400, {
                ok: false,
                reason: `pools.${key}: ${effort} is not offered by ${route} (${info.efforts.join(', ')})`,
              })
              return
            }
          }
        }
        pools[key] = parts.join(',')
      }
      patch.pools = pools
    }

    if (body?.efforts !== undefined) {
      const efforts = {}
      for (const { key, shape } of ROLES) {
        const value = body.efforts[key]
        if (value === undefined) continue
        if (typeof value !== 'string') {
          send(400, { ok: false, reason: `efforts.${key} must be a string` })
          return
        }
        const trimmed = value.trim()
        // An effort is only meaningful against a model that advertises it. The
        // model's own adapter is the authority, so ask it rather than trusting
        // a hand-written list that drifts when a provider changes.
        if (trimmed !== '' && shape === 'single') {
          const route = models[key] ?? settings.models[key]
          if (typeof route === 'string' && route.includes('/') && route !== 'inherit') {
            const info = await routeEfforts(ctx, route)
            if (info.error === '' && info.efforts.length > 0 && !info.efforts.includes(trimmed)) {
              send(400, {
                ok: false,
                reason: `efforts.${key}: ${trimmed} is not offered by ${route} (${info.efforts.join(', ')})`,
              })
              return
            }
          }
        }
        efforts[key] = trimmed
      }
      patch.efforts = efforts
    }

    if (body?.extraClis !== undefined) {
      if (typeof body.extraClis !== 'string') {
        send(400, { ok: false, reason: 'extraClis must be a string of id=/path lines' })
        return
      }
      const lines = body.extraClis.split('\n').map((line) => line.trim()).filter((line) => line !== '')
      for (const line of lines) {
        const [id, ...rest] = line.split('=')
        if (!/^[a-z0-9][a-z0-9-]*$/.test((id ?? '').trim()) || rest.join('=').trim() === '') {
          send(400, { ok: false, reason: `extraClis line must be id=/absolute/path, got: ${line}` })
          return
        }
      }
      patch.extraClis = lines.join('\n')
    }

    if (body?.verificationCli !== undefined) {
      const value = body.verificationCli
      const known = new Set(mergedClis(settings).map((cli) => cli.id))
      if (typeof value !== 'string' || (value !== '' && !known.has(value))) {
        send(400, { ok: false, reason: `verificationCli: ${String(value)} is not a configured CLI` })
        return
      }
      patch.verificationCli = value
    }

    try {
      await editor.edit(ctx.fiber.entry, (current) => ({
        ...current,
        ...patch,
        models: { ...(current?.models ?? {}), ...patch.models },
        efforts: { ...(current?.efforts ?? {}), ...(patch.efforts ?? {}) },
        pools: { ...(current?.pools ?? {}), ...(patch.pools ?? {}) },
        cliPaths: { ...(current?.cliPaths ?? {}), ...(patch.cliPaths ?? {}) },
      }))
    } catch (error) {
      send(500, { ok: false, reason: String(error?.message ?? error) })
      return
    }
    send(200, { ok: true })
  }

  const mounts = []
  for (const path of [ROUTE, `/api${ROUTE}`]) {
    try {
      mounts.push(webServer.register({ kind: 'prefix', path, auth: 'required', handler }))
    } catch (error) {
      console.error('[dsh-pstack] could not mount ' + path, error)
    }
  }
  ctx.effect(() => () => {
    for (const dispose of mounts) void dispose()
  })
}

/** Cordis plugin name. */
export const name = 'skill-pstack'

/** Service required by the bundled provider. */
export const inject = ['skills']

/**
 * Register the bundled provider on `ctx.skills`.
 * @param ctx - Cordis context carrying the skill registry.
 * @param config - the settings declared by {@link Config}.
 */
export function apply(ctx, config) {
  const settings = normalizeConfig(config)
  const onMode = (invocation, mode) => {
    // The agent exposes its id somewhere in this nest on every build; take the first
    // one that is a string rather than trusting one path.
    const candidates = [
      invocation?.agent?.session?.id,
      invocation?.agent?.sessionId,
      invocation?.agent?.id,
      invocation?.sessionId,
      invocation?.session?.id,
    ]
    const id = candidates.find((value) => modeSessionId(value) !== undefined)
    console.info('[dsh-pstack] transition:', JSON.stringify({ mode,
      ids: candidates.slice(0, 3).map(value => ({ type: typeof value, value: typeof value === 'string' ? value : null })),
      recorded: modeSessionId(id ?? 'latest') }))
    // A build that hides its session id still has one live session per process in
    // practice; recording under a shared key keeps the mark honest there, and the
    // route only uses it when it is the single thing on record.
    rememberMode(id ?? 'latest', mode)
  }
  const nativeExit = registerExitCommand(ctx, { ...settings, onMode: (invocation) => onMode(invocation, 'off') })
  const nativeEnter = registerEnterCommand(ctx, { ...settings, onMode: (invocation) => onMode(invocation, 'on') })
  ctx.skills.registerProvider(() => createProvider(ctx, settings, nativeExit, nativeEnter))
  registerConfigRoute(ctx, settings)
}
