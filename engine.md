# No Beds simulation

This is a teaching game. All times, capacities, probabilities and names are synthetic. The parameters deliberately expose different constraints and do not describe a specific hospital. No clinical outcome, real staffing recommendation or cost equivalence can be inferred.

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

## Rules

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
