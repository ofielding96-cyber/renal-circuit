// Field tasks: short activities done IN the 3D scene (or in a tool opened from it), checked by ui/fieldtasks.js,
// each followed by a question.
// kind 'pick': click (or choose from the accessible list) each target in the scene. targets: [{ id: pick id prefix, label }]
// kind 'control': change the scene's controls until check(env, st) is true.
// kind 'tool': use a tool – checked by a flag the tool sets (tool: the app tool to open).
const o = (t, ok, fb) => ({ t, ok: !!ok, fb });

export const FIELD_TASKS = [
  { id: 'ft_water', stops: ['b_water'], kind: 'tool', tool: 'waterBalance', toolLabel: 'Open the water balance board', flag: 'waterBoardDone', title: 'Balance the water budget', ao: 'AO2',
    how: 'Open the water balance board. Choose a day (cool, hot, or hot with exercise) and adjust the urine volume until water gained equals water lost.',
    q: { id: 'ft_water_q', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'On the hot exercise day, which loss did you have to change to balance the budget – and why only that one?',
      options: [o('Urine, because there is no control over losses from the lungs and skin', 1, 'Correct.'), o('Sweat, because the body controls sweating to save water', 0, 'Sweating is controlled by temperature, not water balance.'), o('Breathing, because breathing slows down', 0, 'There is no control over water lost from the lungs.'), o('None – the budget balances itself', 0, 'The kidneys have to adjust.')] } },
  { id: 'ft_cells', stops: ['b_water'], kind: 'tool', tool: 'osmosisCells', toolLabel: 'Open “Body cells and osmosis”', flag: 'cellsCompared', title: 'Body cells and osmosis', ao: 'AO2',
    how: 'Open “Body cells and osmosis”. Set the body fluid to too dilute, normal and too concentrated, and watch what happens to the red blood cell and the cell in a tissue.',
    q: { id: 'ft_cells_q', type: 'short', ao: 'AO2', marks: 3, cmd: 'Explain', prompt: 'Explain what happened to the cells when the body fluid was too concentrated, and why this matters. (3 marks)',
      points: ['The fluid outside was more concentrated than the cytoplasm', 'Water left the cells by osmosis (through the partially permeable membrane), so they shrank', 'The cells could not function efficiently – so the body’s water level must be controlled'] } },
  { id: 'ft_filter', stops: ['g_flow', 'g_cap'], kind: 'pick', title: 'What passes, what stays?', ao: 'AO1',
    how: 'In the glomerulus, click two particles that are FILTERED (glucose and urea) and two that STAY in the blood (a red blood cell and a plasma protein).',
    targets: [{ id: 'glucose', label: 'Glucose (filtered)' }, { id: 'urea', label: 'Urea (filtered)' }, { id: 'red blood cell', label: 'Red blood cell (stays in the blood)' }, { id: 'plasma protein', label: 'Plasma protein (stays in the blood)' }],
    distract: ['White blood cell', 'Starch', 'Platelet'],
    q: { id: 'ft_filter_q', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'What decided which particles passed through?',
      options: [o('Their size', 1, 'Correct – the filter separates by size, not by usefulness.'), o('Whether they are waste', 0, 'Useful glucose was filtered too.'), o('Their colour', 0, 'Colours are only a key in this model.'), o('Whether ADH was present', 0, 'ADH acts on the collecting ducts.')] } },
  { id: 'ft_reabsorb', stops: ['p_lumen', 'p_cell'], kind: 'pick', title: 'Catch the reabsorption', ao: 'AO1',
    how: 'In the tubule, click a glucose molecule, an ion and a water molecule as they are reabsorbed.',
    targets: [{ id: 'glucose', label: 'Glucose' }, { id: 'ion', label: 'Ion' }, { id: 'water', label: 'Water' }],
    distract: ['Red blood cell', 'Plasma protein', 'Starch'],
    q: { id: 'ft_reabsorb_q', type: 'match', ao: 'AO1', marks: 3, prompt: 'Match each substance to how it is reabsorbed in the model.',
      pairs: [{ left: 'Glucose', answer: 'Active transport (all of it, normally)' }, { left: 'Water', answer: 'Osmosis, following the solutes' }, { left: 'Urea', answer: 'Mostly NOT reabsorbed – stays in the filtrate' }],
      choices: ['Active transport (all of it, normally)', 'Osmosis, following the solutes', 'Mostly NOT reabsorbed – stays in the filtrate', 'Filtration'] } },
  { id: 'ft_adh', stops: ['d_lumen', 'd_cell', 'd_blood'], kind: 'control', title: 'Turn the ADH dial', ao: 'AO3',
    how: 'Use the ADH slider in Controls. Set ADH LOW (below 15 %), watch the duct wall and the tracker, then set it HIGH (above 90 %).',
    check: (env, st) => { const a = env.params && env.params.adh; if (a == null) return false; if (a < 0.15) st.low = true; if (st.low && a > 0.9) return true; return false; },
    q: { id: 'ft_adh_q', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Higher Tier: what did the model show when ADH was high?',
      options: [o('More water channels, more water reabsorbed, a smaller volume of more concentrated urine', 1, 'Correct.'), o('Fewer water channels and more dilute urine', 0, 'That was LOW ADH.'), o('More glucose in the urine', 0, 'ADH does not affect glucose.'), o('ADH molecules carried water out of the duct', 0, 'Water moves by osmosis through channels; ADH changes permeability.')] } },
  { id: 'ft_dialysis', stops: ['dy_fibres', 'dy_membrane'], kind: 'control', title: 'Break the dialysis fluid', ao: 'AO3',
    how: 'In Controls, change the dialysis fluid to “urea added” and watch the urea particles. Then set it back to “appropriate fluid”.',
    check: (env, st) => { const f = env.params && env.params.fluid; if (f === 'urea') st.u = true; return !!(st.u && f === 'good'); },
    q: { id: 'ft_dialysis_q', type: 'short', ao: 'AO3', marks: 2, cmd: 'Explain', prompt: 'Explain why urea stopped leaving the blood when urea was added to the dialysis fluid. (2 marks)',
      points: ['There was no longer a concentration gradient for urea (same concentration on both sides)', 'So there was no net diffusion of urea out of the blood'] } }
];
