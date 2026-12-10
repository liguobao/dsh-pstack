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

/** What this machine reports: model routes, credential names, and where that came from. */
const DETECTED = detectModels()

/** Set when the browser half last announced itself; proves it loaded and applied. */
let CLIENT_ALIVE = null

/** Ring buffer of what the browser half reported, oldest first. */
const CLIENT_LOG = []

/** Local coding-agent CLIs DSH is configured to drive over ACP. */
const LOCAL_CLIS = detectLocalClis()

const ROLES = [
  ['code', '写代码与改结构'],
  ['judgment', '判断、评审与文档'],
  ['verification', '验证与复核，必须与作者不同'],
  ['requirements', '需求评审（拆解需求并评审）'],
  ['fanout', '任务分配（并行分给多个子代理）'],
]

const DEFAULTS = {
  aliases: '',
  autoInvoke: false,
  decisionLog: 'decisions.tsv',
  verificationBar: 'standard',
  verificationCli: '',
  extraClis: '',
  efforts: {},
  reviewPanel: '',
  collaboration: 'gated',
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
      .union([schema.const('gated'), schema.const('always')])
      .default('gated')
      .description('多模型协作什么时候启用。gated：只有本次会话里声明过 /pstack 之后才进入协作模式；always：随时可协作。'),
    reviewPanel: schema
      .string()
      .default('')
      .description('多模型评审面板：逗号分隔的 provider/model 或 cli:<id>。拆解需求或评审方案时，用这些不同的模型互相挑战。'),
    efforts: schema
      .object(
        Object.fromEntries(
          ROLES.map(([role, label]) => [role, schema.string().default('').description(`${label} 的推理等级；留空跟随模型默认`)]),
        ),
      )
      .description('每个角色的推理等级。可选值来自模型的适配器；留空表示不指定。'),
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
          ROLES.map(([role, label]) => [
            role,
            schema.string().default('inherit')
              .description(`${label}。可选：${['inherit', ...DETECTED.routes].join(' / ')}`),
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
    reviewPanel: typeof merged.reviewPanel === 'string' ? merged.reviewPanel : '',
    collaboration: merged.collaboration === 'always' ? 'always' : 'gated',
    efforts: Object.fromEntries(
      ROLES.map(([role]) => {
        const value = merged.efforts?.[role]
        return [role, typeof value === 'string' ? value.trim() : '']
      }),
    ),
    verificationCli: typeof merged.verificationCli === 'string' && LOCAL_CLIS.some((cli) => cli.id === merged.verificationCli)
      ? merged.verificationCli
      : '',
    models: Object.fromEntries(
      ROLES.map(([role]) => {
        const value = merged.models?.[role]
        return [role, typeof value === 'string' && value !== '' ? value : 'inherit']
      }),
    ),
  }
}

/** The settings block appended to the mode body, so the model reads what the human set. */
function renderSettings(settings) {
  const lines = [
    '',
    '## Active settings',
    '',
    `- Command: \`/${MODE_SKILL}\`${settings.aliases.length === 0 ? '' : ` (also ${settings.aliases.map((a) => `\`/${a}\``).join(', ')})`}.`,
    `- Decision log: \`${settings.decisionLog}\`. One row per decision, append only.`,
  ]
  if (settings.verificationBar === 'strict') {
    lines.push('- Verification bar: strict. Never report a task complete without pasting the command output that proves it. A claim without output is reported as NOT VERIFIED.')
  } else {
    lines.push('- Verification bar: standard. State what you ran and what it showed.')
  }
  lines.push('- Auto-invoke: ' + (settings.autoInvoke ? 'on. This mode may be selected without the human typing it.' : 'off. The human starts it by name.'))
  if (settings.models !== undefined) {
    const chosen = ROLES.map(([role, label]) => {
      const model = settings.models[role] ?? 'inherit'
      const effort = settings.efforts?.[role]
      return `${label} → \`${model}\`${effort ? ` (${effort})` : ''}`
    }).join('; ')
    lines.push(`- Roles: ${chosen}.`)
  }
  if (settings.collaboration === 'gated') {
    lines.push('- Collaboration gate: single-model until `/pstack` is declared in this session. Once it is, the roles, the review panel and the verification CLI above are live. Without that declaration, work as one model and do not fan out.')
  } else {
    lines.push('- Collaboration gate: open. The roles above may be used even before `/pstack` is declared.')
  }
  if (settings.reviewPanel !== '') {
    lines.push(`- Review panel: ${String(settings.reviewPanel).split(',').map((r) => `\`${r}\``).join(', ')}. When a requirement has to be taken apart or a plan judged, ask each of these to answer separately, then compare. Different vendors disagree usefully; the same vendor twice does not.`)
  }
  const cliRoles = ROLES.filter(([role]) => String(settings.models[role] ?? '').startsWith('cli:'))
  if (cliRoles.length > 0) {
    const names = cliRoles.map(([role, label]) => {
      const cli = mergedClis(settings).find((c) => `cli:${c.id}` === settings.models[role])
      return `${label} → \`${cli?.id ?? settings.models[role].slice(4)}\` (${cli?.path ?? 'not on PATH'})`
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

function buildCandidates(entries, settings) {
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
        modelInvocable: isMode ? settings.autoInvoke : entry.modelInvocable === true,
        userInvocable: entry.userInvocable !== false,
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

function createProvider(settings) {
  let cachedNames = undefined

  async function candidates() {
    if (cachedNames !== undefined) return cachedNames
    cachedNames = buildCandidates(await loadRegistry(), settings)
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
        content: known.locator.mode ? `${body}${renderSettings(settings)}` : body,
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
async function liveRoutes(ctx) {
  const llm = ctx.get('llm')
  if (llm === undefined) return DETECTED.routes
  try {
    const providers = llm.listProviders()
    const routes = []
    for (const provider of providers) {
      const id = typeof provider === 'string' ? provider : provider.id
      try {
        const models = await llm.listModels(id)
        for (const model of models) routes.push(`${id}/${model.id}`)
      } catch {
        routes.push(`${id}/*`)
      }
    }
    return routes.length === 0 ? DETECTED.routes : routes
  } catch {
    return DETECTED.routes
  }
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

    if (url.pathname === `${ROUTE}/client-alive` || url.pathname === `${ROUTE}/client-log`) {
      if (url.pathname === `${ROUTE}/client-alive`) CLIENT_ALIVE = new Date().toISOString()
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const body = Buffer.concat(chunks).toString('utf8')
      if (body !== '') {
        CLIENT_LOG.push({ at: new Date().toISOString(), body: body.slice(0, 2000) })
        if (CLIENT_LOG.length > 40) CLIENT_LOG.shift()
      }
      send(200, { ok: true })
      return
    }

    if (url.pathname === `${ROUTE}/avatar.webp` || url.pathname === `${ROUTE}/avatar.png`) {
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

    if (url.pathname === `${ROUTE}/skills`) {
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

    if (url.pathname === `${ROUTE}/efforts`) {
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

    if (url.pathname !== `${ROUTE}/config`) {
      res.writeHead(404)
      res.end('not found')
      return
    }

    if (req.method === 'GET') {
      send(200, {
        ok: true,
        routes: await liveRoutes(ctx),
        keys: DETECTED.keys,
        acp: mergedClis(settings),
        clientAlive: CLIENT_ALIVE,
        clientLog: CLIENT_LOG,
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
    const allowed = new Set(['inherit', ...(await liveRoutes(ctx)), ...cliIds])
    const models = {}
    for (const [role] of ROLES) {
      const value = body?.models?.[role]
      if (value === undefined) continue
      if (typeof value !== 'string' || !allowed.has(value)) {
        send(400, { ok: false, reason: `${role}: ${String(value)} is not one of ${[...allowed].join(', ')}` })
        return
      }
      models[role] = value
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

    if (body?.reviewPanel !== undefined) {
      if (typeof body.reviewPanel !== 'string') {
        send(400, { ok: false, reason: 'reviewPanel must be a comma-separated string' })
        return
      }
      const known = new Set([...(await liveRoutes(ctx)), ...mergedClis(settings).filter((c) => c.available).map((c) => `cli:${c.id}`)])
      const entries = body.reviewPanel.split(',').map((v) => v.trim()).filter((v) => v !== '')
      for (const entry of entries) {
        if (!known.has(entry)) {
          send(400, { ok: false, reason: `reviewPanel: ${entry} is not a route or CLI on this machine` })
          return
        }
      }
      patch.reviewPanel = entries.join(',')
    }

    if (body?.efforts !== undefined) {
      const efforts = {}
      for (const [role] of ROLES) {
        const value = body.efforts[role]
        if (value === undefined) continue
        if (typeof value !== 'string') {
          send(400, { ok: false, reason: `efforts.${role} must be a string` })
          return
        }
        efforts[role] = value.trim()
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
        reviewPanel: patch.reviewPanel ?? current?.reviewPanel ?? '',
        cliPaths: { ...(current?.cliPaths ?? {}), ...(patch.cliPaths ?? {}) },
      }))
    } catch (error) {
      send(500, { ok: false, reason: String(error?.message ?? error) })
      return
    }
    send(200, { ok: true })
  }

  const dispose = webServer.register({ kind: 'prefix', path: ROUTE, auth: 'required', handler })
  ctx.effect(() => () => {
    void dispose()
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
  ctx.skills.registerProvider(() => createProvider(settings))
  registerConfigRoute(ctx, settings)
}
