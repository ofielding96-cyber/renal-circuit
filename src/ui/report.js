import { h, esc, openModal, toast } from './dom.js';
import { CHECKPOINTS } from '../content/stops.js';
import { HOTSPOTS } from '../content/hotspots.js';
import { CHALLENGES, EXAM } from '../content/questions.js';
import { FIELD_TASKS } from '../content/fieldtasks.js';
import { pathwayOf } from '../content/curriculum.js';
import { computeProgress, checkpointStatus, BADGES, challengeDone, invDone, certificateReady, fieldTaskComplete, INV_NAMES } from '../core/progress.js';
import { OBS_PROMPTS, PREDICTIONS, SUMMARY_PROMPT, allCalcs } from './journal.js';
import { INVS } from './investigations.js';
import { SIM_QS } from './simulator.js';
import { TR_Q } from './treatment.js';

const date = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** marks by AO, split into automatically-marked and self-assessed (answered questions only) */
export function aoBreakdown(d) {
  const out = { AO1: { auto: 0, autoMax: 0, self: 0, selfMax: 0 }, AO2: { auto: 0, autoMax: 0, self: 0, selfMax: 0 }, AO3: { auto: 0, autoMax: 0, self: 0, selfMax: 0 } };
  Object.values(d.answers || {}).forEach(a => {
    if (!a || !a.done) return;
    const r = out[a.ao] || out.AO1, max = a.max || 1, sc = Math.min(max, a.score || 0);
    if (a.self) { r.self += sc; r.selfMax += max; } else { r.auto += sc; r.autoMax += max; }
  });
  return out;
}

function certificateHTML(d) {
  const badges = BADGES.filter(b => d.badges[b.id]);
  return `<div class="certificate">
    <p style="letter-spacing:.2em;text-transform:uppercase;margin:0">Certificate of completion</p>
    <h1>Renal Expedition</h1><p style="margin-top:-8px">Journey Through the Nephron</p>
    <p>This certifies that</p>
    <div class="name">${esc(d.name || 'Expedition scientist')}</div>
    <p>has completed the ${esc(certificateReady(d).mode.name)} expedition on the ${esc(pathwayOf(d).name)} pathway – a virtual journey from blood to urine,<br>investigating filtration, selective reabsorption, water balance, ADH, urea and the treatment of kidney failure<br>(AQA GCSE Biology 8461 · 4.5.3.3 Maintaining water and nitrogen balance in the body).</p>
    <div class="badges-row">${badges.map(b => `<span>${esc(b.name)}</span>`).join('')}</div>
    <p style="margin-top:18px">Awarded ${date()}</p>
  </div>`;
}

function answerBlock(d, id, prompt, src) {
  const a = d.answers[id];
  if (!a || !(a.text || '').trim()) return '';
  return `<div class="pr-sec"><p><em>${esc(src)}</em><br><strong>${esc(prompt)}</strong></p><div class="pr-answer">${esc(a.text)}</div>
    <p>${a.done ? `Self-assessed mark: ${a.score} / ${a.max}${a.level != null ? ` (Level ${a.level})` : ''}` : 'Not yet self-assessed'}</p></div>`;
}

export function reportHTML(app) {
  const d = app.store.data, pr = computeProgress(d), cert = certificateReady(d), ao = aoBreakdown(d);
  let html = cert.ready ? certificateHTML(d) : '';
  const tot = (k) => ['AO1', 'AO2', 'AO3'].reduce((a, x) => a + ao[x][k], 0);
  const cpTitle = (id) => { const c = CHECKPOINTS.find(x => x.id === id); return c ? `Checkpoint ${c.n}: ${c.title}` : id; };
  html += `<h1>Renal Expedition – Field Journal Report</h1>
  <p><strong>Name:</strong> ${esc(d.name || '—')} &nbsp; <strong>Date:</strong> ${date()} &nbsp; <strong>Expedition:</strong> ${esc(cert.mode.name)} &nbsp; <strong>Pathway:</strong> ${esc(pathwayOf(d).name)} &nbsp; <strong>Progress:</strong> ${pr.pct}%${pr.enrichment && pathwayOf(d).enrichment ? ` &nbsp; <strong>Enrichment found:</strong> ${pr.enrichment.found} / ${pr.enrichment.total}` : ''}</p>
  <p><strong>Badges:</strong> ${BADGES.filter(b => d.badges[b.id]).map(b => esc(b.name)).join(', ') || 'none yet'}</p>
  <h2>Marks by assessment objective</h2>
  <table><thead><tr><th>AO</th><th>Automatically marked</th><th>Self-assessed</th><th>Total</th></tr></thead><tbody>
  ${['AO1', 'AO2', 'AO3'].map(k => { const r = ao[k]; return `<tr><td>${k}</td><td>${r.auto} / ${r.autoMax}</td><td>${r.self} / ${r.selfMax}</td><td>${r.auto + r.self} / ${r.autoMax + r.selfMax}</td></tr>`; }).join('')}
  <tr><td><strong>All</strong></td><td>${tot('auto')} / ${tot('autoMax')}</td><td>${tot('self')} / ${tot('selfMax')}</td><td>${tot('auto') + tot('self')} / ${tot('autoMax') + tot('selfMax')}</td></tr></tbody></table>
  <p style="font-size:9pt">AO1 knowledge and understanding · AO2 application · AO3 analysis, interpretation and evaluation. Answered questions only. Objective questions score first attempts; written answers were self-assessed by the pupil against indicative marking points and should be checked by a teacher.</p>
  <h2>Checkpoints</h2><table><thead><tr><th>Checkpoint</th><th>Visited</th><th>Hotspots</th><th>Challenge</th></tr></thead><tbody>
  ${CHECKPOINTS.map(cp => { const s = checkpointStatus(d, cp.id); return `<tr><td>${cp.n}. ${esc(cp.title)}</td><td>${s.visited ? 'Yes' : 'No'}</td><td>${s.found}/${s.total}</td><td>${challengeDone(d, cp.id) ? 'Complete' : 'Incomplete'}</td></tr>`; }).join('')}
  </tbody></table>
  <h2>Observations</h2>
  ${CHECKPOINTS.map(cp => `<div class="pr-sec"><h3>${cp.n}. ${esc(cp.title)}</h3><p><em>${esc(OBS_PROMPTS[cp.id] || '')}</em></p><div class="pr-answer">${esc(d.observations[cp.id] || '')}</div>
    <p>Discoveries: ${HOTSPOTS.filter(x => cp.stops.includes(x.stop) && d.hotspots[x.id]).map(x => esc(x.title)).join('; ') || 'none'}</p></div>`).join('')}
  <h2>Field tasks</h2><ul>${FIELD_TASKS.map(t => `<li>${esc(t.title)}: ${fieldTaskComplete(d, t) ? 'complete' : 'not complete'}</li>`).join('')}</ul>
  <h2>Predictions and reflections</h2>
  ${PREDICTIONS.map(p => `<div class="pr-sec"><strong>${esc(p.q)}</strong><div class="pr-answer">${esc(d.predictions[p.id] || '')}</div><p><em>Reflection:</em></p><div class="pr-answer">${esc(d.predictions[p.id + '_r'] || '')}</div></div>`).join('')}
  <h2>Investigations (virtual, simulated results)</h2>
  ${Object.keys(INV_NAMES).map(x => { const inv = d.investigations[x] || {};
    const data = x === 'dialysis' && inv.runs ? `<table><thead><tr><th>Fluid</th><th>Fresh fluid</th><th>URR / %</th><th>Glucose end</th></tr></thead><tbody>${Object.values(inv.runs).map(v => `<tr><td>${esc(v.fluid)}</td><td>${v.refresh ? 'yes' : 'no'}</td><td>${v.urr}</td><td>${v.glucose}</td></tr>`).join('')}</tbody></table>`
      : x === 'filter' && inv.rows ? `<p>Filtrate volume at each pressure: ${Object.entries(inv.rows).map(([k, v]) => `${k} mmHg → ${v} cm³/min`).join('; ')}</p>`
      : x === 'reabs' && inv.rows ? `<p>Glucose in urine: ${Object.entries(inv.rows).map(([k, v]) => `${k} % energy → ${v.g} mg/min`).join('; ')}</p>` : '';
    return `<div class="pr-sec"><h3>${esc(INV_NAMES[x])} ${invDone(d, x) ? '(complete)' : '(incomplete)'}</h3>${inv.prediction ? `<p><em>Prediction:</em></p><div class="pr-answer">${esc(inv.prediction)}</div>` : ''}${data}
    ${inv.conclusion ? `<p><em>Conclusion:</em></p><div class="pr-answer">${esc(inv.conclusion)}</div>` : ''}${inv.evaluation ? `<p><em>Evaluation:</em></p><div class="pr-answer">${esc(inv.evaluation)}</div>` : ''}</div>`; }).join('')}
  <p style="font-size:9pt">All investigation results are virtual, generated by a simplified model. None of these investigations is an AQA required practical.</p>
  ${['A', 'B', 'C'].map(k => d.observations['tr_' + k] ? `<div class="pr-sec"><p><em>Treatment evaluation – Patient ${k}: ${esc((d.investigations.treatment?.decisions || {})[k] || '')}</em></p><div class="pr-answer">${esc(d.observations['tr_' + k])}</div></div>` : '').join('')}
  <h2>Calculations</h2><table><thead><tr><th>Question</th><th>Answer given</th><th>Result</th></tr></thead><tbody>
  ${allCalcs().filter(({ q }) => d.answers[q.id]).map(({ q }) => { const a = d.answers[q.id]; return `<tr><td>${esc(q.prompt)}</td><td>${esc(a.value ?? '')} ${esc(q.unit || '')}</td><td>${a.correct ? 'Correct' : a.done ? 'Worked solution viewed' : 'In progress'}</td></tr>`; }).join('') || '<tr><td colspan="3">None attempted yet</td></tr>'}
  </tbody></table>
  <h2>Written responses</h2>
  ${HOTSPOTS.filter(x => x.q && x.q.type === 'short').map(x => answerBlock(d, x.id + '_q', x.q.prompt, 'Hotspot: ' + x.title)).join('')}
  ${FIELD_TASKS.filter(t => t.q.type === 'short').map(t => answerBlock(d, t.q.id, t.q.prompt, 'Field task: ' + t.title)).join('')}
  ${Object.entries(INVS).flatMap(([k, I]) => I.qs.filter(q => q.type === 'short').map(q => answerBlock(d, q.id, q.prompt, INV_NAMES[k]))).join('')}
  ${[...SIM_QS, TR_Q].filter(q => q.type === 'short').map(q => answerBlock(d, q.id, q.prompt, 'Activity')).join('')}
  ${Object.entries(CHALLENGES).flatMap(([cp, qs]) => qs.filter(q => q.type === 'short').map(q => answerBlock(d, q.id, q.prompt, `${cpTitle(cp)} (${q.marks} marks)`))).join('')}
  <h2>Exam practice</h2>
  <table><thead><tr><th>Section</th><th>Answered</th><th>Marks</th></tr></thead><tbody>
  ${EXAM.map(s => { const done = s.questions.filter(q => d.answers[q.id]?.done).length; const got = s.questions.reduce((a, q) => a + (d.answers[q.id]?.done ? (d.answers[q.id].score || 0) : 0), 0); const max = s.questions.reduce((a, q) => a + (q.marks || 1), 0); return `<tr><td>${esc(s.title)}</td><td>${done}/${s.questions.length}</td><td>${got}/${max}</td></tr>`; }).join('')}
  </tbody></table>
  ${EXAM.flatMap(s => s.questions.filter(q => q.type === 'short' || q.type === 'extended').map(q => answerBlock(d, q.id, q.prompt, `${s.title} (${q.marks} marks)`))).join('')}
  <h2>Final expedition summary</h2><p><em>${esc(SUMMARY_PROMPT)}</em></p><div class="pr-answer">${esc(d.observations.summary || '')}</div>`;
  return html;
}

export function printReport(app) {
  document.getElementById('print-root').innerHTML = reportHTML(app);
  setTimeout(() => window.print(), 50);
}

export function downloadReport(app) {
  const doc = `<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><title>Renal Expedition report</title>
  <style>body{font-family:Arial,sans-serif;max-width:860px;margin:20px auto;padding:0 16px;line-height:1.5;color:#111}
  .pr-answer{border:1px solid #999;padding:6px 8px;white-space:pre-wrap;min-height:2em}table{border-collapse:collapse;margin:6px 0}td,th{border:1px solid #999;padding:3px 8px;vertical-align:top}
  .certificate{background:#fbfdfd;border:10px double #1f7f78;padding:30px 40px;text-align:center;font-family:Georgia,serif;margin-bottom:30px}.certificate h1{color:#14504c}
  .certificate .name{font-size:1.8rem;border-bottom:2px solid #1f7f78;display:inline-block;padding:0 30px}.badges-row span{border:1px solid #1f7f78;border-radius:999px;padding:2px 10px;margin:3px;display:inline-block}</style>
  </head><body>${reportHTML(app)}</body></html>`;
  try {
    const url = URL.createObjectURL(new Blob([doc], { type: 'text/html' }));
    const a = h('a', { href: url, download: 'renal-expedition-report.html' }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch (e) { toast('Download is not available in this browser – use Print instead.', 'warn'); }
}

export function openCertificate(app) {
  const d = app.store.data, c = certificateReady(d);
  if (!c.ready) { toast(`Complete the tasks for the ${c.mode.name} expedition to unlock your certificate (see Badges for the list).`, 'warn'); return; }
  const body = h('div', {}, h('div', { html: certificateHTML(d) }),
    h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => { document.getElementById('print-root').innerHTML = certificateHTML(d); setTimeout(() => window.print(), 50); } }, 'Print certificate'),
      d.name ? null : h('span', { class: 'small muted' }, 'Add your name in Settings to personalise it.')));
  openModal({ title: 'Expedition complete!', content: body, wide: true });
}
