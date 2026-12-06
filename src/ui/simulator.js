import { h, openModal, toast } from './dom.js';
import { renderQuestion } from './quiz.js';
import { SCENARIOS, BODY, runScenario } from '../sim/renal.js';
import { lineChartSVG, LINE2, tableHTML } from '../content/figures.js';
import { questionCounts, pathwayOf } from '../content/curriculum.js';

const o = (t, ok, fb) => ({ t, ok: !!ok, fb });
const N = 240; // minutes simulated

// Questions for the simulator (classification in content/curriculum.js: sim_q1, sim_q2 Higher Tier; sim_q3 all tiers)
export const SIM_QS = [
  { id: 'sim_q3', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Run “Drinking a large volume of water”. What happened to the volume of urine produced, with feedback ON?',
    options: [o('It increased a lot, then fell back as the blood returned to normal', 1, 'Correct – the kidneys removed the excess water.'), o('It stayed the same', 0, 'Look at the urine volume graph with feedback on.'), o('It fell to zero', 0, 'Urine volume rose, not fell.'), o('It increased and stayed high for the whole four hours', 0, 'It fell again once the excess water had been removed.')] },
  { id: 'sim_q1', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Higher Tier: compare feedback ON and OFF for “Drinking a large volume of water”. Which statement is supported by the graphs?',
    options: [o('With feedback ON, ADH fell, so less water was reabsorbed and the blood concentration returned towards normal; with feedback OFF it stayed too dilute', 1, 'Correct – this is negative feedback: the change is detected and reversed.'), o('With feedback OFF the blood returned to normal faster', 0, 'With feedback off the urine volume could not change, so the blood stayed too dilute.'), o('ADH rose when the blood became more dilute', 0, 'Less ADH is released when the blood is too dilute.'), o('There was no difference between ON and OFF', 0, 'Compare the blood concentration graphs at the end of the run.')] },
  { id: 'sim_q2', type: 'short', ao: 'AO2', marks: 3, cmd: 'Explain', prompt: 'Higher Tier: explain why the response to sweating heavily is described as negative feedback. (3 marks)',
    points: ['The blood becomes more concentrated (water lost in sweat) and this change is detected (by receptors in the brain)', 'More ADH is released (by the pituitary gland), so the kidney tubules become more permeable and more water is reabsorbed', 'This REVERSES the change: the blood concentration falls back towards normal, then less ADH is released'] }
];

export function openSimulator(app) {
  app.nav.exitLock();
  const store = app.store, reduced = !!app.settings.get('reducedMotion');
  const rec = store.inv('homeostasis');
  const runs = { ...(rec.runs || {}) };
  let scn = 'bigDrink', feedback = true, results = {}, cursor = N, timer = null;
  const charts = h('div', { class: 'sim-charts' });
  const readout = h('div', { class: 'sim-readout small', role: 'status', 'aria-live': 'polite' });
  const tableBox = h('details', { class: 'more' }, h('summary', {}, 'Show the results as a table'));
  const note = h('p', { class: 'small sim-note' });
  const qBox = h('div', {});
  const compute = () => {
    results = { on: runScenario(scn, N, { feedback: true }), off: runScenario(scn, N, { feedback: false }) };
  };
  const series = (key, fn) => {
    const out = [];
    if (feedback || runs[scn + ':on']) out.push({ name: 'Feedback ON', ...LINE2[0], points: results.on.hist.filter(p => p.t <= cursor).map(p => [p.t, fn(p)]) });
    if (!feedback || runs[scn + ':off']) out.push({ name: 'Feedback OFF (ADH fixed)', ...LINE2[1], points: results.off.hist.filter(p => p.t <= cursor).map(p => [p.t, fn(p)]) });
    return out;
  };
  const draw = () => {
    const uMax = scn === 'bigDrink' ? 16 : 2;
    charts.innerHTML = [
      lineChartSVG({ title: 'Concentration of the blood', yLabel: 'Solute (model units)', series: series('P', p => p.P), xMax: N, yMin: 270, yMax: 305, yStep: 5, band: [BODY.lo, BODY.hi, 'normal range'], cursor: cursor < N ? cursor : null }),
      lineChartSVG({ title: 'ADH in the blood (HT)', yLabel: 'ADH / % of maximum', series: series('adh', p => p.adh * 100), xMax: N, yMin: 0, yMax: 100, yStep: 25, cursor: cursor < N ? cursor : null }),
      lineChartSVG({ title: 'Volume of urine produced', yLabel: 'Urine / cm³ per minute', series: series('u', p => p.urineVol), xMax: N, yMin: 0, yMax: uMax, yStep: uMax / 4, cursor: cursor < N ? cursor : null })
    ].map(s => `<div class="sim-chart">${s}</div>`).join('');
    const R = feedback ? results.on : results.off, p = R.hist[Math.max(0, Math.min(N, cursor) - 1)];
    readout.innerHTML = '';
    readout.append(h('strong', {}, `${SCENARIOS[scn].name} · feedback ${feedback ? 'ON' : 'OFF'} · minute ${p.t}`), h('br'),
      `Blood concentration ${p.P.toFixed(1)} (normal ${BODY.lo}–${BODY.hi}) · ADH ${Math.round(p.adh * 100)} % · duct permeability ${Math.round(p.perm * 100)} % · water reabsorbed ${p.reab.toFixed(1)} % · urine ${p.urineVol.toFixed(2)} cm³/min · sweat ${p.sweat.toFixed(1)} cm³/min · body cell volume ${Math.round(p.cell * 100)} %`);
    const savedVsOff = results.off.body.lossUrine - results.on.body.lossUrine;
    note.textContent = cursor >= N ? endNote(scn, results, savedVsOff) : '';
    tableBox.querySelector('.tb')?.remove();
    const rows = results.on.hist.filter(x => x.t % 30 === 0).map(x => { const y = results.off.hist[x.t - 1]; return [String(x.t), x.P.toFixed(1), y.P.toFixed(1), String(Math.round(x.adh * 100)), x.urineVol.toFixed(2), y.urineVol.toFixed(2)]; });
    tableBox.append(h('div', { class: 'tb', html: tableHTML(['Time / min', 'Blood conc. (ON)', 'Blood conc. (OFF)', 'ADH % (ON)', 'Urine cm³/min (ON)', 'Urine cm³/min (OFF)'], rows, 'Model results every 30 minutes') }));
  };
  const run = () => {
    clearInterval(timer);
    compute();
    runs[scn + ':' + (feedback ? 'on' : 'off')] = true;
    store.setInv('homeostasis', { runs: { ...runs } });
    const go = () => { cursor = N; draw(); finishCheck(); };
    if (reduced) { go(); return; }
    cursor = 1; draw();
    timer = setInterval(() => { cursor = Math.min(N, cursor + 6); draw(); if (cursor >= N) { clearInterval(timer); finishCheck(); } }, 40);
  };
  const finishCheck = () => {
    const ids = Object.keys(runs), on = ids.some(k => k.endsWith(':on')), off = ids.some(k => k.endsWith(':off')), scns = new Set(ids.map(k => k.split(':')[0]));
    if (!qBox.childNodes.length && on && off) {
      qBox.append(h('h4', {}, 'Questions'), ...SIM_QS.map(q => renderQuestion(q, store, { onDone: finishCheck })));
    }
    const qsOk = SIM_QS.filter(q => questionCounts(q, pathwayOf(store.data))).every(q => store.data.answers[q.id]?.done);
    if (on && off && scns.size >= 3 && qsOk && !store.inv('homeostasis').done) { store.setInv('homeostasis', { done: true }); toast('Homeostasis simulator complete ✓', 'info', 3500); }
    prog.textContent = `Scenarios explored: ${scns.size} of 6 (explore at least 3) · feedback ON run: ${on ? '✓' : '–'} · feedback OFF run: ${off ? '✓' : '–'}${qsOk ? '' : ' · then answer the questions'}`;
  };
  const scSel = h('select', { id: 'sim-scn', 'aria-label': 'Scenario' }, Object.entries(SCENARIOS).map(([k, s]) => h('option', { value: k }, s.name)));
  scSel.value = scn; scSel.addEventListener('change', () => { scn = scSel.value; run(); });
  const fbSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Negative feedback' }, ...[[true, 'Feedback ON'], [false, 'Feedback OFF']].map(([v, l]) => h('button', { 'aria-pressed': String(v === feedback), onclick: (e) => { feedback = v; fbSeg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); run(); } }, l)));
  const prog = h('p', { class: 'small muted' });
  openModal({ title: 'Homeostasis simulator: water balance and negative feedback', wide: true, className: 'xwide', onClose: () => clearInterval(timer), content: h('div', {},
    h('p', { class: 'small muted' }, 'A simplified MODEL of an adult’s body water over four hours, using the same kidney model as the rest of the expedition. With feedback ON, the brain detects the blood concentration and the pituitary gland changes ADH release. With feedback OFF, ADH is fixed at its normal level, so the kidneys cannot respond. Thirst and drinking are set by the scenario, not by the model.'),
    h('div', { class: 'row' }, h('label', { for: 'sim-scn', class: 'small' }, 'Scenario '), scSel, fbSeg, h('button', { class: 'btn small', onclick: run }, '↻ Run again')),
    readout, charts, note, tableBox, prog,
    h('details', { class: 'more' }, h('summary', {}, 'How the model works (and its limits)'), h('ul', { class: 'small' },
      h('li', {}, 'Each minute: water in (drinks) minus water out (breath, sweat, urine) changes the body water; dissolved solutes come from food and leave in sweat and urine.'),
      h('li', {}, 'Blood concentration = solute ÷ body water. ADH rises when the blood is too concentrated and falls when it is too dilute (negative feedback).'),
      h('li', {}, 'ADH sets the permeability of the collecting ducts, which sets how much water is reabsorbed and the urine volume (shared kidney model).'),
      h('li', {}, 'Limits: rounded typical values; no thirst, no hormone delay other than a simple time constant; not a medical model.'))),
    qBox) });
  run();
}

function endNote(scn, R, saved) {
  const on = R.on.hist.at(-1), off = R.off.hist.at(-1);
  if (scn === 'bigDrink') return `Feedback ON: ADH fell, urine volume rose to ${Math.max(...R.on.hist.map(p => p.urineVol)).toFixed(1)} cm³/min and the blood returned to ${on.P.toFixed(1)}. Feedback OFF: urine stayed at ${off.urineVol.toFixed(1)} cm³/min and the blood stayed too dilute (${off.P.toFixed(1)}) – body cells would swell.`;
  if (scn === 'normal') return 'In normal conditions the blood concentration stays inside the normal range and ADH barely changes.';
  if (saved > 1) return `Feedback ON: ADH rose, so the kidneys reabsorbed more water and saved about ${Math.round(saved)} cm³ of water compared with feedback OFF over four hours. The kidneys can REDUCE water loss but cannot replace water already lost – drinking is needed too.`;
  return `End of run: blood concentration ${on.P.toFixed(1)} with feedback ON and ${off.P.toFixed(1)} with feedback OFF.`;
}
