import { qMeta } from '../content/curriculum.js';
import { h, autosave } from './dom.js';

// Renders any question type and records the pupil's response in the store.
// Written answers are SELF-ASSESSED against indicative marking points – the
// app deliberately does not pretend to mark free text with keyword matching.

function seededShuffle(arr, seedStr) {
  let s = 0; for (const c of seedStr) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { s = (s * 1103515245 + 12345) >>> 0; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  if (a.every((x, i) => x === arr[i]) && a.length > 1) [a[0], a[1]] = [a[1], a[0]];
  return a;
}

const AO_TITLE = { AO1: 'AO1: knowledge and understanding', AO2: 'AO2: applying knowledge', AO3: 'AO3: analysing, interpreting and evaluating' };
const aoTag = (q) => h('span', { class: 'tag ao', title: AO_TITLE[q.ao || 'AO1'] }, q.ao || 'AO1');
const cmdTag = (q) => q.cmd ? h('span', { class: 'tag cmd', title: COMMAND_WORDS[q.cmd] || '' }, `Command word: ${q.cmd}`) : null;
export const COMMAND_WORDS = {
  Describe: 'Recall facts, events or a process in an accurate way. You do not need to give reasons.',
  Explain: 'Make something clear, or give reasons why something happens. Use “because” and “so”.',
  Compare: 'Describe similarities AND/OR differences. Write about both things in each sentence.',
  Evaluate: 'Use the information to consider evidence for and against, and reach a judgement.',
  Suggest: 'Apply what you know to a new situation. There may be more than one acceptable answer.',
  Calculate: 'Work out a numerical answer. Show your working and give units.',
  Plan: 'Write a method: what you would do, measure and control, in a logical order.',
  Name: 'Only a short answer is needed – no explanation.',
  Identify: 'Name or pick out something from the information given.'
};
const marksTag = (q) => q.marks ? h('span', { class: 'tag marks' }, `${q.marks} mark${q.marks > 1 ? 's' : ''}`) : null;

export function renderQuestion(q, store, { onDone, compact = false } = {}) {
  const wrap = h('div', { class: `question q-${q.type}` });
  const meta = qMeta(q);
  wrap.append(h('div', { class: 'q-head' }, aoTag(q), marksTag(q), cmdTag(q), q.type === 'short' || q.type === 'extended' ? h('span', { class: 'tag self', title: 'You mark this yourself using the mark scheme' }, 'Self-assessed') : null,
    meta.tier === 'H' ? h('span', { class: 'tag ht q-tier', title: 'Higher Tier only: optional on the Foundation pathway' }, 'Higher Tier only') : null,
    meta.bio ? h('span', { class: 'tag bio q-tier', title: 'Separate Biology only; examined at Foundation and Higher Tier' }, 'Biology only') : null,
    meta.cls === 'beyond' ? h('span', { class: 'tag ext q-tier', title: 'Enrichment: never counted in GCSE scores' }, 'Beyond GCSE') : null,
    meta.cls === 'support' ? h('span', { class: 'tag q-tier', title: 'Supporting context: skill practice beyond the minimum specification wording' }, 'Context') : null));
  wrap.append(h('p', { class: 'q-prompt' }, q.prompt));
  if (q.figure) wrap.append(h('div', { class: 'q-figure', html: q.figure }));
  const fb = h('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' });
  const rec = () => store.answer(q.id) || {};
  const finish = (patch) => { store.setAnswer(q.id, { ...patch, done: true, max: q.marks || 1, ao: q.ao || 'AO1', self: q.type === 'short' || q.type === 'extended' }); onDone && onDone(q); };
  const R = { mcq, order, match, short, extended, calc }[q.type];
  R && R();
  wrap.append(fb);
  return wrap;

  function mcq() {
    const list = h('div', { class: 'options', role: 'group', 'aria-label': 'Answer options' });
    const prev = rec();
    q.options.forEach((opt, i) => {
      const b = h('button', { class: 'option', type: 'button' }, h('span', { class: 'opt-letter' }, 'ABCD'[i] || '•'), h('span', {}, opt.t));
      b.addEventListener('click', () => {
        const r = rec();
        const attempts = (r.attempts || 0) + 1;
        if (opt.ok) {
          b.classList.add('correct');
          list.querySelectorAll('button').forEach(x => x.disabled = true);
          fb.className = 'feedback good'; fb.textContent = '✔ ' + opt.fb;
          finish({ attempts, correct: true, correctFirst: attempts === 1 && !r.done, score: attempts === 1 ? (q.marks || 1) : 0, choice: i });
        } else {
          b.classList.add('wrong'); b.disabled = true;
          fb.className = 'feedback bad'; fb.textContent = '✘ Not quite. ' + opt.fb + ' Try again.';
          store.setAnswer(q.id, { attempts });
        }
      });
      list.append(b);
    });
    wrap.append(list);
    if (prev.done) {
      const i = q.options.findIndex(x => x.ok);
      list.children[i].classList.add('correct');
      list.querySelectorAll('button').forEach(x => x.disabled = true);
      fb.className = 'feedback good'; fb.textContent = `✔ ${q.options[i].fb} ${prev.correctFirst ? '(Correct first time.)' : `(Answered after ${prev.attempts} attempts.)`}`;
    }
  }

  function order() {
    const prev = rec();
    let items = prev.order || seededShuffle(q.items, q.id);
    const ol = h('ol', { class: 'order-list' });
    const draw = (marks) => {
      ol.innerHTML = '';
      items.forEach((it, i) => {
        const li = h('li', { class: marks ? (marks[i] ? 'ok' : 'no') : '' },
          h('span', { class: 'ord-n' }, i + 1),
          h('span', { class: 'ord-t' }, it),
          h('span', { class: 'ord-btns' },
            h('button', { class: 'mini', type: 'button', 'aria-label': `Move ${it} up`, disabled: i === 0 || !!rec().done, onclick: () => { [items[i - 1], items[i]] = [items[i], items[i - 1]]; draw(); ol.querySelectorAll('button')[Math.max(0, (i - 1) * 2)]?.focus(); } }, '▲'),
            h('button', { class: 'mini', type: 'button', 'aria-label': `Move ${it} down`, disabled: i === items.length - 1 || !!rec().done, onclick: () => { [items[i + 1], items[i]] = [items[i], items[i + 1]]; draw(); } }, '▼')));
        ol.append(li);
      });
    };
    draw(prev.done ? items.map((x, i) => x === q.items[i]) : null);
    const check = h('button', { class: 'btn primary', type: 'button', disabled: prev.done }, 'Check order');
    const reveal = h('button', { class: 'btn', type: 'button', hidden: true }, 'Show correct order');
    check.addEventListener('click', () => {
      const marks = items.map((x, i) => x === q.items[i]);
      const n = marks.filter(Boolean).length;
      const attempts = (rec().attempts || 0) + 1;
      // marks come from the FIRST attempt only: full marks, or 1 fewer if it had one pair of items swapped
      const firstN = attempts === 1 ? n : (rec().firstN ?? 0);
      if (attempts === 1) store.setAnswer(q.id, { firstN: n });
      draw(marks);
      if (n === items.length) {
        fb.className = 'feedback good'; fb.textContent = '✔ ' + (q.fb || 'Perfect sequence.');
        check.disabled = true; reveal.hidden = true;
        finish({ attempts, correct: true, correctFirst: attempts === 1, score: attempts === 1 ? q.marks : (firstN >= items.length - 2 ? Math.max(0, q.marks - 1) : 0), order: items.slice() });
      } else {
        const firstWrong = marks.indexOf(false);
        fb.className = 'feedback bad';
        fb.textContent = `${n} of ${items.length} are in the right place. Hint: what comes after "${items[firstWrong - 1] || 'the start'}"? ${q.hint || ''}`;
        store.setAnswer(q.id, { attempts, order: items.slice() });
        if (attempts >= 3) reveal.hidden = false;
      }
    });
    reveal.addEventListener('click', () => {
      items = q.items.slice(); draw(items.map(() => true));
      fb.className = 'feedback'; fb.textContent = 'Correct order shown. Read it through, then try to recall it without looking.';
      check.disabled = true; reveal.hidden = true;
      finish({ attempts: rec().attempts, correct: false, score: 0, order: items.slice() });
    });
    wrap.append(ol, h('div', { class: 'row' }, check, reveal));
  }

  function match() {
    const prev = rec();
    const sels = [];
    const tbl = h('div', { class: 'match' });
    const opts = seededShuffle([...new Set(q.choices.map(c => c.trim()))], q.id + 'c'); // duplicate answers (e.g. two “Filtered” rows) appear once
    q.pairs.forEach((p, i) => {
      const sel = h('select', { 'aria-label': `Answer for ${p.left}` }, h('option', { value: '' }, 'Choose…'), ...opts.map(c => h('option', { value: c }, c)));
      if (prev.picks && prev.picks[i]) sel.value = prev.picks[i];
      sel.disabled = !!prev.done;
      sels.push(sel);
      tbl.append(h('div', { class: 'match-row' }, h('span', { class: 'match-left' }, p.left), sel, h('span', { class: 'match-mark', 'aria-hidden': 'true' })));
    });
    const check = h('button', { class: 'btn primary', type: 'button', disabled: !!prev.done }, 'Check answers');
    const reveal = h('button', { class: 'btn', type: 'button', hidden: true }, 'Show answers');
    const mark = () => {
      let n = 0;
      sels.forEach((s, i) => { const ok = s.value === q.pairs[i].answer.trim(); if (ok) n++; const m = tbl.children[i].querySelector('.match-mark'); m.textContent = ok ? '✔' : '✘'; tbl.children[i].className = 'match-row ' + (ok ? 'ok' : 'no'); });
      return n;
    };
    if (prev.done) mark();
    check.addEventListener('click', () => {
      if (sels.some(s => !s.value)) { fb.className = 'feedback'; fb.textContent = 'Choose an answer for every row first.'; return; }
      const n = mark(), attempts = (rec().attempts || 0) + 1;
      const picks = sels.map(s => s.value);
      // marks come from the FIRST attempt only (1 mark per correct row, scaled to the question's marks)
      const score = attempts === 1 ? Math.round(n / q.pairs.length * (q.marks || q.pairs.length)) : (rec().firstScore ?? 0);
      if (attempts === 1) store.setAnswer(q.id, { firstScore: score });
      if (n === q.pairs.length) {
        fb.className = 'feedback good'; fb.textContent = '✔ All correct. ' + (q.fb || '');
        sels.forEach(s => s.disabled = true); check.disabled = true; reveal.hidden = true;
        finish({ attempts, correct: true, correctFirst: attempts === 1, score, picks });
      } else {
        fb.className = 'feedback bad'; fb.textContent = `${n} of ${q.pairs.length} correct. Change the rows marked ✘ and check again.`;
        store.setAnswer(q.id, { attempts, picks });
        if (attempts >= 2) reveal.hidden = false;
      }
    });
    reveal.addEventListener('click', () => {
      sels.forEach((s, i) => { s.value = q.pairs[i].answer; s.disabled = true; }); mark();
      fb.className = 'feedback'; fb.textContent = 'Answers shown. Cover them up and test yourself again later.';
      check.disabled = true; reveal.hidden = true;
      finish({ attempts: rec().attempts, correct: false, score: rec().firstScore ?? 0, picks: sels.map(s => s.value) });
    });
    wrap.append(tbl, h('div', { class: 'row' }, check, reveal));
  }

  function writing(extended) {
    const prev = rec();
    const ta = h('textarea', { rows: extended ? 9 : (compact ? 3 : 4), 'aria-label': 'Your answer', placeholder: q.placeholder || (extended ? 'Plan your answer first, then write in full sentences.' : 'Write your answer here…') });
    ta.value = prev.text || '';
    const wc = h('span', { class: 'wordcount' });
    const upd = () => { wc.textContent = `${ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0} words`; };
    upd();
    autosave(ta, (v) => store.setAnswer(q.id, { text: v }), 400, upd);
    const showBtn = h('button', { class: 'btn primary', type: 'button' }, extended ? 'Show indicative content & levels' : 'Show marking points');
    const scheme = h('div', { class: 'scheme', hidden: true });
    wrap.append(ta, h('div', { class: 'row' }, showBtn, wc), scheme);
    const build = () => {
      scheme.innerHTML = '';
      scheme.hidden = false; showBtn.hidden = true;
      const r = rec();
      scheme.append(h('p', { class: 'scheme-note' }, extended
        ? 'Indicative content – you do not need every point. Tick the points your answer includes, then choose the level that best matches the quality of your answer.'
        : `Tick each point your answer includes. Award yourself 1 mark per point, up to ${q.marks}. Be honest – this is how examiners think.`));
      const ticks = r.ticks || [];
      const boxes = q.points.map((p, i) => {
        const cb = h('input', { type: 'checkbox', id: `${q.id}-p${i}` }); cb.checked = !!ticks[i];
        return h('label', { class: 'point', for: `${q.id}-p${i}` }, cb, h('span', {}, p));
      });
      scheme.append(h('div', { class: 'points' }, boxes));
      if (extended || q.cmd === 'Explain' || q.cmd === 'Evaluate' || q.cmd === 'Plan') scheme.append(linkCheck(ta.value, q));
      let levelSel = null, markSel = null;
      if (extended) {
        scheme.append(h('h4', {}, 'Level descriptors'));
        const lv = h('div', { class: 'levels' });
        q.levels.forEach(L => {
          const rb = h('input', { type: 'radio', name: q.id + '-lvl', value: L.level }); if (r.level === L.level) rb.checked = true;
          lv.append(h('label', { class: 'level' }, rb, h('span', {}, h('strong', {}, `Level ${L.level} (${L.marks} marks): `), L.desc)));
        });
        scheme.append(lv);
        markSel = h('select', { 'aria-label': `Your mark out of ${q.marks}` }, ...Array.from({ length: q.marks + 1 }, (_, n) => h('option', { value: n }, `${n} / ${q.marks}`)));
        if (r.score != null) markSel.value = r.score;
        scheme.append(h('div', { class: 'row' }, h('label', {}, `My mark: `, markSel)));
        levelSel = lv;
        if (q.tip) scheme.append(h('div', { class: 'tip' }, q.tip));
        if (q.misconceptions) scheme.append(h('details', { class: 'misc' }, h('summary', {}, 'Common errors that lose marks'), h('ul', {}, q.misconceptions.map(m => h('li', {}, m)))));
        if (q.model) {
          const mb = h('details', { class: 'model' }, h('summary', {}, 'Model answer (Level 3) – compare after marking'), h('p', {}, q.model));
          scheme.append(mb);
        }
      }
      const save = h('button', { class: 'btn primary', type: 'button' }, 'Save self-assessment');
      const out = h('span', { class: 'saved' });
      save.addEventListener('click', () => {
        const tk = boxes.map(b => b.querySelector('input').checked);
        let score;
        if (extended) {
          const chosen = levelSel.querySelector('input:checked');
          if (!chosen) { out.textContent = 'Choose a level first.'; return; }
          score = Number(markSel.value);
          finish({ text: ta.value, ticks: tk, level: Number(chosen.value), score });
        } else {
          score = Math.min(q.marks, tk.filter(Boolean).length);
          finish({ text: ta.value, ticks: tk, score });
        }
        out.textContent = `Saved: ${score} / ${q.marks}`;
      });
      scheme.append(h('div', { class: 'row' }, save, out));
      if (r.done) out.textContent = `Saved: ${r.score} / ${q.marks}`;
    };
    showBtn.addEventListener('click', () => {
      if (!ta.value.trim()) { fb.className = 'feedback'; fb.textContent = 'Have a go at writing your answer first – then compare it with the marking points.'; ta.focus(); return; }
      fb.textContent = ''; store.setAnswer(q.id, { text: ta.value }); build();
    });
    if (prev.done) build();
  }
  // numerical answer: accepts equivalent forms (0.0005, 5 × 10^-4, 5e-4, 1/2000) and sensible rounding
  function calc() {
    const prev = rec();
    const inp = h('input', { type: 'text', class: 'text-in calc-in', inputmode: 'decimal', 'aria-label': `Your answer${q.unit ? ' in ' + q.unit : ''}`, placeholder: 'e.g. 0.25 or 2.5 × 10^-1', value: prev.value || '' });
    const unit = q.unit ? h('span', { class: 'calc-unit' }, q.unit) : null;
    const work = h('textarea', { rows: 2, 'aria-label': 'Your working (optional)', placeholder: 'Working (optional, but always show it in an exam)' }); work.value = prev.working || '';
    autosave(work, (v) => store.setAnswer(q.id, { working: v }), 400);
    const check = h('button', { class: 'btn primary', type: 'button', disabled: !!prev.done }, 'Check');
    const sol = h('div', { class: 'scheme', hidden: true }, h('h4', {}, 'Worked solution'), ...(q.solution || []).map(x => h('p', { class: 'small' }, x)));
    const showSol = () => { sol.hidden = false; };
    check.addEventListener('click', () => {
      const v = parseNumber(inp.value);
      if (v == null) { fb.className = 'feedback'; fb.textContent = 'Type a number. You can use decimals, fractions (1/4) or standard form (2.5 × 10^-3 or 2.5e-3).'; return; }
      const attempts = (rec().attempts || 0) + 1;
      const res = checkCalc(q, v, inp.value);
      if (res.ok) {
        fb.className = 'feedback good'; fb.textContent = '✔ ' + (q.fb || 'Correct.') + (res.note ? ' ' + res.note : '');
        check.disabled = true; inp.disabled = true; showSol();
        finish({ attempts, correct: true, correctFirst: attempts === 1, score: attempts === 1 ? (q.marks || 1) : Math.max(0, (q.marks || 1) - 1), value: inp.value, working: work.value });
      } else {
        fb.className = 'feedback bad'; fb.textContent = '✘ ' + (res.hint || 'Not quite. Check your working and units.') + (attempts >= 2 ? ' The worked solution is shown below.' : ' Try again.');
        store.setAnswer(q.id, { attempts, value: inp.value });
        if (attempts >= 2) { showSol(); if (attempts >= 3) finish({ attempts, correct: false, score: 0, value: inp.value }); }
      }
    });
    wrap.append(h('div', { class: 'row calc-row' }, inp, unit, check), work, sol);
    if (prev.done) { inp.disabled = true; fb.className = prev.correct ? 'feedback good' : 'feedback'; fb.textContent = prev.correct ? `✔ Correct${prev.correctFirst ? ' first time' : ''}.` : 'Worked solution shown.'; showSol(); }
  }
  function short() { writing(false); }
  function extended() { writing(true); }
}


// ---- linked-explanation check (extended / explain answers) ----
// Counts causal links in the pupil's own answer and shows how to turn a statement into a linked explanation.
const LINKS = /\b(because|so that|so|therefore|which means|this means|meaning|as a result|this increases|this decreases|which increases|which decreases|leading to|allows|this allows|in order to|due to)\b/gi;
export function countLinks(text) { return (String(text).match(LINKS) || []).length; }
function linkCheck(text, q) {
  const sentences = String(text).split(/(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean);
  const linked = sentences.filter(x => countLinks(x) > 0).length;
  const box = h('div', { class: 'link-check' },
    h('h4', {}, 'Linking check'),
    h('p', { class: 'small' }, sentences.length
      ? `${linked} of your ${sentences.length} sentence${sentences.length === 1 ? '' : 's'} use a linking word (because, so, therefore, which means…). `
      : 'No sentences found yet. ',
      linked < Math.max(2, Math.ceil(sentences.length / 2))
        ? 'Higher-level answers link each point to its consequence. Try rewriting a statement as: feature → so / because → effect on how the cell carries out its function.'
        : 'Good – your answer links ideas. Check each link is scientifically correct and leads to the question’s point.'));
  if (q.chains && q.chains.length) box.append(h('ul', { class: 'small chains' }, q.chains.map(([weak, strong]) =>
    h('li', {}, h('span', { class: 'weak' }, 'Statement: ', weak), h('br'), h('span', { class: 'strong' }, 'Linked: ', strong)))));
  box.append(h('p', { class: 'small muted' }, 'This check only counts linking words – it cannot judge whether the science is correct. Use the marking points for that.'));
  return box;
}


// ---- numbers ----
const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
/** parse a pupil's number: 0.25, .25, 1/4, 2.5 × 10^-1, 2.5x10-1, 2.5 × 10⁻¹, 2.5e-1, 1,000, 25% (→ 25) */
export function parseNumber(str) {
  let s = String(str ?? '').trim().toLowerCase();
  if (!s) return null;
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, m => '^' + [...m].map(c => SUP[c]).join(''));
  s = s.replace(/[−–]/g, '-').replace(/\s+/g, '').replace(/%$/, '').replace(/[a-zµμ]+$/i, m => /^e/.test(m) ? m : ''); // drop trailing units
  if (!s) return null;
  s = s.replace(/^[x×](?=\d)/, ''); // magnifications written ×400
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  s = s.replace(/,/g, '.');
  let m = s.match(/^(-?\d*\.?\d+)(?:[x×*·]10\^?\(?(-?\d+)\)?)$/);
  if (m) return Number(m[1]) * 10 ** Number(m[2]);
  m = s.match(/^10\^\(?(-?\d+)\)?$/); if (m) return 10 ** Number(m[1]);
  m = s.match(/^(-?\d*\.?\d+)\/(\d*\.?\d+)$/); if (m) return Number(m[2]) ? Number(m[1]) / Number(m[2]) : null;
  m = s.match(/^(-?\d*\.?\d+):1$/); if (m) return Number(m[1]);
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
/** q.answer (number), q.tol (relative, default 0.02 = 2 %), q.abs (absolute tolerance), q.alts [{value, note}] equivalent answers in other units, q.wrong [{value, hint}] */
export function checkCalc(q, v, raw) {
  const close = (a, b) => { const tol = q.abs != null ? q.abs : Math.abs(b) * (q.tol ?? 0.02); return Math.abs(a - b) <= tol + 1e-12; };
  if (close(v, q.answer)) {
    if (q.form === 'sf' && raw != null && !isStandardForm(raw)) return { ok: false, hint: 'Your value is right – now write it in standard form, A × 10ⁿ with 1 ≤ A < 10 (for example 8.19 × 10^5).' };
    return { ok: true };
  }
  for (const a of q.alts || []) if (close(v, a.value)) return { ok: !a.wrong, note: a.note, hint: a.note };
  for (const w of q.wrong || []) { const tol = Math.abs(w.value) * 0.02; if (Math.abs(v - w.value) <= tol) return { ok: false, hint: w.hint }; }
  if (q.answer !== 0 && Math.abs(v / q.answer) > 0) {
    const r = Math.log10(Math.abs(v / q.answer));
    if (Math.abs(r - Math.round(r)) < 0.01 && Math.round(r) !== 0) return { ok: false, hint: `Your answer is ${10 ** Math.abs(Math.round(r))} times too ${r > 0 ? 'large' : 'small'} – check your unit conversion.` };
  }
  return { ok: false };
}

/** true if the pupil wrote A × 10^n with 1 ≤ |A| < 10 (also accepts 8.19e5 and superscripts) */
export function isStandardForm(str) {
  let s = String(str ?? '').trim().toLowerCase().replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, m => '^' + [...m].map(c => SUP[c]).join(''));
  s = s.replace(/[−–]/g, '-').replace(/\s+/g, '').replace(/[a-zµμ]+$/i, m => /^e/.test(m) ? m : '');
  const m = s.match(/^-?(\d+(?:\.\d+)?)(?:[x×*·]10\^?\(?-?\d+\)?|e-?\d+)$/);
  if (!m) return false;
  const a = Number(m[1]); return a >= 1 && a < 10;
}
