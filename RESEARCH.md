# What No Beds models

An emergency department can back up at three points. Patients arrive, clinicians assess and treat them, and patients leave the department. A patient who needs admission may stay in an ER room while waiting for an inpatient bed. This is **boarding**. Extra clinicians may help with assessments while those rooms remain occupied.

[Morley et al., PLOS ONE (2018)](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0203316) review these mechanisms in “Throughput,” “Output” and “Bed management.” Evidence about staff shortages was limited and often based on surveys. The review supports exploring different bottlenecks. It cannot tell us how many minutes an extra nurse saves at a specific hospital.

[CDC/NCHS, 2022 National Hospital Ambulatory Medical Care Survey](https://www.cdc.gov/nchs/data/nhamcs/web_tables/2022-nhamcs-ed-web-tables.pdf) distinguishes time to a clinician (Table 3) from triage status (Table 6). Its five urgency levels are simplified to three fictional priority groups in the game. [CDC FastStats](https://www.cdc.gov/nchs/fastats/emergency-department.htm) reports that 11.5% of U.S. ED visits resulted in hospital admission in 2022. This national figure is background only.

## Reading a replay

Compare the same shift and seed across choices. Check how many people are still waiting or left unseen alongside waits for those who reached care. A shorter average among people seen can conceal long waits elsewhere. A four-hour cutoff also leaves some cases unresolved.

All patients are synthetic. The starting backlog, room count, staff capacity, service times and intervention effects are design assumptions. The scenarios deliberately stress different parts of the system. They have no clinical validation and cannot predict health outcomes, recommend staffing or guide triage.

## Verification log

Ran the following checks from the workspace. All three linked sources returned HTTP 200. Inspect the PDF tables and review sections above to repeat the content check.

```sh
curl -sSL --max-time 15 -w '%{response_code} %{url_effective}\n' -o /tmp/research-emergency-department.htm https://www.cdc.gov/nchs/fastats/emergency-department.htm
curl -sSL --max-time 15 -w '%{response_code} %{url_effective}\n' -o /tmp/research-journal.pone.0203316 'https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0203316'
curl -sSL --max-time 15 -w '%{response_code} %{url_effective}\n' -o /tmp/research-nhamcs.pdf https://www.cdc.gov/nchs/data/nhamcs/web_tables/2022-nhamcs-ed-web-tables.pdf
pdftotext -layout /tmp/research-nhamcs.pdf /tmp/research-nhamcs.txt
grep -inE 'triage|acuity|wait time' /tmp/research-nhamcs.txt
grep -iE 'boarding|staffing' /tmp/research-journal.pone.0203316 | sed -E 's/<[^>]*>//g'
```

The initial CDC PDF guess ending in `-508.pdf` returned 404. Following FastStats gave the working URL. AHRQ's patient flow and ESI pages returned 405 and 403. The guessed PSNet, CMS and ENA links returned 404. ACEP redirected to sign-in. The PMC mirror returned 200. The direct journal link was used. A local glob for `article*` missed the downloaded file because the query contained a slash. Listing the files identified the correct basename. Early output truncation with `head` caused harmless broken-pipe messages. The commands above avoid those issues.

## V3 single-statistic sandbox calibration

The preset approximates one U.S. timing statistic across many simulated shifts. A single run may look very different.

**Target.** In CDC Table 3 above, 63,084 thousand visits involved a wait under 15 minutes for a physician, APRN or PA. The seven known wait categories total 133,248 thousand visits, excluding “not applicable” and blank responses. Dividing gives **47.343%**. CDC's published 40.6% uses all visits. Our conditional figure is calculated from rounded survey estimates and has sampling uncertainty.

**Search.** Run `node calibration.mjs` from the repository root to print counts and regenerate `src/reference.json`. The script tries all 576 combinations of three scenarios, 2–5 doctors, 4/6/8 nurses, transfer intervals of 10/20/40/60 minutes and mean arrival gaps of 6/8/10/12 minutes. Round events remain active. No interventions are applied. Seeds are the low 32 bits of the index multiplied by 2654435761. The first 256 indices select the smallest absolute percentage-point error, with ties resolved by grid order. The following 1,024 indices test that one setting without retuning.

We pool arrivals from minutes 1–180 to exclude the inherited queue and allow at least an hour of observation by minute 240. Only patients assessed by then enter the denominator. The winning preset uses scenario index 2, three doctors, eight nurses, transfers every ten minutes and an eight-minute mean arrival gap at handoff.

| Sample | Seen under 15 min | Seen | Under 15 among seen | Still waiting | Left unseen |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fit | 3,024 | 6,387 | 47.346% | 661 | 213 |
| Holdout | 11,884 | 25,380 | 46.824% | 3,008 | 960 |

**Limits.** Right censoring at four hours and departures preferentially exclude long waits. Including everyone in the holdout arrival cohort lowers the fast share to about 40.49%. The simulation models first assessment by a doctor, while the survey includes other clinicians. The holdout tests reproducibility on fresh simulated shifts only. Multiple staffing patterns can match one number. The fit cannot establish real-world accuracy, appropriate staffing or the effect of changing any resource.
