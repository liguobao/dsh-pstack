#!/usr/bin/env node
/**
 * Reports how this bundle compares with the upstream pstack checkout.
 *
 * The repository is the standard. This script is how that claim stays checkable
 * after the fact: it walks both trees and records, per file, whether the copy is
 * byte-identical, changed, missing, or extra.
 *
 *   node scripts/report-fidelity.mjs /path/to/pstack-upstream
 *   PSTACK_UPSTREAM=/path/to/pstack node scripts/report-fidelity.mjs
 *
 * Exit 0 always; the report is the product, not a gate. A gate would need a
 * decision about which differences are allowed, and that decision belongs in
 * docs/FIDELITY.md where a reviewer can argue with it.
 */

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = join(HERE, '..')
const ASSETS = join(REPO, 'assets')
const UPSTREAM = process.argv[2] ?? process.env.PSTACK_UPSTREAM

if (UPSTREAM === undefined || !existsSync(join(UPSTREAM, 'skills'))) {
  console.error('usage: node scripts/report-fidelity.mjs <path to a pstack checkout>')
  console.error('       the checkout must contain a skills/ directory')
  process.exit(2)
}

function same(a, b) {
  if (!existsSync(a) || !existsSync(b)) return false
  return readFileSync(a).equals(readFileSync(b))
}

function lines(path) {
  return existsSync(path) ? readFileSync(path, 'utf8').split('\n').length : 0
}

const rows = []
function compare(label, ours, theirs) {
  const oursExists = existsSync(ours)
  const theirsExists = existsSync(theirs)
  if (!oursExists && !theirsExists) return
  if (!oursExists) return rows.push({ label, status: 'missing (upstream has it, we do not)', lines: lines(theirs) })
  if (!theirsExists) return rows.push({ label, status: 'extra (we ship it, upstream does not)', lines: lines(ours) })
  if (same(ours, theirs)) return rows.push({ label, status: 'identical', lines: lines(ours) })
  const delta = lines(ours) - lines(theirs)
  rows.push({ label, status: `changed (${delta >= 0 ? '+' : ''}${delta} lines)`, lines: lines(ours) })
}

compare('SKILL.md (the mode body)', join(ASSETS, 'SKILL.md'), join(UPSTREAM, 'skills/poteto-mode/SKILL.md'))

for (const name of readdirSync(join(ASSETS, 'playbooks')).sort()) {
  compare(`playbooks/${name}`, join(ASSETS, 'playbooks', name), join(UPSTREAM, 'skills/poteto-mode/playbooks', name))
}

for (const name of readdirSync(join(ASSETS, 'skills')).sort()) {
  compare(`skills/${name}`, join(ASSETS, 'skills', name, 'SKILL.md'), join(UPSTREAM, 'skills', name, 'SKILL.md'))
}

for (const name of readdirSync(join(ASSETS, 'references/principles')).sort()) {
  compare(
    `references/principles/${name}`,
    join(ASSETS, 'references/principles', name),
    join(UPSTREAM, 'skills', `principle-${name.replace(/\.md$/, '')}`, 'SKILL.md'),
  )
}

for (const name of readdirSync(join(ASSETS, 'agents')).sort()) {
  compare(`agents/${name}`, join(ASSETS, 'agents', name), join(UPSTREAM, 'agents', name))
}

const counts = rows.reduce((acc, row) => {
  const key = row.status.split(' (')[0]
  acc[key] = (acc[key] ?? 0) + 1
  return acc
}, {})

const md = []
md.push('# Fidelity against the upstream checkout')
md.push('')
md.push('The repository is the standard. This table is the audit surface: every file this bundle ships, compared with the pstack checkout it came from.')
md.push('')
md.push(`Upstream: \`${UPSTREAM}\``)
md.push('')
md.push('## Counts')
md.push('')
for (const [key, value] of Object.entries(counts).sort()) md.push(`- **${key}**: ${value}`)
md.push('')
md.push('## Per file')
md.push('')
md.push('| File | Status |')
md.push('|---|---|')
for (const row of rows) md.push(`| \`${row.label}\` | ${row.status} |`)
md.push('')
md.push('## What a change means')
md.push('')
md.push('A changed file is one of two things, and both are deliberate:')
md.push('')
md.push('- **Translation.** Cursor primitives replaced with the DSH equivalent, so the instruction can actually run here. `assets/references/dsh-mapping.md` lists the substitutions.')
md.push('- **Port scaffolding.** Files the upstream checkout does not have, such as the provider, the registry, and the checks.')
md.push('')
md.push('Anything else is a defect. Regenerate this report after changing a bundled file:')
md.push('')
md.push('```')
md.push('node scripts/report-fidelity.mjs /path/to/pstack')
md.push('```')

mkdirSync(join(REPO, 'docs'), { recursive: true })
writeFileSync(join(REPO, 'docs', 'FIDELITY.md'), `${md.join('\n')}\n`, 'utf8')
console.log(`wrote docs/FIDELITY.md: ${JSON.stringify(counts)}`)
