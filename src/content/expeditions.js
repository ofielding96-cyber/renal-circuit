// Expedition lengths and topic missions, built from the same environments, hotspots and tasks.
// stops/hotspots null = all. "investigations" lists BOTH the five virtual investigations (filter, reabs, adh, dialysis, data)
// and the three interactive activities (datalab, homeostasis, treatment); see INV_NAMES in core/progress.js.
// Lengths and missions are independent of the curriculum PATHWAY (Foundation / Higher / Advanced, see curriculum.js).
// Use ?mission=<id> in the URL to start directly in a mission (e.g. ?mission=adh).
const ALL_FT = ['ft_water', 'ft_cells', 'ft_filter', 'ft_reabsorb', 'ft_adh', 'ft_dialysis'];
const ALL_INV = ['filter', 'reabs', 'adh', 'dialysis', 'data', 'datalab', 'homeostasis', 'treatment'];

export const EXPEDITIONS = {
  express: {
    id: 'express', kind: 'length', name: 'Express', time: '15–20 minutes',
    desc: 'A fast tour of the essentials: water loss, filtration, reabsorption, water balance and dialysis, two field tasks and a short multiple-choice check.',
    stops: ['b_whole', 'b_water', 'k_cut', 'g_cap', 'p_lumen', 'd_lumen', 'b_brain', 'd_papilla', 'c_room', 'dy_membrane'],
    hotspots: ['h_kidneys', 'h_lungs', 'h_sweat', 'h_nocontrol', 'h_cells_osmo', 'h_k_function', 'h_g_small', 'h_g_notselect', 'h_p_glucose', 'h_p_water', 'h_p_urea',
      'h_d_water', 'h_d_perm', 'h_pit', 'h_d_feedback', 'h_u_papilla', 'h_c_failure', 'h_dy_urea', 'h_dy_fluid'],
    fieldTasks: ['ft_water', 'ft_filter'], challenges: false, investigations: [], exam: ['A. Multiple choice']
  },
  core: {
    id: 'core', kind: 'length', name: 'Core', time: '35–45 minutes',
    desc: 'Every checkpoint and challenge, the key field tasks, the filtration data lab, the homeostasis simulator, the treatment evaluation and the core exam sections.',
    stops: null, hotspots: null,
    fieldTasks: ['ft_water', 'ft_cells', 'ft_filter', 'ft_reabsorb', 'ft_adh', 'ft_dialysis'],
    challenges: true, investigations: ['datalab', 'homeostasis', 'treatment'], exam: ['A. Multiple choice', 'B. Data, calculations and Higher Tier', 'C. Sequencing and explaining']
  },
  full: {
    id: 'full', kind: 'length', name: 'Full', time: '70–100 minutes (can be split over lessons)',
    desc: 'Everything: all field tasks, all five virtual investigations, the data lab, homeostasis simulator and treatment evaluation, and every exam section including the three 6-mark questions.',
    stops: null, hotspots: null, fieldTasks: ALL_FT, challenges: true, investigations: ALL_INV, exam: 'all'
  },
  // ---------------- topic missions
  filtration: {
    id: 'filtration', kind: 'mission', name: 'Mission: Kidney structure and filtration', time: '20–25 minutes', spec: '4.5.3.3',
    desc: 'Inside the kidney and the glomerulus: what is filtered, what stays in the blood, and why. Ends with the filtration data lab (MS 4a).',
    stops: ['b_whole', 'b_kidneys', 'k_cut', 'k_nephrons', 'n_overview', 'g_flow', 'g_cap', 'g_barrier'], hotspots: null,
    fieldTasks: ['ft_filter'], challenges: true, investigations: ['filter', 'datalab'], exam: ['B. Data, calculations and Higher Tier']
  },
  reabsorption: {
    id: 'reabsorption', kind: 'mission', name: 'Mission: Selective reabsorption', time: '20–25 minutes', spec: '4.5.3.3',
    desc: 'Track glucose, ions, water and urea along the tubule. Ends with the filtration and reabsorption 6-mark question.',
    stops: ['n_overview', 'g_cap', 'p_lumen', 'p_cell', 'p_capillary', 'l_desc', 'l_bottom', 'l_vessel', 'n_dct', 'd_papilla'], hotspots: null,
    fieldTasks: ['ft_reabsorb'], challenges: true, investigations: ['reabs'], exam: ['D. Six-mark questions'], examOnly: ['x6_filt']
  },
  water: {
    id: 'water', kind: 'mission', name: 'Mission: Water balance', time: '20 minutes', spec: '4.5.3.3',
    desc: 'How the body gains and loses water, what happens to cells when body fluids change, and how the kidneys keep water balanced (all tiers).',
    stops: ['b_whole', 'b_water', 'b_kidneys', 'k_cut', 'd_lumen', 'd_papilla'], hotspots: null,
    fieldTasks: ['ft_water', 'ft_cells'], challenges: true, investigations: ['homeostasis'], exam: ['A. Multiple choice']
  },
  adh: {
    id: 'adh', kind: 'mission', name: 'Mission: ADH and negative feedback', time: '25–30 minutes', spec: '4.5.3.3 (HT)',
    desc: 'Higher Tier: the pituitary gland, ADH, the permeability of the collecting duct and negative feedback in the homeostasis simulator. Ends with the ADH 6-mark question.',
    stops: ['b_water', 'b_brain', 'd_blood', 'd_lumen', 'd_cell', 'd_papilla'], hotspots: null,
    fieldTasks: ['ft_adh'], challenges: true, investigations: ['adh', 'homeostasis'], exam: ['D. Six-mark questions'], examOnly: ['x6_adh']
  },
  dialysis: {
    id: 'dialysis', kind: 'mission', name: 'Mission: Kidney dialysis', time: '20 minutes', spec: '4.5.3.3 (WS 1.4)',
    desc: 'Inside a dialysis machine and its membrane: how urea is removed without losing glucose and useful ions.',
    stops: ['c_room', 'c_machine', 'dy_fibres', 'dy_membrane'], hotspots: null,
    fieldTasks: ['ft_dialysis'], challenges: true, investigations: ['dialysis'], exam: ['C. Sequencing and explaining']
  },
  treatment: {
    id: 'treatment', kind: 'mission', name: 'Mission: Evaluating kidney treatments', time: '20–25 minutes', spec: '4.5.3.3 (WS 1.5)',
    desc: 'Dialysis or transplant? Work through fictional case studies and finish with the treatment 6-mark question.',
    stops: ['c_room', 'c_machine', 'dy_membrane', 'c_transplant'], hotspots: null,
    fieldTasks: [], challenges: true, investigations: ['treatment'], exam: ['D. Six-mark questions'], examOnly: ['x6_treat']
  }
};
export const LENGTHS = ['express', 'core', 'full'];
export const MISSIONS = ['filtration', 'reabsorption', 'water', 'adh', 'dialysis', 'treatment'];
export const expeditionOf = (d) => EXPEDITIONS[d && d.expedition] || EXPEDITIONS.core;
