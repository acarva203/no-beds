export const names = ['Friday Night', 'Boarding Crisis', 'Flu Season']
export const choices = {
  doctor: ['Add a doctor', 'Assess one more patient at a time.'],
  nurses: ['Add two nurses', 'Cover four more active patients.'],
  beds: ['Free inpatient beds', 'Move up to two now, then double transfers.'],
  hold: ['Save credits', 'Keep current staffing.'],
}
export const keys = Object.keys(choices)
export const ranges = {
  doctors: [1, 5, 'Doctors'],
  nurses: [3, 8, 'Nurses'],
  cadence: [10, 75, 'Transfer interval (min)'],
  gap: [4, 12, 'Mean minutes between arrivals'],
}
export const cost = (key, i, seed) => (key === 'hold' ? 0 : keys[(seed + 2 * i) % 3] === key ? 1 : 2)
export const balance = (plan, seed) => plan.reduce((n, k, i) => n - cost(k, i, seed), 7)
export const today = () => Number(new Date().toISOString().slice(0, 10).replaceAll('-', ''))
export function parse(search) {
  const q = new URLSearchParams(search)
  let seed = Number(q.get('seed')) >>> 0 || 42,
    shift = Number(q.get('shift'))
  if (![0, 1, 2].includes(shift)) shift = 0
  let mode = 'classic',
    config = {}
  if (q.has('daily')) {
    const date = Number(q.get('daily'))
    const day = new Date(
      Date.UTC(Math.floor(date / 10000), (Math.floor(date / 100) % 100) - 1, date % 100),
    )
    seed =
      Number.isInteger(date) &&
      date >= 20250101 &&
      date < 21000101 &&
      Number(day.toISOString().slice(0, 10).replaceAll('-', '')) === date
        ? date
        : today()
    shift = seed % 3
    mode = 'daily'
  } else if (q.has('settings')) {
    const v = q.get('settings').split(',').map(Number)
    if (
      v.length === 4 &&
      Object.values(ranges).every(([a, b], i) => Number.isInteger(v[i]) && v[i] >= a && v[i] <= b)
    ) {
      config = Object.fromEntries(Object.keys(ranges).map((k, i) => [k, v[i]]))
      mode = 'sandbox'
    }
  }
  let rival = null
  const code = q.get('vs') || ''
  if (/^[0-3]{5}$/.test(code)) {
    const plan = [...code].map((n) => keys[n])
    if (balance(plan, seed) >= 0) rival = plan
  }
  return { seed, shift, mode, config, rival }
}
export function query({ seed, shift, mode, config }, plan) {
  let result = mode === 'daily' ? '?daily=' + seed : '?shift=' + shift + '&seed=' + seed
  if (mode === 'sandbox')
    result +=
      '&settings=' +
      Object.keys(ranges)
        .map((k) => config[k])
        .join(',')
  if (plan) result += '&vs=' + plan.map((k) => keys.indexOf(k)).join('')
  return result
}
// Penalty for one patient, limited to their wait inside the four-hour window.
// Leaving cannot reduce the score cost compared with waiting until closing.
export function burden(p, t) {
  if (p.seen != null && p.seen < 0) return 0
  const end = p.seen ?? t
  const weight = { Critical: 4, Urgent: 2, Stable: 1 }[p.acuity]
  return (
    weight * (end - Math.max(0, p.arrival) + (p.seen == null ? 30 : 0)) + (p.status === 'Left' ? 90 : 0)
  )
}
export const total = (frame, t = 240) => frame.patients.reduce((sum, p) => sum + burden(p, t), 0)
export const high = (f) =>
  f.patients.filter((p) => p.acuity === 'Critical' && p.status === 'Waiting').length
export function stories(f, b) {
  const pairs = f.patients
    .map((p, i) => [p, b.patients[i]])
    .filter(
      ([p, q]) =>
        p.seen !== q.seen ||
        (p.status === 'Left' && q.status === 'Waiting') ||
        (q.status === 'Left' && p.status === 'Waiting'),
    )
  const rank = ([p, q]) =>
    (p.acuity === 'Critical' ? 10000 : p.acuity === 'Urgent' ? 1000 : 0) +
    ((p.seen == null) !== (q.seen == null) ? 500 : 0) +
    Math.abs(p.wait - q.wait)
  const sorted = pairs.sort((a, b) => rank(b) - rank(a))
  return [
    sorted.find(([p, q]) => burden(p, 240) > burden(q, 240)),
    sorted.find(([p, q]) => burden(p, 240) < burden(q, 240)),
  ].filter(Boolean)
}
export function waitText(p) {
  if (p.seen == null)
    return p.status === 'Left' ? 'Left after ' + p.wait + 'm' : 'Still waiting · ' + p.wait + 'm'
  return p.wait ? 'Seen in ' + p.wait + 'm' : 'Seen immediately'
}
