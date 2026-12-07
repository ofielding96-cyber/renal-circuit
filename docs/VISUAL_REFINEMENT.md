# Visual refinement report: Renal Expedition 1.1

## 1. Comparative visual review (before)

**Method.** I loaded the live Bloodstream (`Circulatory-system-`), Digestive (`Digestive-system`) and Cellular (`cells`) expeditions from GitHub Pages in headless Chromium at 1280 × 800 with software WebGL, and stepped through the first five stops of each. I captured Renal 1.0 at 16 representative stops covering all ten environments, at 820 × 1100, and in low graphics. These are the “before” images in [`screenshots/before/`](screenshots/before/). I compared the images side by side.

**Limitation.** All rendering was software WebGL (SwiftShader). Colours and frame rate on real GPUs will differ. No real device was used.

### What the series standard looks like

* **One right-hand panel at most.** Bloodstream has the circulation map. Digestive has a compact *nutrient tracker* of five labelled bars with a one-line note each, about 420 px tall, and its route map collapses to a small chip. Cellular has one controls panel. The 3D view keeps the centre and most of the right half of the screen.
* **Textured tissue walls.** The vein, atrium, oesophagus and stomach use procedural cellular textures, with gentle mottling and visible cell outlines. Surfaces read as living tissue, not as flat plastic.
* **Few, small labels.** Hotspot markers are small rings. Name tags appear only for new or nearby hotspots. There are no large floating text banners in the scene.
* **Restrained particles.** Blood cells and molecules are sparse enough that the anatomy stays readable.
* **Cameras frame one structure.** Examples are the valve in the atrium and the lumen of the oesophagus, at a distance that shows its shape.

### Where Renal 1.0 fell below that standard

| Area | Finding in Renal 1.0 | Severity |
|---|---|---|
| Screen space | Two stacked right-hand panels: the substance tracker, about 520 px tall, plus Controls. Together with the left checkpoint panel, the scale HUD and a three-row navbar, they left a central strip of only about 600 × 560 px at 1280 × 800. | High |
| Substance tracker | A dense 3-column table of absolute amounts was the default. The filtrate column was clipped on the right (“In filtrat…”). There was no at-a-glance picture of what changes along the nephron. | High |
| Kidney cutaway | Flat, layered planes for the cortex and pyramids. The pelvis was a flat beige blob. Medulla striations were painted lines. The highlighted nephron was a yellow wire floating in front of the section. | High |
| Nephron overview | Rigid, plumbing-like tubes. The cortex and medulla were flat translucent slabs. Labels overlapped and were clipped (“Efferent arterio…”). | Medium |
| Glomerulus | Three long, parallel tubes with ring-shaped “podocytes”. It did not read as a rounded tuft and there was no Bowman's capsule around it. The internal view had red blood cells filling the screen and dense dark speckle. | **High (priority)** |
| Filtration barrier | Box tiles, a translucent slab and capsule “sausages”. Labels were clipped at the panel edge. It was hard to see which way filtration went. | High |
| Proximal tubule | The lumen view was a radial forest of large isolated spikes with oversized particles. The cut-open cell view used box-shaped cells and a large floating “FILTRATE (lumen)” banner. | High |
| Loop of Henle | A huge blue water particle filled the view. Large overlapping banners read “…ending lim…”. | High |
| Collecting duct | Grey slab cells with purple rings. A giant banner “FILTRATE (collecting duct)” covered the centre. Water was hard to see against the clutter. | High |
| Dialyser | A grey radial streak tunnel. It did not look like a bundle of hollow fibres, and the blood and fluid compartments were not visible. | High |
| Lighting | Mostly acceptable, but surfaces were uniformly lit with little depth. Some scenes were dark and murky (nephron, loop). | Medium |
| Labels | 3D text sprites were drawn at a fixed world size, so they became enormous when the camera was close. | High |

Sections 2–6 below record the changes made and the results after them.

## 2. Interface changes

All existing tools, questions, investigations, hotspots and curriculum classifications remain. No feature was removed. Where something moved, the old route still works or a clearly labelled new one replaces it.

| Change | Before | After |
|---|---|---|
| Layout model | Each panel had its own absolute position and its own media queries. Several conflicting rules existed for `#panel-left`, `#tracker`, `#env-ctrl`, `#scale-hud` and `#navbar`, and a JavaScript `fitLayout()` resized them. | Two flex columns, `#hud-left` (checkpoint panel + scale HUD) and `#hud-right` (tracker + controls), sized by CSS variables (`--col-l`, `--col-r`, `--top-h`, `--nav-h`). The navbar height is measured by a `ResizeObserver`, so the columns never run under it. `fitLayout()` was removed. |
| Navbar | Three rows at 1280 px wide; the stop title wrapped. | One row: stop name plus “Stop X of 31”. The Next button reads “Next ▶” and names the next stop in its `aria-label` and tooltip. The switch button reads “⇄ Filtrate/Blood” with a full `aria-label`. |
| Scale HUD | Always fully open. | The step buttons always show. The longer “how big is this?” content opens with a ▸ toggle (`aria-expanded`), and the choice is remembered. |
| Controls panel | Explanatory notes sat between the controls. A duplicate blood ⇄ filtrate switch. | The notes are in a collapsed “About this model” section. The duplicate switch was removed; the switch is still in the navbar and the checkpoint panel. |
| Focus mode (new) | — | `◧` button in the top bar or the **V** key. It hides the side columns and keeps the top bar, navbar and hotspots. A visible “◧ Show panels” button restores them, and the setting is remembered. |
| Highlight a substance (new) | — | A small “Highlight” menu in the controls panel, shown wherever the scene has more than one kind of particle. Every other particle type fades to 10 % opacity, so the chosen substance can be followed. “All particles” restores them. |
| Stylesheet | 794 lines with many rules inherited from the earlier expeditions. | `scripts/css-audit.mjs` lists rules whose selectors only use classes or ids that appear nowhere in `src/` or `index.html`. Dynamically built class names (`obj-*`, `tr-*`, `path-dot`, `blood`, `filtrate`) are whitelisted. 221 unused rules or selectors were removed after checking that list; a re-run reports 0. An automated test now keeps it at 0. |

**Viewports checked.** The checked sizes were 1920 × 1080, 1600 × 900, 1366 × 768, 1280 × 800, 1024 × 768 and 820 × 1100. At 1366 × 768 and 1024 × 768 the check also ran with large text and the dyslexia font. AT-23 checks every size automatically: no fixed panels overlap each other, the top bar or the navbar, and nothing is off-screen. I confirmed that the check can fail by widening the left column on purpose; it then reported three overlaps. Screenshots are in `screenshots/after/viewport-*` and `screenshots/after/narrow-820x1100/`.

## 3. Substance tracker

The compact view is now the default. Every number still comes from `trackerData()`, which calls the shared model, `kidneyMinute()` in `src/sim/renal.js`. No separate values were invented for the bars.

* **Bars.** Water, glucose, urea and ions each have a bar for **the share of the amount of that substance filtered at the glomerulus that is still in the filtrate**. The denominator is stated on screen: “each bar has its own 100 %”. The bars are `role="meter"` elements, and their `aria-valuetext` and tooltip give the amount, for example “x of y cm³ filtered”.
  * The bars start at 100 % in the capsule.
  * At normal ADH, water ends at about 0.8 % of the filtered amount, glucose at 0 %, urea at 46 % and ions at about 0.6 %.
  * At the artery stage nothing has been filtered yet, so the bars are replaced by a sentence saying so.
* **Retention.** “Kept in the blood: Red blood cells 100 % / Large proteins 100 %” shows what is not filtered.
* **Detail.** “Details ▾” opens the full 1.0 table: amount and concentration views, notes and the conservation check (“✓ conserved” is also shown in the compact footer). The panel can still be collapsed to its title bar.
* **Tests.** A Node test checks the bars against the model at every stage. AT-24 checks the bars, the stated denominator, the retention line, the detail toggle and the collapse in the browser. AT-06, the 1.0 amounts and concentration test, still passes unchanged.

## 4. Environments

The labels are now drawn at a constant size on screen (`labelSprite`: no size attenuation, depth-tested), so they no longer swell when the camera is close. Most labels appear only at the stop that explains them. A procedural cell-sheet texture (`cellSheetTexture`: Worley cells with nuclei, plus a matching bump map) replaced flat colours on tissue surfaces.

| Environment | What changed |
|---|---|
| Kidney cutaway | Volumetric half-kidney with a bevelled capsule rim, speckled cortex, raised and bevelled pyramids with striations, renal columns, papillae draining into minor calyces, then major calyces, then a funnel-shaped pelvis, then the ureter. Artery and vein with branches. The highlighted nephron has an outline, not a glow. |
| Nephron | One continuous, opaque, textured tubule: capsule, PCT, descending limb, loop, ascending limb, passing its own glomerulus, DCT, collecting duct. Its depth layers keep it from intersecting the blood vessels: capillary networks behind and in front, vasa recta beside the loop. A real cortex (granular) and medulla (striated) backdrop sits above and below y = 0. The glomerulus is a small rounded tuft inside an opaque, cut-open capsule. |
| Glomerulus (priority) | A rounded tuft of capillary loops, as one continuous path from the afferent arteriole through the loops to the efferent arteriole, which is narrower. It has a mesangium, podocytes on the loops, and a Bowman's capsule with outer and inner layers, cut open to show the capsular space. A urinary pole leads to the PCT. Filtrate particles move tuft → capsular space → PCT, and their rate follows the pressure slider; at 45 mmHg they stop. There is an external view (`g_cap`) and an internal capillary view (`g_flow`): smaller, fewer red cells, with fenestrae shown as relief, not black holes. |
| Filtration barrier | Three distinct layers: endothelium with circular pores, a basement membrane of fibres, and interdigitating podocyte foot processes with slits. Numbered labels, a “Direction of filtration” arrow and the label “Simplified size model: real filtration also depends on charge and shape”. Particles pass pore → membrane → slit and never through a foot. Proteins bounce back. |
| Proximal tubule | Continuous epithelium with a lumen, apical brush border (up to 20 000 instanced microvilli; 6 000 on Low), cells with nuclei and basal mitochondria on the cut face, a basement membrane, tissue fluid and two capillaries. Movers go lumen → cell → capillary in front of the cut face. Labels appear only at the cut-open stop. |
| Loop of Henle | A thin descending limb (flat cells) and a thick ascending limb (cuboidal cells), clearly different. Beside them run the collecting duct and the vasa recta, with neighbouring loops behind (the striped medulla). Near halves are cut away at the hairpin stop. The optional gradient overlay has a legend saying “Colour shows a known result: the mechanism is NOT simulated”, and the controls note says the same. |
| Collecting duct (flagship) | Textured duct with a cut face, aquaporins on the wall and along the cut edge, and ADH bound on the blood side. Water movers pass through channels to the capillary. A small status label reads “ADH {level}: X % of water channels in place · urine Y cm³/min”. Fewer, smaller particles. In the molecular close-up, lipid heads are carved away around the channels so the channels can be seen. |
| Dialyser | A cut-open cartridge: casing, end caps with red blood headers, red blood tubing, yellow dialysis-fluid ports, and a hexagonally packed bundle of hollow fibres lined red inside. Blood flows inside the fibres one way and the fluid flows between them the other way, with arrows and labels. |
| Clinic | The dialysis machine was a plain box. It now has a rounded housing on a wheeled base, a front panel with the blood pump and indicator lights, a tilted screen unit, and a pole with fluid bags. |
| Lighting | Per-environment hemisphere, key and fill values were tuned. Fog density was lowered where it was hiding structures (glomerulus, dialyser 0.0022). |

## 5. Performance and level of detail

Low, High and Automatic quality are kept. With Automatic, the existing low-frame-rate prompt offers Low. V1.1 adds two changes:
* on Low, bump maps are dropped from every material (colour textures stay);
* full-screen backdrops use a plain Lambert material instead of the mottled tissue shader.

**Measurements.**
* **Setup.** Headless Chromium with **SwiftShader software WebGL**, at 1280 × 800 in this container. Each figure is the mean frame rate over 3 s after arriving at the stop.
* **1.0 figures.** The same script was run against the 1.0 build from a git worktree, just before the last optimisation pass.
* **Interpretation.** Software rendering is far slower than any real GPU, so treat these as *relative* numbers only. **No real device was tested.**

| Stop | 1.0 High fps | 1.1 High fps | 1.0 Low fps | 1.1 Low fps | 1.1 triangles (High) |
|---|---|---|---|---|---|
| b_whole | 15.7 | 16.7 | 24.7 | 26.6 | 375 k |
| m_deam | 25.9 | 27.4 | 53.3 | 59.3 | 79 k |
| k_cut | 20.7 | 19.3 | 28.2 | 25.4 | 112 k |
| n_overview | 17.4 | 14.9 | 27.4 | 19.7 | 283 k |
| g_cap | 5.8 | 5.1 | 9.5 | 14.2 | 465 k |
| g_barrier | 23.5 | 23.7 | 32.5 | 35.0 | 366 k |
| p_cell | 2.1 | 2.8 | 2.9 | 6.1 | 461 k |
| l_bottom | 18.1 | 8.0 | 26.8 | 13.7 | 113 k |
| d_lumen | 3.0 | 4.7 | 4.6 | 6.5 | 101 k |
| d_cell | 8.3 | 6.6 | 16.8 | 10.9 | 435 k |
| c_machine | 11.4 | 11.5 | 14.0 | 13.8 | 151 k |
| dy_fibres | 1.2 | 8.7 | 3.4 | 12.8 | 227 k |

Where the 1.1 figures were re-measured after the optimisation pass, the later figure is shown.

* **Faster.** The dialyser, PCT and collecting-duct lumen are faster than in 1.0.
* **Slower.** The hairpin stop (`l_bottom`), the nephron overview and the duct close-up are slower under software rendering.
  * The cause is many more textured, lit surfaces on screen. Profiling showed no single object dominating.
  * On Low, `l_bottom` recovers to 13.7 fps.
  * This is recorded as a limitation.

## 6. After screenshots and inspection

All 31 stops were captured at 1280 × 800 into [`screenshots/after/`](screenshots/after/), along with:
* the tracker compact, collapsed and expanded;
* focus mode;
* large text and the dyslexia font;
* substance highlighting;
* four further viewports;
* 820 × 1100;
* Low quality.

I inspected every image; contact sheets were used for the full set. The capture script, `tests/visual/shots.mjs`, reported no console errors in any run. Automated tests do not establish visual quality. These judgements are mine, from the images.

**Remaining visual issues seen in the after images:**
* Some long 3D labels are partly clipped by a side panel or the screen edge at 1280 × 800:
  * “One nephron (drawn much thicker than real)” at `k_nephrons`;
  * “Blood in (afferent arteriole)” at `g_cap`.
* At `d_papilla` the cut duct end reads as an open cylinder rather than a papilla opening.
* The “Highlight” menu also appears in the body and clinic scenes, which have only a few kinds of particle.
* When the tracker detail is open, the column scrolls; the stage heading can scroll out of view.
* The barrier's filtrate “blob” under the podocytes is schematic.
