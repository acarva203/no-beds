import { campaign, outcome } from './sim.js'
import { total } from './game.js'

// Hold arrivals and later purchases constant while testing the first move.
export function practice() {
  const original = campaign(1, [], 21)
  const runs = new Map([['hold', original]])
  function first(k) {
    if (!runs.has(k)) runs.set(k, campaign(1, [k], 21))
    return runs.get(k)
  }
  const base = original[240]
  const mina = base.patients.find(
    (p) =>
      p.acuity === 'Critical' && p.seen != null && first('beds')[240].patients[p.id - 1].seen === null,
  )
  const alternatives = new Map()
  function timing(round) {
    if (!alternatives.has(round)) {
      const plan = Array(5).fill('hold')
      plan[round - 1] = 'beds'
      const f = round === 1 ? first('beds')[240] : outcome(1, plan, 21)
      const patient = f.patients[mina.id - 1]
      alternatives.set(round, {
        round,
        patient,
        score: total(base) - total(f),
        seen: f.treated,
        success: patient.seen !== null && patient.wait < mina.wait,
      })
    }
    return alternatives.get(round)
  }
  function flow(k) {
    const f = first(k)[48]
    const started = original[0].patients.filter((p) => p.bed != null)
    const count = (status) => started.filter((p) => f.patients[p.id - 1].status === status).length
    return {
      discharged: count('Discharged'),
      transferred: count('Admitted'),
      boarding: count('Boarding'),
    }
  }
  return { original, first, mina, timing, flow }
}
