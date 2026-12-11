import assert from 'node:assert/strict'
import test from 'node:test'
import { createModeState } from '../lib/mode-state.mjs'
import { normalizeConfig } from '../lib/settings.mjs'
import { collectCatalogue, routeHealth } from '../lib/model-catalog.mjs'

test('mode records normalize ids and preserve the single-record compatibility fallback', () => {
  const state = createModeState()
  assert.equal(state.query('missing').known, false)
  state.record({ agent: { session: { id: ' alpha ' } } }, 'on')
  assert.equal(state.query('session-alpha').mode, 'on')
  assert.equal(state.query('other-id').fallback, true)
  state.record({ agent: { sessionId: 'beta' } }, 'off')
  assert.equal(state.query('session-beta').mode, 'off')
  assert.equal(state.query('other-id').known, false)
  assert.equal(state.query('alpha').mode, 'on')
})

test('an explicit reset does not resurrect a legacy role or pool', () => {
  const settings = normalizeConfig({
    models: { code: 'vendor/old', 'feature-refactoring': 'inherit', 'arena-runners': 'vendor/old' },
    pools: { strong: '', medium: '', weak: '' },
    reviewPanel: 'vendor/old',
  })
  assert.equal(settings.models['feature-refactoring'], 'inherit')
  assert.deepEqual(settings.pools, { strong: '', medium: '', weak: '' })
  assert.equal(normalizeConfig({ models: { code: 'vendor/old' } }).models['feature-refactoring'], 'vendor/old')
})

test('one failing provider does not erase the working provider or hide its error', async () => {
  const ctx = { get: () => ({
    listProviders: () => ['working', 'offline'],
    listModels: async provider => {
      if (provider === 'offline') throw new Error('unavailable')
      return [{ id: 'code' }]
    },
    resolveModelInfo: async (provider, model) => {
      if (provider === 'offline') throw new Error('unavailable')
      assert.equal(model, 'code')
      return { reasoning: { efforts: [{ id: 'high' }], defaultEffort: 'high' } }
    },
  }) }
  assert.deepEqual(await collectCatalogue(ctx), {
    providers: [{ provider: 'working', models: ['code'] }],
    errors: [{ provider: 'offline', message: 'unavailable' }],
  })
  const rows = await routeHealth(ctx, { models: { code: 'working/code' }, pools: { strong: 'working/code@high,offline/code' } })
  assert.equal(rows.length, 2)
  assert.equal(rows[0].served, true)
  assert.deepEqual(rows[0].efforts, ['high'])
  assert.equal(rows[1].served, false)
})
