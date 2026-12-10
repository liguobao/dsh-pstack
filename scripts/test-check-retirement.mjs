#!/usr/bin/env node
/**
 * Acceptance test for scripts/check-retirement.mjs.
 *
 * Every rejection below is a bypass a review actually reproduced. The two legal
 * retirements must keep passing, because a gate that rejects lawful work is not
 * usable either.
 *
 *   node scripts/test-check-retirement.mjs
 */

import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = join(HERE, '..')
const scratch = mkdtempSync(join(tmpdir(), 'dsh-pstack-retirement-'))

function seed() {
  for (const item of ['scripts', 'assets', 'docs', 'package.json', 'decisions.tsv']) {
    const from = join(REPO, item)
    if (existsSync(from)) cpSync(from, join(scratch, item), { recursive: true })
  }
  mkdirSync(join(scratch, 'samples'), { recursive: true })
  writeFileSync(join(scratch, 'samples', 'failing.txt'), 'commented out code\n')
  writeFileSync(join(scratch, 'samples', 'passing.txt'), 'clean\n')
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

const read = (rel) => readFileSync(join(scratch, rel), 'utf8')
const write = (rel, text) => {
  mkdirSync(dirname(join(scratch, rel)), { recursive: true })
  writeFileSync(join(scratch, rel), text)
}
const json = (rel) => JSON.parse(read(rel))

function dropRegistry(skill) {
  const registry = json('assets/registry.json')
  registry.entries = registry.entries.filter((entry) => entry.name !== skill)
  registry.count = registry.entries.length
  write('assets/registry.json', `${JSON.stringify(registry, null, 2)}\n`)
}

function dropRoute(skill) {
  // Simulate a real retirement: every routing file stops naming the skill.
  const files = ['assets/SKILL.md']
  for (const dir of ['assets/playbooks', 'assets/skills']) {
    for (const entry of readdirSync(join(scratch, dir), { withFileTypes: true })) {
      if (entry.isDirectory()) files.push(`${dir}/${entry.name}/SKILL.md`)
      else if (entry.name.endsWith('.md')) files.push(`${dir}/${entry.name}`)
    }
  }
  for (const file of files) {
    if (!existsSync(join(scratch, file))) continue
    const text = read(file)
      .replaceAll(`\`/${skill}\``, '`(removed)`')
      .replaceAll(`\`${skill}\``, '`(removed)`')
      .replaceAll(`skills/${skill}/`, 'retired/')
      .replaceAll(`${skill}/SKILL.md`, 'retired/SKILL.md')
    write(file, text)
  }
}

function decide(skill, gate, result = 'PASS') {
  write(
    'decisions.tsv',
    `${read('decisions.tsv')}2026-12-10T17:00:00+08:00\tretirement\tretire(${skill}): ${gate}\tgate exercised\tartifact:docs/retirement/${skill}.json\t${result}\n`,
  )
}

function retire(entry, register) {
  const retirements = json('assets/retirements.json')
  retirements.retired = [entry]
  write('assets/retirements.json', `${JSON.stringify(retirements, null, 2)}\n`)
  write(`docs/retirement/${entry.skill}.json`, `${JSON.stringify({ skill: entry.skill, ...register }, null, 2)}\n`)
}

const R1_OBLIGATIONS = [
  { claim: 'no commented-out code survives a diff', disposition: 'replaced:scripts/check-assets.mjs', source: 'Steps 1-3' },
  { claim: 'a suppression must name a faulty rule', disposition: 'retained', source: 'Step 4' },
]
const R1_FULL_OBLIGATIONS = [
  { claim: 'no commented-out code survives a diff', disposition: 'replaced:scripts/check-assets.mjs', source: 'Steps 1-3' },
  { claim: 'a suppression must name a faulty rule', disposition: 'replaced:scripts/check-assets.mjs', source: 'Step 4' },
]
const R1_SAMPLES = [
  { check: 'scripts/check-assets.mjs', input: 'samples/failing.txt', expect: 'fail' },
  { check: 'scripts/check-assets.mjs', input: 'samples/passing.txt', expect: 'pass' },
]

function r2Experiment(vetoTriggered) {
  const tasks = [1, 2, 3, 4, 5].map((id) => ({ id: `t${id}`, historicalFailure: id === 1 }))
  const runs = []
  for (const task of tasks) {
    for (const arm of ['with', 'without']) {
      for (const run of [1, 2, 3]) {
        const base = arm === 'without' ? 8 : vetoTriggered && task.id === 't1' ? 2 : 7.5
        runs.push({ task: task.id, arm, run, score: base, isolated: true, blind: true, artifact: 'samples/passing.txt' })
      }
    }
  }
  return {
    pinned: { model: 'm1', config: 'c1', skillRevision: 'r1', commit: 'abc1234' },
    tasks,
    runs,
    tolerance: 1,
    veto: 3,
    verdict: 'remove',
    rerun: 'node scripts/check-assets.mjs',
  }
}


function r2With(mutate) {
  const experiment = r2Experiment(false)
  mutate(experiment)
  return {
    obligations: [{ claim: 'prose that fails a check should not exist', disposition: 'ablated', source: 'Step 2' }],
    experiment,
  }
}

const CASES = [
  {
    name: 'legal full R1',
    expect: 0,
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-comments'), { recursive: true, force: true })
      dropRegistry('no-comments')
      dropRoute('no-comments')
      retire({ skill: 'no-comments', gate: 'R1', scope: 'full', approver: 'YG' }, { obligations: R1_FULL_OBLIGATIONS, samples: R1_SAMPLES })
      decide('no-comments', 'R1')
    },
  },
  {
    name: 'legal partial R1 keeps the body and its route',
    expect: 0,
    apply: () => {
      retire({ skill: 'no-comments', gate: 'R1', scope: 'partial', approver: 'YG' }, { obligations: R1_OBLIGATIONS, samples: R1_SAMPLES })
      decide('no-comments', 'R1')
    },
  },
  {
    name: 'R2 whose verdict says keep while deleting',
    expect: 1,
    reason: 'cannot authorize deleting',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-prose'), { recursive: true, force: true })
      dropRegistry('no-prose')
      dropRoute('no-prose')
      retire({ skill: 'no-prose', gate: 'R2', scope: 'full', approver: 'YG' }, r2With((experiment) => { experiment.verdict = 'keep' }))
      decide('no-prose', 'R2')
    },
  },
  {
    name: 'R2 that repeats one task five times',
    expect: 1,
    reason: 'repeats a task id',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-prose'), { recursive: true, force: true })
      dropRegistry('no-prose')
      dropRoute('no-prose')
      retire({ skill: 'no-prose', gate: 'R2', scope: 'full', approver: 'YG' }, r2With((experiment) => {
        experiment.tasks = [1, 2, 3, 4, 5].map(() => ({ id: 't1', historicalFailure: true }))
        experiment.runs = experiment.runs.filter((run) => run.task === 't1')
      }))
      decide('no-prose', 'R2')
    },
  },
  {
    name: 'R2 whose runs point at missing artifacts',
    expect: 1,
    reason: 'missing artifact',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-prose'), { recursive: true, force: true })
      dropRegistry('no-prose')
      dropRoute('no-prose')
      retire({ skill: 'no-prose', gate: 'R2', scope: 'full', approver: 'YG' }, r2With((experiment) => {
        for (const run of experiment.runs) run.artifact = 'samples/does-not-exist.json'
      }))
      decide('no-prose', 'R2')
    },
  },
  {
    name: 'R3 that leaves a reference-style route',
    expect: 1,
    reason: 'still routes to make-bot-ui',
    apply: () => {
      dropRegistry('make-bot-ui')
      retire({ skill: 'make-bot-ui', gate: 'R3', scope: 'partial', approver: 'YG', status: 'unrouted', usage: 'UNKNOWN' }, {
        obligations: [{ claim: 'buttons wake a bot over a webhook', disposition: 'retained', source: 'Steps 1-2' }],
        capability: { hostVersion: 'dsh 0.2.2', pluginVersion: '0.3.1', missingPrimitive: 'bot runtime', repro: 'samples/passing.txt', alternatives: ['a webhook you own'] },
      })
      write('assets/SKILL.md', `${read('assets/SKILL.md')}\nFor bot UI, invoke [the skill][retired-bot].\n\n[retired-bot]: skills/make-bot-ui/SKILL.md\n`)
      decide('make-bot-ui', 'R3')
    },
  },
  {
    name: 'R3 that leaves a relative route',
    expect: 1,
    reason: 'still routes to make-bot-ui',
    apply: () => {
      dropRegistry('make-bot-ui')
      retire({ skill: 'make-bot-ui', gate: 'R3', scope: 'partial', approver: 'YG', status: 'unrouted', usage: 'UNKNOWN' }, {
        obligations: [{ claim: 'buttons wake a bot over a webhook', disposition: 'retained', source: 'Steps 1-2' }],
        capability: { hostVersion: 'dsh 0.2.2', pluginVersion: '0.3.1', missingPrimitive: 'bot runtime', repro: 'samples/passing.txt', alternatives: ['a webhook you own'] },
      })
      write('assets/SKILL.md', `${read('assets/SKILL.md')}\nSee [it](../skills/make-bot-ui/SKILL.md).\n`)
      decide('make-bot-ui', 'R3')
    },
  },
  {
    name: 'R2 with a non-finite score',
    expect: 1,
    reason: 'finite number',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-prose'), { recursive: true, force: true })
      dropRegistry('no-prose')
      dropRoute('no-prose')
      retire({ skill: 'no-prose', gate: 'R2', scope: 'full', approver: 'YG' }, r2With((experiment) => {
        experiment.runs[0].score = null
      }))
      decide('no-prose', 'R2')
    },
  },
  {
    name: 'R3 that leaves a sibling route',
    expect: 1,
    reason: 'still routes to no-comments',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-comments'), { recursive: true, force: true })
      dropRegistry('no-comments')
      retire({ skill: 'no-comments', gate: 'R1', scope: 'full', approver: 'YG' }, { obligations: R1_FULL_OBLIGATIONS, samples: R1_SAMPLES })
      write('assets/skills/poteto-help/SKILL.md', `${read('assets/skills/poteto-help/SKILL.md')}\nSee [it](../no-comments/SKILL.md).\n`)
      decide('no-comments', 'R1')
    },
  },
  {
    name: 'R2 with an infinite veto line',
    expect: 1,
    reason: 'veto must be a finite number',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-prose'), { recursive: true, force: true })
      dropRegistry('no-prose')
      dropRoute('no-prose')
      retire({ skill: 'no-prose', gate: 'R2', scope: 'full', approver: 'YG' }, r2With((experiment) => {
        experiment.tolerance = 1e400
        experiment.veto = 1e400
      }))
      decide('no-prose', 'R2')
    },
  },
  {
    name: 'R3 that leaves a slash-command route',
    expect: 1,
    reason: 'still routes to make-bot-ui',
    apply: () => {
      dropRegistry('make-bot-ui')
      retire({ skill: 'make-bot-ui', gate: 'R3', scope: 'partial', approver: 'YG', status: 'unrouted', usage: 'UNKNOWN' }, {
        obligations: [{ claim: 'buttons wake a bot over a webhook', disposition: 'retained', source: 'Steps 1-2' }],
        capability: { hostVersion: 'dsh 0.2.2', pluginVersion: '0.3.1', missingPrimitive: 'bot runtime', repro: 'samples/passing.txt', alternatives: ['a webhook you own'] },
      })
      write('assets/SKILL.md', `${read('assets/SKILL.md')}\nUse \`/make-bot-ui\` for this.\n`)
      decide('make-bot-ui', 'R3')
    },
  },
  {
    name: 'R3 that pads the code span with spaces',
    expect: 1,
    reason: 'still routes to make-bot-ui',
    apply: () => {
      dropRegistry('make-bot-ui')
      retire({ skill: 'make-bot-ui', gate: 'R3', scope: 'partial', approver: 'YG', status: 'unrouted', usage: 'UNKNOWN' }, {
        obligations: [{ claim: 'buttons wake a bot over a webhook', disposition: 'retained', source: 'Steps 1-2' }],
        capability: { hostVersion: 'dsh 0.2.2', pluginVersion: '0.3.1', missingPrimitive: 'bot runtime', repro: 'samples/passing.txt', alternatives: ['a webhook you own'] },
      })
      write('assets/SKILL.md', `${read('assets/SKILL.md')}\nUse \` /make-bot-ui \` for this.\n`)
      decide('make-bot-ui', 'R3')
    },
  },
  {
    name: 'R3 that hides a dot segment in the route',
    expect: 1,
    reason: 'still routes to make-bot-ui',
    apply: () => {
      dropRegistry('make-bot-ui')
      retire({ skill: 'make-bot-ui', gate: 'R3', scope: 'partial', approver: 'YG', status: 'unrouted', usage: 'UNKNOWN' }, {
        obligations: [{ claim: 'buttons wake a bot over a webhook', disposition: 'retained', source: 'Steps 1-2' }],
        capability: { hostVersion: 'dsh 0.2.2', pluginVersion: '0.3.1', missingPrimitive: 'bot runtime', repro: 'samples/passing.txt', alternatives: ['a webhook you own'] },
      })
      write('assets/SKILL.md', `${read('assets/SKILL.md')}\nSee [it](../make-bot-ui/./SKILL.md).\n`)
      decide('make-bot-ui', 'R3')
    },
  },
  {
    name: 'R3 that doubles the dot segment',
    expect: 1,
    reason: 'still routes to make-bot-ui',
    apply: () => {
      dropRegistry('make-bot-ui')
      retire({ skill: 'make-bot-ui', gate: 'R3', scope: 'partial', approver: 'YG', status: 'unrouted', usage: 'UNKNOWN' }, {
        obligations: [{ claim: 'buttons wake a bot over a webhook', disposition: 'retained', source: 'Steps 1-2' }],
        capability: { hostVersion: 'dsh 0.2.2', pluginVersion: '0.3.1', missingPrimitive: 'bot runtime', repro: 'samples/passing.txt', alternatives: ['a webhook you own'] },
      })
      write('assets/SKILL.md', `${read('assets/SKILL.md')}\nSee [it](../make-bot-ui/././SKILL.md).\n`)
      decide('make-bot-ui', 'R3')
    },
  },
  {
    name: 'R3 that doubles the slash',
    expect: 1,
    reason: 'still routes to make-bot-ui',
    apply: () => {
      dropRegistry('make-bot-ui')
      retire({ skill: 'make-bot-ui', gate: 'R3', scope: 'partial', approver: 'YG', status: 'unrouted', usage: 'UNKNOWN' }, {
        obligations: [{ claim: 'buttons wake a bot over a webhook', disposition: 'retained', source: 'Steps 1-2' }],
        capability: { hostVersion: 'dsh 0.2.2', pluginVersion: '0.3.1', missingPrimitive: 'bot runtime', repro: 'samples/passing.txt', alternatives: ['a webhook you own'] },
      })
      write('assets/SKILL.md', `${read('assets/SKILL.md')}\nSee [it](../make-bot-ui//SKILL.md).\n`)
      decide('make-bot-ui', 'R3')
    },
  },
  {
    name: 'R3 that climbs out and back',
    expect: 1,
    reason: 'still routes to make-bot-ui',
    apply: () => {
      dropRegistry('make-bot-ui')
      retire({ skill: 'make-bot-ui', gate: 'R3', scope: 'partial', approver: 'YG', status: 'unrouted', usage: 'UNKNOWN' }, {
        obligations: [{ claim: 'buttons wake a bot over a webhook', disposition: 'retained', source: 'Steps 1-2' }],
        capability: { hostVersion: 'dsh 0.2.2', pluginVersion: '0.3.1', missingPrimitive: 'bot runtime', repro: 'samples/passing.txt', alternatives: ['a webhook you own'] },
      })
      write('assets/SKILL.md', `${read('assets/SKILL.md')}\nSee [it](../make-bot-ui/../make-bot-ui/SKILL.md).\n`)
      decide('make-bot-ui', 'R3')
    },
  },
  {
    name: 'legal R2 removal',
    expect: 0,
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-prose'), { recursive: true, force: true })
      dropRegistry('no-prose')
      dropRoute('no-prose')
      retire({ skill: 'no-prose', gate: 'R2', scope: 'full', approver: 'YG' }, {
        obligations: [{ claim: 'prose that fails a check should not exist', disposition: 'ablated', source: 'Step 2' }],
        experiment: r2Experiment(false),
      })
      decide('no-prose', 'R2')
    },
  },
  {
    name: 'R2 whose task regressed past the veto line',
    expect: 1,
    reason: 'regressed past the veto line',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-prose'), { recursive: true, force: true })
      dropRegistry('no-prose')
      dropRoute('no-prose')
      retire({ skill: 'no-prose', gate: 'R2', scope: 'full', approver: 'YG' }, {
        obligations: [{ claim: 'prose that fails a check should not exist', disposition: 'ablated', source: 'Step 2' }],
        experiment: r2Experiment(true),
      })
      decide('no-prose', 'R2')
    },
  },
  {
    name: 'R2 with an empty experiment',
    expect: 1,
    reason: 'experiment block',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-prose'), { recursive: true, force: true })
      dropRegistry('no-prose')
      dropRoute('no-prose')
      retire({ skill: 'no-prose', gate: 'R2', scope: 'full', approver: 'YG' }, {
        obligations: [{ claim: 'prose that fails a check should not exist', disposition: 'ablated', source: 'Step 2' }],
      })
      decide('no-prose', 'R2')
    },
  },
  {
    name: 'R1 without red and green samples',
    expect: 1,
    reason: 'red and green samples',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-comments'), { recursive: true, force: true })
      dropRegistry('no-comments')
      dropRoute('no-comments')
      retire({ skill: 'no-comments', gate: 'R1', scope: 'full', approver: 'YG' }, { obligations: R1_OBLIGATIONS })
      decide('no-comments', 'R1')
    },
  },
  {
    name: 'obligation without a source section',
    expect: 1,
    reason: 'source section',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-comments'), { recursive: true, force: true })
      dropRegistry('no-comments')
      dropRoute('no-comments')
      retire({ skill: 'no-comments', gate: 'R1', scope: 'full', approver: 'YG' }, {
        obligations: [{ claim: 'no commented-out code survives a diff', disposition: 'replaced:scripts/check-assets.mjs' }],
        samples: R1_SAMPLES,
      })
      decide('no-comments', 'R1')
    },
  },
  {
    name: 'unwired check',
    expect: 1,
    reason: 'not wired into the check script',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-comments'), { recursive: true, force: true })
      dropRegistry('no-comments')
      dropRoute('no-comments')
      retire({ skill: 'no-comments', gate: 'R1', scope: 'full', approver: 'YG' }, {
        obligations: [{ claim: 'no commented-out code survives a diff', disposition: 'replaced:scripts/test-check-decisions.mjs', source: 'Step 1' }],
        samples: R1_SAMPLES,
      })
      decide('no-comments', 'R1')
    },
  },
  {
    name: 'full retirement that kept the body',
    expect: 1,
    reason: 'still exists',
    apply: () => {
      dropRegistry('no-comments')
      dropRoute('no-comments')
      retire({ skill: 'no-comments', gate: 'R1', scope: 'full', approver: 'YG' }, { obligations: R1_FULL_OBLIGATIONS, samples: R1_SAMPLES })
      decide('no-comments', 'R1')
    },
  },
  {
    name: 'R3 without a capability block',
    expect: 1,
    reason: 'capability block',
    apply: () => {
      dropRegistry('make-bot-ui')
      dropRoute('make-bot-ui')
      retire({ skill: 'make-bot-ui', gate: 'R3', scope: 'partial', approver: 'YG', status: 'unrouted', usage: 'UNKNOWN' }, {
        obligations: [{ claim: 'buttons wake a bot over a webhook', disposition: 'retained', source: 'Steps 1-2' }],
      })
      decide('make-bot-ui', 'R3')
    },
  },
  {
    name: 'R3 with a missing repro',
    expect: 1,
    reason: 'capability.repro',
    apply: () => {
      dropRegistry('make-bot-ui')
      dropRoute('make-bot-ui')
      retire({ skill: 'make-bot-ui', gate: 'R3', scope: 'partial', approver: 'YG', status: 'unrouted', usage: 'UNKNOWN' }, {
        obligations: [{ claim: 'buttons wake a bot over a webhook', disposition: 'retained', source: 'Steps 1-2' }],
        capability: { hostVersion: 'dsh 0.2.2', pluginVersion: '0.3.1', missingPrimitive: 'bot runtime', repro: 'samples/nope.txt', alternatives: ['a webhook you own'] },
      })
      decide('make-bot-ui', 'R3')
    },
  },
  {
    name: 'silent deletion with no entry',
    expect: 1,
    reason: 'no retirement entry',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'unslop'), { recursive: true, force: true })
      dropRegistry('unslop')
    },
  },
  {
    name: 'manifest row deleted instead of retired',
    expect: 1,
    reason: 'dropped from the frozen manifest',
    apply: () => {
      const manifest = json('assets/skills.manifest.json')
      manifest.skills = manifest.skills.filter((item) => item.name !== 'unslop')
      write('assets/skills.manifest.json', `${JSON.stringify(manifest, null, 2)}\n`)
      rmSync(join(scratch, 'assets', 'skills', 'unslop'), { recursive: true, force: true })
      dropRegistry('unslop')
    },
  },
  {
    name: 'residual code-span route to a retired skill',
    expect: 1,
    reason: 'still routes to',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-comments'), { recursive: true, force: true })
      dropRegistry('no-comments')
      retire({ skill: 'no-comments', gate: 'R1', scope: 'full', approver: 'YG' }, { obligations: R1_FULL_OBLIGATIONS, samples: R1_SAMPLES })
      decide('no-comments', 'R1')
    },
  },
  {
    name: 'decision row that is not a pass',
    expect: 1,
    reason: 'must end in PASS',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-comments'), { recursive: true, force: true })
      dropRegistry('no-comments')
      dropRoute('no-comments')
      retire({ skill: 'no-comments', gate: 'R1', scope: 'full', approver: 'YG' }, { obligations: R1_FULL_OBLIGATIONS, samples: R1_SAMPLES })
      decide('no-comments', 'R1', 'FAIL')
    },
  },
  {
    name: 'decision evidence pointing somewhere else',
    expect: 1,
    reason: 'must be artifact:docs/retirement/no-comments.json',
    apply: () => {
      rmSync(join(scratch, 'assets', 'skills', 'no-comments'), { recursive: true, force: true })
      dropRegistry('no-comments')
      dropRoute('no-comments')
      retire({ skill: 'no-comments', gate: 'R1', scope: 'full', approver: 'YG' }, { obligations: R1_FULL_OBLIGATIONS, samples: R1_SAMPLES })
      write('decisions.tsv', `${read('decisions.tsv')}2026-12-10T17:01:00+08:00\tretirement\tretire(no-comments): R1\tx\tartifact:assets/references/retirement.md\tPASS\n`)
    },
  },
]

function audit() {
  try {
    return { code: 0, output: execFileSync(process.execPath, [join(scratch, 'scripts', 'check-retirement.mjs')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }
  } catch (error) {
    return { code: error.status ?? 1, output: `${error.stdout ?? ''}${error.stderr ?? ''}` }
  }
}

let failures = 0
const report = []

try {
  for (const testCase of CASES) {
    reset()
    testCase.apply()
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
