#!/usr/bin/env node
/**
 * Writes the detected model routes and credential names into the plugin's
 * detail page, so the page a human actually opens shows them.
 *
 * The Host's own settings form, if a build renders one, reads the live Config.
 * This file is the visible fallback: it is generated, so it never claims to be
 * live. Run it after changing providers or keys:
 *
 *   node scripts/sync-models.mjs
 */

import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { detectModels } from '../lib/detect-models.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = join(HERE, '..')

const START = '<!-- models:start -->'
const END = '<!-- models:end -->'

const detected = detectModels()

function block(locale) {
  const label = locale === 'zh'
    ? { route: '这台机器上检测到的模型路由', key: '已配置的凭据名', none: '（没有检测到）', hint: '改完 provider 或密钥后运行 `node scripts/sync-models.mjs` 刷新这一段。' }
    : { route: 'Model routes detected on this machine', key: 'Credential names configured', none: '(none detected)', hint: 'Run `node scripts/sync-models.mjs` after changing a provider or a key.' }

  const routes = detected.routes.length === 0
    ? `- ${label.none}`
    : detected.routes.map((route) => `- \`${route}\``).join('\n')
  const keys = detected.keys.length === 0
    ? `- ${label.none}`
    : detected.keys.map((key) => `- \`${key}\``).join('\n')

  return [
    START,
    '',
    `**${label.route}**`,
    '',
    routes,
    '',
    `**${label.key}**（${locale === 'zh' ? '只列名字，不读值' : 'names only, values are never read'}）`,
    '',
    keys,
    '',
    label.hint,
    '',
    END,
  ].join('\n')
}

let changed = 0
for (const [file, locale] of [['docs/DETAIL.md', 'en'], ['docs/DETAIL.zh.md', 'zh']]) {
  const path = join(REPO, file)
  if (!existsSync(path)) continue
  const text = readFileSync(path, 'utf8')
  const start = text.indexOf(START)
  const end = text.indexOf(END)
  if (start === -1 || end === -1) {
    console.error(`${file}: markers missing; add ${START} and ${END} first`)
    continue
  }
  const next = `${text.slice(0, start)}${block(locale)}${text.slice(end + END.length)}`
  if (next !== text) {
    writeFileSync(path, next, 'utf8')
    changed += 1
  }
}

console.log(`synced ${changed} detail page(s): ${detected.routes.length} route(s), ${detected.keys.length} key name(s)`)
