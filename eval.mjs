// Independent black-box checks. No shared logic with the engine.
import { simulate } from './src/sim.js'
import { deepStrictEqual } from 'node:assert/strict'

const choices = ['baseline', 'doctor', 'nurses', 'beds']
const seeds = [1, 42, 222, 2026, 8364, 88124, 99999, 2147483647]
const next = {
  Waiting: ['Waiting', 'Treatment', 'Left'],
  Treatment: ['Treatment', 'Boarding', 'Discharged', 'Admitted'],
  Boarding: ['Boarding', 'Admitted'],
  Discharged: ['Discharged'],
  Admitted: ['Admitted'],
  Left: ['Left'],
}
let context,
  checked = 0
function expect(ok, message) {
  if (!ok) throw Error(context + ' — ' + message)
}
function profile(frame) {
  return frame.patients.map((p) => [p.id, p.name, p.arrival, p.acuity]).sort((a, b) => a[0] - b[0])
}
function audit(frames, tag) {
  context = tag
  expect(frames.length === 241, 'missing snapshots')
  let previous = new Map()
  for (const [t, f] of frames.entries()) {
    context = tag + ' minute=' + t
    checked++
    const beds = new Set(),
      current = new Map()
    let waiting = 0,
      boarding = 0,
      left = 0,
      sum = 0,
      treated = 0,
      longest = 0
    const priority = (p) => ['Critical', 'Urgent', 'Stable'].indexOf(p.acuity) * 1000 + p.arrival
    let bestWaiting = Infinity,
      lastSeen = -Infinity
    for (const p of f.patients) {
      const old = previous.get(p.id)
      expect(!current.has(p.id), 'duplicate id ' + p.id)
      expect(p.status in next && p.arrival <= t, 'impossible state ' + p.id)
      expect(['Stable', 'Urgent', 'Critical'].includes(p.acuity), 'unknown acuity ' + p.id)
      if (old) {
        expect(next[old.status].includes(p.status), 'invalid transition ' + p.id)
        expect(old.arrival === p.arrival && old.name === p.name, 'identity changed ' + p.id)
        if (old.seen != null) expect(old.seen === p.seen, 'first contact changed ' + p.id)
      }
      if (p.status === 'Treatment' || p.status === 'Boarding') {
        expect(
          Number.isInteger(p.bed) && p.bed >= 0 && p.bed < 12 && !beds.has(p.bed),
          'invalid or occupied bed ' + p.bed,
        )
        beds.add(p.bed)
      } else expect(p.bed == null, 'inactive patient holding bed ' + p.id)
      if (p.status === 'Waiting' || p.status === 'Left') {
        expect(p.seen == null, 'unseen patient has contact time ' + p.id)
      } else expect(p.seen != null && p.arrival <= p.seen && p.seen <= t, 'invalid contact time ' + p.id)
      expect(Number.isFinite(p.wait) && p.wait >= 0, 'invalid wait ' + p.id)
      if (p.status === 'Waiting') {
        bestWaiting = Math.min(bestWaiting, priority(p))
        longest = Math.max(longest, p.wait)
        expect(p.wait === t - p.arrival, 'waiting time stale ' + p.id)
      }
      if (p.seen != null && p.seen >= 0) {
        treated++
        sum += p.seen - p.arrival
        expect(p.wait === p.seen - p.arrival, 'wait changed after first contact ' + p.id)
        if (p.seen === t) lastSeen = Math.max(lastSeen, priority(p))
      }
      waiting += p.status === 'Waiting'
      boarding += p.status === 'Boarding'
      left += p.status === 'Left'
      current.set(p.id, p)
    }
    expect(bestWaiting >= lastSeen, 'acuity or arrival order violated')
    expect(
      f.longest === longest &&
        f.treated === treated &&
        f.avg === (treated ? Math.round(sum / treated) : 0),
      'reported wait or contact count disagrees with roster',
    )
    for (const id of previous.keys()) expect(current.has(id), 'lost patient ' + id)
    expect(
      f.waiting === waiting && f.boarding === boarding && f.occupied === beds.size && f.left === left,
      'aggregate counts disagree with roster',
    )
    expect(
      [f.treated, f.avg, f.longest].every((x) => Number.isFinite(x) && x >= 0),
      'bad metric',
    )
    if (t) expect(f.treated >= frames[t - 1].treated, 'cumulative treatments fell')
    previous = current
  }
}

const winners = new Set()
for (let scenario = 0; scenario < 3; scenario++) {
  const burden = [0, 0, 0, 0]
  let lastProfile
  for (const seed of seeds) {
    let expected
    for (const [i, choice] of choices.entries()) {
      const frames = simulate(scenario, choice, seed)
      const tag = 'scenario=' + scenario + ' choice=' + choice + ' seed=' + seed
      audit(frames, tag)
      if (seed === 42) deepStrictEqual(frames, simulate(scenario, choice, seed), tag + ' replay changed')
      const arrivals = JSON.stringify(profile(frames.at(-1)))
      if (!i) {
        expect(arrivals !== lastProfile, 'seed had no effect')
        lastProfile = expected = arrivals
      }
      expect(arrivals === expected, 'choice changed arrivals')
      burden[i] += frames.reduce((sum, f) => sum + f.waiting, 0)
    }
  }
  const best = Math.min(...burden.slice(1))
  const winner = choices.find((c, i) => i && burden[i] === best)
  if (burden.slice(1).filter((x) => x === best).length === 1 && best < burden[0]) winners.add(winner)
  console.log(
    'Shift',
    scenario,
    'mean sampled queue size',
    Object.fromEntries(choices.map((c, i) => [c, (burden[i] / (241 * seeds.length)).toFixed(2)])),
  )
}
expect(winners.size >= 2, 'no change of winner across shifts by sampled queue burden')
console.log('PASS:', checked, 'snapshots plus deterministic replays')
