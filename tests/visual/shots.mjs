// Visual review screenshots.  node tests/visual/shots.mjs <outDir> [width height] [query]
// Captures one representative stop per environment plus interface states. Uses the BUILT app (index.html + dist/app.js).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { chromium } = createRequire(ROOT + '/')('playwright');
const OUT = path.resolve(process.argv[2] || 'shots'); fs.mkdirSync(OUT, { recursive: true });
const W = +process.argv[3] || 1280, H = +process.argv[4] || 800, EXTRA = process.argv[5] || '';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); });
await new Promise(r => srv.listen(0, r));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pg = await b.newPage({ viewport: { width: W, height: H } });
const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await pg.goto(`http://localhost:${srv.address().port}/index.html?intro=0${EXTRA ? '&' + EXTRA : ''}`);
await pg.waitForFunction(() => window.__expedition, null, { timeout: 180000 });
await pg.waitForTimeout(1500);
const go = async (id) => {
  await pg.evaluate(id => window.__expedition.travelToId(id), id); await pg.waitForTimeout(2500);
  await pg.evaluate(() => { const a = window.__expedition; if (a.nav.flight) a.nav.skipFlight(); }); await pg.waitForTimeout(4200);
  await pg.evaluate(() => document.querySelectorAll('#toasts > *').forEach(t => t.remove()));
};
const STOPS = ['b_whole', 'b_liver', 'm_deam', 'm_urea', 'b_water', 'b_kidneys', 'k_cut', 'k_nephrons', 'n_overview', 'g_flow', 'g_cap', 'g_barrier', 'p_lumen', 'p_cell', 'p_capillary', 'l_desc', 'l_bottom', 'l_vessel', 'n_dct', 'd_lumen', 'd_cell', 'd_blood', 'b_brain', 'd_papilla', 'k_pelvis', 'b_urine', 'c_room', 'c_machine', 'dy_fibres', 'dy_membrane', 'c_transplant'];
for (const id of STOPS) { if (ONLY && !ONLY.includes(id)) continue; await go(id); await pg.screenshot({ path: path.join(OUT, `stop_${id}.jpg`), type: 'jpeg', quality: 82 }); }
if (!ONLY || ONLY.includes('ui')) {
  await go('g_cap');
  const shot = (n) => pg.evaluate(() => document.querySelectorAll('#toasts > *').forEach(t => t.remove())).then(() => pg.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 82 }));
  await shot('ui_tracker_compact');
  await pg.evaluate(() => document.querySelector('#tracker .panel-head button').click()); await pg.waitForTimeout(400); await shot('ui_tracker_collapsed');
  await pg.evaluate(() => document.querySelector('#tracker .panel-head button').click()); await pg.waitForTimeout(300);
  await pg.evaluate(() => { const t = document.querySelector('#tracker [data-act=expand], #tracker .tr-expand'); t && t.click(); }); await pg.waitForTimeout(500);
  await pg.screenshot({ path: path.join(OUT, 'ui_tracker_expanded.jpg'), type: 'jpeg', quality: 82 });
  await pg.evaluate(() => { const t = document.querySelector('#tracker [data-act=expand], #tracker .tr-expand'); t && t.click(); });
  await pg.evaluate(() => window.__expedition.setFocusMode && window.__expedition.setFocusMode(true, true)); await pg.waitForTimeout(500);
  await pg.screenshot({ path: path.join(OUT, 'ui_focus_mode.jpg'), type: 'jpeg', quality: 82 });
  await pg.evaluate(() => window.__expedition.setFocusMode && window.__expedition.setFocusMode(false)); await pg.waitForTimeout(300);
  await pg.evaluate(() => { const s = window.__expedition.settings; s.set('largeText', true); s.set('dyslexia', true); }); await pg.waitForTimeout(800);
  await pg.screenshot({ path: path.join(OUT, 'ui_largetext_dyslexia.jpg'), type: 'jpeg', quality: 82 });
  await pg.evaluate(() => { const s = window.__expedition.settings; s.set('largeText', false); s.set('dyslexia', false); });
  await go('p_cell'); await pg.selectOption('#ec-isolate', 'glucose').catch(() => {}); await pg.waitForTimeout(600); await shot('ui_isolate_glucose');
  await pg.selectOption('#ec-isolate', '').catch(() => {});
}
console.log(errs.length ? 'ERRORS:\n' + [...new Set(errs)].join('\n') : 'no errors');
await b.close(); srv.close();
