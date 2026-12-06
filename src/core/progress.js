import { STOPS, CHECKPOINTS } from '../content/stops.js';
import { HOTSPOTS } from '../content/hotspots.js';
import { CHALLENGES, EXAM } from '../content/questions.js';
import { FIELD_TASKS } from '../content/fieldtasks.js';
import { expeditionOf } from '../content/expeditions.js';
import { pathwayOf, hotspotRequired, hotspotOptional, questionCounts } from '../content/curriculum.js';

const done = (d, qid) => !!(d.answers[qid] && d.answers[qid].done);
const correct = (d, qid) => !!(d.answers[qid] && d.answers[qid].correct);
export const stopIdx = (id) => STOPS.findIndex(s => s.id === id);

/** questions that count on the learner's pathway (Higher Tier-only items are optional on Foundation; enrichment never counts) */
export const countedQs = (d, qs) => qs.filter(q => questionCounts(q, pathwayOf(d)));
export function challengeDone(d, cpId) { return countedQs(d, CHALLENGES[cpId] || []).every(q => done(d, q.id)); }
/** hotspots whose GCSE knowledge counts on this pathway; enrichment-only hotspots are optional */
export const requiredHotspot = (d, h) => hotspotRequired(h.id, pathwayOf(d));
export function hotspotsFor(cpId, d) {
  const cp = CHECKPOINTS.find(c => c.id === cpId), ex = expeditionOf(d);
  return HOTSPOTS.filter(h => cp.stops.includes(h.stop) && requiredHotspot(d, h) && (!ex.hotspots || ex.hotspots.includes(h.id)) && (!ex.stops || ex.stops.includes(h.stop)));
}
export function checkpointStatus(d, cpId) {
  const cp = CHECKPOINTS.find(c => c.id === cpId), ex = expeditionOf(d);
  const stops = cp.stops.filter(s => !ex.stops || ex.stops.includes(s));
  const visited = stops.every(s => d.visited[stopIdx(s)]);
  const hs = hotspotsFor(cpId, d);
  const found = hs.filter(h => d.hotspots[h.id]).length;
  const ch = !ex.challenges || challengeDone(d, cpId);
  return { visited, found, total: hs.length, challenge: ch, complete: visited && found === hs.length && ch, inScope: stops.length > 0 };
}
export function fieldTaskComplete(d, t) { return !!(d.fieldTasks && d.fieldTasks[t.id] && d.fieldTasks[t.id].scene && done(d, t.q.id)); }
export function invDone(d, id) { return !!(d.investigations[id] && d.investigations[id].done); }
export function examQuestions(sec, ex) { return ex && ex.examOnly ? sec.questions.filter(q => ex.examOnly.includes(q.id)) : sec.questions; }
export function examSectionDone(d, sec) { return countedQs(d, examQuestions(sec, expeditionOf(d))).every(q => done(d, q.id)); }

/** what the chosen expedition or mission includes */
export function expeditionScope(d) {
  const ex = expeditionOf(d);
  return {
    ex,
    stops: STOPS.map((s, i) => ({ s, i })).filter(({ s }) => !ex.stops || ex.stops.includes(s.id)),
    hotspots: HOTSPOTS.filter(x => requiredHotspot(d, x) && (!ex.hotspots || ex.hotspots.includes(x.id)) && (!ex.stops || ex.stops.includes(x.stop))),
    fieldTasks: FIELD_TASKS.filter(t => ex.fieldTasks.includes(t.id)),
    checkpoints: ex.challenges ? CHECKPOINTS.filter(cp => !ex.stops || cp.stops.some(s => ex.stops.includes(s))) : [],
    investigations: ex.investigations,
    exam: ex.exam === 'all' ? EXAM : EXAM.filter(s => ex.exam.includes(s.title))
  };
}

export function computeProgress(d) {
  const sc = expeditionScope(d);
  const frac = (arr, ok) => (arr.length ? arr.filter(ok).length / arr.length : null);
  const parts = [
    [0.12, frac(sc.stops, ({ i }) => d.visited[i])],
    [0.25, frac(sc.hotspots, x => d.hotspots[x.id])],
    [0.12, frac(sc.fieldTasks, t => fieldTaskComplete(d, t))],
    [0.21, frac(sc.checkpoints, cp => challengeDone(d, cp.id))],
    [0.15, frac(sc.investigations, x => invDone(d, x))],
    [0.15, frac(sc.exam, s => examSectionDone(d, s))]
  ];
  const used = parts.filter(p => p[1] !== null);
  const wsum = used.reduce((a, p) => a + p[0], 0) || 1;
  const pct = Math.round(100 * used.reduce((a, p) => a + p[0] * p[1], 0) / wsum);
  // enrichment is tracked separately and never changes the GCSE percentage
  const enr = HOTSPOTS.filter(x => hotspotOptional(x.id));
  return { pct, mode: sc.ex.id, pathway: pathwayOf(d).id, enrichment: { found: enr.filter(x => d.hotspots[x.id]).length, total: enr.length } };
}

const has = (d, ids) => ids.every(id => d.hotspots[id]);
const ft = (d, id) => fieldTaskComplete(d, FIELD_TASKS.find(t => t.id === id));
const visitedAll = (d, ids) => ids.every(id => d.visited[stopIdx(id)]);

// Badges reward demonstrated understanding (correct answers, completed tasks), not just clicking.
// Badges that depend on Higher Tier content say so; on the Foundation pathway the HT parts are not required.
const isHT = (d) => pathwayOf(d).counts.includes('ht');
export const BADGES = [
  { id: 'explorer', name: 'Renal Explorer', icon: '🧭', desc: 'Visit the whole body, a kidney cutaway, a nephron and the glomerulus, and use the scale steps at least once.',
    check: d => visitedAll(d, ['b_whole', 'k_cut', 'n_overview', 'g_flow']) && !!d.flags.scaleStepped },
  { id: 'filtration', name: 'Filtration Specialist', icon: '⚗', desc: 'Find what passes and what stays in the glomerulus, answer the filtration challenge, and complete the filtration investigation or data lab.',
    check: d => ft(d, 'ft_filter') && challengeDone(d, 'cp_filter') && (invDone(d, 'filter') || invDone(d, 'datalab')) },
  { id: 'reabsorption', name: 'Reabsorption Expert', icon: '♻', desc: 'Catch glucose, ions and water being reabsorbed, and correctly calculate the percentage of filtered water reabsorbed.',
    check: d => ft(d, 'ft_reabsorb') && correct(d, 'pc_q2') && challengeDone(d, 'cp_reabs') },
  { id: 'tracker', name: 'Molecular Tracker', icon: '🔎', desc: 'Follow the substance tracker from the renal artery to urine (visit every tracker stage), switch between amount and concentration view, and switch between the blood and filtrate pathways.',
    check: d => !!d.flags.trackerStages && Object.keys(d.flags.trackerStages).length >= 5 && !!d.flags.trackerView && !!d.flags.pathSwitched },
  { id: 'homeostasis', name: 'Homeostasis Hero', icon: '⚖', desc: 'Balance the water budget, compare body cells in different fluids and run the homeostasis simulator with feedback on and off.',
    check: d => ft(d, 'ft_water') && ft(d, 'ft_cells') && invDone(d, 'homeostasis') },
  { id: 'hormone', name: 'Hormone Investigator', icon: '🧪', desc: 'Higher Tier: complete the ADH field task, the ADH challenge and the ADH investigation. (Foundation: complete the water balance challenge question and the simulator.)',
    check: d => isHT(d) ? (ft(d, 'ft_adh') && challengeDone(d, 'cp_adh') && invDone(d, 'adh')) : (correct(d, 'ad_q5') && invDone(d, 'homeostasis')) },
  { id: 'dialysis', name: 'Dialysis Scientist', icon: '🩺', desc: 'Break and fix the dialysis fluid, complete the dialysis investigation and the treatment evaluation.',
    check: d => ft(d, 'ft_dialysis') && invDone(d, 'dialysis') && invDone(d, 'treatment') },
  { id: 'master', name: 'Renal Expedition Master', icon: '★', desc: 'Complete every checkpoint challenge, every exam question on your pathway (including all three 6-mark questions), all five investigations, the data lab, the simulator and the treatment evaluation.',
    check: d => CHECKPOINTS.every(cp => challengeDone(d, cp.id)) && EXAM.every(s => countedQs(d, s.questions).every(q => done(d, q.id))) && Object.keys(INV_NAMES).every(x => invDone(d, x)) }
];

export function evaluateBadges(store) {
  const d = store.data, fresh = [];
  BADGES.forEach(b => { if (!d.badges[b.id] && b.check(d)) { d.badges[b.id] = Date.now(); fresh.push(b); } });
  if (fresh.length) store.save();
  return fresh;
}

export function certificateReady(d) {
  const sc = expeditionScope(d), missing = [];
  sc.stops.forEach(({ s, i }) => { if (!d.visited[i]) missing.push(`Visit: ${s.name}`); });
  sc.fieldTasks.forEach(t => { if (!fieldTaskComplete(d, t)) missing.push(`Field task: ${t.title}`); });
  sc.checkpoints.forEach(cp => { if (!challengeDone(d, cp.id)) missing.push(`Checkpoint ${cp.n} challenge: ${cp.title}`); });
  sc.investigations.forEach(x => { if (!invDone(d, x)) missing.push(`Investigation: ${INV_NAMES[x]}`); });
  sc.exam.forEach(s => { if (!examSectionDone(d, s)) missing.push(`Exam practice: ${s.title}`); });
  return { ready: missing.length === 0, missing, mode: sc.ex };
}
// The five virtual investigations (none is an AQA required practical) and three interactive activities.
export const INV_NAMES = {
  filter: 'Investigation 1: The filtration barrier', reabs: 'Investigation 2: Selective reabsorption', adh: 'Investigation 3: ADH and water reabsorption (HT)',
  dialysis: 'Investigation 4: The dialysis membrane', data: 'Investigation 5: Interpreting renal data',
  datalab: 'Filtration data laboratory (MS 4a)', homeostasis: 'Homeostasis simulator (negative feedback)', treatment: 'Evaluating kidney treatments'
};
export const INVESTIGATIONS = ['filter', 'reabs', 'adh', 'dialysis', 'data'];
export const ACTIVITIES = ['datalab', 'homeostasis', 'treatment'];
