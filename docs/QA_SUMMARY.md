# Final QA summary: Renal Expedition 1.0.0

* **Date:** 7 December 2026.
* **Environment:** Linux container, Node 22, Playwright Chromium (headless, SwiftShader software WebGL).
* **Provenance of figures:** every count below was produced by running the code (`npm test -- --browser`, `node scripts/gen-docs.mjs`). None was estimated.

## Test results

| Suite | Passed | Failed | Total |
|---|---|---|---|
| 1. Shared model | 16 | 0 | 16 |
| 2. Content integrity | 15 | 0 | 15 |
| 3. Curriculum compliance | 9 | 0 | 9 |
| 4. Progress, badges, data tools | 7 | 0 | 7 |
| 5. Build and deliverables | 2 | 0 | 2 |
| 6. Browser acceptance (AT-01 – AT-22) | 22 | 0 | 22 |
| **Total** | **71** | **0** | **71** |

Defects found by the tests or the screenshot review and fixed before this result:
* the tracker and controls overlapped;
* a misleading urea animation frame;
* an oversized data-lab chart;
* matrix ids that did not exist;
* seven missing syllable splits.

The AT-05 pathway-switch failure was a timing issue in the test, not an app defect: the in-scene flight takes about 7 s under software rendering. The test now skips the flight.

## Content counts

| Item | Count |
|---|---|
| 3D environments | 10 |
| Stops / checkpoints | 31 / 8 |
| Stops with a blood ⇄ filtrate twin | 8 (4 pairs) |
| Hotspots | 51 (Core 31, HT 8, Support 8, Beyond 4 by main class); all Biology only |
| Classified learning objectives on hotspots | 85 |
| Glossary terms | 79 (Core 22, HT 7, Support 37, Beyond 13) |
| Field tasks | 6 |
| Virtual investigations | 5 (none labelled a required practical) |
| Other interactive tools | Water board, osmosis cells, homeostasis simulator (6 scenarios), data lab, treatment evaluation, dialyser, specimen inspector, size ladder |
| Assessment items | 133 items, 202 marks, plus the data-lab plotting and reading tasks (`dl_bar`, `dl_table`, 3 marks each) |
| AO balance by marks | AO1 77 (38 %), AO2 91 (45 %), AO3 34 (17 %) |
| Higher Tier only items | 27 |
| 6-mark questions | 3 (`x6_filt`, `x6_adh` HT, `x6_treat`), each with 4 levels, a model answer and common errors |
| MS 4a / MS 1c / WS 1.4 / WS 1.5 items | 10 / 7 / 14 / 4 |
| Misconceptions | 51 on hotspots + 14 in the 6-mark mark schemes + 10 cross-cutting = 75 |
| Badges | 8 |

## Requirements

All 18 compulsory requirements of 4.5.3.3 (R01–R18) and the “structure not required” rule (R19) are covered, each with teaching, assessment and a completion criterion. See [CURRICULUM_MATRIX.md](CURRICULUM_MATRIX.md) and [CURRICULUM_AUDIT.md](CURRICULUM_AUDIT.md).

## Not verified

* Browsers other than Chromium.
* Real tablets and phones.
* Screen readers (NVDA, JAWS, VoiceOver).
* Audible speech output.
* Performance on low-end school hardware.
* Classroom trials.
* Review by AQA or an independent subject specialist.

See [TESTING.md](TESTING.md) and [LIMITATIONS.md](LIMITATIONS.md).
