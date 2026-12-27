// Discrete-event calendar with one-minute resolution. All draws happen before
// scheduling, so different decisions never change a patient's sampled needs.
const shifts = [
  // doctors, nurses, initial boarders, minutes between transfers,
  // mean minutes between arrivals, admission multiplier, assessment minutes
  [2, 5, 4, 38, 7, 0.75, 21],
  [3, 5, 7, 65, 9, 1.55, 14],
  [3, 5, 4, 13, 6, 0.42, 12],
]
const first =
  'Alex Maya Casey Lee Jamie Sam Ari Luca Taylor Jo Avery Jordan Amara Mina Remy Blake Jay Noor Cam Robin Riley Jules Wren Leo Erin Dylan Eli Drew Devin Andy Ash'.split(
    ' ',
  )
const last =
  'Kim Reyes Park Davis Green Ali Rossi Jones Liu Wilson Khan Miller Singh Lopez Nguyen Patel Garcia Brown Martin Chen Brooks Hill Hall Evans Adams Reed Shah Moore Cole'.split(
    ' ',
  )

function randomStream(seed) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

export function resources(shift) {
  if (!Number.isInteger(shift) || !shifts[shift]) throw new RangeError('Unknown shift')
  const [doctors, nurses, , cadence] = shifts[shift]
  return { doctors, nurses, cadence }
}

// Independent weather stream: selecting a policy cannot redraw patients or events.
function conditions(index, seed, config) {
  const base = resources(index)
  const random = randomStream(seed ^ 0x14f0d8)
  // Mix neighboring seeds before the first small-range draw.
  for (let i = 0; i < 5; i++) random()
  const pick = (n) => Math.floor(random() * n)
  function setting(name, min, max, value) {
    const n = config[name] ?? value
    if (!Number.isInteger(n) || n < min || n > max) throw new RangeError('Invalid ' + name)
    return n
  }
  const doctors = setting('doctors', 1, 5, base.doctors + pick(2) - Number(index === 1))
  const nurses = setting('nurses', 3, 8, base.nurses + pick(3) - 1)
  const cadence = setting('cadence', 10, 75, Math.max(10, base.cadence + pick(17) - 8))
  const gap = setting('gap', 4, 12, shifts[index][4] + pick(3) - 1)
  const staff = { doctors, nurses, cadence, gap }
  const delay = 18 + pick(18)
  const losses = Math.min(nurses - 2, 1 + pick(2))
  const surge = 2 + pick(2)
  const events = [
    doctors > 1
      ? {
          ...staff,
          doctors: doctors - 1,
          title: 'Doctor called away',
          description: 'One fewer doctor can start assessments. Ongoing assessments continue.',
        }
      : {
          ...staff,
          doctors: 2,
          title: 'Relief doctor arrives',
          description: 'A second doctor can start assessments for this round only.',
        },
    {
      ...staff,
      nurses: nurses - losses,
      title: 'Nursing shortage',
      description: 'Nursing coverage drops by ' + losses + '. Existing patients keep their places.',
    },
    {
      ...staff,
      cadence: cadence + delay,
      title: 'Transfer slowdown',
      description:
        'Each inpatient transfer interval grows by ' + delay + ' minutes. Boarders keep ER beds.',
    },
    {
      ...staff,
      gap: gap / surge,
      title: 'Arrival surge',
      description:
        'Arrivals are ' + surge + '× as likely each minute. Staffing stays at handoff levels.',
    },
  ]
  for (let i = events.length - 1; i > 0; i--) {
    const j = pick(i + 1)
    ;[events[i], events[j]] = [events[j], events[i]]
  }
  // A newly staffed ward can take pressure off transfers for the remaining rounds.
  if (index === 1 && pick(2)) {
    const slow = events.findIndex((x) => x.title === 'Transfer slowdown')
    events[slow] = events[0]
    const interval = 4 + pick(4)
    events[0] = {
      ...staff,
      title: 'Inpatient ward opens',
      description:
        'Four openings now, then transfers every ' + interval + ' minutes through shift end.',
      openings: 4,
    }
    for (const event of events) event.cadence = interval
  }
  return [
    {
      ...staff,
      title: 'Shift handoff',
      description:
        'All 12 beds are full. New arrivals are expected every ' + gap + ' minutes on average.',
    },
    ...events,
  ]
}

export function rounds(index = 0, seed = 42, config = {}) {
  return conditions(index, seed, config)
}

export function campaign(index = 0, plan = [], seed = 42, config = {}) {
  if (
    !Array.isArray(plan) ||
    plan.length > 5 ||
    plan.some((x) => x !== undefined && !['doctor', 'nurses', 'beds', 'hold'].includes(x))
  )
    throw new RangeError('Invalid plan')
  const stages = conditions(index, seed, config)
  const minutes = [stages[0]]
  for (let i = 0; i < stages.length; i++) {
    const stage = stages[i]
    const choice = plan[i]
    const capacity = {
      doctors: stage.doctors + Number(choice === 'doctor'),
      nurses: stage.nurses + (choice === 'nurses' ? 2 : 0),
      cadence: choice === 'beds' ? stage.cadence / 2 : stage.cadence,
      gap: stage.gap,
    }
    for (let t = 0; t < 48; t++) {
      minutes.push({
        ...capacity,
        openings: t === 0 ? (stage.openings ?? 0) + (choice === 'beds' ? 2 : 0) : 0,
      })
    }
  }
  return run(index, 'baseline', seed, minutes)
}

export function simulate(scenarioIndex = 0, intervention = 'baseline', seed = 42) {
  return run(scenarioIndex, intervention, seed)
}

function run(scenarioIndex, intervention, seed, minutes) {
  if (!Number.isInteger(scenarioIndex) || !shifts[scenarioIndex])
    throw new RangeError('Unknown shift')
  if (!['baseline', 'doctor', 'nurses', 'beds'].includes(intervention))
    throw new RangeError('Unknown intervention')
  const [md, rn, initialBoarders, cadence, gap, admission, assessment] = shifts[scenarioIndex]
  let doctors = md + Number(intervention === 'doctor')
  let nurseSlots = (rn + (intervention === 'nurses' ? 2 : 0)) * 2
  const random = randomStream(seed)
  const calendar = Array.from({ length: 241 }, () => [])
  const schedule = (time, fn) => calendar[time]?.push(fn)
  const patients = []
  const frames = []
  const blocked = { doctors: 0, nurses: 0, beds: 0 }
  const queue = []
  const boarders = []
  const beds = Array(12).fill(null)
  let busyDoctors = 0,
    treating = 0,
    treated = 0,
    sumWait = 0,
    left = 0

  function create(arrival, initial = false) {
    const id = patients.length + 1
    const roll = random()
    const rank = roll < 0.08 ? 0 : roll < 0.5 ? 1 : 2
    const person = {
      id,
      name: first[(id * 7 + (seed >>> 0)) % first.length] + ' ' + last[(id * 11 + 3) % last.length],
      acuity: ['Critical', 'Urgent', 'Stable'][rank],
      status: 'Waiting',
      bed: null,
      arrival,
      seen: null,
      wait: 0,
    }
    const consult = Math.round(assessment * (1.1 - rank * 0.18 + 0.4 * random()))
    const duration = consult + Math.round(28 + 15 * (2 - rank) + random() * 26)
    const admit = random() < [0.58, 0.24, 0.05][rank] * admission
    const patience = rank === 2 ? 100 + Math.floor(random() * 180) : Infinity
    const p = { person, rank, consult, duration, admit }
    patients.push(person)
    if (!initial) {
      schedule(Math.max(0, arrival), () => queue.push(p))
      schedule(arrival + patience, () => {
        if (person.status !== 'Waiting') return
        queue.splice(queue.indexOf(p), 1)
        person.status = 'Left'
        person.wait = patience
        left++
      })
    }
    return p
  }

  function release(person, status) {
    beds[person.bed] = null
    person.bed = null
    person.status = status
  }

  function finish(p) {
    treating--
    if (p.admit) {
      p.person.status = 'Boarding'
      boarders.push(p.person)
    } else release(p.person, 'Discharged')
  }

  function transfer() {
    if (boarders.length) release(boarders.shift(), 'Admitted')
  }

  // Carry in a full ER. Existing assessments finished before this shift.
  for (let bed = 0; bed < beds.length; bed++) {
    const boarding = bed < initialBoarders
    const p = create(-110 - Math.floor(80 * random()), true)
    const age = boarding
      ? 100 + initialBoarders - bed
      : p.consult + Math.floor(random() * (p.duration - p.consult))
    const seen = -age
    Object.assign(p.person, {
      bed,
      seen,
      wait: seen - p.person.arrival,
      status: boarding ? 'Boarding' : 'Treatment',
    })
    beds[bed] = p.person
    if (boarding) boarders.push(p.person)
    else {
      treating++
      schedule(p.duration - age, () => finish(p))
    }
  }
  for (let i = 0; i < 12; i++) create(-60 + i * 5)
  for (let t = 1; t <= 240; t++) {
    const peak = t > 45 && t <= 105 ? 1.6 : 0.8
    if (random() < (minutes ? 1 / minutes[t].gap : peak / gap)) create(t)
  }

  if (minutes) {
    // Preserve fractional progress across round boundaries, even for slow wards.
    let progress = 0
    for (let t = 1; t <= 240; t++) {
      for (let k = 0; k < minutes[t].openings; k++) {
        schedule(t, transfer)
      }
      progress += 1 / minutes[t].cadence
      if (progress >= 1 - 1e-10) {
        schedule(t, transfer)
        progress -= 1
      }
    }
  } else {
    if (intervention === 'beds') {
      schedule(1, transfer)
      schedule(1, transfer)
    }
    for (let t = cadence; t <= 240 + Math.floor(cadence / 2); t += cadence) {
      schedule(t, transfer)
      if (intervention === 'beds') schedule(t - Math.floor(cadence / 2), transfer)
    }
  }

  for (let t = 0; t <= 240; t++) {
    if (minutes) {
      doctors = minutes[t].doctors
      nurseSlots = minutes[t].nurses * 2
    }
    for (const event of calendar[t]) event()
    queue.sort((a, b) => a.rank - b.rank || a.person.arrival - b.person.arrival)
    while (
      queue.length &&
      busyDoctors < doctors &&
      treating + boarders.length * 0.5 + 1 <= nurseSlots &&
      beds.includes(null)
    ) {
      const p = queue.shift()
      const bed = beds.indexOf(null)
      const wait = t - p.person.arrival
      Object.assign(p.person, { bed, status: 'Treatment', seen: t, wait })
      beds[bed] = p.person
      treating++
      treated++
      sumWait += wait
      busyDoctors++
      schedule(t + p.consult, () => busyDoctors--)
      schedule(t + p.duration, () => finish(p))
    }
    for (const { person } of queue) person.wait = t - person.arrival
    const reasons = []
    if (queue.length) {
      if (busyDoctors >= doctors) reasons.push('doctors')
      if (treating + boarders.length * 0.5 + 1 > nurseSlots) reasons.push('nurses')
      if (!beds.includes(null)) reasons.push('beds')
    }
    frames.push({
      ...(minutes && {
        capacity: { doctors, nurses: nurseSlots / 2, cadence: minutes[t].cadence, busyDoctors },
        reasons,
      }),
      blocked: { ...blocked },
      patients: patients.filter((p) => p.arrival <= t).map((p) => ({ ...p })),
      waiting: queue.length,
      occupied: treating + boarders.length,
      boarding: boarders.length,
      treated,
      avg: treated ? Math.round(sumWait / treated) : 0,
      longest: Math.max(0, ...queue.map((p) => p.person.wait)),
      left,
    })
    // Account for [t, t + 1) after snapshotting elapsed intervals.
    if (t < 240) for (const resource of reasons) blocked[resource]++
  }
  return frames
}
