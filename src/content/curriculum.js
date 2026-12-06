// Curriculum classification for AQA GCSE Biology 8461, section 4.5.3.3 Maintaining water and nitrogen balance in the body.
// This file is the single source for what is compulsory GCSE content, what is Higher Tier only, what is supporting
// context and what is enrichment. Completion, scores, badges and the coverage matrix all read from it.
//
// Classes (Biology Expeditions framework):
//   core    – GCSE Core: examinable for Foundation AND Higher Tier
//   ht      – GCSE Higher Tier only
//   support – Supporting scientific context: helps understanding, or is examined in another AQA section; not required here
//   beyond  – Beyond GCSE enrichment: never counted towards GCSE completion or scores
// "bio" (Biology only) is SEPARATE from tier. ALL of 4.5.3.3 is Separate Biology content (not in Combined Science), and it is
// examined at BOTH tiers unless a statement is marked (HT only).
//
// Higher Tier only statements in 4.5.3.3: deamination of excess amino acids to ammonia and its conversion to urea; ADH released
// by the pituitary when the blood is too concentrated, causing more water to be reabsorbed (negative feedback); the effect of
// ADH on the permeability of the kidney tubules.
// AQA states that knowledge of other parts of the urinary system, the structure of the kidney and the structure of a nephron
// is NOT required – so every anatomical name here is support or beyond (tested in tests/run.mjs).

export const CLS = {
  core: { label: 'GCSE Core', short: 'Core', desc: 'Examinable for Foundation and Higher Tier.' },
  ht: { label: 'GCSE Higher Tier only', short: 'Higher Tier', desc: 'Examinable for Higher Tier only.' },
  support: { label: 'Supporting scientific context', short: 'Context', desc: 'Helps you understand the GCSE content, or is examined in another topic. Not required here.' },
  beyond: { label: 'Beyond GCSE', short: 'Beyond GCSE', desc: 'Enrichment. Never needed for GCSE marks.' }
};

/** Curriculum pathways. Independent of expedition LENGTH (Express / Core / Full) and of topic missions. */
export const PATHWAYS = {
  foundation: { id: 'foundation', name: 'GCSE Foundation', counts: ['core'], desc: 'Everything examined at Foundation Tier: water loss, osmosis and body cells, filtration and selective reabsorption, the kidneys and water balance, dialysis and transplants. Higher Tier-only items (urea formation and ADH) are shown but optional.' },
  higher: { id: 'higher', name: 'GCSE Higher', counts: ['core', 'ht'], desc: 'Everything at Foundation Tier plus the Higher Tier content: deamination and urea formation, ADH, its effect on tubule permeability, and negative feedback.' },
  advanced: { id: 'advanced', name: 'Advanced Exploration', counts: ['core', 'ht'], enrichment: true, desc: 'The GCSE Higher content, plus a tracker for Beyond GCSE enrichment (nephron anatomy, the loop of Henle gradient, aquaporins, ultrafiltration). Enrichment never changes your GCSE percentage or scores.' }
};
export const PATHWAY_IDS = ['foundation', 'higher', 'advanced'];
export const pathwayOf = (d) => PATHWAYS[d && d.pathway] || PATHWAYS.higher;

// ------------------------------------------------------------------------------------------------ hotspots
// spec: main specification reference. obj: the learning objectives on the card, each [class, text].
// A hotspot counts towards GCSE completion if ANY of its objectives is in the pathway's counted classes.
const S = (spec, obj, bio = true) => ({ spec, obj, bio });
export const HOTSPOT_CLASS = {
  // 1. urinary system and liver
  h_kidneys: S('4.5.3.3', [['core', 'Excess water, ions and urea are removed via the kidneys in the urine'], ['support', 'Position of the kidneys in the body (structure not required)']]),
  h_tract: S('4.5.3.3', [['support', 'Ureters, bladder and urethra: knowledge of other parts of the urinary system is not required']]),
  h_liver: S('4.5.3.3', [['ht', 'Urea is made in the liver from excess amino acids'], ['core', 'Urea is carried in the blood and removed by the kidneys in urine']]),
  h_deam: S('4.5.3.3', [['ht', 'Digestion of proteins produces excess amino acids, which are deaminated in the liver to form ammonia'], ['support', 'Proteases digest proteins to amino acids (4.2.2.1)']]),
  h_ammonia: S('4.5.3.3', [['ht', 'Ammonia is toxic, so it is immediately converted to urea for safe excretion']]),
  h_urea_mol: S('4.5.3.3', [['ht', 'Ammonia is converted to urea, which is excreted'], ['support', 'Urea diffuses from cells into the blood plasma (4.1.3.1)'], ['beyond', 'The ornithine cycle']]),
  h_lungs: S('4.5.3.3', [['core', 'Water leaves the body via the lungs during exhalation']]),
  h_sweat: S('4.5.3.3', [['core', 'Water, ions and urea are lost from the skin in sweat']]),
  h_nocontrol: S('4.5.3.3', [['core', 'There is no control over water, ion or urea loss by the lungs or skin'], ['core', 'Excess water, ions and urea are removed via the kidneys in the urine']]),
  h_cells_osmo: S('4.5.3.3', [['core', 'If body cells lose or gain too much water by osmosis they do not function efficiently'], ['support', 'Osmosis (4.1.3.2)']]),
  // 2. kidney
  h_renal_artery: S('4.5.3.3', [['core', 'Blood leaving the kidneys has had excess water, ions and urea removed'], ['support', 'The names renal artery and renal vein']]),
  h_k_function: S('4.5.3.3', [['core', 'The kidneys produce urine by filtration of the blood and selective reabsorption of useful substances such as glucose, some ions and water'], ['core', 'The function of the kidneys in maintaining the water balance of the body']]),
  h_k_regions: S('4.5.3.3', [['beyond', 'Cortex, medulla, pyramids and renal pelvis (structure of the kidney is not required)']]),
  h_k_nephron: S('4.5.3.3', [['core', 'Most of the filtered water and useful substances are reabsorbed'], ['support', 'The name nephron (structure of a nephron is not required)']]),
  h_n_route: S('4.5.3.3', [['core', 'Filtration happens first; useful substances are then reabsorbed and what remains is urine'], ['beyond', 'Names of the nephron regions: Bowman’s capsule, PCT, loop of Henle, DCT']]),
  h_n_blood: S('4.5.3.3', [['core', 'Reabsorbed substances return to the blood'], ['beyond', 'Afferent and efferent arterioles; peritubular capillaries']]),
  // 3. filtration
  h_g_pressure: S('4.5.3.3', [['core', 'Kidneys filter the blood: water and small molecules are squeezed out'], ['beyond', 'Glomerular pressures and net filtration pressure']]),
  h_g_big: S('4.5.3.3', [['core', 'Blood cells and large proteins are not filtered; they stay in the blood'], ['support', 'Red blood cells and plasma (4.2.2.3)']]),
  h_g_small: S('4.5.3.3', [['core', 'Water, glucose, urea and ions are filtered out of the blood']]),
  h_g_notselect: S('4.5.3.3', [['core', 'Useful substances are filtered too, so they must be selectively reabsorbed']]),
  h_g_barrier: S('4.5.3.3', [['support', 'The filter separates molecules by size'], ['beyond', 'Fenestrae, glomerular basement membrane, podocytes']]),
  h_g_podo: S('4.5.3.3', [['support', 'Protein in urine can indicate a damaged filter'], ['beyond', 'Podocytes and filtration slits']]),
  // 4. reabsorption
  h_p_glucose: S('4.5.3.3', [['core', 'All of the glucose is selectively reabsorbed (normally)'], ['support', 'Active transport needs energy from respiration (4.1.3.3)'], ['beyond', 'Sodium–glucose co-transport']]),
  h_p_ions: S('4.5.3.3', [['core', 'Some ions are reabsorbed; excess ions are removed in urine']]),
  h_p_water: S('4.5.3.3', [['core', 'Water is selectively reabsorbed'], ['support', 'Water moves by osmosis (4.1.3.2)']]),
  h_p_urea: S('4.5.3.3', [['core', 'Interpret data on urea before and after filtration: urea concentration rises as water is reabsorbed (MS 4a)']]),
  h_p_microvilli: S('4.5.3.3', [['support', 'Exchange surfaces have a large surface area (4.1.3.1)'], ['beyond', 'The brush border']]),
  h_p_mito: S('4.5.3.3', [['support', 'Mitochondria release energy for active transport (4.1.1.2, 4.1.3.3)']]),
  h_p_return: S('4.5.3.3', [['core', 'Useful substances are reabsorbed back into the blood']]),
  // 5. loop
  h_l_loop: S('4.5.3.3', [['core', 'More water and ions are reabsorbed as filtrate passes along the kidney tubules'], ['beyond', 'The name loop of Henle']]),
  h_l_gradient: S('4.5.3.3', [['beyond', 'Countercurrent multiplication and the medullary concentration gradient']]),
  h_l_vasa: S('4.5.3.3', [['support', 'Reabsorbed water returns to the circulation'], ['beyond', 'The vasa recta']]),
  h_n_dct: S('4.5.3.3', [['support', 'Order of the tubule: loop → distal tubule → collecting duct'], ['beyond', 'Distal convoluted tubule']]),
  // 6. ADH
  h_d_water: S('4.5.3.3', [['core', 'The kidneys maintain water balance by changing how much water is reabsorbed: concentrated or dilute urine']]),
  h_d_perm: S('4.5.3.3', [['ht', 'ADH increases the permeability of the kidney tubules to water'], ['support', 'Water moves by osmosis (4.1.3.2)']]),
  h_d_aqp: S('4.5.3.3', [['beyond', 'Aquaporins, vesicles and the cellular mechanism of ADH']]),
  h_d_adh: S('4.5.3.3', [['ht', 'ADH causes more water to be reabsorbed back into the blood from the kidney tubules'], ['support', 'Hormones travel in the blood to target organs (4.5.3.1)']]),
  h_hypo: S('4.5.3.3', [['ht', 'ADH is released when the blood is too concentrated'], ['support', 'Receptors and coordination centres in homeostasis (4.5.1)'], ['beyond', 'The hypothalamus and osmoreceptors']]),
  h_pit: S('4.5.3.3', [['ht', 'The pituitary gland releases ADH into the blood'], ['support', 'The pituitary as the “master gland” (4.5.3.1)']]),
  h_d_feedback: S('4.5.3.3', [['ht', 'Water level is controlled by negative feedback'], ['support', 'Homeostasis keeps internal conditions within limits (4.5.1)']]),
  // 7. urine
  h_u_papilla: S('4.5.3.3', [['core', 'Urine contains excess water, ions and urea; not normally glucose, cells or much protein']]),
  h_k_pelvis: S('4.5.3.3', [['beyond', 'Renal pelvis (structure of the kidney is not required)']]),
  h_u_bladder: S('4.5.3.3', [['support', 'Excretion (waste made by the body) is different from egestion (4.2.2)'], ['support', 'Ureters, bladder, urethra (not required)']]),
  // 8. treatment
  h_c_failure: S('4.5.3.3', [['core', 'People with kidney failure may be treated by organ transplant or by kidney dialysis']]),
  h_dy_machine: S('4.5.3.3 WS 1.4', [['core', 'Basic principles of dialysis: blood passes through a machine and back to the body']]),
  h_dy_membrane: S('4.5.3.3 WS 1.4', [['core', 'Dialysis: a partially permeable membrane separates blood from dialysis fluid; cells and proteins stay in the blood'], ['beyond', 'Hollow-fibre dialyser design; countercurrent flow']]),
  h_dy_urea: S('4.5.3.3 WS 1.4', [['core', 'Urea diffuses from the blood into dialysis fluid down a concentration gradient'], ['support', 'Diffusion (4.1.3.1)']]),
  h_dy_fluid: S('4.5.3.3 WS 1.4', [['core', 'Dialysis fluid contains normal concentrations of glucose and ions and no urea, so only waste and excess are removed']]),
  h_dy_uf: S('4.5.3.3 WS 1.4', [['core', 'Dialysis removes excess water'], ['beyond', 'Ultrafiltration by pressure; peritoneal dialysis']]),
  h_c_transplant: S('4.5.3.3 WS 1.5', [['core', 'A donor kidney can replace failed kidneys; rejection is a risk'], ['support', 'Immune response and immunosuppressant drugs (4.3.1.6)']]),
  h_c_compare: S('4.5.3.3 WS 1.5', [['core', 'Evaluate the advantages and disadvantages of dialysis (a mechanical device) and transplant']])
};
export const hotspotClasses = (id) => new Set((HOTSPOT_CLASS[id]?.obj || []).map(o => o[0]));
/** true if the hotspot carries knowledge the pathway counts (any objective) */
export const hotspotRequired = (id, pw) => [...hotspotClasses(id)].some(c => pw.counts.includes(c));
/** true if the hotspot carries only enrichment / context */
export const hotspotOptional = (id) => ![...hotspotClasses(id)].some(c => c === 'core' || c === 'ht');
/** highest-priority class on the card (for its badge) */
export const hotspotMainClass = (id) => { const c = hotspotClasses(id); return c.has('core') ? 'core' : c.has('ht') ? 'ht' : c.has('support') ? 'support' : 'beyond'; };

// ------------------------------------------------------------------------------------------------ questions
// spec reference for every assessment item; tier 'H' = Higher Tier only; bio = Biology only; cls 'beyond' never counts.
const Q = (spec, extra = {}) => ({ spec, tier: 'FH', cls: 'core', bio: spec.startsWith('4.5.3.3'), ...extra });
const H = (spec, extra = {}) => Q(spec, { tier: 'H', ...extra });
export const QUESTION_META = {
  // checkpoint challenges
  ur_q1: Q('4.5.3.3'), ur_q2: Q('4.5.3.3'), ur_q3: Q('4.5.3.3'), ur_q4: Q('4.5.3.3'),
  li_q1: H('4.5.3.3'), li_q2: H('4.5.3.3'),
  ki_q1: Q('4.5.3.3'), ki_q2: Q('4.5.3.3'),
  gl_q1: Q('4.5.3.3'), gl_q2: Q('4.5.3.3'), gl_q3: Q('4.5.3.3'),
  pc_q1: Q('4.5.3.3'), pc_q2: Q('4.5.3.3 MS 1c'), pc_q3: Q('4.5.3.3'),
  lo_q1: Q('4.5.3.3', { cls: 'support' }), lo_q2: Q('4.5.3.3'),
  ad_q1: H('4.5.3.3'), ad_q2: H('4.5.3.3'), ad_q3: H('4.5.3.3'), ad_q4: H('4.5.3.3'), ad_q5: Q('4.5.3.3'),
  uf_q1: Q('4.5.3.3'), uf_q2: Q('4.2.2', { cls: 'support', bio: false }),
  cl_q1: Q('4.5.3.3'), cl_q2: Q('4.5.3.3 WS 1.4'), cl_q3: Q('4.5.3.3 WS 1.4'), cl_q4: Q('4.5.3.3 WS 1.5'),
  // tools
  tr_q1: Q('4.5.3.3 WS 1.5'),
  sim_q1: H('4.5.3.3'), sim_q2: H('4.5.3.3'), sim_q3: Q('4.5.3.3'),
  dl_bar: Q('4.5.3.3 MS 4a'), dl_table: Q('4.5.3.3 MS 4a'), dl_q1: Q('4.5.3.3 MS 4a'), dl_q2: Q('4.5.3.3 MS 1c'), dl_q3: Q('4.5.3.3 MS 1c'), dl_q4: Q('4.5.3.3 MS 4a'),
  wb_q1: Q('4.5.3.3'), oc_q1: Q('4.5.3.3'),
  // exam practice
  xa1: Q('4.5.3.3'), xa2: Q('4.5.3.3'), xa3: Q('4.5.3.3'), xa4: Q('4.5.3.3'), xa5: Q('4.5.3.3'), xa6: Q('4.5.3.3'), xa7: Q('4.5.3.3'), xa8: Q('4.5.3.3 WS 1.4'),
  xb1: H('4.5.3.3'), xb2: H('4.5.3.3'), xb3: Q('4.5.3.3 MS 4a'), xb4: Q('4.5.3.3 MS 4a'), xb5: H('4.5.3.3'), xb6: H('4.5.3.3'), xb7: H('4.5.3.3'), xb8: Q('4.5.3.3 MS 1c'),
  xc1: Q('4.5.3.3'), xc2: H('4.5.3.3'), xc3: Q('4.5.3.3 WS 1.4'),
  x6_filt: Q('4.5.3.3'), x6_adh: H('4.5.3.3'), x6_treat: Q('4.5.3.3 WS 1.4, 1.5')
};
// investigation items take their investigation's spec
const INV_SPEC = { inv1: Q('4.5.3.3 WS 2.2, 3.5'), inv2: Q('4.5.3.3'), inv3: H('4.5.3.3 WS 3.5'), inv4: Q('4.5.3.3 WS 1.4, MS 1c'), inv5: Q('4.5.3.3 MS 4a, WS 3.5') };
// a few investigation items are skill practice beyond the specification wording, or core within the HT investigation
const INV_OVERRIDE = { inv1_nfp: Q('4.5.3.3', { cls: 'support' }), inv3_volume: Q('4.5.3.3'), inv5_adh: H('4.5.3.3 MS 4a') };

/** classification of an assessment item; questions without an entry (e.g. hotspot quick checks) take their hotspot's class */
export function qMeta(q) {
  const id = q.id || '';
  if (QUESTION_META[id]) return QUESTION_META[id];
  if (INV_OVERRIDE[id]) return INV_OVERRIDE[id];
  const inv = id.match(/^(inv\d)_/); if (inv && INV_SPEC[inv[1]]) return INV_SPEC[inv[1]];
  if (id.endsWith('_q')) {
    const base = id.slice(0, -2), hs = HOTSPOT_CLASS[base];
    if (hs) { const c = hotspotMainClass(base); return { spec: hs.spec, tier: c === 'ht' ? 'H' : 'FH', cls: c === 'ht' ? 'core' : c, bio: hs.bio }; }
    if (base.startsWith('ft_')) return FIELD_TASK_META[base] || Q('4.5.3.3');
  }
  return Q('4.5.3.3');
}
const FIELD_TASK_META = { ft_water: Q('4.5.3.3'), ft_cells: Q('4.5.3.3'), ft_filter: Q('4.5.3.3'), ft_reabsorb: Q('4.5.3.3'), ft_adh: H('4.5.3.3'), ft_dialysis: Q('4.5.3.3 WS 1.4') };
/** does this question count towards completion and scores on this pathway? */
export const questionCounts = (q, pw) => { const m = qMeta(q); if (m.cls === 'beyond') return false; if (m.tier === 'H' && !pw.counts.includes('ht')) return false; return true; };

// ------------------------------------------------------------------------------------------------ vocabulary
// Every term in the vocabulary list is classified. Default: core.
export const VOCAB_CLASS = {
  ammonia: 'ht', deamination: 'ht', 'amino acid': 'ht', ADH: 'ht', adh: 'ht', 'pituitary gland': 'ht', 'negative feedback': 'ht', permeability: 'ht', hormone: 'support', 'target organ': 'support',
  ureter: 'support', bladder: 'support', urethra: 'support', nephron: 'support', 'renal artery': 'support', 'renal vein': 'support', liver: 'support', protein: 'support',
  'red blood cell': 'support', 'plasma protein': 'support', plasma: 'support', capillary: 'support', 'active transport': 'support', mitochondria: 'support', respiration: 'support',
  'surface area': 'support', 'exchange surface': 'support', 'tissue fluid': 'support', receptor: 'support', homeostasis: 'support', 'blood pressure': 'support', rejection: 'support',
  immunosuppressant: 'support', donor: 'support', egestion: 'support', 'water vapour': 'support', exhale: 'support', toxic: 'support', 'concentration gradient': 'support', diffusion: 'support',
  osmosis: 'support', 'partially permeable': 'support', 'partially permeable membrane': 'support', evaluate: 'support', vesicle: 'beyond',
  glomerulus: 'beyond', 'loop of Henle': 'beyond', 'collecting duct': 'beyond', tubule: 'support', 'Bowman’s capsule': 'beyond', cortex: 'beyond', medulla: 'beyond', 'renal pelvis': 'beyond',
  fenestrae: 'beyond', 'basement membrane': 'beyond', podocyte: 'beyond', microvilli: 'beyond', aquaporin: 'beyond', hypothalamus: 'beyond', ultrafiltration: 'beyond'
};
export const vocabClass = (term) => VOCAB_CLASS[term] || VOCAB_CLASS[term.toLowerCase()] || 'core';
/** every 4.5.3.3 term is Biology only (Separate Biology); supporting terms from other sections are not */
export const vocabBio = (term) => ['core', 'ht'].includes(vocabClass(term));

/** anatomical names that AQA says are NOT required – tested to be never classified core/ht and never needed for marks */
export const ANATOMY_NOT_REQUIRED = ['nephron', 'glomerulus', 'Bowman’s capsule', 'loop of Henle', 'collecting duct', 'cortex', 'medulla', 'renal pelvis', 'ureter', 'bladder', 'urethra', 'renal artery', 'renal vein'];
