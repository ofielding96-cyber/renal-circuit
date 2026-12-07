# Science notes: Renal Expedition

These notes cover the biology behind every environment and the numbers used by the shared model (`src/sim/renal.js`). Two kinds of value appear below:

* **Model outputs.** The numbers come from running the code, using `node scripts/gen-docs.mjs` or the commands in [TESTING.md](TESTING.md). The automated tests check them.
* **Typical physiological values.** These are rounded textbook figures for a healthy adult, and they are the source of the model's inputs.

None of these values is a clinical measurement. [SCIENTIFIC_DESIGN.md](SCIENTIFIC_DESIGN.md) explains how the model was planned. [LIMITATIONS.md](LIMITATIONS.md) lists what the model simplifies.

## 1. What GCSE requires, and what is context

AQA 8461 section 4.5.3.3 (Biology only) requires pupils to:
* describe how water, ions and urea are lost;
* (HT) explain deamination and urea formation;
* describe the function of the kidneys (filtration and selective reabsorption);
* (HT) explain ADH and negative feedback;
* know how dialysis works and evaluate dialysis against transplant.

AQA states that knowledge of the structure of the kidney, the nephron and other parts of the urinary system is **not required**. The app therefore shows these names (glomerulus, Bowman's capsule, loop of Henle, collecting duct, cortex, medulla) as labelled context only. They are never needed for marks, and an automated test enforces this (`tests/run.mjs`, section 3).

## 2. Inputs (typical adult values, both kidneys)

| Quantity | Model value | Typical range / note |
|---|---|---|
| Plasma entering the kidneys | 600 cm³/min | Renal plasma flow ≈ 600–650 cm³/min (about a fifth of cardiac output as blood) |
| Filtrate formed (GFR) | 120 cm³/min (≈ 173 dm³/day; textbooks often say 180) | 90–125 cm³/min in healthy adults |
| Plasma glucose | 1.0 g/dm³ | ≈ 5.5 mmol/dm³ |
| Plasma urea | 0.3 g/dm³ | ≈ 5 mmol/dm³ |
| Plasma sodium | 3.2 g/dm³ | ≈ 140 mmol/dm³ |
| Plasma protein | 70 g/dm³ | 60–80 g/dm³ |
| Glucose transport maximum | 375 mg/min | ≈ 375 mg/min (classic value) |
| Body water | 42 dm³ | ≈ 60 % of a 70 kg adult |
| Body fluid concentration | 287 “units” (normal band 280–295) | Plasma osmolality 280–295 mOsm/kg; the app calls this “units of dissolved solute” to avoid osmolality at GCSE |

## 3. Filtration (glomerulus)

* **Driving pressure.** The net filtration pressure is the capillary blood pressure minus the capsule pressure (15 mmHg) minus the pull of plasma proteins (30 mmHg).
  * At the normal capillary pressure of 55 mmHg, the net pressure is 10 mmHg and the model gives **120 cm³/min** of filtrate.
  * At 45 mmHg or below, the pressures balance and **no filtrate forms**. This explains why filtration fails if blood pressure falls very low (question `gl_q2`, investigation 1).
* **Size selection.** A smooth sieving curve passes particles smaller than about 2.6 nm radius and holds back larger ones. Sieving coefficients from the model:

| Particle | Radius (nm) | Fraction passing |
|---|---|---|
| Water, sodium ion, urea, glucose | 0.15–0.36 | 1.000 |
| Small protein (myoglobin) | 1.9 | 0.991 (real value ≈ 0.75; simplified) |
| Albumin | 3.6 | 0.001 |
| Antibody (IgG) | 5.5 | 0.000 |
| Red blood cell | ≈ 3500 | 0 |

  Real albumin is also repelled by negative charges in the filter. This is Beyond GCSE and the app does not model it.
* **Filtration is not selective.** The filtrate has the same concentration of glucose, ions and urea as plasma. The tracker's “capsule” stage and the data lab show this.

## 4. Selective reabsorption

Proportions of the filtered load reabsorbed in the model at normal ADH:

| Substance | First part of the tubule (PCT) | Loop + DCT | Collecting duct | In urine |
|---|---|---|---|---|
| Water | 65 % (follows solute by osmosis) | 20 % | ADH-dependent, ≈ 14 % at normal ADH | ≈ 0.85 % of filtrate (1.02 cm³/min) |
| Glucose | all of it, up to 375 mg/min, **by active transport** | 0 | 0 | 0 (normally) |
| Sodium ions | 65 % (active) | 31 % | up to 3.4 % | the excess |
| Urea | 40 % (passive) | 0 | 0–30 % of what arrives, rising with ADH | ≈ 47 % of filtered urea |

* **Active transport needs energy.** Glucose and ion uptake scale with the “energy from respiration” control (investigation 2).
  * With a quarter of the energy, 26 mg/min of glucose appears in urine.
  * With none, all 120 mg/min filtered appears in urine.
* **Glucose in urine at high blood glucose.** At a plasma glucose of 3.4 g/dm³:
  * 408 mg/min is filtered, which is more than the transport maximum;
  * 375 mg/min (91.9 %) is reabsorbed;
  * glucose appears in urine (data lab patient).
  
  The app links this to diabetes only as context.
* **Urea concentration rises; its amount stays roughly the same.** The tracker's amount/concentration toggle shows this distinction.
  * At normal ADH, urine urea is ≈ 16 g/dm³, about **55 times** the plasma concentration.
  * The total urea leaving in urine is less than half of what was filtered.

## 5. ADH and water balance (Higher Tier)

* **What ADH controls.** ADH (0–1, normal 0.75) sets the water permeability of the collecting duct: `p = 0.05 + 0.95 × ADH`. The fraction of arriving water that is reabsorbed is `0.975 × (1 − e^(−4.5p))`.
  * Water moves by **osmosis**. ADH does not pump water.
  * Many water channels in the model represent aquaporins. The name aquaporin is Beyond GCSE.

| ADH | Urine (cm³/min) | Per day (dm³) | Urine concentration (units) | Urine urea (g/dm³) | Water reabsorbed |
|---|---|---|---|---|---|
| 0 % | 14.46 | 20.8 | 53 | 1.5 | 87.9 % |
| 50 % | 2.10 | 3.0 | 336 | 8.7 | 98.2 % |
| 75 % (normal) | 1.02 | 1.47 | 668 | 16.4 | 99.2 % |
| 100 % | 0.64 | 0.93 | 1011 | 23.4 | 99.5 % |

These outputs match the real limits closely enough for teaching:
* urine concentration in humans ranges from about 50 to about 1200 mOsm/kg;
* about 20 dm³/day of very dilute urine is produced when ADH is absent.

**Negative feedback in the homeostasis simulator.** Each minute the model:
1. compares the body-fluid concentration with 287;
2. moves ADH towards a target (`0.75 + (P − 287)/4`), with a time constant of 15 min;
3. runs the shared kidney model at that ADH.

With feedback off, ADH stays at 0.75. Results after 240 min:

| Scenario | Blood, feedback on | Blood, feedback off | Urine at end, on / off (cm³/min) |
|---|---|---|---|
| Normal hydration | 286.8 | 286.7 | 1.14 / 1.02 |
| Dehydration after exercise | 293.2 | 293.7 | 0.64 / 1.02 |
| Sweating on a hot day | 293.4 | 293.9 | 0.64 / 1.02 |
| Reduced water intake | 289.0 | 289.4 | 0.64 / 1.02 |
| Drinking a large volume of water | **286.4** | **280.0** (too dilute) | 1.56 / 1.02 |
| Recovery after dehydration | 286.7 | 286.7 | 1.24 / 1.02 |

**Interpretation.** Feedback restores the blood after a large drink. In the dehydration scenarios, the kidneys cut urine to the minimum (0.64 cm³/min), but the blood concentration differs by only about 0.5 units over four hours. The model is honest here: the kidneys can **reduce** water loss but cannot **replace** water lost in sweat. Only drinking does that. The simulator's end note says so, and so do question `sim_q2` and the mark scheme for `x6_adh`.

Thirst, salt appetite and aldosterone are not modelled (see LIMITATIONS).

## 6. Body cells and osmosis

* **Cell volume in the model.** Volume is inversely proportional to the concentration of the surrounding fluid (`287 / P`), so cells swell in dilute fluid and shrink in concentrated fluid.
* **Red blood cells.** These have no cell wall. In the illustration they burst if the fluid is very dilute.
* **Plant cells are not used.** The comparison stays with body cells because 4.5.3.3 is about animal body fluids.

## 7. Deamination and urea (Higher Tier)

* **Deamination.** Excess amino acids are deaminated in the liver. The amino group becomes ammonia, which is toxic.
* **Urea formation.** Ammonia is immediately converted to urea (overall: 2 NH₃ + CO₂ → CO(NH₂)₂ + H₂O).
  * The urea molecule is drawn with one carbon, one oxygen and two NH₂ groups.
  * The ornithine cycle is Beyond GCSE and is named only in optional text.
* **What happens to the rest of the amino acid.** It is respired, or converted to glucose or fat. This is context only.

## 8. Dialysis

* **The dialyser model.** Countercurrent flow through hollow fibres with these settings:
  * blood flow 300 cm³/min;
  * fluid flow 500 cm³/min;
  * membrane area 1.8 m²;
  * 40 dm³ of body water.
  
  Each solute's clearance uses a standard mass-transfer expression. Proteins and cells cannot cross the membrane.

| Dialysis fluid | Urea reduction over 4 h | Blood glucose at end (g/dm³) | Blood sodium at end (g/dm³) |
|---|---|---|---|
| Appropriate fluid (no urea; normal glucose and ions) | **74.2 %** | 1.00 | 3.20 |
| No glucose | 74.2 % | 0.29 (glucose lost) | 3.20 |
| Too little sodium | 74.2 % | 1.00 | 2.31 (ions lost) |
| Urea added at blood concentration | 0 % (no gradient) | 1.00 | 3.20 |
| Appropriate fluid, but not refreshed | 18.2 % | — | — |

* **The target.** Real units aim for a urea reduction ratio of at least about 65–70 % per session.
* **What the comparisons show.** The model shows why the fluid contains glucose and ions at normal blood concentrations but no urea, and why fresh fluid must keep flowing so the concentration gradient is maintained (WS 1.4).

## 9. Treatment evaluation

* **Dialysis.** Facts used:
  * sessions of 3–4 h about three times a week;
  * diet and fluid limits;
  * expensive over time;
  * no donor or rejection risk.
* **Transplant.** Facts used:
  * donor shortage and waiting list;
  * tissue matching;
  * surgery risk;
  * lifelong immunosuppressants, which raise infection risk;
  * cheaper long-term and a near-normal life.

These are the facts AQA expects and appear on standard UK patient-information pages. Case studies A–C are fictional. Feedback says which option the evidence *most supports*, and pupils may argue otherwise if they justify their choice.

## 10. Sources of physiological values

The values above are standard textbook figures used across UK GCSE and A-level resources and introductory physiology texts:
* renal plasma flow;
* GFR;
* glucose transport maximum;
* plasma concentrations;
* urine concentration limits;
* dialysis URR targets.

They were not taken from one copyrighted source, and no diagram or text was copied. The AQA specification, accessed 6 December 2026 (see [CURRICULUM_MATRIX.md](CURRICULUM_MATRIX.md)), defines what is examinable.

## 11. What the 1.1 visuals show, and what they do not

* **Tracker bars.** Each bar is `amount still in the filtrate ÷ amount of that substance filtered at the glomerulus`, from `kidneyMinute()`. Each substance therefore has its own 100 %; the bars are not comparable to each other in absolute amount. The detail table still shows amounts and concentrations.
* **Glomerulus.** Blood enters by the wider afferent arteriole, runs through a tuft of capillary loops and leaves by the narrower efferent arteriole; the narrower outflow is what keeps the pressure high. Filtrate collects in the capsular space and leaves through the urinary pole into the PCT. The scene's filtrate flow follows the same pressure–filtration relation as the model: none at 45 mmHg.
* **Barrier.** The three layers are the fenestrated endothelium, the basement membrane and the podocyte slits. The scene is a **size** model, as GCSE requires. Real filtration also depends on charge and shape (Beyond GCSE), and the label says so.
* **Proximal tubule.** Substances move from the lumen across the brush border, through the cell and into the capillary: filtrate → cell → blood.
* **Loop of Henle.** The thin descending limb is permeable to water; the thick ascending limb pumps out ions and is impermeable to water. The optional colour overlay displays the known medullary gradient (about 300 to about 1200 units). **The countercurrent mechanism that builds it is not simulated**, which the legend and the controls note both state. At GCSE: “more water and ions are reabsorbed”.
* **Collecting duct (HT).** ADH arrives from the blood and more water channels are inserted into the duct cells' membrane, so more water moves by osmosis into the blood and less urine is made. The percentage of channels shown follows `permeability(adh)` in the model.
* **Dialyser.** Blood flows inside hollow, partially permeable fibres. Dialysis fluid flows outside them in the opposite direction, which keeps a concentration gradient along the whole fibre. Only small particles cross; nothing is pumped across the membrane.

