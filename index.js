/**
 * dsh-pstack: bundled skill provider.
 *
 * Registers every skill listed in `assets/registry.json`, which
 * `scripts/build-registry.mjs` generates from the bundled SKILL.md frontmatter.
 * Each skill's body is its own file and its resource base is its own directory,
 * so skills that ship references, scripts, or assets resolve them relatively.
 *
 * @module dsh-pstack
 */

import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const PROVIDER_NAME = 'pstack'

/**
 * Rank of packaged skill providers, matching `BUNDLED_SKILL_RANK` in
 * `@deepseek-ai/dsh-skill`. Local roots (project 100/200, custom 300, user
 * 400/500) win a name collision, so a workspace copy can override this one.
 */
const BUNDLED_RANK = 600

const ASSETS_DIR = fileURLToPath(new URL('./assets/', import.meta.url))
const REGISTRY_FILE = new URL('./assets/registry.json', import.meta.url)

/** @type {Map<string, object> | undefined} */
let cached = undefined

async function loadCandidates() {
  if (cached !== undefined) return cached
  const registry = JSON.parse(await readFile(REGISTRY_FILE, 'utf8'))
  const byName = new Map()
  for (const entry of registry.entries) {
    const bodyPath = `${ASSETS_DIR}${entry.body}`
    const resourceBase = {
      kind: 'directory',
      path: entry.resourceBase === './' ? ASSETS_DIR : `${ASSETS_DIR}${entry.resourceBase}`,
    }
    byName.set(entry.name, {
      name: entry.name,
      description: entry.description,
      ...(entry.whenToUse === undefined ? {} : { whenToUse: entry.whenToUse }),
      invocation: {
        modelInvocable: entry.modelInvocable === true,
        userInvocable: entry.userInvocable !== false,
      },
      provider: PROVIDER_NAME,
      source: 'bundled',
      resourceBase,
      rank: BUNDLED_RANK,
      locator: { name: entry.name, body: bodyPath },
      path: bodyPath,
    })
  }
  cached = byName
  return byName
}

const provider = {
  name: PROVIDER_NAME,
  async list() {
    const byName = await loadCandidates()
    return [...byName.values()]
  },
  async get(candidate) {
    const byName = await loadCandidates()
    const known = byName.get(candidate.name)
    if (known === undefined || known.locator.body !== candidate.locator?.body) {
      throw new Error(`pstack does not serve a skill named ${String(candidate.name)}`)
    }
    return {
      name: known.name,
      description: known.description,
      ...(known.whenToUse === undefined ? {} : { whenToUse: known.whenToUse }),
      invocation: known.invocation,
      provider: known.provider,
      source: known.source,
      resourceBase: known.resourceBase,
      path: known.path,
      content: await readFile(known.locator.body, 'utf8'),
    }
  },
}

/** Cordis plugin name. */
export const name = 'skill-pstack'

/** Service required by the bundled provider. */
export const inject = ['skills']

/**
 * Register the bundled provider on `ctx.skills`.
 * @param ctx - Cordis context carrying the skill registry.
 */
export function apply(ctx) {
  ctx.skills.registerProvider(() => provider)
}
