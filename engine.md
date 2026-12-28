# No Beds simulation

This is a teaching game. All times, capacities, probabilities and names are synthetic. The parameters deliberately expose different constraints and do not describe a specific hospital. No clinical outcome, real staffing recommendation or cost equivalence can be inferred.

## Five-round campaign

`campaign(index, plan, seed, config)` runs the playable four hours in five 48-minute rounds. `rounds(index, seed, config)` returns their starting conditions without any interventions. With the same seed, scenario and configuration, changing decisions preserves the full cohort and the exact history through each decision point. Separate seeded random streams determine starting conditions and round events. The benchmark calls `outcome(index, plan, seed, config)` to run the same events and counters without allocating 240 intermediate snapshots. Its return value matches the final campaign frame.

Seeds 21 and 42 are fixed tutorial replays. They retain the V2 starting census and event generation for any plan. Passing `{legacy: true}` in the configuration restores that behavior for any seed, including sandbox replays. V2 starts with 12 occupied beds, four, seven or four boarders by scenario, 12 waiting and no active consultations.

New handoffs start with 8–12 occupied beds. Friday Night and Flu Season start with zero to four boarders and Boarding Crisis starts with two to nine. When rooms are available, boarders are capped to leave five or more treatment patients, and each doctor is already assessing a patient. Everyone in the opening queue (7–16 people, arriving 3–6 minutes apart within each game) therefore waits until at least minute one. Initial occupancy, boarders, staffing and waiting counts are observable. In new handoffs minute zero shows the outgoing team's original staffing. Sandbox overrides change the incoming team from minute one, as shown in `rounds()[0]`. Staffing and transfer changes preserve the full initial patient histories and all future arrivals. The V2 tutorial and legacy replays retain their original full-bed display with configured capacity at minute zero. The simulation selects no preferred action.

- Minute 0 shows the inherited caseload. Actions change minutes 1–48, 49–96, 97–144, 145–192 and 193–240 respectively. Each plan slot can be `hold` (the default), `doctor` (+1), `nurses` (+2), or `beds` (two immediate inpatient transfer openings and half the usual transfer interval). Budget checks are handled by the game interface.
- Handoff starts from the scenario table below with two or three doctors in Friday Night and Boarding Crisis, three or four in Flu Season (one fewer doctor in roughly a third of new handoffs), four to six nurses, transfer interval varied by up to eight minutes with a ten-minute minimum, and average arrival gap varied by up to one minute. Sandbox integer overrides are `doctors` 1–5, `nurses` 3–8, `cadence` 10–75 and `gap` 4–12. Times use minutes.
- The next four rounds shuffle one event each. One doctor leaves (or relief arrives if the shift has only one doctor), one or two nurses leave with at least two remaining, transfers slow by 18–35 minutes, or the probability of arrival doubles or triples. These events last one round, with a ward-opening exception below. The campaign uses per-minute arrival probability 1/gap outside the surge.
- With `config.fixed = true`, the sandbox always gives one extra doctor for one round and removes one nurse for another. These changes apply even at starting levels of one doctor and three nurses. Event order, surge, transfers and ward openings still follow the seed. Raising starting staff by one adds exactly one staff member of that type in every round with the same plan. This behavior concerns capacity only. Different patients can reach treatment at different times, so more staff need not improve every outcome.
- Transfers accumulate 1/cadence of a transfer each minute and consume each full opportunity even if nobody is boarding. Progress carries across rounds. Immediate openings are separate. Standard treatment and patient-priority rules are shared with the fixed simulation below.
- Round changes can leave more active cases than the incoming team can support. Current cases finish as scheduled. New assignments wait until a doctor, sufficient nurse coverage and a bed are all available. This includes initially overloaded teams. Each frame records effective staffing, transfer interval, busy doctors, current queue constraints (`reasons`) and elapsed minutes constrained (`blocked`).
- The Boarding Crisis scenario deliberately uses slow transfers and elevated admission probability. In roughly half the seeds a new inpatient ward opens in round two in place of the transfer slowdown. This grants four immediate transfer opportunities at minute 49 and a four-to-seven-minute transfer interval through minute 240. Bottlenecks can shift to nursing or assessment capacity. Round descriptors expose the effective mean arrival gap, including fractions during surges.

To inspect a campaign run this in the project root.

```sh
node --input-type=module -e "import {campaign,rounds} from './src/sim.js'; console.table(rounds(0,42)); const frames=campaign(0,['doctor','hold','nurses','beds','hold'],42); console.table(frames.filter((_,t)=>t%48===0).map(f=>({waiting:f.waiting,seen:f.treated,...f.blocked})))"
```

## Fixed-policy reference model (V1)

The following table and rules describe the preserved single-intervention `simulate` API. Campaign results will differ.

Run `npm test` for engine tests and `node eval.mjs` for the independent cross-check. The engine itself has no runtime dependencies. For one reproducible comparison run this in the project root.

```sh
node --input-type=module -e "import {simulate} from './src/sim.js'; for(let i=0;i<3;i++)for(let key of ['baseline','doctor','nurses','beds']){let sample=Array.from({length:50},(_,seed)=>simulate(i,key,seed).at(-1)); console.log(i,key,['treated','waiting','left','avg'].map(k=>(sample.reduce((a,v)=>a+v[k],0)/50).toFixed(1)),sample[42].treated)}"
```

The output gives shift index, choice, means across seeds 0–49 for first contacts, waiting at close, left unseen, and mean wait among those first seen, followed by first contacts for seed 42. Mean first contacts in the 50-seed sample were as follows.

| Shift | Baseline | Doctor | Nurses | Beds |
| --- | ---: | ---: | ---: | ---: |
| Friday Night | 19.7 | 23.8 | 19.7 | 20.8 |
| Boarding Crisis | 9.9 | 9.9 | 9.9 | 21.8 |
| Flu Season | 35.1 | 36.1 | 42.5 | 36.8 |

### Fixed-policy rules

Each call to simulate generates all arrivals, attributes and service needs first using a seeded 32-bit linear congruential generator. The same shift and seed produce the same cohort regardless of the decision. A minute-indexed event calendar advances through minute 240. Every shift starts with all 12 ER beds occupied, existing assessments complete and 12 waiting people who arrived at five-minute intervals. Each shift has five nurses.

| Shift | Doctors | Initial boarders | Transfer interval | Arrival gap parameter | Admission multiplier | Assessment parameter |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Friday Night | 2 | 4 | 38 | 7 | 0.75 | 21 |
| Boarding Crisis | 3 | 7 | 65 | 9 | 1.55 | 14 |
| Flu Season | 3 | 4 | 13 | 6 | 0.42 | 12 |

- Each minute permits one new arrival with probability 0.8 divided by the gap parameter, doubled in minutes 46–105. Acuity is sampled at 8% critical, 42% urgent and 50% stable.
- Events at the current minute run in scheduling order before assigning beds. Waiting patients receive the next available assessment by acuity, then arrival time. Stable patients still waiting at a sampled patience limit of 100–279 minutes leave before assignments that minute.
- Each new patient needs a bed, an available doctor and nursing capacity. A nurse supports two treatment patients or four boarders. A doctor is occupied for the assessment only. Doctor adds one doctor, nurses adds two nurses.
- Assessment length in minutes is the rounded assessment parameter times a sampled factor of 1.10–1.50, 0.92–1.32 or 0.74–1.14 in descending acuity order. Further treatment takes 58–84, 43–69 or 28–54 minutes respectively. Carry-in patients have already completed some treatment.
- At treatment completion the patient either leaves or boards for admission, with boarding probability 58%, 24% or 5% times the shift multiplier. A transfer opportunity releases the oldest boarder to an inpatient unit. Unused opportunities expire. The beds choice adds two opportunities in minute one and one midway through each interval.
- First contacts count only assessments begun during the shift. Their average wait includes any pre-shift wait. Zero before the first assessment is a placeholder. Longest wait concerns only people currently waiting. Wait freezes at assessment or departure. A lower mean can hide more people leaving unseen or remaining in the queue.

## Limits and development log

The queue does not model deterioration, resuscitation overrides, changing acuity, breaks, spatial travel, laboratory tests or preemption of ongoing care. A critical patient can wait in this model. Only stable patients leave unseen. No patient outcome is simulated beyond location and service status. More resources may have little effect when another resource binds.

Created src/sim.js and ran the 50-seed comparison above. The first attempt used an additional Node flag `--experimental-default-type=module`, which this Node build rejected with exit code 9. Removed that flag and used the project's module configuration. During development the initial arrival window was extended to precede every carry-in assessment, boarding nursing load was included, starting capacity and cadence were adjusted across scenarios, and the final partial transfer interval was included. Added src/sim.test.js. The eight tests and the independent 23,136-snapshot evaluation passed.

## Capacity counters

`resources(shift)` returns baseline doctor and nurse counts and minutes between inpatient transfer opportunities. At minute t, `blocked` counts completed minutes 0 through t−1 when at least one patient remained waiting after assignments and each named resource was exhausted. Doctors must all be assessing, nurses must lack capacity for one more treatment, and beds refers to all 12 ER beds being occupied. Each condition is measured independently. Counts can overlap and cannot establish how many minutes a specific intervention would save.

## Scoring and decision replay

Seven credits cover five rounds. The discounted option costs one credit and rotates by round and seed. The other two cost two each. Saving costs zero and adds no resources. Challenge links encode decisions in order, with 0 for doctor, 1 for nurses, 2 for transfers and 3 for saving. Invalid or unaffordable challenge plans are discarded.

The original ER has the same patients and events and saves all five times. Points are the original ER’s penalty minus the player’s penalty. Each patient’s wait counts from arrival or 7 PM, whichever is later, to first assessment or closing. Each minute costs four points for high priority, two for urgent and one for stable. Anyone unseen at closing adds 30 minutes at their priority weight. People leaving unseen count through closing and add 90 points so departures cannot improve the score. The timeline and average waiting statistics use actual times. These scoring weights are game choices with no clinical interpretation.

The running score treats the current minute as closing. Checkpoint feedback compares the completed round with saving instead at its start. Each decision’s final report reruns the full night replacing just that decision with saving, holding all others fixed. Effects interact and need not sum to the final score.
