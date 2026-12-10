#!/usr/bin/env node
/**
 * Enforces assets/retirements.json against the tree.
 *
 * A retirement is a claim about coverage: which gate, every obligation
 * accounted for, the evidence a reviewer will read, and proof the name stopped
 * resolving. This script checks what a machine can check. It does not judge
 * whether an ablation was honest, whether the tasks were representative, or
 * whether a moved obligation really moved. The protocol names that boundary and
 * hands it to an approver.
 *
 *   node scripts/check-retirement.mjs
 *
 * Exit 0 when every entry is complete, 1 when one is not, 2 when the inputs the
 * audit depends on are missing.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join, resolve as resolvePath } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = join(HERE, '..')
const ASSETS = join(REPO, 'assets')
const GATES = new Set(['R1', 'R2', 'R3', 'R4'])
const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const PLACEHOLDER = /^(x|tbd|todo|n\/a|placeholder|example)$/i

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

function gitShow(spec) {
  try {
    return execFileSync('git', ['show', spec], { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return undefined
  }
}

const retirements = readJson(join(ASSETS, 'retirements.json'), 'assets/retirements.json')
const registry = readJson(join(ASSETS, 'registry.json'), 'assets/registry.json')
const manifest = readJson(join(ASSETS, 'skills.manifest.json'), 'assets/skills.manifest.json')
const pkg = readJson(join(REPO, 'package.json'), 'package.json')

const checkScript = pkg.scripts?.check ?? ''
const registered = new Set(registry.entries.map((entry) => entry.name))
const shipped = new Map(manifest.skills.map((item) => [item.name, item]))

const baselinePath = join(REPO, '.manifest-baseline')
if (!existsSync(baselinePath)) fail('missing .manifest-baseline: without a frozen inventory, deleting a manifest row hides a deletion')
const baselineCommit = readFileSync(baselinePath, 'utf8').trim()
if (baselineCommit === '') fail('.manifest-baseline is empty')
const baselineRaw = gitShow(`${baselineCommit}:assets/skills.manifest.json`)
if (baselineRaw === undefined) fail(`baseline ${baselineCommit} does not contain assets/skills.manifest.json`)
const baselineNames = new Set((JSON.parse(baselineRaw).skills ?? []).map((item) => item.name))

const decisionsPath = join(REPO, 'decisions.tsv')
const decisions = existsSync(decisionsPath) ? readFileSync(decisionsPath, 'utf8') : ''
const errors = []
const entries = retirements.retired ?? []
const retiredNames = new Set()

function bodyPath(skill) {
  const item = shipped.get(skill)
  return item === undefined ? join(ASSETS, 'skills', skill, 'SKILL.md') : join(ASSETS, item.body)
}

/** Markdown that can send the model to a skill: the root body, playbooks, skills. */
const ROUTING_EXEMPT = ['/guides/', '/references/coverage.md', '/references/dsh-mapping.md', '/references/retirement.md']
function routingFiles(dir, out = []) {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, item.name)
    if (item.isDirectory()) routingFiles(path, out)
    else if (item.name.endsWith('.md') && !ROUTING_EXEMPT.some((suffix) => path.includes(suffix))) out.push(path)
  }
  return out
}
const routed = routingFiles(ASSETS)

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle]
}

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
  if (entry.scope !== 'partial' && entry.scope !== 'full') errors.push(`${at}: scope must be "partial" or "full"`)

  const stillRegistered = registered.has(skill)
  const removesEntry = entry.scope === 'full' || entry.gate === 'R3'
  if (removesEntry && stillRegistered) errors.push(`${at}: still listed in registry.json, so it was not retired`)
  if (!removesEntry && !stillRegistered) errors.push(`${at}: a partial retirement keeps the skill registered`)

  const bodyExists = existsSync(bodyPath(skill))
  if (entry.gate === 'R3') {
    if (!bodyExists) errors.push(`${at}: R3 keeps the body on disk, but ${bodyPath(skill)} is gone`)
    if (entry.status !== 'unrouted') errors.push(`${at}: R3 requires status "unrouted"`)
    if (entry.usage !== 'UNKNOWN') errors.push(`${at}: R3 requires usage "UNKNOWN"; a missing record is not a zero`)
  } else if (entry.scope === 'full' && bodyExists) {
    errors.push(`${at}: scope "full" but ${bodyPath(skill)} still exists`)
  } else if (entry.scope === 'partial' && !bodyExists) {
    errors.push(`${at}: scope "partial" but ${bodyPath(skill)} is gone; a partial retirement keeps the body`)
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
    const source = typeof obligation?.source === 'string' ? obligation.source.trim() : ''
    if (claim === '') {
      errors.push(`${at}: an obligation has no claim`)
      continue
    }
    if (source === '') errors.push(`${at}: "${claim}" does not name the source section it came from`)
    if (disposition === '') {
      errors.push(`${at}: "${claim}" has no disposition`)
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
      else if (typeof obligation.target !== 'string' || obligation.target.trim() === '') {
        errors.push(`${at}: "${claim}" moved to ${target} without naming the section that now carries it`)
      }
      continue
    }
    errors.push(`${at}: "${claim}" has an unknown disposition: ${disposition}`)
  }

  if (entry.gate === 'R1') {
    const replaced = obligations.filter((o) => String(o?.disposition ?? '').startsWith('replaced:'))
    if (replaced.length === 0) errors.push(`${at}: R1 needs at least one obligation replaced by a wired check`)
    const samples = Array.isArray(register.samples) ? register.samples : []
    if (samples.length === 0) {
      errors.push(`${at}: R1 needs red and green samples so a reviewer can rerun the check`)
    }
    for (const sample of samples) {
      if (sample?.expect !== 'fail' && sample?.expect !== 'pass') {
        errors.push(`${at}: a sample must expect "fail" or "pass"`)
        continue
      }
      for (const key of ['check', 'input']) {
        const value = sample[key]
        if (typeof value !== 'string' || !existsSync(join(REPO, value))) {
          errors.push(`${at}: sample ${key} ${String(value)} does not exist`)
        }
      }
    }
    if (!samples.some((s) => s?.expect === 'fail') || !samples.some((s) => s?.expect === 'pass')) {
      errors.push(`${at}: R1 samples must include one failing and one passing case`)
    }
  }

  if (entry.gate === 'R2') {
    const experiment = register.experiment
    if (experiment === undefined) {
      errors.push(`${at}: R2 needs an experiment block; pinned strings prove nothing`)
    } else {
      const pinned = experiment.pinned ?? {}
      for (const key of ['model', 'config', 'skillRevision', 'commit']) {
        const value = typeof pinned[key] === 'string' ? pinned[key].trim() : ''
        if (value === '' || PLACEHOLDER.test(value)) errors.push(`${at}: experiment.pinned.${key} must name a real value`)
      }
      const tasks = Array.isArray(experiment.tasks) ? experiment.tasks : []
      const taskIds = new Set(tasks.map((task) => task?.id))
      if (taskIds.size < 5) {
        errors.push(`${at}: R2 needs at least five distinct tasks, found ${taskIds.size}`)
      }
      if (taskIds.size !== tasks.length) errors.push(`${at}: R2 repeats a task id; five copies of one task is one task`)
      if (!tasks.some((task) => task?.historicalFailure === true)) {
        errors.push(`${at}: R2 needs at least one task marked historicalFailure`)
      }
      const runs = Array.isArray(experiment.runs) ? experiment.runs : []
      const byTask = new Map()
      for (const run of runs) {
        const key = run?.task
        if (!byTask.has(key)) byTask.set(key, { withSkill: [], without: [] })
        const bucket = byTask.get(key)
        if (run?.arm === 'with') bucket.withSkill.push(run)
        else if (run?.arm === 'without') bucket.without.push(run)
        else errors.push(`${at}: run arm must be "with" or "without"`)
        if (!Number.isFinite(run?.score)) errors.push(`${at}: run ${key}/${run?.arm} score must be a finite number`)
        if (run?.isolated !== true) errors.push(`${at}: run ${key}/${run?.arm} does not record session isolation`)
        if (run?.blind !== true) errors.push(`${at}: run ${key}/${run?.arm} does not record a blind read`)
        if (typeof run?.artifact !== 'string' || !existsSync(join(REPO, run.artifact))) {
          errors.push(`${at}: run ${key}/${run?.arm} points at a missing artifact ${String(run?.artifact)}`)
        }
      }
      for (const task of tasks) {
        const bucket = byTask.get(task?.id)
        if (bucket === undefined) {
          errors.push(`${at}: task ${String(task?.id)} has no runs`)
          continue
        }
        if (bucket.withSkill.length !== 3 || bucket.without.length !== 3) {
          errors.push(`${at}: task ${task.id} needs three runs per arm, found ${bucket.withSkill.length} with and ${bucket.without.length} without`)
        }
      }
      const tolerance = experiment.tolerance
      const vetoLine = experiment.veto
      if (!Number.isFinite(tolerance)) errors.push(`${at}: experiment.tolerance must be a finite number`)
      if (!Number.isFinite(vetoLine)) errors.push(`${at}: experiment.veto must be a finite number`)
      if (Number.isFinite(tolerance) && Number.isFinite(vetoLine)) {
        const drops = []
        let severe = false
        for (const task of tasks) {
          const bucket = byTask.get(task?.id)
          if (bucket === undefined) continue
          if (bucket.withSkill.length === 0 || bucket.without.length === 0) continue
          const withMedian = median(bucket.withSkill.map((r) => r.score))
          const withoutMedian = median(bucket.without.map((r) => r.score))
          const drop = withoutMedian - withMedian
          drops.push(drop)
          if (drop > vetoLine) severe = true
        }
        const overall = drops.length === 0 ? 0 : drops.reduce((a, b) => a + b, 0) / drops.length
        if (severe && experiment.verdict === 'remove') {
          errors.push(`${at}: a single task regressed past the veto line, so the verdict cannot be "remove"`)
        }
        if (!severe && overall > tolerance && experiment.verdict === 'remove') {
          errors.push(`${at}: mean drop ${overall.toFixed(2)} exceeds tolerance ${tolerance}, so the verdict cannot be "remove"`)
        }
        if (experiment.verdict !== 'remove' && experiment.verdict !== 'keep') {
          errors.push(`${at}: experiment.verdict must be "remove" or "keep"`)
        }
      }
      if (experiment.verdict === 'remove' && !obligations.some((o) => String(o?.disposition ?? '') === 'ablated')) {
        errors.push(`${at}: an R2 removal must mark the ablated obligations`)
      }
      const deletesText =
        entry.scope === 'full' || obligations.some((o) => String(o?.disposition ?? '') === 'ablated')
      if (deletesText && experiment.verdict !== 'remove') {
        errors.push(`${at}: a "keep" verdict cannot authorize deleting the skill; the ablation did not support removal`)
      }
      if (typeof experiment.rerun !== 'string' || !experiment.rerun.startsWith('node scripts/')) {
        errors.push(`${at}: experiment.rerun must be a node scripts/ command`)
      } else if (!existsSync(join(REPO, experiment.rerun.split(' ')[1] ?? ''))) {
        errors.push(`${at}: experiment.rerun names a script that does not exist`)
      }
    }
    if (obligations.some((o) => String(o?.disposition ?? '') === 'retained')) {
      errors.push(`${at}: R2 removes judgment text, so a retained obligation contradicts the gate`)
    }
  }

  if (entry.gate === 'R3') {
    const capability = register.capability
    if (capability === undefined) {
      errors.push(`${at}: R3 needs a capability block naming what this host cannot do`)
    } else {
      for (const key of ['hostVersion', 'pluginVersion', 'missingPrimitive', 'repro']) {
        const value = capability[key]
        if (typeof value !== 'string' || value.trim() === '') errors.push(`${at}: capability.${key} is required`)
      }
      if (!Array.isArray(capability.alternatives) || capability.alternatives.length === 0) {
        errors.push(`${at}: capability.alternatives must list the paths a user takes instead`)
      }
      if (typeof capability.repro === 'string' && !existsSync(join(REPO, capability.repro))) {
        errors.push(`${at}: capability.repro ${capability.repro} does not exist`)
      }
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

  // Only an entry that removes the skill from play must leave no route behind.
  if (!removesEntry) {
    // partial retirement keeps the skill live and routed
  } else {
  // Matches skills/<name> with or without a trailing slash, and relative forms
  // such as ../skills/<name>/SKILL.md. A bare word boundary avoids matching a
  // different skill whose name merely starts the same way.
  // A route is any reference the model could follow: a markdown link target, a
  // code span, or prose naming the path. Link targets are resolved against the
  // file that holds them, so ../x/./SKILL.md, //, and other spellings of the
  // same path all land on the same answer.
  const skillDir = join(ASSETS, 'skills', skill) + '/'
  const commandForms = new Set([skill, `/${skill}`])
  for (const file of routed) {
    const text = readFileSync(file, 'utf8')
    const rel = file.slice(REPO.length + 1)
    let hit = false

    for (const match of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = match[1].split('#')[0]
      if (target === '' || /^[a-z]+:/i.test(target)) continue
      const resolved = resolvePath(dirname(file), target)
      if (resolved.startsWith(skillDir) || resolved === join(ASSETS, 'skills', skill)) hit = true
    }

    for (const match of text.matchAll(/`([^`]+)`/g)) {
      const span = match[1].trim()
      if (commandForms.has(span)) hit = true
      if (span.includes('/') && !/^[a-z]+:/i.test(span)) {
        const resolved = resolvePath(dirname(file), span)
        if (resolved.startsWith(skillDir)) hit = true
      }
    }

    if (new RegExp(`(^|[\\s(\`])skills/${skill}(?![\\w-])`).test(text)) hit = true

    if (hit) errors.push(`${at}: ${rel} still routes to ${skill}`)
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
