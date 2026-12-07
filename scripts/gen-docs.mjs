// Regenerates the data-driven parts of docs/MISCONCEPTIONS.md and docs/ASSESSMENT_COVERAGE.md from the source.
// Run: node scripts/gen-docs.mjs   (the hand-written introductions live in this file; counts come from the code)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const S = (p) => import(path.join(ROOT, 'src', p));
const { HOTSPOTS } = await S('content/hotspots.js');
const { EXAM, CHALLENGES } = await S('content/questions.js');
const CUR = await S('content/curriculum.js');
const { FIELD_TASKS } = await S('content/fieldtasks.js');
const { INVS } = await S('ui/investigations.js');
const { DL_QS } = await S('ui/datalab.js');
const { SIM_QS } = await S('ui/simulator.js');
const { TR_Q } = await S('ui/treatment.js');
const { WB_Q, OC_Q } = await S('ui/bodywater.js');
const { STOPS, CHECKPOINTS } = await S('content/stops.js');

const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const stopName = (id) => STOPS.find(s => s.id === id)?.name || id;
const cpOf = (stop) => CHECKPOINTS.find(c => c.stops.includes(stop));

// ------------------------------------------------------------------ misconception register
const extra = [
  ['M-A1', 'ADH “pumps” or “absorbs” water', 'ADH changes the permeability of the collecting duct; water moves by osmosis.', 'Duct env text, ADH slider read-out, `x6_adh` mark scheme, `ad_q2`', 'HT'],
  ['M-A2', 'The kidneys make urea', 'Urea is made in the liver; the kidneys remove it.', '`h_liver`, `xb1`, `x6_filt` misconceptions', 'HT/Core'],
  ['M-A3', 'Filtration is selective / only waste is filtered', 'Filtration is by size; glucose and useful ions are filtered and then selectively reabsorbed.', '`h_g_notselect`, tracker “capsule” insight, investigation 1, `gl_q3`', 'Core'],
  ['M-A4', 'Urea is “removed” from the filtrate as it flows', 'The AMOUNT of urea stays almost the same; its CONCENTRATION rises because water is reabsorbed.', 'Tracker amount ⇄ concentration toggle, `pc_q3`', 'Core'],
  ['M-A5', 'Dialysis fluid contains no glucose / no ions', 'It contains glucose and ions at normal blood concentrations so they are not lost.', 'Dialyser fluid choices, investigation 4, `xa8`, `cl_q3`', 'Core'],
  ['M-A6', 'Feedback “turns the body back” instantly / the kidneys can replace lost water', 'The kidneys can only reduce water loss; drinking replaces water. Negative feedback reverses a change gradually.', 'Homeostasis simulator end notes (dehydration scenarios), `sim_q2`, `x6_adh`', 'HT'],
  ['M-A7', 'Osmosis is the movement of salt / solute', 'Osmosis is the net movement of WATER through a partially permeable membrane.', '“Body cells and osmosis” tool, `oc_q1`', 'Core'],
  ['M-A8', 'Excretion and egestion are the same', 'Excretion removes waste made by cells (urea); egestion removes undigested food.', '`h_u_bladder`, `uf_q2`', 'Support (4.2.2 link)'],
  ['M-A9', 'A transplant is always better than dialysis', 'The best treatment depends on the patient (fitness for surgery, donor match, preferences).', 'Treatment evaluation case studies, `tr_q1`, `x6_treat`', 'Core (WS 1.5)'],
  ['M-A10', 'A bigger bar always means a bigger amount (reading concentration charts)', 'A bar chart of CONCENTRATION shows how much per dm³, not the total amount.', 'Data lab questions, tracker toggle', 'Core (MS 4a)']
];
let mis = `# Misconception register\n\nEvery hotspot card carries one targeted misconception, shown to the pupil as “Common misconception” and used to write the wrong-answer feedback of its quick check. The register below is **generated from the source** by \`node scripts/gen-docs.mjs\`, so it always matches the app.\n\n`;
mis += `Totals: **${HOTSPOTS.filter(h => h.misconception).length}** hotspot misconceptions, **${EXAM.flatMap(s => s.questions).filter(q => q.misconceptions).reduce((a, q) => a + q.misconceptions.length, 0)}** “common errors that lose marks” in the three 6-mark mark schemes, and **${extra.length}** cross-cutting misconceptions tackled by activities (section A).\n\n`;
mis += `## A. Cross-cutting misconceptions and where they are tackled\n\n| ID | Misconception | Correct idea | Where it is tackled | Class |\n|---|---|---|---|---|\n`;
extra.forEach(r => { mis += `| ${r.map(cell).join(' | ')} |\n`; });
mis += `\n## B. Hotspot misconceptions (one per card)\n\n| # | Hotspot | Checkpoint / stop | Class | Misconception and correction (as shown in the app) |\n|---|---|---|---|---|\n`;
HOTSPOTS.forEach((h, i) => { mis += `| ${i + 1} | \`${h.id}\` ${cell(h.title)} | ${cpOf(h.stop)?.n}. ${cell(stopName(h.stop))} | ${CUR.hotspotMainClass(h.id)} | ${cell(h.misconception)} |\n`; });
mis += `\n## C. 6-mark questions: common errors that lose marks\n\n`;
EXAM.flatMap(s => s.questions).filter(q => q.misconceptions).forEach(q => { mis += `**\`${q.id}\`**\n\n${q.misconceptions.map(m => `* ${m}`).join('\n')}\n\n`; });
fs.writeFileSync(path.join(ROOT, 'docs/MISCONCEPTIONS.md'), mis);

// ------------------------------------------------------------------ assessment coverage
const groups = [
  ['Checkpoint challenges', Object.values(CHALLENGES).flat()],
  ['Exam practice', EXAM.flatMap(s => s.questions)],
  ['Hotspot quick checks', HOTSPOTS.map(h => ({ ...h.q, id: h.id + '_q' }))],
  ['Field-task questions', FIELD_TASKS.map(t => t.q)],
  ['Virtual investigations', Object.values(INVS).flatMap(i => i.qs)],
  ['Filtration data lab', DL_QS()],
  ['Homeostasis simulator', SIM_QS],
  ['Water board, osmosis, treatment', [WB_Q, OC_Q, TR_Q]]
];
const all = groups.flatMap(g => g[1]);
const mk = (q) => q.marks || 1;
let ac = `# Assessment coverage\n\nGenerated from the source by \`node scripts/gen-docs.mjs\`. Marks are the maximum marks of each item. AO = AQA assessment objective (AO1 knowledge, AO2 application, AO3 analysis / evaluation). Tier H = Higher Tier only. Class from \`src/content/curriculum.js\` (\`qMeta\`).\n\n`;
ac += `In addition, the data lab has two scored plotting / reading tasks that are not question objects: \`dl_bar\` (table → bar chart, 3 marks) and \`dl_table\` (bar chart → table, 3 marks), both MS 4a.\n\n`;
ac += `## Summary\n\n| Source | Items | Marks | AO1 marks | AO2 marks | AO3 marks |\n|---|---|---|---|---|---|\n`;
const aoSum = (qs, a) => qs.filter(q => q.ao === a).reduce((s, q) => s + mk(q), 0);
groups.forEach(([n, qs]) => { ac += `| ${n} | ${qs.length} | ${qs.reduce((s, q) => s + mk(q), 0)} | ${aoSum(qs, 'AO1')} | ${aoSum(qs, 'AO2')} | ${aoSum(qs, 'AO3')} |\n`; });
const tot = all.reduce((s, q) => s + mk(q), 0);
ac += `| **Total** | **${all.length}** | **${tot}** | **${aoSum(all, 'AO1')}** (${Math.round(aoSum(all, 'AO1') / tot * 100)} %) | **${aoSum(all, 'AO2')}** (${Math.round(aoSum(all, 'AO2') / tot * 100)} %) | **${aoSum(all, 'AO3')}** (${Math.round(aoSum(all, 'AO3') / tot * 100)} %) |\n\n`;
const types = {}; all.forEach(q => types[q.type] = (types[q.type] || 0) + 1);
ac += `Item types: ${Object.entries(types).map(([k, v]) => `${k} ${v}`).join(', ')}.\n\n`;
const tierH = all.filter(q => CUR.qMeta(q).tier === 'H').length, cls = {}; all.forEach(q => { const c = CUR.qMeta(q).cls; cls[c] = (cls[c] || 0) + 1; });
ac += `Higher Tier only: ${tierH} items; both tiers: ${all.length - tierH}. By class: ${Object.entries(cls).map(([k, v]) => `${k} ${v}`).join(', ')}. Items classed *beyond* never count towards progress; HT items do not count on the Foundation pathway.\n\n`;
ac += `## Skills coverage\n\n| Skill | Items |\n|---|---|\n`;
for (const k of ['MS 1c', 'MS 4a', 'WS 1.4', 'WS 1.5', 'WS 2.2', 'WS 3.5']) { const ids = all.filter(q => CUR.qMeta(q).spec.includes(k)).map(q => '`' + q.id + '`'); if (k === 'MS 4a') ids.push('`dl_bar`', '`dl_table`'); ac += `| ${k} | ${ids.length}: ${ids.join(', ')} |\n`; }
ac += `\n## Six-mark questions\n\n| Id | Topic | AO | Tier | Levels | Indicative points | Model answer | Common errors |\n|---|---|---|---|---|---|---|---|\n`;
EXAM.flatMap(s => s.questions).filter(q => q.marks === 6).forEach(q => { ac += `| \`${q.id}\` | ${cell(q.prompt.slice(0, 90))}… | ${q.ao} | ${CUR.qMeta(q).tier === 'H' ? 'HT' : 'F + H'} | ${q.levels.map(l => `L${l.level} (${l.marks})`).join(', ')} | ${q.points.length} | ${q.model.split(/\s+/).length} words | ${q.misconceptions.length} |\n`; });
ac += `\nWritten answers (short and extended) are **self-assessed** against the mark scheme, level descriptors and model answer. The app never awards marks by matching keywords in a pupil's text.\n\n`;
ac += `## Every item\n\n| Source | Id | Type | Marks | AO | Tier | Class | Spec |\n|---|---|---|---|---|---|---|---|\n`;
groups.forEach(([n, qs]) => qs.forEach(q => { const m = CUR.qMeta(q); ac += `| ${n} | \`${q.id}\` | ${q.type} | ${mk(q)} | ${q.ao} | ${m.tier === 'H' ? 'HT' : 'F+H'} | ${m.cls} | ${m.spec} |\n`; }));
fs.writeFileSync(path.join(ROOT, 'docs/ASSESSMENT_COVERAGE.md'), ac);
console.log(`docs regenerated: ${HOTSPOTS.length} hotspot misconceptions; ${all.length} assessment items, ${tot} marks`);
