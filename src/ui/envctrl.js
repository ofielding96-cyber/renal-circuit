import { h, openModal } from './dom.js';
import { CC_STAGES } from '../world/envs/cellcycle.js';

// Evidence cards for the stem cell treatment evaluation (4.1.2.3). Balanced, simplified, non-graphic.
export const EVIDENCE = [
  { id: 'e1', side: 'for', title: 'Embryonic stem cells can become any cell type', text: 'Embryonic stem cells can differentiate into most types of human cell, including nerve cells. Adult stem cells from bone marrow can only form a limited range of cell types, mainly blood cells.' },
  { id: 'e2', side: 'for', title: 'Therapeutic cloning avoids rejection', text: 'If an embryo is produced with the same genes as the patient (therapeutic cloning), stem cells from it would not be rejected by the patient’s immune system.' },
  { id: 'e3', side: 'against', title: 'Risk of transferring infection', text: 'Stem cells grown in a laboratory could be contaminated with a virus, which could be passed on to the patient.' },
  { id: 'e4', side: 'against', title: 'Ethical and religious objections', text: 'Collecting embryonic stem cells destroys an early embryo. Some people believe an embryo has a right to life; others think it is acceptable because the embryo is very early and would otherwise be discarded after fertility treatment.' },
  { id: 'e5', side: 'balance', title: 'Adult stem cells: fewer ethical issues', text: 'Bone marrow stem cells are collected from a consenting adult donor, so there are fewer ethical objections. Bone marrow transplants are already used to treat some blood cancers, but donor cells must be matched or they may be rejected.' },
  { id: 'e6', side: 'balance', title: 'Evidence is still limited', text: 'Many stem cell treatments are still experimental. Clinical trials are needed to test safety and effectiveness, and treatments can be very expensive.' },
  { id: 'e7', side: 'for', title: 'Possible future treatments', text: 'Stem cells may one day help treat conditions such as diabetes (making insulin-secreting cells) and paralysis (repairing nerve tissue).' },
  { id: 'e8', side: 'balance', title: 'Plant meristems', text: 'Plant meristem tissue can differentiate into any type of plant cell throughout the plant’s life. Cloning plants from meristems quickly and cheaply produces identical plants, e.g. to save rare species or grow crops with useful features such as disease resistance.' }
];

export function openEvidence(app) {
  app.store.flag('evidenceRead');
  const tag = (s) => ({ for: ['Benefit', 'ok'], against: ['Risk / objection', 'warn'], balance: ['Context', 'info'] }[s]);
  openModal({ title: 'Evidence cards: stem cell treatments', wide: true, content: h('div', {},
    h('p', { class: 'muted small' }, 'Use these cards to answer the stem cells 6-mark question (Exam practice, section D). A good evaluation weighs benefits against risks and reaches a justified conclusion.'),
    h('div', { class: 'grid2' }, EVIDENCE.map(e => { const [lbl, cls] = tag(e.side); return h('div', { class: 'card ev-card' }, h('span', { class: `status-pill ${cls}` }, lbl), h('h4', {}, e.title), h('p', { class: 'small' }, e.text)); }))) });
}

/**
 * The controls panel for the current environment (#env-ctrl, bottom right). Rebuilt when the environment changes;
 * live read-outs are refreshed by update().
 */
export class EnvControls {
  constructor(app) {
    this.app = app; this.el = document.getElementById('env-ctrl'); this.envId = null; this.live = null; this.stopId = null;
    this.collapsed = false;
  }
  mount(env, stopId) {
    if (this.envId === env.id && this.stopId === stopId) return;
    this.envId = env.id; this.stopId = stopId; this.live = null;
    const el = this.el; el.innerHTML = '';
    const B = this[env.id];
    if (!B) { el.hidden = true; return; }
    const body = h('div', { class: 'ec-body', id: 'ec-body' });
    const tg = h('button', { class: 'icon-btn', 'aria-expanded': String(!this.collapsed), 'aria-controls': 'ec-body', title: 'Show or hide the controls', onclick: () => { this.collapsed = !this.collapsed; el.classList.toggle('collapsed', this.collapsed); tg.setAttribute('aria-expanded', String(!this.collapsed)); tg.textContent = this.collapsed ? '+' : '–'; } }, this.collapsed ? '+' : '–');
    el.append(h('div', { class: 'panel-head' }, h('h3', {}, 'Controls'), tg), body);
    el.classList.toggle('collapsed', this.collapsed);
    B.call(this, env, body, stopId);
    el.hidden = false;
  }
  update() { if (this.live) this.live(); }

  seg(label, opts, cur, onPick) {
    const g = h('div', { class: 'seg', role: 'group', 'aria-label': label });
    opts.forEach(([v, l]) => { const b = h('button', { 'aria-pressed': String(v === cur), onclick: () => { g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); onPick(v); } }, l); g.append(b); });
    return h('div', { class: 'ec-row' }, h('span', { class: 'small ec-lbl' }, label), g);
  }
  check(label, val, onChange) { const cb = h('input', { type: 'checkbox' }); cb.checked = !!val; cb.addEventListener('change', () => onChange(cb.checked)); return h('label', { class: 'chk small' }, cb, label); }
  slider(label, min, max, step, val, fmt, onInput) {
    const out = h('span', { class: 'ec-val' }, fmt(val));
    const r = h('input', { type: 'range', min, max, step, value: val, 'aria-label': label });
    r.addEventListener('input', () => { out.textContent = fmt(Number(r.value)); onInput(Number(r.value)); });
    return h('div', { class: 'ec-row' }, h('label', { class: 'small ec-lbl' }, label, ' ', out), r);
  }

  // ---------------- environments
  plant(env, body) {
    body.append(
      this.seg('Outside solution', [[1, 'Pure water'], [0.5, 'Equal'], [0, 'Concentrated sugar']], env.params.turgor, (v) => env.set('turgor', v)),
      h('p', { class: 'small muted' }, 'Water moves by osmosis. Watch the vacuole and where the membrane sits against the cell wall.'),
      this.check('Cut-away view (a slice through the cell)', env.params.cutaway, (v) => env.set('cutaway', v)),
      h('p', { class: 'small muted' }, 'In the slice: thick green-yellow ring = cellulose cell wall · orange line = cell membrane · pale band = cytoplasm, where the chloroplasts, mitochondria, ribosomes and nucleus are · blue outline = edge of the permanent vacuole (its membrane, the tonoplast, is Beyond GCSE) · inside = cell sap.'));
    const st = h('p', { class: 'small', role: 'status', 'aria-live': 'polite' });
    body.append(st);
    let last = null;
    this.live = () => { const t = env.params.turgor; if (t === last) return; last = t; st.textContent = t === 1 ? 'Turgid: the vacuole is full and the cell presses on its wall.' : t === 0 ? 'Plasmolysed: water has left by osmosis; the membrane has pulled away from the wall.' : 'Flaccid: no net movement of water; the cell is soft.'; };
  }
  bacteria(env, body) {
    body.append(h('p', { class: 'small muted' }, 'Not all bacteria have these structures. Toggle them to see the basic cell (wall, membrane, cytoplasm, DNA loop, plasmids, ribosomes).'),
      this.check('Slime capsule (beyond GCSE)', env.params.capsule, (v) => env.set('capsule', v)),
      this.check('Flagellum', env.params.flagellum, (v) => env.set('flagellum', v)),
      this.check('Pili (beyond GCSE)', env.params.pili, (v) => env.set('pili', v)));
  }
  animal(env, body) {
    const PARTS = [['membrane', 'Cell membrane'], ['cytoplasm', 'Cytoplasm'], ['nucleus', 'Nucleus'], ['mitochondria', 'Mitochondria'], ['ribosomes', 'Ribosomes']];
    let built = null;
    const buildBox = h('div', { class: 'ec-build', hidden: true });
    const sync = () => { env.set('build', built); };
    PARTS.forEach(([k, l]) => buildBox.append(this.check(l, false, (v) => { built = built || []; if (v) built.push(k); else built = built.filter(x => x !== k); sync(); })));
    body.append(
      this.check('Build the cell one structure at a time', false, (v) => { built = v ? [] : null; buildBox.hidden = !v; buildBox.querySelectorAll('input').forEach(c => { c.checked = false; }); sync(); }), buildBox,
      this.slider('Number of mitochondria', 4, 30, 1, env.params.mitoCount, v => String(v), (v) => env.set('mitoCount', v)),
      h('p', { class: 'small muted' }, 'Cells that need a lot of energy (e.g. muscle cells, sperm) have many mitochondria.'),
      this.check('Show ER and Golgi (beyond GCSE)', this.app.settings.get('showEnrichment'), (v) => this.app.settings.set('showEnrichment', v)),
      this.check('Cut-away view (remove the front of the cell)', !!env.params.cutaway, (v) => env.set('cutaway', v)));
  }
  transport(env, body) {
    const sim = env.sim;
    const area = h('div', {});
    const rebuild = () => {
      area.innerHTML = '';
      area.append(this.seg('Process', [['diffusion', 'Diffusion'], ['osmosis', 'Osmosis'], ['active', 'Active transport']], sim.mode, (v) => { env.setSim('mode', v); const id = { diffusion: 't_diff', osmosis: 't_osmo', active: 't_active' }[v]; if (this.app.currentStopDef().id !== id) this.app.travelToId(id); else rebuild(); }));
      if (sim.mode === 'diffusion') area.append(
        this.slider('Temperature', 0, 60, 1, sim.temp, v => `${v} °C`, (v) => env.setSim('temp', v)),
        this.slider('Concentration gradient (% particles starting outside)', 0.5, 1, 0.05, sim.gradient, v => `${Math.round(v * 100)}%`, (v) => env.setSim('gradient', v)),
        this.slider('Membrane surface area available', 0.25, 1, 0.25, sim.area, v => `${Math.round(v * 100)}%`, (v) => env.setSim('area', v)),
        this.slider('Diffusion distance (exchange surface thickness)', 1, 6, 0.5, sim.distance, v => `${v} units`, (v) => env.setSim('distance', v)));
      if (sim.mode === 'osmosis') area.append(this.seg('Outside solution', [['dilute', 'Dilute'], ['equal', 'Equal'], ['concentrated', 'Concentrated']], sim.external, (v) => env.setSim('external', v)),
        h('p', { class: 'small muted' }, 'Sugar molecules are too large to pass through this partially permeable membrane. Water molecules can.'));
      if (sim.mode === 'active') {
        const atpNote = h('p', { class: 'small muted atp-note', hidden: sim.respiration }, 'Simplification: with respiration off, no new ATP is made, so pumping stops once the ATP already in the model is used up. A real cell would also stop actively transporting without respiration, but it holds only a small store of ATP, and in a living cell other processes would fail too.');
        area.append(this.check('Respiration (mitochondrion supplies ATP)', sim.respiration, (v) => { sim.respiration = v; atpNote.hidden = v; }),
          h('p', { class: 'small muted' }, 'Carrier proteins pump mineral ions INTO the cell, against the concentration gradient, using energy from respiration. Switching respiration off stops active transport only – diffusion and osmosis carry on, because they need no energy from respiration.'), atpNote);
      }
      area.append(h('p', { class: 'small legend' },
        h('b', { style: { color: '#a08cff' } }, 'Violet = channel protein'), ' (passive: a pore; no energy needed). ',
        h('b', { style: { color: '#f0a050' } }, 'Orange = carrier protein'), ' (shown here as a pump for active transport, using ATP, pink, to move particles against the gradient – a simplified example: some carrier proteins work passively). Not all diffusion needs a protein: oxygen and carbon dioxide cross the membrane directly. ',
        sim.mode === 'active' ? 'The pumps are working now.' : `This is PASSIVE ${sim.mode}: net movement is down the gradient and the pumps are idle.`, ' ',
        h('span', { style: { color: '#5fd0c8' } }, 'Teal heads'), ' and ', h('span', { style: { color: '#d8c896' } }, 'pale tails'), ' = phospholipids (Beyond GCSE).'));
      area.append(h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => env.reset() }, '↺ Restart')));
    };
    rebuild();
    env.onModeChange = () => rebuild();
    const stats = h('div', { class: 'ec-stats small', role: 'status' });
    const spark = h('div', { class: 'spark' });
    body.append(area, stats, spark, h('p', { class: 'small muted' }, 'ILLUSTRATIVE model: molecules hugely enlarged; random motion simulated.'));
    let tick = 0;
    this.live = () => {
      if (++tick % 15) return;
      const s = sim.stats, nm = { o2: 'Oxygen', water: 'Water', ion: 'Mineral ions' }[s.type] || 'Particles';
      const net = s.down - s.up;
      stats.innerHTML = '';
      stats.append(...[h('div', {}, `${nm}: outside ${s.out} · inside ${s.inn}`),
        h('div', {}, sim.mode === 'active' ? `Ions pumped in: ${s.down} · ATP used: ${s.energy}` : `Crossed in ${s.down} · out ${s.up} · net movement ${net === 0 ? 'none yet' : (net > 0 ? 'IN ' : 'OUT ') + Math.abs(net)}`),
        sim.mode === 'osmosis' ? h('div', {}, `Sugar: outside ${s.sugarOut ?? '–'} · inside ${s.sugarIn ?? '–'} (cannot cross)`) : null,
        h('div', {}, `Model time ${Math.round(sim.t || 0)} s`)].filter(Boolean)); // (append(null) would print "null")
      const f = s.flux, mx = Math.max(4, ...f.map(Math.abs));
      spark.innerHTML = `<svg viewBox="0 0 160 40" role="img" aria-label="Net flux per second, most recent ${f.length} seconds"><line x1="0" y1="20" x2="160" y2="20" class="zero"/>${f.map((v, i) => `<rect x="${i * 4}" y="${v >= 0 ? 20 - v / mx * 18 : 20}" width="3" height="${Math.abs(v) / mx * 18}" class="${v >= 0 ? 'pos' : 'neg'}"/>`).join('')}</svg><span class="small muted">Net flux (per second)</span>`;
    };
  }
  cellcycle(env, body) {
    const cc = env.cc;
    const playBtn = h('button', { class: 'btn small primary', onclick: () => { env.set('playing', !cc.playing); } });
    const scrub = h('input', { type: 'range', min: 0, max: 1, step: 0.005, value: cc.u, 'aria-label': 'Position in the cell cycle' });
    scrub.addEventListener('input', () => { env.set('playing', false); env.set('u', Number(scrub.value)); });
    const showNames = this.check('Show stage names (mitosis sub-stages are beyond GCSE)', true, (v) => { this.ccNames = v; });
    this.ccNames = true;
    const jump = h('div', { class: 'btn-wrap' }, CC_STAGES.map(s => h('button', { class: 'btn small', onclick: () => env.set('stage', s.id) }, s.name)));
    const stat = h('div', { class: 'ec-stats small', role: 'status', 'aria-live': 'polite' });
    body.append(h('div', { class: 'row' }, playBtn), scrub,
      this.slider('Speed', 20, 160, 10, 70, v => `${Math.round(v / 70 * 100)}%`, (v) => env.set('speed', v)),
      jump, showNames, stat);
    let last = '';
    this.live = () => {
      playBtn.textContent = cc.playing ? '⏸ Pause' : '▶ Play';
      if (document.activeElement !== scrub) scrub.value = cc.u;
      const stage = CC_STAGES.find(s => s.id === cc.stage);
      const sub = this.ccNames && cc.stage === 'mitosis' && cc.sub ? ` – ${cc.sub[0].toUpperCase() + cc.sub.slice(1)} (beyond GCSE name)` : '';
      const txt = `Stage: ${stage ? stage.name : cc.stage}${sub}. DNA amount: ×${cc.dna}. Nuclei: ${cc.nuclei}. Cells: ${cc.cells}. Chromosomes per nucleus: ${cc.chromCount}${cc.chromatidsPerChrom === 2 ? ' (each made of 2 identical copies)' : ''}.`;
      if (txt !== last) { last = txt; stat.textContent = txt; }
    };
  }
  stem(env, body) {
    body.append(h('p', { class: 'small' }, 'Three sources of stem cells: an early embryo, adult bone marrow and a plant meristem. The glowing pathways show the cell types each can become.'),
      h('button', { class: 'btn small primary', onclick: () => openEvidence(this.app) }, 'Open the evidence cards'),
      h('p', { class: 'small muted' }, 'Models shown at equal display size; illustrative.'));
  }
  lab(env, body, stopId) {
    const st = env.stations.find(s => 'lab_' + s.def.id === stopId || ({ lab_micro: 'microscopy', lab_osmo: 'osmosis', lab_microbio: 'microbiology' })[stopId] === s.def.id);
    if (!st) { body.append(h('p', { class: 'small' }, 'Walk to a bench (or use the Stations menu) and select it to enter. Each bench takes you to a different part of cell biology.'), h('button', { class: 'btn small primary', onclick: () => this.app.openStations() }, 'Stations menu')); return; }
    body.append(h('p', { class: 'small' }, h('strong', {}, st.def.name), ` – ${st.def.sub} (spec ${st.def.spec}).`));
    if (st.def.inv) body.append(h('button', { class: 'btn small primary', onclick: () => this.app.openInv(st.def.inv) }, 'Start the investigation'));
    if (st.def.id === 'microbiology') body.append(h('button', { class: 'btn small', onclick: () => this.app.openInv('growth') }, 'Model population growth'));
    if (st.def.id === 'osmosis') body.append(h('button', { class: 'btn small', onclick: () => this.app.openInv('sav') }, 'Surface area : volume (agar cubes)'));
  }
}
