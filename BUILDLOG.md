# No Beds build and reproduction log

## Reproduce a checkout

The original machine ran Debian 13 on x86-64 Linux with Node 24.22.3, npm 11.19.1 and Chromium 156.0.8078.79 at `/usr/bin/chromium`. Use the version of the source and lockfile from the same commit.

```sh
git clone https://github.com/acarva203/no-beds.git
cd no-beds
git rev-parse HEAD
export npm_config_cache="$(mktemp -d)"
npm ci
npm test
node eval.mjs
npm run build
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open http://127.0.0.1:5173/ and stop the server with Ctrl+C. The fresh cache avoids a permissions problem encountered in the build environment. The simulation needs no patient files, database or API keys.

## Original setup

1. Inspected `/workspace` with `pwd`, `ls -la`, `git status -sb` and `git remote -v`. Both Git commands returned “not a git repository.” Created an isolated project under the workspace.
2. Ran the commands below. The first attempt to install packages, before setting `npm_config_cache`, failed twice with `ENOENT` creating `/home/agent/.npm/_cacache`. npm also could not write its logs there. Repeated the install with a writable cache and the module setting required for ES imports.

```sh
mkdir -p no-beds/src
cd no-beds
git init -b main
npm init -y
export npm_config_cache=/tmp/npm-cache
npm pkg set type=module scripts.dev=vite scripts.build="vite build" scripts.test="node --test src/sim.test.js"
npm install vite lucide @fontsource-variable/dm-sans @fontsource-variable/manrope @fontsource/ibm-plex-mono playwright
```

3. Added the HTML entry point, SVG icon and ignore rules for dependencies, build outputs, browser artifacts and logs. Recorded the scaffold in commit `9b616c7`. The initial `npm list --depth=0` showed Vite 8.4.6, Lucide 1.96.0, DM Sans and Manrope 6.0.0, IBM Plex Mono 6.0.1 and Playwright 1.66.1.
4. Verified the GitHub login with `gh auth status` and `gh api user --jq .login`. The connected repository list had no match. `gh repo view acarva203/no-beds --json url` could not resolve the repository. The user specified that path and requested creation. The project remote is `https://github.com/acarva203/no-beds.git`.

## Research and simulation

- Checked the clinical basis of boarding, triage priorities and time to first assessment. [Research notes](RESEARCH.md) record the source URLs, failed web requests, extraction errors and exact recovery commands.
- Implemented a seeded one-minute event calendar in `src/sim.js`. Precompute the same fictional patient needs for each policy. Allocate a bed, nursing capacity and assessment time in urgency order. Capture minutes 0 through 240. Report unresolved waits and departures alongside first assessments.
- Ran `npm test`. All eight original tests passed, including staff capacity, inpatient transfers, state isolation and comparisons over twelve seeds.
- Independently checked `node --check eval.mjs` and `node eval.mjs`. All 23,136 snapshots and twelve replay comparisons passed. [Evaluation notes](EVAL.md) describe assertions and manual test cases. On the initial eight-seed sample, mean queue size fell from 17.57 to 15.45 with a doctor on shift 0, 16.10 to 11.14 with inpatient beds on shift 1 and 14.84 to 12.31 with nurses on shift 2. These are model checks, independent of clinical validation.
- To isolate dependency setup, copied `package*.json`, `eval.mjs` and `src/` into a fresh directory created with `mktemp -d`. With `npm_config_cache=/tmp/npm-cache`, `npm ci` installed 21 packages and `node eval.mjs` reproduced the original results.
- The first model comparison exited with code 9 because Node rejected `--experimental-default-type=module`. Removed that flag and used the package's ES module setting. See the [engine log](engine.md) for the corrected command, 50-seed results and changes to initial arrival times, boarding workload and transfer timing.

## GitHub history

Repository creation requests returned HTTP 403. The user created the public repository with a README. The first push was rejected as a non-fast-forward because the two histories started independently. Fetched the remote history, merged its initial README commit `8b3590f` into the local scaffold and pushed merge commit `f99847d` to `origin/main`. No force push was required. A fresh clone already includes that history.

## Interface and integration

1. Drew the hospital and patient hit targets in `src/art.js`. Connected the simulation, roster, playback, audio, comparisons and challenge links in `src/main.js`. Added responsive styling in `src/style.css`, matched the statistics palette to the blankets and moved the icon to `public/cross.svg`.
2. Added baseline resource details and elapsed minutes blocked by doctors, nursing capacity and occupied beds to the simulation. Counters advance only when a queue remains after assignments. Simultaneous constraints can overlap. Added two tests for these behaviors. In `src/report.js` compared the player's decisions with the same shift and seed at baseline, including departures, unresolved waits and average first-assessment waits by urgency. Empty groups display a dash.
3. A shell edit interpreted `$('#pause')` as command substitution and produced a command-not-found error. Replaced the selector using `document.getElementById`. A Python patch emitted an invalid escape warning. Verified the generated JavaScript with `node --check src/main.js`.
4. The mobile view retained a 204-pixel scroll offset after Start. Reset the scroll position on entry. A rapid double-click could activate the newly rendered comparison or skip control. Guarded against repeated clicks and added a regression case.
5. Ran `npm test` again. All ten tests passed. `node eval.mjs` still passed all 23,136 snapshots and deterministic replay checks. `npm run build` produced the Vite bundle in `dist/`.
6. With the development server running as above, used a second terminal in the project directory to run the following check.

```sh
BASE_URL=http://127.0.0.1:5173/ CHROMIUM_PATH=/usr/bin/chromium node test-browser.mjs
```

All nine report comparisons and three integrated sessions passed in Chromium. See [browser QA](TESTING.md) for the failed intermediate runs, timeout adjustments, viewport sizes, touch emulation and remaining coverage limits. Screenshots go to the ignored `test-results/` directory.

## Hosting preparation

Added `vercel.json` for Vite, `npm run build` and the `dist` output directory, plus `.vercelignore`. The machine lacked a Vercel executable. Installed the CLI separately with `npm install --prefix /tmp/vcli vercel@latest` and started login. Authentication was pending at this checkpoint. A local production build alone does not establish deployment.

## Final package

- Added Vite production settings in vercel.json, excluded generated files, and moved the SVG to public so the browser can resolve the same icon after bundling. Moving Vite and Playwright to development dependencies produced npm's expected idealTree notices. Added Prettier for formatting.
- Implemented synchronized comparison playback, a patient-specific report link and randomized arrival seeds. Limited extra animation for reduced motion preferences. The first attempt at Latin-only variable font imports failed because the packages do not export latin.css. Restored the default font imports.
- Ran npm run offline. The packaging script embeds the built JS, CSS, fonts and logo in dist/No-Beds.html. The cloud Chromium policy blocked file URL navigation with ERR_BLOCKED_BY_ADMINISTRATOR. The test now serves the single HTML through Playwright request interception with browser networking offline. node verify-offline.mjs passed playback, comparison controls, case inspection, switching shifts and changing the seed.
- Tested the production bundle with npm run check and the browser runner. See TESTING.md for the coverage of the integrated checks.

## Production verification and temporary deployment

- Served the production bundle on local port 4173. Ran `node test-browser.mjs` with `BASE_URL` pointing to that local preview. The browser suite passed.
- Vercel CLI 69.10.0 initially failed on `deploy --temporary --yes --json` with `ENOENT` under `/home/agent/.cache/com.vercel.cli`. Retried with writable cache, configuration and data directories.

```sh
export XDG_CACHE_HOME=/tmp/vcache
export XDG_CONFIG_HOME=/tmp/vdata XDG_DATA_HOME=/tmp/vdata
export npm_config_cache=/tmp/npm-cache
/tmp/vcli/node_modules/.bin/vercel deploy --temporary --yes --json
```

- Temporary deployment succeeded. It requires a claim within 60 minutes to retain it. Removed the CLI's duplicate `.vercel` ignore rule.
- Remote navigation in this environment's Chromium failed with `ERR_CERT_AUTHORITY_INVALID`. Downloaded all 20 deployed files with `curl -fsSL` and verified each matched the local production build byte for byte. For a second integration run, Playwright intercepted requests to the deployed origin and fetched each live response with curl -fsSL using the system trust store. The same three viewport sessions and all nine report comparisons passed with those responses. Direct remote Chromium navigation remains unverified.

## V2

Built five 48-minute rounds, a seven-credit budget, deterministic daily and configurable sandbox scenarios, patient timelines, round retries and friend comparisons. Added dusk lighting, high-priority markers and a compact mobile decision panel. Revisited the three persona critiques. The first Boarding Crisis balance check favored transfers on every seed. Adding occasional ward openings changed that result. See EVAL.md for counts and engine.md for assumptions.

Run npm ci, npm run check, npm run offline and node verify-offline.mjs. For production browser checks serve dist on port 4173 with npx vite preview and use BASE_URL=http://127.0.0.1:4173/ node test-browser.mjs in another terminal. The production browser run passed desktop and both touch-emulated sizes. The local offline copy uses the production URL for online challenges.

## V3

Started from V2 commit `ec7349d`. Varied the opening handoff and kept patient histories and arrivals fixed across staffing comparisons. Added accelerated outcomes for strategy search, a reference preset, patient trade-offs, practice with undo, and compact challenges with QR sharing. Preserved the original tutorial replays. Added safeguards for unresolved priority cases and kept assisted practice separate from personal bests.

### Review history

Three simulated reviewers scored four successive iterations out of ten. The scores capture their judgments only. The first isolated student retest timed out. Its rerun passed.

| Round | Hiring manager | Clinician | Student |
| --- | ---: | ---: | ---: |
| 1 | 8.5 | 8.5 | 8 |
| 2 | 9 | 9 | 9 |
| 3 | 9.3 | 9.2 | 9.3 |
| 4, after fixes | 9.5 | 9.5 | 9.5 |

### Reproduce V3

Use the V3 lockfile. The calibration command regenerates `src/reference.json`. The benchmark command checks the committed report and JSON against a fresh computation.

```sh
export npm_config_cache=/tmp/npm-cache
npm ci
npm run calibrate
npm run benchmark
npm run check
npm run offline
node verify-offline.mjs
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

In another terminal, run `BASE_URL=http://127.0.0.1:4173/ npm run browser`. The two Playwright scripts use Chromium, with an optional `CHROMIUM_PATH` override.

The final local check passed 27 unit tests, 23,136 original simulation snapshots, 203,886 campaign snapshots, prefix and replay tests, and the production build. Offline verification passed five decisions, comparison, next shift and shuffle. The production preview passed at 320×680, 390×844 and 1366×768. See [EVAL.md](EVAL.md) for the independent campaign audit, [BENCHMARK.md](BENCHMARK.md) for 54,144 plan evaluations, and [RESEARCH.md](RESEARCH.md) for calibration and censoring limits.

The V3 browser checks also passed priority and urgent alerts, a simulated native share, QR decoding, practice mode, undo, the strategy lab and the reference preset.

## Tutorial review

Three simulated reviewers played the six-step lesson against a local production build. The student found that answering the comparison correctly could send the player from step 4 back to step 2. The physician traced all four bed openings in the original ER to discharges. The engineering reviewer found that direct links returned keyboard focus to the page body.

Kept the transfer comparison on step 4, counted transfers and discharges from the patient records, and added separate questions for assessment time and total score. The completion button names the destination and scrolls into view on short screens. The direct link returns focus to the first decision. Two new unit tests check the assumptions behind the example. Reproduce with the tutorial checks in TESTING.md. The reviews used Chromium viewport emulation. Real student comprehension and retention still need a user study.

## Adversarial timeline review

Used a production build served on loopback. Student simulations used screenshots and coordinate taps without the tutorial, source, selectors or accessibility tree. The prompt in TESTING.md names the task without naming the controls. Separate reviewers checked clinical interpretation and keyboard behavior. These grades describe simulated reviewers using Chromium, not real participants.

- Initial students found both timelines but missed the requested minute or misread the small clock. The first rated ease 7/10. Added timestamps, one-minute adjustments, a return to the decision and a shortcut to the last replay. Restored pending choices after rewinding.
- At 320 × 640 the first reviewer scored 8/10. Scrolling hid patient access, search and close controls. Added an opening shortcut, persistent patient headers, larger labels and separate playback controls. Rewinding brings the map back into view. Automatic page movement at a new decision was replaced on phones by a button.
- An emulated touch user twice failed to set the native time dropdown despite a passing programmatic selection test. Replaced it with a five-column time picker and changed the test to use touch and keyboard input. Added a last-viewed patient marker. The 390-pixel retests scored 9.6 and 9.5.
- The physician identified ambiguous handoff timestamps. The engineering reviewer found no keyboard path from comparison to the roster and lost focus when the opener disappeared. Rechecks scored 9.8 and 9.6 after the fixes.
- Concurrent browser runs and rebuilding the served directory during tests produced a navigation timeout and a missing tutorial dialog. Finish building first, then run the browser scripts against the same static build. Close test browsers between runs.
- Two 320 × 640 reviewers independently reached 7:26 PM on their first attempts without guidance. One initially scored 8.0 and the other 8.6. On the final retest both scored 9.5. All four opening choices fit. Ash Ali had waited 71 minutes in both ERs, and both reviewers returned to the 7:48 decision and continued. The final sentence explaining ongoing waits still required a small swipe on that screen. Retests measure previously exposed reviewers. They cannot establish a first-time success rate for real students.
