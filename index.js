/**
 * dsh-pstack: bundled skill provider.
 *
 * Registers one skill, `pstack-mode`. Its body is `assets/SKILL.md`, and its
 * resource base is `assets/`, so the playbooks and principle leaves are read on
 * demand with ordinary file reads instead of occupying the first-turn catalog.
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

const SKILL_BODY_URL = new URL('./assets/SKILL.md', import.meta.url)
const ASSETS_DIR = fileURLToPath(new URL('./assets/', import.meta.url))

const RESOURCE_BASE = { kind: 'directory', path: ASSETS_DIR }

const DESCRIPTION =
  'Evidence-first engineering mode: reproduce before fixing, prove behavior on the real artifact, keep a decision trail, and route multi-step work through named playbooks. Invoke by name.'

const WHEN_TO_USE =
  'A change or investigation where being wrong is expensive: a defect with an unknown cause, a metric to move, a migration to land, or an unattended run. Also matches 先复现, 证据, 严谨, 决策日志, 不要猜. Invoked by name, not discovered automatically, so every session that will not use it pays nothing.'

const CANDIDATE = {
  name: 'pstack-mode',
  description: DESCRIPTION,
  whenToUse: WHEN_TO_USE,
  invocation: { modelInvocable: false, userInvocable: true },
  provider: PROVIDER_NAME,
  source: 'bundled',
  resourceBase: RESOURCE_BASE,
  rank: BUNDLED_RANK,
  locator: SKILL_BODY_URL,
  path: fileURLToPath(SKILL_BODY_URL),
}

const provider = {
  name: PROVIDER_NAME,
  list: () => Promise.resolve([CANDIDATE]),
  async get(candidate) {
    return {
      name: candidate.name,
      description: candidate.description,
      whenToUse: candidate.whenToUse,
      invocation: candidate.invocation,
      provider: candidate.provider,
      source: candidate.source,
      resourceBase: candidate.resourceBase,
      path: candidate.path,
      content: await readFile(SKILL_BODY_URL, 'utf8'),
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
