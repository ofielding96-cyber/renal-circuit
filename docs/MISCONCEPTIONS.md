# Misconception register

Every hotspot card carries one targeted misconception, shown to the pupil as “Common misconception” and used to write the wrong-answer feedback of its quick check. The register below is **generated from the source** by `node scripts/gen-docs.mjs`, so it always matches the app.

Totals: **51** hotspot misconceptions, **14** “common errors that lose marks” in the three 6-mark mark schemes, and **10** cross-cutting misconceptions tackled by activities (section A).

## A. Cross-cutting misconceptions and where they are tackled

| ID | Misconception | Correct idea | Where it is tackled | Class |
|---|---|---|---|---|
| M-A1 | ADH “pumps” or “absorbs” water | ADH changes the permeability of the collecting duct; water moves by osmosis. | Duct env text, ADH slider read-out, `x6_adh` mark scheme, `ad_q2` | HT |
| M-A2 | The kidneys make urea | Urea is made in the liver; the kidneys remove it. | `h_liver`, `xb1`, `x6_filt` misconceptions | HT/Core |
| M-A3 | Filtration is selective / only waste is filtered | Filtration is by size; glucose and useful ions are filtered and then selectively reabsorbed. | `h_g_notselect`, tracker “capsule” insight, investigation 1, `gl_q3` | Core |
| M-A4 | Urea is “removed” from the filtrate as it flows | The AMOUNT of urea stays almost the same; its CONCENTRATION rises because water is reabsorbed. | Tracker amount ⇄ concentration toggle, `pc_q3` | Core |
| M-A5 | Dialysis fluid contains no glucose / no ions | It contains glucose and ions at normal blood concentrations so they are not lost. | Dialyser fluid choices, investigation 4, `xa8`, `cl_q3` | Core |
| M-A6 | Feedback “turns the body back” instantly / the kidneys can replace lost water | The kidneys can only reduce water loss; drinking replaces water. Negative feedback reverses a change gradually. | Homeostasis simulator end notes (dehydration scenarios), `sim_q2`, `x6_adh` | HT |
| M-A7 | Osmosis is the movement of salt / solute | Osmosis is the net movement of WATER through a partially permeable membrane. | “Body cells and osmosis” tool, `oc_q1` | Core |
| M-A8 | Excretion and egestion are the same | Excretion removes waste made by cells (urea); egestion removes undigested food. | `h_u_bladder`, `uf_q2` | Support (4.2.2 link) |
| M-A9 | A transplant is always better than dialysis | The best treatment depends on the patient (fitness for surgery, donor match, preferences). | Treatment evaluation case studies, `tr_q1`, `x6_treat` | Core (WS 1.5) |
| M-A10 | A bigger bar always means a bigger amount (reading concentration charts) | A bar chart of CONCENTRATION shows how much per dm³, not the total amount. | Data lab questions, tracker toggle | Core (MS 4a) |

## B. Hotspot misconceptions (one per card)

| # | Hotspot | Checkpoint / stop | Class | Misconception and correction (as shown in the app) |
|---|---|---|---|---|
| 1 | `h_kidneys` The kidneys | 1. The urinary system and liver | core | “The kidneys get rid of all the water and salt.” They remove only the EXCESS – the amount the body does not need – and keep the rest in the blood. |
| 2 | `h_tract` Ureters, bladder and urethra | 1. The urinary system and liver | support | “The bladder makes urine.” The bladder only stores urine; urine is made in the kidneys. |
| 3 | `h_liver` The liver makes urea | 1. The liver: where urea is made | core | “The kidneys make urea.” Urea is made in the LIVER. The kidneys only remove it from the blood. |
| 4 | `h_deam` Deamination of excess amino acids | 1. Inside a liver cell: deamination | ht | “Deamination makes urea directly.” Deamination first forms ammonia; the ammonia is then converted into urea. |
| 5 | `h_ammonia` Ammonia is toxic | 1. Inside a liver cell: deamination | ht | “Ammonia is carried to the kidneys and removed.” In humans ammonia is converted to urea straight away, in the liver. |
| 6 | `h_urea_mol` A urea molecule | 1. Ammonia becomes urea | ht | “Urea is made from glucose.” The nitrogen in urea comes from amino acids (protein), not from carbohydrates. |
| 7 | `h_lungs` Water lost by breathing out | 1. Water in, water out | core | “We only lose water when we urinate or sweat.” Every breath out carries water vapour – roughly 300–400 cm³ a day. |
| 8 | `h_sweat` Sweat: water, ions and urea | 1. Water in, water out | core | “Sweat is just water.” Sweat also contains ions (salt) and a little urea – that is why it tastes salty. |
| 9 | `h_nocontrol` Losses we cannot control | 1. Water in, water out | core | “The body sweats less when it is short of water.” Sweating is controlled by temperature, not by water balance; the kidneys make up the difference. |
| 10 | `h_cells_osmo` Body cells and osmosis | 1. Water in, water out | core | “Water moves towards the cell that needs it.” Water moves by osmosis from a dilute solution to a more concentrated one, through a partially permeable membrane – the cell does not choose. |
| 11 | `h_renal_artery` Blood in, blood out | 2. Blood arrives at the kidneys | core | “The renal vein carries urine.” Veins carry blood. Urine leaves the kidney in the ureter. |
| 12 | `h_k_function` What a kidney does | 2. Inside the kidney: cutaway | core | “The kidney only filters out the waste.” It first filters out almost everything small (useful or not), then takes back what the body needs. |
| 13 | `h_k_regions` Cortex, medulla and pyramids | 2. Inside the kidney: cutaway | beyond | “You need to learn all the parts of the kidney for GCSE.” AQA says the structure of the kidney is not required – focus on what the kidney does. |
| 14 | `h_k_nephron` Nephrons: the filtering units | 2. Millions of nephrons | core | “Urine is just filtered blood.” 180 litres are filtered each day, but most is taken back; urine is what is LEFT. |
| 15 | `h_n_route` The filtrate pathway | 2. One nephron: the whole journey | core | “The loop of Henle empties straight into the collecting duct.” The loop leads into the distal tubule, which then joins a collecting duct. |
| 16 | `h_n_blood` The blood pathway | 2. One nephron: the whole journey | core | “Blood flows through the tubule.” Only the filtered liquid enters the tubule; blood cells stay in the blood vessels. |
| 17 | `h_g_pressure` Filtration under pressure | 3. Inside a glomerular capillary | core | “Substances are pumped out by the kidney cells.” Filtration is driven by blood pressure; it needs no pumping by the filter itself. |
| 18 | `h_g_big` What stays in the blood | 3. Inside a glomerular capillary | core | “Some red blood cells leak into the filtrate.” In a healthy kidney, cells cannot pass – blood in urine is a sign that something is wrong. |
| 19 | `h_g_small` What gets through | 3. Filtration into the capsule | core | “Only waste substances are filtered.” Useful glucose and ions are filtered just as easily as urea. |
| 20 | `h_g_notselect` The filter cannot choose | 3. Filtration into the capsule | core | “The glomerulus filters out only the waste.” It cannot recognise waste. Selection happens later, by reabsorption. |
| 21 | `h_g_barrier` The filtration barrier | 3. The filtration barrier (close-up) | support | “The barrier has a sorting system for useful molecules.” Its pores and slits separate by size (and charge) – nothing more. |
| 22 | `h_g_podo` Podocytes and filtration slits | 3. The filtration barrier (close-up) | support | “Protein in urine is normal.” A large amount of protein in urine usually means the filter is damaged. |
| 23 | `h_p_glucose` All the glucose is reabsorbed | 4. Inside the tubule: reabsorption | core | “Glucose isn’t filtered.” It is filtered – then reabsorbed. If blood glucose is very high (untreated diabetes), there is too much to reabsorb and some appears in urine. |
| 24 | `h_p_ions` Some ions are reabsorbed | 4. Inside the tubule: reabsorption | core | “All the salt is removed in urine.” Most ions are reabsorbed; only the excess is excreted. |
| 25 | `h_p_water` Water follows by osmosis | 4. Inside the tubule: reabsorption | core | “Water is pumped back by active transport.” Water always moves by osmosis. Energy is used to move solutes; water follows them. |
| 26 | `h_p_urea` Urea: amount and concentration | 4. Inside the tubule: reabsorption | core | “Urea is added to the filtrate here, which is why urine has more urea.” Urea becomes more concentrated because water is removed, not because urea is added. |
| 27 | `h_p_microvilli` Microvilli: a huge surface area | 4. A tubule cell, cut open | support | “Microvilli are tiny hairs that sweep the filtrate along.” They do not move; they increase surface area. |
| 28 | `h_p_mito` Many mitochondria | 4. A tubule cell, cut open | support | “Every reabsorbed substance uses ATP.” Active transport of solutes does; water moves by osmosis and some urea by diffusion, without energy. |
| 29 | `h_p_return` Back into the blood | 4. Back into the blood | core | “Reabsorbed substances are stored in the kidney.” They go straight back into the blood. |
| 30 | `h_l_loop` The loop of Henle | 5. Down into the medulla | core | “The loop of Henle makes urine concentrated on its own.” It sets up the conditions; the collecting duct (with ADH) decides how much water is actually reabsorbed. |
| 31 | `h_l_gradient` The concentration gradient (advanced) | 5. The hairpin bend | beyond | “Countercurrent multiplication is on the GCSE exam.” It is beyond GCSE – enjoy it as enrichment. |
| 32 | `h_l_vasa` Capillaries beside the loop | 5. Blood vessels beside the loop | support | “Water reabsorbed in the kidney stays in the kidney.” It is carried away in the blood. |
| 33 | `h_n_dct` Distal tubule and collecting duct | 5. The distal tubule joins a collecting duct | support | “Each nephron has its own ureter.” Many nephrons drain into each collecting duct, and collecting ducts drain into the renal pelvis. |
| 34 | `h_d_water` Controlling water: the collecting duct | 6. Inside the collecting duct | core | “The kidneys control water by changing how much is filtered.” Filtration stays about the same; it is REABSORPTION that changes. |
| 35 | `h_d_perm` ADH changes permeability | 6. Inside the collecting duct | ht | “ADH pumps water out of the tubule.” ADH only changes permeability. Water moves by osmosis, down a water concentration gradient. |
| 36 | `h_d_aqp` Aquaporins: water channels (advanced) | 6. Water channels close-up | beyond | “Aquaporins push water through.” They are open channels; water still moves by osmosis. |
| 37 | `h_d_adh` ADH arrives in the blood | 6. ADH arrives in the blood | ht | “ADH enters the urine to absorb water.” ADH acts on the tubule cells from the blood side; it does not soak up water. |
| 38 | `h_hypo` Detecting blood concentration | 6. Brain, pituitary and ADH | ht | “The kidneys decide how much ADH to make.” The brain detects blood concentration and the pituitary releases ADH; the kidneys respond. |
| 39 | `h_pit` The pituitary gland releases ADH | 6. Brain, pituitary and ADH | ht | “ADH is released when we drink lots of water.” Drinking lots of water makes the blood DILUTE, so LESS ADH is released. |
| 40 | `h_d_feedback` Negative feedback | 6. Brain, pituitary and ADH | ht | “Negative feedback means something bad.” “Negative” means the response works AGAINST the change, bringing conditions back towards normal. |
| 41 | `h_u_papilla` What is in urine? | 7. Urine leaves the collecting duct | core | “Urine never contains any glucose or protein molecules.” Traces can occur; it is LARGE amounts that are not normal. |
| 42 | `h_k_pelvis` The renal pelvis | 7. The renal pelvis | beyond | “The pelvis is a bone.” The renal pelvis is a collecting space inside the kidney (the pelvis in the skeleton is a different structure with the same Latin root, meaning “basin”). |
| 43 | `h_u_bladder` Excretion, not egestion | 7. Ureter, bladder and urethra | support | “Excretion and egestion mean the same thing.” Faeces are egested; urea and CO₂ are excreted. |
| 44 | `h_c_failure` When kidneys fail | 8. The kidney treatment clinic | core | “Kidney failure only affects urine.” It affects the whole body: urea, water and ion levels in the blood all go out of balance. |
| 45 | `h_dy_machine` The dialysis machine | 8. The dialysis machine | core | “Blood is washed in the dialysis fluid.” Blood never mixes with the fluid; they are separated by a membrane. |
| 46 | `h_dy_membrane` Inside the dialyser | 8. Inside the dialyser | core | “Dialysis filters out the blood cells.” Cells and proteins are too big to cross the membrane and stay in the blood. |
| 47 | `h_dy_urea` Urea diffuses out | 8. Across the dialysis membrane | core | “The machine pumps urea out of the blood.” Urea diffuses; the machine only keeps the fluid flowing so the gradient is maintained. |
| 48 | `h_dy_fluid` Getting the fluid right | 8. Across the dialysis membrane | core | “Dialysis fluid is just water.” Pure water would remove glucose and ions too – and could cause osmotic damage to blood cells. |
| 49 | `h_dy_uf` Removing excess water | 8. Across the dialysis membrane | core | “All the substances in dialysis move by osmosis.” Urea and ions move by diffusion; excess water is mainly removed by pressure. |
| 50 | `h_c_transplant` A kidney transplant | 8. A kidney transplant | core | “A transplant is a permanent cure.” Many transplanted kidneys work for 10–20 years or more, but rejection can happen and medication is needed for life. |
| 51 | `h_c_compare` Dialysis or transplant? | 8. A kidney transplant | core | “One treatment is always best.” The best choice depends on the patient: donor availability, their health and their circumstances. |

## C. 6-mark questions: common errors that lose marks

**`x6_filt`**

* Saying the kidney filters out “only the waste” – the filter cannot tell waste from useful substances.
* Saying glucose is “not filtered” – it IS filtered and then all reabsorbed.
* Saying the kidney MAKES urea – it is made in the liver.
* Saying water is pumped / actively transported – water moves by osmosis.

**`x6_adh`**

* Saying ADH “absorbs water” or “pumps water” – ADH changes permeability; water moves by osmosis.
* Saying the kidneys release ADH – it is the pituitary gland.
* Saying “less sweat is produced” – the body does not control sweating for water balance.
* Describing negative feedback as “bad” – it means the response reverses the change.
* Saying ADH increases filtration.

**`x6_treat`**

* Saying dialysis fluid is “pure water” – it contains glucose and ions at normal blood concentrations.
* Saying urea is pumped out – it diffuses down a concentration gradient.
* Saying a transplant has “no disadvantages” or is a permanent cure.
* Listing points without a conclusion – “evaluate” needs a judgement.
* Saying blood cells are filtered out in dialysis.

