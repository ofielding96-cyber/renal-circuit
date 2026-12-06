import { h, openModal, toast, autosave } from './dom.js';
import { renderQuestion } from './quiz.js';
import { PARTICLES, sieving, filtrateVolume, netFiltrationPressure, NFP_OTHER, kidneyMinute, runDialysis, DIALYSIS_FLUIDS, PATIENT_START } from '../sim/renal.js';
import { lineChartSVG, barChartSVG, tableHTML, LINE2 } from '../content/figures.js';
import { questionCounts, pathwayOf } from '../content/curriculum.js';
import { INV_NAMES, INVESTIGATIONS, invDone } from '../core/progress.js';
import { expeditionOf } from '../content/expeditions.js';
import { openDataLab } from './datalab.js';
import { openSimulator } from './simulator.js';
import { openTreatment } from './treatment.js';

// Five VIRTUAL investigations. None of them is an AQA required practical: the renal topic has no required practical.
// Each one follows the same scientific structure – aim, variables, prediction, method, results from the shared model,
// analysis, conclusion and evaluation – and is assessed with objective questions plus self-assessed written answers.
const o = (t, ok, fb) => ({ t, ok: !!ok, fb });
const r = (x, dp = 1) => Math.round(x * 10 ** dp) / 10 ** dp;
/** seeded random numbers, so every pupil's "measurement variation" is reproducible (and testable) */
export function seeded(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ------------------------------------------------------------------------------------------------ 1 · filtration barrier
const INV1 = {
  id: 'filter', aim: 'To find out how the pressure of the blood in the glomerulus, and the size of a particle, affect what is filtered.',
  vars: { iv: 'Blood pressure in the glomerular capillaries (mmHg)', dv: 'Volume of filtrate formed per minute; % of each particle that passes the filter', cv: 'Pressure in the capsule and pull of the blood proteins (kept at 15 and 30 mmHg); the filter itself' },
  predict: 'Predict: what will happen to the volume of filtrate if the blood pressure increases? Which particles will pass through?',
  method: ['Set the capillary blood pressure.', 'Select “Record” to measure the filtrate volume and the particles in the filtrate.', 'Record results at FIVE different pressures between 40 and 70 mmHg.', 'Plot filtrate volume against pressure.'],
  need: (inv) => Object.keys(inv.rows || {}).length >= 5,
  needText: 'Record at least five pressures.',
  model(app, inv, save) {
    let p = 55;
    const out = h('div', { class: 'inv-out' }), tbl = h('div', {}), graph = h('div', {});
    const s = h('input', { type: 'range', min: 40, max: 70, step: 5, value: p, 'aria-label': 'Glomerular capillary blood pressure, mmHg' });
    const lbl = h('span', { class: 'ec-val' });
    const show = () => {
      const nfp = netFiltrationPressure(p), v = filtrateVolume(p);
      lbl.textContent = `${p} mmHg`;
      out.innerHTML = '';
      out.append(h('p', { class: 'small' }, `Pushing out: ${p} mmHg. Opposing: capsule ${NFP_OTHER.capsule} + blood proteins ${NFP_OTHER.oncotic} mmHg. Net pressure: ${nfp} mmHg → filtrate ${v} cm³ per minute.`),
        h('div', { html: tableHTML(['Particle', 'Size (radius)', '% passing the filter'], PARTICLES.map(x => [x.name, x.r >= 1000 ? '≈ 3.5 µm' : `${x.r} nm`, v > 0 ? `${r(sieving(x.r) * 100)} %` : 'none filtered (no net pressure)'])) }));
      const rows = inv.rows || {};
      tbl.innerHTML = tableHTML(['Pressure / mmHg', 'Net pressure / mmHg', 'Filtrate / cm³ per min', 'Glucose filtered?', 'Albumin filtered?'], Object.keys(rows).map(Number).sort((a, b) => a - b).map(k => [k, netFiltrationPressure(k), rows[k], rows[k] > 0 ? 'yes' : 'no', 'no (< 0.2 %)']), 'Your results');
      const pts = Object.keys(rows).map(Number).sort((a, b) => a - b).map(k => [k, rows[k]]);
      graph.innerHTML = pts.length > 1 ? lineChartSVG({ title: 'Filtrate volume against blood pressure', series: [{ name: 'Filtrate', ...LINE2[0], points: pts }], xMin: 40, xMax: 70, xStep: 5, xLabel: 'Blood pressure in the glomerulus / mmHg', yLabel: 'Filtrate / cm³ per min', yMin: 0, yMax: 300, yStep: 50 }) : '';
    };
    s.addEventListener('input', () => { p = Number(s.value); show(); });
    const rec = h('button', { class: 'btn primary small', onclick: () => { save({ rows: { ...(inv.rows || {}), [p]: filtrateVolume(p) } }); show(); } }, 'Record');
    show();
    return h('div', {}, h('div', { class: 'ec-row' }, h('label', { class: 'small' }, 'Capillary blood pressure ', lbl), s), rec, out, tbl, graph);
  },
  qs: [
    { id: 'inv1_q1', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Which statement describes the pattern in your results?',
      options: [o('Above about 45 mmHg, the higher the pressure, the more filtrate is formed', 1, 'Correct – below 45 mmHg the pressures balance and nothing is filtered.'), o('Pressure has no effect on filtration', 0, 'Look at your table.'), o('Higher pressure lets albumin through', 0, 'Albumin stays in the blood at every pressure in the model: it is too large.'), o('The filtrate volume halves when the pressure doubles', 0, 'Volume increases with pressure.')] },
    { id: 'inv1_nfp', type: 'calc', ao: 'AO2', marks: 1, cmd: 'Calculate', prompt: 'Blood pressure in the glomerulus is 60 mmHg. The pressure in the capsule is 15 mmHg and the pull of the blood proteins is 30 mmHg. Calculate the net filtration pressure.', answer: 15, abs: 0.01, unit: 'mmHg', solution: ['Net pressure = 60 − 15 − 30 = 15 mmHg'] },
    { id: 'inv1_q2', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'Why are glucose and urea found in the filtrate but albumin is not?',
      options: [o('Glucose and urea molecules are small enough to pass through the filter; albumin is too large', 1, 'Correct – filtration separates by size, not by usefulness.'), o('The filter only lets waste through', 0, 'Glucose is useful but is still filtered.'), o('Albumin is used up in the glomerulus', 0, 'Albumin stays in the blood.'), o('Albumin is reabsorbed', 0, 'It is never filtered in the first place.')] },
    { id: 'inv1_eval', type: 'short', ao: 'AO3', marks: 2, cmd: 'Evaluate', prompt: 'Give TWO ways in which this model is different from a real kidney. (2 marks)',
      points: ['The real kidney keeps its filtration rate fairly steady over a range of blood pressures (the model increases in a straight line)', 'Real filter pores are not all the same size / charge also matters / real particles are not perfect spheres', 'The model uses rounded typical values, not measurements'] }
  ],
  conclusion: 'Write a conclusion: how do blood pressure and particle size affect filtration?',
  limits: ['A model, not a real kidney: values are rounded typical values.', 'In a real kidney, filtration stays fairly steady over a range of blood pressures; the model does not include this control (Beyond GCSE).', 'Particle sizes are approximate; the real filter also repels negatively charged proteins (Beyond GCSE).']
};

// ------------------------------------------------------------------------------------------------ 2 · selective reabsorption
const INV2 = {
  id: 'reabs', aim: 'To find out how the energy supply of the tubule cells affects the reabsorption of glucose and water.',
  vars: { iv: 'Energy available for active transport (% of normal) – e.g. reduced by a respiration poison', dv: 'Glucose in urine (mg per minute); urine volume (cm³ per minute)', cv: 'Blood glucose concentration (1.0 g/dm³), ADH level, filtration rate (120 cm³ per minute)' },
  predict: 'Predict: what will happen to the glucose in the urine if the tubule cells cannot release energy by respiration?',
  method: ['Set the energy supply of the tubule cells.', 'Select “Record”.', 'Record results for at least FIVE energy levels from 0 % to 100 %.', 'Look for the point where glucose first appears in the urine.'],
  need: (inv) => Object.keys(inv.rows || {}).length >= 5,
  needText: 'Record at least five energy levels.',
  model(app, inv, save) {
    let e = 100;
    const out = h('p', { class: 'small', role: 'status' }), tbl = h('div', {}), graph = h('div', {});
    const s = h('input', { type: 'range', min: 0, max: 100, step: 10, value: e, 'aria-label': 'Energy available for active transport, percent of normal' });
    const lbl = h('span', { class: 'ec-val' });
    const show = () => {
      const k = kidneyMinute({ capacity: e / 100 });
      lbl.textContent = `${e} %`;
      out.textContent = `Glucose filtered ${r(k.glucose.filtered)} mg/min · reabsorbed ${r(k.glucose.reabsorbed)} mg/min · in urine ${r(k.glucose.urine)} mg/min. Water reabsorbed ${r(k.waterReabsorbedPct, 2)} % · urine ${r(k.urineVolume, 2)} cm³/min.`;
      const rows = inv.rows || {};
      const keys = Object.keys(rows).map(Number).sort((a, b) => b - a);
      tbl.innerHTML = tableHTML(['Energy supply / %', 'Glucose in urine / mg per min', 'Urine volume / cm³ per min'], keys.map(k2 => [k2, rows[k2].g, rows[k2].v]), 'Your results');
      graph.innerHTML = keys.length > 1 ? lineChartSVG({ title: 'Glucose in urine against energy supply', series: [{ name: 'Glucose', ...LINE2[0], points: keys.slice().sort((a, b) => a - b).map(k2 => [k2, rows[k2].g]) }], xMax: 100, xStep: 20, xLabel: 'Energy available for active transport / %', yLabel: 'Glucose in urine / mg per min', yMin: 0, yMax: 125, yStep: 25 }) : '';
    };
    s.addEventListener('input', () => { e = Number(s.value); show(); });
    const rec = h('button', { class: 'btn primary small', onclick: () => { const k = kidneyMinute({ capacity: e / 100 }); save({ rows: { ...(inv.rows || {}), [e]: { g: r(k.glucose.urine), v: r(k.urineVolume, 2) } } }); show(); } }, 'Record');
    show();
    return h('div', {}, h('div', { class: 'ec-row' }, h('label', { class: 'small' }, 'Energy supply ', lbl), s), rec, out, tbl, graph,
      h('p', { class: 'small muted' }, 'In the 3D tubule cell you can also turn the energy supply down (Controls) and watch glucose and ions stop moving.'));
  },
  qs: [
    { id: 'inv2_q1', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Glucose appeared in the urine when the energy supply was very low. What does this suggest about how glucose is reabsorbed?',
      options: [o('By active transport, which needs energy from respiration', 1, 'Correct.'), o('By osmosis', 0, 'Osmosis is the movement of water.'), o('By filtration', 0, 'Filtration happens in the glomerulus, not reabsorption.'), o('It does not need energy', 0, 'Reabsorption stopped when energy was removed.')] },
    { id: 'inv2_q2', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'The urine volume also increased as the energy supply fell. Suggest why.',
      options: [o('Fewer solutes were reabsorbed, so less water followed them back into the blood by osmosis', 1, 'Correct – water follows the reabsorbed solutes.'), o('Water is reabsorbed by active transport', 0, 'Water moves by osmosis.'), o('More blood was filtered', 0, 'The filtration rate was a control variable.'), o('ADH stopped working', 0, 'ADH was kept constant.')] },
    { id: 'inv2_q3', type: 'short', ao: 'AO2', marks: 2, cmd: 'Explain', prompt: 'The cells lining the tubule contain many mitochondria. Explain why. (2 marks)',
      points: ['Mitochondria are where (aerobic) respiration happens / release energy', 'Energy is needed for active transport to reabsorb glucose and ions (against a concentration gradient)'] }
  ],
  conclusion: 'Write a conclusion: how is glucose reabsorbed, and what is the evidence from your results?',
  limits: ['In the model, glucose only appears in urine once energy falls below about 30 %: the tubule normally has spare capacity.', 'A real respiration poison would harm many other processes too.', 'Values are rounded typical values for a model kidney.']
};

// ------------------------------------------------------------------------------------------------ 3 · ADH (HT)
const ADH_LEVELS = [0, 25, 50, 75, 100];
export function inv3Data(seed = 7) {
  const rnd = seeded(seed), rows = [];
  ADH_LEVELS.forEach((a, i) => {
    const k = kidneyMinute({ adh: a / 100 });
    const reps = [0, 1, 2].map(j => r(k.urineVolume * (1 + (rnd() - 0.5) * 0.08), 2));
    if (i === 2) reps[1] = r(k.urineVolume * 1.9, 2); // one anomalous repeat (e.g. a timing error)
    rows.push({ adh: a, reps, true: k.urineVolume, conc: k.urineOsm });
  });
  return rows;
}
const INV3 = {
  id: 'adh', aim: 'Higher Tier: to find out how the level of ADH in the blood affects the volume of urine produced.',
  vars: { iv: 'ADH level (% of maximum)', dv: 'Volume of urine produced (cm³ per minute)', cv: 'Water intake, filtration rate, temperature, the person' },
  predict: 'Predict: how will the volume of urine change as the ADH level increases? Explain your prediction.',
  method: ['For each ADH level, select “Measure” to collect urine three times (each repeat includes realistic measurement variation).', 'Look for any anomalous result.', 'Calculate the mean for each ADH level, leaving out anomalies.', 'Plot mean urine volume against ADH level.'],
  need: (inv) => (inv.measured || []).length >= 5,
  needText: 'Measure all five ADH levels.',
  model(app, inv, save) {
    const data = inv3Data(app.store.data.created ? [...app.store.data.created].reduce((a, c) => a + c.charCodeAt(0), 0) : 7);
    const box = h('div', {});
    const draw = () => {
      const m = new Set(inv.measured || []);
      box.innerHTML = '';
      const tbl = h('table', { class: 'data small' }, h('caption', {}, 'Volume of urine / cm³ per minute (virtual results)'),
        h('thead', {}, h('tr', {}, ...['ADH level / %', 'Repeat 1', 'Repeat 2', 'Repeat 3', 'Mean (without anomalies)', ''].map(x => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, data.map(row => {
          const shown = m.has(row.adh), anomalies = (inv.anom || {})[row.adh] || [];
          const used = row.reps.filter((_, j) => !anomalies.includes(j)), mean = used.length ? r(used.reduce((a, b) => a + b, 0) / used.length, 2) : null;
          return h('tr', {}, h('th', { scope: 'row' }, row.adh),
            ...row.reps.map((v, j) => h('td', {}, shown ? h('button', { class: `chip-btn ${anomalies.includes(j) ? 'anom' : ''}`, title: 'Select to mark or unmark as anomalous', 'aria-pressed': String(anomalies.includes(j)), onclick: () => { const a = { ...(inv.anom || {}) }; const l = new Set(a[row.adh] || []); l.has(j) ? l.delete(j) : l.add(j); a[row.adh] = [...l]; save({ anom: a }); draw(); } }, v.toFixed(2)) : '–')),
            h('td', {}, shown && mean != null ? mean.toFixed(2) : '–'),
            h('td', {}, shown ? '' : h('button', { class: 'btn small primary', onclick: () => { save({ measured: [...m, row.adh] }); draw(); } }, 'Measure')));
        })));
      box.append(tbl, h('p', { class: 'small muted' }, 'Select a value to mark it as anomalous; it is then left out of the mean.'));
      const means = data.filter(row => m.has(row.adh)).map(row => { const an = (inv.anom || {})[row.adh] || []; const used = row.reps.filter((_, j) => !an.includes(j)); return [row.adh, used.reduce((a, b) => a + b, 0) / used.length]; });
      if (means.length > 1) box.append(h('div', { html: lineChartSVG({ title: 'Mean urine volume against ADH level', series: [{ name: 'Mean urine volume', ...LINE2[0], points: means }], xMax: 100, xStep: 25, xLabel: 'ADH level / % of maximum', yLabel: 'Urine / cm³ per min', yMin: 0, yMax: 16, yStep: 4 }) }));
    };
    draw();
    return box;
  },
  qs: [
    { id: 'inv3_volume', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Describe the relationship shown by your graph.',
      options: [o('As the ADH level increases, the volume of urine decreases', 1, 'Correct.'), o('As the ADH level increases, the volume of urine increases', 0, 'Look again at your means.'), o('ADH has no effect', 0, 'The volume changes a lot.'), o('Urine volume is directly proportional to ADH', 0, 'It decreases, and the line is not straight.')] },
    { id: 'inv3_anom', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Which result is anomalous, and what should you do with it?',
      options: [o('The second repeat at 50 % ADH – it is much larger than the others; leave it out of the mean', 1, 'Correct – then check whether it can be repeated.'), o('All the results at 0 % ADH – they are the largest', 0, 'They are large but consistent with each other.'), o('None: always include every result', 0, 'An anomaly that does not fit the pattern should be left out of the mean.'), o('The first repeat at 100 % ADH', 0, 'It is close to the other repeats.')] },
    { id: 'inv3_q1', type: 'short', ao: 'AO2', marks: 3, cmd: 'Explain', prompt: 'Higher Tier: explain why the volume of urine falls when the ADH level rises. (3 marks)',
      points: ['ADH makes the kidney tubules / collecting ducts more permeable to water', 'So more water is reabsorbed back into the blood (by osmosis)', 'So less water is left in the tubule – a smaller volume of more concentrated urine'] }
  ],
  conclusion: 'Write a conclusion that uses your mean values.',
  limits: ['Virtual results: measurement variation and the anomaly are simulated.', 'ADH levels are relative (% of maximum), not real concentrations.', 'In a real person, other factors (drinking, sweating) would also change.']
};

// ------------------------------------------------------------------------------------------------ 4 · dialysis membrane
const INV4 = {
  id: 'dialysis', aim: 'To find out how the composition of the dialysis fluid, and supplying fresh fluid, affect what is removed from the blood.',
  vars: { iv: 'Composition of the dialysis fluid; fresh fluid supplied or recirculated', dv: 'Blood urea, glucose and sodium after 4 hours; urea reduction ratio (%)', cv: 'Blood flow rate (300 cm³/min), fluid flow rate (500 cm³/min), membrane area, session length (4 hours)' },
  predict: 'Predict: which dialysis fluid will remove the most urea without removing glucose or useful ions?',
  method: ['Choose a dialysis fluid and whether fresh fluid is supplied.', 'Select “Run a 4-hour session”.', 'Run all four fluids with fresh fluid, and the correct fluid without fresh fluid.', 'Compare the urea reduction ratios.'],
  need: (inv) => Object.keys(inv.runs || {}).length >= 5,
  needText: 'Run at least five sessions (all four fluids, plus one without fresh fluid).',
  model(app, inv, save) {
    let fluid = 'good', refresh = true;
    const tbl = h('div', {}), graph = h('div', {}), note = h('p', { class: 'small', role: 'status' });
    const show = (last) => {
      const runs = inv.runs || {};
      tbl.innerHTML = tableHTML(['Fluid', 'Fresh fluid?', 'Urea start → end / g per dm³', 'Urea reduction ratio / %', 'Glucose end / g per dm³', 'Sodium end / g per dm³'],
        Object.entries(runs).map(([k, v]) => [DIALYSIS_FLUIDS[v.fluid].name, v.refresh ? 'yes' : 'no (recirculated)', `${PATIENT_START.urea} → ${v.urea}`, v.urr, v.glucose, v.na]), 'Your results (virtual)');
      if (last) graph.innerHTML = lineChartSVG({ title: `Blood urea during the session: ${DIALYSIS_FLUIDS[last.fluid].name}${last.refresh ? '' : ', no fresh fluid'}`, series: [{ name: 'Urea', ...LINE2[0], points: last.hist.map(p => [p.t, p.urea]) }, { name: 'Glucose', ...LINE2[1], points: last.hist.map(p => [p.t, p.glucose]) }], xMax: 240, xStep: 60, xLabel: 'Time / minutes', yLabel: 'Concentration / g per dm³', yMin: 0, yMax: 2, yStep: 0.5 });
      if (last) note.textContent = DIALYSIS_FLUIDS[last.fluid].note;
    };
    const fSel = h('select', { 'aria-label': 'Dialysis fluid' }, Object.entries(DIALYSIS_FLUIDS).map(([k, v]) => h('option', { value: k }, v.name)));
    fSel.addEventListener('change', () => { fluid = fSel.value; });
    const rf = h('input', { type: 'checkbox', checked: true }); rf.addEventListener('change', () => { refresh = rf.checked; });
    const go = h('button', { class: 'btn primary small', onclick: () => {
      const d = runDialysis({ fluid, refresh });
      save({ runs: { ...(inv.runs || {}), [fluid + (refresh ? '' : '_r')]: { fluid, refresh, urea: r(d.end.urea, 2), urr: r(d.urr), glucose: r(d.end.glucose, 2), na: r(d.end.na, 2) } } });
      show({ fluid, refresh, hist: d.hist });
    } }, 'Run a 4-hour session');
    show(null);
    return h('div', {}, h('div', { class: 'row' }, fSel, h('label', { class: 'chk small' }, rf, 'Fresh fluid supplied continuously'), go), note, graph, tbl,
      h('p', { class: 'small muted' }, 'Patient at the start: urea 1.8 g/dm³ (high), glucose 1.0, sodium 3.2 g/dm³. Blood cells and proteins cannot cross the membrane.'));
  },
  qs: [
    { id: 'inv4_urr', type: 'calc', ao: 'AO2', marks: 2, cmd: 'Calculate', prompt: 'In one session blood urea fell from 1.80 g/dm³ to 0.47 g/dm³. Calculate the urea reduction ratio: (start − end) ÷ start × 100. Give your answer to the nearest whole number.', answer: 74, abs: 0.6, unit: '%',
      solution: ['(1.80 − 0.47) ÷ 1.80 × 100', '= 1.33 ÷ 1.80 × 100 = 73.9 % ≈ 74 %'], alts: [{ value: 26, wrong: true, note: 'That is the percentage of urea LEFT. Subtract the end value from the start value first.' }] },
    { id: 'inv4_q1', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'With the fluid that contained no glucose, the patient’s blood glucose fell. Explain why.',
      options: [o('Glucose diffused from the blood into the fluid, down its concentration gradient', 1, 'Correct – so the fluid must contain glucose at the normal blood concentration.'), o('The machine destroyed the glucose', 0, 'It diffused out of the blood.'), o('Glucose was pumped out by active transport', 0, 'Dialysis works by diffusion.'), o('The membrane only lets glucose through', 0, 'Urea, water and ions cross too.')] },
    { id: 'inv4_q2', type: 'short', ao: 'AO2', marks: 2, cmd: 'Explain', prompt: 'Without fresh fluid, much less urea was removed. Explain why fresh dialysis fluid is supplied continuously. (2 marks)',
      points: ['Urea builds up in recirculated fluid, so the concentration gradient gets smaller', 'Fresh fluid (with no urea) keeps a steep concentration gradient, so urea keeps diffusing out of the blood'] }
  ],
  conclusion: 'Write a conclusion: which fluid is best, and why must its composition be controlled?',
  limits: ['Simplified model of one session; real treatment also removes excess water by pressure (ultrafiltration).', 'Clearance values are typical, rounded values.', 'Not medical advice.']
};

// ------------------------------------------------------------------------------------------------ 5 · interpreting renal data
export const VOLUNTEERS = [
  { id: 'P', name: 'Volunteer P', note: 'Drank 2 dm³ of water in the hour before the test', vol: 900, urea: 4, glucose: 'none', protein: 'none' },
  { id: 'Q', name: 'Volunteer Q', note: 'Normal day', vol: 300, urea: 16, glucose: 'none', protein: 'none' },
  { id: 'R', name: 'Volunteer R', note: 'Very high blood glucose', vol: 400, urea: 15, glucose: 'present', protein: 'none' },
  { id: 'S', name: 'Volunteer S', note: 'Ran a long race on a hot day', vol: 120, urea: 30, glucose: 'none', protein: 'none' },
  { id: 'T', name: 'Volunteer T', note: 'Has a damaged kidney filter', vol: 320, urea: 14, glucose: 'none', protein: 'present' }
];
const INV5 = {
  id: 'data', aim: 'To interpret urine test results from five fictional volunteers and link them to kidney function.',
  vars: { iv: 'The volunteer (and their situation)', dv: 'Urine volume collected in 4 hours (cm³); urea concentration (g/dm³); glucose and protein tests', cv: 'Same 4-hour collection period and the same tests for everyone' },
  predict: 'Predict: whose urine will be the most concentrated, and why?',
  method: ['Study the table and the bar chart.', 'Use the “Show” buttons to reveal each volunteer’s situation only after you have made your own suggestion.', 'Answer the analysis questions.'],
  need: (inv) => (inv.revealed || []).length >= 5,
  needText: 'Reveal all five volunteers’ situations.',
  model(app, inv, save) {
    const box = h('div', {});
    const draw = () => {
      const rev = new Set(inv.revealed || []);
      box.innerHTML = '';
      box.append(h('div', { html: barChartSVG({ groups: VOLUNTEERS.map(v => ({ label: v.id, values: [v.vol] })), series: [{ name: 'Urine volume in 4 hours / cm³', colour: '#338ced' }], yMax: 1000, yStep: 200, yLabel: 'Urine volume / cm³', title: 'Urine collected in 4 hours (fictional data)' }) }),
        h('table', { class: 'data small' }, h('thead', {}, h('tr', {}, ...['Volunteer', 'Volume / cm³', 'Urea / g per dm³', 'Glucose', 'Protein', 'Situation'].map(x => h('th', { scope: 'col' }, x)))),
          h('tbody', {}, VOLUNTEERS.map(v => h('tr', {}, h('th', { scope: 'row' }, v.id), h('td', {}, v.vol), h('td', {}, v.urea), h('td', {}, v.glucose), h('td', {}, v.protein),
            h('td', {}, rev.has(v.id) ? v.note : h('button', { class: 'btn small', onclick: () => { save({ revealed: [...rev, v.id] }); draw(); } }, 'Show')))))));
    };
    draw();
    return box;
  },
  qs: [
    { id: 'inv5_q1', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Protein is found in volunteer T’s urine. What does this suggest?',
      options: [o('The filter in the kidney is damaged, so large protein molecules are getting through', 1, 'Correct – proteins are normally too large to be filtered.'), o('T ate a high-protein meal', 0, 'Extra protein is broken down and its nitrogen leaves as urea, not as protein in urine.'), o('T is dehydrated', 0, 'Dehydration concentrates urine but does not let protein through.'), o('Protein is always in urine', 0, 'Healthy urine contains no protein.')] },
    { id: 'inv5_calc', type: 'calc', ao: 'AO2', marks: 1, cmd: 'Calculate', prompt: 'Calculate the mean urine volume of volunteers Q, R and T.', answer: 340, abs: 0.6, unit: 'cm³', solution: ['(300 + 400 + 320) ÷ 3 = 1020 ÷ 3 = 340 cm³'] },
    { id: 'inv5_adh', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Higher Tier: which volunteer is most likely to have the HIGHEST level of ADH in their blood?',
      options: [o('S – the smallest volume of the most concentrated urine', 1, 'Correct – S lost water in sweat, so more ADH was released and more water reabsorbed.'), o('P – the largest volume', 0, 'P has the LOWEST ADH: a large volume of dilute urine.'), o('R – glucose is present', 0, 'Glucose in urine is due to the high blood glucose, not ADH.'), o('T – protein is present', 0, 'Protein is due to a damaged filter.')] },
    { id: 'inv5_q2', type: 'short', ao: 'AO3', marks: 2, cmd: 'Suggest', prompt: 'Suggest ONE way this investigation could be improved to give more valid conclusions. (2 marks)',
      points: ['Use more volunteers / repeat on several days', 'Control other variables, e.g. the same food, water intake and activity before the test / measure body mass', 'So that the differences are due to the factor being studied (and results are repeatable)'] }
  ],
  conclusion: 'Write a conclusion: what do urine tests tell us about how the kidneys are working?',
  limits: ['Fictional data designed for teaching; values are rounded.', 'Only one sample per volunteer.', 'Many other factors (diet, activity, body mass) were not controlled.']
};

export const INVS = { filter: INV1, reabs: INV2, adh: INV3, dialysis: INV4, data: INV5 };

/** finished when: data requirement met, a conclusion written, and every question that counts on this pathway answered */
export function invComplete(d, id) {
  const I = INVS[id]; if (!I) return false;
  const inv = d.investigations[id] || {}, pw = pathwayOf(d);
  return I.need(inv) && (inv.conclusion || '').trim().length > 15 && I.qs.filter(q => questionCounts(q, pw)).every(q => d.answers[q.id]?.done);
}

export function openInvestigation(app, id) {
  if (id === 'datalab') return openDataLab(app);
  if (id === 'homeostasis') return openSimulator(app);
  if (id === 'treatment') return openTreatment(app);
  const I = INVS[id]; if (!I) return null;
  app.nav.exitLock();
  const store = app.store, inv = store.inv(id);
  const status = h('p', { class: 'small inv-status', role: 'status', 'aria-live': 'polite' });
  const check = () => {
    const d = store.data;
    if (invComplete(d, id) && !invDone(d, id)) { store.setInv(id, { done: true }); toast(`${INV_NAMES[id]} complete ✓`, 'info', 3500); }
    const cur = store.inv(id);
    status.textContent = invDone(d, id) ? 'Investigation complete ✓' : `To complete: ${[I.need(cur) ? null : I.needText, (cur.conclusion || '').trim().length > 15 ? null : 'write a conclusion', I.qs.filter(q => questionCounts(q, pathwayOf(d))).every(q => d.answers[q.id]?.done) ? null : 'answer the analysis questions'].filter(Boolean).join(' · ')}`;
  };
  const save = (patch) => { Object.assign(inv, patch); store.setInv(id, patch); check(); };
  const pred = h('textarea', { rows: 2, 'aria-label': 'Your prediction', placeholder: 'My prediction… because…' }); pred.value = inv.prediction || '';
  autosave(pred, (v) => save({ prediction: v }));
  const concl = h('textarea', { rows: 3, 'aria-label': 'Your conclusion', placeholder: 'My results show that… This is because…' }); concl.value = inv.conclusion || '';
  autosave(concl, (v) => save({ conclusion: v }));
  const evalTa = h('textarea', { rows: 2, 'aria-label': 'Your evaluation', placeholder: 'One limitation of this virtual investigation is…' }); evalTa.value = inv.evaluation || '';
  autosave(evalTa, (v) => save({ evaluation: v }));
  const optional = !expeditionOf(store.data).investigations.includes(id);
  const content = h('div', { class: 'inv' },
    h('p', { class: 'inv-badge small' }, h('strong', {}, 'Virtual investigation'), ' – a simulation using the expedition’s kidney model. It is NOT an AQA required practical (this topic has none). ', optional ? 'Optional in your current expedition.' : ''),
    h('section', {}, h('h3', {}, 'Aim'), h('p', {}, I.aim)),
    h('section', {}, h('h3', {}, 'Variables'), h('ul', { class: 'small' }, h('li', {}, h('strong', {}, 'Independent: '), I.vars.iv), h('li', {}, h('strong', {}, 'Dependent: '), I.vars.dv), h('li', {}, h('strong', {}, 'Control: '), I.vars.cv))),
    h('section', {}, h('h3', {}, 'Prediction'), h('label', { class: 'small' }, I.predict), pred),
    h('section', {}, h('h3', {}, 'Method'), h('ol', { class: 'small' }, I.method.map(m => h('li', {}, m)))),
    h('section', { class: 'card' }, h('h3', {}, 'Results'), I.model(app, inv, save)),
    h('section', {}, h('h3', {}, 'Analysis'), ...I.qs.map(q => h('div', { class: questionCounts(q, pathwayOf(store.data)) ? '' : 'optional-q' }, renderQuestion(q, store, { onDone: check })))),
    h('section', {}, h('h3', {}, 'Conclusion'), h('label', { class: 'small' }, I.conclusion), concl),
    h('section', {}, h('h3', {}, 'Evaluation'), h('p', { class: 'small' }, 'Limitations of this virtual investigation:'), h('ul', { class: 'small' }, I.limits.map(l => h('li', {}, l))), h('label', { class: 'small' }, 'Your evaluation (optional): how could the investigation or the model be improved?'), evalTa),
    status);
  check();
  return openModal({ title: INV_NAMES[id], wide: true, className: 'xwide', content });
}

export function openInvestigationMenu(app) {
  app.nav.exitLock();
  const d = app.store.data, ex = expeditionOf(d);
  let m;
  const item = (id, desc) => h('button', { class: 'station-btn', onclick: () => { m.close(); openInvestigation(app, id); } },
    h('span', {}, h('strong', {}, INV_NAMES[id], invDone(d, id) ? ' ✓' : ''), h('br'), h('span', { class: 'small muted' }, desc, ex.investigations.includes(id) ? '' : ' · optional in this expedition')));
  m = openModal({ title: 'Investigations and activities', wide: true, content: h('div', {},
    h('p', { class: 'small muted' }, 'Five VIRTUAL investigations and three interactive activities. None is an AQA required practical. All results come from the same kidney model as the 3D scenes.'),
    h('h3', {}, 'Virtual investigations'),
    h('div', { class: 'station-grid' },
      item('filter', 'Blood pressure, particle size and filtration (WS 2.2, 3.5)'), item('reabs', 'Energy, active transport and glucose reabsorption'),
      item('adh', 'Higher Tier: ADH level and urine volume; repeats and anomalies (WS 3.5)'), item('dialysis', 'Dialysis fluid composition and concentration gradients (WS 1.4)'),
      item('data', 'Urine tests from five fictional volunteers (MS 4a, WS 3.5)')),
    h('h3', {}, 'Interactive activities'),
    h('div', { class: 'station-grid' }, item('datalab', 'Tables ↔ bar charts of glucose, ions and urea (MS 4a)'), item('homeostasis', 'Water balance with negative feedback on and off'), item('treatment', 'Dialysis or transplant? Fictional case studies (WS 1.5)'))) });
}
export { INVESTIGATIONS };
