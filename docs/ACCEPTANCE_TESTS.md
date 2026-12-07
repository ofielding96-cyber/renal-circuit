# Renal acceptance tests

Each test below is automated in `tests/browser.mjs` (ids AT-01 to AT-27). The browser tests run against the **built** app (`index.html` + `dist/app.js`) in headless Chromium with software WebGL. They run with:

```bash
npm test -- --browser
```

The model and curriculum acceptance criteria (MA-xx) are automated in `tests/run.mjs` sections 1–4.

The latest results are in [QA_SUMMARY.md](QA_SUMMARY.md) and `tests/results/last-run.json` (that file is written by each run and is not committed).

## Browser acceptance tests

| Id | Criterion | How it is checked |
|---|---|---|
| AT-01 | The app loads from static files with no console errors | Load `index.html?intro=0`, wait for the expedition object, check an environment is active and no `pageerror` / console error was logged |
| AT-02 | The opening cinematic plays, shows captions and can be skipped with Esc | Start the cinematic, check a caption, press Esc, check the overlay is gone and the completion callback ran |
| AT-03 | All 31 stops are reachable and every environment builds | Travel to every stop in turn, then confirm each of the 10 environments exists; no errors |
| AT-04 | Every hotspot has an anchor in its environment and every stop has a viewpoint | For all 51 hotspots and 31 stops, look up `env.anchors[anchor]` and `env.vps[stop]` |
| AT-05 | The blood ⇄ filtrate pathway switch moves to the twin stop and is recorded | At `g_flow`, call “Switch pathway”, check the current stop is `g_cap` and the `pathSwitched` flag is set |
| AT-06 | The substance tracker shows model amounts and concentrations and passes its conservation check | At `g_cap`, read 120 cm³ of filtrate, check the conservation line is “ok”, switch to the Concentration view |
| AT-07 | The ADH control changes urine output using the shared model | At `d_lumen`, set ADH to 0 and to 1 and read “urine 14.46” and “urine 0.64” in the controls read-out |
| AT-08 | Lowering glomerular blood pressure to 45 mmHg stops filtration | At `g_flow`, set the pressure, read “45 mmHg → 0 cm³” |
| AT-09 | The homeostasis simulator draws three charts and offers a table view | Open the simulator; count line charts (≥ 3) and find a table |
| AT-10 | The data lab accepts a correctly plotted bar chart on a sensible scale (MS 4a) | Choose 0–20, enter the urine values from the table, check the feedback says correct |
| AT-11 | All tools and the five investigations open; investigations are labelled as NOT required practicals | Open the water board, osmosis tool, treatment evaluation and investigations 1–5; check the label in each investigation |
| AT-12 | 6-mark questions are self-assessed with level descriptors (no keyword marking) | Open the journal's exam tab; check the self-assessed tag and the three 6-mark items |
| AT-13 | Every journal tab renders and the report downloads | Click all 10 tabs; download the HTML report from Summary & export and check its content |
| AT-14 | Accessibility settings take effect | Turn on high contrast, reduced motion, dyslexia font and large text; check the classes on `<html>` |
| AT-15 | Keyboard operation of the map and focus return | Open the map from its button with Enter, close with Esc, check focus is back on the button; open with the M key; every visible button has an accessible name |
| AT-16 | Dialogs are labelled modal dialogs; a polite live region exists | Open Help; check `aria-modal="true"` and `aria-labelledby`; count `aria-live="polite"` regions |
| AT-17 | Progress is saved in the `renalExpedition` namespace and survives a reload | Check `renalExpedition.progress.v1` in localStorage; reload; visited stops are kept |
| AT-18 | A topic mission starts from the URL | Load `?mission=adh`; check the expedition is `adh` and the first stop is `b_water` |
| AT-19 | Low graphics quality loads | Load `?quality=low`; check the world reports “low”; no errors |
| AT-20 | The Foundation pathway keeps HT material available and labelled | Switch to Foundation; open the ADH challenge; it is labelled Higher Tier |
| AT-21 | A tablet-portrait viewport keeps the navigation bar on screen | Resize to 820 × 1100; check the navbar is in view |
| AT-23 | (1.1) No fixed panels overlap at six viewports, also with large text and dyslexia font | At 1920 × 1080, 1600 × 900, 1366 × 768, 1280 × 800, 1024 × 768 and 820 × 1100 (and large text + dyslexia at 1366 × 768 and 1024 × 768): checkpoint panel, scale HUD, tracker and controls do not overlap each other, the top bar or the navbar, nothing is off-screen and the top bar does not overflow |
| AT-24 | (1.1) Compact tracker | At the hairpin stop: at least four `role="meter"` bars with values 0–100, the denominator (“filtered at the glomerulus”) is stated, red blood cells and proteins are shown as kept, Details opens and closes the full table, the panel collapses; water after the loop is between 5 % and 30 % of the filtered amount |
| AT-25 | (1.1) Focus mode | Focus mode hides both side columns, keeps the navbar, shows a restore button, and the restore button brings the panels back |
| AT-26 | (1.1) Highlight one substance | At the tubule cell, choosing “Glucose only” leaves glucose opaque and fades water and urea; “All particles” restores them |
| AT-27 | (1.1) Model honesty statements | The loop controls say the countercurrent mechanism is not simulated; the barrier scene carries the “Simplified size model … charge and shape” label |
| AT-22 | No runtime errors anywhere in the walkthrough (runs last) | Error log empty at the end |

## Model and curriculum acceptance criteria (automated, `tests/run.mjs`)

| Id | Criterion | Test section |
|---|---|---|
| MA-01 | Every substance is conserved at every ADH level, energy level and plasma glucose, and at every tracker stage | 1 |
| MA-02 | Urine volume falls and urine concentration rises as ADH rises; documented values reproduced | 1 |
| MA-03 | No glucose, protein or cells in normal urine; urea concentrated in urine | 1 |
| MA-04 | Glucose appears in urine when energy for active transport is low or carriers are saturated | 1 |
| MA-05 | Filtration depends on pressure (none at ≤ 45 mmHg) and particle size | 1 |
| MA-06 | Negative feedback returns the blood nearer normal after a big drink; ADH rises when concentrated; fixed when off | 1 |
| MA-07 | Dialysis: URR ≈ 74 % with appropriate fresh fluid; much lower without refresh; 0 with urea in the fluid; glucose lost with glucose-free fluid | 1 |
| MA-08 | 31 stops in 8 checkpoints; pathway twins reciprocal; ≈ 40–50 hotspots, each classified, with one correct quick-check answer | 2 |
| MA-09 | All assessment ids unique; every MCQ option has feedback; every written item has a mark-scheme point list; every item has an AO and a spec reference | 2 |
| MA-10 | Expeditions and missions reference only existing content | 2 |
| MA-11 | Anatomy names never Core/HT; HT items excluded on Foundation; Beyond items never counted | 3 |
| MA-12 | Five virtual investigations; “required practical” only ever appears negated | 3 |
| MA-13 | AO1, AO2, AO3, MS 4a, WS 1.4 and WS 1.5 all assessed | 3 |
| MA-14 | Exactly three 6-mark questions (filtration + reabsorption; ADH + feedback; dialysis + transplant), each with 4 levels, a model answer and ≥ 3 misconceptions | 3 |
| MA-15 | Every id named in the curriculum matrix exists | 3 |
| MA-16 | Progress reaches 100 % only when everything in scope is done; badges not earned on empty progress; optional content never changes the GCSE % | 4 |
