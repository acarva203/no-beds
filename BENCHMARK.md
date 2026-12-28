# No Beds strategy benchmark

An adaptive rule beat repeated inpatient bed purchases in **64 of 72 shifts**, tied 2 times and lost 6 times. The most frequent optimal opener on each shift was Friday Night (doctor), Boarding Crisis (beds), Flu Season (nurses).

Check the Critical count separately. The adaptive rule left more Critical patients waiting on average than repeated bed purchases in Boarding Crisis and Flu Season.

## Reproduce

Run `node benchmark.mjs --check` at the project root to recompute the tables and verify both files byte for byte. Run `node benchmark.mjs` to regenerate this report and `src/benchmark.json`. Run `node campaign-eval.mjs` for the separate roster, resource and timing audit.

The exhaustive search covers seeds 1–24 on each of three standard shifts. For every scenario and seed, it branches over doctor, nurses, beds and hold at each of five decisions, pruning only if the balance drops below zero. The seven-credit budget admits 752 of 1,024 possible plans per shift, including all holds and unused credits. This gives **54,144 plan evaluations**. Each comparison uses the same arrivals and external events. The four reported policies are also checked against full simulation replays.

## Rules compared

- **Baseline** holds all five rounds.
- **Beds** buys inpatient transfers whenever affordable and holds otherwise.
- **Adaptive** uses the displayed queue, bed use, boarders, announced openings, staffing, transfer interval and affordability at the current handoff. With nobody waiting, it holds. Otherwise it subtracts announced transfers up to the number boarding. Nursing headroom equals twice the nurse count minus active patients and half the remaining boarders.
- In order, the rule considers beds if at least three boarders remain, transfers take at least 25 minutes and headroom is at least −1. It considers nurses when headroom is below one and fewer than six nurses are on duty, then a doctor when at most two are on duty. Fallbacks in order are beds for two or more boarders, nurses if fewer than six are on duty, beds for any boarder, a doctor, then hold. It takes the first affordable match.
- **Optimal** minimizes the game penalty with hindsight across the full five rounds. This is an upper bound on points for that exact shift. Where several plans tie, the first in doctor, nurses, beds, hold traversal order supplies secondary metrics. A tied opening means more than one first action reaches the minimum.

## Per-shift averages

Lower penalty is better. The game awards points equal to the baseline penalty minus the chosen penalty. The high-priority column counts Critical patients still waiting at minute 240. Departures count patients who left unseen. Each seed has equal weight.

| Shift | Policy | Penalty | High priority waiting | Departures |
|---|---|---:|---:|---:|
| Friday Night | baseline | 9945.5 | 0.17 | 9.04 |
| Friday Night | beds | 9606.33 | 0.25 | 8.96 |
| Friday Night | adaptive | 8325.04 | 0.17 | 8.46 |
| Friday Night | optimal | 7897.96 | 0.08 | 8.21 |
| Boarding Crisis | baseline | 7857.67 | 0.25 | 7.29 |
| Boarding Crisis | beds | 5932.42 | 0.08 | 6.46 |
| Boarding Crisis | adaptive | 5296.88 | 0.13 | 5.33 |
| Boarding Crisis | optimal | 4946.92 | 0.08 | 4.88 |
| Flu Season | baseline | 7625.75 | 0.04 | 7.46 |
| Flu Season | beds | 7225.96 | 0.04 | 6.83 |
| Flu Season | adaptive | 5733.54 | 0.08 | 5.08 |
| Flu Season | optimal | 5432.17 | 0.08 | 4.67 |

## How often the winner changes

Wins, ties and losses compare adaptive against beds. The next five columns count optimal first decisions, grouping ties separately. Spread is the mean penalty gap between the worst and best affordable plans on each seed.

| Shift | Wins | Ties | Losses | Doctor | Nurses | Beds | Hold | Tied openings | Spread |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Friday Night | 24 | 0 | 0 | 13 | 3 | 8 | 0 | 0 | 2051.96 |
| Boarding Crisis | 17 | 2 | 5 | 1 | 3 | 20 | 0 | 0 | 2922.92 |
| Flu Season | 23 | 0 | 1 | 4 | 13 | 7 | 0 | 0 | 2233.42 |

## Held-out comparison

The adaptive rule was frozen before testing seeds 101–300. All three playable policies face the same 600 additional shifts without a hindsight search. The **trained fixed** policy chooses one five-action sequence for each scenario and price schedule. The training search uses only seeds 1–24. For each group it picks the affordable plan with the lowest mean penalty over eight seeds, breaking ties in the same order as the hindsight search. It never responds to the current queue or event.

The three price schedules depend on the remainder after dividing the seed by three. D means doctor, N nurses, B transfers and – hold.

| Shift | Remainder 0 | Remainder 1 | Remainder 2 |
|---|---|---|---|
| Friday Night | BDDD– | BDDD– | DNDDN |
| Boarding Crisis | BBDDB | BBBD– | BNBDN |
| Flu Season | BNN–N | BNNN– | NNNN– |

| Shift | Opponent | Adaptive wins | Ties | Adaptive losses |
|---|---|---:|---:|---:|
| Friday Night | Beds | 197 | 1 | 2 |
| Friday Night | Trained fixed | 136 | 22 | 42 |
| Boarding Crisis | Beds | 154 | 11 | 35 |
| Boarding Crisis | Trained fixed | 157 | 2 | 41 |
| Flu Season | Beds | 196 | 0 | 4 |
| Flu Season | Trained fixed | 131 | 42 | 27 |

Mean points measure the improvement over holding all five rounds. Higher is better. The other two columns count people per shift.

| Shift | Policy | Mean points | Critical still waiting | Left unseen |
|---|---|---:|---:|---:|
| Friday Night | beds | 387.67 | 0.28 | 9.15 |
| Friday Night | fixed | 1358.05 | 0.28 | 8.54 |
| Friday Night | adaptive | 1775.88 | 0.28 | 8.24 |
| Boarding Crisis | beds | 1701.76 | 0.13 | 5.68 |
| Boarding Crisis | fixed | 1848 | 0.13 | 5.46 |
| Boarding Crisis | adaptive | 2330.63 | 0.14 | 4.83 |
| Flu Season | beds | 272.69 | 0.15 | 7.45 |
| Flu Season | fixed | 1647.59 | 0.15 | 5.87 |
| Flu Season | adaptive | 2015.22 | 0.14 | 5.42 |

The adaptive rule won 424 of 600 comparisons against the trained fixed plans. A fixed sequence can exploit persistent staffing patterns and predictable discounts. Each group saw only eight training seeds. This comparison cannot isolate the value of responding to events from the particular choices in the rule.

## Replay examples

The examples prioritize seeds where an alternative opening strictly beats every beds-first plan. Read each sequence left to right. D buys a doctor, N hires nurses, B buys transfers and – holds. Parentheses show penalties. The last column measures how many points even the best beds-first plan gives up.

| Shift | Seed | Beds | Adaptive | Optimal | Beds-first gap |
|---|---:|---|---|---|---:|
| Friday Night | 1 | BBBB– (7166) | NNNND (6399) | N–DNN (6096) | 354 |
| Boarding Crisis | 9 | BBBB– (7549) | NNBD– (7506) | NBBN– (6453) | 452 |
| Flu Season | 1 | BBBB– (6259) | NNNND (4580) | NNNND (4580) | 417 |

These are deterministic comparisons in an illustrative model. The sample uses consecutive seeds and default settings, with no independent clinical data. Results depend on the game’s penalty weights, arrival model, price schedule and event rules. They cannot establish safety, clinical benefit or performance on all seeds.
