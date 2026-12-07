# Changelog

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
