// Expedition route. Every stop is a viewpoint in an environment.
// level: biological scale shown (room / body / organ / tissue / cell / molecular).
// path: which compartment the pupil is following – 'blood', 'filtrate' (filtrate or urine) or null.
// twin: the stop on the OTHER pathway at the same place (used by “Switch pathway”).
export const STOPS = [
  { id: 'b_whole', env: 'body', name: 'The urinary system and liver', level: 'body', subject: 'renal', path: 'blood' },
  { id: 'b_liver', env: 'body', name: 'The liver: where urea is made', level: 'body', subject: 'renal', path: 'blood' },
  { id: 'm_deam', env: 'molecules', name: 'Inside a liver cell: deamination', level: 'molecular', subject: 'renal', path: null },
  { id: 'm_urea', env: 'molecules', name: 'Ammonia becomes urea', level: 'molecular', subject: 'renal', path: null },
  { id: 'b_water', env: 'body', name: 'Water in, water out', level: 'body', subject: 'renal', path: null },
  { id: 'b_kidneys', env: 'body', name: 'Blood arrives at the kidneys', level: 'body', subject: 'renal', path: 'blood' },
  { id: 'k_cut', env: 'kidney', name: 'Inside the kidney: cutaway', level: 'organ', subject: 'renal', path: null },
  { id: 'k_nephrons', env: 'kidney', name: 'Millions of nephrons', level: 'organ', subject: 'renal', path: null },
  { id: 'n_overview', env: 'nephron', name: 'One nephron: the whole journey', level: 'tissue', subject: 'renal', path: null },
  { id: 'g_flow', env: 'glomerulus', name: 'Inside a glomerular capillary', level: 'cell', subject: 'renal', path: 'blood', twin: 'g_cap' },
  { id: 'g_cap', env: 'glomerulus', name: 'Filtration into the capsule', level: 'cell', subject: 'renal', path: 'filtrate', twin: 'g_flow' },
  { id: 'g_barrier', env: 'glomerulus', name: 'The filtration barrier (close-up)', level: 'molecular', subject: 'renal', path: null },
  { id: 'p_lumen', env: 'pct', name: 'Inside the tubule: reabsorption', level: 'cell', subject: 'renal', path: 'filtrate', twin: 'p_capillary' },
  { id: 'p_cell', env: 'pct', name: 'A tubule cell, cut open', level: 'cell', subject: 'renal', path: null },
  { id: 'p_capillary', env: 'pct', name: 'Back into the blood', level: 'cell', subject: 'renal', path: 'blood', twin: 'p_lumen' },
  { id: 'l_desc', env: 'loop', name: 'Down into the medulla', level: 'tissue', subject: 'renal', path: 'filtrate', twin: 'l_vessel' },
  { id: 'l_bottom', env: 'loop', name: 'The hairpin bend', level: 'tissue', subject: 'renal', path: 'filtrate' },
  { id: 'l_vessel', env: 'loop', name: 'Blood vessels beside the loop', level: 'tissue', subject: 'renal', path: 'blood', twin: 'l_desc' },
  { id: 'n_dct', env: 'nephron', name: 'The distal tubule joins a collecting duct', level: 'tissue', subject: 'renal', path: 'filtrate' },
  { id: 'd_lumen', env: 'duct', name: 'Inside the collecting duct', level: 'cell', subject: 'renal', path: 'filtrate', twin: 'd_blood' },
  { id: 'd_cell', env: 'duct', name: 'Water channels close-up', level: 'molecular', subject: 'renal', path: null },
  { id: 'd_blood', env: 'duct', name: 'ADH arrives in the blood', level: 'cell', subject: 'renal', path: 'blood', twin: 'd_lumen' },
  { id: 'b_brain', env: 'body', name: 'Brain, pituitary and ADH', level: 'body', subject: 'renal', path: 'blood' },
  { id: 'd_papilla', env: 'duct', name: 'Urine leaves the collecting duct', level: 'cell', subject: 'renal', path: 'filtrate' },
  { id: 'k_pelvis', env: 'kidney', name: 'The renal pelvis', level: 'organ', subject: 'renal', path: 'filtrate' },
  { id: 'b_urine', env: 'body', name: 'Ureter, bladder and urethra', level: 'body', subject: 'renal', path: 'filtrate' },
  { id: 'c_room', env: 'clinic', name: 'The kidney treatment clinic', level: 'room', subject: 'treat', path: null },
  { id: 'c_machine', env: 'clinic', name: 'The dialysis machine', level: 'room', subject: 'treat', path: 'blood' },
  { id: 'dy_fibres', env: 'dialyser', name: 'Inside the dialyser', level: 'tissue', subject: 'treat', path: 'blood' },
  { id: 'dy_membrane', env: 'dialyser', name: 'Across the dialysis membrane', level: 'molecular', subject: 'treat', path: null },
  { id: 'c_transplant', env: 'clinic', name: 'A kidney transplant', level: 'room', subject: 'treat', path: null }
];

export const CHECKPOINTS = [
  { id: 'cp_body', n: 1, title: 'The urinary system and liver', area: 'Whole body', stops: ['b_whole', 'b_liver', 'm_deam', 'm_urea', 'b_water'], spec: '4.5.3.3',
    brief: 'Find the kidneys, the liver and the vessels that join them. Discover where urea comes from, and how the body gains and loses water.',
    focus: 'Water leaves by the lungs, skin and kidneys – only the kidneys are controlled. (HT) Urea is made in the liver, not the kidneys.' },
  { id: 'cp_kidney', n: 2, title: 'Inside the kidney', area: 'Organ', stops: ['b_kidneys', 'k_cut', 'k_nephrons', 'n_overview'], spec: '4.5.3.3',
    brief: 'Cut open a kidney and choose one of its million or so microscopic tubes, called nephrons. Follow the blood and the filtrate through it.',
    focus: 'What the kidneys DO matters for GCSE. The names of the kidney’s parts are supporting context, not exam recall.' },
  { id: 'cp_filter', n: 3, title: 'Filtration', area: 'Glomerulus', stops: ['g_flow', 'g_cap', 'g_barrier'], spec: '4.5.3.3',
    brief: 'Shrink into a knot of capillaries. Blood pressure squeezes small molecules out of the blood. Which substances get through – and which stay in the blood?',
    focus: 'Filtration depends on SIZE and pressure: useful substances like glucose are filtered too.' },
  { id: 'cp_reabs', n: 4, title: 'Selective reabsorption', area: 'Kidney tubule', stops: ['p_lumen', 'p_cell', 'p_capillary'], spec: '4.5.3.3',
    brief: 'Inside the tubule, useful substances are taken back into the blood. Watch glucose, ions and water leave the filtrate and return to the capillaries.',
    focus: 'Glucose, some ions and water are reabsorbed. Water moves by osmosis; solutes by active transport and diffusion.' },
  { id: 'cp_loop', n: 5, title: 'Loop of Henle and kidney tubules', area: 'Medulla', stops: ['l_desc', 'l_bottom', 'l_vessel', 'n_dct'], spec: '4.5.3.3',
    brief: 'Descend into the medulla and back up again. More water and ions are adjusted as the filtrate travels along the tubule.',
    focus: 'Further reabsorption of water and ions. The loop’s mechanism is optional enrichment.' },
  { id: 'cp_adh', n: 6, title: 'ADH and water balance', area: 'Collecting duct', stops: ['d_lumen', 'd_cell', 'd_blood', 'b_brain'], spec: '4.5.3.3 (HT)',
    brief: 'The flagship lab: change the amount of ADH and watch the collecting duct become more or less permeable to water. Then run the homeostasis simulator.',
    focus: 'Kidneys control water balance (all tiers). (HT) ADH increases tubule permeability → more water reabsorbed; negative feedback.' },
  { id: 'cp_urine', n: 7, title: 'Urine formation', area: 'Urinary tract', stops: ['d_papilla', 'k_pelvis', 'b_urine'], spec: '4.5.3.3',
    brief: 'Follow what is left of the filtrate – now urine – out of the kidney, down the ureter and into the bladder.',
    focus: 'Urine contains excess water, ions and urea. Excretion is not egestion.' },
  { id: 'cp_treat', n: 8, title: 'Kidney failure and treatment', area: 'Clinic', stops: ['c_room', 'c_machine', 'dy_fibres', 'dy_membrane', 'c_transplant'], spec: '4.5.3.3 (WS 1.4, 1.5)',
    brief: 'When kidneys fail, urea and excess water and ions build up. Explore a dialysis machine from the inside, then a kidney transplant, and weigh them up.',
    focus: 'How dialysis works; advantages and disadvantages of dialysis and transplant.' }
];
export const checkpointOf = (stopId) => CHECKPOINTS.find(c => c.stops.includes(stopId));
export const stopIndex = (id) => STOPS.findIndex(s => s.id === id);

/** where each scale step goes for each subject */
export const SCALE_MAP = {
  renal: { body: 'b_whole', organ: 'k_cut', tissue: 'n_overview', cell: 'p_cell', molecular: 'd_cell' },
  treat: { room: 'c_machine', tissue: 'dy_fibres', molecular: 'dy_membrane' }
};

/** where the persistent substance tracker is along the pathway at each stop */
export const TRACKER_STAGE = {
  b_whole: 'artery', b_liver: 'artery', m_deam: 'artery', m_urea: 'artery', b_water: 'artery', b_kidneys: 'artery', k_cut: 'artery', k_nephrons: 'artery',
  n_overview: 'capsule', g_flow: 'capsule', g_cap: 'capsule', g_barrier: 'capsule',
  p_lumen: 'afterPCT', p_cell: 'afterPCT', p_capillary: 'afterPCT',
  l_desc: 'afterLoop', l_bottom: 'afterLoop', l_vessel: 'afterLoop', n_dct: 'afterLoop',
  d_lumen: 'urine', d_cell: 'urine', d_blood: 'urine', b_brain: 'urine', d_papilla: 'urine', k_pelvis: 'urine', b_urine: 'urine',
  c_room: null, c_machine: null, dy_fibres: null, dy_membrane: null, c_transplant: null
};

/** the optional opening cinematic: whole body → organ → tissue → nephron → cell → molecule */
export const CINEMATIC = [
  { stop: 'b_whole', text: 'Your body: the liver (brown), two kidneys, the major blood vessels, the ureters and the bladder.', ms: 5200 },
  { stop: 'b_kidneys', text: 'Every minute, about a fifth of the blood pumped by your heart flows through your kidneys.', ms: 4600 },
  { stop: 'k_cut', text: 'Organ scale: a kidney cut in half. The outer cortex and the inner medulla.', ms: 4600 },
  { stop: 'n_overview', text: 'Tissue scale: one nephron – a microscopic tube wrapped in blood vessels.', ms: 4600 },
  { stop: 'g_flow', text: 'Cellular scale: red blood cells squeeze through a glomerular capillary.', ms: 4600 },
  { stop: 'd_cell', text: 'Molecular scale: water molecules pass through channels in a cell membrane.', ms: 4600 },
  { stop: 'b_whole', text: 'Your mission is to investigate how the kidneys maintain the body’s internal environment. Follow the blood, track dissolved substances and discover how the body produces urine without losing the materials it needs.', ms: 7000 }
];
