import { test } from 'node:test'
import assert from 'node:assert/strict'
import { simulate, resources, campaign, rounds, outcome } from './sim.js'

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

test('campaign conditions vary, respect sandbox starts, and fit in the event panel', () => {
  const config = { doctors: 1, nurses: 3, cadence: 75, gap: 12 }
  const [first, ...later] = rounds(2, 8, config)
  assert.equal(first.doctors, 1)
  assert.equal(first.nurses, 3)
  assert.equal(first.cadence, 75)
  assert.equal(first.gap, 12)
  assert.match(first.description, /12 minutes/)
  assert.ok(later.some((x) => x.doctors === 2))
  for (let s = 0; s < 3; s++) {
    const sets = Array.from({ length: 40 }, (_, seed) => rounds(s, seed))
    for (const key of ['doctors', 'nurses', 'cadence']) {
      assert.ok(new Set(sets.map((x) => x[0][key])).size > 1)
    }
    assert.ok(new Set(sets.map((x) => x[1].title)).size === [5, 6, 4][s])
    for (const stages of sets) {
      assert.equal(stages.length, 5)
      assert.ok(
        stages.some((x) => x.doctors === (stages[0].doctors === 1 ? 2 : stages[0].doctors - 1)),
      )
      assert.ok(stages.some((x) => x.nurses < stages[0].nurses))
      if (stages[1].title === 'Inpatient ward opens') {
        assert.equal(s, 1)
        assert.ok(
          stages
            .slice(1)
            .every((x) => x.cadence === stages[1].cadence && x.cadence < stages[0].cadence),
        )
      } else assert.ok(stages.some((x) => x.cadence > stages[0].cadence))
      assert.ok(stages.some((x) => x.title === 'Arrival surge'))
      assert.ok(stages.every((x) => x.title.length <= 23 && x.description.length <= 90))
    }
  }
  assert.throws(() => campaign(0, ['scanner']), RangeError)
  assert.throws(() => campaign(1, Array(6)), RangeError)
  for (const [k, v] of Object.entries({ doctors: 0, nurses: 9, cadence: 9, gap: 4.5 })) {
    assert.throws(() => campaign(1, [], 5, { [k]: v }), RangeError)
  }
})

test('every decision preserves the past and the complete patient stream', () => {
  const plan = ['beds', 'doctor', 'nurses', 'hold', 'beds']
  for (let s = 0; s < 3; s++) {
    const full = campaign(s, plan, 51)
    const cohort = (frames) =>
      frames.at(-1).patients.map((p) => [p.id, p.arrival, p.name, p.acuity])
    assert.deepEqual(full, campaign(s, plan, 51))
    for (let i = 0; i < 5; i++) {
      const partial = campaign(s, plan.slice(0, i), 51)
      assert.deepEqual(full.slice(0, 48 * i + 1), partial.slice(0, 48 * i + 1))
      assert.deepEqual(cohort(full), cohort(partial))
    }
    assert.equal(
      full[1].patients.filter((p) => p.status === 'Admitted').length,
      Math.min(2, full[0].boarding),
    )
    assert.notEqual(full[0].capacity, full[1].capacity)
    assert.notEqual(full[0].reasons, full[1].reasons)
  }
})

test('campaign limits, reasons and counters agree through round transitions', () => {
  for (let s = 0; s < 3; s++)
    for (let seed = 0; seed < 10; seed++) {
      const plan = ['doctor', 'nurses', 'hold', 'beds', 'doctor']
      const frames = campaign(s, plan, seed)
      const stages = rounds(s, seed)
      const counts = { doctors: 0, nurses: 0, beds: 0 }
      for (const [t, f] of frames.entries()) {
        const index = Math.max(0, Math.floor((t - 1) / 48))
        const choice = t ? plan[index] : 'hold'
        const base = stages[index]
        const { doctors, nurses, cadence, busyDoctors } = f.capacity
        assert.equal(doctors, base.doctors + Number(choice === 'doctor'))
        assert.equal(nurses, base.nurses + 2 * Number(choice === 'nurses'))
        assert.equal(cadence, base.cadence / (choice === 'beds' ? 2 : 1))
        const load = f.occupied - f.boarding / 2
        if (t && f.treated > frames[t - 1].treated) {
          assert.ok(busyDoctors <= doctors && load <= 2 * nurses)
        }
        assert.equal(f.reasons.length > 0, f.waiting > 0)
        assert.equal(f.reasons.includes('doctors'), !!f.waiting && busyDoctors >= doctors)
        assert.equal(f.reasons.includes('nurses'), !!f.waiting && load + 1 > 2 * nurses)
        assert.equal(f.reasons.includes('beds'), !!f.waiting && f.occupied === 12)
        assert.deepEqual(f.blocked, counts)
        for (const reason of f.reasons) counts[reason]++
      }
    }
})

test('sandbox gap changes the arrival process and staffing alone preserves the cohort', () => {
  const arrivals = (cfg) =>
    campaign(2, [], 12, cfg)
      .at(-1)
      .patients.map((p) => p.arrival)
  assert.deepEqual(arrivals({ doctors: 1 }), arrivals({ doctors: 5, nurses: 8, cadence: 10 }))
  assert.ok(arrivals({ gap: 4 }).length > arrivals({ gap: 12 }).length)
})

test('relief ward opens four inpatient places after the first handoff', () => {
  const seed = Array.from({ length: 40 }, (_, i) => i).find((i) => rounds(1, i)[1].openings === 4)
  assert.ok(seed !== undefined)
  const frames = campaign(1, [], seed)
  const admitted = (t) => frames[t].patients.filter((p) => p.status === 'Admitted').length
  assert.equal(admitted(48), 0)
  assert.equal(admitted(49), 4)
})

test('fast outcomes equal full replays on varied openings, sandbox and legacy', () => {
  for (let index = 0; index < 3; index++) {
    for (let seed = 1; seed <= 18; seed++) {
      const plan = ['doctor', 'nurses', 'beds', 'hold', 'doctor'].slice(seed % 5)
      const cfg = [{}, { legacy: true }, { doctors: 5, nurses: 3, cadence: 10, gap: 4 }][seed % 3]
      assert.deepEqual(outcome(index, plan, seed, cfg), campaign(index, plan, seed, cfg).at(-1))
    }
  }
})

test('handoffs vary without starting new treatment at minute zero or redrawing arrivals', () => {
  for (let index = 0; index < 3; index++) {
    const counts = new Set()
    const cohort = (f) => f.patients.map((p) => [p.id, p.name, p.arrival, p.acuity])
    for (let seed = 0; seed < 24; seed++) {
      const frames = campaign(index, [], seed)
      const f = frames[0]
      assert.equal(f.treated, 0)
      assert.ok(f.waiting > 0 && f.reasons.length > 0)
      assert.ok(f.occupied === 12 || f.capacity.busyDoctors === f.capacity.doctors)
      counts.add(f.occupied)
      assert.deepEqual(
        cohort(frames.at(-1)),
        cohort(outcome(index, [], seed, { doctors: 5, nurses: 8, cadence: 10 })),
      )
    }
    assert.equal(counts.size, 5)
  }
})

test('both tutorial seeds match V2 replays in all scenarios', () => {
  for (const seed of [21, 42])
    for (let index = 0; index < 3; index++) {
      const plan = ['doctor', 'beds', 'hold', 'nurses', 'hold']
      assert.deepEqual(campaign(index, plan, seed), campaign(index, plan, seed, { legacy: true }))
    }
})

test('sandbox staffing and transfer overrides preserve every handoff history and future arrival', () => {
  const roster = (frames) => frames.at(-1).patients.map((p) => [p.id, p.name, p.acuity, p.arrival])
  for (let i = 0; i < 3; i++)
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 21, 42]) {
      const original = campaign(i, [], seed)
      for (const config of [
        { doctors: 1 },
        { doctors: 5 },
        { nurses: 3 },
        { cadence: 10 },
        { doctors: 5, nurses: 8, cadence: 75 },
      ]) {
        const frames = campaign(i, [], seed, config)
        assert.deepEqual(frames[0].patients, original[0].patients)
        assert.deepEqual(roster(frames), roster(original))
        assert.equal(frames[0].treated, 0)
        if (seed !== 21 && seed !== 42) assert.deepEqual(frames[0], original[0])
        for (const [key, value] of Object.entries(config)) {
          assert.equal(frames[1].capacity[key], value)
          assert.equal(rounds(i, seed, config)[0][key], value)
        }
      }
    }
})

test('fixed sandbox events keep staffing effects constant for every starting team and round', () => {
  for (let i = 0; i < 3; i++)
    for (let seed = 1; seed <= 48; seed++) {
      const low = rounds(i, seed, { fixed: true, doctors: 1, nurses: 3 })
      assert.equal(low.filter((x) => x.doctors === 2).length, 1)
      assert.equal(low.filter((x) => x.nurses === 2).length, 1)
      const normal = rounds(i, seed, { doctors: 1, nurses: 3 })
      for (let doctors = 1; doctors <= 5; doctors++)
        for (let nurses = 3; nurses <= 8; nurses++) {
          const stages = rounds(i, seed, { fixed: true, doctors, nurses })
          stages.forEach((x, k) => {
            assert.equal(x.title, low[k].title)
            assert.equal(x.title, normal[k].title)
            assert.equal(x.doctors, low[k].doctors + doctors - 1)
            assert.equal(x.nurses, low[k].nurses + nurses - 3)
            assert.equal(x.gap, normal[k].gap)
            assert.equal(x.cadence, normal[k].cadence)
            assert.equal(x.openings, normal[k].openings)
            assert.ok(x.doctors >= 1 && x.nurses >= 2)
          })
        }
    }
})

test('fixed staffing differences persist in active frames under identical decisions', () => {
  const plan = ['doctor', 'nurses', 'hold', 'beds', 'doctor']
  for (let i = 0; i < 3; i++) {
    const low = campaign(i, plan, 16, { fixed: true, doctors: 1, nurses: 3 })
    const cfg = { fixed: true, doctors: 2, nurses: 4 }
    const high = campaign(i, plan, 16, cfg)
    assert.deepEqual(low[0], high[0])
    for (let t = 1; t <= 240; t++) {
      assert.equal(high[t].capacity.doctors, low[t].capacity.doctors + 1)
      assert.equal(high[t].capacity.nurses, low[t].capacity.nurses + 1)
    }
    assert.deepEqual(high.at(-1), outcome(i, plan, 16, cfg))
  }
})
