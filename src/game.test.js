import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parse, query, balance, burden, stories } from './game.js'
import { simulate } from './sim.js'
test('challenge preserves scenario and validates budget', () => {
  for (const s of ['?daily=20260911', '?shift=2&seed=71&settings=3,5,20,8', '?seed=42']) {
    const state = parse(s),
      plan = ['hold', 'beds', 'nurses', 'doctor', 'hold']
    assert.deepEqual(parse(query(state, plan)), { ...state, rival: plan })
  }
  assert.ok(balance(Array(5).fill('doctor'), 42) < 0)
  assert.equal(parse('?vs=00000').rival, null)
  assert.equal(parse('?vs=1a333&settings=0,0,0,0').mode, 'classic')
})
test('unresolved high priority patients are eligible for the report', () => {
  const [p] = stories(simulate(0, 'doctor', 21).at(-1), simulate(0, 'baseline', 21).at(-1))[0]
  assert.equal(p.name, 'Luca Reed')
})
test('leaving cannot improve the score', () => {
  let p = { seen: null, arrival: -12, acuity: 'Stable', status: 'Waiting' }
  assert.ok(burden({ ...p, status: 'Left' }, 240) > burden(p, 240))
  assert.equal(burden({ ...p, seen: 40 }, 240), 40)
})
test('impossible daily dates fall back to the current daily game', () => {
  assert.deepEqual(parse('?daily=20259999'), parse('?daily'))
})
test('sharing all feasible plans preserves 5 decisions without overspending', () => {
  for (let n = 0; n < 1024; n++) {
    const code = n.toString(4).padStart(5, '0')
    const plan = [...code].map((k) => ['doctor', 'nurses', 'beds', 'hold'][k])
    assert.deepEqual(parse('?seed=42&vs=' + code).rival, balance(plan, 42) >= 0 ? plan : null)
  }
})
test('compact practice links preserve fixed sandbox and reject overspending', () => {
  const state = parse('?shift=1&seed=21&settings=1,3,32,5&fixed=1')
  assert.equal(state.config.fixed, true)
  let count = 0
  for (let i = 0; i < 1024; i++) {
    const plan = [...i.toString(4).padStart(5, '0')].map((n) => ['doctor', 'nurses', 'beds', 'hold'][n])
    const parsed = parse(query({ ...state, practice: true }, plan))
    if (balance(plan, state.seed) < 0) assert.equal(parsed.rival, null)
    else {
      count++
      assert.deepEqual(parsed, { ...state, practice: true, rival: plan })
    }
  }
  assert.equal(count, 752)
  assert.equal(parse('?play=zz').rival, null)
  assert.equal(parse('?vs=33333').config.legacy, true)
})
