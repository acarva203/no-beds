# Browser QA

From the project root, install the pinned dependencies with `npm ci`, serve via `npm run dev -- --host 127.0.0.1`, and in another terminal run `BASE_URL=http://127.0.0.1:5173/ node test-browser.mjs`. Set `CHROMIUM_PATH` if Chromium is installed elsewhere. The test writes screenshots to the ignored test-results directory.

## V1 archive · Preparation

- Read EVAL.md, src/art.js, src/sim.js, src/report.js and engine.md. Checked `which chromium`, ran Chromium 156.0.8078.79 using Playwright headlessly, ran `node --check test-browser.mjs` and `node --check src/art.js`. No setup failures.
- Ran a Node ES module loop over three scenarios and three interventions with seed 42. Peak queue sizes ranged from 15 to 26 patients even though the waiting area draws 12 seats. Requested explicit overflow handling and keyboard-accessible patient lookup. Also flagged that staff illustrations can outnumber simulated doctors.
- Isolated art smoke test in headless Chromium on a 1200×800 temporary page. Loaded src/art.js with module export keywords omitted in memory, drew `simulate(0)[0]` on a 600×400 canvas, and confirmed `hit(65,185)` returned waiting patient Jo Reyes and `hit(256,91)` returned boarding patient Cam Nguyen. Saved test-results/art.png for visual inspection. Reported desk/window overlap and one doctor standing on a wall.

## V1 archive · Browser runs

- Ran `node test-browser.mjs` against the Vite development server. Chromium passed all nine report comparisons and three complete scenarios on seed 42. First run had no console errors or unexpected horizontal overflow.
- Inspected the full-page screenshots at 320×680, 390×844 and 1366×768. On small phones, the setup action may require scrolling and the report is vertically scrollable. Touching a seated patient opened the correct details. The outcome table exposed departures and the remaining queue.
- A separate Playwright `locator('#start').dblclick()` exposed an unintended skip to the report at 1366×768 and 1440×900, and an unexpected comparison at 1024×768. The 390×844 and 320×680 cases stayed live. Added a desktop regression test, simulated an unavailable clipboard, and included a portrait-to-landscape check.
- During active UI edits, the expanded test reproduced the unwanted modal, and mobile runs hit an undefined dataset access and timed out on report/advance actions. Added stack capture and increased the test timeout to 7 seconds. The click handler was updated to ignore a repeated click on a newly rendered action.
- The rerun passed all nine report comparisons and all three integrated sessions after the fix. No console errors or page exceptions recurred. The integrated sessions cover help and Escape, audio toggling, seat hit testing, roster navigation, intervention selection, start, speed, pause stability, keyboard scrub and rewind, comparison, skip, replay via End, challenge fallback without clipboard access, next shift, reset and challenge reload. Rotation preserved the paused minute. The desktop double-click no longer skipped the game.

The checks use Chromium with touch emulation. They do not establish native iOS behavior, screen reader usability, clinical accuracy, or uncoached player comprehension.

## V2 five-decision game

Run `npm run browser` with the development server on localhost:5173 or set `BASE_URL` to another served build. For the offline test, run `npm run offline` followed by `node verify-offline.mjs`. The offline test intercepts the initial navigation to serve the bundled HTML, then checks for failed network requests while Chromium is offline.

The V2 test scripts replace V1's single-choice flow. They exercise all five rounds, a fresh browser context for shared challenges, a comparison, and an all-hold strategy. Run `node --check test-browser.mjs` and `node --check verify-offline.mjs` for syntax checks.

### V2 results

- Both scripts passed syntax checks. Ran `node test-browser.mjs` twice against Vite at localhost:5173 in headless Chromium 156.0.8078.79. Desktop 1366×768 and touch-emulated 390×844 and 320×680 all passed, including the expanded second run. No page exceptions, main-session console errors or page-wide horizontal overflow were observed.
- Each of the three scenarios used a separate strategy on seed 42. One spent all seven credits before the last decision. One held every round. The test checked card availability against the remaining balance, required an explicit selection at every round, stepped through five checkpoints, and replayed decision five from minute 192.
- Fresh browser contexts opened the challenge URLs with the original browser's clipboard disabled. Identical choices produced the same results table and a tie. Switching to the friend's metrics, advancing and starting over succeeded. The desktop session also exercised leave confirmation, a five-doctor sandbox, shuffle, daily mode and malformed `?shift=999&seed=bad&vs=%%&settings=invalid` fallback.
- Other checks covered patient hit testing, roster, help, audio toggle, keyboard timeline controls, comparison playback, double-clicking Start and rotating the 390px viewport. The compact phone layout requires scrolling down for all four options and Start. The browser tests skip ahead using the checkpoint control after inspecting the first round. They do not measure real-world game balance or verify medical fidelity.
- Ran `node verify-offline.mjs` against dist/No-Beds.html with Chromium offline. Five decisions, comparison playback, next shift and shuffle passed with no failed requests or page errors.

## V3 production checks

Run `npm run check`, `npm run benchmark`, `npm run offline` and `node verify-offline.mjs`. Serve the generated build with `npx vite preview --host 127.0.0.1 --port 4173 --strictPort`. In another terminal run `BASE_URL=http://127.0.0.1:4173/ npm run browser`. The second browser script exercises these cases at 390 × 844.

- Boarding Crisis, seed 21. Save, add a doctor, then save three times. The +112 report must call out Mina Adams. Decode the exported PNG and match its URL to the invitation. Swap the first move, verify the best stays intact, undo, and check the original score.
- Play the shared link and save every round. The warning names the friend comparator. Check Jules, then open Mina from the original report. Her timeline must use the friend’s wait. Returning restores the original table. Send a comeback and check that the QR still identifies Mina. Retry the last round and check practice status.
- Flu Season, seed 11. Choose doctor, transfers, doctor, doctor, save. The warning must name Ash Moore. Visit all three Lab tabs, persist fixed staffing events and play the survey preset.
- Friday Night, seed 2. Buy one doctor then save. Legacy and current games store 16 and 320 separately.

The native share test substitutes a capture function for the operating system share sheet. The QR test decodes PNG pixels in software. Physical devices, camera scanning and recipient apps still need field testing.

## Tutorial

Run `npm run browser` against the production preview. The six-step tutorial test tries both blanket colors, all four support choices, pause and rewind, incorrect and correct comparisons, and three different timings for Mina. It checks Escape, the direct link and preservation of a selected action, storage and round progress at all three viewport sizes. The preview can reuse a running server if its index matches dist/index.html. Managed Chromium blocks direct file navigation, so `node verify-offline.mjs` serves the single HTML bundle through Playwright with the network disabled and plays through the tutorial before running the full shift.

### Follow the first decision through the report

Use Boarding Crisis, seed 21. In the tutorial, choose Save credits, Add a doctor or Add two nurses. Both columns should show four assessments. Answer **Same number** and verify that step 4 compares the alternatives inline. The four original openings were discharges. All seven starting boarders remained. The transfer boost adds three transfers, bringing the number seen to seven. Advancing should open step 5 directly.

For the final exercise try rounds 2 and 5. The result must distinguish the faster assessment from the higher overall score. Select one wrong answer and verify that the completion button stays hidden. Correct both, then change the round and check that the answers reset. On a direct tutorial link, Escape, Skip and completion should all focus the first available decision. An in-progress game should retain the original shift, clock and credits.

Run `node --test src/practice.test.js` to check that discharges, transfers and timing outcomes still support these teaching points after engine changes.

## Timeline discovery and accessibility

The [W3C seek slider example](https://www.w3.org/WAI/ARIA/apg/patterns/slider/examples/slider-seek/) informs the spoken time values. The [DWP timeline](https://design-system.dwp.gov.uk/components/timeline) informs the short, chronological history. Replay controls stay separate from the event list.

- The game and step 3 of practice each expose a native slider named **Shift timeline**. Scope the tutorial locator to the open dialog. Arrow keys seek one minute, Home seeks the start and End seeks the current decision boundary. The comparison slider is named **Comparison timeline**. Read the clock from `aria-valuetext`.
- Select **Patient timelines** under the map. The dialog lists buttons named “Open timeline for …”. In step 5 of practice, select **Open patient timeline for Mina Adams**.
- Find the named region **Patient timeline for Mina Adams** or select `[data-timeline="patient"]`. Each named ordered list contains events with `data-event`, a signed `data-minute` relative to handoff, and a local 24-hour `time[datetime]`. The replay never shows future events.
- Run `node --test src/timeline.test.js` for cursor and event ordering checks. Run `npm run browser` to check discovery by accessible role and name, including closing and reopening the tutorial history.

## Timeline discovery and replay

Run `BASE_URL=http://127.0.0.1:5173/ node test-replay.mjs` against a running build. The 320 × 640 Chromium test covers opening choices, touch targets, precise time selection, patient search and return, keyboard navigation, focus restoration, a pending choice and a bookmarked minute across rounds.

For a blind check, give a fresh reviewer only this task.

> Play until your second decision. Go back to 7:26 PM. Pick a patient and explain what happened to them in each hospital by then. Return to the second decision, continue playing, then revisit the same person at the same time.

Use a fresh browser session without help or the tutorial. Record first taps, corrections, extra scrolling, whether the reviewer distinguishes assessment time from waiting time, and the overall grade. Repeat at 390 × 844 and 320 × 640. With Friday Night and Free inpatient beds, Mina Moore arrived at 6:25 PM and was seen at 7:01 PM in bed 1 versus 7:09 PM in bed 5 in Original. Rewinding to 7:05 PM must hide the later assessment.
