import * as THREE from 'three';
import { h } from './dom.js';
import { setParticleFocus, getParticleFocus, particleIds } from '../world/renalkit.js';
import { kidneyMinute, permeability, filtrateVolume, DIALYSIS_FLUIDS, NORMAL } from '../sim/renal.js';

/**
 * The controls panel for the current environment (#env-ctrl, bottom right). Rebuilt when the environment or stop
 * changes; live read-outs are refreshed by update(). Every number shown comes from the shared model (sim/renal.js).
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
    // progressive disclosure: explanatory notes go into a "Why?" section so the controls panel stays short
    const notes = [...body.querySelectorAll(':scope > p.muted')];
    if (notes.length) body.append(h('details', { class: 'ec-why' }, h('summary', {}, 'About this model'), ...notes));
    // V1.1: isolate one substance's particles (the others fade). Offered wherever the scene has particles.
    const ids = env.group ? particleIds(env.group) : [];
    const NAMES = { water: 'Water', glucose: 'Glucose', urea: 'Urea', ions: 'Ions', protein: 'Proteins', rbc: 'Red blood cells', adh: 'ADH' };
    const list = Object.keys(NAMES).filter(k => ids.includes(k));
    if (list.length > 1) {
      if (getParticleFocus() && !list.includes(getParticleFocus())) setParticleFocus(null);
      const sel = h('select', { id: 'ec-isolate', 'aria-label': 'Highlight one substance’s particles' }, h('option', { value: '' }, 'All particles'), ...list.map(k => h('option', { value: k }, NAMES[k] + ' only')));
      sel.value = getParticleFocus() || '';
      sel.addEventListener('change', () => setParticleFocus(sel.value || null));
      body.prepend(h('label', { class: 'ec-row ec-iso small' }, h('span', { class: 'ec-lbl' }, 'Highlight'), sel));
    }
    // V1.1: the blood ⇄ filtrate switch is in the navigation bar and the checkpoint panel; it is no longer repeated here
    el.hidden = !body.childNodes.length;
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
    const r = h('input', { type: 'range', min, max, step, value: val, 'aria-label': label, 'aria-valuetext': fmt(val) });
    r.addEventListener('input', () => { const v = Number(r.value); out.textContent = fmt(v); r.setAttribute('aria-valuetext', fmt(v)); onInput(v); });
    return h('div', { class: 'ec-row' }, h('label', { class: 'small ec-lbl' }, label, ' ', out), r);
  }
  status() { return h('p', { class: 'small ec-stats', role: 'status', 'aria-live': 'polite' }); }
  tool(label, name) { return h('button', { class: 'btn small', onclick: () => this.app.openTool(name) }, label); }

  // ---------------- environments
  body(env, body, stopId) {
    // V1.2: anatomical views. Front / back move the camera (the guided stop is restored by “Front”); “Urinary system”
    // fades every other organ.
    const nav = this.app.nav;
    const look = (pos, at) => nav.fadeTo(() => { nav.pos.set(...pos); nav.setLook(new THREE.Vector3(...at).sub(nav.pos)); nav.applyCamera(); });
    body.append(this.seg('View', [['front', 'Front'], ['back', 'Back']], 'front', (v) => v === 'front' ? nav.resetPosition() : look([0.3, 1.0, -14.5], [0, 0.6, -0.8])));
    body.append(this.seg('Show', [['all', 'Whole body'], ['urinary', 'Urinary system only']], env.params.view || 'all', (v) => env.set('view', v)));
    if (stopId === 'b_water') body.append(h('p', { class: 'small' }, 'Water is lost during breathing, through sweating and in urine. Sweating is regulated to control body TEMPERATURE (thermoregulation). Only the kidneys adjust how much water is lost to keep the blood’s water content constant (osmoregulation).'),
      h('div', { class: 'btn-col' }, this.tool('Water balance board', 'waterBalance'), this.tool('Body cells and osmosis', 'osmosisCells')));
    else if (stopId === 'b_brain') body.append(h('p', { class: 'small' }, 'Higher Tier: the pituitary gland releases ADH into the blood. The ring shows the negative feedback loop.'),
      h('div', { class: 'btn-col' }, this.tool('Homeostasis simulator', 'homeostasis')));
    else if (stopId === 'b_urine') body.append(h('p', { class: 'small' }, 'Urine is stored in the bladder and leaves through the urethra. Removing urea in urine is EXCRETION (waste made by the body’s cells); getting rid of undigested food is egestion.'));
  }
  molecules(env, body) {
    body.append(h('p', { class: 'small' }, 'Higher Tier: excess amino acids cannot be stored. In the liver they are deaminated, forming ammonia, which is toxic. Ammonia is immediately converted into urea, which is safe to transport in the blood.'),
      h('p', { class: 'small muted' }, 'Molecules hugely enlarged and simplified; the reactions are not shown atom by atom.'));
  }
  kidney(env, body) {
    body.append(this.check('Show labels (names are supporting context)', env.params.labels, (v) => env.set('labels', v)),
      h('p', { class: 'small muted' }, 'GCSE needs what the kidney DOES. The names of its regions are supporting context.'));
  }
  nephron(env, body) {
    body.append(this.seg('Show', [['both', 'Both'], ['blood', 'Blood only'], ['filtrate', 'Filtrate only']], env.params.path, (v) => env.set('path', v)),
      this.check('Labels', env.params.labels, (v) => env.set('labels', v)),
      h('p', { class: 'small muted' }, 'Representative model: proportions simplified and NOT to scale. Blood and filtrate are always in separate tubes.'));
  }
  glomerulus(env, body, stopId) {
    const st = this.status();
    body.append(this.slider('Blood pressure in the glomerulus', 0.75, 1.25, 0.05, env.params.bpPressure, v => `${Math.round(55 * v)} mmHg`, (v) => env.set('bpPressure', v)), st,
      h('p', { class: 'small muted' }, 'Filtration is driven by blood pressure and separates by SIZE. Small molecules pass whether useful or waste; cells and large proteins stay in the blood.'));
    let last = null;
    this.live = () => { const p = Math.round(55 * env.params.bpPressure); if (p === last) return; last = p; const v = filtrateVolume(p); st.textContent = `Model: ${p} mmHg → ${v} cm³ of filtrate per minute (both kidneys)${v === 0 ? ' – the pressures balance, so no filtration.' : '.'}`; };
  }
  pct(env, body) {
    const st = this.status();
    body.append(this.slider('Energy from respiration (for active transport)', 0, 1, 0.05, env.params.energy, v => `${Math.round(v * 100)} %`, (v) => env.set('energy', v)), st,
      h('p', { class: 'small muted' }, 'Glucose and ions are reabsorbed by active transport (needs energy from the mitochondria). Water follows by osmosis. Most urea stays in the filtrate.'),
      this.tool('Investigation: selective reabsorption', 'inv:reabs'));
    let last = null;
    this.live = () => { const e = env.params.energy; if (e === last) return; last = e; const k = kidneyMinute({ capacity: e }); st.textContent = `Model: glucose in urine ${k.glucose.urine.toFixed(0)} mg/min · water reabsorbed ${k.waterReabsorbedPct.toFixed(1)} %${e < 0.3 ? ' – active transport cannot keep up, so glucose is lost in urine.' : ''}`; };
  }
  loop(env, body) {
    body.append(this.check('Show the salt gradient in the medulla (Beyond GCSE)', env.params.gradient, (v) => env.set('gradient', v)),
      h('p', { class: 'small muted' }, 'GCSE: more water and ions are reabsorbed as the filtrate flows along the tubules. HOW the loop of Henle does this is enrichment (Beyond GCSE). The colour overlay only displays the known result; the countercurrent mechanism that builds it is not simulated in this model.'));
  }
  duct(env, body) {
    const st = this.status();
    body.append(this.slider('ADH in the blood (HT)', 0, 1, 0.01, env.params.adh, v => `${Math.round(v * 100)} %`, (v) => env.set('adh', v)),
      h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => { env.set('adh', NORMAL.adh); this.envId = null; this.mount(env, this.stopId); } }, 'Reset to normal')),
      st, h('p', { class: 'small muted' }, 'Higher Tier: more ADH → more water channels in the duct wall → the duct is more permeable to water → more water reabsorbed → a smaller volume of more concentrated urine.'),
      this.tool('Investigation: ADH and water reabsorption', 'inv:adh'));
    let last = null;
    this.live = () => { const a = env.params.adh; if (a === last) return; last = a; const k = kidneyMinute({ adh: a }); st.textContent = `Permeability ${Math.round(permeability(a) * 100)} % · water reabsorbed ${k.waterReabsorbedPct.toFixed(1)} % of filtrate · urine ${k.urineVolume.toFixed(2)} cm³/min (≈ ${(k.urineVolume * 1.44).toFixed(1)} dm³ per day) · urine concentration ${Math.round(k.urineOsm)} units`; };
  }
  clinic(env, body, stopId) {
    if (stopId === 'c_transplant' || stopId === 'c_room') body.append(this.tool('Evaluate the treatments', 'treatment'));
    if (stopId !== 'c_transplant') body.append(this.tool('Investigation: the dialysis membrane', 'inv:dialysis'));
    body.append(h('p', { class: 'small muted' }, 'Simplified, non-clinical models. Patients in the case studies are fictional.'));
  }
  dialyser(env, body) {
    const st = this.status();
    body.append(this.seg('Dialysis fluid', Object.keys(DIALYSIS_FLUIDS).map(k => [k, { good: 'Appropriate fluid', noGlucose: 'No glucose', badIons: 'Too little sodium', urea: 'Urea added' }[k]]), env.params.fluid, (v) => env.set('fluid', v)),
      this.check('Fresh fluid flows continuously', env.params.refresh, (v) => env.set('refresh', v)),
      h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => env.reset() }, '↺ Restart the particles')), st,
      h('p', { class: 'small muted' }, 'The partially permeable membrane lets water, urea, glucose and ions through, but not blood cells or proteins. Particles diffuse randomly; the NET movement is down the concentration gradient.'));
    let tick = 0;
    this.live = () => {
      if (++tick % 20) return;
      const c = env.counts(), F = DIALYSIS_FLUIDS[env.params.fluid];
      st.textContent = `Particles – blood | fluid: urea ${c.blood.urea} | ${c.fluid.urea} · glucose ${c.blood.glucose} | ${c.fluid.glucose} · ions ${c.blood.ions} | ${c.fluid.ions}. ${F.note}`;
    };
  }
}
