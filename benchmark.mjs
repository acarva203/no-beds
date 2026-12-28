// Run with node benchmark.mjs. --check verifies the committed outputs.
import { campaign, outcome, rounds } from './src/sim.js'
import { keys, names, cost, balance, total, high } from './src/game.js'
import { writeFileSync, readFileSync } from 'node:fs'
import { deepStrictEqual, equal, ok } from 'node:assert/strict'

const seeds = 24
const heldOutSeeds = 200
const metrics = (f) => ({ score: total(f), high: high(f), left: f.left })
const mean = (xs) => +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(2)
const policies = ['baseline', 'beds', 'adaptive', 'optimal']
const list = (plan) =>
  plan.map((k) => ({ doctor: 'D', nurses: 'N', beds: 'B', hold: '–' })[k]).join('')

// No seed, forecast, future schedule, hidden patient attributes or simulator in this rule.
function decide(
  { boarding, occupied, waiting },
  { nurses, doctors, cadence, openings = 0 },
  canBuy,
) {
  if (!waiting) return 'hold'
  const remaining = Math.max(0, boarding - openings)
  const headroom = nurses * 2 - (occupied - boarding / 2 - Math.min(openings, boarding) / 2)
  const order = []
  if (remaining >= 3 && cadence >= 25 && headroom >= -1) order.push('beds')
  if (headroom < 1 && nurses < 6) order.push('nurses')
  if (doctors <= 2) order.push('doctor')
  if (remaining >= 2) order.push('beds')
  if (nurses < 6) order.push('nurses')
  if (remaining > 0) order.push('beds')
  return [...order, 'doctor', 'hold'].find(canBuy)
}
function play(shift, seed, adaptive) {
  const plan = []
  for (let i = 0; i < 5; i++) {
    const canBuy = (k) => cost(k, i, seed) <= balance(plan, seed)
    plan.push(
      adaptive
        ? decide(campaign(shift, plan, seed)[i * 48], rounds(shift, seed)[i], canBuy)
        : canBuy('beds')
          ? 'beds'
          : 'hold',
    )
  }
  return plan
}
function run(shift, seed) {
  const spend = play(shift, seed, false),
    adapt = play(shift, seed, true)
  const rows = []
  function explore(plan) {
    if (balance(plan, seed) < 0) return
    if (plan.length < 5) return keys.forEach((k) => explore([...plan, k]))
    rows.push({ plan, ...metrics(outcome(shift, plan, seed)) })
  }
  explore([])
  equal(rows.length, 752)
  const best = Math.min(...rows.map((x) => x.score))
  const winners = rows.filter((x) => x.score === best)
  const openings = new Set(winners.map((x) => x.plan[0]))
  const find = (plan) => rows.find((x) => list(x.plan) === list(plan))
  const result = {
    seed,
    rows,
    plans: rows.length,
    baseline: find(Array(5).fill('hold')),
    beds: find(spend),
    adaptive: find(adapt),
    optimal: winners[0],
    opening: openings.size === 1 ? [...openings][0] : 'tied',
    spread: Math.max(...rows.map((x) => x.score)) - best,
    bedGap: Math.min(...rows.filter((x) => x.plan[0] === 'beds').map((x) => x.score)) - best,
  }
  for (const policy of policies) {
    const row = result[policy]
    ok(row)
    deepStrictEqual(metrics(campaign(shift, row.plan, seed).at(-1)), {
      score: row.score,
      high: row.high,
      left: row.left,
    })
  }
  return result
}
const table = []
const examples = []
const shifts = names.map((name, shift) => {
  const runs = Array.from({ length: seeds }, (_, i) => run(shift, i + 1))
  const count = (fn) => runs.filter(fn).length
  const stats = { plans: runs.reduce((s, r) => s + r.plans, 0) }
  for (const k of policies) {
    stats[k] = Object.fromEntries(
      ['score', 'high', 'left'].map((m) => [m, mean(runs.map((r) => r[k][m]))]),
    )
    const { score, high, left } = stats[k]
    table.push('| ' + [name, k, score, high, left].join(' | ') + ' |')
  }
  stats.openings = Object.fromEntries(
    [...keys, 'tied'].map((k) => [k, count((r) => r.opening === k)]),
  )
  stats.spread = mean(runs.map((r) => r.spread))
  stats.wins = count((r) => r.adaptive.score < r.beds.score)
  stats.ties = count((r) => r.adaptive.score === r.beds.score)
  stats.losses = seeds - stats.wins - stats.ties
  const ex =
    runs.find(
      (r) => r.bedGap > 0 && r.adaptive.score < r.beds.score && r.adaptive.plan[0] !== 'beds',
    ) ||
    runs.find((r) => r.bedGap > 0) ||
    runs[0]
  examples.push(
    '| ' +
      [
        name,
        ex.seed,
        ...['beds', 'adaptive', 'optimal'].map((k) => list(ex[k].plan) + ' (' + ex[k].score + ')'),
        ex.bedGap,
      ].join(' | ') +
      ' |',
  )
  // Group by the only observable variation in price. Each group has eight
  // development seeds. A tied mean uses the original traversal order.
  const trained = [0, 1, 2].map((group) => {
    const training = runs.filter((r) => r.seed % 3 === group)
    equal(training.length, 8)
    const candidates = training[0].rows.map(({ plan }, i) => {
      let sum = 0
      for (const r of training) {
        deepStrictEqual(r.rows[i].plan, plan)
        sum += r.rows[i].score
      }
      return { plan, sum }
    })
    return candidates.reduce((a, b) => (a.sum <= b.sum ? a : b)).plan
  })
  const trials = []
  for (let seed = 101; seed < 101 + heldOutSeeds; seed++) {
    const evaluate = (plan) => {
      ok(balance(plan, seed) >= 0)
      return metrics(outcome(shift, plan, seed))
    }
    trials.push({
      baseline: evaluate(Array(5).fill('hold')),
      beds: evaluate(play(shift, seed, false)),
      adaptive: evaluate(play(shift, seed, true)),
      fixed: evaluate(trained[seed % 3]),
    })
  }
  function compare(k) {
    const wins = trials.filter((t) => t.adaptive.score < t[k].score).length
    const ties = trials.filter((t) => t.adaptive.score === t[k].score).length
    return { wins, ties, losses: trials.length - wins - ties }
  }
  const describe = (k) => ({
    points: mean(trials.map((t) => t.baseline.score - t[k].score)),
    high: mean(trials.map((t) => t[k].high)),
    left: mean(trials.map((t) => t[k].left)),
  })
  stats.heldOut = {
    ...compare('beds'),
    beds: describe('beds'),
    adaptive: describe('adaptive'),
    fixed: { ...compare('fixed'), ...describe('fixed'), plans: trained.map(list) },
  }
  console.log(name, stats)
  return stats
})
const plans = shifts.reduce((n, s) => n + s.plans, 0)
const json = JSON.stringify({ seeds, heldOutSeeds, plans, shifts }, null, 2) + '\n'
function emit(file, content) {
  if (process.argv.includes('--check')) equal(readFileSync(file, 'utf8'), content)
  else writeFileSync(file, content)
}
emit('src/benchmark.json', json)
const sum = (k) => shifts.reduce((s, x) => s + x[k], 0)
const summary = shifts.map(
  (s, i) =>
    '| ' +
    [
      names[i],
      s.wins,
      s.ties,
      s.losses,
      ...keys.map((k) => s.openings[k]),
      s.openings.tied,
      s.spread,
    ].join(' | ') +
    ' |',
)
const report = [
  '# No Beds strategy benchmark',
  '',
  'An adaptive rule beat repeated inpatient bed purchases in **' +
    sum('wins') +
    ' of ' +
    seeds * shifts.length +
    ' shifts**, tied ' +
    sum('ties') +
    ' times and lost ' +
    sum('losses') +
    ' times. The most frequent optimal opener on each shift was ' +
    shifts
      .map(
        (s, i) =>
          names[i] + ' (' + keys.reduce((a, b) => (s.openings[a] >= s.openings[b] ? a : b)) + ')',
      )
      .join(', ') +
    '.',
  '',
  'Check the Critical count separately. The adaptive rule left more Critical patients waiting on average than repeated bed purchases in ' +
    (shifts
      .map((s, i) => (s.adaptive.high > s.beds.high ? names[i] : null))
      .filter(Boolean)
      .join(' and ') || 'none of the scenarios') +
    '.',
  '',
  '## Reproduce',
  '',
  'Run `node benchmark.mjs --check` at the project root to recompute the tables and verify both files byte for byte. Run `node benchmark.mjs` to regenerate this report and `src/benchmark.json`. Run `node campaign-eval.mjs` for the separate roster, resource and timing audit.',
  '',
  'The exhaustive search covers seeds 1–' +
    seeds +
    ' on each of three standard shifts. For every scenario and seed, it branches over doctor, nurses, beds and hold at each of five decisions, pruning only if the balance drops below zero. The seven-credit budget admits 752 of 1,024 possible plans per shift, including all holds and unused credits. This gives **' +
    plans.toLocaleString('en-US') +
    ' plan evaluations**. Each comparison uses the same arrivals and external events. The four reported policies are also checked against full simulation replays.',
  '',
  '## Rules compared',
  '',
  '- **Baseline** holds all five rounds.',
  '- **Beds** buys inpatient transfers whenever affordable and holds otherwise.',
  '- **Adaptive** uses the displayed queue, bed use, boarders, announced openings, staffing, transfer interval and affordability at the current handoff. With nobody waiting, it holds. Otherwise it subtracts announced transfers up to the number boarding. Nursing headroom equals twice the nurse count minus active patients and half the remaining boarders.',
  '- In order, the rule considers beds if at least three boarders remain, transfers take at least 25 minutes and headroom is at least −1. It considers nurses when headroom is below one and fewer than six nurses are on duty, then a doctor when at most two are on duty. Fallbacks in order are beds for two or more boarders, nurses if fewer than six are on duty, beds for any boarder, a doctor, then hold. It takes the first affordable match.',
  '- **Optimal** minimizes the game penalty with hindsight across the full five rounds. This is an upper bound on points for that exact shift. Where several plans tie, the first in doctor, nurses, beds, hold traversal order supplies secondary metrics. A tied opening means more than one first action reaches the minimum.',
  '',
  '## Per-shift averages',
  '',
  'Lower penalty is better. The game awards points equal to the baseline penalty minus the chosen penalty. The high-priority column counts Critical patients still waiting at minute 240. Departures count patients who left unseen. Each seed has equal weight.',
  '',
  '| Shift | Policy | Penalty | High priority waiting | Departures |',
  '|---|---|---:|---:|---:|',
  ...table,
  '',
  '## How often the winner changes',
  '',
  'Wins, ties and losses compare adaptive against beds. The next five columns count optimal first decisions, grouping ties separately. Spread is the mean penalty gap between the worst and best affordable plans on each seed.',
  '',
  '| Shift | Wins | Ties | Losses | Doctor | Nurses | Beds | Hold | Tied openings | Spread |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
  ...summary,
  '',
  '## Held-out comparison',
  '',
  'The adaptive rule was frozen before testing seeds 101–300. All three playable policies face the same 600 additional shifts without a hindsight search. The **trained fixed** policy chooses one five-action sequence for each scenario and price schedule. The training search uses only seeds 1–24. For each group it picks the affordable plan with the lowest mean penalty over eight seeds, breaking ties in the same order as the hindsight search. It never responds to the current queue or event.',
  '',
  'The three price schedules depend on the remainder after dividing the seed by three. D means doctor, N nurses, B transfers and – hold.',
  '',
  '| Shift | Remainder 0 | Remainder 1 | Remainder 2 |',
  '|---|---|---|---|',
  ...shifts.map(({ heldOut: h }, i) => '| ' + [names[i], ...h.fixed.plans].join(' | ') + ' |'),
  '',
  '| Shift | Opponent | Adaptive wins | Ties | Adaptive losses |',
  '|---|---|---:|---:|---:|',
  ...shifts.flatMap(({ heldOut: h }, i) =>
    [h, h.fixed].map(
      (v, j) =>
        '| ' +
        [names[i], j ? 'Trained fixed' : 'Beds', v.wins, v.ties, v.losses].join(' | ') +
        ' |',
    ),
  ),
  '',
  'Mean points measure the improvement over holding all five rounds. Higher is better. The other two columns count people per shift.',
  '',
  '| Shift | Policy | Mean points | Critical still waiting | Left unseen |',
  '|---|---|---:|---:|---:|',
  ...shifts.flatMap(({ heldOut: h }, i) =>
    ['beds', 'fixed', 'adaptive'].map(
      (k) => '| ' + [names[i], k, h[k].points, h[k].high, h[k].left].join(' | ') + ' |',
    ),
  ),
  '',
  'The adaptive rule won ' +
    shifts.reduce((s, x) => s + x.heldOut.fixed.wins, 0) +
    ' of 600 comparisons against the trained fixed plans. A fixed sequence can exploit persistent staffing patterns and predictable discounts. Each group saw only eight training seeds. This comparison cannot isolate the value of responding to events from the particular choices in the rule.',
  '',
  '## Replay examples',
  '',
  'The examples prioritize seeds where an alternative opening strictly beats every beds-first plan. Read each sequence left to right. D buys a doctor, N hires nurses, B buys transfers and – holds. Parentheses show penalties. The last column measures how many points even the best beds-first plan gives up.',
  '',
  '| Shift | Seed | Beds | Adaptive | Optimal | Beds-first gap |',
  '|---|---:|---|---|---|---:|',
  ...examples,
  '',
  'These are deterministic comparisons in an illustrative model. The sample uses consecutive seeds and default settings, with no independent clinical data. Results depend on the game’s penalty weights, arrival model, price schedule and event rules. They cannot establish safety, clinical benefit or performance on all seeds.',
  '',
].join('\n')
emit('BENCHMARK.md', report)
