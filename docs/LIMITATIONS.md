# Limitations

Renal Expedition is a **teaching model**. Its numbers are rounded typical values, and its pictures are simplified. It is not a diagnostic or clinical tool. Nothing in it is medical advice.

## Scientific simplifications

1. **One “average nephron” stands for about 2 million.**
   * Per-minute values are for both kidneys combined.
   * Real nephrons differ: cortical and juxtamedullary nephrons, for example.
2. **Fixed fractional reabsorption.** Each tubule segment reabsorbs a fixed percentage of the filtered water and sodium. The following are not modelled:
   * glomerulotubular balance;
   * aldosterone;
   * atrial natriuretic peptide;
   * tubuloglomerular feedback.
3. **No countercurrent multiplier.** The loop of Henle and the medullary concentration gradient are drawn but not simulated.
   * The ability to make concentrated urine is built into the collecting-duct equation.
   * This mechanism is Beyond GCSE.
4. **One body compartment in the homeostasis simulator.**
   * Body water is a single pool. The model has no separate intracellular and extracellular water and no blood volume.
   * Thirst and salt appetite are not modelled. Drinking is fixed by the scenario.
   * As a result, the dehydration scenarios show only a small difference between feedback on and off (see SCIENCE_NOTES §5). This is explained to pupils rather than hidden.
5. **Body-fluid concentration is given in “units of dissolved solute”** rather than mOsm/kg, to keep within GCSE language.
6. **Filtration barrier.** Size selection uses one smooth curve.
   * Charge selectivity, the layers of the barrier and podocyte structure are not modelled.
   * The close-up of the barrier is a simplified model. Its hotspot objectives about barrier layers (fenestrae, basement membrane, podocytes) are classed Beyond GCSE and never count.
7. **Urea handling is simplified.**
   * There is passive reabsorption in the first part of the tubule, plus an ADH-dependent part in the duct.
   * Urea recycling is not modelled.
8. **Dialysis.**
   * One well-mixed 40 dm³ body pool is assumed.
   * Clearance uses a standard mass-transfer expression with illustrative coefficients.
   * Ultrafiltration (excess water removal) is described, not simulated.
   * Peritoneal dialysis is mentioned only as context.
9. **Molecular scenes are illustrative.**
   * Molecules are hugely enlarged and far fewer than reality.
   * Movement is choreographed so that net movement is visible.
   * Reactions in the liver are shown as reactants coming together, then the product, not atom by atom.
10. **Anatomical models are representative, not to scale.**
    * Proportions are simplified.
    * The scale panel tells the pupil which model type is being shown at each stop: calibrated, representative or illustrative.

## Curriculum and assessment

* The specification was checked against AQA's web pages on 6 December 2026. The fetch tool could quote only short extracts, so the matrix uses close paraphrases. Teachers should check wording against the AQA PDF.
* The curriculum audit was carried out by the developer. **It has not been reviewed by AQA, an examiner or an independent subject specialist.**
* **Mark schemes, level descriptors and model answers.** These were written for this app in the style of AQA mark schemes. They are not AQA material.
* **How written answers are marked.**
  * Short and 6-mark answers are self-assessed against the mark scheme.
  * The app deliberately does not mark free text automatically. Scores for these items therefore depend on the pupil's honesty and judgement.
  * Teachers can see the written answers in the exported report.
* **Investigations.** The five virtual investigations are simulations. They are **not** AQA required practicals; topic 4.5.3.3 has none.
* **AO balance.** The overall assessment objective balance is 38 % AO1, 45 % AO2 and 17 % AO3 by marks. This is close to, but not exactly, the AQA weighting of 40 / 40 / 20.

## Technical

* **WebGL is required.**
  * The app shows an explanation if WebGL is unavailable.
  * Software rendering, for example SwiftShader or some school virtual desktops, works but is slow. The “Low” quality setting helps.
* **Progress is stored in the browser's localStorage.**
  * Progress is lost if the browser data is cleared.
  * Progress does not move between devices. Use the report export to keep a record.
* **Read-aloud uses the browser's speech synthesis.** Voice quality and availability vary by browser and operating system.
* **Translation-ready but English only.** User-interface strings are in `src/i18n/strings.js`. Most educational content is still in the content files and has not been extracted for translation.
* **Testing.**
  * Automated browser tests use headless Chromium only.
  * Firefox, Safari, iPad and screen-reader behaviour (NVDA, VoiceOver) were **not** tested in this build. See [TESTING.md](TESTING.md).
* **Visual models (1.1).**
  * The 3D scenes are representative, not to scale. The nephron and loop proportions are compressed, the glomerulus has far fewer capillary loops than a real one, and the dialyser shows a short section with far fewer fibres.
  * The filtration barrier is a **simplified size model**; real filtration also depends on charge and shape.
  * The loop's gradient overlay displays a known result; the **countercurrent mechanism is not simulated**.
  * Particle movement is illustrative; only the numbers in the panels come from the model.
* **Performance (1.1).** Under software rendering, the hairpin stop, the nephron overview and the duct close-up run more slowly than in 1.0 on High quality. Low quality recovers most of the difference. No real device was measured.
* **Visual models (1.2).** 1.2 corrected the molecules, the kidney collecting system, the brush border, the aquaporin membrane, the filtration barrier, the duct opening, the bladder and the vasa recta. Not rebuilt in 1.2:
  * the glomerular tuft and podocyte bodies at the g_flow and g_cap stops;
  * the nephron-overview path and its junction with the collecting duct;
  * the painted section in the PCT cut-open view;
  * global lighting.

  See [V1_2_REFINEMENT.md](V1_2_REFINEMENT.md) §8.
* **Remaining visual issues (1.1).** These are listed in [VISUAL_REFINEMENT.md](VISUAL_REFINEMENT.md) §6, for example some long 3D labels are partly clipped by side panels at 1280 × 800.
* **Reference images.** The supplied reference images were treated as copyrighted and were not embedded or traced. All 3D models and diagrams are original procedural geometry.
