// Minutes are relative to the 7 PM handoff. A negative arrival predates it.
export function clock(minute) {
  const t = 19 * 60 + minute
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0')
}
export function time(minute) {
  const [hour, minutes] = clock(minute).split(':')
  return (+hour % 12 || 12) + ':' + minutes + (+hour >= 12 ? ' PM' : ' AM')
}
export function eventsFor(frames, id, end) {
  const events = []
  const patient = frames[end].patients[id - 1]
  const add = (minute, kind, label) => events.push({ minute, kind, label })
  add(patient.arrival, 'arrival', 'Arrived')
  if (patient.seen != null && patient.seen < 0) add(patient.seen, 'assessment', 'First seen')
  let previous = null
  for (let m = Math.max(0, patient.arrival); m <= end; m++) {
    const p = frames[m].patients[id - 1]
    if (!p || p.status === previous) continue
    previous = p.status
    if (p.status === 'Waiting') continue
    const desc = {
      Treatment: p.seen === m ? 'First seen' : 'In treatment at handoff',
      Boarding: m === 0 ? 'Already awaiting transfer at handoff' : 'Awaiting transfer',
      Admitted: 'Moved upstairs',
      Discharged: 'Discharged',
      Left: 'Left unseen',
    }
    add(
      m,
      p.status === 'Treatment' && p.seen === m ? 'assessment' : p.status.toLowerCase(),
      desc[p.status] + (p.bed == null ? '' : ' · Bed ' + (p.bed + 1)),
    )
  }
  if (patient.status === 'Waiting') add(end, 'waiting', 'Still waiting')
  return events
}
export function patientTimeline(a, b, p, end, other, own = 'Your ER') {
  const lane = (frames, label) =>
    `<section><h4>${label}</h4><ol aria-label="${label} events">${eventsFor(frames, p.id, end)
      .map(
        (e) =>
          `<li data-event="${e.kind}" data-minute="${e.minute}"><time datetime="${clock(e.minute)}">${time(e.minute)}</time>${e.label}</li>`,
      )
      .join('')}</ol></section>`
  return `<section class="history" data-timeline="patient" data-patient-id="${p.id}" aria-label="Patient timeline for ${p.name}"><h3>Patient timeline</h3><div class="paths">${lane(a, own)}${lane(b, other)}</div></section>`
}
