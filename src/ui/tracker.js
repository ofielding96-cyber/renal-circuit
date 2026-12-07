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
    const a = amt[s.id], f = k[s.id].filtered, e = k[s.id].entering;
    const conc = (x, w) => (s.id === 'water' || s.id === 'rbc' || w <= 0) ? null : x / w; // mg per cm³ = g per dm³
    return {
      id: s.id, name: s.name, unit: s.unit, blood: a.blood, tubule: a.tubule, reabsorbed: a.reabsorbed, cBlood: conc(a.blood, wB), cTubule: conc(a.tubule, wT),
      filtered: f, entering: e,
      // compact view: share of the FILTERED amount still in the filtrate (each substance's own 100 %), or null before filtration
      pctOfFiltered: stageId === 'artery' || f <= 0 ? null : 100 * a.tubule / f,
      // retention: share of what entered the kidney that was never filtered (stays in the blood)
      pctRetained: e > 0 ? 100 * (1 - f / e) : null
    };
  });
  return { k, rows, ok: conserved(k), stage: STAGES.find(x => x.id === stageId) };
}

const BAR_SUBS = ['water', 'glucose', 'urea', 'ions'], KEPT_SUBS = ['rbc', 'protein'];
const SHORT = { water: 'Water', glucose: 'Glucose', urea: 'Urea', ions: 'Ions', rbc: 'Red blood cells', protein: 'Large proteins' };
const pctTxt = (p) => p >= 99.95 ? '100 %' : p >= 10 ? `${Math.round(p)} %` : p >= 0.05 ? `${p.toFixed(1)} %` : '0 %';

/**
 * The substance tracker (V1.1).
 * COMPACT (default): stage, pathway, a one-line explanation and four bars. Each bar is the amount still in the filtrate
 * as a percentage of the amount of THAT substance filtered at the glomerulus, so every bar has its own, stated 100 %:
 * the bars are not on a common amount scale. Red blood cells and large proteins get a "kept in the blood" indicator.
 * DETAIL (one click): every number from V1.0 – amount and concentration tables and the conservation check.
 * The whole tracker can also be collapsed to its title bar.
 */
export class Tracker {
  constructor(app) {
    this.app = app; this.stage = null; this.adh = null; this.view = app.settings.get('trackerView') || 'amount';
    this.detail = app.settings.get('trackerDetail') === true;
    this.live = h('div', { class: 'sr-only', 'aria-live': 'polite' });
    this.body = h('div', { class: 'tr-body', id: 'tracker-body' });
    this.expandBtn = h('button', { class: 'btn small tr-expand', 'data-act': 'expand', 'aria-expanded': String(this.detail), 'aria-controls': 'tracker-detail', onclick: () => this.setDetail(!this.detail) }, this.detail ? 'Less ▴' : 'Details ▾');
    this.toggle = h('button', { class: 'icon-btn', 'aria-expanded': 'true', 'aria-controls': 'tracker-body', title: 'Collapse or open the substance tracker', 'aria-label': 'Collapse or open the substance tracker', onclick: () => this.setOpen(this.body.hidden) }, '–');
    this.el = h('aside', { id: 'tracker', class: 'panel', 'aria-label': 'Substance tracker' },
      h('div', { class: 'panel-head' }, h('h3', {}, 'Substance tracker'), this.toggle), this.body, this.live);
    document.getElementById('hud-right').prepend(this.el);
    this.setOpen(app.settings.get('tracker') !== false, true);
  }
  setOpen(on, silent) {
    this.body.hidden = !on; this.toggle.textContent = on ? '–' : '+'; this.toggle.setAttribute('aria-expanded', String(on));
    this.el.classList.toggle('collapsed', !on);
    if (!silent) this.app.settings.set('tracker', on);
  }
  setDetail(on) {
    this.detail = !!on; this.app.settings.set('trackerDetail', this.detail);
    this.expandBtn.setAttribute('aria-expanded', String(this.detail)); this.expandBtn.textContent = this.detail ? 'Less ▴' : 'Details ▾';
    const d = this.body.querySelector('#tracker-detail'); if (d) { d.hidden = !this.detail; if (this.detail && d.scrollIntoView) d.scrollIntoView({ block: 'nearest' }); }
    this.el.classList.toggle('detail', this.detail);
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
    const R = Object.fromEntries(D.rows.map(r => [r.id, r]));
    const b = this.body; b.innerHTML = '';
    const idx = STAGES.findIndex(s => s.id === stage);
    const path = this.app.store.data.path;
    b.append(h('ol', { class: 'tr-stages', 'aria-label': `Stage ${idx + 1} of ${STAGES.length} along the nephron` }, STAGES.map((s, i) => h('li', { class: i === idx ? 'on' : i < idx ? 'past' : '', title: s.name, 'aria-current': i === idx ? 'step' : null }, h('span', { class: 'sr-only' }, s.name)))),
      h('p', { class: 'tr-stage' }, h('strong', {}, D.stage.name), stage === 'urine' ? ` · ADH ${Math.round(adh * 100)} %` : '',
        path ? h('span', { class: `tr-path ${path}` }, path === 'blood' ? ' · following the blood' : ' · following the filtrate') : null));

    // ---- compact bars
    const bars = h('div', { class: 'tr-bars' });
    if (stage === 'artery') bars.append(h('p', { class: 'tr-none small' }, 'Nothing has been filtered yet: all of every substance is still in the blood.'));
    else {
      bars.append(h('p', { class: 'tr-denom small', id: 'tr-denom' }, 'Still in the filtrate, as % of the amount of that substance filtered at the glomerulus (each bar has its own 100 %).'));
      BAR_SUBS.forEach(id => {
        const r = R[id], p = r.pctOfFiltered, w = Math.max(p > 0 ? 1.5 : 0, Math.min(100, p));
        const amtTxt = `${fmt(r.tubule)} of ${fmt(r.filtered)} ${r.unit} filtered`;
        bars.append(h('div', { class: `tr-bar-row tr-${id}`, role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(p * 10) / 10), 'aria-valuetext': `${SHORT[id]}: ${pctTxt(p)} of the filtered amount still in the filtrate (${amtTxt})`, 'aria-describedby': 'tr-denom', title: amtTxt },
          h('span', { class: 'tr-lbl' }, subIcon(id, 14), ' ', SHORT[id]),
          h('span', { class: 'tr-track', 'aria-hidden': 'true' }, h('span', { class: 'tr-fill', style: { width: w + '%', background: SUBSTANCES.find(s => s.id === id).color } })),
          h('span', { class: 'tr-pct' }, pctTxt(p))));
      });
    }
    b.append(bars);
    b.append(h('div', { class: 'tr-kept small', 'aria-label': 'Kept in the blood (not filtered)' },
      h('span', { class: 'tr-kept-t' }, 'Kept in the blood:'),
      ...KEPT_SUBS.map(id => h('span', { class: `tr-kept-item tr-${id}`, title: `${SHORT[id]}: ${pctTxt(R[id].pctRetained)} of what enters the kidney stays in the blood – too large to be filtered` }, subIcon(id, 13), ' ', SHORT[id], ' ', h('strong', {}, pctTxt(R[id].pctRetained))))));

    // ---- detail (every V1.0 number)
    const det = h('div', { class: 'tr-detail', id: 'tracker-detail' });
    det.hidden = !this.detail;
    const seg = h('div', { class: 'seg small', role: 'group', 'aria-label': 'Tracker view' },
      ...[['amount', 'Amount'], ['concentration', 'Concentration']].map(([v, l]) => h('button', { 'aria-pressed': String(this.view === v), onclick: () => { this.setView(v); this.update(); } }, l)));
    det.append(seg);
    const filtrateCol = stage === 'artery' ? null : stage === 'urine' ? 'In urine' : 'In filtrate';
    const head = h('tr', {}, h('th', { scope: 'col' }, 'Substance'), h('th', { scope: 'col' }, 'In blood'), filtrateCol ? h('th', { scope: 'col' }, filtrateCol) : null);
    const rows = D.rows.map(r => {
      const val = (x, c) => conc ? (r.id === 'water' ? `${fmt(x)} cm³` : r.id === 'rbc' ? (x > 0 ? 'present' : 'none') : c == null ? '–' : `${fmt(c)} g/dm³`) : (r.id === 'rbc' ? (x > 0 ? 'all' : 'none') : `${fmt(x)} ${r.unit}`);
      return h('tr', { class: 'tr-' + r.id }, h('th', { scope: 'row' }, subIcon(r.id), ' ', SHORT[r.id]),
        h('td', {}, val(r.blood, r.cBlood)), filtrateCol ? h('td', { class: r.tubule > 0 ? '' : 'zero' }, val(r.tubule, r.cTubule)) : null);
    });
    det.append(h('table', { class: 'tr-table small' }, h('caption', { class: 'sr-only' }, `${conc ? 'Concentrations' : 'Amounts per minute'} at: ${D.stage.name}`), h('thead', {}, head), h('tbody', {}, rows)));
    det.append(h('p', { class: 'tr-note small muted' }, conc
      ? 'Concentration = how much substance is dissolved in each dm³ of liquid. It rises when water is removed, even if no substance is added.'
      : 'Amount = how much substance passes per minute through both kidneys (model values). Amounts are never created: they are filtered, reabsorbed or left in the urine.'));
    det.append(h('p', { class: `tr-check small ${D.ok ? 'ok' : 'bad'}` }, D.ok ? '✓ Conservation check: for every substance, amount filtered = amount reabsorbed + amount in urine.' : '⚠ Model conservation check failed.'));
    b.append(h('div', { class: 'tr-foot' }, this.expandBtn, h('span', { class: `tr-ok small ${D.ok ? 'ok' : 'bad'}`, title: 'Model conservation check (details in the expanded view)' }, D.ok ? '✓ conserved' : '⚠ check failed')), det,
      h('p', { class: 'tr-insight small' }, insight(stage, D, conc)));
    this.el.classList.toggle('detail', this.detail);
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
