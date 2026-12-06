# Scientific design document

Written before the environments and simulations were built. Every visual, number, graph and feedback statement in the app is meant to agree with this document. All numerical behaviour comes from one shared model, `src/sim/renal.js`, which is tested in Node (`tests/run.mjs`, section “Renal model”).

## 1. Model types used in the app

| Type | Meaning | Where |
|---|---|---|
| Representative anatomical model | Recognisable shape and spatial relationships; proportions simplified; not to scale | body, kidney cutaway, nephron overview, clinic, transplant |
| Calibrated biological model | Sizes in proportion with a stated unit | glomerular capillaries and red blood cells (1 unit ≈ 1 µm); kidney cutaway (1 unit ≈ 5 mm) |
| Illustrative molecular animation | Molecules hugely enlarged, far fewer than reality, simplified paths | molecules in every environment; deamination; aquaporins |
| Simplified mathematical simulation | Equations chosen to give realistic *direction* and *rough size* of change; values are model outputs, never measurements | tracker, homeostasis simulator, investigations 1–4 |

The scale panel states which type applies at every stop.

## 2. Compartments and pathways

```
renal artery → afferent arteriole → glomerular capillaries ─(filtration)→ Bowman’s capsule (filtrate)
                                     │                                         │
                          efferent arteriole                     PCT → loop of Henle → DCT → collecting duct → renal pelvis → ureter → bladder → urethra
                                     │                                         │ (reabsorption: tubule → tubule cell → tissue fluid → capillary)
                          peritubular capillaries / vasa recta  ←──────────────┘
                                     │
                               renal vein
```

* **Blood** (red, disc-shaped particles and red vessels) and **filtrate/urine** (amber, small round particles inside pale tubules) are always separate compartments. The only link from blood to tubule is filtration in the glomerulus. The only link from tubule to blood is reabsorption across tubule cells and the capillary wall.
* The loop of Henle connects to the **distal convoluted tubule**, which joins the collecting duct. It never connects directly to the collecting duct.
* Reabsorbed substances move tubule lumen → epithelial cell → tissue fluid → capillary. Particles are animated along these paths and never pass through a capillary or tubule wall elsewhere.
* In dialysis, blood (inside hollow fibres) and dialysis fluid (outside the fibres) stay separate; only small molecules cross the partially permeable membrane.

## 3. Variables and the shared model (per minute, both kidneys, typical adult)

Rounded textbook-scale values. All are labelled “approximate typical values; model output”.

| Quantity | Value used | Basis |
|---|---|---|
| Plasma entering kidneys | 600 cm³/min | renal plasma flow ≈ 600–700 cm³/min |
| Filtered (glomerular filtration rate) | 120 cm³/min (20 %) | GFR ≈ 120–125 cm³/min |
| Glucose in plasma | 1.0 g/dm³ (≈ 5.5 mmol/dm³) | normal fasting range |
| Urea in plasma | 0.3 g/dm³ (≈ 5 mmol/dm³) | normal range 2.5–7.8 mmol/dm³ |
| Sodium ions in plasma | 3.2 g/dm³ (≈ 140 mmol/dm³) | normal range 135–145 mmol/dm³ |
| Plasma protein | 70 g/dm³ (albumin ≈ 40) | normal total protein 60–80 g/dm³ |
| Red blood cells | 100 % of entering cells (relative) | not filtered |

**Filtration.** Each solute’s concentration in filtrate = plasma concentration × sieving coefficient θ. θ ≈ 1 for water, glucose, urea and ions; θ ≈ 0 for plasma proteins (albumin θ ≈ 0.0006 is treated as 0 in the tracker, with a note); 0 for cells. Filtration does not “choose” useful or waste substances: it depends on size (and pressure). Investigation 1 uses θ(r) = 1 / (1 + e^((r − r₅₀)/0.15 nm)), r₅₀ = 2.6 nm × permeability factor, and filtrate volume ∝ net filtration pressure = P(capillary) − 15 − 30 mmHg (Bowman’s capsule pressure and plasma protein osmotic pressure), floored at 0.

**Reabsorption by segment** (fractions of the filtered load):

| | PCT | Loop of Henle | DCT | Collecting duct |
|---|---|---|---|---|
| Glucose | all, up to a transport maximum (Tm = 375 mg/min × capacity) | 0 | 0 | 0 |
| Sodium ions | 65 % × capacity | 25 % | 6 % | 3.4 % of filtered (fixed in the model) → ≈ 0.6 % excreted |
| Water | follows solute by osmosis: 65 % × (solute reabsorbed ÷ normal) | 15 % | 5 % | depends on ADH (below) |
| Urea | 40 % (passive, as water leaves) | 0 (recycling not modelled) | 0 | 0.3 × ADH level of what remains |

Capacity (investigation 2) = surface area factor × energy factor. Energy affects only active transport of solutes; water is never pumped – it moves by osmosis because solutes have been reabsorbed.

**ADH.** ADH level *a* (0–1, relative) sets collecting-duct water permeability *p* = 0.05 + 0.95*a*. Fraction of the water reaching the duct that is reabsorbed: *f* = 0.975 (1 − e^(−4.5 p)). Results: *a* = 0 → urine ≈ 14.5 cm³/min, ≈ 50 mOsm/dm³; *a* = 0.75 (normal) → ≈ 1.0 cm³/min, ≈ 650 mOsm/dm³; *a* = 1 → ≈ 0.65 cm³/min, ≈ 1000 mOsm/dm³. Urine osmolarity = (urea mmol + 2 × Na mmol + 0.2 mmol other solutes per min) ÷ urine volume.

**Conservation (tested).** For every substance: filtered = reabsorbed + in urine; blood leaving = entering − in urine; nothing is created except urea in the liver (the tracker starts at the renal artery, after urea is made).

**Concentration vs amount.** The tracker shows total amounts (mg per minute) and, separately, concentrations (g/dm³). Removing water raises urea *concentration* in the tubule without increasing the *amount* of urea. Some urea is reabsorbed, so not all filtered urea is excreted.

## 4. Homeostasis simulator (negative feedback)

State: body water *W* (dm³, normal 42) and total body solute *S* (mOsm, normal 42 × 287). Blood solute concentration *P* = *S*/*W* (mOsm/kg); normal range 280–295; “blood water concentration” is shown as the inverse (higher when *P* is lower).

* Inputs: drinking (cm³/min), food solute (0.65 mOsm/min).
* Uncontrolled losses: breathing (0.28 cm³/min at rest, up to 0.6 in exercise), sweat (0–25 cm³/min, set by temperature and exercise; contains ions at ≈ 100 mOsm/dm³ and a little urea).
* Controlled loss: urine from the shared renal model at the current ADH level.
* ADH: target *a** = clamp(0.75 + (*P* − 287)/4, 0, 1) when feedback is on (fixed at 0.75 when “feedback disabled”); *a* follows *a** with a 15-minute time constant (hormone release and breakdown take time).
* Time step 1 minute; water and solute are integrated exactly (tested: final = initial + inputs − outputs).
* Body cell volume (relative) = 287/*P* (cells gain water by osmosis when blood is more dilute, lose it when more concentrated).

Expected relationships (all tested): exercise or heat → *P* rises → ADH rises → permeability rises → urine volume falls and concentration rises → *P* falls back toward normal. Large drink → *P* falls → ADH falls → large volume of dilute urine. With feedback disabled the excess water is not removed (*P* stays low) and dehydration is not limited by the kidneys.

## 5. Dialysis model

Patient pool *V* = 40 dm³. For each solute, effective clearance *K* = Q_b (1 − e^(−KoA·area/Q_b)) × Q_d/(Q_d + 0.5 Q_b), with KoA ∝ membrane permeability for that solute (urea, glucose, Na⁺, K⁺ small → cross; protein and cells → 0). dC/dt = −K (C − C_dialysate)/V. Fresh dialysis fluid flows counter-current so the gradient is maintained; with “fluid not replaced”, dialysate urea rises and removal stops. Ultrafiltration (removing excess water) is a separate, pressure-driven setting, shown separately from diffusion. Fluid options: appropriate (glucose and ions at normal blood levels, no urea), no glucose, unsuitable ion concentrations, urea added.

## 6. Simplifications and known limitations

* Urea recycling, the counter-current multiplier, aldosterone, potassium/hydrogen secretion, and tubular secretion are omitted or optional enrichment.
* Water reabsorbed in the loop and DCT is fixed; only the collecting duct responds to ADH (in reality the late DCT/connecting tubule also responds).
* The loop of Henle visual shows a medullary gradient only as an optional, clearly labelled advanced overlay.
* Numbers are rounded typical values for a healthy adult; they vary between people, time of day and diet.

## 7. Misconceptions the design guards against

See [MISCONCEPTIONS.md](MISCONCEPTIONS.md) for the full register. Design decisions: the kidneys never “make urea” (urea particles enter in the renal artery); the filter is drawn as a size barrier, not a “useful/waste” sorter; ADH never moves water itself (water molecules move through aquaporins by osmosis; ADH binds on the blood side); dialysis fluid is drawn on the other side of the membrane, never mixing with blood.
