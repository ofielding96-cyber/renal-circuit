import { h, openModal, autosave } from './dom.js';
import { CHECKPOINTS, STOPS } from '../content/stops.js';
import { HOTSPOTS } from '../content/hotspots.js';
import { CHALLENGES, EXAM } from '../content/questions.js';
import { VOCAB, SYL, PARTS } from '../content/vocab.js';
import { FIELD_TASKS } from '../content/fieldtasks.js';
import { renderQuestion } from './quiz.js';
import { computeProgress, checkpointStatus, BADGES, examSectionDone, invDone, challengeDone, certificateReady, expeditionScope, fieldTaskComplete, examQuestions, INV_NAMES, countedQs } from '../core/progress.js';
import { pathwayOf, vocabClass, VOCAB_BIO, CLS, hotspotOptional, HOTSPOT_CLASS } from '../content/curriculum.js';
import { printReport, downloadReport, openCertificate, aoBreakdown } from './report.js';
import { openInvestigation } from './investigations.js';
import { SPECIMENS } from './scale.js';

const VL = Object.fromEntries(Object.entries(VOCAB).map(([k, v]) => [k.toLowerCase(), v]));
const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const VOCAB_RE = new RegExp('\\b(' + Object.keys(VOCAB).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(s|es)?\\b', 'gi');
export function highlightVocab(text) {
  return esc(text).replace(VOCAB_RE, (m, term) => { const k = term.toLowerCase(); return VL[k] ? `<mark class="kw" tabindex="0" title="${esc(VL[k])}">${m}</mark>` : m; });
}

export const OBS_PROMPTS = {
  lab: 'Put these in order of size, largest first: plant cell, ribosome, bacterium, nucleus, human hair width. Which unit suits each?',
  animal: 'Describe the animal cell from outside and inside. Which structures could you see, and what does each do?',
  plant: 'Which structures does the plant cell have that the animal cell does not? What happened when you changed the outside solution?',
  bacteria: 'How was the bacterium different from the animal and plant cells? Think about size, DNA and organelles.',
  micro: 'What could you see at ×40, ×100 and ×400? What could you NOT see, and why?',
  spec: 'Choose two specialised cells. For each, describe one adaptation and explain how it helps the cell do its job.',
  transport: 'Describe what happened in the diffusion, osmosis and active transport models. Which needed energy?',
  osmo: 'What did your results show? Where did the line cross 0% and what does that tell you about the potato cells?',
  cycle: 'Describe what happens in each stage of the cell cycle. When is the DNA copied?',
  stem: 'Compare embryonic stem cells, adult stem cells and meristems. What could each become?',
  microbio: 'Which substance was most effective? How did you keep the virtual practical safe and uncontaminated?'
};
const STARTERS = ['I observed that…', 'This structure is adapted because…', 'This means that…', 'Compared with…', 'The evidence suggests…'];
export const PREDICTIONS = [
  { id: 'p1', q: 'Predict which cell will be largest: an animal cell, a plant cell or a bacterium. By roughly how many times?' },
  { id: 'p2', q: 'Predict what will happen to a plant cell placed in a concentrated sugar solution. Use the word osmosis.' },
  { id: 'p3', q: 'Predict how temperature will affect the rate of diffusion. Explain using particle movement.' },
  { id: 'p4', q: 'Predict how many chromosomes each daughter cell will have after a human body cell (46 chromosomes) divides by mitosis.' }
];
export const SUMMARY_PROMPT = 'Summarise what you have learned about cell biology: cell structure (eukaryotes and prokaryotes), specialisation and differentiation, microscopy, the cell cycle and mitosis, stem cells, and how substances move into and out of cells.';

// ---------- labelled cell diagrams: labels unlock as the matching hotspots are discovered ----------
const DIAG = {
  animal: { title: 'Animal cell', note: 'Typical size 10–30 µm. Diagram not to scale: ribosomes enlarged.',
    svg: '<ellipse cx="160" cy="120" rx="130" ry="92" fill="#e9b48f33" stroke="#e0a070" stroke-width="2.5"/><circle cx="140" cy="115" r="34" fill="#7a5bc055" stroke="#9a7be0" stroke-width="2"/><circle cx="148" cy="108" r="9" fill="#5a3ba0"/>'
      + [[220, 80], [80, 160], [230, 160], [95, 70]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 50})"><rect x="-17" y="-8" width="34" height="16" rx="8" fill="#d4553c88" stroke="#d4553c"/><path d="M-11 0q3-6 6 0t6 0t6 0" stroke="#fbd1c2" fill="none"/></g>`).join('')
      + Array.from({ length: 26 }, (_, i) => `<circle cx="${60 + (i * 37) % 200}" cy="${55 + (i * 53) % 130}" r="2.2" fill="#8a2c2c"/>`).join(''),
    labels: [['h_a_membrane', 'Cell membrane', 285, 80, 270, 70], ['h_a_nucleus', 'Nucleus', 140, 115, 140, 15], ['h_a_cytoplasm', 'Cytoplasm', 190, 190, 210, 226], ['h_a_mito', 'Mitochondrion', 230, 160, 300, 175], ['h_a_ribosome', 'Ribosome', 97, 108, 15, 108]] },
  plant: { title: 'Plant cell (leaf palisade cell)', note: 'Typical size 10–100 µm. Diagram not to scale.',
    svg: '<rect x="40" y="25" width="240" height="190" rx="10" fill="#9ccf7a22" stroke="#6fae4f" stroke-width="7"/><rect x="47" y="32" width="226" height="176" rx="7" fill="none" stroke="#c2e3a3" stroke-width="1.5"/><rect x="85" y="60" width="150" height="120" rx="22" fill="#89c7e866" stroke="#5aa6d0" stroke-width="1.5"/><circle cx="252" cy="58" r="15" fill="#7a5bc055" stroke="#9a7be0" stroke-width="2"/>'
      + Array.from({ length: 10 }, (_, i) => { const top = i < 5, x = 70 + (i % 5) * 42; return `<ellipse cx="${x}" cy="${top ? 46 : 195}" rx="13" ry="7" fill="#3f9a3a" stroke="#2c6f29"/>`; }).join(''),
    labels: [['h_p_wall', 'Cell wall', 40, 120, 8, 232], ['h_p_membrane', 'Cell membrane', 274, 140, 300, 150], ['h_p_vacuole', 'Permanent vacuole', 160, 120, 160, 120], ['h_p_chloro', 'Chloroplast', 196, 195, 250, 232], ['h_p_nucleus', 'Nucleus', 252, 58, 300, 30]] },
  bacterium: { title: 'Bacterial cell', note: 'Typical size 1–5 µm – about 10 times smaller than an animal cell. Diagram not to scale.',
    svg: '<rect x="60" y="80" width="200" height="80" rx="40" fill="#e8d59a33" stroke="#c8b26a" stroke-width="5"/><path d="M260 120 c20 -12 30 12 50 0 s30 12 40 0" fill="none" stroke="#c8b26a" stroke-width="2.5"/><path d="M110 120 c10 -25 40 -20 50 -5 s30 20 50 -5 c10 25 -30 30 -50 15 s-40 15 -50 -5z" fill="none" stroke="#5a7ac0" stroke-width="2.5"/><circle cx="95" cy="140" r="7" fill="none" stroke="#d05aa0" stroke-width="2"/><circle cx="225" cy="100" r="6" fill="none" stroke="#d05aa0" stroke-width="2"/>'
      + Array.from({ length: 16 }, (_, i) => `<circle cx="${80 + (i * 29) % 160}" cy="${95 + (i * 17) % 50}" r="1.8" fill="#8a2c2c"/>`).join(''),
    labels: [['h_b_wall', 'Cell wall', 140, 80, 120, 40], ['h_b_dna', 'Main DNA loop (no nucleus)', 160, 120, 150, 200], ['h_b_plasmid', 'Plasmid', 225, 100, 250, 50], ['h_b_flagellum', 'Flagellum (some bacteria)', 300, 120, 255, 200], ['h_b_ribo', 'Ribosome', 89, 104, 15, 60]] }
};
export function cellDiagram(key, found) {
  const D = DIAG[key];
  let s = `<svg viewBox="0 0 360 245" class="diagram" role="img" aria-label="Labelled diagram of ${D.title}. Labels appear when you discover each structure.">${D.svg}`;
  D.labels.forEach(([id, name, ax, ay, lx, ly]) => {
    const ok = !!found[id];
    s += `<line x1="${ax}" y1="${ay}" x2="${lx}" y2="${ly}" stroke="${ok ? '#eef3f7' : '#55687a'}" stroke-width="1"/><text x="${lx}" y="${ly + (ly < ay ? -3 : 12)}" font-size="12" text-anchor="${lx > 250 ? 'start' : lx < 60 ? 'start' : 'middle'}" fill="${ok ? '#eef3f7' : '#7e8fa0'}">${ok ? name : '?'}</text>`;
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
  ['observations', 'Observations'], ['diagrams', 'Cell diagrams'], ['comparisons', 'Specimen comparisons'], ['vocab', 'Vocabulary'], ['tasks', 'Field tasks'],
  ['predictions', 'Predictions'], ['investigations', 'Practical investigations'], ['calculations', 'Calculations'], ['exam', 'Exam practice'], ['summary', 'Summary & export']
];
/** every calculation question in the app, grouped by where it appears */
export function allCalcs() {
  return [
    ...Object.entries(CHALLENGES).flatMap(([cp, qs]) => qs.filter(q => q.type === 'calc').map(q => ({ q, src: `Checkpoint: ${CHECKPOINTS.find(c => c.id === cp)?.title || cp}` }))),
    ...FIELD_TASKS.filter(t => t.q.type === 'calc').map(t => ({ q: t.q, src: `Field task: ${t.title}` })),
    ...EXAM.flatMap(s => s.questions.filter(q => q.type === 'calc').map(q => ({ q, src: `Exam practice: ${s.title}` })))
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
      const drawing = d.drawings.micro;
      return h('div', {},
        h('p', { class: 'small muted' }, 'Labels unlock as you discover each structure. These are schematic diagrams (shapes simplified, not to scale).'),
        h('div', { class: 'grid2' }, ['animal', 'plant', 'bacterium'].map(k => h('div', { class: 'card' }, h('h3', {}, DIAG[k].title), h('div', { html: cellDiagram(k, d.hotspots) }), h('p', { class: 'small muted' }, DIAG[k].note))),
          h('div', { class: 'card' }, h('h3', {}, 'My microscope drawing'),
            drawing ? h('img', { src: drawing, alt: 'Your scientific drawing from the microscopy investigation', class: 'drawing-img' }) : h('p', { class: 'small muted' }, 'Make a drawing in Investigation A (microscopy) and it will appear here.'),
            store.inv('micro').measured ? h('p', { class: 'small' }, `Measured: ${store.inv('micro').measured.um} µm at ×${store.inv('micro').measured.obj * 10}.`) : null)),
        h('div', { class: 'card', style: { marginTop: '12px' } }, h('h3', {}, 'Compare: eukaryotic and prokaryotic cells'),
          h('table', { class: 'data small' }, h('thead', {}, h('tr', {}, h('th', {}, 'Structure'), h('th', {}, 'Animal'), h('th', {}, 'Plant'), h('th', {}, 'Bacterium'))),
            h('tbody', {}, [['Cell membrane', '✓', '✓', '✓'], ['Cytoplasm', '✓', '✓', '✓'], ['Ribosomes', '✓', '✓', '✓ (smaller)'], ['Nucleus', '✓', '✓', '✗ (DNA loop in cytoplasm)'], ['Mitochondria', '✓', '✓', '✗'], ['Cell wall', '✗', '✓ cellulose', '✓ (not cellulose)'], ['Chloroplasts', '✗', 'some cells', '✗'], ['Permanent vacuole', '✗', '✓', '✗'], ['Plasmids', '✗', '✗', '✓ (often)']]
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
          grid.append(h('div', { class: `vocab-item ${ok ? '' : 'locked'}` }, h('strong', {}, k), h('span', { class: `tag obj-tag ${vocabClass(k)}`, title: CLS[vocabClass(k)].desc }, CLS[vocabClass(k)].short), VOCAB_BIO.includes(k.toLowerCase()) ? h('span', { class: 'tag bio' }, 'Biology only') : null, syl && SYL[k] ? h('span', { class: 'syl' }, ` (${SYL[k]})`) : null,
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
      return h('div', {}, h('p', { class: 'small muted' }, 'All investigation results are virtual and simulated.'),
        ...Object.keys(INV_NAMES).map(x => { const inv = store.inv(x);
          const data = x === 'micro' && inv.measured ? `Measured a ${inv.spec || 'specimen'} cell: ${inv.measured.divs} divisions at ×${inv.measured.obj * 10} = ${inv.measured.um} µm.`
            : x === 'osmo' && inv.seed ? `Data set ${inv.seed}; anomalies excluded: ${Object.keys(inv.anomalies || {}).length}.`
            : x === 'microbio' && inv.zones ? Object.entries(inv.zones).map(([k, v]) => `${k}: ${v.d} mm${v.ok ? '' : ' (check)'}`).join(' · ') : '';
          return h('div', { class: 'card', style: { marginBottom: '10px' } },
            h('h3', {}, INV_NAMES[x], invDone(store.data, x) ? ' ✓' : ''), ex.investigations.includes(x) ? null : h('p', { class: 'small muted' }, 'Optional in this expedition.'),
            h('p', { class: 'small' }, h('strong', {}, 'Prediction: '), inv.prediction || h('span', { class: 'muted' }, 'not written yet')),
            data ? h('p', { class: 'small' }, h('strong', {}, 'Results: '), data) : null,
            h('button', { class: 'btn small', onclick: () => openInvestigation(app, x) }, invDone(store.data, x) ? 'Revisit' : 'Open'));
        }));
    },
    calculations() {
      const items = allCalcs();
      const done = items.filter(x => store.data.answers[x.q.id]?.done).length;
      return h('div', {}, h('p', { class: 'muted' }, `${done} of ${items.length} calculations completed. Answers in any equivalent form are accepted (e.g. 0.005, 5 × 10^-3, 5e-3), with sensible rounding. Show your working: after two attempts a worked solution appears.`),
        h('div', { class: 'card formula' }, h('h3', {}, 'Key formulae'), h('ul', { class: 'small' },
          h('li', {}, 'magnification = size of image ÷ size of real object'), h('li', {}, '1 mm = 1000 µm · 1 µm = 1000 nm'), h('li', {}, '% change in mass = (final − initial) ÷ initial × 100'),
          h('li', {}, 'area of a circle = πr²'), h('li', {}, 'surface area : volume ratio = SA ÷ V, written as x : 1'), h('li', {}, 'number of bacteria = starting number × 2ⁿ, where n = time ÷ mean division time (both tiers, Biology only); ', h('span', { class: 'tag ht' }, 'HT'), ' give the answer in standard form'))),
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
              h('li', {}, `Investigations: ${Object.keys(INV_NAMES).filter(x => invDone(d, x)).length} / 5`),
              h('li', {}, `Exam sections: ${EXAM.filter(s => s.questions.every(q => d.answers[q.id]?.done)).length} / ${EXAM.length}`),
              h('li', {}, `Badges: ${badges.length ? badges.map(b => b.name).join(', ') : 'none yet'}`))),
          h('div', { class: 'card' }, h('h3', {}, 'Marks by assessment objective'),
            h('table', { class: 'data small' }, h('thead', {}, h('tr', {}, h('th', {}, 'AO'), h('th', {}, 'Automatic'), h('th', {}, 'Self-assessed'), h('th', {}, 'Total'))),
              h('tbody', {}, ['AO1', 'AO2', 'AO3'].map(k => { const r = ao[k]; return h('tr', {}, h('td', {}, k), h('td', {}, `${r.auto} / ${r.autoMax}`), h('td', {}, `${r.self} / ${r.selfMax}`), h('td', {}, `${r.auto + r.self} / ${r.autoMax + r.selfMax}`)); }))),
            h('p', { class: 'small muted' }, 'Answered questions only. Automatic = marked by the app; self-assessed = your own mark against the mark scheme (ask your teacher to check).'))),
        h('div', { class: 'card', style: { marginTop: '12px' } }, h('h3', {}, 'Final expedition summary'), h('p', {}, SUMMARY_PROMPT),
          textBox(store, 'observations', 'summary', 7, 'Start with the cells you explored…'),
          h('details', { class: 'more' }, h('summary', {}, 'Check your summary against the key points'),
            h('ul', { class: 'small' },
              h('li', {}, 'Eukaryotic cells (animal, plant) have a nucleus containing the genetic material; prokaryotic cells (bacteria) are much smaller, have no nucleus, and have a single DNA loop plus plasmids.'),
              h('li', {}, 'Animal cells: membrane, cytoplasm, nucleus, mitochondria, ribosomes. Plant cells also have a cellulose cell wall, a permanent vacuole and (often) chloroplasts.'),
              h('li', {}, 'Cells differentiate to become specialised; structure is related to function (e.g. sperm, nerve, muscle, root hair, xylem, phloem).'),
              h('li', {}, 'Electron microscopes have much higher magnification and resolution than light microscopes. magnification = image size ÷ real size.'),
              h('li', {}, 'Chromosomes contain DNA, carry many genes and are found in pairs. In the cell cycle the cell grows, copies its DNA, then divides by mitosis into two genetically identical cells.'),
              h('li', {}, 'Stem cells are undifferentiated; embryonic stem cells can become most cell types, adult stem cells a limited range, meristem cells any plant cell. Uses bring benefits, risks and ethical issues.'),
              h('li', {}, 'Diffusion and osmosis are passive (net movement down a gradient; osmosis is water across a partially permeable membrane); active transport needs energy from respiration and moves substances against a gradient. Exchange surfaces increase the surface area to volume ratio.')))),
        h('div', { class: 'card', style: { marginTop: '12px' } }, h('h3', {}, 'Export your journal'),
          h('p', { class: 'small' }, 'Create a report of your observations, drawing, predictions, investigations, answers, AO marks and badges. Print it, save it as PDF, or download it.'),
          h('div', { class: 'row' },
            h('button', { class: 'btn primary', onclick: () => printReport(app) }, 'Print / save as PDF'),
            h('button', { class: 'btn', onclick: () => downloadReport(app) }, 'Download report (HTML)'),
            h('button', { class: 'btn', disabled: !cert.ready, onclick: () => openCertificate(app) }, cert.ready ? 'View certificate' : `Certificate: ${cert.missing.length} task${cert.missing.length === 1 ? '' : 's'} left`))));
    }
  };
  openModal({ title: 'Field journal', content: h('div', {}, tabBar, panel), wide: true });
  show(RENDER[startTab] ? startTab : 'observations');
}
