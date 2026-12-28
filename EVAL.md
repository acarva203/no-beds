# No Beds adversarial review

## Simulation gate

From the project root run `node eval.mjs`. It compares four policies on the same eight arrival streams in each of three scenarios, checking 23,136 one-minute snapshots plus exact replays on seed 42. It checks capacity, transitions, identity, first-contact timing, counts, and whether different shifts reward different interventions. A failure prints the scenario, intervention, seed and minute when available.

The runner measures sampled queue size to detect a dominant strategy. A smaller queue can mean people left unseen. Always inspect departures, boarding and waits by urgency alongside it. Passing these checks establishes internal consistency only. Real-world validity needs separate evidence.

## Manual cases

Use a clean session for each case. Record browser version, viewport, scenario, seed, action, screenshot and actual result for each failure. Block release for a broken first round, irreproducible comparisons, unusable mobile controls or misleading results.

| Reviewer | Attack | Passing evidence |
|---|---|---|
| Impatient visitor | Load at 1366×768 and 390×844. Give someone 15 seconds without coaching. | Visitor can identify the setting, goal and next action. No account or page-wide sideways scroll. |
| Visual designer | Inspect a crowded shift at full speed, then pause. Check grayscale and 200% zoom. | Patients and staff stay distinguishable. Labels survive crowding. Counts remain legible without color. Any aggregation is explicit. |
| Keyboard user | Complete one shift without a pointer. Open an overlay, press Escape and continue. | Visible focus, usable buttons, no focus trap after dismissal. |
| Touch user | At 320×680, scroll and rotate while playing. Select an edge patient and dismiss details. | Controls remain reachable, state persists and page scrolling works. |
| Speedrunner | Double-click start, change speed rapidly, pause and wait, then restart twice. | Only one simulation clock runs. Pause freezes results. Restart clears stale comparisons. |
| Clinician | Follow a boarded patient, then compare a shift with more inpatient transfers. | Occupied beds include boarders. Freed slots are consistent with the roster. No claim of clinical prediction. |
| Data skeptic | Compare a single ID across policies before arrival, during care and after departure. | Same identity and arrival. No future events exposed as present. Missing or censored waits have clear labels. |
| Engineer | Rewind if available or replay the same shift. Repeat with another choice. | Same choice reproduces outcome. Changing policy preserves arrivals. |
| Competitive player | Try every option across all shifts. Choose a result with more departures but fewer waiting. | Summary reveals the tradeoff. Clearing a line through abandonment cannot be portrayed as an unqualified success. |
| Returning visitor | If sharing is offered, open a challenge in a fresh session and deny clipboard permission. | Same challenge loads. Visible fallback lets the user recover from copy failure. |

## Evaluation author log

- Inspected the project with `ls -la`, `ls -la src` and `cat package.json` in /workspace/no-beds.
- Created `eval.mjs` and this checklist. `node --check eval.mjs` passed before the engine was available.
- Ran `node eval.mjs`, reviewed `cat src/sim.js`, added priority order and independent wait calculations and reran `node eval.mjs`. Both runs passed all 23,136 snapshots and 12 replay comparisons. Queue-size winners were doctor, inpatient beds and nurses respectively. No evaluation errors. Manual cases above are a test plan, not claims of completed user testing.

## V2 campaign evaluation

Run `node campaign-eval.mjs` from the project root. The runner checks 203,886 snapshots across 846 shifts. It reconstructs wait times, queue order, departures, patient identity, transitions, resource limits, blocking reasons and elapsed blocked minutes from public frames. All interventions must preserve the control roster. Only the specified 48 minutes can receive a round’s extra capacity. A changed decision must preserve all frames through its handoff minute. The runner checks 135 such prefixes and 27 exact replays.

The test includes all 27 combinations of active actions over rounds 1–3 followed by two holds. It also tests alternating actions and holds. These checks run on each shift using default settings, minimum staffing with high demand, and maximum staffing with low demand.

For the balance check, each policy repeats one action three times then holds twice. Count unique leaders by patients first assessed through minute 240 across seeds 1–64. Ties share a separate column. The result omits later strategies, adaptive decisions and the all-hold control.

| Shift | Doctor | Nurses | Inpatient beds | Tie |
|---|---:|---:|---:|---:|
| Friday Night | 14 | 10 | 32 | 8 |
| Boarding Crisis | 4 | 14 | 39 | 7 |
| Flu Season | 3 | 41 | 16 | 4 |

Initially beds led in all 64 Boarding Crisis runs. After adding occasional ward openings and varying baseline physician coverage, the rerun averaged 24.75 assessments with beds versus 17.81 with a doctor and 18.38 with nurses. All three scenarios changed leaders across seeds. A higher count alone cannot establish better care.

Run log for this section: `node --check campaign-eval.mjs` passed. `node campaign-eval.mjs` initially passed 145,323 snapshots. After adding capacity expiry and all 27 action triples, `node_modules/.bin/prettier --write campaign-eval.mjs` and `node campaign-eval.mjs` succeeded with the expanded counts above.

## V3 campaign evaluation

The V2 figures above document an earlier model. With varying initial occupancy and staffing, the same `node campaign-eval.mjs` audit still passes 203,886 snapshots, 135 prefix comparisons and 27 replays. It now also checks complete equality between accelerated final frames and full 241-frame replays for 243 cases, covering every first-three-action combination at default settings and two sandbox extremes across all three shifts.

Under the same 64-seed assessment-count comparison, each of the three actions led outright at least once on each shift.

| Shift | Doctor | Nurses | Inpatient beds | Tie |
|---|---:|---:|---:|---:|
| Friday Night | 31 | 14 | 6 | 13 |
| Boarding Crisis | 9 | 13 | 38 | 4 |
| Flu Season | 6 | 44 | 4 | 10 |

See [the full benchmark](BENCHMARK.md) for the separate penalty-based comparison of all affordable plans, followed by a held-out check of two playable policies. The independent snapshot audit imports no score or budget helpers.
