// Count only assessments begun on this shift, including pre-shift waits.
function meanWait(frame, acuity) {
  const cohort = frame.patients.filter(
    (p) => p.seen != null && p.seen >= 0 && (!acuity || p.acuity === acuity),
  )
  if (!cohort.length) return '—'
  return Math.round(cohort.reduce((sum, p) => sum + p.wait, 0) / cohort.length) + ' min'
}

export function report(frame, baseline) {
  const metrics = [
    ['First seen this shift', (f) => f.treated],
    ['Still waiting', (f) => f.waiting],
    ['Left unseen', (f) => f.left],
    ['Longest current wait', (f) => (f.waiting ? f.longest + ' min' : '—')],
    ['Avg. wait to first assessment', (f) => meanWait(f)],
    ...['Critical', 'Urgent', 'Stable'].map((a) => [
      (a === 'Critical' ? 'High priority' : a) + ' avg. wait',
      (f) => meanWait(f, a),
    ]),
  ]
  const rows = metrics
    .map(
      ([label, value]) =>
        `<tr><th scope="row">${label}</th><td>${value(frame)}</td><td>${value(baseline)}</td></tr>`,
    )
    .join('')
  return `<table aria-label="Shift comparison"><thead><tr><th scope="col">Metric</th><th scope="col">Your shift</th><th scope="col">Baseline</th></tr></thead><tbody>${rows}</tbody></table>`
}
