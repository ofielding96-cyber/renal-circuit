# Renal Expedition 1.2: anatomical, molecular and visual refinement

This release refines 1.1. It is not a rebuild. No checkpoint, question, investigation, hotspot, curriculum classification, simulation rule or saved-progress key was added or removed. Saved progress from 1.1 loads unchanged; the storage namespace and keys are the same.

**How things were checked.** Two kinds of evidence are used, and they are reported separately:
* **Browser inspection.** Every stop was opened in headless Chromium using software WebGL (SwiftShader) at 1366 × 768, and the screenshots were inspected by eye.
* **Automated tests.** These check structure and text, not appearance.

Passing tests do not show that an image is anatomically accurate or looks good. **No school laptop or other physical device was used.**

Screenshots:
* `docs/screenshots/v1.2-before/`: all 31 stops and 6 interface states, taken from the 1.1 build before any change.
* `docs/screenshots/v1.2-after/`: the same views from the 1.2 build.
* `docs/screenshots/v1.2-after/low-graphics/`: four stops at Low quality.

Earlier sets are in `v1.0/` and `v1.1/`.

## 1. Initial inspection (before): defects found

All 31 stops were captured and viewed, and both pathways were followed. The blood/filtrate twin stops (p_lumen/p_capillary, l_desc/l_vessel, d_lumen/d_blood) are shown above. All 10 environments were covered.

| Stop(s) | Defect seen in the 1.1 build |
|---|---|
| m_deam | The urea scene, the mitochondria and their labels were visible behind the deamination scene. A loose H floated beside the NH₂ group, not bonded to it. The R group looked like an atom. |
| m_urea | No water among the products. Mitochondria were drawn the same size as molecules. |
| b_water | Gauges labelled breathing and sweating as “not controlled”. The osmosis red cells were tiny and their labels unreadable. |
| b_whole | Simplified torso; heart as a sphere; spine as a stack of cylinders; gut as a grey pipe. |
| k_cut, k_pelvis | Calyces were blobs. The pelvis and ureter did not join (a visible gap). Vessels crossed the pyramids. |
| d_papilla | Duct ended in a distorted torus. Urine particles drifted out into open tissue. |
| b_urine | Thin ureters; bladder a shapeless blob. |
| p_lumen | Microvilli were long, sparse rods. |
| p_capillary, d_blood | RBC mesh showed seams and a split rim (lathe geometry). Vessel lining looked like a textured tunnel with large dark nuclei. |
| l_bottom | **Red blood cells floated outside any vessel.** The vasa recta lay wholly in front of the section plane, so the vessel was clipped away and only its cells remained. |
| d_cell | Aquaporins sat **on top of** a single layer of spheres. There was no bilayer, no tails and no pores. |
| g_barrier | Basement membrane drawn as loose sticks. Foot processes were a row of separate cylinders hanging below a gap. |
| dy_membrane | Raw particle counts were shown with no link to the dialyser and no caveat about volume. Diffusion and ultrafiltration were not distinguished. |
| UI | Bright default scrollbars in panels. Large scale toasts that could not be dismissed. Several labels overlapped hotspots or were clipped by panels (m_deam legend, b_water gauge, d_cell legend). |

## 2. Assets reused from the sibling expeditions

Code was **adapted and copied** into Renal; there are **no runtime dependencies** on the other repositories.
* **Bloodstream (Circulatory system).**
  * The closed Evans–Fung red-blood-cell mesh (`parts.js → redBloodCellGeo`).
  * The anisotropic endothelial lining texture (`textures.js → liningTexture`).
* **Cells.** The phospholipid-bilayer construction (heads, two tails, two leaflets, holes for proteins), used in the aquaporin scene.
* **Digestive system.** Inspected for organ shapes. No code was copied; the stomach and colon were drawn afresh, using the same variable-radius tube approach.

## 3. Changes by area

### Whole body (`body.js`, `envctrl.js`)
* **Body shape.** Contoured torso, shoulders and neck (superellipse sections), arms and hands.
* **Spine and ribs.** An S-curved spine of waisted vertebral bodies, discs, and spinous and transverse processes. Curved ribs.
* **Organs.**
  * Cone-shaped lungs with a cardiac notch.
  * A heart with ventricles, atria and a pulmonary trunk, its apex to the left.
  * A wedge-shaped liver, a J-shaped stomach, a haustrated colon and a coiled small intestine.
* **Kidneys** stay posterior, with the right one lower.
* **Urinary tract.** Ureters are thicker muscular tubes entering the back of the bladder low down. The bladder is a domed muscular bag with a neck, partly filled with urine. The urethra leaves from the neck.
* **Views.** New “View: Front / Back” and “Show: Whole body / Urinary system only” controls. Isolation fades the other organs to 12 % opacity.
* **Water balance.**
  * **Gauges.** Relabelled “Water lost during breathing”, “Water lost through sweating (for temperature control)” and “Water loss regulated by the kidneys”.
  * **Explanation.** A panel text separates thermoregulation from osmoregulation.
  * **Osmosis cells.** Three red cells (swollen, normal biconcave, crenated) with water arrows and “no NET movement” in the balanced case. Labels are larger.

### Deamination and urea (`molecules.js`)
* **Separate scenes.** Each stop shows only its own scene; the other is hidden. There are no mitochondria in the molecular scene.
* **Amino acid.** The R group is a translucent side-chain blob labelled “R group (side chain)”. An atom colour legend is shown.
* **NH₃.** Three H atoms, each bonded to N, trigonal pyramidal with H–N–H = 106.8°. The third H visibly arrives and bonds, then the standard NH₃ model replaces the group. No H floats unbonded.
* **Urea scene.**
  * It shows “2 NH₃ + CO₂ → CO(NH₂)₂ (urea) + H₂O”.
  * Bent water (104.5°) appears with urea as a product.
  * “Atoms in = atoms out: 1 C · 2 O · 2 N · 6 H” is shown.
  * It is labelled a simplified overall reaction: “really several enzyme steps (the urea cycle) … Beyond GCSE”.

### Kidney cutaway (`kidney.js`)
* **Pyramids.** Domed, volumetric pyramids with striations converging on rounded papillae.
* **Collecting system.** One connected, cut-open surface:
  * a cup-shaped minor calyx around every papilla;
  * then two major calyces;
  * then a pelvis that narrows smoothly into the ureter, as a single surface with no gap.

  It lies in the cut face over the renal sinus fat, which now shows through a hole in the cortex face.
* **Urine.** Particles flow inside the channels only.
* **Vessels.** They leave the sinus between neighbouring papillae and run in the renal columns, arch along the pyramid bases (arcuate), and branch into the cortex. They no longer cross the pyramids.
* **Nephron note.** The “One nephron (drawn much thicker than real)” label is kept.

### Proximal tubule (`pct.js`)
* **Brush border.** Short (~1 µm), round-tipped microvilli stand on the apical membrane in a jittered grid.
* **Level of detail.** Spacing is fine near the camera (0.34 µm) and coarser further away (0.62 µm). On Low the spacing is 0.5 / 1.0 µm.
* **Counts.** About 34,000 instances on High and about 15,000 on Low, replacing 20,000 randomly placed rods.
* **Vessel lining.** Peritubular capillaries use the new endothelial lining.

### Loop of Henle (`loop.js`)
* **Vasa recta.** Now on the section plane, so it is cut open like the tubules and its red cells are always inside it. The l_vessel camera was moved to match.
* **Thick ascending limb.** Now labelled “ions pumped out – no water can leave”.
* **Unchanged.** The panel statement that the countercurrent mechanism is not simulated.

### Collecting duct (`duct.js`)
* **d_cell (enrichment, molecular).**
  * **Bilayer.** A phospholipid bilayer with teal heads on both leaflets and paired fatty-acid tails in the core.
  * **Aquaporins.** Tetramers that **span** the bilayer (each subunit is an hourglass barrel with its own pore). The lipids make way around each channel.
  * **Cross-section.** The front edge is cut, so one channel is seen in section with water in its pores.
  * **Water.** Molecules pass through a pore in single file.
  * **Spare channels.** Vesicles hold small spare tetramers.
  * **Labels.** A legend, and “Enrichment: molecular detail beyond GCSE”.
* **d_papilla.**
  * The torus was replaced by the duct opening, with a rounded lip, on the papilla surface. Openings of neighbouring ducts are shown.
  * A minor-calyx cup encloses the papilla, and urine drains into it; filtrate particles stop at the opening.
  * Capillaries no longer poke through the papilla.
* **Status label.** The ADH status now reads “… % of water channels in place (illustrative)”.

### Filtration barrier (`glomerulus.js`)
* **Basement membrane.** One continuous gel-like layer with a woven-fibre texture, touching the endothelium above and the foot processes below.
* **Foot processes.** They interdigitate: fingers alternate from the primary processes of two podocytes, with slits between them.
* **Camera.** Now looks from the filtrate side, as in an electron micrograph of podocytes.
* **Particles.** Large proteins are held at the top of the basement membrane. The “Simplified size model” note is kept.

### Dialysis membrane (`dialyser.js`)
New labels:
* “Close-up of the wall of ONE fibre: blood inside it, dialysis fluid outside (countercurrent)”.
* “Diffusion: urea moves from high to low concentration through the pores”.
* “Ultrafiltration (excess water pushed across by pressure) is NOT simulated here”.
* “Symbolic particles, not to scale. Counts are illustrative: concentration also depends on volume”.

The counter now reads “Urea particles shown – blood side / fluid side”. The camera was pulled back so all labels fit.

### Particles and cameras (`renalkit.js`)
* **Camera clearance.** Every flow particle shrinks smoothly to nothing as it nears the camera (clearance ≥ 3.2 × its size), so no particle can block the view.
* **RBCs.** All red cells use the closed Evans–Fung mesh.

### Interface (`dom.js`, `scale.js`, `style.css`)
* **Scrollbars.** Dark, thin scrollbars everywhere.
* **Toasts.**
  * Every toast has a labelled “×” dismiss button.
  * Scale-change toasts are smaller (`.toast.small`) and last 3.5 s instead of 5 s.
* **Hotspots.** Completed hotspots were already dimmed with “✓ Seen” in 1.1 and stay clickable.
* **Labels and hotspots moved to clear overlaps:**
  * the molecule legends;
  * the urea hotspot;
  * the d_cell legend and hotspot;
  * the b_water gauge hotspot;
  * the left-lung hotspot;
  * the d_papilla labels.

## 4. Visual acceptance checklist

“Browser” means that the 1.2 screenshot in `docs/screenshots/v1.2-after/` was inspected by eye. “Test” names an automated test.

| Criterion | Status | Evidence |
|---|---|---|
| No floating H in NH₃ | Met | Browser: stop_m_deam. Test: 4c “NH₃: … every H bonded” (3 bonds, 107 ± 2°, pyramidal). |
| Water shown among the urea products | Met | Browser: stop_m_urea. Tests: 4c atom conservation; AT-28 equation label with “+ H₂O”. |
| No pelvis–ureter gap | Met | Browser: stop_k_cut, stop_k_pelvis. Test: AT-31 (the pelvis surface continues into the ureter). |
| No urine particles escaping | Met at k_cut, d_papilla and b_urine | Browser: the flows end inside the channels and the calyx. |
| No RBCs outside vessels | Met at l_bottom, which had the defect | Browser: stop_l_bottom. The other RBC stops were viewed; no escape was seen. |
| No split or angular RBCs | Met | Test: 4c “mesh closed” (every edge shared by exactly two triangles; biconcave). Browser: l_vessel, p_capillary, d_blood. Seen edge-on, a cell reads as a smooth capsule; that is the true edge-on profile. |
| No aquaporins resting on top of the membrane | Met | Browser: stop_d_cell. Test: AT-29 (channel extends beyond both head layers; 4 subunits). |
| No long rod microvilli | Met | Browser: stop_p_lumen. Test: AT-30 (height ≤ 1.2 µm, capsule geometry, base on the membrane). |
| No distorted duct-end geometry | Met | Browser: stop_d_papilla. |
| No overlapping labels | Met in the stops listed in § 3 (Interface) | Browser. Labels are screen-size sprites, so at other window sizes some overlap may remain; it was not checked at every size. |
| No camera blocked by particles | Met by construction | Particles fade out within 3.2 × their size of the camera. Browser: no blocked stop was seen. |
| No clipped navigation | Met | Test: AT-21/AT-23 (no overlaps at six window sizes, also with large text and the dyslexia font). |
| No misleading scale | Met | The scale HUD and per-stop scale notes are unchanged from 1.1. New illustrative labels: “illustrative” ADH %, “Symbolic particles, not to scale”, “drawn much thicker than real”, “Enrichment”. |

## 5. Scientific corrections

1. NH₃ is trigonal pyramidal with three N–H bonds (H–N–H ≈ 107°), and deamination now forms it without an unbonded H.
2. The overall urea equation is balanced and includes water: 2 NH₃ + CO₂ → CO(NH₂)₂ + H₂O. It is described as simplified; the urea cycle is beyond GCSE.
3. The R group is a side chain (a group of atoms), not an atom.
4. Breathing and sweating are no longer called “not controlled”. Sweating is regulated for temperature (thermoregulation); the kidneys regulate water loss for water balance (osmoregulation).
5. Osmosis in red cells: there is no NET movement in a balanced solution; water moves in when the surroundings are dilute and out when they are concentrated.
6. The thick ascending limb is labelled as impermeable to water. The countercurrent mechanism is still stated as not simulated.
7. Aquaporins are integral membrane proteins that span the bilayer, with one pore per subunit; water moves through them passively. ADH acts from the blood side, which was unchanged.
8. Ducts open on the papilla into a minor calyx. The collecting system is one continuous pathway: calyces → pelvis → ureter.
9. In dialysis, urea crosses the membrane by diffusion, and ultrafiltration is a separate, pressure-driven process (not simulated). Particle counts do not by themselves give concentration.
10. The glomerular basement membrane is a continuous layer, and podocyte foot processes interdigitate.

## 6. Regression results

The following was run with `npm test -- --browser` in this container (Node + headless Chromium with SwiftShader):

**87 passed, 0 failed, 87 total.**

This is the 78 tests from 1.1, all still passing, plus 9 new ones:
* 4c-1 to 4c-4: NH₃ geometry, H₂O bend, atom conservation, and the closed biconcave RBC mesh.
* AT-28 to AT-32: scene separation, aquaporin spanning, PCT microvilli, kidney pelvis–ureter continuity, and dismissible scale toasts.

These tests check geometry, text and structure. They do **not** show that a scene looks right.

## 7. Performance

**How this was measured.**
* Headless Chromium using the **SwiftShader software renderer** (no GPU), at 1280×800.
* Each stop was given 3 s, and the mean frame rate over that time was recorded.
* The numbers are **only useful as a comparison between 1.1 and 1.2 on the same machine**.
* They are far below what a real GPU, including an integrated school-laptop GPU, would give. They are not a prediction for any device.
* No physical laptop or tablet was tested.

| Stop | 1.1 High fps | 1.2 High fps | 1.1 High triangles | 1.2 High triangles | 1.1 Low fps | 1.2 Low fps | 1.2 Low triangles |
|---|---|---|---|---|---|---|---|
| b_whole | 16.1 | 17.9 | 375k | 217k | 23.6 | 25.4 | 110k |
| m_deam | 29.2 | 49.2 | 79k | 5k | 54.1 | 51.9 | 6k |
| k_cut | 18.1 | 15.0 | 112k | 85k | 22.3 | 18.0 | 53k |
| n_overview | 14.9 | 17.8 | 283k | 136k | 24.7 | 26.8 | 80k |
| g_cap | 6.5 | 6.3 | 465k | 294k | 14.1 | 14.1 | 121k |
| g_barrier | 21.3 | 21.7 | 366k | 238k | 31.6 | 30.1 | 117k |
| p_lumen | 2.9 | 2.5 | 461k | 1,055k | 7.2 | 5.3 | 381k |
| p_cell | 2.7 | 2.4 | 461k | 1,055k | 5.9 | 5.5 | 381k |
| l_bottom | 8.5 | 7.0 | 113k | 69k | 15.3 | 14.7 | 30k |
| d_lumen | 4.9 | 4.5 | 101k | 82k | 9.3 | 8.4 | 42k |
| d_cell | 6.7 | 5.1 | 435k | 562k | 10.0 | 9.6 | 213k |
| c_machine | 10.3 | 11.6 | 151k | 63k | 14.1 | 14.2 | 63k |
| dy_fibres | 8.7 | 8.3 | 227k | 99k | 12.5 | 12.4 | 48k |

**Observations**

* **Triangle counts.** Most scenes draw fewer triangles than in 1.1.
  * The exceptions are p_lumen and p_cell, which share one environment, and d_cell.
  * In p_lumen and p_cell the cost is the instanced microvillus brush border (about 34k microvilli on High).
  * In d_cell the cost is the new lipid bilayer.
* **First measurements of 1.2.** The first runs of these scenes were 2.07M triangles (p_lumen) and 0.98M (d_cell).
  * The microvillus and lipid geometry was then simplified:
    * the microvillus capsule went from 60 to 30 triangles;
    * the lipid heads became lower-poly spheres;
    * the lipid tails became open-ended cylinders.
  * This gave the figures above.
  * Screenshots taken after the change showed no visible difference at the camera distance used.
* **p_lumen is still the heaviest scene.**
  * Under SwiftShader it runs about 15–25 % slower than in 1.1.
  * Its frame rate is fill-rate-bound in software rendering, so the triangle count alone does not explain it.
  * The Low preset roughly halves the microvillus density.
* **No new expensive effects.** No post-processing, shadows or extra lights were added.
* **Noise.** Differences of about ±2 fps between runs are noise.

## 8. Limitations and work not done in 1.2

* **Glomerulus (g_flow, g_cap).**
  * The tuft and the podocyte bodies around the capillaries were not rebuilt.
  * The tuft is still the 1.1 coiled-capillary knot. It is not a branching tree from the afferent arteriole.
  * The podocytes are small bodies on the capillaries, without primary or foot processes at that scale. Those processes appear only in the barrier close-up.
* **Nephron overview (n_overview, n_dct).** The tubule path, convolution and backdrop are as in 1.1. The DCT reaches the collecting duct, but the junction was not rebuilt.
* **PCT cut-open view (p_cell).** The cut face is still a painted section (nuclei, basal mitochondria, brush border) on a plane, not volumetric cells. Reabsorbed particles still follow straight-line paths through the section.
* **Collecting-duct cut-away (d_lumen).** The layout is as in 1.1, apart from the illustrative-% label.
* **Lighting and materials.** These were not retuned globally. Expensive effects (shadows, screen-space effects) were deliberately not added.
* **Rendering.** All screenshots and measurements used software WebGL. Colours and frame rates on real GPUs will differ. **No school laptop or other physical device was used.**
* **Labels.** These are screen-size sprites. They were checked at 1366 × 768 only, so overlaps at other sizes are possible.
* **Reference images.** The supplied reference images were used only to judge proportions and arrangement. None is embedded or traced.
