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
