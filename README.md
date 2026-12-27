# No Beds

Run an emergency department from 7 PM to 11 PM. Choose one intervention, then watch two copies of the same shift unfold. Click a patient to see how your decision changed their wait.

![Friday night in the No Beds emergency department](docs/game.png)

## Play

Choose Friday Night, Boarding Crisis or Flu Season with the arrows. Fund a doctor, two nurses or faster inpatient transfers. Press **Start shift**. At 1× a shift takes one minute. Pause or scrub the clock, open **Compare shifts** to run both rooms together, or use **Patient list** for keyboard access and overflow patients.

See how many people reach assessment, then check who waited longer, who left unseen and who still needs care. **Try again** keeps the same arrivals. **New arrivals** changes the random seed. **Challenge** shares the scenario and seed without revealing your choice.

## Run locally

Use Node.js 24 and npm. No API keys, external data or database are required.

```sh
npm ci
npm run dev
```

Run `npm run check` for the engine tests, independent evaluation and production build. With the dev server running, use `npm run browser` in a second terminal. The browser scripts use /usr/bin/chromium by default. Set CHROMIUM_PATH for another Chromium executable and BASE_URL for a different server.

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
