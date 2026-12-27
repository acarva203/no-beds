# Browser QA

From the project root, install the pinned dependencies with `npm ci`, serve via `npm run dev -- --host 127.0.0.1`, and in another terminal run `BASE_URL=http://127.0.0.1:5173/ node test-browser.mjs`. Set `CHROMIUM_PATH` if Chromium is installed elsewhere. The test writes screenshots to the ignored test-results directory.

## Preparation

- Read EVAL.md, src/art.js, src/sim.js, src/report.js and engine.md. Checked `which chromium`, ran Chromium 156.0.8078.79 using Playwright headlessly, ran `node --check test-browser.mjs` and `node --check src/art.js`. No setup failures.
- Ran a Node ES module loop over three scenarios and three interventions with seed 42. Peak queue sizes ranged from 15 to 26 patients even though the waiting area draws 12 seats. Requested explicit overflow handling and keyboard-accessible patient lookup. Also flagged that staff illustrations can outnumber simulated doctors.
- Isolated art smoke test in headless Chromium on a 1200×800 temporary page. Loaded src/art.js with module export keywords omitted in memory, drew `simulate(0)[0]` on a 600×400 canvas, and confirmed `hit(65,185)` returned waiting patient Jo Reyes and `hit(256,91)` returned boarding patient Cam Nguyen. Saved test-results/art.png for visual inspection. Reported desk/window overlap and one doctor standing on a wall.

## Browser runs

- Ran `node test-browser.mjs` against the Vite development server. Chromium passed all nine report comparisons and three complete scenarios on seed 42. First run had no console errors or unexpected horizontal overflow.
- Inspected the full-page screenshots at 320×680, 390×844 and 1366×768. On small phones, the setup action may require scrolling and the report is vertically scrollable. Touching a seated patient opened the correct details. The outcome table exposed departures and the remaining queue.
- A separate Playwright `locator('#start').dblclick()` exposed an unintended skip to the report at 1366×768 and 1440×900, and an unexpected comparison at 1024×768. The 390×844 and 320×680 cases stayed live. Added a desktop regression test, simulated an unavailable clipboard, and included a portrait-to-landscape check.
- During active UI edits, the expanded test reproduced the unwanted modal, and mobile runs hit an undefined dataset access and timed out on report/advance actions. Added stack capture and increased the test timeout to 7 seconds. The click handler was updated to ignore a repeated click on a newly rendered action.
- The rerun passed all nine report comparisons and all three integrated sessions after the fix. No console errors or page exceptions recurred. The integrated sessions cover help and Escape, audio toggling, seat hit testing, roster navigation, intervention selection, start, speed, pause stability, keyboard scrub and rewind, comparison, skip, replay via End, challenge fallback without clipboard access, next shift, reset and challenge reload. Rotation preserved the paused minute. The desktop double-click no longer skipped the game.

The checks use Chromium with touch emulation. They do not establish native iOS behavior, screen reader usability, clinical accuracy, or uncoached player comprehension.
