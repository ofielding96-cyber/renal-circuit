import { h, openModal, toast } from './dom.js';
import { renderQuestion } from './quiz.js';
import { kidneyMinute, filtrationTable, SUB } from '../sim/renal.js';
import { barChartSVG, SERIES3, tableHTML } from '../content/figures.js';

// Filtration data laboratory – MS 4a: translate information between graphical and numeric form.
// Task 1: TABLE → BAR CHART (choose a scale, set the bar heights). Task 2: BAR CHART → TABLE (read values from bars).
// Then four questions that use the data. All data come from the shared kidney model (sim/renal.js).
const o = (t, ok, fb) => ({ t, ok: !!ok, fb });
const r1 = (x) => Math.round(x * 10) / 10;

/** healthy person: the model's plasma / filtrate / urine table */
export const HEALTHY = () => filtrationTable().filter(r => r.id !== 'protein');
/** a person with a very high blood glucose concentration (3.4 g/dm³): filtered glucose exceeds what the tubule can reabsorb */
export const PATIENT_GLUCOSE = 3.4;
export function patientData() {
  const k = kidneyMinute({ plasmaGlucose: PATIENT_GLUCOSE });
  return { k, rows: [
    { id: 'glucose', name: 'Glucose', plasma: PATIENT_GLUCOSE, filtrate: PATIENT_GLUCOSE, urine: Math.round(k.urineConc.glucose) },
    { id: 'ions', name: 'Ions (sodium)', plasma: SUB.ions.conc, filtrate: SUB.ions.conc, urine: r1(k.urineConc.ions) },
    { id: 'urea', name: 'Urea', plasma: SUB.urea.conc, filtrate: SUB.urea.conc, urine: Math.round(k.urineConc.urea) }
  ] };
}
export const BAR_TOL = { glucose: 0.2, ions: 0.3, urea: 0.6 };
export const READ_TOL = 1.0; // reading a bar chart to the nearest 1 g/dm³ on a 0–40 scale

export const DL_QS = () => {
  const p = patientData();
  return [
    { id: 'dl_q1', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Look at the healthy person’s data. Which substance’s concentration increases MOST from plasma to urine, and why?',
      options: [o('Urea – most of the water is reabsorbed but much of the urea is not', 1, 'Correct – the urea is concentrated as water is removed.'), o('Ions – the kidney adds ions to the urine', 0, 'The ion concentration actually falls slightly; most ions are reabsorbed.'), o('Glucose – it is filtered', 0, 'Glucose is filtered but all of it is reabsorbed, so there is none in urine.'), o('Urea – the kidney makes urea', 0, 'Urea is made in the liver.')] },
    { id: 'dl_q2', type: 'calc', ao: 'AO2', marks: 2, cmd: 'Calculate', prompt: 'Healthy person: calculate the percentage change in the concentration of ions from plasma (3.2 g/dm³) to urine (2.3 g/dm³). Give your answer to 1 decimal place.', answer: -28.1, abs: 0.15, unit: '%',
      solution: ['% change = (final − initial) ÷ initial × 100', '= (2.3 − 3.2) ÷ 3.2 × 100 = −0.9 ÷ 3.2 × 100 = −28.1 %', 'It is negative because the concentration DECREASED.'],
      alts: [{ value: 28.1, wrong: true, note: 'Right size, but the concentration fell – a decrease is a NEGATIVE percentage change.' }, { value: 39.1, wrong: true, note: 'Divide by the INITIAL value (3.2), not the final value.' }] },
    { id: 'dl_q3', type: 'calc', ao: 'AO2', marks: 2, cmd: 'Calculate', prompt: `The person with a very high blood glucose concentration filters ${p.k.glucose.filtered} mg of glucose per minute, and ${p.k.glucose.reabsorbed} mg is reabsorbed. Calculate the percentage of the filtered glucose that is reabsorbed. Give your answer to 1 decimal place.`, answer: r1(p.k.glucose.reabsorbed / p.k.glucose.filtered * 100), abs: 0.06, unit: '%',
      solution: [`% reabsorbed = ${p.k.glucose.reabsorbed} ÷ ${p.k.glucose.filtered} × 100 = ${(p.k.glucose.reabsorbed / p.k.glucose.filtered * 100).toFixed(2)} % ≈ ${r1(p.k.glucose.reabsorbed / p.k.glucose.filtered * 100)} %`],
      alts: [{ value: r1(p.k.glucose.urine / p.k.glucose.filtered * 100), wrong: true, note: 'That is the percentage that ends up in the URINE.' }] },
    { id: 'dl_q4', type: 'mcq', ao: 'AO3', marks: 1, prompt: 'Compare the two people’s urine. Suggest why the second person has glucose in their urine.',
      options: [o('So much glucose is filtered that not all of it can be reabsorbed, so some is left in the urine', 1, 'Correct – reabsorption of glucose has a limit.'), o('Their kidney filter has holes large enough for glucose', 0, 'Glucose is small and is ALWAYS filtered – in healthy people too.'), o('Their kidneys make glucose', 0, 'Kidneys do not add glucose to urine.'), o('They have too little ADH', 0, 'ADH affects water reabsorption, not glucose.')] }
  ];
};

function setAuto(store, id, score, max, extra = {}) {
  const prev = store.data.answers[id];
  if (prev && prev.done) return prev; // objective items score the first attempt
  store.setAnswer(id, { done: true, correct: score === max, correctFirst: score === max, score, max, ao: 'AO2', self: false, ...extra });
  return store.data.answers[id];
}

export function openDataLab(app) {
  app.nav.exitLock();
  const store = app.store, H = HEALTHY(), P = patientData();
  const wrap = h('div', {});
  const done = () => {
    const ids = ['dl_bar', 'dl_table', ...DL_QS().map(q => q.id)];
    if (ids.every(id => store.data.answers[id]?.done) && !store.inv('datalab').done) { store.setInv('datalab', { done: true }); toast('Filtration data laboratory complete ✓', 'info', 3500); }
  };

  // ---------------- task 1: table → bar chart
  const t1 = h('section', { class: 'card dl-task' }, h('h3', {}, 'Task 1 · Table → bar chart'),
    h('p', { class: 'small' }, 'This table shows model concentrations in a healthy person. Plot the URINE values as a bar chart: first choose a sensible scale for the y-axis, then set the height of each bar.'),
    h('div', { html: tableHTML(['Substance', 'Plasma / g per dm³', 'Filtrate / g per dm³', 'Urine / g per dm³'], H.map(r => [r.name, r.plasma, r.filtrate, r.urine]), 'Concentrations in a healthy person (model values)') }));
  let yMax = null; const vals = { glucose: 0, ions: 0, urea: 0 };
  const scaleSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'y-axis scale' }, ...[5, 20, 100].map(m => h('button', { 'aria-pressed': 'false', onclick: (e) => { yMax = m; scaleSeg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); draw1(); } }, `0 to ${m}`)));
  const preview = h('div', { class: 'dl-chart' });
  const inputs = h('div', { class: 'dl-inputs' }, ...H.map(r => {
    const inp = h('input', { type: 'number', min: 0, max: 100, step: 0.1, value: 0, class: 'text-in', id: 'dlb-' + r.id, 'aria-label': `Height of the ${r.name} bar, g per dm³` });
    inp.addEventListener('input', () => { vals[r.id] = Number(inp.value) || 0; draw1(); });
    return h('label', { class: 'small', for: 'dlb-' + r.id }, `${r.name} bar `, inp);
  }));
  const fb1 = h('p', { class: 'feedback', role: 'status', 'aria-live': 'polite' });
  const draw1 = () => {
    const m = yMax || 20;
    preview.innerHTML = barChartSVG({ groups: H.map(r => ({ label: r.name, values: [vals[r.id]] })), series: [SERIES3[2]], yMax: m, yStep: m / 5, yLabel: 'Concentration / g per dm³', title: 'Urine – your bar chart' + (yMax ? '' : ' (choose a scale)') });
  };
  const check1 = h('button', { class: 'btn primary', onclick: () => {
    if (!yMax) { fb1.textContent = 'Choose a scale first.'; return; }
    const scaleOk = yMax === 20;
    const okBars = H.filter(r => Math.abs(vals[r.id] - r.urine) <= BAR_TOL[r.id]);
    const score = (scaleOk ? 1 : 0) + (okBars.length === 3 ? 2 : okBars.length === 2 ? 1 : 0);
    const first = setAuto(store, 'dl_bar', score, 3, { ao: 'AO2' });
    fb1.className = 'feedback ' + (score === 3 ? 'good' : 'bad');
    fb1.textContent = [scaleOk ? '✔ Scale: 0–20 fits the largest value (16) and uses most of the axis.' : yMax === 5 ? '✘ Scale: the urea bar (16) would go off the top of a 0–5 axis.' : '✘ Scale: on 0–100 every bar is squashed into the bottom fifth – choose the smallest scale that fits the largest value.',
      okBars.length === 3 ? '✔ All three bars are the right height.' : `✘ Check: ${H.filter(r => !okBars.includes(r)).map(r => r.name).join(', ')}. Read the URINE column.`,
      `Marked (first attempt): ${first.score} / 3.`].join(' ');
    done();
  } }, 'Check my bar chart');
  t1.append(h('div', { class: 'row' }, h('span', { class: 'small' }, 'y-axis scale:'), scaleSeg), inputs, preview, h('div', { class: 'row' }, check1), fb1);
  draw1();

  // ---------------- task 2: bar chart → table
  const t2 = h('section', { class: 'card dl-task' }, h('h3', {}, 'Task 2 · Bar chart → table'),
    h('p', { class: 'small' }, `This bar chart shows a person whose blood glucose concentration is very high (${PATIENT_GLUCOSE} g/dm³). Read the URINE values from the bars and complete the table to the nearest 1 g/dm³ (ions to the nearest 0.5).`),
    h('div', { class: 'dl-chart', html: barChartSVG({ groups: P.rows.map(r => ({ label: r.name, values: [r.plasma, r.filtrate, r.urine] })), series: SERIES3, yMax: 40, yStep: 5, yLabel: 'Concentration / g per dm³', title: 'Person with very high blood glucose (model values)' }) }));
  const reads = {};
  const tbl = h('table', { class: 'data small' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Substance'), h('th', { scope: 'col' }, 'Urine / g per dm³'))),
    h('tbody', {}, P.rows.map(r => { const inp = h('input', { type: 'number', step: 0.5, min: 0, class: 'text-in', 'aria-label': `${r.name} in urine, g per dm³` }); inp.addEventListener('input', () => { reads[r.id] = inp.value === '' ? null : Number(inp.value); }); return h('tr', {}, h('th', { scope: 'row' }, r.name), h('td', {}, inp)); })));
  const fb2 = h('p', { class: 'feedback', role: 'status', 'aria-live': 'polite' });
  const check2 = h('button', { class: 'btn primary', onclick: () => {
    if (P.rows.some(r => reads[r.id] == null)) { fb2.textContent = 'Fill in all three values.'; return; }
    const ok = P.rows.filter(r => Math.abs(reads[r.id] - r.urine) <= READ_TOL);
    const first = setAuto(store, 'dl_table', ok.length, 3, { ao: 'AO2' });
    fb2.className = 'feedback ' + (ok.length === 3 ? 'good' : 'bad');
    fb2.textContent = `${ok.length === 3 ? '✔ All three read correctly.' : `✘ Check ${P.rows.filter(r => !ok.includes(r)).map(r => r.name).join(', ')}: use a ruler (or the edge of a sheet of paper) from the top of the bar across to the axis.`} Values from the model: ${P.rows.map(r => `${r.name} ${r.urine}`).join(', ')}. Marked (first attempt): ${first.score} / 3.`;
    done();
  } }, 'Check my table');
  t2.append(tbl, h('div', { class: 'row' }, check2), fb2, h('details', { class: 'more' }, h('summary', {}, 'Screen-reader alternative to the bar chart'), h('p', { class: 'small muted' }, 'If you cannot see the chart, this table gives the bar heights. Copy the urine values into your table and explain to your teacher how you would read them from a bar chart.'), h('div', { html: tableHTML(['Substance', 'Plasma / g per dm³', 'Filtrate / g per dm³', 'Urine / g per dm³'], P.rows.map(r => [r.name, r.plasma, r.filtrate, r.urine])) })));

  // ---------------- questions
  const t3 = h('section', { class: 'card dl-task' }, h('h3', {}, 'Task 3 · Use the data'), ...DL_QS().map(q => renderQuestion(q, store, { onDone: done })));
  wrap.append(h('p', { class: 'small muted' }, 'MS 4a: translating between tables and bar charts. All values are rounded MODEL outputs for teaching, not real patient data. Bars use patterns as well as colour.'), t1, t2, t3);
  openModal({ title: 'Filtration data laboratory', wide: true, className: 'xwide', content: wrap });
}
