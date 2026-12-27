import { test } from 'node:test'
import assert from 'node:assert/strict'
import { simulate, resources } from './sim.js'

test('reject invalid choice and unknown shift', () => {
  assert.throws(() => simulate(3), RangeError)
  assert.throws(() => simulate(1, 'scanner'), RangeError)
})

test('same starting state, two immediate inpatient openings, no shared frame objects', () => {
  for (let s = 0; s < 3; s++) {
    const baseline = simulate(s)
    const beds = simulate(s, 'beds')
    assert.deepEqual(beds[0], baseline[0])
    assert.equal(beds[0].occupied, 12)
    assert.equal(beds[0].waiting, 12)
    assert.equal(beds[1].patients.filter((p) => p.status === 'Admitted').length, 2)
    assert.equal(baseline[1].patients.filter((p) => p.status === 'Admitted').length, 0)
    assert.notEqual(beds[0].patients[0], beds[1].patients[0])
  }
})

const choices = ['baseline', 'doctor', 'nurses', 'beds']
for (const [s, expected] of ['doctor', 'beds', 'nurses'].entries()) {
  test('shift ' + s + ' respects staff capacities and transfer schedule', () => {
    const interval = [38, 65, 13][s]
    const minConsult = Math.round([21, 14, 12][s] * 0.74)
    for (const choice of choices) {
      let admitted = 0
      const frames = simulate(s, choice, 73)
      for (const [t, f] of frames.entries()) {
        assert.ok(f.occupied - f.boarding / 2 <= (choice === 'nurses' ? 14 : 10))
        // Every new assessment lasts at least minConsult minutes.
        const earlier = frames[t - minConsult]?.treated ?? 0
        assert.ok(f.treated - earlier <= (s === 0 ? 2 : 3) + Number(choice === 'doctor'))
        const transfers = f.patients.filter((p) => p.status === 'Admitted').length
        if (transfers !== admitted) {
          assert.ok(
            t % interval === 0 ||
              (choice === 'beds' && (t === 1 || t % interval === Math.ceil(interval / 2))),
          )
          assert.ok(transfers - admitted <= (t === 1 ? 2 : 1))
          admitted = transfers
        }
        for (const p of f.patients) {
          if (p.status === 'Left') {
            assert.equal(p.acuity, 'Stable')
            assert.ok(p.wait >= 100 && p.wait < 280)
          }
        }
      }
    }
  })
  test('shift ' + s + ' first-contact bottleneck across 12 seeds', () => {
    const totals = choices.map((choice) => {
      let total = 0
      for (let seed = 0; seed < 12; seed++) total += simulate(s, choice, seed).at(-1).treated
      return total
    })
    const best = totals[choices.indexOf(expected)]
    assert.ok(totals.every((n, i) => choices[i] === expected || n < best))
  })
}

test('baseline resource descriptors are independent of policy and caller mutations', () => {
  assert.throws(() => resources(-1), RangeError)
  const copy = resources(0)
  copy.doctors = 500
  assert.deepEqual([0, 1, 2].map(resources), [
    { doctors: 2, nurses: 5, cadence: 38 },
    { doctors: 3, nurses: 5, cadence: 65 },
    { doctors: 3, nurses: 5, cadence: 13 },
  ])
})

test('blocked counts elapsed queue minutes only, with simultaneous constraints', () => {
  for (let s = 0; s < 3; s++)
    for (const choice of choices) {
      const frames = simulate(s, choice)
      assert.deepEqual(frames[0].blocked, { doctors: 0, nurses: 0, beds: 0 })
      assert.deepEqual(frames[1].blocked, {
        doctors: 0,
        nurses: Number(s !== 1 && choice !== 'nurses'),
        beds: 1,
      })
      const slots = choice === 'nurses' ? 14 : 10
      for (let i = 0; i < 240; i++) {
        const f = frames[i],
          next = frames[i + 1].blocked
        const full = !!f.waiting && f.occupied === 12
        const short = !!f.waiting && f.occupied - f.boarding / 2 + 1 > slots
        assert.equal(next.beds - f.blocked.beds, Number(full))
        assert.equal(next.nurses - f.blocked.nurses, Number(short))
        const busy = next.doctors - f.blocked.doctors
        assert.ok(busy === 0 || busy === 1)
        if (!full && !short) assert.equal(busy, Number(f.waiting > 0))
      }
    }
})
