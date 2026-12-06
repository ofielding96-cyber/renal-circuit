import { h, openModal, autosave } from './dom.js';
import { CHECKPOINTS, STOPS } from '../content/stops.js';
import { HOTSPOTS } from '../content/hotspots.js';
import { CHALLENGES, EXAM } from '../content/questions.js';
import { VOCAB, SYL, PARTS } from '../content/vocab.js';
import { FIELD_TASKS } from '../content/fieldtasks.js';
import { renderQuestion } from './quiz.js';
import { computeProgress, checkpointStatus, BADGES, examSectionDone, invDone, challengeDone, certificateReady, expeditionScope, fieldTaskComplete, examQuestions, INV_NAMES, INVESTIGATIONS, countedQs } from '../core/progress.js';
import { pathwayOf, vocabClass, vocabBio, CLS, hotspotOptional, HOTSPOT_CLASS } from '../content/curriculum.js';
import { printReport, downloadReport, openCertificate, aoBreakdown } from './report.js';
import { openInvestigation, INVS } from './investigations.js';
import { DL_QS } from './datalab.js';
import { SPECIMENS } from './scale.js';

const VL = Object.fromEntries(Object.entries(VOCAB).map(([k, v]) => [k.toLowerCase(), v]));
const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const VOCAB_RE = new RegExp('\\b(' + Object.keys(VOCAB).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(s|es)?\\b', 'gi');
export function highlightVocab(text) {
  return esc(text).replace(VOCAB_RE, (m, term) => { const k = term.toLowerCase(); return VL[k] ? `<mark class="kw" tabindex="0" title="${esc(VL[k])}">${m}</mark>` : m; });
}

export const OBS_PROMPTS = {
  cp_body: 'Which organs remove water from the body? Which one is controlled? Where is urea made, and from what?',
  cp_kidney: 'Describe what you saw inside the kidney. How are blood and filtrate kept separate in a nephron?',
  cp_filter: 'Which particles were filtered and which stayed in the blood? What decided this?',
  cp_reabs: 'What was reabsorbed in the tubule, and how? What happened to the amount and the concentration of urea?',
  cp_loop: 'What happened to the water and ions as the filtrate travelled further along the tubules?',
  cp_adh: 'What happened to the collecting duct, the water and the urine when you changed the ADH level? (Foundation: how do the kidneys respond to too much or too little water?)',
  cp_urine: 'What does urine contain, and what does it NOT contain in a healthy person? Why is this excretion and not egestion?',
  cp_treat: 'How does a dialysis machine remove urea but keep glucose? Would you choose dialysis or a transplant, and why?'
};
const STARTERS = ['I observed that…', 'This happens because…', 'This means that…', 'Compared with…', 'The evidence suggests…'];
export const PREDICTIONS = [
  { id: 'p1', q: 'Predict which substances in the blood will be filtered out in the kidney, and which will stay in the blood.' },
  { id: 'p2', q: 'Predict what happens to the CONCENTRATION of urea as filtrate travels along the tubule. Will the AMOUNT of urea go up too?' },
  { id: 'p3', q: 'Predict how the volume and concentration of your urine change on a hot day when you drink little water. Explain why.' },
  { id: 'p4', q: 'Predict what must be in dialysis fluid so that urea is removed from the blood but glucose is not.' }
];
export const SUMMARY_PROMPT = 'Summarise what you have learned about how the kidneys keep the body’s water and nitrogen balance: where urea comes from (HT), how water is lost, filtration and selective reabsorption, how the kidneys control water balance (HT: ADH and negative feedback), what is in urine, and how kidney failure is treated.';

// ---------- labelled diagrams: labels unlock as the matching hotspots are discovered ----------
const DIAG = {
  system: { title: 'The urinary system and liver', note: 'Schematic, not to scale. Front view.',
    svg: '<ellipse cx="180" cy="125" rx="95" ry="112" fill="#ffffff08" stroke="#55687a"/><path d="M120 70 q60 -25 120 0 q-10 40 -60 40 q-50 0 -60 -40z" fill="#8a4a2a" stroke="#c07a4a"/>'
      + '<path d="M140 120 c-12 -2 -18 12 -14 26 c4 14 18 16 20 6 c-4 -6 -4 -16 0 -22 c2 -6 0 -10 -6 -10z" fill="#9c3b36" stroke="#d9654e"/><path d="M220 120 c12 -2 18 12 14 26 c-4 14 -18 16 -20 6 c4 -6 4 -16 0 -22 c-2 -6 0 -10 6 -10z" fill="#9c3b36" stroke="#d9654e"/>'
      + '<path d="M146 146 q10 40 26 64M214 146 q-10 40 -26 64" stroke="#e8cc88" stroke-width="3" fill="none"/><ellipse cx="180" cy="214" rx="22" ry="14" fill="#e8cc8866" stroke="#e8cc88"/><path d="M180 228 v14" stroke="#e8cc88" stroke-width="3"/>'
      + '<path d="M180 40 v170" stroke="#c0392b" stroke-width="4"/><path d="M180 132 h-36M180 132 h36" stroke="#c0392b" stroke-width="2.5"/>',
    labels: [['h_liver', 'Liver (makes urea – HT)', 160, 80, 20, 40], ['h_kidneys', 'Kidney', 225, 140, 300, 120], ['h_renal_artery', 'Renal artery', 165, 132, 20, 132], ['h_tract', 'Ureter', 152, 175, 20, 185], ['h_u_bladder', 'Bladder → urethra', 200, 214, 290, 228]] },
  nephron: { title: 'A nephron and its blood supply', note: 'Schematic, not to scale: the real loop is far longer relative to its width. Amber = filtrate; red = blood.',
    svg: '<circle cx="70" cy="60" r="20" fill="none" stroke="#e8cc88" stroke-width="3"/><circle cx="70" cy="60" r="10" fill="#c0392b"/><path d="M25 40 L62 55M62 66 L30 95" stroke="#c0392b" stroke-width="3"/>'
      + '<path d="M90 60 c20 -20 40 20 60 0 s30 20 20 40 L170 200 q10 20 20 0 L190 90 c0 -20 30 -40 50 -20 s30 10 40 -5" fill="none" stroke="#e8cc88" stroke-width="5"/>'
      + '<path d="M290 20 V235" stroke="#e8cc88" stroke-width="7"/><path d="M30 95 c40 20 80 10 120 30 s30 70 50 90 s30 -60 60 -80" fill="none" stroke="#b03050" stroke-width="2" stroke-dasharray="4 3"/>',
    labels: [['h_g_pressure', 'Glomerulus (filtration)', 70, 60, 10, 20], ['h_n_route', 'Capsule', 80, 45, 110, 15], ['h_p_glucose', 'First part of tubule: reabsorption', 140, 55, 150, 115], ['h_l_loop', 'Loop of Henle', 180, 210, 115, 238], ['h_n_dct', 'Further tubule', 240, 70, 225, 35], ['h_d_water', 'Collecting duct (ADH acts – HT)', 290, 150, 300, 150], ['h_n_blood', 'Capillaries (blood)', 120, 122, 20, 150]] }
};
export function cellDiagram(key, found) {
  const D = DIAG[key];
  let s = `<svg viewBox="0 0 360 245" class="diagram" role="img" aria-label="Labelled diagram: ${D.title}. Labels appear when you discover each structure.">${D.svg}`;
  D.labels.forEach(([id, name, ax, ay, lx, ly]) => {
    const ok = !!found[id];
    s += `<line x1="${ax}" y1="${ay}" x2="${lx}" y2="${ly}" stroke="${ok ? '#eef3f7' : '#55687a'}" stroke-width="1"/><text x="${lx}" y="${ly + (ly < ay ? -3 : 12)}" font-size="11" text-anchor="${lx > 250 ? 'start' : lx < 60 ? 'start' : 'middle'}" fill="${ok ? '#eef3f7' : '#7e8fa0'}">${ok ? name : '?'}</text>`;
  });
  return s + '</svg>';
}

function textBox(store, bucket, id, rows = 4, placeholder = '') {
  const ta = h('textarea', { rows, placeholder, 'aria-label': placeholder || 'Your response' });
  ta.value = store.data[bucket][id] || '';
  autosave(ta, (v) => store.setText(bucket, id, v));
  return ta;
}

export const JOURNAL_TABS = [
  ['observations', 'Observations'], ['diagrams', 'Diagrams'], ['comparisons', 'Specimen comparisons'], ['vocab', 'Vocabulary'], ['tasks', 'Field tasks'],
  ['predictions', 'Predictions'], ['investigations', 'Investigations'], ['calculations', 'Calculations'], ['exam', 'Exam practice'], ['summary', 'Summary & export']
];
/** every calculation question in the app, grouped by where it appears */
export function allCalcs() {
  return [
    ...Object.entries(CHALLENGES).flatMap(([cp, qs]) => qs.filter(q => q.type === 'calc').map(q => ({ q, src: `Checkpoint: ${CHECKPOINTS.find(c => c.id === cp)?.title || cp}` }))),
    ...FIELD_TASKS.filter(t => t.q.type === 'calc').map(t => ({ q: t.q, src: `Field task: ${t.title}` })),
    ...EXAM.flatMap(s => s.questions.filter(q => q.type === 'calc').map(q => ({ q, src: `Exam practice: ${s.title}` }))),
    ...Object.entries(INVS).flatMap(([k, I]) => I.qs.filter(q => q.type === 'calc').map(q => ({ q, src: INV_NAMES[k] }))),
    ...DL_QS().filter(q => q.type === 'calc').map(q => ({ q, src: INV_NAMES.datalab }))
  ];
}

export function openJournal(app, startTab = 'observations') {
  const store = app.store;
  const tabBar = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Journal sections' });
  const panel = h('div', { role: 'tabpanel', tabindex: '0' });
  const show = (key) => {
    [...tabBar.children].forEach(b => { const on = b.dataset.k === key; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    panel.innerHTML = ''; panel.append(RENDER[key]());
    panel.setAttribute('aria-label', JOURNAL_TABS.find(t => t[0] === key)[1]);
  };
  JOURNAL_TABS.forEach(([k, t]) => tabBar.append(h('button', { role: 'tab', 'data-k': k, onclick: () => show(k) }, t)));
  tabBar.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const bs = [...tabBar.children], i = bs.indexOf(document.activeElement); if (i < 0) return;
    const j = (i + (e.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length; bs[j].focus(); show(bs[j].dataset.k);
  });
  const savedNote = () => h('p', { class: 'small muted' }, 'Autosaves in this browser as you type.');

  const RENDER = {
    observations() {
      const wrap = h('div', {}, h('p', { class: 'small muted' }, h('span', { class: 'src-tag collected' }, 'Collected information'), ' is what you discovered at hotspots. ',
        h('span', { class: 'src-tag own' }, 'My own observations'), ' is your writing. Highlighted words are key vocabulary – hover or focus for the definition.'), savedNote());
      const grid = h('div', { class: 'grid2' }); wrap.append(grid);
      CHECKPOINTS.forEach(cp => {
        const st = checkpointStatus(store.data, cp.id);
        const found = HOTSPOTS.filter(x => cp.stops.includes(x.stop) && store.data.hotspots[x.id]);
        const ta = textBox(store, 'observations', cp.id, 3, 'My observations…');
        grid.append(h('div', { class: 'card obs-card' },
          h('h3', {}, `${cp.n}. ${cp.title} `, h('span', { class: `status-pill ${st.complete ? 'ok' : 'todo'}` }, st.complete ? 'complete' : st.visited ? 'in progress' : 'not visited')),
          h('details', { class: 'more collected-box', open: found.length > 0 && found.length <= 3 },
            h('summary', {}, h('span', { class: 'src-tag collected' }, 'Collected information'), ` ${found.length}/${st.total} discoveries`),
            found.length ? h('ul', { class: 'disc-list small' }, found.map(x => h('li', {}, h('strong', {}, x.title), hotspotOptional(x.id) ? h('span', { class: 'tag obj-tag support' }, 'Optional') : null, HOTSPOT_CLASS[x.id]?.bio ? h('span', { class: 'tag bio' }, 'Biology only') : null, ' – key terms: ', h('span', { html: highlightVocab((x.vocab || []).join(', ')) })))) : h('p', { class: 'small muted' }, 'No discoveries recorded yet.')),
          h('div', { class: 'own-box' },
            h('p', { class: 'small', style: { margin: '6px 0 4px' } }, h('span', { class: 'src-tag own' }, 'My own observations')),
            h('label', { class: 'small' }, OBS_PROMPTS[cp.id]),
            h('div', { class: 'starters', role: 'group', 'aria-label': 'Sentence starters' }, h('span', { class: 'small muted' }, 'Sentence starters: '),
              STARTERS.map(t => h('button', { class: 'chip-btn', type: 'button', onclick: () => { ta.value = (ta.value ? ta.value.replace(/\s*$/, ' ') : '') + t + ' '; ta.focus(); store.setText('observations', cp.id, ta.value); } }, t))),
            ta)));
      });
      return wrap;
    },
    diagrams() {
      const d = store.data;
      return h('div', {},
        h('p', { class: 'small muted' }, 'Labels unlock as you discover each structure. Schematic diagrams (shapes simplified, not to scale).'),
        h('div', { class: 'grid2' }, ['system', 'nephron'].map(k => h('div', { class: 'card' }, h('h3', {}, DIAG[k].title), h('div', { html: cellDiagram(k, d.hotspots) }), h('p', { class: 'small muted' }, DIAG[k].note)))),
        h('div', { class: 'card', style: { marginTop: '12px' } }, h('h3', {}, 'Compare: blood plasma, filtrate and urine (healthy person)'),
          h('table', { class: 'data small' }, h('thead', {}, h('tr', {}, h('th', {}, 'Substance'), h('th', {}, 'Blood plasma'), h('th', {}, 'Filtrate'), h('th', {}, 'Urine'))),
            h('tbody', {}, [['Water', '✓', '✓', '✓ (excess only)'], ['Glucose', '✓', '✓ (filtered)', '✗ all reabsorbed'], ['Ions', '✓', '✓', '✓ (excess)'], ['Urea', '✓', '✓', '✓ (concentrated)'], ['Plasma proteins', '✓', '✗ too large', '✗'], ['Red blood cells', '✓ (in blood)', '✗ too large', '✗']]
              .map(r => h('tr', {}, r.map((c, i) => i ? h('td', {}, c) : h('th', { scope: 'row' }, c))))))));
    },
    comparisons() {
      const list = Object.entries(store.data.comparisons || {});
      return h('div', {}, h('p', { class: 'small muted' }, 'Save comparisons from the Specimen inspector (scale panel). Equal display size compares shape; representative relative size compares size.'),
        h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => app.scaleHud && import('./scale.js').then(m => m.openInspector(app)) }, 'Open the specimen inspector')),
        list.length ? h('div', { class: 'grid2' }, list.map(([k, c]) => {
          const items = c.chosen.map(id => SPECIMENS[id]).filter(Boolean), big = Math.max(...items.map(s => s.um));
          return h('div', { class: 'card' }, h('h3', {}, items.map(s => s.name).join(' vs ')),
            h('p', { class: 'small' }, `Viewed in ${c.mode === 'relative' ? 'representative relative size' : 'equal display size'} mode.`),
            h('ul', { class: 'small' }, items.map(s => h('li', {}, `${s.name}: ≈ ${s.um >= 1 ? s.um + ' µm' : s.um * 1000 + ' nm'}${s.um < big ? ` – about ${Math.round(big / s.um).toLocaleString('en-GB')}× smaller than the largest` : ''}`))),
            h('label', { class: 'small' }, 'What does this comparison show?'), textBox(store, 'observations', 'cmp_' + k, 2, 'My comparison…'));
        })) : h('p', { class: 'muted' }, 'No comparisons saved yet.'));
    },
    vocab() {
      const unlocked = new Set(HOTSPOTS.filter(x => store.data.hotspots[x.id]).flatMap(x => x.vocab.map(v => v.toLowerCase())));
      const keys = Object.keys(VOCAB).sort();
      const syl = !!app.settings.get('syllables'), wp = !!app.settings.get('wordParts');
      const sw = (key, label) => h('label', { class: 'small row', style: { gap: '6px' } }, h('input', { type: 'checkbox', class: 'switch', checked: !!app.settings.get(key), onchange: (e) => { app.settings.set(key, e.target.checked); show('vocab'); } }), label);
      const showAll = h('input', { type: 'checkbox', class: 'switch' });
      const grid = h('div', { class: 'vocab-grid' });
      const fill = () => {
        grid.innerHTML = '';
        keys.forEach(k => {
          const ok = unlocked.has(k.toLowerCase()) || showAll.checked, parts = wp ? (PARTS[k] || []) : [];
          grid.append(h('div', { class: `vocab-item ${ok ? '' : 'locked'}` }, h('strong', {}, k), h('span', { class: `tag obj-tag ${vocabClass(k)}`, title: CLS[vocabClass(k)].desc }, CLS[vocabClass(k)].short), vocabBio(k) ? h('span', { class: 'tag bio' }, 'Biology only') : null, syl && SYL[k] ? h('span', { class: 'syl' }, ` (${SYL[k]})`) : null,
            h('button', { class: 'icon-btn say', 'aria-label': `Say ${k}`, title: 'Hear the word', onclick: () => app.audio.speak(k) }, '🔊'), h('br'),
            h('span', { class: 'small' }, ok ? VOCAB[k] : 'Not yet discovered'),
            parts.length ? h('div', { class: 'small wp' }, 'Word parts: ', parts.map(([p, m]) => `${p} = ${m}`).join(' · ')) : null));
        });
      };
      showAll.addEventListener('change', fill); fill();
      return h('div', {}, h('p', { class: 'muted' }, `${keys.filter(k => unlocked.has(k.toLowerCase())).length} of ${keys.length} terms collected. Discover hotspots to unlock more.`),
        sw('syllables', 'Show syllable breakdowns (helps with saying and spelling)'), sw('wordParts', 'Show word parts (prefixes, roots, suffixes)'),
        h('label', { class: 'small row', style: { gap: '6px' } }, showAll, 'Show all definitions (for revision)'), grid);
    },
    tasks() {
      const sc = expeditionScope(store.data);
      const t = (done, text, extra) => h('li', { class: done ? 'done' : '' }, h('span', { class: 'tick' }, done ? '✓' : ''), text, extra ? h('span', { class: 'small muted' }, ` ${extra}`) : null);
      const list = h('ul', { class: 'checklist' });
      FIELD_TASKS.forEach(ft => {
        const inc = sc.fieldTasks.includes(ft), r = store.data.fieldTasks[ft.id] || {};
        list.append(t(fieldTaskComplete(store.data, ft), `${ft.title} (${STOPS.find(s => s.id === ft.stops[0]).name})`, inc ? (r.scene && !fieldTaskComplete(store.data, ft) ? '– observed; answer the follow-up question' : '') : '– optional in this expedition'));
      });
      const other = h('ul', { class: 'checklist' });
      STOPS.forEach((s, i) => other.append(t(!!store.data.visited[i], `Visit: ${s.name}`)));
      CHECKPOINTS.forEach(cp => { const st = checkpointStatus(store.data, cp.id); other.append(t(st.found === st.total, `Discover hotspots at checkpoint ${cp.n} (${st.found}/${st.total})`)); other.append(t(challengeDone(store.data, cp.id), `Checkpoint ${cp.n} challenge`)); });
      return h('div', {}, h('p', { class: 'muted' }, 'Field tasks are done in the 3D scene, from the checkpoint panel. Completed tasks are ticked automatically.'), list,
        h('details', { class: 'more' }, h('summary', {}, 'Full expedition checklist'), other));
    },
    predictions() {
      const wrap = h('div', {}, h('p', { class: 'muted' }, 'Write your predictions before investigating. Come back afterwards and reflect: were you right?'), savedNote());
      PREDICTIONS.forEach(p => wrap.append(h('div', { class: 'card', style: { marginBottom: '10px' } },
        h('h3', {}, p.q), textBox(store, 'predictions', p.id, 3, 'My prediction…'),
        h('label', { class: 'small muted' }, 'After the expedition – was your prediction supported? Explain.'), textBox(store, 'predictions', p.id + '_r', 2, 'My reflection…'))));
      return wrap;
    },
    investigations() {
      const ex = expeditionScope(store.data).ex;
      return h('div', {}, h('p', { class: 'small muted' }, 'All results are virtual and simulated by the expedition’s kidney model. None of these is an AQA required practical.'),
        ...Object.keys(INV_NAMES).map(x => { const inv = store.inv(x);
          const data = x === 'filter' && inv.rows ? `Pressures recorded: ${Object.keys(inv.rows).join(', ')} mmHg.`
            : x === 'reabs' && inv.rows ? `Energy levels recorded: ${Object.keys(inv.rows).join(', ')} %.`
            : x === 'adh' && inv.measured ? `ADH levels measured: ${inv.measured.join(', ')} %; anomalies marked: ${Object.values(inv.anom || {}).flat().length}.`
            : x === 'dialysis' && inv.runs ? Object.values(inv.runs).map(v => `${v.fluid}${v.refresh ? '' : ' (no fresh fluid)'}: URR ${v.urr} %`).join(' · ')
            : x === 'homeostasis' && inv.runs ? `Scenario runs: ${Object.keys(inv.runs).join(', ')}` : '';
          return h('div', { class: 'card', style: { marginBottom: '10px' } },
            h('h3', {}, INV_NAMES[x], invDone(store.data, x) ? ' ✓' : ''), ex.investigations.includes(x) ? null : h('p', { class: 'small muted' }, 'Optional in this expedition.'),
            inv.prediction != null || INVESTIGATIONS.includes(x) ? h('p', { class: 'small' }, h('strong', {}, 'Prediction: '), inv.prediction || h('span', { class: 'muted' }, 'not written yet')) : null,
            data ? h('p', { class: 'small' }, h('strong', {}, 'Results: '), data) : null,
            h('button', { class: 'btn small', onclick: () => openInvestigation(app, x) }, invDone(store.data, x) ? 'Revisit' : 'Open'));
        }));
    },
    calculations() {
      const items = allCalcs();
      const done = items.filter(x => store.data.answers[x.q.id]?.done).length;
      return h('div', {}, h('p', { class: 'muted' }, `${done} of ${items.length} calculations completed. Answers in any equivalent form are accepted (e.g. 0.005, 5 × 10^-3, 5e-3), with sensible rounding. Show your working: after two attempts a worked solution appears.`),
        h('div', { class: 'card formula' }, h('h3', {}, 'Key formulae'), h('ul', { class: 'small' },
          h('li', {}, '% reabsorbed = amount reabsorbed ÷ amount filtered × 100'), h('li', {}, '% change = (final − initial) ÷ initial × 100 (negative for a decrease)'),
          h('li', {}, 'urea reduction ratio (%) = (urea before − urea after) ÷ urea before × 100'), h('li', {}, 'mean = total ÷ number of values (leave out anomalies)'),
          h('li', {}, 'concentration = amount of substance ÷ volume of liquid'), h('li', {}, 'net filtration pressure = blood pressure − pressures opposing filtration (supporting skill)'))),
        ...items.map(({ q, src }) => h('div', {}, h('p', { class: 'small muted', style: { margin: '10px 0 0' } }, src), renderQuestion(q, store, {}))));
    },
    exam() {
      const sc = expeditionScope(store.data);
      const wrap = h('div', {});
      const scoreLine = h('p', { class: 'muted', role: 'status' });
      const upd = () => {
        const qs = countedQs(store.data, EXAM.flatMap(s => s.questions)); // only items on the learner's pathway are scored
        const got = qs.reduce((a, q) => a + (store.data.answers[q.id]?.done ? (store.data.answers[q.id].score || 0) : 0), 0);
        const max = qs.reduce((a, q) => a + (q.marks || 1), 0);
        scoreLine.textContent = `${pathwayOf(store.data).name} pathway: answered ${qs.filter(q => store.data.answers[q.id]?.done).length} of ${qs.length} · Score so far ${got} / ${max}. Objective questions score your first attempt; written answers are self-assessed against the mark scheme.${pathwayOf(store.data).id === 'foundation' ? ' Higher Tier-only questions are optional and not included in your score.' : ''}`;
      };
      upd();
      wrap.append(h('p', {}, 'Original AQA-style questions. AO1 = knowledge and understanding, AO2 = application, AO3 = analysis, interpretation and evaluation. Hover a command word for what it asks you to do.'), scoreLine);
      EXAM.forEach(sec => {
        const inc = sc.exam.includes(sec), qs = examQuestions(sec, sc.ex);
        const det = h('details', { class: 'exam-sec', open: inc }, h('summary', {}, h('strong', {}, sec.title), examSectionDone(store.data, sec) && inc ? ' ✓' : '', inc ? '' : h('span', { class: 'small muted' }, ' – optional in this expedition')));
        const counted = countedQs(store.data, qs);
        sec.questions.forEach(q => det.append(h('div', { class: inc && !counted.includes(q) ? 'optional-q' : '' }, renderQuestion(q, store, { onDone: upd }))));
        wrap.append(det);
      });
      return wrap;
    },
    summary() {
      const d = store.data, pr = computeProgress(d), cert = certificateReady(d);
      const badges = BADGES.filter(b => d.badges[b.id]), ao = aoBreakdown(d);
      return h('div', {},
        h('div', { class: 'grid2' },
          h('div', { class: 'card' }, h('h3', {}, `Expedition progress: ${pr.pct}%`), h('p', { class: 'small muted' }, `${cert.mode.name} (${cert.mode.time}). Change it in Settings.`),
            h('ul', { class: 'small' },
              h('li', {}, `Locations visited: ${STOPS.filter((_, i) => d.visited[i]).length} / ${STOPS.length}`),
              h('li', {}, `Hotspots discovered: ${HOTSPOTS.filter(x => d.hotspots[x.id]).length} / ${HOTSPOTS.length}`),
              h('li', {}, `Checkpoint challenges: ${CHECKPOINTS.filter(c => challengeDone(d, c.id)).length} / ${CHECKPOINTS.length}`),
              h('li', {}, `Field tasks: ${FIELD_TASKS.filter(t => fieldTaskComplete(d, t)).length} / ${FIELD_TASKS.length}`),
              h('li', {}, `Investigations and activities: ${Object.keys(INV_NAMES).filter(x => invDone(d, x)).length} / ${Object.keys(INV_NAMES).length}`),
              h('li', {}, `Exam sections: ${EXAM.filter(s => s.questions.every(q => d.answers[q.id]?.done)).length} / ${EXAM.length}`),
              h('li', {}, `Badges: ${badges.length ? badges.map(b => b.name).join(', ') : 'none yet'}`))),
          h('div', { class: 'card' }, h('h3', {}, 'Marks by assessment objective'),
            h('table', { class: 'data small' }, h('thead', {}, h('tr', {}, h('th', {}, 'AO'), h('th', {}, 'Automatic'), h('th', {}, 'Self-assessed'), h('th', {}, 'Total'))),
              h('tbody', {}, ['AO1', 'AO2', 'AO3'].map(k => { const r = ao[k]; return h('tr', {}, h('td', {}, k), h('td', {}, `${r.auto} / ${r.autoMax}`), h('td', {}, `${r.self} / ${r.selfMax}`), h('td', {}, `${r.auto + r.self} / ${r.autoMax + r.selfMax}`)); }))),
            h('p', { class: 'small muted' }, 'Answered questions only. Automatic = marked by the app; self-assessed = your own mark against the mark scheme (ask your teacher to check).'))),
        h('div', { class: 'card', style: { marginTop: '12px' } }, h('h3', {}, 'Final expedition summary'), h('p', {}, SUMMARY_PROMPT),
          textBox(store, 'observations', 'summary', 7, 'Start with where urea and excess water come from…'),
          h('details', { class: 'more' }, h('summary', {}, 'Check your summary against the key points'),
            h('ul', { class: 'small' },
              h('li', {}, 'Water leaves the body via the lungs (breathing out) and the skin (sweat) without control, and via the kidneys in urine, which is controlled. Ions and urea are also lost in sweat.'),
              h('li', {}, 'If body cells lose or gain too much water by osmosis they cannot function efficiently, so water and ion levels must be controlled.'),
              h('li', {}, '(HT) Excess amino acids are deaminated in the liver to form ammonia, which is converted to urea for excretion.'),
              h('li', {}, 'The kidneys produce urine by filtration of the blood (small molecules pass; cells and proteins stay) and selective reabsorption of useful substances – glucose, some ions and water.'),
              h('li', {}, '(HT) Water level is controlled by ADH, released by the pituitary gland when the blood is too concentrated. ADH makes the kidney tubules more permeable to water, so more is reabsorbed. This is negative feedback.'),
              h('li', {}, 'Urine contains excess water, ions and urea. In a healthy person there is no glucose or protein.'),
              h('li', {}, 'Kidney failure is treated by dialysis (a partially permeable membrane; fluid with no urea and normal glucose and ion concentrations, so urea diffuses out) or by a transplant (rejection risk, immunosuppressants, donor shortage). Each has advantages and disadvantages.')))),
        h('div', { class: 'card', style: { marginTop: '12px' } }, h('h3', {}, 'Export your journal'),
          h('p', { class: 'small' }, 'Create a report of your observations, predictions, investigations, answers, AO marks and badges. Print it, save it as PDF, or download it.'),
          h('div', { class: 'row' },
            h('button', { class: 'btn primary', onclick: () => printReport(app) }, 'Print / save as PDF'),
            h('button', { class: 'btn', onclick: () => downloadReport(app) }, 'Download report (HTML)'),
            h('button', { class: 'btn', disabled: !cert.ready, onclick: () => openCertificate(app) }, cert.ready ? 'View certificate' : `Certificate: ${cert.missing.length} task${cert.missing.length === 1 ? '' : 's'} left`))));
    }
  };
  openModal({ title: 'Field journal', content: h('div', {}, tabBar, panel), wide: true });
  show(RENDER[startTab] ? startTab : 'observations');
}
