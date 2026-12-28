// Regenerate the sandbox reference with node calibration.mjs. No network required.
import { writeFileSync } from 'node:fs'
import { outcome } from './src/sim.js'

// CDC 2022 NHAMCS Table 3. Thousands of visits in seven known waiting-time bins.
const bins = [63084, 46195, 14038, 4953, 2528, 1535, 915]
const target = (100 * bins[0]) / bins.reduce((a, b) => a + b)
const round = (n) => Number(n.toFixed(3))

// Spread seeds over the numeric range. Training and holdout sequences are disjoint.
function measure(shift, config, start, count) {
  let fast = 0,
    seen = 0,
    waiting = 0,
    left = 0
  for (let i = start; i < start + count; i++) {
    const seed = Math.imul(i, 2654435761) >>> 0
    for (const p of outcome(shift, [], seed, config).patients) {
      if (p.arrival < 1 || p.arrival > 180) continue
      if (p.seen !== null) {
        seen++
        if (p.wait < 15) fast++
      } else if (p.status === 'Left') left++
      else waiting++
    }
  }
  if (!seen) throw new Error('No assessments observed')
  return { fast, seen, waiting, left, rate: (100 * fast) / seen }
}

let best
for (const shift of [0, 1, 2])
  for (const doctors of [2, 3, 4, 5])
    for (const nurses of [4, 6, 8])
      for (const cadence of [10, 20, 40, 60])
        for (const gap of [6, 8, 10, 12]) {
          const config = { doctors, nurses, cadence, gap }
          const fit = measure(shift, config, 1, 256)
          const error = Math.abs(fit.rate - target)
          if (!best || error < best.error) best = { shift, config, fit, error }
        }
const { shift, config, fit } = best
const holdout = measure(shift, config, 257, 1024)
const result = {
  shift,
  config,
  target: round(target),
  fit: round(fit.rate),
  holdout: round(holdout.rate),
  all: round((100 * holdout.fast) / (holdout.seen + holdout.waiting + holdout.left)),
  fast: holdout.fast,
  seen: holdout.seen,
  waiting: holdout.waiting,
  left: holdout.left,
}
console.log({ result, fit, holdout })
writeFileSync(new URL('./src/reference.json', import.meta.url), JSON.stringify(result, null, 2) + '\n')
