import * as THREE from 'three';
import { h, openModal, toast } from './dom.js';
import { MiniViewer } from './viewer3d.js';
import { SCALE_MAP } from '../content/stops.js';
import { membraneMat, bioMat } from '../world/materials.js';
import { V, COL, blobGeo, mitochondrion, redBloodCellGeo } from '../world/parts.js';
import { curve, tubeMesh, subGeo, subMat } from '../world/renalkit.js';
import { t } from '../i18n/strings.js';

/**
 * The scale system:
 *  - biological levels (room → body → organ → tissue → cell → molecular) with step buttons that travel between them
 *    for the current subject (the renal system, or the treatment clinic);
 *  - a scale bar that is ONLY drawn when the current view is calibrated (env.unitUm), measured at the centre of view;
 *  - the equivalent magnification of the image on this screen;
 *  - a clear note of what is enlarged or illustrative in each view;
 *  - announcements (toast + aria-live) whenever the level changes;
 *  - the "Compare sizes" ladder (powers of ten) and the specimen inspector.
 */
export const LEVELS = {
  room: { name: 'Room (human scale)', short: 'Room', dims: 'People ≈ 1.7 m tall; a dialysis machine ≈ 1.3 m.', text: 'Normal human scale: metres and centimetres.' },
  body: { name: 'Whole body', short: 'Body', dims: 'Each kidney ≈ 11 cm long; bladder holds ≈ 0.4–0.6 dm³.', text: 'Organs and organ systems.' },
  organ: { name: 'Organ level', short: 'Organ', dims: 'Kidney ≈ 11 × 6 × 3 cm; cortex ≈ 1 cm thick.', text: 'One kidney, cut open.' },
  tissue: { name: 'Tissue level', short: 'Tissue', dims: 'A nephron’s tubule ≈ 50 µm wide and ≈ 3–5 cm long in total; glomerulus ≈ 0.2 mm across.', text: 'Tubules and blood vessels.' },
  cell: { name: 'Cell level', short: 'Cell', dims: 'Tubule cells ≈ 10–20 µm; red blood cells ≈ 7–8 µm; capillaries ≈ 5–10 µm wide.', text: 'Cells, seen from outside or inside.' },
  molecular: { name: 'Molecular level', short: 'Molecular', dims: 'Water molecule ≈ 0.3 nm · urea ≈ 0.5 nm · glucose ≈ 0.9 nm · albumin ≈ 7 nm.', text: 'Molecules and membranes, far beyond the resolution of a light microscope.' }
};
const ORDER = ['room', 'body', 'organ', 'tissue', 'cell', 'molecular'];

// what is real and what is illustrative at each stop
const NOTES = {
  body: 'ILLUSTRATIVE body model: organ positions realistic, shapes simplified; not to scale.',
  molecules: 'ILLUSTRATIVE: molecules hugely enlarged and simplified; atoms shown as coloured balls.',
  k_cut: 'Calibrated (1 unit = 5 mm). Nephron shown much enlarged.', k_nephrons: 'Calibrated organ (1 unit = 5 mm). Nephrons hugely enlarged so you can see one.', k_pelvis: 'Calibrated (1 unit = 5 mm).',
  nephron: 'ILLUSTRATIVE: proportions simplified and NOT to scale – the real loop is far longer relative to its width.',
  g_flow: 'Calibrated (1 unit = 1 µm). Filtered molecules hugely enlarged so they are visible.', g_cap: 'Calibrated (1 unit = 1 µm). Molecules hugely enlarged.', g_barrier: 'Calibrated close-up (1 unit = 10 nm). Molecules shown roughly to scale; the barrier is simplified.',
  pct: 'Calibrated (1 unit = 1 µm). Molecules hugely enlarged and far fewer than in reality.',
  loop: 'ILLUSTRATIVE: the loop is drawn much shorter and wider than in reality; not to scale.',
  d_lumen: 'Calibrated (1 unit = 1 µm). Molecules hugely enlarged.', d_blood: 'Calibrated (1 unit = 1 µm). Molecules hugely enlarged.', d_papilla: 'Calibrated (1 unit = 1 µm).', d_cell: 'Calibrated close-up (1 unit = 1 nm). Water channels simplified.',
  clinic: 'Real human scale (illustrative room).',
  dy_fibres: 'Fibres calibrated (1 unit = 20 µm, a fibre ≈ 0.2 mm wide). A short section of the cartridge, cut open: a real dialyser has about 10 000 fibres in a tube about 4 cm wide and 25 cm long.', dy_membrane: 'Calibrated close-up (1 unit = 1 nm). Molecules shown at about true relative size; pores simplified.'
};
const SCREEN_MM_PER_PX = 25.4 / 96; // CSS pixel ≈ 0.26 mm

/** nice bar lengths in µm, from 1 nm to 1 m */
const NICE = []; for (let e = -3; e <= 6; e++) [1, 2, 5].forEach(m => NICE.push(m * 10 ** e));
export function fmtLen(um) {
  if (um >= 1e6) return `${+(um / 1e6).toPrecision(3)} m`;
  if (um >= 1e4) return `${+(um / 1e4).toPrecision(3)} cm`;
  if (um >= 1000) return `${+(um / 1000).toPrecision(3)} mm`;
  if (um >= 1) return `${+um.toPrecision(3)} µm`;
  return `${+(um * 1000).toPrecision(3)} nm`;
}

export class ScaleHud {
  constructor(app) {
    this.app = app; this.shown = null; this.subject = 'renal';
    this.steps = {};
    const stepRow = h('div', { class: 'scale-steps', role: 'group', 'aria-label': 'Biological scale: travel between levels' },
      h('span', { class: 'scale-title' }, 'Scale:'),
      ...ORDER.map((k, i) => {
        const b = h('button', { class: 'scale-step', 'aria-pressed': 'false', title: LEVELS[k].name, onclick: () => this.jump(k) }, t('scale.' + k));
        this.steps[k] = b; return [i ? h('span', { class: 'scale-arrow', 'aria-hidden': 'true' }, '›') : null, b];
      }));
    this.live = h('div', { class: 'sr-only', 'aria-live': 'polite' });
    this.dims = h('div', { class: 'scale-note dims' });
    this.note = h('div', { class: 'scale-note' });
    this.barWrap = h('div', { class: 'scale-bar-wrap' }, this.barEl = h('div', { class: 'scale-bar' }), this.barLbl = h('span', { class: 'scale-bar-lbl' }));
    this.mag = h('div', { class: 'scale-note mag' });
    this.pauseBtn = h('button', { class: 'btn small', id: 'btn-pause', 'aria-pressed': 'false', onclick: () => this.togglePause() }, '⏸ ' + t('scale.pause') + ' (B)');
    // V1.1: one row (the level steps) by default; sizes, scale bar, magnification and tools on request
    const open = app.settings.get('scaleOpen') === true;
    this.more = h('div', { class: 'scale-more', id: 'scale-more' }, this.dims, this.barWrap, this.mag, this.note,
      h('div', { class: 'scale-tools' }, this.pauseBtn,
        h('button', { class: 'btn small', id: 'btn-compare', onclick: () => this.openCompare() }, '📏 ' + t('scale.compare')),
        h('button', { class: 'btn small', id: 'btn-specimen', onclick: () => openInspector(app) }, '🔬 ' + t('scale.inspector'))));
    this.tg = h('button', { class: 'scale-toggle', 'aria-expanded': String(open), 'aria-controls': 'scale-more', title: 'Show or hide sizes, the scale bar and the size tools', onclick: () => this.setOpen(!this.el.classList.contains('open')) }, open ? '▾' : '▸');
    this.el = h('div', { id: 'scale-hud', role: 'region', 'aria-label': 'Scale', class: open ? 'open' : '' },
      h('div', { class: 'scale-head' }, stepRow, this.tg), this.live, this.more);
    document.getElementById('hud-left').append(this.el);
  }

  setOpen(on) {
    this.el.classList.toggle('open', on); this.tg.setAttribute('aria-expanded', String(on)); this.tg.textContent = on ? '▾' : '▸';
    this.app.settings.set('scaleOpen', on);
  }
  levelOf(stop) { return stop.level; }
  /** travel to the same subject at another level */
  jump(k) {
    const app = this.app, st = app.currentStopDef();
    const subj = st.subject || this.subject;
    const target = SCALE_MAP[subj]?.[k];
    if (!target) return;
    if (target === st.id) { toast(`You are already at the ${LEVELS[k].name.toLowerCase()}.`, 'info', 2500); return; }
    app.store.flag('scaleStepped');
    app.travelToId(target);
  }

  togglePause(force) {
    const w = this.app.world;
    w.bioPaused = force ?? !w.bioPaused;
    this.pauseBtn.setAttribute('aria-pressed', String(w.bioPaused));
    this.pauseBtn.textContent = (w.bioPaused ? '▶ ' + t('scale.resume') : '⏸ ' + t('scale.pause')) + ' (B)';
    document.body.classList.toggle('bio-paused', w.bioPaused);
    toast(w.bioPaused ? 'Biology paused: flowing blood, filtrate and moving molecules are frozen. You can still move, look and click.' : 'Biology resumed.', 'info', 3500);
  }

  /** called each frame */
  update() {
    const app = this.app, st = app.currentStopDef(); if (!st) return;
    if (st.subject) this.subject = st.subject;
    const lv = st.level;
    if (lv !== this.shown) {
      const first = this.shown == null, prev = this.shown;
      this.shown = lv;
      Object.entries(this.steps).forEach(([k, b]) => { const on = k === lv; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      this.dims.textContent = '📐 Typical sizes: ' + LEVELS[lv].dims;
      const msg = `${LEVELS[lv].name}. ${LEVELS[lv].text}`;
      this.live.textContent = `Scale changed to ${msg} ${LEVELS[lv].dims}`;
      if (!first) {
        this.el.classList.remove('flash'); void this.el.offsetWidth; this.el.classList.add('flash');
        const dir = prev && ORDER.indexOf(lv) > ORDER.indexOf(prev) ? 'Zoomed in' : 'Zoomed out';
        toast(h('span', {}, h('strong', {}, `${prev && prev !== 'room' && lv !== 'room' ? dir + ' → ' : ''}${LEVELS[lv].name}. `), LEVELS[lv].dims), 'info small', 3500);
      }
    }
    // steps available for this subject
    const subj = st.subject || this.subject;
    ORDER.forEach(k => { this.steps[k].disabled = !SCALE_MAP[subj]?.[k]; });
    const envId = app.world.current?.id;
    this.note.textContent = NOTES[st.id] || NOTES[envId] || '';
    this.steps.room.hidden = subj !== 'treat';
    this.note.classList.toggle('illus', /ILLUSTRATIVE/.test(this.note.textContent));
    this.updateBar();
  }

  /** calibrated scale bar: only when the environment's model is calibrated (unitUm) */
  updateBar() {
    const app = this.app, env = app.world.current, cam = app.camera;
    const unitUm = env && (env.walk ? 1e6 : env.unitUm);
    if (!unitUm) { this.barWrap.hidden = true; this.mag.textContent = 'No scale bar: this view is illustrative, not calibrated.'; return; }
    // distance to what is in the centre of view (the stop's look point, or 10 units ahead)
    const v = app.nav.vpOf(app.nav.stopIndex);
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
    let d = v ? Math.max(0.5, v.look.clone().sub(cam.position).dot(fwd)) : 10;
    if (app.nav.mode === 'free') d = env.walk ? 3 : 15;
    const H = window.innerHeight, visH = 2 * d * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const pxPerUnit = H / visH, pxPerUm = pxPerUnit / unitUm;
    const target = 110; let best = NICE[0];
    for (const n of NICE) if (n * pxPerUm <= target * 1.4) best = n;
    const px = best * pxPerUm;
    if (px < 20 || px > 260) { this.barWrap.hidden = true; return; }
    this.barWrap.hidden = false;
    this.barEl.style.width = px.toFixed(0) + 'px'; this.barLbl.textContent = fmtLen(best) + (env.walk ? '' : ' (valid only at the plane in focus)');
    this.barWrap.title = 'Perspective view: the scale bar is accurate only for objects at the focal plane (the centre of view). Nearer objects look bigger and further objects look smaller.';
    const magnif = (pxPerUm * SCREEN_MM_PER_PX) * 1000; // screen mm per real mm
    this.mag.textContent = env.walk ? '' : `Magnification on this screen ≈ ×${magnif >= 100 ? Math.round(magnif / 10) * 10 : magnif.toPrecision(2)} (depends on screen size)`;
  }

  // ---------------- size ladder: powers of ten ----------------
  openCompare() {
    const app = this.app; app.nav.exitLock();
    const ITEMS = [
      { name: 'Kidney (length)', um: 110000, range: '10–12 cm' },
      { name: 'Nephron tubule (total length)', um: 35000, range: '≈ 3–5 cm (coiled)' },
      { name: 'Glomerulus', um: 200, range: '≈ 0.2 mm across' },
      { name: 'Dialysis fibre (inside width)', um: 200, range: '≈ 0.2 mm' },
      { name: 'Tubule (width)', um: 50, range: '≈ 40–60 µm' },
      { name: 'Tubule cell', um: 15, range: '≈ 10–20 µm' },
      { name: 'Red blood cell', um: 7.5, range: '7–8 µm' },
      { name: 'Microvillus (length)', um: 1, range: '≈ 1–3 µm' },
      { name: 'Albumin (plasma protein)', um: 0.007, range: '≈ 7 nm' },
      { name: 'Water channel (aquaporin)', um: 0.006, range: '≈ 6 nm across' },
      { name: 'Glucose molecule', um: 0.0009, range: '≈ 0.9 nm' },
      { name: 'Urea molecule', um: 0.0005, range: '≈ 0.5 nm' },
      { name: 'Water molecule', um: 0.0003, range: '≈ 0.3 nm' }
    ];
    const W = 680, ROW = 24, HH = 40 + ITEMS.length * ROW, L = 210, R = 20, lo = -4, hi = 6;
    const X = (um) => L + (Math.log10(um) - lo) / (hi - lo) * (W - L - R);
    let s = `<svg viewBox="0 0 ${W} ${HH}" class="ladder" role="img" aria-label="Sizes on a powers-of-ten scale, from a kidney (11 cm) to a water molecule (0.3 nm).">`;
    for (let e = lo; e <= hi; e++) s += `<line x1="${X(10 ** e)}" x2="${X(10 ** e)}" y1="20" y2="${HH - 6}" class="ch-grid"/><text x="${X(10 ** e)}" y="14" text-anchor="middle" class="ch-tick">${fmtLen(10 ** e)}</text>`;
    ITEMS.forEach((it, i) => { const y = 34 + i * ROW; s += `<text x="${L - 8}" y="${y + 4}" text-anchor="end" class="ch-tick">${it.name}</text><line x1="${L}" x2="${X(it.um)}" y1="${y}" y2="${y}" class="ladder-bar"/><circle cx="${X(it.um)}" cy="${y}" r="5" class="ladder-dot"><title>${it.name}: ${fmtLen(it.um)}</title></circle>`; });
    s += '</svg>';
    const table = h('table', { class: 'compare small' }, h('thead', {}, h('tr', {}, h('th', {}, 'Structure'), h('th', {}, 'Typical size used'), h('th', {}, 'Range'), h('th', {}, 'Times smaller than a kidney'))),
      h('tbody', {}, ITEMS.map(it => h('tr', {}, h('td', {}, it.name), h('td', {}, fmtLen(it.um)), h('td', {}, it.range), h('td', {}, it.um === 110000 ? '–' : '≈ ' + Number((110000 / it.um).toPrecision(2)).toLocaleString('en-GB'))))));
    app.store.flag('compareUsed');
    openModal({ title: 'Compare sizes: from kidney to molecule', wide: true, content: h('div', {},
      h('p', { class: 'muted small' }, 'Each vertical line is TEN TIMES bigger than the one to its left (a powers-of-ten, or logarithmic, scale). A normal scale cannot show a kidney and a water molecule together: the molecule would be hundreds of millions of times too small to see.'),
      h('div', { class: 'compare-svg', html: s }), table,
      h('p', { class: 'small' }, h('strong', {}, 'Orders of magnitude: '), 'a red blood cell (≈ 7.5 µm) is about 1000 times wider than an albumin molecule (≈ 7 nm), and that is why the kidney filter can hold back cells and proteins but let small molecules such as glucose and urea through.')) });
  }
}

// ---------------- specimen inspector ----------------
const fitTo = (g, size = 2) => { const b = new THREE.Box3().setFromObject(g), s = b.getSize(V()); const k = size / Math.max(s.x, s.y, s.z); g.scale.setScalar(k); g.position.sub(b.getCenter(V()).multiplyScalar(k)); const w = new THREE.Group(); w.add(g); return w; };
export const SPECIMENS = {
  kidney: { name: 'Kidney', um: 110000, build: () => { const g = new THREE.Group(); const m = new THREE.Mesh(blobGeo(1, { seg: 48, amp: 0.04, sx: 1, sy: 0.55, sz: 0.4, seed: 3 }), bioMat({ color: 0x8e3b36, roughness: 0.6, key: 'insp-k' })); g.add(m); const p = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), bioMat({ color: 0xf0d9a0, key: 'insp-kp' })); p.position.set(0, -0.42, 0); g.add(p); const u = tubeMesh(curve([[0, -0.5, 0], [0.1, -0.9, 0.1], [0.05, -1.4, 0.1]]), 0.05, bioMat({ color: 0xf0d9a0, key: 'insp-u' }), 20, 8); g.add(u); g.rotation.z = Math.PI / 2; return fitTo(g); } },
  glomerulus: { name: 'Glomerulus in its capsule', um: 200, build: () => { const g = new THREE.Group(); const mat = bioMat({ color: 0xc8282c, key: 'insp-g' }); for (let i = 0; i < 9; i++) { const pts = []; const a0 = i * 0.7, b0 = i * 1.3; for (let k = 0; k <= 10; k++) { const tt = k / 10 * Math.PI * 2; pts.push(V(Math.cos(tt + a0) * Math.sin(tt * 0.5 + b0), Math.sin(tt + b0), Math.cos(tt * 1.5 + a0) * 0.9)); } g.add(tubeMesh(curve(pts, true), 0.18, mat, 40, 8)); } const c = new THREE.Mesh(new THREE.SphereGeometry(1.6, 28, 18, 0, Math.PI * 2, 0.5, Math.PI - 0.5), bioMat({ color: 0xf0d9a0, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, key: 'insp-bc' })); c.rotation.z = Math.PI / 2; g.add(c); return fitTo(g); } },
  cell: { name: 'Tubule cell (with microvilli)', um: 15, build: () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 1.4), bioMat({ color: 0xe8b07a, opacity: 0.85, key: 'insp-c' }))); const mvG = new THREE.CapsuleGeometry(0.03, 0.25, 2, 6), mvM = bioMat({ color: 0xf2c896, key: 'insp-mv' }); for (let i = 0; i < 100; i++) { const m = new THREE.Mesh(mvG, mvM); m.position.set(-0.63 + (i % 10) * 0.14, 0.95, -0.63 + Math.floor(i / 10) * 0.14); g.add(m); } const n = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 12), bioMat({ color: COL.nucleus, key: 'insp-n' })); n.position.y = 0.1; g.add(n); for (let i = 0; i < 6; i++) { const mt = mitochondrion(0.35, 0.08, i, { detail: false }); mt.position.set(-0.45 + i * 0.18, -0.55, 0.3 * Math.sin(i)); mt.rotation.z = Math.PI / 2; g.add(mt); } return fitTo(g); } },
  rbc: { name: 'Red blood cell', um: 7.5, build: () => fitTo(new THREE.Mesh(redBloodCellGeo(1), bioMat({ color: 0xc62f2f, key: 'insp-rbc' }))) },
  albumin: { name: 'Albumin (plasma protein)', um: 0.007, build: () => fitTo(new THREE.Mesh(subGeo('protein', 1), subMat('protein'))) },
  aquaporin: { name: 'Water channel (aquaporin)', um: 0.006, build: () => { const g = new THREE.Group(); const m = bioMat({ color: 0x5a52c8, key: 'insp-aq' }); for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.4, 16), m); c.position.set(Math.cos(i * Math.PI / 2) * 0.36, 0, Math.sin(i * Math.PI / 2) * 0.36); g.add(c); } return fitTo(g); } },
  glucose: { name: 'Glucose molecule', um: 0.0009, build: () => fitTo(new THREE.Mesh(subGeo('glucose', 1), subMat('glucose'))) },
  urea: { name: 'Urea molecule', um: 0.0005, build: () => fitTo(new THREE.Mesh(subGeo('urea', 1), subMat('urea'))) }
};

export function openInspector(app, preset = ['glomerulus', 'cell', 'rbc']) {
  app.nav.exitLock();
  let mode = 'equal', chosen = preset.slice();
  const holder = h('div', { class: 'viewer insp-viewer' });
  const cap = h('p', { class: 'small compare-cap', role: 'status', 'aria-live': 'polite' });
  const facts = h('ul', { class: 'small' });
  let viewer = null, group = null;
  const build = () => {
    if (!viewer) return;
    if (group) { viewer.pivot.remove(group); }
    viewer.clearLabels();
    group = new THREE.Group(); viewer.pivot.add(group);
    const n = chosen.length, maxUm = Math.max(...chosen.map(k => SPECIMENS[k].um));
    const updaters = [];
    chosen.forEach((k, i) => {
      const sp = SPECIMENS[k], obj = sp.build();
      const fit = new THREE.Group(); fit.add(obj);
      const b = new THREE.Box3().setFromObject(obj), s = b.getSize(V()), c = b.getCenter(V());
      const unit = 2 / Math.max(s.x, s.y, s.z);
      obj.position.sub(c);
      const k2 = mode === 'equal' ? unit : unit * (sp.um / maxUm) * (n > 1 ? 1 : 1);
      fit.scale.setScalar(k2);
      fit.position.x = (i - (n - 1) / 2) * 2.6;
      group.add(fit);
      if (obj.userData.update) updaters.push(obj.userData.update);
      const tiny = mode === 'relative' && sp.um / maxUm < 0.01;
      const top = false;
      viewer.addLabel(`${sp.name} · ${fmtLen(sp.um)}${tiny ? ' (too small to see at this scale)' : ''}`, fit, V(0, mode === 'equal' ? (top ? 0.2 : 1.25) : Math.max(0.15, sp.um / maxUm * 1.1), top ? -1.1 : 0), { lead: [0, -24] });
    });
    viewer.onFrame = (dt, tt) => updaters.forEach(f => f(tt, dt));
    viewer.dist = n === 1 ? 3.3 : 3 + n * 1.6;
    // cut-open organelles are best seen from above, looking into the cut
    viewer.rotX = -0.35;
    cap.textContent = mode === 'equal'
      ? 'EQUAL DISPLAY SIZE – NOT TO SCALE: each specimen is enlarged by a different amount so that all are the same size on screen. Use this to compare structures.'
      : 'REPRESENTATIVE RELATIVE SIZE: specimens are shown in proportion to their typical real sizes. Tiny structures may be invisible – that is the point!';
    facts.innerHTML = '';
    chosen.forEach(k => facts.append(h('li', {}, `${SPECIMENS[k].name}: typical size ${fmtLen(SPECIMENS[k].um)}`)));
  };
  const modeSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Comparison mode' },
    ...[['equal', 'Equal display size'], ['relative', 'Representative relative size']].map(([m, l]) => {
      const b = h('button', { 'aria-pressed': String(m === mode), onclick: () => { mode = m; modeSeg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); build(); if (m === 'relative') app.store.flag('compareUsed'); } }, l);
      return b;
    }));
  const picks = h('fieldset', { class: 'insp-picks' }, h('legend', { class: 'small' }, 'Choose up to 4 specimens'),
    ...Object.entries(SPECIMENS).map(([k, sp]) => {
      const cb = h('input', { type: 'checkbox', value: k }); cb.checked = chosen.includes(k);
      cb.addEventListener('change', () => {
        if (cb.checked) { if (chosen.length >= 4) { cb.checked = false; toast('Choose at most 4 specimens.', 'warn'); return; } chosen.push(k); }
        else chosen = chosen.filter(x => x !== k);
        if (!chosen.length) { chosen = [k]; cb.checked = true; }
        build();
      });
      return h('label', { class: 'chk' }, cb, sp.name);
    }));
  const rec = h('button', { class: 'btn small', onclick: () => {
    const d = app.store.data; const key = chosen.join('+') + ':' + mode;
    d.comparisons[key] = { chosen: chosen.slice(), mode, t: Date.now() }; app.store.change('comparison');
    toast('Comparison saved to your journal (Specimen comparisons).', 'info', 3000);
  } }, 'Save comparison to journal');
  const m = openModal({ title: 'Specimen inspector', wide: true, content: h('div', {},
    h('p', { class: 'small muted' }, 'These are illustrative 3D models (molecules shown as the same symbols used in the expedition). Rotate them, then switch between the two comparison modes. In relative-size mode most specimens become invisible next to the largest one – that is the point!'),
    modeSeg, picks, holder, cap, facts, h('div', { class: 'row' }, rec)), onClose: () => viewer && viewer.dispose() });
  try { viewer = new MiniViewer(holder, { distance: 8, reducedMotion: app.settings.get('reducedMotion') }); build(); }
  catch (e) { holder.append(h('p', {}, 'The 3D inspector could not start on this device. The table of sizes above still applies.')); }
  return m;
}
