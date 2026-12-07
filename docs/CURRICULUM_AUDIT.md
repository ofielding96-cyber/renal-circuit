# Curriculum audit: Renal Expedition 1.0

**Scope.** AQA GCSE Biology (8461) section **4.5.3.3 Maintaining water and nitrogen balance in the body** (Biology only), plus the supporting sections listed in [CURRICULUM_MATRIX.md](CURRICULUM_MATRIX.md). The specification was checked on AQA's website on **6 December 2026**.

**Method.**
1. The matrix was written before any content was built.
2. When the build was complete, every requirement row was checked against the source:
   * hotspots and their classifications (`src/content/hotspots.js`, `curriculum.js`);
   * checkpoint challenges and exam practice (`questions.js`);
   * field tasks, investigations, the data lab, the simulator and the treatment tool (`src/ui/`);
   * expedition and mission definitions;
   * progress and badge rules.
3. Each finding was given one action: **KEEP**, **ADAPT**, **RECLASSIFY**, **CORRECT**, **ADD** or **REMOVE**.
4. The automated tests (section 3 of `tests/run.mjs`) turn the most important rules into checks that run on every build.

**Who audited.** The developer carried out this audit. It has **not** been reviewed by AQA, an examiner or an independent subject specialist.

## 1. Base code inherited from Cellular Expedition

Renal Expedition reuses the engine of the Cellular Expedition: navigation, hotspot layer, quiz engine, journal, report and settings. Everything inherited was reviewed.

| # | Item | Action | Result |
|---|---|---|---|
| B1 | Navigation, hotspot layer, accessible modals, settings, read-aloud, dyslexia support, journal shell, report/certificate shell | KEEP | Unchanged behaviour; text and titles made renal |
| B2 | Scale HUD and size comparison | ADAPT | New levels (room → body → organ → tissue → cell → molecular); the comparison is now a powers-of-ten ladder of 13 renal items; specimen inspector has 8 renal specimens |
| B3 | Cellular “stations” menu | REMOVE | Replaced by the route map (`M`) and the checkpoint panel; test checks that no `btn-stations` / stations code remains |
| B4 | Cellular vocabulary flag `VOCAB_BIO` | REMOVE | Replaced by `vocabBio()` in `curriculum.js`, derived from the per-term class |
| B5 | Digestive-era substance tracker | ADAPT (rewritten) | New tracker driven by the shared renal model, with amount ⇄ concentration toggle and a visible conservation check |
| B6 | Cellular investigations, field tasks, questions, hotspots | REMOVE | All renal content written new |
| B7 | Progress weights and pathway logic (Foundation / Higher / Advanced) | KEEP | Pathway rules unchanged; badges rewritten for renal |

## 2. Findings in the renal content

| # | Finding | Action | Fix |
|---|---|---|---|
| F1 | AQA says knowledge of the structure of the kidney, the nephron and other parts of the urinary system is **not required**, but the expedition travels through these structures and names them, so pupils could think the names are examinable. | RECLASSIFY | Every anatomical name is Support or Beyond (`ANATOMY_NOT_REQUIRED` list). The one question that asks for tubule part order (`lo_q1`) is Support and its prompt says “names not required for GCSE”. Automated test added. |
| F2 | Deamination, ammonia, urea formation, ADH, the pituitary and negative feedback are **HT only** in 4.5.3.3 | RECLASSIFY | Tagged HT on hotspots, vocabulary and questions; HT items do not count on the Foundation pathway; the Hormone Investigator badge has a Foundation alternative. Test added. |
| F3 | Water loss from lungs and skin and the lack of control over it are core, but were only in hotspot text | ADD | Water balance board (all three days must be balanced), field task `ft_water`, questions `ur_q2`, `xa3`, `wb_q1` |
| F4 | “Explain the effect on cells of osmotic changes in body fluids” had no activity | ADD | “Body cells and osmosis” tool (red blood cell and tissue cells in three fluids), field task `ft_cells`, `oc_q1`, `xc1` |
| F5 | MS 4a (tables ↔ bar charts) was not assessed in both directions | ADD | Filtration data lab: table → bar chart (`dl_bar`), bar chart → table (`dl_table`), four data questions, plus `xb3`, `xb4` |
| F6 | WS 1.5 (evaluate a mechanical device against a transplant) needed more than recall | ADD | Treatment evaluation: evidence card sort, three fictional cases with written justifications, `tr_q1`, `x6_treat` |
| F7 | Negative feedback was described but not demonstrated | ADD | Homeostasis simulator with feedback on/off, six scenarios, three charts and a table view; the end-of-run note explains the honest model result that kidneys reduce losses but cannot replace water |
| F8 | Investigations could be mistaken for required practicals | CORRECT | Every investigation shows “Virtual investigation … NOT an AQA required practical (this topic has none)”; the menu says the same; test checks every occurrence of “required practical” in the source is negated |
| F9 | Excretion and egestion appear in 4.5.3.3 context but egestion belongs to the digestive system (4.2.2) | RECLASSIFY | `uf_q2` and the excretion/egestion card are Support (link to Digestive) |
| F10 | Matrix referenced hotspot ids `h_dy_counter` and `h_u_excretion` and stop `u_pelvis`, which do not exist | CORRECT | Matrix now names `h_dy_uf`, `h_dy_machine`, `h_u_bladder`, `h_u_papilla` and stop `k_pelvis`. Test now checks that every id in the matrix exists. |
| F11 | Matrix named a non-existent file `src/ui/bodycells.js` | CORRECT | Now `src/ui/bodywater.js` |
| F12 | Matrix did not list several assessment ids (`wb_q1`, `oc_q1`, `sim_q3`, `ki_q2`, `ad_q5`, `lo_q2`) | CORRECT | Added to rows R03, R05, R08, R10 |
| F13 | Seven glossary terms longer than 7 letters had no syllable split for dyslexia support (concentrated, concentration, evaluate, pressure, receptor, rejection, respiration) | ADD | Syllable splits added; test added |
| F14 | Urea animation briefly showed reactants overlapping the product, which looked like a molecule with two oxygens | CORRECT | Reactants now disappear before the urea molecule appears (scientific QA, found from screenshot review) |
| F15 | Dialysis fluid must contain glucose and ions at blood concentrations and no urea – the reason is core (WS 1.4) | KEEP + ADD | Dialyser fluid choices (appropriate / no glucose / too little sodium / urea added) and investigation 4 show each consequence from the shared model |
| F16 | Hotspot count is 51, one above the brief's “about 40–50” | KEEP | Every hotspot carries a classified objective; no core content was duplicated. Documented here and in the QA summary. |
| F17 | Overall AO balance by marks is 38 / 45 / 17 (AO1 / AO2 / AO3), AQA weighting is 40 / 40 / 20 | KEEP (noted) | AO3 is concentrated in investigations, data lab, treatment evaluation and `x6_treat`; recorded in LIMITATIONS |

## 3. Result per requirement

All 18 compulsory requirements (R01–R18) and the “not required” rule (R19) in the matrix are **covered**, each with:
* a teaching activity;
* at least one assessment item;
* a completion criterion.

No requirement is marked partial. The supporting rows S01–S09 are context only, and no score depends on them. Their section numbers S05–S09 were not re-fetched from AQA in this session (see matrix note).

## 4. Cross-expedition allocation

The Biology Expeditions series allocates each specification point to **one** expedition as its primary home. The others may use it as supporting context but do not re-teach it as new content.

The Cellular rows below were checked against the Cellular source in this session. The Bloodstream, Digestive, Immune and Neural rows record the intended allocation; the code of those apps was **not** inspected in this audit.

| Specification point | Primary expedition | How Renal uses it | Class in Renal |
|---|---|---|---|
| 4.5.3.3 Water and nitrogen balance (whole section) | **Renal** | Primary content | Core / HT, Biology only |
| 4.1.3.1 Diffusion (urea from cells to plasma; dialysis) | Cellular | Dialysis membrane, urea leaving the liver | Support |
| 4.1.3.2 Osmosis | Cellular | Water following solute in the tubule; body cells in different fluids; ADH | Support (the *effect on body cells* is Core in 4.5.3.3) |
| 4.1.3.3 Active transport | Cellular | Glucose and ion reabsorption needs energy (investigation 2) | Support |
| 4.2.2.3 Blood (plasma transports urea; red blood cells) | Bloodstream | Tracker contents; cells and proteins stay in the blood | Support |
| 4.2.2.1 / 4.2.2 Digestion of protein; egestion | Digestive | Source of excess amino acids; excretion vs egestion | Support |
| 4.3.1.6 Immune response (rejection) | Immune (planned) | Transplant rejection and immunosuppressants | Support |
| 4.5.1 Homeostasis; 4.5.3.1 Pituitary; 4.5.3.7 other negative feedback | Neural / Hormonal (planned) | Pituitary releases ADH; negative feedback principle | Support (ADH-specific feedback is HT in 4.5.3.3) |

## 5. What remains unverified

* Wording was checked against short extracts of AQA's web pages, not the full PDF. Teachers should compare it with the PDF.
* Mark schemes and level descriptors are written in AQA style for this app. They are not AQA material and have not been trialled with pupils.
* No independent subject specialist has reviewed this audit.
