import test from 'node:test'
import assert from 'node:assert/strict'
import { campaign } from './sim.js'
import { clock, eventsFor } from './timeline.js'

test('timeline at the replay cursor never reveals a later assessment', () => {
  const original = campaign(1, [], 21)
  const beds = campaign(1, ['beds'], 21)
  const patient = original[240].patients.find((p) => p.name === 'Mina Adams')
  const steps = (frames, end) => eventsFor(frames, patient.id, end).map((e) => [clock(e.minute), e.kind])
  assert.deepEqual(steps(original, 220), [
    ['22:34', 'arrival'],
    ['22:40', 'waiting'],
  ])
  assert.deepEqual(steps(original, 240), [
    ['22:34', 'arrival'],
    ['22:52', 'assessment'],
  ])
  assert.deepEqual(steps(beds, 240), [
    ['22:34', 'arrival'],
    ['23:00', 'waiting'],
  ])
})
test('every event is ordered and grounded in the patient history, including handoff', () => {
  for (let shift = 0; shift < 3; shift++) {
    const run = campaign(shift, ['beds', 'hold', 'doctor'], 21)
    for (const end of [0, 48, 240])
      for (const p of run[end].patients) {
        const events = eventsFor(run, p.id, end)
        assert.equal(events[0].minute, p.arrival)
        assert.deepEqual(
          events.filter((e) => e.kind === 'assessment').map((e) => e.minute),
          p.seen == null ? [] : [p.seen],
        )
        assert.ok(events.every((e, i) => e.minute <= end && (!i || e.minute >= events[i - 1].minute)))
      }
  }
})

test('the handoff labels existing care separately from a new event', () => {
  const frames = campaign(1, [], 21)
  const inherited = frames[0].patients.filter((p) => p.bed != null)
  for (const p of inherited) {
    const event = eventsFor(frames, p.id, 0).at(-1)
    assert.equal(event.minute, 0)
    assert.match(event.label, /at handoff/)
  }
})
