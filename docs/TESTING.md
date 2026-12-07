# Testing

## How to run

```bash
npm install
```

```bash
npm run build
```

```bash
npm test
```

```bash
npm test -- --browser
```

* **`npm test`** runs sections 1–5 in Node, with no browser needed:
  * the shared model;
  * content integrity;
  * curriculum rules;
  * progress and data tools;
  * build and deliverables.
* **`npm test -- --browser`** also runs section 6, the headless-Chromium walkthrough and acceptance tests AT-01 to AT-22. It needs Playwright and a Chromium build. In a Claude Code cloud container they are pre-installed; elsewhere run `npm i -D playwright` and `npx playwright install chromium`.

Each run writes `tests/results/last-run.json`, a per-test pass/fail record with the date. The file is git-ignored.

**Regenerating the data-driven docs.** `node scripts/gen-docs.mjs` rebuilds the data-driven tables in `docs/MISCONCEPTIONS.md` and `docs/ASSESSMENT_COVERAGE.md` from the source.

## What is tested

| Section | Tests | What |
|---|---|---|
| 1. Shared model | 16 | Conservation, ADH response, filtration pressure and size, reabsorption, glucose threshold, homeostasis feedback, osmosis, dialysis |
| 2. Content integrity | 15 | Stops, checkpoints, twins, hotspots, vocabulary, syllables, question ids, MCQ feedback, mark schemes, AO/spec tags, expedition references, tracker, no leftover code |
| 3. Curriculum | 9 | Anatomy-not-required rule, HT terms, pathway counting, Biology-only flag, required-practical labelling, AO/MS/WS coverage, 6-mark questions, no keyword marking, matrix ids |
| 4. Progress and tools | 7 | 0 → 100 % progress, certificate readiness, badges, optional content, data lab, water board, treatment cards, storage namespace |
| 5. Deliverables | 2 | Built bundle and index.html (no CDN), required documents |
| 6. Browser (optional flag) | 22 | AT-01 to AT-22, see [ACCEPTANCE_TESTS.md](ACCEPTANCE_TESTS.md) |

## Results of the run for this release

The counts below are copied from the actual run output. See [QA_SUMMARY.md](QA_SUMMARY.md) for the date and environment.

* `npm test -- --browser`: **71 passed, 0 failed, 71 total**.
* Environment:
  * Node 22;
  * Chromium (Playwright) headless with SwiftShader software WebGL;
  * Linux container;
  * viewport 1280 × 800, plus 820 × 1100 for AT-21.

## Manual checks done during development

* **Screenshot review.** Every stop, every tool and the map, journal, help, settings, badges and intro screens were captured at 1280 × 800 and inspected. The review found and fixed:
  * the tracker and controls overlapping;
  * an oversized data-lab chart;
  * a misleading frame in the urea animation;
  * unreadable chart pattern ids;
  * a chart colour that failed the contrast band.
* **Chart palette.** The chart palette was checked with a palette validator for colour-vision-deficiency separation and contrast. A light-mode contrast warning on the filtrate colour is covered by patterns, labels and table views.

## Not tested (known gaps)

* **Other browsers.** Firefox, Safari and Edge were not run (Chromium only).
* **Real devices.** No iPad or phone hardware and no touch gestures; only viewport emulation.
* **Screen readers.** NVDA, JAWS and VoiceOver were not used. The ARIA roles and labels are checked automatically, but the spoken experience was not heard.
* **Speech synthesis.** Read-aloud output is not audible in the headless browser. Only the absence of errors is checked.
* **Performance.** Not measured on low-end school laptops. Frame rate under software rendering is low, but the app remains usable.
* **Pupils and teachers.** No classroom trial has taken place.
