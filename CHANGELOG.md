# Changelog

## 1.1.0 – 2026-12-07: visual and immersive refinement

A refinement of 1.0, not a rebuild. Every tool, question, investigation, hotspot and curriculum classification is kept. See [docs/VISUAL_REFINEMENT.md](docs/VISUAL_REFINEMENT.md) for the full report, measurements and before/after screenshots.

### Changed
- **Layout.**
  - Fixed panels now sit in two CSS flex columns (`#hud-left`, `#hud-right`) sized by variables; the JavaScript `fitLayout()` was removed.
  - The navbar is a single row, and its measured height keeps the columns clear of it.
  - No panels overlap at 1920 × 1080, 1600 × 900, 1366 × 768, 1280 × 800, 1024 × 768 or 820 × 1100, including with large text and the dyslexia font.
- **Substance tracker.**
  - It is compact by default: one bar per substance for the % of the amount filtered at the glomerulus still in the filtrate, with the denominator stated on screen.
  - A “Kept in the blood” line shows red blood cells and large proteins.
  - The 1.0 table, the concentration view and the conservation check sit under “Details”.
  - All values come from the shared model.
- **Scale HUD and controls.**
  - The scale HUD's longer content folds away.
  - The controls panel's explanatory notes are in “About this model”.
  - The duplicate pathway switch in the controls panel was removed; the switch remains in the navbar and the checkpoint panel.
- **Environments.** Rebuilt or reworked:
  - kidney cutaway (volumetric);
  - nephron (one continuous, non-intersecting tubule over a cortex/medulla backdrop);
  - glomerulus (rounded tuft in a cut-open Bowman's capsule, with a PCT connection; external and internal views);
  - filtration barrier (three layers, a filtration-direction arrow, and a “simplified size model” label);
  - proximal tubule (continuous epithelium, brush border, cut face with nuclei, cell → blood movement);
  - loop of Henle (thin and thick limbs, legend: “mechanism NOT simulated”);
  - collecting duct (aquaporins, ADH, water to blood, fewer particles);
  - dialyser (cut-open cartridge, hollow fibres, tubing, ports, counterflow arrows);
  - clinic dialysis machine (housing, screen, pump, fluid bags).
- **3D labels.** They are a constant size on screen and depth-tested, and most appear only at the stop that explains them.
- **Textures.** Tissue surfaces use a procedural cell-sheet texture with a matching bump map.

### Added
- **Focus mode.** The ◧ button or the **V** key hides the side panels; a visible “Show panels” button restores them.
- **“Highlight” menu.** Isolates one substance's particles (the others fade).
- **`scripts/css-audit.mjs`.** Finds stylesheet rules that only target unused classes or ids. 221 such rules or selectors were removed.
- **Tests.** Eight new tests, so the suite is now 78:
  - the tracker bars against the model;
  - the stylesheet audit;
  - AT-23 responsive layout at six viewports and with large text;
  - AT-24 compact tracker;
  - AT-25 focus mode;
  - AT-26 substance highlighting;
  - AT-27 the “not simulated” and “simplified size model” statements;
  - the visual refinement report now counts as a required document.
- **Visual capture script.** `tests/visual/shots.mjs` captures all 31 stops and the interface states.

### Fixed
- **Stop travel.** A request to travel to a stop made while a scene transition was still running was silently dropped. It is now remembered, and the latest request is carried out when the transition ends.
  - The 1.1 environments take longer to build, which exposed this in AT-05 and AT-06.
  - Both fail on the unfixed code and pass with the fix.

### Performance
- **Low quality.** Bump maps are dropped on Low.
- **Backdrops.** Full-screen backdrops use a cheaper material.
- **Measured change.** Under software WebGL, frame rates are similar to or better than 1.0 for most stops. They are lower at the hairpin (`l_bottom`), the nephron overview and the duct close-up. See the table in the report. No real device was tested.

## 1.0.0 – 2026-12-07: first release

The first complete release of Renal Expedition. It is built on the engine of Cellular Expedition (1.2), which provides navigation, hotspots, quiz engine, journal, report and settings.

### Added
- **Content.** Ten procedural 3D environments:
  - body;
  - liver molecules;
  - kidney cutaway;
  - nephron;
  - glomerulus;
  - first tubule;
  - loop;
  - collecting duct;
  - clinic;
  - dialyser.
- **Route.** 31 stops in 8 checkpoints, with blood and filtrate pathways and a pathway switch.
- **Shared model.** One model, `src/sim/renal.js`, drives every number: tracker, controls, simulator, investigations, data lab, dialysis and the treatment figures.
- **Substance tracker.** Shows amount and concentration views and a conservation check.
- **Hotspots, field tasks and assessment.**
  - 51 classified hotspots and 6 field tasks.
  - 8 checkpoint challenges and exam practice in sections A–D, including three 6-mark questions with level descriptors, model answers and common errors.
- **Tools.**
  - Water balance board.
  - Body cells and osmosis.
  - Homeostasis simulator (6 scenarios, feedback on/off).
  - Filtration data lab (MS 4a).
  - Five virtual investigations (not required practicals).
  - Treatment evaluation (WS 1.5).
  - Powers-of-ten size ladder and specimen inspector.
- **Experience.** An optional, skippable opening cinematic.
- **Structure.** Three expedition lengths, three curriculum pathways and six URL-launchable topic missions.
- **Progress.** 8 badges, a certificate and an exportable or printable report.
- **Tests.**
  - The automated test suite: model, content, curriculum, progress and deliverables.
  - Headless-browser acceptance tests AT-01 to AT-22.
- **Documentation.** A full documentation set (see the README), including the curriculum audit and a generated misconception register and assessment coverage.

### Changed from the Cellular engine
- The stations menu was replaced by the route map. The scale levels and size comparison were rebuilt for room → molecular scale. The tracker was rewritten. Badges and progress rules are renal-specific.

### Fixed during QA
- The tracker and controls panels overlapped on shorter screens. The right-hand column now sizes itself.
- The urea-formation animation briefly overlapped reactants and product.
- Duplicate SVG pattern ids appeared when several charts were on one page.
- A chart colour failed the contrast band (now #d28e05).
- The data-lab chart was oversized.
- Curriculum-matrix ids did not exist (see the curriculum audit, F10–F12).
- Syllable splits were missing for seven glossary terms.
