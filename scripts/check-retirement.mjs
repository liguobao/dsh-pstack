#!/usr/bin/env node
/**
 * Enforces assets/retirements.json against the tree.
 *
 * A retirement is a claim about coverage: which gate, every obligation accounted
 * for, an artifact a reviewer can open, and proof the name stopped resolving.
 * This script cannot judge whether an ablation was honest. It refuses the
 * retirement that named no gate, left an obligation undeclared, kept a route
 * alive, resurrected a name in the registry, or told the decision log nothing.
 *
 *   node scripts/check-retirement.mjs
 *
 * Exit 0 when every entry is complete, 1 when one is not, 2 when the files the
 * audit depends on are missing.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = join(HERE, '..')
const ASSETS = join(REPO, 'assets')
const GATES = new Set(['R1', 'R2', 'R3', 'R4'])
const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function fail(message) {
  console.error(message)
  process.exit(2)
}

function readJson(path, label) {
  if (!existsSync(path)) fail(`${label} not found at ${path}`)
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    fail(`${label} is not valid JSON: ${error.message}`)
  }
}

const retirements = readJson(join(ASSETS, 'retirements.json'), 'assets/retirements.json')
const registry = readJson(join(ASSETS, 'registry.json'), 'assets/registry.json')
const manifest = readJson(join(ASSETS, 'skills.manifest.json'), 'assets/skills.manifest.json')
const pkg = readJson(join(REPO, 'package.json'), 'package.json')

const checkScript = pkg.scripts?.check ?? ''

function gitShow(spec) {
  try {
    return execFileSync('git', ['show', spec], { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return undefined
  }
}

const baselinePath = join(REPO, '.manifest-baseline')
const baselineCommit = existsSync(baselinePath) ? readFileSync(baselinePath, 'utf8').trim() : ''
if (baselineCommit === '') fail('missing .manifest-baseline: without a frozen inventory, deleting a manifest row hides a deletion')
const baselineRaw = gitShow(`${baselineCommit}:assets/skills.manifest.json`)
if (baselineRaw === undefined) fail(`baseline ${baselineCommit} does not contain assets/skills.manifest.json`)
const baseline = JSON.parse(baselineRaw)
const registered = new Set(registry.entries.map((entry) => entry.name))
const shipped = new Map(manifest.skills.map((item) => [item.name, item]))

// The manifest may grow; it may not shrink except through a retirement entry.
const baselineNames = new Set((baseline.skills ?? []).map((item) => item.name))
const decisionsPath = join(REPO, 'decisions.tsv')
const decisions = existsSync(decisionsPath) ? readFileSync(decisionsPath, 'utf8') : ''
const errors = []

const entries = retirements.retired ?? []
const retiredNames = new Set()

function bodyPath(skill) {
  const item = shipped.get(skill)
  if (item === undefined) return join(ASSETS, 'skills', skill, 'SKILL.md')
  return join(ASSETS, item.body)
}

/** Every markdown file under assets/ that could route to a skill. */
function markdownFiles(dir, out = []) {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, item.name)
    if (item.isDirectory()) markdownFiles(path, out)
    else if (item.name.endsWith('.md')) out.push(path)
  }
  return out
}

// Only files that route the model to a skill count. Upstream prose and the
// generated index may keep mentioning a name as history.
const ROUTING_EXEMPT = ['/guides/', '/references/coverage.md', '/references/dsh-mapping.md', '/references/retirement.md']
const allMarkdown = markdownFiles(ASSETS).filter(
  (path) => !ROUTING_EXEMPT.some((suffix) => path.includes(suffix)),
)

for (const entry of entries) {
  const skill = entry.skill
  const at = `retirement ${skill ?? '(no skill)'}`

  if (typeof skill !== 'string' || !KEBAB.test(skill)) {
    errors.push(`${at}: skill must be a kebab-case name`)
    continue
  }
  retiredNames.add(skill)

  if (!shipped.has(skill)) errors.push(`${at}: not in assets/skills.manifest.json, so it was never shipped here`)
  if (!GATES.has(entry.gate)) {
    errors.push(`${at}: gate must be R1, R2, R3, or R4, got ${String(entry.gate)}`)
    continue
  }
  if (typeof entry.approver !== 'string' || entry.approver.trim() === '') {
    errors.push(`${at}: needs an approver who is not necessarily the author`)
  }
  if (entry.scope !== 'partial' && entry.scope !== 'full') {
    errors.push(`${at}: scope must be "partial" or "full"`)
  }

  // A partial retirement keeps the skill live with fewer obligations; anything
  // that removes the entry must actually be gone from the registry.
  const stillRegistered = registered.has(skill)
  const removesEntry = entry.scope === 'full' || entry.gate === 'R3'
  if (removesEntry && stillRegistered) errors.push(`${at}: still listed in registry.json, so it was not retired`)
  if (!removesEntry && !stillRegistered) errors.push(`${at}: a partial retirement keeps the skill registered`)

  const body = bodyPath(skill)
  const bodyExists = existsSync(body)
  if (entry.gate === 'R3') {
    if (!bodyExists) errors.push(`${at}: R3 keeps the body on disk, but ${body} is gone`)
    if (entry.status !== 'unrouted') errors.push(`${at}: R3 requires status "unrouted"`)
    if (entry.usage !== 'UNKNOWN') {
      errors.push(`${at}: R3 requires usage "UNKNOWN"; a missing record is not a zero`)
    }
    if (typeof entry.capability !== 'string' || !existsSync(join(REPO, entry.capability))) {
      errors.push(`${at}: R3 requires a capability artifact naming the missing primitive and a failing repro`)
    }
  } else if (entry.scope === 'full' && bodyExists) {
    errors.push(`${at}: scope "full" but ${body} still exists`)
  } else if (entry.scope === 'partial' && !bodyExists) {
    errors.push(`${at}: scope "partial" but ${body} is gone; a partial retirement keeps the body`)
  }

  const registerPath = join(REPO, 'docs', 'retirement', `${skill}.json`)
  if (!existsSync(registerPath)) {
    errors.push(`${at}: missing obligation register docs/retirement/${skill}.json`)
    continue
  }
  let register
  try {
    register = JSON.parse(readFileSync(registerPath, 'utf8'))
  } catch (error) {
    errors.push(`${at}: obligation register is not valid JSON: ${error.message}`)
    continue
  }
  const obligations = Array.isArray(register.obligations) ? register.obligations : []
  if (obligations.length === 0) errors.push(`${at}: obligation register lists no obligations`)

  for (const obligation of obligations) {
    const claim = typeof obligation?.claim === 'string' ? obligation.claim.trim() : ''
    const disposition = typeof obligation?.disposition === 'string' ? obligation.disposition : ''
    if (claim === '') {
      errors.push(`${at}: an obligation has no claim`)
      continue
    }
    if (disposition === '') {
      errors.push(`${at}: obligation "${claim}" has no disposition`)
      continue
    }
    if (disposition === 'retained') {
      if (!bodyExists) errors.push(`${at}: "${claim}" is retained but the body is gone`)
      continue
    }
    if (disposition === 'ablated') {
      if (entry.gate !== 'R2') errors.push(`${at}: "${claim}" cites ablation under gate ${entry.gate}`)
      continue
    }
    if (disposition.startsWith('replaced:')) {
      const checkPath = disposition.slice('replaced:'.length)
      if (!existsSync(join(REPO, checkPath))) errors.push(`${at}: "${claim}" cites a check that does not exist: ${checkPath}`)
      else if (!checkScript.includes(checkPath)) errors.push(`${at}: "${claim}" cites ${checkPath}, which is not wired into the check script`)
      continue
    }
    if (disposition.startsWith('moved:')) {
      const target = disposition.slice('moved:'.length)
      if (!registered.has(target)) errors.push(`${at}: "${claim}" moved to ${target}, which is not a live skill`)
      continue
    }
    errors.push(`${at}: "${claim}" has an unknown disposition: ${disposition}`)
  }

  if (entry.gate === 'R1' && !obligations.some((o) => String(o?.disposition ?? '').startsWith('replaced:'))) {
    errors.push(`${at}: R1 needs at least one obligation replaced by a wired check`)
  }

  if (entry.gate === 'R2') {
    const pinned = entry.pinned ?? {}
    for (const key of ['model', 'config', 'skillRevision', 'commit']) {
      if (typeof pinned[key] !== 'string' || pinned[key].trim() === '') {
        errors.push(`${at}: R2 pinned.${key} must name the value that stayed fixed`)
      }
    }
    const rerun = typeof entry.rerun === 'string' ? entry.rerun.trim() : ''
    if (!rerun.startsWith('node scripts/')) {
      errors.push(`${at}: R2 rerun must be a node scripts/ command`)
    } else if (!existsSync(join(REPO, rerun.split(' ')[1] ?? ''))) {
      errors.push(`${at}: R2 rerun names a script that does not exist`)
    }
    const evidence = typeof entry.evidence === 'string' ? entry.evidence : ''
    if (!evidence.startsWith('artifact:') || !existsSync(join(REPO, evidence.slice('artifact:'.length)))) {
      errors.push(`${at}: R2 evidence must be an existing artifact:<path>`)
    }
    if (obligations.some((o) => String(o?.disposition ?? '') === 'retained')) {
      errors.push(`${at}: R2 removes judgment text, so a retained obligation contradicts the gate`)
    }
  }

  if (entry.gate === 'R4') {
    if (typeof entry.mergedInto !== 'string' || !registered.has(entry.mergedInto)) {
      errors.push(`${at}: R4 must name a live skill in mergedInto`)
    }
    if (obligations.some((o) => !String(o?.disposition ?? '').startsWith('moved:'))) {
      errors.push(`${at}: R4 moves every obligation; one has a different disposition`)
    }
  }

  // Residual routing: a retired name must not appear as a link or a routed code span.
  for (const file of allMarkdown) {
    const text = readFileSync(file, 'utf8')
    const linkPattern = new RegExp(`\\]\\([^)]*skills/${skill}(/|/)`)
    if (linkPattern.test(text)) {
      errors.push(`${at}: ${file.slice(REPO.length + 1)} still links to skills/${skill}`)
    }
  }

  const row = decisions
    .split('\n')
    .find((line) => new RegExp(`^[^\\t]*\\t[^\\t]*\\tretire\\(${skill}\\): ${entry.gate}\\t`).test(line))
  if (row === undefined) {
    errors.push(`${at}: decisions.tsv has no "retire(${skill}): ${entry.gate}" row`)
  } else {
    const cells = row.split('\t')
    if (cells[5] !== 'PASS') errors.push(`${at}: the retirement row must end in PASS, got ${cells[5]}`)
    if (cells[4] !== `artifact:docs/retirement/${skill}.json`) {
      errors.push(`${at}: the retirement row evidence must be artifact:docs/retirement/${skill}.json, got ${cells[4]}`)
    }
  }
}

for (const name of baselineNames) {
  if (shipped.has(name) || retiredNames.has(name)) continue
  errors.push(`${name}: dropped from the frozen manifest without a retirement entry`)
}

// A name that vanished without a retirement is a silent deletion.
for (const name of shipped.keys()) {
  if (retiredNames.has(name)) continue
  if (!existsSync(bodyPath(name))) errors.push(`${name}: shipped in the manifest but its body is gone with no retirement entry`)
  if (!registered.has(name)) errors.push(`${name}: shipped in the manifest but not registered`)
}
for (const name of registered) {
  if (!shipped.has(name) && !retiredNames.has(name)) errors.push(`${name}: registered but not in the frozen manifest`)
}

if (errors.length > 0) {
  console.error(`retirements: ${errors.length} problem(s)`)
  for (const error of errors) console.error(`  ${error}`)
  console.error('\nA retirement that cannot show its gate, its obligations, and its routes is a deletion with a story attached.')
  process.exit(1)
}

console.log(
  entries.length === 0
    ? `retirements: none recorded, ${registered.size} skills registered, manifest and registry agree`
    : `retirements: ${entries.length} recorded, ${registered.size} skills still registered, all obligations dispositioned`,
)
