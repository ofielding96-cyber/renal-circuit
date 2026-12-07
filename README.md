# Renal Expedition: Journey Through the Nephron

**From Blood to Urine.** This is an immersive 3D virtual biology expedition through the urinary system, the kidney and the nephron, for GCSE Biology. It is the fourth app in the *Biology Expeditions* series, after Bloodstream, Digestive and Cellular.

It covers **AQA GCSE Biology (8461) section 4.5.3.3, Maintaining water and nitrogen balance in the body** (Separate Biology), including all Higher Tier content.

* Runs entirely in the browser: HTML, CSS, JavaScript and Three.js/WebGL.
* No backend, no accounts, no paid APIs.
* Progress is saved in the browser's localStorage under `renalExpedition.*`.
* Deployable as-is on GitHub Pages (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)).

## What pupils do

* **The route.** 31 stops across 8 checkpoints:
  1. whole body and liver;
  2. inside the kidney;
  3. filtration;
  4. selective reabsorption;
  5. loop and tubules;
  6. ADH and water balance;
  7. urine formation;
  8. kidney failure and treatment.
* **The journey.** It runs from the room-scale clinic and the whole body down to molecules, with a scale panel that states which model type is shown: calibrated, representative or illustrative.
* **Two pathways.** Follow the **blood** or the **filtrate**, and switch between them (X) wherever the two run side by side.
* **Substance tracker.** Always visible. It follows water, glucose, urea, ions, red blood cells and proteins from the renal artery to urine. Pupils can toggle between **amount** and **concentration**, and a live conservation check is shown. Every number comes from one shared model (`src/sim/renal.js`).
* **51 hotspots.** Each has:
  * a curriculum classification;
  * a misconception;
  * read-aloud narration;
  * optional “go deeper” text;
  * a quick check.
* **Field tasks in the 3D scenes.** Six tasks: pick what is filtered, catch reabsorption, balance water, compare body cells, ADH, and fix the dialysis fluid.
* **Tools.**
  * Water balance board.
  * Body cells and osmosis.
  * **Homeostasis simulator**: six scenarios, negative feedback on or off, charts and a table.
  * **Filtration data lab**: tables ↔ bar charts (MS 4a).
  * **Five virtual investigations**: filtration barrier, selective reabsorption, ADH, dialysis membrane, urine data. None is an AQA required practical; this topic has none.
  * Dialysis machine and dialyser.
  * Treatment evaluation of dialysis or transplant with fictional cases (WS 1.5).
  * Specimen inspector.
  * Powers-of-ten size ladder.
* **Assessment.**
  * 8 checkpoint challenges.
  * Exam practice in sections A–D, including **three 6-mark questions** (filtration and reabsorption; ADH and negative feedback; dialysis and transplant). Each has a mark scheme, level descriptors, a model answer and common errors.
  * Written answers are self-assessed against the mark scheme. The app never awards marks by keyword matching.
* **Field journal.** Includes diagrams, predictions, investigations, calculations and exam answers. It can be exported as an HTML report or printed. A certificate and 8 badges are included.
* **Expedition lengths.** Express (15–20 min), Core (35–45 min) or Full (70–100 min).
* **Curriculum pathways.** Foundation, Higher or Advanced Exploration.
* **Topic missions.** Launch one from a link with `?mission=filtration`, `reabsorption`, `water`, `adh`, `dialysis` or `treatment`.

## Controls

| Key | Action | Key | Action |
|---|---|---|---|
| N / P | Next / previous stop (guided) | M | Route map |
| G | Guided ⇄ free explore | Q | Return to the whole body |
| X | Switch blood ⇄ filtrate pathway | E / Enter | Examine the hotspot in view |
| J | Field journal | B | Pause the biology |
| H | Help | Esc | Close a card or dialog; skip the cinematic |

Mouse: drag to look around and click hotspots. Every action also has an on-screen button, and every hotspot can be opened from an accessible list.

## Accessibility

* Keyboard operable throughout, with visible focus.
* Modal dialogs are labelled and return focus when closed.
* Screen-reader live announcements.
* Display options: high contrast, reduced motion (cinematic and animations become static or instant), large text, and a dyslexia-friendly font with syllable splits and word parts for key vocabulary.
* Read-aloud and a pause control for the biology.
* Low graphics quality setting.
* Charts use patterns as well as colour, are direct-labelled, and come with a table view.
* Interface strings are in `src/i18n/strings.js`, ready for translation.

## For developers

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

```bash
npm run serve
```

| Path | Contents |
|---|---|
| `src/sim/renal.js` | The shared model: kidney minute, tracker stages, filtration, homeostasis, dialysis |
| `src/content/` | Stops, checkpoints, hotspots, questions, field tasks, vocabulary, curriculum classification, expeditions |
| `src/world/envs/` | The ten 3D environments (procedural Three.js geometry) |
| `src/ui/` | Tracker, controls, tools, investigations, journal, report, quiz engine |
| `tests/run.mjs`, `tests/browser.mjs` | Automated tests (model, content, curriculum, acceptance) |
| `scripts/gen-docs.mjs` | Regenerates the misconception register and assessment coverage from the code |

## Documentation

* [Scientific design](docs/SCIENTIFIC_DESIGN.md), written before the build.
* [AQA curriculum matrix](docs/CURRICULUM_MATRIX.md), written before the build and updated by the audit.
* [Curriculum audit](docs/CURRICULUM_AUDIT.md), including the cross-expedition allocation.
* [Science notes](docs/SCIENCE_NOTES.md).
* [Limitations](docs/LIMITATIONS.md).
* [Misconception register](docs/MISCONCEPTIONS.md).
* [Assessment coverage](docs/ASSESSMENT_COVERAGE.md).
* [Testing](docs/TESTING.md).
* [Acceptance tests](docs/ACCEPTANCE_TESTS.md).
* [QA summary](docs/QA_SUMMARY.md).
* [Visual refinement 1.1](docs/VISUAL_REFINEMENT.md) and [1.2 anatomical, molecular and visual refinement](docs/V1_2_REFINEMENT.md), including the visual acceptance checklist.
* [Deployment](docs/DEPLOYMENT.md).
* [Attribution](docs/ATTRIBUTION.md).
* [Changelog](CHANGELOG.md).

This is a teaching model: values are rounded typical values and model outputs, not clinical data or medical advice. It is not produced or endorsed by AQA.
