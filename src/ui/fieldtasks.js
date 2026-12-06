import { h, toast } from './dom.js';
import { FIELD_TASKS } from '../content/fieldtasks.js';
import { renderQuestion } from './quiz.js';
import { fieldTaskComplete } from '../core/progress.js';

const norm = (s) => String(s || '').toLowerCase();
/** does a picked id match a target? (prefix match, so "adult stem cells (bone marrow)" matches "adult stem cells") */
export const matchesTarget = (pickId, tg) => [tg.id, ...(tg.alt || [])].some(x => norm(pickId).startsWith(norm(x)));

/**
 * Field tasks are done IN the scene: clicking structures (pick), changing an environment's controls (control)
 * or using a tool (tool). Each has an accessible alternative (a list of structures, or the control panel itself).
 */
export class FieldTasks {
  constructor(app) { this.app = app; this.active = []; this.include = null; this.state = {}; }
  rec(id) { const d = this.app.store.data; return d.fieldTasks[id] || (d.fieldTasks[id] = {}); }
  forStop(stopId) { return FIELD_TASKS.filter(t => t.stops.includes(stopId) && (!this.include || this.include.has(t.id))); }

  mount(el, stopId) {
    this.active = [];
    const tasks = this.forStop(stopId);
    if (!tasks.length) return;
    el.append(h('h3', { class: 'ft-head' }, tasks.length > 1 ? 'Field tasks' : 'Field task'));
    tasks.forEach(t => {
      const r = this.rec(t.id);
      const status = h('p', { class: 'ft-status small', role: 'status', 'aria-live': 'polite' });
      const box = h('div', { class: `ft ${fieldTaskComplete(this.app.store.data, t) ? 'done' : ''}` },
        h('p', { class: 'ft-title' }, h('strong', {}, t.title), ' ', h('span', { class: 'tag' }, t.ao)),
        h('p', { class: 'small' }, t.how));
      const ui = { t, box, status, extra: h('div', { class: 'ft-extra' }), stopId, qShown: false };
      box.append(ui.extra, status);
      this.build(ui);
      el.append(box);
      this.active.push(ui);
      if (r.scene) this.showQuestion(ui);
      this.refresh(ui);
    });
  }

  build(ui) {
    const { t, extra } = ui, r = this.rec(t.id);
    if (t.kind === 'pick') {
      r.found = r.found || {};
      const list = h('ul', { class: 'ft-targets' });
      t.targets.forEach((tg, i) => list.append(h('li', { class: r.found[i] ? 'ok' : '' }, h('span', { class: 'tick', 'aria-hidden': 'true' }, r.found[i] ? '✓' : '○'), tg.label)));
      ui.list = list;
      // keyboard / switch-access alternative to clicking in 3D
      const alt = h('details', { class: 'ft-alt' }, h('summary', {}, 'List structures (keyboard alternative)'),
        h('p', { class: 'small muted' }, 'Choose the structure you can see. This counts the same as clicking it in the 3D view.'),
        h('div', { class: 'btn-wrap' }, this.altChoices(t).map(c => h('button', { class: 'btn small', onclick: () => this.onPick(c, true) }, c))));
      extra.append(list, alt);
    } else if (t.kind === 'tool') {
      extra.append(h('button', { class: 'btn small', onclick: () => this.app.openTool(t.tool) }, t.toolLabel || 'Open the tool'));
    } else if (t.kind === 'control') {
      extra.append(h('p', { class: 'small muted' }, 'Use the controls panel for this environment (bottom right).'));
    }
  }
  /** plausible options for the accessible list: the targets plus distractors from the same environment */
  altChoices(t) {
    const distract = t.distract || ['White blood cell', 'Starch', 'Fat droplet', 'Bacterium'];
    const names = t.targets.map(x => x.id.replace(/^\w/, c => c.toUpperCase()));
    const out = [...names]; distract.forEach(d => { if (out.length < names.length + 3 && !out.some(x => norm(x) === norm(d))) out.push(d); });
    return out.sort();
  }

  /** called by the app when a structure is clicked (or chosen from the list). Returns true if it advanced a task. */
  onPick(pickId, fromList = false) {
    let advanced = false;
    for (const ui of this.active) {
      const t = ui.t; if (t.kind !== 'pick') continue;
      const r = this.rec(t.id); if (r.scene) continue;
      const i = t.targets.findIndex((tg, k) => !r.found[k] && matchesTarget(pickId, tg) && (!tg.env || tg.env === this.app.world.current.id || fromList));
      if (i >= 0) {
        r.found[i] = true; advanced = true; this.app.store.save();
        const li = ui.list.children[i]; li.className = 'ok'; li.querySelector('.tick').textContent = '✓';
        ui.status.textContent = `Found: ${t.targets[i].label}.`;
      } else if (fromList) {
        ui.status.textContent = `${pickId} is not one of the structures in this task (or you have already found it).`;
      }
      if (t.targets.every((_, k) => r.found[k])) this.sceneDone(ui);
    }
    return advanced;
  }
  sceneDone(ui) {
    const r = this.rec(ui.t.id); if (r.scene) return;
    r.scene = true; this.app.store.change('fieldtask');
    toast(`Field task observed: ${ui.t.title}. Answer the follow-up question in the panel.`, 'info', 4500);
    this.showQuestion(ui);
  }
  showQuestion(ui) {
    if (ui.qShown) return; ui.qShown = true;
    ui.status.textContent = 'Scene task complete ✓ – now answer the question.';
    ui.box.append(renderQuestion(ui.t.q, this.app.store, { compact: true, onDone: () => { ui.box.classList.add('done'); this.app.store.change('fieldtask'); } }));
  }
  refresh(ui) { if (ui.t.kind === 'tool' && this.app.store.data.flags[ui.t.flag]) this.sceneDone(ui); }

  update() {
    const env = this.app.world.current; if (!env) return;
    for (const ui of this.active) {
      const t = ui.t, r = this.rec(t.id);
      if (r.scene) continue;
      if (t.kind === 'control') { const st = this.state[t.id] || (this.state[t.id] = {}); if (t.check(env, st)) this.sceneDone(ui); }
      else if (t.kind === 'tool') this.refresh(ui);
    }
  }
}
