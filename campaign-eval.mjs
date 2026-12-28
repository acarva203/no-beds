// Public-API audit. No internal scheduler or score helpers are reused.
import { campaign, outcome } from "./src/sim.js";
import { deepStrictEqual } from "node:assert/strict";

const actions = ["doctor", "nurses", "beds"];
const hold = Array(5).fill("hold");
const transitions = {
  Waiting: ["Waiting", "Treatment", "Left"],
  Treatment: ["Treatment", "Boarding", "Admitted", "Discharged"],
  Boarding: ["Boarding", "Admitted"],
  Admitted: ["Admitted"],
  Discharged: ["Discharged"],
  Left: ["Left"],
};
const ranks = ["Critical", "Urgent", "Stable"];
let minute,
  tag,
  snapshots = 0;
function check(ok, message) {
  if (!ok) throw Error(tag + " minute=" + minute + " " + message);
}
function audit(frames, baseline, control, plan) {
  check(frames.length === 241, "incomplete shift");
  let previous = new Map();
  for (const [t, f] of frames.entries()) {
    minute = t;
    snapshots++;
    const current = new Map(),
      occupied = new Set();
    let queue = 0,
      longest = 0,
      boarding = 0,
      treated = 0,
      left = 0,
      sum = 0;
    let next = Infinity,
      last = -Infinity;
    for (const p of f.patients) {
      const { id, status, bed, arrival, seen, acuity, wait } = p;
      const old = previous.get(id),
        rank = ranks.indexOf(acuity);
      check(
        !current.has(id) &&
          rank >= 0 &&
          arrival <= t &&
          Object.hasOwn(transitions, status),
        "bad roster",
      );
      if (old) {
        check(
          transitions[old.status].includes(status),
          "illegal transition " + id,
        );
        check(
          old.seen == null || seen === old.seen,
          "assessment changed " + id,
        );
        if (old.status === "Left")
          check(old.wait === wait, "departed clock advanced");
      } else check(!t || arrival === t, "late appearance " + id);
      const ref = baseline.get(id);
      check(
        ref &&
          ref.name === p.name &&
          ref.acuity === acuity &&
          ref.arrival === arrival,
        "mismatched arrival " + id,
      );
      current.set(id, p);
      if (status === "Treatment" || status === "Boarding") {
        check(
          Number.isInteger(bed) && bed >= 0 && bed < 12 && !occupied.has(bed),
          "bed conflict",
        );
        occupied.add(bed);
      } else check(bed == null, "bed held outside ER");
      const priority = rank * 1000 + arrival;
      if (status === "Waiting" || status === "Left") {
        check(
          seen == null && wait >= 0 && wait <= t - arrival,
          "invalid unseen wait",
        );
        if (status === "Waiting") {
          queue++;
          check(wait === t - arrival, "stale wait");
          longest = Math.max(wait, longest);
          next = Math.min(next, priority);
        } else left++;
      } else {
        check(
          Number.isInteger(seen) &&
            seen >= arrival &&
            seen <= t &&
            wait === seen - arrival,
          "invalid treatment time",
        );
        if (seen >= 0) {
          treated++;
          sum += wait;
        }
        if (seen === t) last = Math.max(last, priority);
        if (status === "Boarding") boarding++;
      }
    }
    for (const id of previous.keys())
      check(current.has(id), "lost patient " + id);
    check(t < 240 || current.size === baseline.size, "arrival stream changed");
    check(next >= last, "jumped queue");
    check(
      f.waiting === queue &&
        f.left === left &&
        f.occupied === occupied.size &&
        f.boarding === boarding,
      "census mismatch",
    );
    check(
      f.treated === treated &&
        f.longest === longest &&
        f.avg === Math.round(sum / (treated || 1)),
      "assessment mismatch",
    );
    const { doctors, nurses, busyDoctors } = f.capacity;
    const base = control[t].capacity;
    const active = plan[Math.floor((t - 1) / 48)];
    check(
      doctors === base.doctors + Number(active === "doctor") &&
        nurses === base.nurses + 2 * Number(active === "nurses") &&
        f.capacity.cadence === base.cadence / (active === "beds" ? 2 : 1),
      "wrong capacity or expired action",
    );
    const expected = [];
    if (queue && busyDoctors >= doctors) expected.push("doctors");
    if (queue && occupied.size - boarding / 2 + 1 > nurses * 2)
      expected.push("nurses");
    if (queue && occupied.size === 12) expected.push("beds");
    check(!queue || expected.length, "idle capacity with queue");
    check(
      expected.length === f.reasons.length &&
        expected.every((k) => f.reasons.includes(k)),
      "incorrect block reason",
    );
    for (const k of ["doctors", "nurses", "beds"]) {
      const before = frames[t - 1];
      check(
        f.blocked[k] ===
          (before ? before.blocked[k] + Number(before.reasons.includes(k)) : 0),
        "incorrect blocked minutes " + k,
      );
    }
    previous = current;
  }
}

for (let shift = 0; shift < 3; shift++) {
  const wins = {},
    totals = [0, 0, 0];
  for (let seed = 1; seed <= 64; seed++) {
    const baseline = campaign(shift, hold, seed);
    const roster = new Map(baseline.at(-1).patients.map((p) => [p.id, p]));
    const counts = actions.map((choice, i) => {
      tag = JSON.stringify({ shift, seed, choice });
      const plan = [choice, choice, choice, "hold", "hold"];
      const frames = campaign(shift, plan, seed);
      audit(frames, roster, baseline, plan);
      totals[i] += frames.at(-1).treated;
      return frames.at(-1).treated;
    });
    const winner = actions
      .filter((_, i) => counts[i] === Math.max(...counts))
      .join("+");
    wins[winner] = (wins[winner] || 0) + 1;
  }
  console.log({ shift, wins, meanSeen: totals.map((x) => x / 64) });
  for (const [seed, config] of [
    [42, {}],
    [8937, { doctors: 1, nurses: 3, cadence: 75, gap: 4 }],
    [99999, { doctors: 5, nurses: 8, cadence: 10, gap: 12 }],
  ]) {
    const run = (plan) => campaign(shift, plan, seed, config);
    const baseline = run(hold);
    if (config.doctors) {
      deepStrictEqual(
        baseline[0],
        campaign(shift, hold, seed)[0],
        "incoming sandbox settings changed pre-shift handoff",
      );
      for (const k of ["doctors", "nurses", "cadence"])
        deepStrictEqual(baseline[1].capacity[k], config[k], "incoming capacity mismatch");
    }
    const roster = new Map(baseline.at(-1).patients.map((p) => [p.id, p]));
    deepStrictEqual(run([]), baseline, "empty plan should hold");
    for (const first of actions)
      for (const second of actions)
        for (const third of actions) {
          const plan = [first, second, third, "hold", "hold"];
          tag = JSON.stringify({ shift, seed, config, plan });
          const frames = run(plan);
          audit(frames, roster, baseline, plan);
          deepStrictEqual(outcome(shift,plan,seed,config),frames.at(-1),tag+" accelerated frame mismatch");
        }
    for (let i = 0; i < 3; i++) {
      const plan = [
        actions[i],
        "hold",
        actions[(i + 1) % 3],
        "hold",
        actions[(i + 2) % 3],
      ];
      tag = JSON.stringify({ shift, seed, config, plan });
      const frames = run(plan);
      audit(frames, roster, baseline, plan);
      deepStrictEqual(run(plan), frames, tag + " replay mismatch");
      for (let round = 0; round < 5; round++) {
        const prefix = plan.slice(0, round);
        const alternative = run([
          ...prefix,
          plan[round] === "hold" ? actions[i] : "hold",
        ]);
        const stop = 48 * round + 1;
        deepStrictEqual(
          alternative.slice(0, stop),
          frames.slice(0, stop),
          tag + " changed past at round " + round,
        );
      }
    }
  }
}
console.log(
  "PASS:",
  snapshots,
  "audited snapshots plus prefix and replay tests",
);
