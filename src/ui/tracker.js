import { h } from './dom.js';
import { SUBSTANCES, STAGES, NORMAL, kidneyMinute, stageAmounts, conserved } from '../sim/renal.js';
import { TRACKER_STAGE } from '../content/stops.js';

// The persistent substance tracker. Every number comes from the shared model (sim/renal.js) so the tracker, the 3D
// scenes, the data lab and the investigations always agree. It follows ONE MINUTE of blood flow through both kidneys.
// Two views: AMOUNT (how much of the substance, per minute) and CONCENTRATION (how much in each cm³ of liquid).
// The key teaching point: the amount of urea never increases along the tubule, but its concentration does, because
// water is removed.

const SHAPE_SVG = {
  water: '<path d="M8 2 C8 2 3 8 3 11 a5 5 0 0 0 10 0 C13 8 8 2 8 2z"/>',
  glucose: '<polygon points="8,1.5 14,5 14,11 8,14.5 2,11 2,5"/>',
  urea: '<polygon points="8,2 14.5,14 1.5,14"/>',
  ions: '<path d="M6 2h4v4h4v4h-4v4H6v-4H2V6h4z"/>',
  rbc: '<ellipse cx="8" cy="8" rx="6.5" ry="4.5"/><ellipse cx="8" cy="8" rx="2.5" ry="1.5" fill="#0006"/>',
  protein: '<polygon points="8,1 10,6 15,6 11,9.5 12.5,15 8,11.5 3.5,15 5,9.5 1,6 6,6"/>'
};
export const subIcon = (id, size = 16) => {
  const s = SUBSTANCES.find(x => x.id === id);
  const span = h('span', { class: 'sub-ico', 'aria-hidden': 'true' });
  span.innerHTML = `<svg viewBox="0 0 16 16" width="${size}" height="${size}" fill="${s.color}">${SHAPE_SVG[id] || ''}</svg>`;
  return span;
};

const fmt = (x) => { const a = Math.abs(x); return a >= 100 ? Math.round(x).toLocaleString('en-GB') : a >= 10 ? x.toFixed(1) : a >= 1 ? x.toFixed(1) : a > 0 ? x.toFixed(2) : '0'; };

/** what the tracker shows for a stage at an ADH level: per substance amounts and concentrations in blood and tubule */
export function trackerData(stageId, adh = NORMAL.adh) {
  const k = kidneyMinute({ adh });
  const amt = stageAmounts(k, stageId);
  const wB = amt.water.blood, wT = amt.water.tubule;
  const rows = SUBSTANCES.map(s => {
    const a = amt[s.id];
    const conc = (x, w) => (s.id === 'water' || s.id === 'rbc' || w <= 0) ? null : x / w; // mg per cm³ = g per dm³
    return { id: s.id, name: s.name, unit: s.unit, blood: a.blood, tubule: a.tubule, reabsorbed: a.reabsorbed, cBlood: conc(a.blood, wB), cTubule: conc(a.tubule, wT) };
  });
  return { k, rows, ok: conserved(k), stage: STAGES.find(x => x.id === stageId) };
}

export class Tracker {
  constructor(app) {
    this.app = app; this.stage = null; this.adh = null; this.view = app.settings.get('trackerView') || 'amount';
    this.live = h('div', { class: 'sr-only', 'aria-live': 'polite' });
    this.body = h('div', { class: 'tr-body', id: 'tracker-body' });
    this.toggle = h('button', { class: 'icon-btn', 'aria-expanded': 'true', 'aria-controls': 'tracker-body', title: 'Show or hide the substance tracker', onclick: () => this.setOpen(this.body.hidden) }, '–');
    this.el = h('aside', { id: 'tracker', class: 'panel', 'aria-label': 'Substance tracker' },
      h('div', { class: 'panel-head' }, h('h3', {}, 'Substance tracker'), this.toggle), this.body, this.live);
    document.getElementById('app').append(this.el);
    this.setOpen(app.settings.get('tracker') !== false, true);
  }
  setOpen(on, silent) {
    this.body.hidden = !on; this.toggle.textContent = on ? '–' : '+'; this.toggle.setAttribute('aria-expanded', String(on));
    this.el.classList.toggle('collapsed', !on);
    if (!silent) this.app.settings.set('tracker', on);
  }
  setView(v) {
    this.view = v; this.app.settings.set('trackerView', v);
    if (v === 'concentration') this.app.store.flag('trackerView', true);
    this.stage = null; // force re-render
  }
  currentAdh() { const d = this.app.world.envs.duct; return d && d.params ? d.params.adh : NORMAL.adh; }

  /** called each frame; re-renders only when the stage, ADH or view changes */
  update() {
    const st = this.app.currentStopDef(); if (!st) return;
    const stage = TRACKER_STAGE[st.id];
    this.el.hidden = !stage;
    if (!stage) return;
    const adh = Math.round(this.currentAdh() * 100) / 100;
    if (stage === this.stage && adh === this.adh && this.path === this.app.store.data.path) return;
    const changed = stage !== this.stage;
    this.stage = stage; this.adh = adh; this.path = this.app.store.data.path;
    const seen = { ...(this.app.store.data.flags.trackerStages || {}) };
    if (!seen[stage]) { seen[stage] = true; this.app.store.flag('trackerStages', seen); }
    this.render(stage, adh);
    if (changed) { const S = STAGES.find(x => x.id === stage); this.live.textContent = `Substance tracker: ${S.name}.`; }
  }

  render(stage, adh) {
    const D = trackerData(stage, adh), conc = this.view === 'concentration';
    const b = this.body; b.innerHTML = '';
    const idx = STAGES.findIndex(s => s.id === stage);
    b.append(h('ol', { class: 'tr-stages', 'aria-label': 'Stages along the nephron' }, STAGES.map((s, i) => h('li', { class: i === idx ? 'on' : i < idx ? 'past' : '', title: s.name, 'aria-current': i === idx ? 'step' : null }, h('span', { class: 'sr-only' }, s.name)))),
      h('p', { class: 'tr-stage' }, h('strong', {}, D.stage.name), stage === 'urine' ? ` · ADH ${Math.round(adh * 100)} %` : ''));
    const seg = h('div', { class: 'seg small', role: 'group', 'aria-label': 'Tracker view' },
      ...[['amount', 'Amount'], ['concentration', 'Concentration']].map(([v, l]) => h('button', { 'aria-pressed': String(this.view === v), onclick: () => { this.setView(v); this.update(); } }, l)));
    b.append(seg);
    const filtrateCol = stage === 'artery' ? null : stage === 'urine' ? 'In urine' : 'In filtrate';
    const head = h('tr', {}, h('th', { scope: 'col' }, 'Substance'), h('th', { scope: 'col' }, 'In blood'), filtrateCol ? h('th', { scope: 'col' }, filtrateCol) : null);
    const rows = D.rows.map(r => {
      const val = (x, c) => conc ? (r.id === 'water' ? `${fmt(x)} cm³` : r.id === 'rbc' ? (x > 0 ? 'present' : 'none') : c == null ? '–' : `${fmt(c)} g/dm³`) : (r.id === 'rbc' ? (x > 0 ? 'all of them' : 'none') : `${fmt(x)} ${r.unit}`);
      return h('tr', { class: 'tr-' + r.id }, h('th', { scope: 'row' }, subIcon(r.id), ' ', r.name),
        h('td', {}, val(r.blood, r.cBlood)), filtrateCol ? h('td', { class: r.tubule > 0 ? '' : 'zero' }, val(r.tubule, r.cTubule)) : null);
    });
    b.append(h('table', { class: 'tr-table small' }, h('caption', { class: 'sr-only' }, `${conc ? 'Concentrations' : 'Amounts per minute'} at: ${D.stage.name}`), h('thead', {}, head), h('tbody', {}, rows)));
    b.append(h('p', { class: 'tr-note small muted' }, conc
      ? 'Concentration = how much substance is dissolved in each dm³ of liquid. It rises when water is removed, even if no substance is added.'
      : 'Amount = how much substance passes per minute through both kidneys (model values). Amounts are never created: they are filtered, reabsorbed or left in the urine.'));
    b.append(h('p', { class: 'tr-insight small' }, insight(stage, D, conc)));
    b.append(h('p', { class: `tr-check small ${D.ok ? 'ok' : 'bad'}` }, D.ok ? '✓ Conservation check: for every substance, amount filtered = amount reabsorbed + amount in urine.' : '⚠ Model conservation check failed.'));
    if (this.app.store.data.path) b.append(h('p', { class: 'small muted' }, `You are following the ${this.app.store.data.path === 'blood' ? 'BLOOD' : 'FILTRATE'} pathway.`));
  }
}

function insight(stage, D, conc) {
  const r = Object.fromEntries(D.rows.map(x => [x.id, x]));
  const u = r.urea;
  switch (stage) {
    case 'artery': return 'Blood arriving at the kidneys: each minute about 600 cm³ of plasma carries glucose, urea, ions, proteins and red blood cells.';
    case 'capsule': return conc ? `The filtrate has the SAME concentration of glucose, urea and ions as plasma (${fmt(u.cTubule)} g/dm³ urea) – filtration is not selective – but no protein and no cells.`
      : `About a fifth of the plasma (${fmt(r.water.tubule)} cm³) has been filtered. Glucose and urea are filtered too; proteins and red blood cells stay in the blood.`;
    case 'afterPCT': return conc ? `All the glucose has gone from the filtrate. Urea’s concentration has risen to ${fmt(u.cTubule)} g/dm³ because most of the water has been reabsorbed.`
      : `All ${fmt(r.glucose.reabsorbed)} mg of glucose has been reabsorbed, plus most of the water and ions. The amount of urea has gone DOWN (some diffuses back), not up.`;
    case 'afterLoop': return 'More water and ions have been reabsorbed. Only about 15 % of the filtered water is left in the tubule.';
    case 'urine': return conc ? `Urea in urine: ${fmt(u.cTubule)} g/dm³ – about ${Math.round(u.cTubule / 0.3)} times its concentration in plasma – although its AMOUNT (${fmt(u.tubule)} mg) is less than was filtered (${fmt(u.tubule + u.reabsorbed)} mg).`
      : `Urine: ${fmt(r.water.tubule)} cm³ per minute containing urea, some ions and excess water, and no glucose or protein. Change ADH in the collecting duct and watch the volume change.`;
    default: return '';
  }
}
