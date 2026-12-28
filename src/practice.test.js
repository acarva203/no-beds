import { test } from 'node:test'
import assert from 'node:assert/strict'
import { practice } from './practice.js'
test('teaching case distinguishes discharge from inpatient transfer', () => {
  const { first, flow } = practice()
  for (const k of ['hold', 'doctor', 'nurses', 'beds']) {
    const transferred = k === 'beds' ? 3 : 0
    assert.deepEqual(flow(k), { discharged: 4, transferred, boarding: 7 - transferred })
    assert.equal(first(k)[48].treated, 4 + transferred)
  }
})
test('timing challenge has two solutions, both with a real score trade-off', () => {
  const { mina, timing } = practice()
  assert.equal(mina.wait, 18)
  assert.equal(timing(1).patient.seen, null)
  assert.equal(timing(1).score, 2406)
  for (const r of [1, 2, 3, 4, 5]) {
    const result = timing(r)
    assert.equal(result.success, [2, 5].includes(r))
    if (result.success) {
      assert.ok(result.score < timing(1).score)
      assert.equal(result.patient.wait, r === 2 ? 10 : 13)
    } else assert.equal(result.patient.status, 'Waiting')
  }
})
