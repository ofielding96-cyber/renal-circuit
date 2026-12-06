import * as THREE from 'three';
import { h, openModal, toast } from './dom.js';
import { MiniViewer } from './viewer3d.js';
import { STOPS, SCALE_MAP } from '../content/stops.js';
import { membraneMat, bioMat } from '../world/materials.js';
import { V, COL, blobGeo, mitochondrion, chloroplast, bacterium, roundedBox, ribosomeGeo } from '../world/parts.js';
import { redBloodCell, sperm } from '../world/specialised.js';
import { t } from '../i18n/strings.js';

/**
 * The scale system (flagship feature):
 *  - four biological levels (tissue → cell → organelle → molecular) plus the laboratory, with step buttons that travel
 *    between them for the current subject (animal, plant or bacterium);
 *  - a scale bar that is ONLY drawn when the current view is calibrated (env.unitUm), measured at the centre of view;
 *  - the equivalent magnification of the image on this screen;
 *  - a clear note of what is enlarged or illustrative in each view;
 *  - announcements (toast + aria-live) whenever the level changes;
 *  - the "Compare sizes" tool and the specimen inspector.
 */
export const LEVELS = {
  lab: { name: 'Laboratory (human scale)', short: 'Lab', dims: 'Benches ≈ 1 m high; a microscope ≈ 35 cm tall.', text: 'Normal human scale: metres and centimetres.' },
  tissue: { name: 'Tissue level', short: 'Tissue', dims: 'Tissues ≈ 0.1–1 mm across, made of cells 10–100 µm wide.', text: 'Groups of cells with a similar structure and function.' },
  cell: { name: 'Cell level', short: 'Cell', dims: 'Animal cells ≈ 10–30 µm · plant cells ≈ 10–100 µm · bacteria ≈ 1–5 µm.', text: 'A single cell, seen from outside or inside.' },
  organelle: { name: 'Organelle level', short: 'Organelle', dims: 'Nucleus ≈ 5–10 µm · chloroplast ≈ 3–10 µm · mitochondrion ≈ 0.5–1 µm wide · ribosome ≈ 20–30 nm.', text: 'Sub-cellular structures. Most are only visible in detail with an electron microscope.' },
  molecular: { name: 'Molecular level', short: 'Molecular', dims: 'Cell membrane ≈ 7–10 nm thick · DNA double helix ≈ 2 nm wide · a water molecule ≈ 0.3 nm.', text: 'Molecules and membranes. Far beyond the resolution of any light microscope.' }
};
const ORDER = ['tissue', 'cell', 'organelle', 'molecular'];

// what is real and what is illustrative at each stop
const NOTES = {
  lab: 'Real human scale.',
  a_tissue: 'Calibrated tissue view (1 unit = 2 µm). Cell outlines simplified.',
  a_out: 'Calibrated (1 unit ≈ 0.33 µm). Ribosomes enlarged ≈ 4× so they are visible.', a_in: 'Calibrated (1 unit ≈ 0.33 µm). Ribosomes enlarged ≈ 4×; cytoplasm particles illustrative.', a_mito: 'Calibrated (1 unit ≈ 0.33 µm).',
  p_tissue: 'Calibrated tissue view (1 unit = 2 µm).', p_out: 'Calibrated (1 unit = 1 µm). Ribosomes enlarged ≈ 12×.', p_in: 'Calibrated (1 unit = 1 µm). Ribosomes enlarged ≈ 12×.', p_chloro: 'Calibrated (1 unit = 1 µm).',
  b_colony: 'Calibrated: bacteria and the red blood cell at TRUE relative size (1 unit = 0.2 µm).', b_out: 'Calibrated (1 unit = 0.05 µm). Flagellum shortened.', b_in: 'Calibrated (1 unit = 0.05 µm). Ribosomes close to true size.',
  gallery: 'ILLUSTRATIVE: every model is shown at the same display size. Real sizes are on each plaque.',
  transport: 'ILLUSTRATIVE: molecules hugely enlarged and far fewer than in reality; not to scale.',
  cellcycle: 'ILLUSTRATIVE model cell with only 4 chromosomes; not to scale.',
  stem: 'ILLUSTRATIVE: models at equal display size; not to scale.'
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
    this.app = app; this.shown = null; this.subject = 'animal';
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
    this.el = h('div', { id: 'scale-hud', role: 'region', 'aria-label': 'Scale' },
      stepRow, this.live, this.dims, this.barWrap, this.mag, this.note,
      h('div', { class: 'scale-tools' }, this.pauseBtn,
        h('button', { class: 'btn small', id: 'btn-compare', onclick: () => this.openCompare() }, '📏 ' + t('scale.compare')),
        h('button', { class: 'btn small', id: 'btn-specimen', onclick: () => openInspector(app) }, '🔬 ' + t('scale.inspector'))));
    document.getElementById('app').append(this.el);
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
    toast(w.bioPaused ? 'Biology paused: moving particles, beating flagella and dividing cells are frozen. You can still move, look and click.' : 'Biology resumed.', 'info', 3500);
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
        toast(h('span', {}, h('strong', {}, `${prev && prev !== 'lab' && lv !== 'lab' ? dir + ' → ' : ''}${LEVELS[lv].name}. `), LEVELS[lv].dims), 'info', 5000);
      }
    }
    // steps available for this subject
    const subj = st.subject || this.subject;
    ORDER.forEach(k => { this.steps[k].disabled = !SCALE_MAP[subj]?.[k]; });
    const envId = app.world.current?.id;
    this.note.textContent = NOTES[st.id] || NOTES[envId] || '';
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

  // ---------------- relative size comparison tool ----------------
  openCompare() {
    const app = this.app; app.nav.exitLock();
    const ITEMS = [
      { id: 'plant', name: 'Plant cell', um: 60, range: '10–100 µm', shape: 'rect', color: '#8bc37a' },
      { id: 'animal', name: 'Human cheek / body cell', um: 20, range: '10–30 µm (cheek cells ≈ 50 µm)', shape: 'blob', color: '#e0a070' },
      { id: 'rbc', name: 'Red blood cell', um: 7.5, range: '7–8 µm', shape: 'disc', color: '#c43a3a' },
      { id: 'nucleus', name: 'Nucleus', um: 6, range: '5–10 µm', shape: 'circle', color: '#7a5bc0' },
      { id: 'chloro', name: 'Chloroplast', um: 5, range: '3–10 µm long', shape: 'lens', color: '#3f9a3a' },
      { id: 'bact', name: 'Bacterium (E. coli-sized)', um: 2, range: '1–5 µm long', shape: 'rod', color: '#c8b26a' },
      { id: 'mito', name: 'Mitochondrion', um: 1.5, range: '0.5–1 µm wide, 1–2 µm long', shape: 'rod', color: '#d4553c' },
      { id: 'ribo', name: 'Ribosome', um: 0.025, range: '20–30 nm', shape: 'circle', color: '#8a2c2c' }
    ];
    let mode = 'relative', zoom = 1;
    const svgBox = h('div', { class: 'compare-svg' });
    const cap = h('p', { class: 'small compare-cap', role: 'status', 'aria-live': 'polite' });
    const table = h('table', { class: 'compare small' }, h('thead', {}, h('tr', {}, h('th', {}, 'Structure'), h('th', {}, 'Typical size used'), h('th', {}, 'Range'), h('th', {}, '× smaller than the plant cell'))),
      h('tbody', {}, ITEMS.map(it => h('tr', {}, h('td', {}, it.name), h('td', {}, fmtLen(it.um)), h('td', {}, it.range), h('td', {}, it.id === 'plant' ? '–' : '× ' + Math.round(60 / it.um).toLocaleString('en-GB'))))));
    const W = 640, HH = 260, base = 220;
    const shapeSvg = (it, x, w) => {
      const hgt = it.shape === 'rect' ? w * 0.55 : it.shape === 'rod' ? w * 0.4 : it.shape === 'lens' ? w * 0.45 : it.shape === 'disc' ? w * 0.3 : w;
      const y = base - hgt;
      if (w < 1.2) return `<circle cx="${x + 3}" cy="${base - 3}" r="2.5" fill="none" stroke="${it.color}" stroke-dasharray="2 2"/>`;
      if (it.shape === 'rect') return `<rect x="${x}" y="${y}" width="${w}" height="${hgt}" rx="${w * 0.06}" fill="${it.color}" fill-opacity=".55" stroke="${it.color}"/>`;
      if (it.shape === 'rod' || it.shape === 'lens' || it.shape === 'disc') return `<rect x="${x}" y="${y}" width="${w}" height="${hgt}" rx="${hgt / 2}" fill="${it.color}" fill-opacity=".6" stroke="${it.color}"/>`;
      return `<ellipse cx="${x + w / 2}" cy="${base - hgt / 2}" rx="${w / 2}" ry="${hgt / 2 * (it.shape === 'blob' ? 0.85 : 1)}" fill="${it.color}" fill-opacity=".55" stroke="${it.color}"/>`;
    };
    const draw = () => {
      let out = '', x = 14, labels = '';
      if (mode === 'equal') {
        const w = (W - 30) / ITEMS.length - 10;
        ITEMS.forEach((it, i) => { const xx = 14 + i * (w + 10); out += shapeSvg(it, xx, w); labels += `<text x="${xx + w / 2}" y="${base + 16}" text-anchor="middle" class="tk">${it.name.split(' ')[0]}</text><text x="${xx + w / 2}" y="${base + 30}" text-anchor="middle" class="tk2">${fmtLen(it.um)}</text>`; });
        cap.textContent = 'EQUAL DISPLAY SIZE – NOT TO SCALE. Every structure is drawn the same width so you can compare shapes. Read the real sizes underneath.';
      } else {
        // representative relative size: µm → px, smallest items first so zooming keeps them in view
        const pxPerUm = (W - 40) / (ITEMS.reduce((a, it) => a + it.um, 0) + 6) * zoom;
        [...ITEMS].reverse().forEach(it => {
          const w = it.um * pxPerUm;
          if (x < W) { out += shapeSvg(it, x, w); if (x + Math.max(w, 6) / 2 < W - 20) labels += `<text x="${x + Math.max(w, 6) / 2}" y="${base + 16}" text-anchor="middle" class="tk">${it.name.split(' ')[0]}${w < 1.2 ? '*' : ''}</text>`; }
          x += Math.max(w, 6) + 6;
        });
        const bar = NICE.filter(n => n * pxPerUm < 160).pop() || 0.001;
        out += `<line x1="14" y1="${HH - 6}" x2="${14 + bar * pxPerUm}" y2="${HH - 6}" stroke="#4fd1c5" stroke-width="3"/><text x="${20 + bar * pxPerUm}" y="${HH - 2}" class="tk">${fmtLen(bar)}</text>`;
        cap.textContent = `REPRESENTATIVE RELATIVE SIZE (zoom ×${zoom}): every structure is drawn in proportion, using typical sizes. * = smaller than one pixel at this zoom – zoom in to see it. Shapes are simplified.`;
      }
      svgBox.innerHTML = `<svg viewBox="0 0 ${W} ${HH}" role="img" aria-label="${cap.textContent}">${out}${labels}</svg>`;
    };
    const modeSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Comparison mode' },
      ...[['relative', 'Representative relative size'], ['equal', 'Equal display size']].map(([m, l]) => {
        const b = h('button', { 'aria-pressed': String(m === mode), onclick: () => { mode = m; modeSeg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); zoomRow.hidden = m !== 'relative'; draw(); if (m === 'relative') app.store.flag('compareUsed'); } }, l);
        return b;
      }));
    const zoomRow = h('div', { class: 'row', role: 'group', 'aria-label': 'Zoom' }, h('span', { class: 'small' }, 'Zoom: '),
      ...[1, 10, 100, 1000].map(z => h('button', { class: 'btn small', onclick: () => { zoom = z; draw(); } }, '×' + z)));
    draw(); app.store.flag('compareUsed');
    openModal({ title: 'Compare sizes', wide: true, content: h('div', {},
      h('p', { class: 'muted small' }, 'Cells and their structures vary in size; these are typical values. Switch modes to see the difference between a diagram drawn at equal size and a representation at true relative size.'),
      modeSeg, zoomRow, svgBox, cap, table,
      h('p', { class: 'small' }, h('strong', {}, 'Orders of magnitude: '), 'a plant cell (≈ 60 µm) is about 30 times – between one and two orders of magnitude – longer than a bacterium (≈ 2 µm), and over 1000 times (three orders of magnitude) wider than a ribosome.')) });
  }
}

// ---------------- specimen inspector ----------------
// Real typical sizes (µm) for "representative relative size" mode.
export const SPECIMENS = {
  animal: { name: 'Animal cell', um: 20, build: () => { const g = new THREE.Group(); g.add(new THREE.Mesh(blobGeo(1, { seg: 40, amp: 0.08, seed: 5 }), membraneMat(COL.membrane, 0.3, 0.4))); const n = new THREE.Mesh(new THREE.SphereGeometry(0.33, 24, 16), bioMat({ color: COL.nucleus, key: 'insp-n' })); n.position.set(-0.15, 0.05, 0); g.add(n); for (let i = 0; i < 7; i++) { const m = mitochondrion(0.16, 0.05, i); m.position.set(Math.cos(i) * 0.6, Math.sin(i * 2) * 0.4, Math.sin(i) * 0.4); m.rotation.z = i; g.add(m); } return g; } },
  plant: { name: 'Plant cell (leaf)', um: 60, build: () => { const g = new THREE.Group(); g.add(new THREE.Mesh(roundedBox(2, 1, 1, 0.12, 4), bioMat({ color: COL.wall, opacity: 0.45, key: 'insp-w' }))); const vac = new THREE.Mesh(roundedBox(1.6, 0.66, 0.66, 0.2, 4), bioMat({ color: COL.vacuole, opacity: 0.4, key: 'insp-v' })); g.add(vac); for (let i = 0; i < 14; i++) { const c = chloroplast(0.16, i, { detail: false }); c.position.set(-0.85 + (i % 7) * 0.28, (i < 7 ? 0.4 : -0.4), 0.35 * (i % 2 ? 1 : -1)); g.add(c); } const n = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), bioMat({ color: COL.nucleus, key: 'insp-n' })); n.position.set(0.6, 0.38, 0); g.add(n); return g; } },
  bacterium: { name: 'Bacterium', um: 2, build: () => { const b = bacterium({ L: 40, R: 9, q: 0.35, ribosomes: 120, pili: false }); b.scale.setScalar(1 / 58); return b; } },
  rbc: { name: 'Red blood cell', um: 7.5, build: () => { const m = redBloodCell(); const g = new THREE.Group(); g.add(m.group); const b = new THREE.Box3().setFromObject(m.group); const s = b.getSize(V()); m.group.scale.setScalar(2 / Math.max(s.x, s.y, s.z)); return g; } },
  sperm: { name: 'Sperm cell', um: 55, build: () => { const m = sperm({ q: 0.5 }); const g = new THREE.Group(); g.add(m.group); const b = new THREE.Box3().setFromObject(m.group); const s = b.getSize(V()); m.group.scale.setScalar(2 / Math.max(s.x, s.y, s.z)); m.group.position.sub(b.getCenter(V()).multiplyScalar(2 / Math.max(s.x, s.y, s.z))); g.userData.update = (tt, dt) => m.update(tt, dt); return g; } },
  mito: { name: 'Mitochondrion', um: 1.5, build: () => mitochondrion(2, 0.55, 3, { cut: true }) },
  chloro: { name: 'Chloroplast', um: 5, build: () => chloroplast(2, 4, { cut: true }) },
  ribo: { name: 'Ribosome', um: 0.025, build: () => new THREE.Mesh(ribosomeGeo(0.5), bioMat({ color: COL.ribosome, key: 'insp-r' })) }
};

export function openInspector(app, preset = ['animal', 'plant', 'bacterium']) {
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
      const top = chosen.every(c => c === 'mito' || c === 'chloro');
      viewer.addLabel(`${sp.name} · ${fmtLen(sp.um)}${tiny ? ' (too small to see at this scale)' : ''}`, fit, V(0, mode === 'equal' ? (top ? 0.2 : 1.25) : Math.max(0.15, sp.um / maxUm * 1.1), top ? -1.1 : 0), { lead: [0, -24] });
    });
    viewer.onFrame = (dt, tt) => updaters.forEach(f => f(tt, dt));
    viewer.dist = n === 1 ? 3.3 : 3 + n * 1.6;
    // cut-open organelles are best seen from above, looking into the cut
    viewer.rotX = chosen.every(k => k === 'mito' || k === 'chloro') ? -0.85 : -0.35;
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
    h('p', { class: 'small muted' }, 'These are illustrative 3D models, not micrographs. Rotate them, then switch between the two comparison modes.'),
    modeSeg, picks, holder, cap, facts, h('div', { class: 'row' }, rec)), onClose: () => viewer && viewer.dispose() });
  try { viewer = new MiniViewer(holder, { distance: 8, reducedMotion: app.settings.get('reducedMotion') }); build(); }
  catch (e) { holder.append(h('p', {}, 'The 3D inspector could not start on this device. The table of sizes above still applies.')); }
  return m;
}
