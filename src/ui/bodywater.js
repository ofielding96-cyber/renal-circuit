import { h, openModal, toast } from './dom.js';
import { renderQuestion } from './quiz.js';
import { BODY, cellVolume } from '../sim/renal.js';

const o = (t, ok, fb) => ({ t, ok: !!ok, fb });

// ------------------------------------------------------------------------------------------------ water balance board
// Typical daily values (dm³ per day) for an adult; rounded, illustrative. Gains: drinks, water in food, water made by
// respiration. Losses: lungs (exhaled vapour) and skin (sweat) are NOT controlled for water balance; the pupil sets urine.
export const DAYS = {
  cool: { name: 'A cool day, resting', gains: { drink: 1.5, food: 0.8, resp: 0.3 }, lungs: 0.4, skin: 0.5 },
  hot: { name: 'A hot day', gains: { drink: 2.0, food: 0.8, resp: 0.3 }, lungs: 0.4, skin: 1.6 },
  exercise: { name: 'A hot day with exercise', gains: { drink: 2.5, food: 0.8, resp: 0.3 }, lungs: 0.7, skin: 2.3 }
};
export const urineNeeded = (d) => +(Object.values(d.gains).reduce((a, b) => a + b, 0) - d.lungs - d.skin).toFixed(2);
export const WB_Q = { id: 'wb_q1', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'Look at your three balanced days. Why was the urine volume you needed smallest on the hot exercise day?',
  options: [o('More water was lost in sweat and breath, so the kidneys had to reabsorb more water and produce less urine', 1, 'Correct – the kidneys compensate for losses the body cannot control.'),
    o('Exercise stops the kidneys from filtering', 0, 'Filtration continues; it is reabsorption that changes.'),
    o('Sweating removes all of the urea, so urine is not needed', 0, 'Sweat contains only a little urea; urine is still essential.'),
    o('The person drank less', 0, 'They actually drank more on the exercise day.')] };

export function openWaterBalance(app) {
  app.nav.exitLock();
  const store = app.store, rec = store.inv('waterBoard');
  const solved = { ...(rec.solved || {}) };
  let day = 'cool', urine = 1.0;
  const board = h('div', { class: 'wb-board' });
  const status = h('p', { class: 'small', role: 'status', 'aria-live': 'polite' });
  const slider = h('input', { type: 'range', min: 0.3, max: 3, step: 0.1, value: urine, 'aria-label': 'Urine volume per day, dm³', id: 'wb-urine' });
  const out = h('output', { for: 'wb-urine' });
  const qBox = h('div', {});
  const bar = (label, v, max, cls, note) => h('div', { class: 'wb-row' }, h('span', { class: 'wb-lbl' }, label), h('span', { class: 'wb-track' }, h('span', { class: `wb-fill ${cls}`, style: { width: (v / max * 100).toFixed(1) + '%' } })), h('span', { class: 'wb-val' }, `${v.toFixed(1)} dm³`), note ? h('span', { class: 'small muted wb-note' }, note) : null);
  const render = () => {
    const D = DAYS[day], gain = Object.values(D.gains).reduce((a, b) => a + b, 0), loss = D.lungs + D.skin + urine, max = 4;
    out.textContent = `${urine.toFixed(1)} dm³ per day`;
    board.innerHTML = '';
    board.append(h('div', { class: 'wb-col' }, h('h4', {}, 'Water gained'),
      bar('Drinks', D.gains.drink, max, 'gain'), bar('Water in food', D.gains.food, max, 'gain'), bar('Made in respiration', D.gains.resp, max, 'gain'),
      h('p', { class: 'wb-total' }, `Total gained: ${gain.toFixed(1)} dm³`)),
    h('div', { class: 'wb-col' }, h('h4', {}, 'Water lost'),
      bar('Lungs (breathing out)', D.lungs, max, 'loss', 'no control'), bar('Skin (sweat)', D.skin, max, 'loss', 'no control'), bar('Kidneys (urine)', urine, max, 'urine', 'CONTROLLED'),
      h('p', { class: 'wb-total' }, `Total lost: ${loss.toFixed(1)} dm³`)));
    const diff = +(gain - loss).toFixed(2), need = urineNeeded(D);
    const tip = h('div', { class: `wb-scale ${Math.abs(diff) < 0.051 ? 'level' : diff > 0 ? 'gain' : 'loss'}`, role: 'img', 'aria-label': `Balance: ${Math.abs(diff) < 0.051 ? 'balanced' : diff > 0 ? 'more gained than lost' : 'more lost than gained'}` }, h('span', { class: 'beam', style: { transform: `rotate(${Math.max(-12, Math.min(12, -diff * 10))}deg)` } }));
    board.append(tip);
    if (Math.abs(urine - need) < 0.051) {
      if (!solved[day]) { solved[day] = urine; store.setInv('waterBoard', { solved: { ...solved } }); }
      status.textContent = `Balanced! On “${D.name}” the kidneys must produce about ${need.toFixed(1)} dm³ of urine. ${urine < 0.6 ? 'This is close to the minimum: some urine is always needed to remove urea.' : ''}`;
    } else status.textContent = diff > 0 ? `Water gained is ${diff.toFixed(1)} dm³ more than water lost: the body would gain water. Increase the urine volume.` : `Water lost is ${(-diff).toFixed(1)} dm³ more than water gained: the body would lose water. Reduce the urine volume.`;
    const all = Object.keys(DAYS).every(k => solved[k]);
    daysEl.querySelectorAll('button').forEach(b => { b.textContent = DAYS[b.dataset.k].name + (solved[b.dataset.k] ? ' ✓' : ''); });
    if (all && !store.data.flags.waterBoardDone) { store.flag('waterBoardDone'); toast('Water budget balanced for all three days ✓', 'info', 3500); }
    if (all && !qBox.childNodes.length) qBox.append(h('h4', {}, 'Question'), renderQuestion(WB_Q, store, {}));
  };
  const daysEl = h('div', { class: 'seg', role: 'group', 'aria-label': 'Choose a day' }, ...Object.keys(DAYS).map(k => h('button', { 'data-k': k, 'aria-pressed': String(k === day), onclick: (e) => { day = k; daysEl.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); render(); } }, DAYS[k].name)));
  slider.addEventListener('input', () => { urine = Number(slider.value); render(); });
  openModal({ title: 'Water balance board', wide: true, content: h('div', {},
    h('p', { class: 'small muted' }, 'Typical daily values for an adult, rounded (model values). The body cannot control the water lost from the lungs or in sweat. The kidneys adjust the volume of urine so that, over a day, water gained = water lost.'),
    daysEl, board, h('div', { class: 'ec-row' }, h('label', { for: 'wb-urine', class: 'small' }, 'Urine volume (set by the kidneys): ', out), slider), status,
    h('p', { class: 'small muted' }, 'Balance all three days to complete the field task.'), qBox) });
  render();
}

// ------------------------------------------------------------------------------------------------ body cells and osmosis
export const FLUIDS = [
  { id: 'water', name: 'Far too dilute (e.g. after drinking a huge volume quickly)', osm: 200 },
  { id: 'dilute', name: 'Too dilute', osm: 260 },
  { id: 'normal', name: 'Normal', osm: BODY.osm },
  { id: 'conc', name: 'Too concentrated (dehydrated)', osm: 320 }
];
export const OC_Q = { id: 'oc_q1', type: 'mcq', ao: 'AO2', marks: 1, prompt: 'A red blood cell is placed in a solution that is MORE dilute than its cytoplasm. What happens?',
  options: [o('Water enters by osmosis; the cell swells and may burst, because it has no cell wall', 1, 'Correct.'), o('Water leaves by osmosis and the cell shrinks', 0, 'That happens in a MORE concentrated solution.'), o('Salt enters by osmosis and the cell swells', 0, 'Osmosis is the movement of WATER.'), o('Nothing – red blood cells have a cell wall', 0, 'Animal cells have no cell wall.')] };

function cellSVG(vol, osm) {
  const s = Math.sqrt(vol), burst = vol > 1.35, crenate = vol < 0.92;
  const rx = 58 * s, ry = 22 * Math.pow(vol, 0.9);
  const arrows = osm < BODY.osm - 1 ? 'in' : osm > BODY.osm + 1 ? 'out' : 'none';
  const arr = (x, y, dir) => { const d = dir === 'in' ? 1 : -1; return `<g transform="translate(${x} ${y})"><path d="M${-26 * d} 0 L${-8 * d} 0" stroke="#5fb8f0" stroke-width="3"/><path d="M${-8 * d} -5 L${-2 * d} 0 L${-8 * d} 5" fill="#5fb8f0"/></g>`; };
  let edge = '';
  if (crenate) { const n = 18; let p = ''; for (let i = 0; i <= n * 4; i++) { const a = i / (n * 4) * Math.PI * 2, k = 1 + 0.07 * Math.sin(a * n); p += `${i ? 'L' : 'M'}${(100 + Math.cos(a) * rx * k).toFixed(1)} ${(60 + Math.sin(a) * (ry + 6) * k).toFixed(1)}`; } edge = `<path d="${p}Z" fill="#d94848" stroke="#ff9a9a" stroke-width="1.5"/>`; }
  else if (burst) edge = `<path d="M${100 - rx} 60 A${rx} ${ry + 10} 0 0 1 ${100 + rx * 0.6} ${60 - ry}" fill="none" stroke="#ff9a9a" stroke-width="2" stroke-dasharray="6 5"/><circle cx="${100 + rx * 0.8}" cy="${60 - ry * 0.6}" r="4" fill="#d94848"/><circle cx="${100 + rx * 0.95}" cy="${60}" r="3" fill="#d94848"/>`;
  else edge = `<ellipse cx="100" cy="60" rx="${rx}" ry="${ry + 6}" fill="#d94848" stroke="#ff9a9a" stroke-width="1.5"/>${vol < 1.1 ? `<ellipse cx="100" cy="60" rx="${rx * 0.4}" ry="${(ry + 6) * 0.35}" fill="#a32828"/>` : ''}`;
  const arrowsSvg = arrows === 'none' ? '<text x="100" y="118" text-anchor="middle" class="ch-tick">no net movement of water</text>'
    : [arr(100 - rx - 34, 60, arrows), arr(100 + rx + 34, 60, arrows === 'in' ? 'out' : 'in')].join('') + `<text x="100" y="118" text-anchor="middle" class="ch-tick">net movement of water ${arrows === 'in' ? 'INTO' : 'OUT OF'} the cell</text>`;
  return `<svg viewBox="0 0 200 125" class="osmo-cell" role="img" aria-label="Red blood cell, ${burst ? 'burst' : crenate ? 'shrunken and crenated' : vol > 1.03 ? 'swollen' : 'normal shape'}">${edge}${arrowsSvg}</svg>`;
}

export function openOsmosisCells(app) {
  app.nav.exitLock();
  const store = app.store, rec = store.inv('osmoCells'), seen = { ...(rec.seen || {}) };
  let cur = 'normal';
  const view = h('div', { class: 'oc-view' });
  const status = h('p', { class: 'small', role: 'status', 'aria-live': 'polite' });
  const qBox = h('div', {});
  const render = () => {
    const F = FLUIDS.find(f => f.id === cur), vol = cellVolume(F.osm), burst = vol > 1.35;
    view.innerHTML = '';
    view.append(h('div', { class: 'card' }, h('h4', {}, 'Red blood cell'), h('div', { html: cellSVG(vol, F.osm) })),
      h('div', { class: 'card' }, h('h4', {}, 'Body cells in a tissue'), h('div', { html: tissueSVG(vol) })));
    const dir = F.osm < BODY.osm ? 'INTO the cells' : F.osm > BODY.osm ? 'OUT OF the cells' : 'equally in both directions (no net movement)';
    status.textContent = `${F.name}: body fluid ≈ ${F.osm} units of dissolved solute (normal ≈ ${BODY.osm}). Water moves ${dir} by osmosis. Model cell volume: ${Math.round(vol * 100)} % of normal${burst ? ' – red blood cells burst (they have no cell wall to stop them).' : vol < 0.95 ? ' – the cells shrink.' : vol > 1.05 ? ' – the cells swell.' : '.'} Cells that change volume cannot work efficiently.`;
    if (cur !== 'water') seen[cur] = true;
    store.setInv('osmoCells', { seen: { ...seen } });
    if (seen.dilute && seen.normal && seen.conc) { if (!store.data.flags.cellsCompared) store.flag('cellsCompared'); if (!qBox.childNodes.length) qBox.append(h('h4', {}, 'Question'), renderQuestion(OC_Q, store, {})); }
  };
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Concentration of the body fluid' }, ...FLUIDS.map(f => h('button', { 'aria-pressed': String(f.id === cur), onclick: (e) => { cur = f.id; seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); render(); } }, f.name.replace(/ \(.*\)/, ''))));
  openModal({ title: 'Body cells and osmosis', wide: true, content: h('div', {},
    h('p', { class: 'small muted' }, 'If body fluids become too dilute or too concentrated, water moves into or out of cells by osmosis (through the partially permeable cell membrane). Simplified model: “units of dissolved solute” stands for the concentration of the fluid; cell shapes are illustrative.'),
    seg, view, status, h('p', { class: 'small muted' }, 'Try “Too dilute”, “Normal” and “Too concentrated” to complete the field task.'), qBox) });
  render();
}

function tissueSVG(vol) {
  const s = Math.sqrt(vol);
  let g = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    const cx = 30 + c * 46, cy = 22 + r * 38, w = 19 * s, hh = 15 * s;
    g += `<rect x="${(cx - w).toFixed(1)}" y="${(cy - hh).toFixed(1)}" width="${(2 * w).toFixed(1)}" height="${(2 * hh).toFixed(1)}" rx="${vol < 0.92 ? 3 : 7}" fill="#e8b07a" stroke="#f6d3a8" ${vol < 0.92 ? 'stroke-dasharray="3 2"' : ''}/><circle cx="${cx}" cy="${cy}" r="5" fill="#7a5bc0"/>`;
  }
  return `<svg viewBox="0 0 200 125" class="osmo-cell" role="img" aria-label="Cells in a tissue at ${Math.round(vol * 100)} percent of normal volume">${g}</svg>`;
}
