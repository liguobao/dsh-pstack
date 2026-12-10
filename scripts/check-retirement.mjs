#!/usr/bin/env node
/**
 * Enforces assets/retirements.json against the tree.
 *
 * A retirement is a claim about coverage, so the claim has to be checkable:
 * which gate, which obligations, which artifact, and whether the name really
 * stopped resolving. This script cannot judge whether an ablation was honest.
 * It can refuse a retirement that named no gate, pointed at nothing, kept the
 * body registered, or left the decision log silent.
 *
 *   node scripts/check-retirement.mjs
 *
 * Exit 0 when every entry is complete, 1 when one is, 2 when the files the
 * audit depends on are missing.
 */

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = join(HERE, '..')
const ASSETS = join(REPO, 'assets')
const GATES = new Set(['R1', 'R2', 'R3', 'R4'])

function readJson(path, label) {
  if (!existsSync(path)) {
    console.error(`${label} not found at ${path}`)
    process.exit(2)
  }
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    console.error(`${label} is not valid JSON: ${error.message}`)
    process.exit(2)
  }
}

const retirements = readJson(join(ASSETS, 'retirements.json'), 'assets/retirements.json')
const registry = readJson(join(ASSETS, 'registry.json'), 'assets/registry.json')
const pkg = readJson(join(REPO, 'package.json'), 'package.json')
const checkScript = pkg.scripts?.check ?? ''
const decided = existsSync(join(REPO, 'decisions.tsv')) ? readFileSync(join(REPO, 'decisions.tsv'), 'utf8') : ''

const registered = new Set(registry.entries.map((entry) => entry.name))
const errors = []

for (const entry of retirements.retired ?? []) {
  const { skill, gate } = entry
  const at = `retirement ${skill ?? '(no skill)'}`

  if (typeof skill !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(skill)) {
    errors.push(`${at}: skill must be a kebab-case name`)
    continue
  }
  if (!GATES.has(gate)) {
    errors.push(`${at}: gate must be R1, R2, R3, or R4, got ${String(gate)}`)
    continue
  }

  if (registered.has(skill)) {
    errors.push(`${at}: still listed in registry.json, so it was not retired`)
  }

  const bodyPath = join(ASSETS, 'skills', skill, 'SKILL.md')
  if (gate === 'R3') {
    if (!existsSync(bodyPath)) errors.push(`${at}: R3 keeps the body on disk, but ${bodyPath} is gone`)
    if (entry.status !== 'unrouted') errors.push(`${at}: R3 requires status "unrouted", got ${String(entry.status)}`)
  } else if (existsSync(bodyPath)) {
    errors.push(`${at}: ${gate} deletes the body, but ${bodyPath} still exists`)
  }

  if (gate === 'R1') {
    const obligations = Array.isArray(entry.obligations) ? entry.obligations : []
    if (obligations.length === 0) errors.push(`${at}: R1 must name the obligations it replaced`)
    for (const obligation of obligations) {
      if (typeof obligation?.claim !== 'string' || obligation.claim.trim() === '') {
        errors.push(`${at}: every obligation needs a claim`)
        continue
      }
      const checkPath = obligation.check
      if (typeof checkPath !== 'string' || checkPath === '') {
        errors.push(`${at}: obligation "${obligation.claim}" names no check`)
        continue
      }
      if (!existsSync(join(REPO, checkPath))) {
        errors.push(`${at}: check ${checkPath} does not exist`)
      } else if (!checkScript.includes(checkPath)) {
        errors.push(`${at}: check ${checkPath} is not wired into the package.json check script`)
      }
    }
  }

  if (gate === 'R2') {
    if (typeof entry.evidence !== 'string' || !entry.evidence.startsWith('artifact:')) {
      errors.push(`${at}: R2 must point evidence at artifact:<path>`)
    } else {
      const artifact = entry.evidence.slice('artifact:'.length)
      if (!existsSync(join(REPO, artifact))) errors.push(`${at}: artifact ${artifact} does not exist`)
    }
    if (typeof entry.pinned !== 'string' || entry.pinned.trim() === '') {
      errors.push(`${at}: R2 must record the pinned model and configuration`)
    }
    if (typeof entry.rerun !== 'string' || entry.rerun.trim() === '') {
      errors.push(`${at}: R2 must record the command that reproduces the comparison`)
    }
  }

  if (gate === 'R4') {
    if (typeof entry.mergedInto !== 'string' || !registered.has(entry.mergedInto)) {
      errors.push(`${at}: R4 must name a live skill in mergedInto`)
    }
  }

  const row = decided
    .split('\n')
    .find((line) => new RegExp(`^[^\\t]*\\t[^\\t]*\\tretire\\(${skill}\\): ${gate}`).test(line))
  if (row === undefined) {
    errors.push(`${at}: decisions.tsv has no "retire(${skill}): ${gate}" row`)
  }
}

if (errors.length > 0) {
  console.error(`retirements: ${errors.length} problem(s)`)
  for (const error of errors) console.error(`  ${error}`)
  console.error('\nA retirement that cannot show its gate and its coverage is a deletion with a story attached.')
  process.exit(1)
}

const count = (retirements.retired ?? []).length
console.log(
  count === 0
    ? `retirements: none recorded, ${registered.size} skills registered and live`
    : `retirements: ${count} recorded, ${registered.size} skills still registered`,
)
