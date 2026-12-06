import { h, openModal, toast, autosave } from './dom.js';
import { renderQuestion } from './quiz.js';
import { runDialysis } from '../sim/renal.js';

// Evaluating kidney treatments (WS 1.5: evaluate a mechanical device vs a transplant). Three FICTIONAL case studies,
// an evidence card sort (objective) and written, self-assessed justifications. There is no single "right" treatment:
// feedback says which option the evidence most supports and why, and never marks the pupil's words by keywords.

export const CARDS = [
  { id: 'c1', t: 'No donor organ is needed, so treatment can start straight away', cat: 'dA' },
  { id: 'c2', t: 'No risk of the body rejecting it', cat: 'dA' },
  { id: 'c3', t: 'Sessions of 3–4 hours, about three times a week', cat: 'dD' },
  { id: 'c4', t: 'Strict limits on diet (salt, potassium) and on how much the person can drink', cat: 'dD' },
  { id: 'c5', t: 'Expensive to run over many years', cat: 'dD' },
  { id: 'c6', t: 'Waste and excess water build up between sessions', cat: 'dD' },
  { id: 'c7', t: 'Freedom from regular treatment sessions; a more normal life', cat: 'tA' },
  { id: 'c8', t: 'Cheaper than dialysis over the long term', cat: 'tA' },
  { id: 'c9', t: 'Works all the time, like a healthy kidney', cat: 'tA' },
  { id: 'c10', t: 'Shortage of donors – there is a waiting list', cat: 'tD' },
  { id: 'c11', t: 'The tissue type must be closely matched', cat: 'tD' },
  { id: 'c12', t: 'Risk of rejection; immunosuppressant drugs for life, which increase the risk of infection', cat: 'tD' },
  { id: 'c13', t: 'Risks of a major operation', cat: 'tD' }
];
export const CATS = { dA: 'Dialysis – advantage', dD: 'Dialysis – disadvantage', tA: 'Transplant – advantage', tD: 'Transplant – disadvantage' };

export const CASES = [
  { id: 'A', name: 'Patient A (fictional)', text: 'Aged 34 and otherwise healthy. Works full time. Their brother has offered to donate a kidney and tests show a close tissue match.', best: 'transplant',
    why: 'The evidence most supports a transplant: a well-matched living donor is available, the patient is fit for surgery, and a transplant avoids years of sessions. They would still need immunosuppressants and follow-up, and dialysis remains the back-up if the kidney is rejected.' },
  { id: 'B', name: 'Patient B (fictional)', text: 'Aged 81, with a serious heart condition that makes a major operation very risky. Lives ten minutes from the hospital and prefers not to have surgery.', best: 'dialysis',
    why: 'The evidence most supports dialysis: a major operation carries a high risk for this patient, and they prefer to avoid it. Dialysis needs no donor and has no rejection risk; living close to the hospital makes regular sessions manageable.' },
  { id: 'C', name: 'Patient C (fictional)', text: 'Aged 19, a student. No relative is a tissue match. Joined the transplant waiting list, where the wait is often several years.', best: 'both',
    why: 'The evidence most supports dialysis NOW, with a transplant when a matched donor kidney becomes available: there is no match yet, so dialysis keeps them alive while they wait; a transplant would later give a more normal life during their studies and career.' }
];
const CHOICES = [['dialysis', 'Dialysis'], ['transplant', 'Transplant'], ['both', 'Dialysis now, transplant when a match is found']];

export const TR_Q = { id: 'tr_q1', type: 'short', ao: 'AO3', marks: 4, cmd: 'Evaluate', prompt: 'Patient C has been on dialysis for a year. A matched donor kidney becomes available. Evaluate whether Patient C should have the transplant. Use evidence from the cards. (4 marks)',
  points: ['A benefit of a transplant, e.g. no more 3–4 hour sessions several times a week / fewer diet and fluid limits / more normal life while studying', 'A risk of a transplant, e.g. surgery risks / rejection / immunosuppressants for life increase infection risk', 'A comparison with continuing dialysis, e.g. dialysis has no rejection risk but only partly replaces the kidney and is expensive long-term', 'A justified conclusion, e.g. yes, because the kidney is matched and the patient is young and fit, so the long-term benefits outweigh the risks'] };

export function openTreatment(app) {
  app.nav.exitLock();
  const store = app.store, rec = store.inv('treatment');
  const sortState = { ...(rec.sort || {}) };
  const dec = { ...(rec.decisions || {}) };
  const done = () => {
    const r = store.inv('treatment');
    const ok = r.sortScore != null && CASES.every(c => (r.decisions || {})[c.id] && (store.data.observations['tr_' + c.id] || '').trim().length > 15) && store.data.answers.tr_q1?.done;
    if (ok && !r.done) { store.setInv('treatment', { done: true }); toast('Treatment evaluation complete ✓', 'info', 3500); }
    prog.textContent = `Card sort: ${r.sortScore != null ? `done (${r.sortScore}/${CARDS.length} first time)` : 'not checked yet'} · case decisions with a written justification: ${CASES.filter(c => (r.decisions || {})[c.id] && (store.data.observations['tr_' + c.id] || '').trim().length > 15).length}/3 · final question: ${store.data.answers.tr_q1?.done ? 'done' : 'not done'}`;
  };
  const prog = h('p', { class: 'small muted', role: 'status' });
  // ---- 1. evidence cards
  const sort = h('div', { class: 'tr-sort' });
  CARDS.forEach(c => {
    const sel = h('select', { 'aria-label': c.t }, h('option', { value: '' }, 'Choose…'), Object.entries(CATS).map(([k, l]) => h('option', { value: k }, l)));
    sel.value = sortState[c.id] || '';
    sel.addEventListener('change', () => { sortState[c.id] = sel.value; store.setInv('treatment', { sort: { ...sortState } }); });
    sort.append(h('div', { class: 'tr-card', 'data-id': c.id }, h('span', { class: 'small' }, c.t), sel));
  });
  const fb = h('p', { class: 'feedback', role: 'status', 'aria-live': 'polite' });
  const checkSort = h('button', { class: 'btn primary', onclick: () => {
    if (CARDS.some(c => !sortState[c.id])) { fb.textContent = 'Sort every card first.'; return; }
    const right = CARDS.filter(c => sortState[c.id] === c.cat);
    sort.querySelectorAll('.tr-card').forEach(el => { const c = CARDS.find(x => x.id === el.dataset.id); el.classList.toggle('ok', sortState[c.id] === c.cat); el.classList.toggle('bad', sortState[c.id] !== c.cat); });
    if (store.inv('treatment').sortScore == null) store.setInv('treatment', { sortScore: right.length });
    fb.className = 'feedback ' + (right.length === CARDS.length ? 'good' : 'bad');
    fb.textContent = right.length === CARDS.length ? '✔ All cards sorted correctly.' : `${right.length} of ${CARDS.length} correct. Cards outlined in red are in the wrong group – think about which treatment the statement describes, and whether it helps or harms the patient.`;
    done();
  } }, 'Check my sort');
  // ---- 2. dialysis in numbers (from the shared model)
  const dz = runDialysis({ fluid: 'good' });
  const numbers = h('ul', { class: 'small' },
    h('li', {}, `One 4-hour dialysis session in the model lowers blood urea from ${dz.start.urea.toFixed(1)} to ${dz.end.urea.toFixed(2)} g/dm³ – a urea reduction of ${Math.round(dz.urr)} %.`),
    h('li', {}, 'Between sessions, urea, ions and water build up again, because dialysis only works while the patient is connected (about 12 hours a week, compared with 168 hours for a working kidney).'),
    h('li', {}, 'Rounded, illustrative figures; not medical advice.'));
  // ---- 3. cases
  const cases = h('div', { class: 'grid3' }, CASES.map(c => {
    const out = h('p', { class: 'small tr-why', hidden: !dec[c.id] });
    const showWhy = () => { out.hidden = false; out.textContent = (dec[c.id] === c.best ? '✔ Your choice matches what the evidence most supports. ' : 'Compare your choice with this view – you may still argue for yours if you justify it. ') + c.why; };
    const seg = h('div', { class: 'seg vertical', role: 'radiogroup', 'aria-label': `Treatment for ${c.name}` }, CHOICES.map(([v, l]) => h('button', { role: 'radio', 'aria-checked': String(dec[c.id] === v), onclick: (e) => { dec[c.id] = v; seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b === e.currentTarget))); store.setInv('treatment', { decisions: { ...dec } }); showWhy(); done(); } }, l)));
    const ta = h('textarea', { rows: 3, 'aria-label': `Justify your choice for ${c.name}`, placeholder: 'Justify your choice using the evidence cards…' });
    ta.value = store.data.observations['tr_' + c.id] || '';
    autosave(ta, (v) => { store.setText('observations', 'tr_' + c.id, v); done(); });
    if (dec[c.id]) showWhy();
    return h('div', { class: 'card' }, h('h4', {}, c.name), h('p', { class: 'small' }, c.text), seg, ta, out);
  }));
  openModal({ title: 'Evaluating kidney treatments: dialysis or transplant?', wide: true, className: 'xwide', content: h('div', {},
    h('p', { class: 'small muted' }, 'WS 1.5 – evaluate the advantages and disadvantages of treating organ failure with a mechanical device (dialysis) or a transplant. The patients are fictional. Real decisions are made by patients with their doctors.'),
    h('section', { class: 'card' }, h('h3', {}, '1 · Sort the evidence'), sort, h('div', { class: 'row' }, checkSort), fb),
    h('section', { class: 'card' }, h('h3', {}, '2 · Dialysis in numbers'), numbers),
    h('section', {}, h('h3', {}, '3 · Three patients: choose and justify'), cases),
    h('section', { class: 'card' }, h('h3', {}, '4 · Final evaluation'), renderQuestion(TR_Q, store, { onDone: done })), prog) });
  done();
}
