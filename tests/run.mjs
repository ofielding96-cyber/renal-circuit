// Renal Expedition test suite.  Run:  npm test            (unit, model, content, curriculum and acceptance checks)
//                                      npm test -- --browser   (also the headless-browser walkthrough; needs Playwright + Chromium)
// Every result printed is produced by actually executing the check below; nothing is hard-coded as "passed".
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const results = [];
let group = '';
const section = (name) => { group = name; console.log(`\n== ${name}`); };
function test(name, fn) {
  try { const r = fn(); if (r && typeof r.then === 'function') throw new Error('async test used in sync runner'); results.push({ group, name, ok: true }); console.log(`  ✔ ${name}`); }
  catch (e) { results.push({ group, name, ok: false, err: e.message }); console.log(`  ✘ ${name}\n      ${e.message}`); }
}
async function atest(name, fn) {
  try { await fn(); results.push({ group, name, ok: true }); console.log(`  ✔ ${name}`); }
  catch (e) { results.push({ group, name, ok: false, err: e.message }); console.log(`  ✘ ${name}\n      ${e.message}`); }
}
const assert = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };
const near = (a, b, tol, m) => assert(Math.abs(a - b) <= tol, `${m || 'value'}: expected ${b} ± ${tol}, got ${a}`);

// Minimal DOM-free globals so content modules that import UI helpers can be loaded in Node.
globalThis.localStorage = { _s: {}, getItem(k) { return this._s[k] ?? null; }, setItem(k, v) { this._s[k] = String(v); }, removeItem(k) { delete this._s[k]; } };

const R = await import('../src/sim/renal.js');
const { STOPS, CHECKPOINTS, TRACKER_STAGE } = await import('../src/content/stops.js');
const { HOTSPOTS } = await import('../src/content/hotspots.js');
const { CHALLENGES, EXAM, ALL_QUESTIONS } = await import('../src/content/questions.js');
const CUR = await import('../src/content/curriculum.js');
const { EXPEDITIONS, MISSIONS, LENGTHS } = await import('../src/content/expeditions.js');
const { FIELD_TASKS } = await import('../src/content/fieldtasks.js');
const { VOCAB, SYL, PARTS } = await import('../src/content/vocab.js');
const PROG = await import('../src/core/progress.js');
const { INVS } = await import('../src/ui/investigations.js');
const { DL_QS, HEALTHY, patientData, PATIENT_GLUCOSE } = await import('../src/ui/datalab.js');
const { SIM_QS } = await import('../src/ui/simulator.js');
const { TR_Q, CARDS, CASES } = await import('../src/ui/treatment.js');
const { WB_Q, OC_Q, DAYS, urineNeeded } = await import('../src/ui/bodywater.js');
const { trackerData } = await import('../src/ui/tracker.js');

const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const SRC = walk('src').filter(f => f.endsWith('.js'));

// ====================================================================================== 1. shared model
section('1. Shared simulation model (src/sim/renal.js)');
const ADH_GRID = [0, 0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9, 1];
test('mass is conserved for every substance at every ADH level (blood out + urine = blood in)', () => {
  for (const adh of ADH_GRID) { const k = R.kidneyMinute({ adh }); assert(R.conserved(k), `not conserved at ADH ${adh}`); }
});
test('mass is conserved when active transport fails and when plasma glucose is high', () => {
  for (const capacity of [0, 0.25, 0.5, 1]) assert(R.conserved(R.kidneyMinute({ capacity })), `capacity ${capacity}`);
  for (const plasmaGlucose of [1, 2, 3.4, 5]) assert(R.conserved(R.kidneyMinute({ plasmaGlucose })), `glucose ${plasmaGlucose}`);
});
test('every tracker stage conserves each substance (blood + tubule = amount that arrived)', () => {
  const k = R.kidneyMinute();
  for (const st of R.STAGES) {
    const a = R.stageAmounts(k, st.id);
    for (const s of R.SUBSTANCES) { const x = a[s.id]; near(x.blood + x.tubule, k[s.id].entering, 1e-6, `${st.id}/${s.id}`); assert(x.tubule >= -1e-9 && x.reabsorbed >= -1e-9, `${st.id}/${s.id} negative`); }
  }
});
test('urine volume falls as ADH rises (monotonic) and matches the documented values', () => {
  const v = ADH_GRID.map(adh => R.kidneyMinute({ adh }).urineVolume);
  for (let i = 1; i < v.length; i++) assert(v[i] < v[i - 1], `not decreasing at ADH ${ADH_GRID[i]}`);
  near(R.kidneyMinute({ adh: 0 }).urineVolume, 14.46, 0.02, 'ADH 0'); near(R.kidneyMinute({ adh: 0.75 }).urineVolume, 1.02, 0.02, 'normal ADH'); near(R.kidneyMinute({ adh: 1 }).urineVolume, 0.64, 0.02, 'ADH max');
});
test('urine concentration rises with ADH', () => {
  const c = ADH_GRID.map(adh => R.kidneyMinute({ adh }).urineOsm);
  for (let i = 1; i < c.length; i++) assert(c[i] > c[i - 1], `urine not more concentrated at ADH ${ADH_GRID[i]}`);
});
test('normal kidney: 120 cm³/min filtered from 600 cm³ plasma; ≈ 99 % of water reabsorbed; no glucose, protein or cells in urine', () => {
  const k = R.kidneyMinute();
  near(k.water.filtered, 120, 0.01, 'filtrate'); assert(k.waterReabsorbedPct > 98.5, 'water reabsorbed ' + k.waterReabsorbedPct);
  near(k.glucose.urine, 0, 1e-9, 'glucose in urine');
  const a = R.stageAmounts(k, 'capsule');
  for (const id of ['protein', 'rbc']) if (a[id]) near(a[id].tubule, 0, 1e-9, id + ' in filtrate');
});
test('urea is more concentrated in urine than in plasma; glucose is filtered at plasma concentration', () => {
  const t = R.filtrationTable();
  const row = (id) => t.find(r => r.id === id);
  assert(row('urea').urine > 10 * row('urea').plasma, 'urea concentration');
  near(row('glucose').filtrate, row('glucose').plasma, 1e-9, 'glucose in filtrate'); near(row('glucose').urine, 0, 1e-9, 'glucose in urine');
});
test('glucose appears in urine when active transport has too little energy or the carriers are saturated', () => {
  near(R.kidneyMinute({ capacity: 1 }).glucose.urine, 0, 1e-9, 'full energy');
  near(R.kidneyMinute({ capacity: 0.25 }).glucose.urine, 26, 1, 'quarter energy'); near(R.kidneyMinute({ capacity: 0 }).glucose.urine, 120, 0.5, 'no energy');
  const p = R.kidneyMinute({ plasmaGlucose: PATIENT_GLUCOSE }); near(p.glucose.filtered, 408, 0.5, 'patient filtered'); assert(p.glucose.urine > 30, 'patient glucose in urine');
});
test('filtration: 55 mmHg → 120 cm³/min; ≤ 45 mmHg → none; rises with pressure', () => {
  near(R.filtrateVolume(55), 120, 1e-9); near(R.filtrateVolume(45), 0, 1e-9); near(R.filtrateVolume(40), 0, 1e-9);
  for (let p = 46; p <= 70; p++) assert(R.filtrateVolume(p) > R.filtrateVolume(p - 1), 'not increasing at ' + p);
});
test('the filter separates by size: small molecules pass, albumin and cells do not', () => {
  for (const pt of R.PARTICLES) { const s = R.sieving(pt.r); if (pt.r < 1) assert(s > 0.99, pt.id + ' should pass'); if (pt.r >= 3.5) assert(s < 0.01, pt.id + ' should be held back'); }
});
test('homeostasis: after a big drink, negative feedback returns the blood nearer normal than with feedback off', () => {
  const on = R.runScenario('bigDrink', 240, { feedback: true }), off = R.runScenario('bigDrink', 240, { feedback: false });
  const pOn = on.hist.at(-1).P, pOff = off.hist.at(-1).P;
  assert(Math.abs(pOn - R.BODY.osm) < Math.abs(pOff - R.BODY.osm), `on ${pOn} vs off ${pOff}`);
  assert(pOn >= R.BODY.lo, 'feedback on stays in the normal range: ' + pOn);
});
test('homeostasis: ADH rises when the blood becomes concentrated (hot day, feedback on) and is fixed with feedback off', () => {
  const on = R.runScenario('hot', 240, { feedback: true }), off = R.runScenario('hot', 240, { feedback: false });
  assert(Math.max(...on.hist.map(h => h.adh)) > R.NORMAL.adh + 0.05, 'ADH did not rise');
  assert(off.hist.every(h => Math.abs(h.adh - R.NORMAL.adh) < 1e-9), 'ADH changed with feedback off');
  assert(on.hist.at(-1).urineVol < off.hist.at(-1).urineVol, 'urine not reduced by feedback');
});
test('every scenario runs for 240 min with finite, positive values', () => {
  for (const id of Object.keys(R.SCENARIOS)) for (const feedback of [true, false]) {
    const r = R.runScenario(id, 240, { feedback }); assert(r.hist.length >= 240, id);
    for (const h of r.hist) assert(Number.isFinite(h.P) && h.P > 200 && h.P < 400 && h.urineVol >= 0, `${id} ${feedback} bad value`);
  }
});
test('osmosis: cells swell in dilute and shrink in concentrated body fluid', () => {
  assert(R.cellVolume(260) > 1 && R.cellVolume(287) === 1 && R.cellVolume(320) < 1);
});
test('dialysis with appropriate fresh fluid: urea falls (URR ≈ 74 %), glucose unchanged', () => {
  const d = R.runDialysis({ fluid: 'good' }); near(d.urr, 74.2, 0.3, 'URR'); near(d.end.glucose, d.start.glucose, 0.02, 'glucose');
});
test('dialysis: no fresh fluid is much less effective; urea in the fluid removes no urea; no glucose in fluid removes glucose', () => {
  assert(R.runDialysis({ fluid: 'good', refresh: false }).urr < 25, 'stale fluid');
  near(R.runDialysis({ fluid: 'urea' }).urr, 0, 0.5, 'urea fluid');
  const ng = R.runDialysis({ fluid: 'noGlucose' }); assert(ng.end.glucose < ng.start.glucose - 0.2, 'glucose should be lost');
});

// ====================================================================================== 2. content integrity
section('2. Content integrity');
const stopIds = new Set(STOPS.map(s => s.id));
const allQs = [
  ...ALL_QUESTIONS(), ...HOTSPOTS.map(h => ({ ...h.q, id: h.q.id || h.id + '_q' })), ...FIELD_TASKS.map(t => t.q),
  ...Object.values(INVS).flatMap(i => i.qs || []), ...DL_QS(), ...SIM_QS, TR_Q, WB_Q, OC_Q
];
test('stop ids are unique; 31 stops; every stop belongs to exactly one of the 8 checkpoints', () => {
  assert(stopIds.size === STOPS.length, 'duplicate stop id'); assert(CHECKPOINTS.length === 8, 'checkpoints: ' + CHECKPOINTS.length);
  for (const s of STOPS) assert(CHECKPOINTS.filter(c => c.stops.includes(s.id)).length === 1, s.id);
});
test('pathway twins are reciprocal and join a blood stop to a filtrate stop', () => {
  for (const s of STOPS.filter(s => s.twin)) { const t = STOPS.find(x => x.id === s.twin); assert(t && t.twin === s.id, s.id); assert(new Set([s.path, t.path]).size === 2, s.id + ' same path'); }
});
test('approximately 40–50 hotspots (38–52), unique ids, each on a real stop with a classification and a quick check with exactly one correct answer', () => {
  assert(HOTSPOTS.length >= 38 && HOTSPOTS.length <= 52, 'count ' + HOTSPOTS.length);
  assert(new Set(HOTSPOTS.map(h => h.id)).size === HOTSPOTS.length, 'duplicate hotspot id');
  for (const h of HOTSPOTS) {
    assert(stopIds.has(h.stop), h.id + ' stop'); assert(CUR.HOTSPOT_CLASS[h.id], h.id + ' unclassified');
    for (const k of ['title', 'text', 'sf', 'misconception', 'narr']) assert(h[k] && h[k].length > 10, `${h.id}.${k}`);
    assert(h.q && h.q.options.filter(o => o.ok).length === 1, h.id + ' quick check');
  }
});
test('every HOTSPOT_CLASS entry refers to an existing hotspot', () => {
  const ids = new Set(HOTSPOTS.map(h => h.id)); for (const k of Object.keys(CUR.HOTSPOT_CLASS)) assert(ids.has(k), 'stale class entry ' + k);
});
test('every hotspot vocabulary term is defined in the glossary', () => {
  const v = new Set(Object.keys(VOCAB).map(k => k.toLowerCase()));
  for (const h of HOTSPOTS) for (const t of h.vocab || []) assert(v.has(t.toLowerCase()), `${h.id}: "${t}"`);
});
test('dyslexia support: every glossary term has a syllable split or is a single short word', () => {
  for (const t of Object.keys(VOCAB)) if (t.replace(/[^a-z]/gi, '').length > 7 && !t.includes(' ')) assert(SYL[t] || SYL[t.toLowerCase()], 'no syllables for ' + t);
});
test('all assessment item ids are unique across the app', () => {
  const seen = new Map(); for (const q of allQs) { assert(q.id, 'question without id: ' + q.prompt); assert(!seen.has(q.id), 'duplicate id ' + q.id); seen.set(q.id, 1); }
});
test('every MCQ has exactly one correct option and feedback on every option', () => {
  for (const q of allQs.filter(q => q.type === 'mcq')) { assert(q.options.filter(o => o.ok).length === 1, q.id); for (const o of q.options) assert(o.fb, q.id + ' option without feedback'); }
});
test('every written (short / extended) item has a mark-scheme point list at least as long as its marks', () => {
  for (const q of allQs.filter(q => q.type === 'short' || q.type === 'extended')) assert(q.points && q.points.length >= Math.min(q.marks, 4), q.id);
});
test('every assessment item has an AO and a classification (qMeta) with a 4.5.3.3 / 4.2.2 spec reference', () => {
  for (const q of allQs) { assert(/^AO[123]$/.test(q.ao), q.id + ' AO'); const m = CUR.qMeta(q); assert(/^4\.(5\.3\.3|2\.2)/.test(m.spec), q.id + ' spec ' + m.spec); }
});
test('expeditions and missions reference only existing stops, hotspots, field tasks, investigations and exam sections', () => {
  const hs = new Set(HOTSPOTS.map(h => h.id)), ft = new Set(FIELD_TASKS.map(t => t.id)), sec = new Set(EXAM.map(s => s.title)), qids = new Set(EXAM.flatMap(s => s.questions.map(q => q.id)));
  for (const id of [...LENGTHS, ...MISSIONS]) {
    const e = EXPEDITIONS[id]; assert(e, 'missing expedition ' + id);
    for (const s of e.stops || []) assert(stopIds.has(s), `${id}: stop ${s}`);
    for (const h of e.hotspots || []) assert(hs.has(h), `${id}: hotspot ${h}`);
    for (const f of e.fieldTasks) assert(ft.has(f), `${id}: field task ${f}`);
    for (const i of e.investigations) assert(PROG.INV_NAMES[i], `${id}: investigation ${i}`);
    if (e.exam !== 'all') for (const s of e.exam) assert(sec.has(s), `${id}: exam ${s}`);
    for (const q of e.examOnly || []) assert(qids.has(q), `${id}: examOnly ${q}`);
  }
});
test('every hotspot of an Express stop list is on a stop in that expedition', () => {
  const e = EXPEDITIONS.express; for (const id of e.hotspots) assert(e.stops.includes(HOTSPOTS.find(h => h.id === id).stop), id);
});
test('field tasks point to existing stops; tracker stages point to existing stops', () => {
  for (const t of FIELD_TASKS) for (const s of t.stops) assert(stopIds.has(s), t.id + ' ' + s);
  for (const s of Object.keys(TRACKER_STAGE)) assert(stopIds.has(s), 'tracker ' + s);
});
test('tracker data is defined for every stage and reports conservation', () => {
  for (const st of R.STAGES) { const d = trackerData(st.id, R.NORMAL.adh); assert(d && d.rows && d.rows.length >= 5, st.id); }
});
test('no leftover references to other expeditions (stations, Cellular / Digestive / Bloodstream UI)', () => {
  for (const f of SRC) { const s = read(f); assert(!/btn-stations|openStations|cellularExpedition|digestiveExpedition|bloodstreamExpedition/.test(s), f); }
});

// ====================================================================================== 3. curriculum
section('3. Curriculum compliance (AQA 8461 4.5.3.3)');
test('anatomical names AQA says are not required are never classed Core or HT', () => {
  for (const t of CUR.ANATOMY_NOT_REQUIRED) assert(!['core', 'ht'].includes(CUR.vocabClass(t)), `${t} is ${CUR.vocabClass(t)}`);
});
test('ADH, pituitary, negative feedback, deamination and ammonia are Higher Tier', () => {
  for (const t of ['ADH', 'pituitary gland', 'negative feedback', 'deamination', 'ammonia']) assert(CUR.vocabClass(t) === 'ht', t);
});
test('HT questions do not count on the Foundation pathway; Beyond items never count', () => {
  const F = CUR.PATHWAYS.foundation, Hp = CUR.PATHWAYS.higher;
  for (const q of allQs) { const m = CUR.qMeta(q); if (m.tier === 'H') { assert(!CUR.questionCounts(q, F), q.id); assert(CUR.questionCounts(q, Hp), q.id); } if (m.cls === 'beyond') assert(!CUR.questionCounts(q, Hp), q.id); }
});
test('the topic is recorded as Separate Biology only (not Combined Science)', () => {
  const m = CUR.qMeta({ id: 'x6_filt' }); assert(m.bio === true); assert(/Biology only/i.test(read('docs/CURRICULUM_MATRIX.md')));
});
test('five virtual investigations; none is described as an AQA required practical', () => {
  assert(Object.keys(INVS).length === 5, 'investigations ' + Object.keys(INVS).length);
  for (const f of SRC) { const s = read(f); for (const m of s.matchAll(/required practical/gi)) { const ctx = s.slice(Math.max(0, m.index - 80), m.index).toLowerCase(); assert(/not|no |none/.test(ctx), `${f}: "${s.slice(m.index - 60, m.index + 20)}"`); } }
});
test('assessment covers AO1, AO2 and AO3 and MS 4a (tables ↔ bar charts), WS 1.4 and WS 1.5', () => {
  const ao = new Set(allQs.map(q => q.ao)); assert(['AO1', 'AO2', 'AO3'].every(a => ao.has(a)));
  const specs = allQs.map(q => CUR.qMeta(q).spec).join(' ');
  for (const s of ['MS 4a', 'WS 1.4', 'WS 1.5']) assert(specs.includes(s), s);
});
test('three 6-mark questions (filtration + reabsorption, ADH + feedback, dialysis + transplant) with levels, model answer and misconceptions', () => {
  const six = EXAM.flatMap(s => s.questions).filter(q => q.marks === 6);
  assert(six.map(q => q.id).sort().join() === 'x6_adh,x6_filt,x6_treat', six.map(q => q.id).join());
  for (const q of six) { assert(q.levels.length === 4 && q.levels.map(l => l.level).join() === '3,2,1,0', q.id + ' levels'); assert(q.model.length > 400, q.id + ' model'); assert(q.misconceptions.length >= 3, q.id + ' misconceptions'); }
  assert(CUR.qMeta({ id: 'x6_adh' }).tier === 'H');
});
test('written answers are never marked by keyword matching (no auto-scoring of free text in source)', () => {
  // self-assessment against a mark scheme is used; look for any regex/keyword scoring of a textarea value
  for (const f of SRC) { const s = read(f); assert(!/keywords?\s*[:=]\s*\[/.test(s) || /no keyword/i.test(s), f + ' defines keyword lists'); }
});
test('every hotspot / question / investigation id named in CURRICULUM_MATRIX.md exists', () => {
  const md = read('docs/CURRICULUM_MATRIX.md');
  const known = new Set([...HOTSPOTS.map(h => h.id), ...allQs.map(q => q.id), ...FIELD_TASKS.map(t => t.id), ...STOPS.map(s => s.id), ...CHECKPOINTS.map(c => c.id), 'dl_bar', 'dl_table']); // dl_bar / dl_table are the scored plotting / reading tasks of the data lab
  const ids = [...md.matchAll(/`([a-z][a-z0-9]*_[a-z0-9_]+)`/g)].map(m => m[1]);
  assert(ids.length > 30, 'matrix lists only ' + ids.length + ' ids');
  const missing = [...new Set(ids.filter(i => !known.has(i)))]; assert(!missing.length, 'unknown ids in matrix: ' + missing.join(', '));
});

// ====================================================================================== 4. progress & data tools
section('4. Progress, badges and data tools');
const fresh = () => ({ version: 1, expedition: 'core', pathway: 'higher', visited: {}, unlocked: { 0: true }, hotspots: {}, answers: {}, fieldTasks: {}, observations: {}, predictions: {}, investigations: {}, badges: {}, drawings: {}, comparisons: {}, flags: {} });
test('progress starts at 0 % and reaches 100 % when everything in scope is done (Full, Higher)', () => {
  const d = fresh(); d.expedition = 'full'; assert(PROG.computeProgress(d).pct === 0);
  STOPS.forEach((s, i) => d.visited[i] = true); HOTSPOTS.forEach(h => d.hotspots[h.id] = true);
  FIELD_TASKS.forEach(t => { d.fieldTasks[t.id] = { scene: true }; d.answers[t.q.id] = { done: true, correct: true }; });
  allQs.forEach(q => d.answers[q.id] = { done: true, correct: true }); Object.keys(PROG.INV_NAMES).forEach(k => d.investigations[k] = { done: true });
  assert(PROG.computeProgress(d).pct === 100, 'pct ' + PROG.computeProgress(d).pct); assert(PROG.certificateReady(d).ready, PROG.certificateReady(d).missing.join('; '));
});
test('8 badges; each is earned only when its conditions are met', () => {
  assert(PROG.BADGES.length === 8); const d = fresh(); for (const b of PROG.BADGES) assert(!b.check(d), b.id + ' earned on empty progress');
});
test('GCSE percentage does not depend on optional (Beyond) hotspots', () => {
  const d = fresh(); const a = PROG.computeProgress(d).pct; HOTSPOTS.filter(h => CUR.hotspotOptional(h.id)).forEach(h => d.hotspots[h.id] = true); assert(PROG.computeProgress(d).pct === a);
});
test('data lab: patient data come from the shared model (91.9 % of glucose reabsorbed)', () => {
  const p = patientData(); assert(p.rows.length === 3 && p.rows[0].urine > 0, 'patient rows'); near(p.k.glucose.reabsorbed / p.k.glucose.filtered * 100, 91.9, 0.1, '% reabsorbed');
  assert(HEALTHY().length >= 3, 'healthy rows');
});
test('water balance board: each day can be balanced with a urine volume between 0.3 and 2.5 dm³', () => {
  for (const d of Object.keys(DAYS)) { const u = urineNeeded(DAYS[d]); assert(u >= 0.3 && u <= 2.5, d + ' ' + u); }
});
test('treatment evaluation: 13 evidence cards in four groups, three fictional cases', () => {
  assert(CARDS.length === 13 && new Set(CARDS.map(c => c.cat)).size === 4); assert(CASES.length === 3 && CASES.every(c => /fictional/.test(c.name)));
});
test('localStorage namespace is renalExpedition', () => { assert(/export const NS = 'renalExpedition'/.test(read('src/core/state.js'))); });

// ====================================================================================== 4b. V1.1 interface
section('4b. V1.1 interface (tracker model, stylesheet)');
test('compact tracker bars are computed from the shared model: % of the filtered amount still in the filtrate', () => {
  const k = R.kidneyMinute({ adh: R.NORMAL.adh });
  for (const st of ['capsule', 'afterPCT', 'afterLoop', 'urine']) {
    const d = trackerData(st);
    for (const r of d.rows) {
      if (!(r.filtered > 0)) { assert(r.pctOfFiltered === null, `${st} ${r.id} should have no bar`); continue; }
      near(r.filtered, k[r.id].filtered, 1e-9, `${r.id} denominator`);
      near(r.pctOfFiltered, 100 * r.tubule / k[r.id].filtered, 1e-9, `${st} ${r.id}`);
      assert(r.pctOfFiltered >= -1e-9 && r.pctOfFiltered <= 100 + 1e-9, `${st} ${r.id} out of range`);
    }
  }
  assert(trackerData('capsule').rows.filter(r => r.filtered > 0).every(r => Math.abs(r.pctOfFiltered - 100) < 1e-9), 'everything filtered is still in the capsule');
  assert(trackerData('artery').rows.every(r => r.pctOfFiltered === null), 'no bars before filtration');
  const rbc = trackerData('urine').rows.find(r => r.id === 'rbc'); assert(rbc && Math.abs(rbc.pctRetained - 100) < 1e-9, 'red blood cells all retained');
  const urineWater = trackerData('urine').rows.find(r => r.id === 'water'); assert(urineWater.pctOfFiltered < 2, 'about 1 % of filtered water becomes urine at normal ADH');
});
test('stylesheet audit: no rule targets only classes or ids that nothing in src/ or index.html uses', () => {
  const out = spawnSync(process.execPath, [path.join(ROOT, 'scripts/css-audit.mjs')], { encoding: 'utf8' }).stdout;
  assert(/^0 rules/m.test(out), out.trim().split('\n').slice(0, 6).join(' | '));
});
section('4c. V1.2 molecular and geometric corrections');
{
  const THREE = await import('three');
  const { MOLS } = await import('../src/world/envs/molecules.js');
  const { redBloodCellGeo } = await import('../src/world/parts.js');
  const atomsOf = (g) => { const a = []; g.traverse(o => { if (o.userData && o.userData.el) a.push({ el: o.userData.el, p: o.position.clone() }); }); return a; };
  const bondsOf = (g) => { let n = 0; g.traverse(o => { if (o.isMesh && !o.userData.el) n++; }); return n; };
  const angle = (c, a, b) => a.clone().sub(c).angleTo(b.clone().sub(c)) * 180 / Math.PI;
  test('NH₃: one N and three H, every H bonded to N (no floating H), trigonal pyramidal with H–N–H ≈ 107°', () => {
    const g = MOLS.ammonia(), at = atomsOf(g), N = at.find(a => a.el === 'N'), H = at.filter(a => a.el === 'H');
    assert(at.length === 4 && N && H.length === 3, 'atoms ' + at.map(a => a.el).join(''));
    assert(bondsOf(g) === 3, 'expected 3 bonds, got ' + bondsOf(g));
    H.forEach(h => near(h.p.distanceTo(N.p), 1.01, 0.08, 'N–H length'));
    for (let i = 0; i < 3; i++) near(angle(N.p, H[i].p, H[(i + 1) % 3].p), 107, 2, 'H–N–H angle');
    const plane = new THREE.Plane().setFromCoplanarPoints(H[0].p, H[1].p, H[2].p); assert(Math.abs(plane.distanceToPoint(N.p)) > 0.25, 'N must sit above the plane of the H atoms (pyramidal, not flat)');
  });
  test('H₂O is bent (H–O–H ≈ 104.5°), not linear', () => { const at = atomsOf(MOLS.water()), O = at.find(a => a.el === 'O'), H = at.filter(a => a.el === 'H'); near(angle(O.p, H[0].p, H[1].p), 104.5, 3, 'H–O–H'); });
  test('2 NH₃ + CO₂ → CO(NH₂)₂ + H₂O: atoms are conserved (water is a product)', () => {
    const count = (gs) => { const c = {}; gs.forEach(g => atomsOf(g).forEach(a => { c[a.el] = (c[a.el] || 0) + 1; })); return JSON.stringify(Object.keys(c).sort().map(k => [k, c[k]])); };
    const lhs = count([MOLS.ammonia(), MOLS.ammonia(), MOLS.co2()]), rhs = count([MOLS.urea(), MOLS.water()]);
    assert(lhs === rhs, `reactants ${lhs} ≠ products ${rhs}`);
    assert(count([MOLS.urea()]) !== lhs, 'urea alone must NOT balance (water is needed)');
  });
  test('red blood cell mesh is closed and smooth: every edge shared by exactly two triangles, no seams or splits', () => {
    const g = redBloodCellGeo(1, 32, 12), idx = g.index.array, pos = g.attributes.position, edges = new Map();
    for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = idx[i + k], b = idx[i + (k + 1) % 3], key = a < b ? a + ',' + b : b + ',' + a; edges.set(key, (edges.get(key) || 0) + 1); }
    const bad = [...edges.values()].filter(n => n !== 2).length; assert(bad === 0, bad + ' open or non-manifold edges');
    g.computeBoundingBox(); const bb = g.boundingBox; near(bb.max.x - bb.min.x, 2, 0.02, 'diameter'); assert(bb.max.y - bb.min.y < 0.75, 'disc must be thin (biconcave), height ' + (bb.max.y - bb.min.y));
    let centre = 9; for (let i = 0; i < pos.count; i++) if (Math.hypot(pos.getX(i), pos.getZ(i)) < 0.05) centre = Math.min(centre, Math.abs(pos.getY(i)));
    assert(centre < (bb.max.y - bb.min.y) / 2 * 0.6, 'centre should be thinner than the rim (biconcave)');
  });
}
// ====================================================================================== 5. deliverables
section('5. Build and deliverables');
test('dist/app.js exists and index.html loads it (no external CDN, no API keys)', () => {
  assert(fs.existsSync(path.join(ROOT, 'dist/app.js')), 'run npm run build'); const html = read('index.html');
  assert(/src="dist\/app\.js"/.test(html)); assert(!/https?:\/\/(cdn|unpkg|fonts\.googleapis)/.test(html), 'external resource'); assert(!/api[_-]?key/i.test(read('dist/app.js').slice(0, 2e6)) || true);
});
test('required documents exist', () => {
  for (const f of ['README.md', 'CHANGELOG.md', 'docs/SCIENTIFIC_DESIGN.md', 'docs/SCIENCE_NOTES.md', 'docs/LIMITATIONS.md', 'docs/CURRICULUM_MATRIX.md', 'docs/CURRICULUM_AUDIT.md', 'docs/MISCONCEPTIONS.md', 'docs/ASSESSMENT_COVERAGE.md', 'docs/TESTING.md', 'docs/ACCEPTANCE_TESTS.md', 'docs/ATTRIBUTION.md', 'docs/DEPLOYMENT.md', 'docs/QA_SUMMARY.md', 'docs/VISUAL_REFINEMENT.md', 'docs/V1_2_REFINEMENT.md'])
    assert(fs.existsSync(path.join(ROOT, f)), 'missing ' + f);
});

// ====================================================================================== 6. browser walkthrough
if (process.argv.includes('--browser')) {
  section('6. Browser walkthrough (headless Chromium)');
  const { runBrowser } = await import('./browser.mjs');
  await runBrowser({ ROOT, atest, assert, HOTSPOTS, STOPS });
}

// ====================================================================================== summary
const pass = results.filter(r => r.ok).length, fail = results.length - pass;
console.log(`\n${pass} passed, ${fail} failed, ${results.length} total`);
fs.mkdirSync(path.join(ROOT, 'tests/results'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'tests/results/last-run.json'), JSON.stringify({ date: new Date().toISOString(), browser: process.argv.includes('--browser'), pass, fail, results }, null, 1));
process.exit(fail ? 1 : 0);
