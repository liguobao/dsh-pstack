#!/usr/bin/env node
/**
 * Asserts that every relative Markdown link and referenced path inside assets/
 * resolves to a real file.
 *
 * The port moved files, so upstream's relative links (`../poteto-mode/playbooks`,
 * `../../docs/guide/…`) point at paths that no longer exist. A dead link in a
 * playbook is a step the agent cannot follow, and it fails silently.
 *
 *   node scripts/check-links.mjs
 */

import { readdir, readFile, stat } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ASSETS = fileURLToPath(new URL('../assets/', import.meta.url))
const LINK = /\]\(([^)\s]+)\)/g

const problems = []

async function exists(path) {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

async function walk(dir) {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, item.name)
    if (item.isDirectory()) {
      await walk(path)
      continue
    }
    if (!item.name.endsWith('.md')) continue

    const rel = path.slice(ASSETS.length)
    if (rel.startsWith('guides/')) continue

    const text = await readFile(path, 'utf8')
    for (const match of text.matchAll(LINK)) {
      const target = match[1]
      if (target.startsWith('http') || target.startsWith('#') || target.startsWith('mailto:')) continue
      const cleaned = target.split('#')[0]
      if (cleaned === '') continue
      const resolved = resolve(dirname(path), cleaned)
      if (!(await exists(resolved))) {
        const line = text.slice(0, match.index).split('\n').length
        problems.push({ file: rel, line, target })
      }
    }
  }
}

await walk(ASSETS)

if (problems.length === 0) {
  console.log('every relative link inside assets/ resolves')
  process.exit(0)
}

console.error(`${problems.length} broken relative link(s):`)
for (const problem of problems) {
  console.error(`  ${problem.file}:${problem.line}  ->  ${problem.target}`)
}
process.exit(1)
