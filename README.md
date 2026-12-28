# No Beds

Run an emergency department from 7 PM to 11 PM. Make five decisions with seven credits. Compare two copies of the same night, then click a patient to see how their experience changed.

![Friday night in the No Beds emergency department](docs/game.png)

[Play the interactive tutorial](https://no-beds-acarva203.vercel.app/?tutorial=1). Tap a gold blanket, budget seven credits, and try the clock controls. Compare your first round with the original ER, check Mina’s wait and see if you can get her seen in under 18 minutes by changing when you free beds. Open **How to play** to practice again without changing your shift.

## Try a challenge

[Play Boarding Crisis](https://no-beds-acarva203.vercel.app/?shift=1&seed=21&play=n3&patient=52) with the same patients as a friend. Can you get Mina Adams assessed? A higher score can still leave her waiting. Open **Test other strategies** after the fifth round to see which affordable change helps her most. Retrying a round or using a scored suggestion starts a practice replay and keeps your personal best intact.

## Play

Choose **Friday Night**, **Boarding Crisis** or **Flu Season**. Each round lasts 48 simulated minutes. Buy extra assessment capacity, nursing coverage or inpatient transfers, or save credits. Support lasts one round. Watch for changes in demand, staffing and available inpatient beds.

Drag the **Shift timeline**, select the clock for an exact time, or step one minute with the arrow keys. Jump back to the next decision without losing your selection. **Compare shifts** replays both ERs together. Open **Patient timelines** under the map or select a patient to compare arrivals, first assessments and unresolved waits. Search by name or reopen the last patient at the top of the list. It includes people beyond the twelve visible chairs. At closing, review how many points each decision added compared with saving, then play again from any decision.

- **Daily challenge** gives everyone the same shift each UTC day. Personal bests stay in the current browser.
- **Challenge** shares the scenario, seed, settings, decisions and featured patient via a link or a PNG with a QR code. Your friend plays the five rounds before seeing your strategy and comparing both hospitals. This is honor-system play. Anyone can inspect or change the URL.
- **Sandbox** adjusts initial staffing, arrival frequency and inpatient transfer timing. Keep arrivals constant across strategies by leaving the seed and arrival rate unchanged. Select **Hold staffing events fixed** to vary the starting team without changing the size or direction of staffing disruptions.
- **Lab** compares seven-credit strategies across [54,144 plans](BENCHMARK.md) and 600 separate test shifts.
- **New arrivals** changes the seed for a new cohort and event schedule.

## Run locally

Use Node.js 24 and npm. No API keys, external data or database are required.

```sh
npm ci
npm run dev
```

Run `npm run check` for the engine tests, independent evaluation and production build. With the dev server running, use `npm run browser` in a second terminal. The browser scripts use /usr/bin/chromium by default. Set CHROMIUM_PATH for another Chromium executable and BASE_URL for a different server.

Use `npm run benchmark` to verify the strategy results. See [research notes](RESEARCH.md) for the survey comparison and calibration procedure.

For a self-contained game, run `npm run offline` and open `dist/No-Beds.html`. Verify the bundle with `node verify-offline.mjs`.

## Vercel

[Play No Beds](https://no-beds-acarva203.vercel.app/)

Vercel tracks `acarva203/no-beds` on GitHub. Each push to `main` triggers a production build. Successful builds update the live URL. The Vite project runs `npm run build` at the repository root and serves `dist`. No application environment variables are required.

## What the simulation means

This educational model uses fictional people and synthetic parameters. It illustrates how assessment, nursing and transfer capacity interact. It excludes resuscitation, deterioration and clinical outcomes. It has no clinical validation. Use the simulation to explore tradeoffs, never for staffing or care decisions.

- [Engine and limitations](engine.md)
- [Research and sources](RESEARCH.md)
- [Adversarial evaluation](EVAL.md)
- [Browser testing](TESTING.md)
- [Build log and troubleshooting](BUILDLOG.md)
