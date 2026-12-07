# AQA curriculum requirements matrix: Renal Expedition

This matrix is the authoritative development checklist. It was written **before** the educational content was built and was then updated during the internal audit (see [CURRICULUM_AUDIT.md](CURRICULUM_AUDIT.md)) so that every row names the real source file, activity identifier and assessment question.

## Specification source

| | |
|---|---|
| Document | AQA GCSE Biology (8461), “GCSE Biology Specification for first teaching in 2016” (web version of subject content; PDF dated 21 Sep 2015) |
| Pages consulted | `aqa.org.uk/subjects/biology/gcse/biology-8461/specification/subject-content/homeostasis-and-response` and `.../subject-content/cell-biology` |
| Date accessed | 6 December 2026 (both pages returned successfully) |
| Primary section | **4.5.3.3 Maintaining water and nitrogen balance in the body** (heading marked *biology only*) |
| Supporting sections | 4.5.1 Homeostasis; 4.5.3.1 Human endocrine system (pituitary); 4.1.3.1 Diffusion (urea); 4.1.3.2 Osmosis |
| Limitation | The fetch tool could quote only short extracts, so statements below are recorded as close paraphrases with the exact markers (HT only, biology only, MS 4a, WS 1.4, WS 1.5). Teachers should check wording against the AQA PDF. No statement has been invented. |

## Classification rules

* **Core** = examinable at Foundation and Higher Tier. **HT** = Higher Tier only (marked “(HT only)” by AQA). **Support** = supporting context or content examined in another section. **Beyond** = enrichment, never counted.
* **Biology only** is recorded separately from tier. All of 4.5.3.3 is Separate Biology content; it is examined at **both** tiers unless marked HT.
* AQA states that knowledge of other parts of the urinary system, the structure of the kidney and the structure of a nephron is **not required**. All nephron, kidney and urinary-tract names are therefore Support or Beyond, never Core.

## Compulsory requirements (4.5.3.3, Biology only)

| ID | Requirement (paraphrase) | Class | Coverage | Teaching: environment / hotspot / activity | Assessment evidence | Maths / WS | Completion criterion |
|---|---|---|---|---|---|---|---|
| R01 | Water leaves the body via the lungs when we breathe out | Core | Primary | `body` env, stop `b_water`; hotspot `h_lungs`; activity **Water balance board** (`waterBalance`, `src/ui/bodywater.js`) | `ur_q1`, `xa1`, `ft_water_q` | – | hotspot found + checkpoint 1 challenge |
| R02 | Water, ions and urea are lost from the skin in sweat | Core | Primary | `b_water`; hotspot `h_sweat`; Water balance board; homeostasis simulator scenarios `exercise`, `hot` | `ur_q1`, `xa2`, `ft_water_q` | – | as R01 |
| R03 | There is no control over water, ion or urea loss by the lungs or skin | Core | Primary | hotspot `h_nocontrol`; Water balance board feedback; simulator (sweat loss continues whatever ADH does) | `ur_q2`, `xa3`, `wb_q1` | – | as R01 |
| R04 | Excess water, ions and urea are removed via the kidneys in urine | Core | Primary | `b_kidneys` hotspot `h_kidneys`; `k_pelvis` / `b_urine` stops (hotspots `h_u_papilla`, `h_u_bladder`); substance tracker | `ur_q3`, `uf_q1`, `xa4` | – | checkpoint 1 + 7 challenges |
| R05 | If body cells gain or lose too much water by osmosis they do not function efficiently; explain the effect on cells of osmotic changes in body fluids | Core | Primary | **Body cells and osmosis** comparison (`osmosisCells`, `src/ui/bodywater.js`); hotspot `h_cells_osmo`; simulator cell-volume read-out | `ur_q4`, `ft_cells_q`, `oc_q1`, `xa5`, `xc1` | WS 1.2 (models) | field task `ft_cells` complete |
| R06 | (HT) Digestion of protein gives excess amino acids, which the liver deaminates to form ammonia | HT | Primary | `molecules` env stop `m_deam`; hotspot `h_deam`; deamination animation | `li_q1`, `xb1` | – | Higher pathway: hotspot + challenge |
| R07 | (HT) Ammonia is toxic so it is immediately converted to urea for safe excretion | HT | Primary | `m_urea`; hotspots `h_ammonia`, `h_urea_mol`; `b_liver` hotspot `h_liver` (urea carried in blood to kidneys) | `li_q2`, `xb2` | – | as R06 |
| R08 | Describe the function of the kidneys in maintaining the water balance of the body | Core | Primary | `k_cut` hotspot `h_k_function`; checkpoint 6 environment; simulator (Foundation view) | `ki_q1`, `ki_q2`, `ad_q5`, `sim_q3`, `xa6`, `x6_filt` | – | checkpoint 2 challenge |
| R09 | Kidneys produce urine by filtration of the blood | Core | Primary | `glomerulus` env (`g_cap`, `g_flow`); hotspots `h_g_pressure`, `h_g_small`, `h_g_big`, `h_g_notselect`; investigation **filtration** | `gl_q1`–`gl_q3`, `inv1_*`, `x6_filt` | WS 2.2, 3.5 | checkpoint 3 challenge + field task `ft_filter` |
| R10 | …and selective reabsorption of useful substances such as glucose, some ions and water | Core | Primary | `pct` env; hotspots `h_p_glucose`, `h_p_ions`, `h_p_water`, `h_p_return`; substance tracker; investigation **reabsorption** | `pc_q1`–`pc_q3`, `lo_q2`, `inv2_*`, `x6_filt` | – | checkpoint 4 challenge + field task `ft_reabsorb` |
| R11 | Translate tables and bar charts of glucose, ions and urea before and after filtration | Core | Primary | **Filtration data laboratory** (`datalab`, `src/ui/datalab.js`): table→bar chart, bar chart→table, comparisons, differences, % change | `dl_bar`, `dl_table`, `dl_q1`–`dl_q4`, `xb3`, `xb4` | **MS 4a**; MS 1a, 1c | data lab marked complete |
| R12 | (HT) ADH is released by the pituitary gland when the blood is too concentrated | HT | Primary | `body` stop `b_brain` hotspots `h_hypo`, `h_pit`; ADH flow-chart | `ad_q1`, `xb5`, `x6_adh` | – | Higher: checkpoint 6 challenge |
| R13 | (HT) ADH causes more water to be reabsorbed back into the blood from the kidney tubules | HT | Primary | `duct` env; hotspots `h_d_adh`, `h_d_water`; simulator; investigation **adh** | `ad_q2`, `inv3_*`, `xb6`, `x6_adh` | WS 3.5 | Higher: checkpoint 6 challenge + `ft_adh` |
| R14 | (HT) This is controlled by negative feedback | HT | Primary | **Homeostasis simulator** (`homeostasis`, `src/ui/simulator.js`) with feedback on/off; hotspot `h_d_feedback` | `ad_q3`, `sim_q1`, `sim_q2`, `xc2`, `x6_adh` | WS 1.2 | Higher: simulator task flag |
| R15 | (HT) Describe the effect of ADH on the permeability of the kidney tubules | HT | Primary | `duct` env permeability slider (aquaporin density); hotspot `h_d_perm` | `ad_q4`, `inv3_*`, `xb7` | – | Higher: `ft_adh` |
| R16 | People with kidney failure may be treated by organ transplant or kidney dialysis | Core | Primary | `clinic` env; hotspots `h_c_failure`, `h_c_transplant` | `cl_q1`, `xa7` | – | checkpoint 8 challenge |
| R17 | Know the basic principles of dialysis; describe how kidney dialysis works | Core | Primary | `dialyser` env; hotspots `h_dy_membrane`, `h_dy_urea`, `h_dy_fluid`, `h_dy_uf`, `h_dy_machine`; investigation **dialysis** | `cl_q2`, `cl_q3`, `inv4_*`, `xa8`, `x6_treat` | **WS 1.4** | `ft_dialysis` + investigation |
| R18 | Evaluate the advantages and disadvantages of treating organ failure by a mechanical device or by transplant | Core | Primary | **Treatment evaluation** case studies (`treatment`, `src/ui/treatment.js`); hotspot `h_c_compare` | `cl_q4`, `tr_q1`, `x6_treat` | **WS 1.5** | treatment evaluation complete |
| R19 | Structure of the kidney, nephron and other urinary system parts is **not required** | (rule) | – | All anatomy hotspots classified Support/Beyond; anatomy names never needed for marks. The only question naming tubule parts (`lo_q1`) is classed Support and labelled “names not required for GCSE”. | Automated test “anatomical names AQA says are not required are never classed Core or HT” (`tests/run.mjs`) | – | automated test |

## Supporting sections

| ID | Requirement | Spec | Class here | Coverage | Where used |
|---|---|---|---|---|---|
| S01 | Homeostasis regulates internal conditions for optimum function; receptors, coordination centres, effectors | 4.5.1 | Support | Allocated → **Neural**; Supporting here | hotspot `h_d_feedback`; simulator caption |
| S02 | The pituitary is a “master gland”; identify it on a diagram | 4.5.3.1 | Support | Allocated → **Neural**; Supporting here | hotspot `h_pit`; ADH map |
| S03 | Urea diffuses from cells into blood plasma for excretion by the kidney; diffusion | 4.1.3.1 | Support | Allocated → **Cellular**; Supporting here | `h_dy_urea`, dialysis investigation |
| S04 | Osmosis: water from dilute to concentrated solution through a partially permeable membrane | 4.1.3.2 | Support | Allocated → **Cellular**; Supporting here | body cells comparison, `h_p_water`, `h_d_water` |
| S05 | Blood plasma transports urea; red blood cells | 4.2.2.3 | Support | Allocated → **Bloodstream** | `h_g_big`, tracker |
| S06 | Proteases digest protein into amino acids | 4.2.2.1 | Support | Allocated → **Digestive** | `h_deam` |
| S07 | Immune system recognises foreign cells (transplant rejection, immunosuppressants) | 4.3.1.6 | Support | Allocated → **Immune** | `h_c_transplant`, treatment evaluation |
| S08 | Negative feedback in other hormone systems (thyroxine, adrenaline) | 4.5.3.7 (HT) | Support | Allocated → **Neural** | `h_d_feedback` |
| S09 | Excretion vs egestion | 4.2.2 / 4.5.3.3 | Support | Supporting (links to **Digestive**) | `h_u_bladder` |

Section numbers S05–S09 were taken from the specification's structure but their pages were not fetched in this session; they are context only and no assessment depends on them.

## Maths and Working Scientifically

| Code | Where it appears in 4.5.3.3 | Teaching | Assessment |
|---|---|---|---|
| MS 4a | Translate information between graphical and numeric form (tables ↔ bar charts of glucose, ions, urea) | Filtration data laboratory | `dl_bar`, `dl_table`, `xb3`, `xb4` |
| MS 1a, 1c | Supporting: ratios, fractions, percentages (data lab, dialysis URR) | Data lab, dialysis investigation | `dl_q2`, `dl_q3`, `inv4_urr`, `xb8` |
| WS 1.4 | Describe how kidney dialysis works | Dialyser environment, investigation 4 | `cl_q2`, `x6_treat` |
| WS 1.5 | Evaluate mechanical device vs transplant | Treatment evaluation | `tr_q1`, `x6_treat` |
| WS 2.2, 3.5, 3.7 (supporting) | Variables, patterns, anomalies, evaluating models | Investigations 1–5 | `inv1_*`, `inv3_*`, `inv5_*` |

The final, audited version of this matrix (with the result of each audit action) is in [CURRICULUM_AUDIT.md](CURRICULUM_AUDIT.md).
