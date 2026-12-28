import { balance, choices, keys, high, total, burden, waitText, names } from './game.js'
import { outcome } from './sim.js'
import benchmark from './benchmark.json' with { type: 'json' }
const signed = (n) => (n > 0 ? '+' + n : String(n))
export function impact(f, b) {
  const delayed = [],
    missed = [],
    helped = [],
    unseen = [],
    urgent = []
  for (const p of f.patients) {
    const q = b.patients[p.id - 1]
    if (p.seen === null && q.seen !== null) unseen.push(p)
    if (p.acuity === 'Urgent' && q.seen !== null && p.seen !== null && p.wait > q.wait) urgent.push(p)
    if (p.acuity !== 'Critical') continue
    if (p.seen == null && q.seen != null) missed.push(p)
    if (p.seen != null && q.seen != null && p.seen > q.seen) delayed.push(p)
    if (p.seen != null && (q.seen == null || p.seen < q.seen)) helped.push(p)
  }
  const byDelay = (p, q) => q.wait - b.patients[q.id - 1].wait - (p.wait - b.patients[p.id - 1].wait)
  urgent.sort(byDelay)
  delayed.sort(byDelay)
  return {
    delayed,
    missed,
    helped,
    unseen,
    urgent,
    warning: Boolean(
      delayed.length || missed.length || urgent.length || unseen.length || f.left > b.left,
    ),
  }
}
export function guard(f, b, other, warned = new Set()) {
  const { missed, delayed, unseen, urgent, warning } = impact(f, b)
  const affected = [
    ...new Set(
      [missed[0], delayed[0], unseen.find((p) => p.acuity === 'Urgent'), urgent[0], unseen[0]].filter(
        Boolean,
      ),
    ),
  ]
  const note = warning
    ? 'Patient delays'
    : 'No added delays for assessed high-priority or urgent patients'
  const summary = affected
    .map((p) => {
      warned.add(p.id)
      const q = b.patients[p.id - 1]
      const group = p.acuity === 'Critical' ? 'High priority' : p.acuity
      return `<button data-person="${p.id}"><span>Timeline</span> ${p.name} · ${group} · ${waitText(p)} vs ${waitText(q).toLowerCase()}</button>`
    })
    .join('')
  return `<div class="guard ${warning ? 'warning' : ''}"><b>${note}</b>
 <small>You / ${other} · High priority waiting ${high(f)} / ${high(b)} · Left unseen ${f.left} / ${b.left}</small>
 ${unseen.length ? `<small>${unseen.length} seen in the other ER went unseen here, including ${missed.length} high priority.</small>` : ''}
 ${summary}
 </div>`
}
export function alternatives(game, plan) {
  const rows = []
  for (let i = 0; i < 5; i++)
    for (const k of keys) {
      if (k === plan[i]) continue
      const alt = plan.slice()
      alt[i] = k
      if (balance(alt, game.seed) < 0) continue
      const frame = outcome(game.shift, alt, game.seed, game.config)
      rows.push({ i, k, frame, alt })
    }
  return rows
}
export function whatIf(game, plan, f, p) {
  const rows = alternatives(game, plan)
  const v = (row) => row.frame.patients[p.id - 1]
  const diff = (row) => burden(p, 240) - burden(v(row), 240)
  const changed = rows
    .filter((x) => diff(x) !== 0)
    .sort((a, b) => diff(b) - diff(a) || total(a.frame) - total(b.frame))
  if (!changed.length)
    return '<div class="experiment">No affordable single change altered this patient’s assessment or departure result.</div>'
  const best = changed[0]
  const label = diff(best) > 0 ? 'Shorter wait' : 'Which choice helped?'
  return `<section class="experiment"><b>${label}</b><p>In round ${best.i + 1}, choose “${choices[best.k][0]}” instead of “${choices[plan[best.i]][0]}”. Keep the other decisions the same.</p>
 <strong>${waitText(p)} → ${waitText(v(best))}</strong>
 <small>${signed(total(f) - total(best.frame))} points · ${signed(high(best.frame) - high(f))} high priority waiting · ${signed(best.frame.left - f.left)} left unseen</small>
 <button class="outline" data-swap="${best.i}-${best.k}">Try this change</button></section>`
}
export function lab(shift) {
  const a = benchmark.shifts[shift],
    h = a.heldOut || a
  const strategies = [
    ['beds', 'Buy beds first'],
    ['adaptive', 'Adapt to pressure'],
    ['optimal', 'Best in hindsight'],
  ]
  return `<div class="lab"><div class="labtabs">${names.map((n, i) => `<button data-lab="${i}" aria-pressed="${i === shift}">${n}</button>`).join('')}</div>
 <div class="finding"><strong>${h.wins} / ${h.wins + h.ties + h.losses}</strong>shifts where adapting beat buying beds<br><small>${h.losses} losses · ${h.ties} ties${a.heldOut ? ' · separate test shifts' : ''}</small></div>
 ${
   h.fixed
     ? `<h3>Can you memorize a better plan?</h3>
 <p>Against a fixed plan trained for this scenario and price schedule, adapting won ${h.fixed.wins} of 200, tied ${h.fixed.ties} and lost ${h.fixed.losses}. We tested both on the same 200 fresh shifts.</p>
 <table><thead><tr><th>Strategy</th><th>Points</th><th>High priority<br>waiting</th><th>Left<br>unseen</th></tr></thead><tbody>${[
   ['Adaptive', h.adaptive],
   ['Trained fixed', h.fixed],
 ]
   .map(
     ([k, v]) =>
       `<tr><td>${k}</td><td>${signed(Math.round(v.points))}</td><td>${v.high.toFixed(2)}</td><td>${v.left.toFixed(2)}</td></tr>`,
   )
   .join('')}</tbody></table>`
     : ''
 }
 <h3>What won the first move?</h3>
 <p>Across ${benchmark.seeds} shifts, we tried every affordable plan. Each bar counts shifts where the highest score required that opening move.</p>
 ${Object.entries(a.openings)
   .map(
     ([k, n]) =>
       `<div class="bar"><span>${{ doctor: 'Doctor', nurses: 'Nurses', beds: 'Beds', hold: 'Save', tied: 'Tied' }[k]}</span><div><i style="width:${(n * 100) / benchmark.seeds}%"></i></div><b>${n}</b></div>`,
   )
   .join('')}
 <h3>Mean results across those ${benchmark.seeds} shifts</h3>
 <table><thead><tr><th>Strategy</th><th>Points</th><th>High priority<br>waiting</th><th>Left<br>unseen</th></tr></thead><tbody>${strategies.map(([k, n]) => `<tr><td>${n}</td><td>${signed(Math.round(a.baseline.score - a[k].score))}</td><td>${a[k].high.toFixed(2)}</td><td>${a[k].left.toFixed(2)}</td></tr>`).join('')}</tbody></table>
 <p>Both strategies get seven credits. One buys transfers whenever affordable. The other uses visible constraints like occupied beds and staff workload. Only hindsight sees all five events.</p>
 <a href="https://github.com/acarva203/no-beds/blob/main/BENCHMARK.md" target="_blank" rel="noopener">Inspect all ${benchmark.plans.toLocaleString('en-US')} plan tests ↗</a></div>`
}
