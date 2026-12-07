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
* **`npm test -- --browser`** also runs section 6, the headless-Chromium walkthrough and acceptance tests AT-01 to AT-27. It needs Playwright and a Chromium build. In a Claude Code cloud container they are pre-installed; elsewhere run `npm i -D playwright` and `npx playwright install chromium`.

Each run writes `tests/results/last-run.json`, a per-test pass/fail record with the date. The file is git-ignored.

**Regenerating the data-driven docs.** `node scripts/gen-docs.mjs` rebuilds the data-driven tables in `docs/MISCONCEPTIONS.md` and `docs/ASSESSMENT_COVERAGE.md` from the source.

## What is tested

| Section | Tests | What |
|---|---|---|
| 1. Shared model | 16 | Conservation, ADH response, filtration pressure and size, reabsorption, glucose threshold, homeostasis feedback, osmosis, dialysis |
| 2. Content integrity | 15 | Stops, checkpoints, twins, hotspots, vocabulary, syllables, question ids, MCQ feedback, mark schemes, AO/spec tags, expedition references, tracker, no leftover code |
| 3. Curriculum | 9 | Anatomy-not-required rule, HT terms, pathway counting, Biology-only flag, required-practical labelling, AO/MS/WS coverage, 6-mark questions, no keyword marking, matrix ids |
| 4. Progress and tools | 7 | 0 → 100 % progress, certificate readiness, badges, optional content, data lab, water board, treatment cards, storage namespace |
| 4b. V1.1 interface | 2 | Compact tracker bars equal the shared model's “% of filtered amount still in the filtrate” at every stage; the stylesheet audit finds no unused rules |
| 5. Deliverables | 2 | Built bundle and index.html (no CDN), required documents (now including the visual refinement report) |
| 6. Browser (optional flag) | 27 | AT-01 to AT-27, see [ACCEPTANCE_TESTS.md](ACCEPTANCE_TESTS.md) |

## Results of the run for this release

The counts below are copied from the actual run output. See [QA_SUMMARY.md](QA_SUMMARY.md) for the date and environment.

* `npm test -- --browser`: **78 passed, 0 failed, 78 total** (release 1.1.0; 1.0.0 had 71).
* Environment:
  * Node 22;
  * Chromium (Playwright) headless with SwiftShader software WebGL;
  * Linux container;
  * viewport 1280 × 800, plus 820 × 1100 for AT-21 and the six viewports of AT-23.

## Manual checks done during development

* **Screenshot review.** Every stop, every tool and the map, journal, help, settings, badges and intro screens were captured at 1280 × 800 and inspected. The review found and fixed:
  * the tracker and controls overlapping;
  * an oversized data-lab chart;
  * a misleading frame in the urea animation;
  * unreadable chart pattern ids;
  * a chart colour that failed the contrast band.
* **Chart palette.** The chart palette was checked with a palette validator for colour-vision-deficiency separation and contrast. A light-mode contrast warning on the filtrate colour is covered by patterns, labels and table views.

## Visual and layout checks for 1.1

* **Screenshots.** `node tests/visual/shots.mjs <outDir> [width height] [query]` captures every stop plus interface states (tracker compact, collapsed and expanded; focus mode; large text and dyslexia; substance highlight). `ONLY=id,id,ui` limits the run.
  * The 1.1 images are in `docs/screenshots/after/`.
  * Every image was inspected by eye. Automated tests do **not** establish visual quality; see [VISUAL_REFINEMENT.md](VISUAL_REFINEMENT.md) §6 for the issues still visible.
* **Layout test sensitivity.** The AT-23 overlap check was confirmed to fail when the layout is broken on purpose: widening the left column to 1100 px produced three reported overlaps.
* **Frame rates.** Frame rates were measured under software WebGL for 12 stops, at High and Low, for 1.0 and 1.1. The table is in VISUAL_REFINEMENT.md §5. These are relative figures only.

## Not tested (known gaps)

* **Other browsers.** Firefox, Safari and Edge were not run (Chromium only).
* **Real devices.** No iPad or phone hardware and no touch gestures; only viewport emulation.
* **Screen readers.** NVDA, JAWS and VoiceOver were not used. The ARIA roles and labels are checked automatically, but the spoken experience was not heard.
* **Speech synthesis.** Read-aloud output is not audible in the headless browser. Only the absence of errors is checked.
* **Performance.** Not measured on low-end school laptops. Frame rate under software rendering is low, but the app remains usable.
* **Pupils and teachers.** No classroom trial has taken place.
