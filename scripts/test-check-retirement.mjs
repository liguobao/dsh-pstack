#!/usr/bin/env node
/**
 * Acceptance test for scripts/check-retirement.mjs.
 *
 * Review found four ways to retire a skill without covering its obligations.
 * Each case below is one of those bypasses, plus the legal partial retirement
 * that an earlier version wrongly rejected. A gate that only approves is not a
 * gate, and a gate that rejects legal work is not usable.
 *
 *   node scripts/test-check-retirement.mjs
 */

import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = join(HERE, '..')
const scratch = mkdtempSync(join(tmpdir(), 'dsh-pstack-retirement-'))

function seed() {
  for (const item of ['scripts', 'assets', 'docs', 'package.json', 'decisions.tsv', '.decisions-baseline']) {
    const from = join(REPO, item)
    if (existsSync(from)) cpSync(from, join(scratch, item), { recursive: true })
  }
  execFileSync('git', ['init', '-q'], { cwd: scratch })
  execFileSync('git', ['add', '-A'], { cwd: scratch })
  execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@local', 'commit', '-qm', 'seed'], { cwd: scratch })
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: scratch, encoding: 'utf8' }).trim()
  writeFileSync(join(scratch, '.manifest-baseline'), `${head}\n`)
  writeFileSync(join(scratch, '.decisions-baseline'), `${head}\n`)
}

function reset() {
  rmSync(scratch, { recursive: true, force: true })
  mkdirSync(scratch, { recursive: true })
  seed()
}

function audit() {
  try {
    return { code: 0, output: execFileSync(process.execPath, [join(scratch, 'scripts', 'check-retirement.mjs')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }
  } catch (error) {
    return { code: error.status ?? 1, output: `${error.stdout ?? ''}${error.stderr ?? ''}` }
  }
}

const read = (rel) => readFileSync(join(scratch, rel), 'utf8')
const write = (rel, text) => writeFileSync(join(scratch, rel), text)

function dropFromRegistry(skill) {
  const registry = JSON.parse(read('assets/registry.json'))
  registry.entries = registry.entries.filter((entry) => entry.name !== skill)
  registry.count = registry.entries.length
  write('assets/registry.json', `${JSON.stringify(registry, null, 2)}\n`)
}

function retire(entry, obligations) {
  const retirements = JSON.parse(read('assets/retirements.json'))
  retirements.retired = [entry]
  write('assets/retirements.json', `${JSON.stringify(retirements, null, 2)}\n`)
  mkdirSync(join(scratch, 'docs', 'retirement'), { recursive: true })
  write(`docs/retirement/${entry.skill}.json`, `${JSON.stringify({ skill: entry.skill, obligations }, null, 2)}\n`)
}

const CASES = [
  {
    name: 'partial retirement survives a rebuild',
    expect: 0,
    roundTrip: true,
    apply: () => {
      retire(
        { skill: 'no-comments', gate: 'R1', scope: 'partial', approver: 'YG' },
        [
          { claim: 'no commented-out code survives a diff', disposition: 'replaced:scripts/check-assets.mjs' },
          { claim: 'a suppression must name a faulty rule', disposition: 'retained' },
        ],
      )
      write('decisions.tsv', `${read('decisions.tsv')}2026-12-10T16:30:00+08:00\tretirement\tretire(no-comments): R1\tx\tartifact:docs/retirement/no-comments.json\tPASS\n`)
    },
  },
  {
    name: 'manifest row deleted instead of retired',
    expect: 1,
    reason: 'dropped from the frozen manifest',
    apply: () => {
      const manifest = JSON.parse(read('assets/skills.manifest.json'))
      manifest.skills = manifest.skills.filter((item) => item.name !== 'unslop')
      write('assets/skills.manifest.json', `${JSON.stringify(manifest, null, 2)}\n`)
      rmSync(join(scratch, 'assets', 'skills', 'unslop'), { recursive: true, force: true })
      dropFromRegistry('unslop')
    },
  },
  {
    name: 'decision evidence pointing somewhere else',
    expect: 1,
    reason: 'must be artifact:docs/retirement/no-comments.json',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-comments'), { recursive: true, force: true })
      dropFromRegistry('no-comments')
      retire({ skill: 'no-comments', gate: 'R1', scope: 'full', approver: 'YG' }, [
        { claim: 'no commented-out code survives a diff', disposition: 'replaced:scripts/check-assets.mjs' },
      ])
      write('decisions.tsv', `${read('decisions.tsv')}2026-12-10T16:31:00+08:00\tretirement\tretire(no-comments): R1\tx\tartifact:assets/references/retirement.md\tPASS\n`)
    },
  },
  {
    name: 'legal full R1',
    expect: 0,
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-comments'), { recursive: true, force: true })
      dropFromRegistry('no-comments')
      retire(
        { skill: 'no-comments', gate: 'R1', scope: 'full', approver: 'YG' },
        [{ claim: 'no commented-out code survives a diff', disposition: 'replaced:scripts/check-assets.mjs' }],
      )
      write('decisions.tsv', `${read('decisions.tsv')}2026-12-10T16:00:00+08:00\tretirement\tretire(no-comments): R1\tobligation replaced by a wired check\tartifact:docs/retirement/no-comments.json\tPASS\n`)
    },
  },
  {
    name: 'legal partial R1 keeps the body',
    expect: 0,
    apply: () => {
      retire(
        { skill: 'no-comments', gate: 'R1', scope: 'partial', approver: 'YG' },
        [
          { claim: 'no commented-out code survives a diff', disposition: 'replaced:scripts/check-assets.mjs' },
          { claim: 'a suppression must name a faulty rule', disposition: 'retained' },
        ],
      )
      write('decisions.tsv', `${read('decisions.tsv')}2026-12-10T16:01:00+08:00\tretirement\tretire(no-comments): R1\tone obligation replaced, one retained\tartifact:docs/retirement/no-comments.json\tPASS\n`)
    },
  },
  {
    name: 'full retirement that kept the body',
    expect: 1,
    reason: 'still exists',
    apply: () => {
      dropFromRegistry('no-comments')
      retire({ skill: 'no-comments', gate: 'R1', scope: 'full', approver: 'YG' }, [
        { claim: 'no commented-out code survives a diff', disposition: 'replaced:scripts/check-assets.mjs' },
      ])
      write('decisions.tsv', `${read('decisions.tsv')}2026-12-10T16:02:00+08:00\tretirement\tretire(no-comments): R1\tx\tartifact:docs/retirement/no-comments.json\tPASS\n`)
    },
  },
  {
    name: 'undeclared obligation',
    expect: 1,
    reason: 'lists no obligations',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-comments'), { recursive: true, force: true })
      dropFromRegistry('no-comments')
      retire({ skill: 'no-comments', gate: 'R1', scope: 'full', approver: 'YG' }, [])
      write('decisions.tsv', `${read('decisions.tsv')}2026-12-10T16:03:00+08:00\tretirement\tretire(no-comments): R1\tx\tartifact:docs/retirement/no-comments.json\tPASS\n`)
    },
  },
  {
    name: 'unwired check',
    expect: 1,
    reason: 'not wired into the check script',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-comments'), { recursive: true, force: true })
      dropFromRegistry('no-comments')
      retire({ skill: 'no-comments', gate: 'R1', scope: 'full', approver: 'YG' }, [
        { claim: 'no commented-out code survives a diff', disposition: 'replaced:scripts/test-check-decisions.mjs' },
      ])
      write('decisions.tsv', `${read('decisions.tsv')}2026-12-10T16:04:00+08:00\tretirement\tretire(no-comments): R1\tx\tartifact:docs/retirement/no-comments.json\tPASS\n`)
    },
  },
  {
    name: 'R2 pinned with a placeholder',
    expect: 1,
    reason: 'pinned.model',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-prose'), { recursive: true, force: true })
      dropFromRegistry('no-prose')
      retire({ skill: 'no-prose', gate: 'R2', scope: 'full', approver: 'YG', pinned: { model: '', config: 'x', skillRevision: 'x', commit: 'x' }, rerun: 'node scripts/check-assets.mjs', evidence: 'artifact:docs/retirement/no-prose.json' }, [
        { claim: 'prose that fails a check should not exist', disposition: 'ablated' },
      ])
      write('decisions.tsv', `${read('decisions.tsv')}2026-12-10T16:05:00+08:00\tretirement\tretire(no-prose): R2\tx\tartifact:docs/retirement/no-prose.json\tPASS\n`)
    },
  },
  {
    name: 'R3 without a usage verdict',
    expect: 1,
    reason: 'usage "UNKNOWN"',
    apply: () => {
      dropFromRegistry('make-bot-ui')
      retire({ skill: 'make-bot-ui', gate: 'R3', scope: 'partial', approver: 'YG', status: 'unrouted', capability: 'docs/retirement/make-bot-ui.json' }, [
        { claim: 'buttons wake a bot', disposition: 'retained' },
      ])
      write('decisions.tsv', `${read('decisions.tsv')}2026-12-10T16:06:00+08:00\tretirement\tretire(make-bot-ui): R3\tx\tartifact:docs/retirement/make-bot-ui.json\tPASS\n`)
    },
  },
  {
    name: 'silent deletion with no entry',
    expect: 1,
    reason: 'no retirement entry',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'unslop'), { recursive: true, force: true })
      dropFromRegistry('unslop')
    },
  },
  {
    name: 'residual route to a retired skill',
    expect: 1,
    reason: 'still links to skills/no-comments',
    apply: () => {
      dropFromRegistry('no-comments')
      retire({ skill: 'no-comments', gate: 'R3', scope: 'partial', approver: 'YG', status: 'unrouted', usage: 'UNKNOWN', capability: 'docs/retirement/no-comments.json' }, [
        { claim: 'no commented-out code survives a diff', disposition: 'retained' },
      ])
      write('decisions.tsv', `${read('decisions.tsv')}2026-12-10T16:07:00+08:00\tretirement\tretire(no-comments): R3\tx\tartifact:docs/retirement/no-comments.json\tPASS\n`)
      write('assets/playbooks/bug-fix.md', `${read('assets/playbooks/bug-fix.md')}\nSee [the rules](../skills/no-comments/SKILL.md).\n`)
    },
  },
  {
    name: 'retirement row that is not a pass',
    expect: 1,
    reason: 'must end in PASS',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-comments'), { recursive: true, force: true })
      dropFromRegistry('no-comments')
      retire({ skill: 'no-comments', gate: 'R1', scope: 'full', approver: 'YG' }, [
        { claim: 'no commented-out code survives a diff', disposition: 'replaced:scripts/check-assets.mjs' },
      ])
      write('decisions.tsv', `${read('decisions.tsv')}2026-12-10T16:08:00+08:00\tretirement\tretire(no-comments): R1\tx\tartifact:docs/retirement/no-comments.json\tFAIL\n`)
    },
  },
]

let failures = 0
const report = []

try {
  for (const testCase of CASES) {
    reset()
    testCase.apply()
    if (testCase.roundTrip === true) {
      const first = audit()
      const build = (() => {
        try {
          return { code: 0, output: execFileSync(process.execPath, [join(scratch, 'scripts', 'build-registry.mjs')], { cwd: scratch, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }
        } catch (error) {
          return { code: error.status ?? 1, output: `${error.stdout ?? ''}${error.stderr ?? ''}` }
        }
      })()
      const second = audit()
      const passed = first.code === 0 && build.code === 0 && second.code === 0
      if (!passed) {
        failures += 1
        report.push(`FAIL  ${testCase.name}: check ${first.code}, build ${build.code}, check ${second.code}`)
        report.push(`${first.output}${build.output}${second.output}`.trimEnd())
      } else {
        report.push(`ok    ${testCase.name}: check 0, build 0, check 0`)
      }
      continue
    }
    const result = audit()
    const wrongReason = testCase.reason !== undefined && !result.output.includes(testCase.reason)
    const passed = result.code === testCase.expect && !wrongReason
    if (!passed) failures += 1
    report.push(
      `${passed ? 'ok  ' : 'FAIL'}  ${testCase.name}: exit ${result.code}, expected ${testCase.expect}` +
        (wrongReason ? ` (missing reason: ${testCase.reason})` : ''),
    )
    if (!passed) report.push(result.output.trimEnd())
  }
} finally {
  rmSync(scratch, { recursive: true, force: true })
}

console.log(report.join('\n'))
console.log(failures === 0 ? `\nall ${CASES.length} cases behaved` : `\n${failures} case(s) misbehaved`)
process.exit(failures === 0 ? 0 : 1)
