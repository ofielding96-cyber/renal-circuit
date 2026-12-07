// Headless-browser walkthrough and renal acceptance tests (AT-xx ids match docs/ACCEPTANCE_TESTS.md).
// Runs the BUILT app (dist/app.js via index.html) in Chromium with software WebGL (SwiftShader).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.map': 'application/json' };

export async function runBrowser({ ROOT, atest, assert, HOTSPOTS, STOPS }) {
  let chromium;
  try { ({ chromium } = createRequire(ROOT + '/')('playwright')); }
  catch (e) { await atest('Playwright is available', () => { throw new Error('playwright not installed – browser tests NOT run'); }); return; }
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, path.normalize(p)); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
  });
  await new Promise(r => srv.listen(0, r));
  const base = `http://localhost:${srv.address().port}/index.html`;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const boot = async (qs = 'intro=0') => { await pg.goto(`${base}?${qs}`); await pg.waitForFunction(() => window.__expedition && document.getElementById('loading')?.classList.contains('done') !== false, null, { timeout: 180000 }); await pg.waitForTimeout(400); };
  const ev = (fn, arg) => pg.evaluate(fn, arg);
  const closeModals = () => ev(() => { for (let i = 0; i < 5; i++) { const b = document.querySelector('#modal-root .modal-close, #modal-root [aria-label="Close"]'); if (!b) break; b.click(); } });

  try {
    await atest('AT-01 the app loads from static files with no console errors', async () => {
      await boot(); assert(await ev(() => !!document.querySelector('#scene') && !!window.__expedition.world.current), 'no environment'); assert(!errs.length, errs.join(' | '));
    });
    await atest('AT-02 the opening cinematic plays, can be paused, and is skipped with Esc', async () => {
      await ev(() => window.__expedition.playCinematic(() => { window.__cineDone = true; }));
      await pg.waitForSelector('#cinematic'); await pg.waitForTimeout(500);
      assert(await ev(() => !!document.querySelector('#cinematic .cine-cap')?.textContent.trim()), 'no caption');
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(400);
      assert(await ev(() => !document.querySelector('#cinematic') && window.__cineDone), 'cinematic not skipped');
    });
    await atest('AT-03 every one of the 31 stops can be reached and builds its environment without errors', async () => {
      for (const s of STOPS) { await ev(id => window.__expedition.travelToId(id), s.id); await pg.waitForTimeout(60); await ev(() => { const a = window.__expedition; if (a.nav.flight) a.nav.skipFlight(); }); }
      for (const env of [...new Set(STOPS.map(s => s.env))]) assert(await ev(id => !!window.__expedition.world.get(id), env), env);
      assert(!errs.length, errs.join(' | '));
    });
    await atest('AT-04 every hotspot anchor exists in its environment, and every stop has a viewpoint', async () => {
      const missing = await ev(({ H, S }) => {
        const w = window.__expedition.world, out = [];
        for (const h of H) { const st = S.find(s => s.id === h.stop); const env = w.get(st.env); if (!env.anchors || !env.anchors[h.anchor]) out.push(`${h.id} → ${st.env}.${h.anchor}`); }
        for (const s of S) { const env = w.get(s.env); if (!env.vps || !env.vps[s.id]) out.push('vp ' + s.id); }
        return out;
      }, { H: HOTSPOTS.map(h => ({ id: h.id, stop: h.stop, anchor: h.anchor })), S: STOPS.map(s => ({ id: s.id, env: s.env })) });
      assert(!missing.length, missing.join(', '));
    });
    await atest('AT-05 blood ⇄ filtrate pathway switch moves to the twin stop and records the switch', async () => {
      await ev(() => window.__expedition.travelToId('g_flow')); await pg.waitForTimeout(3500);
      await ev(() => window.__expedition.switchPathway()); await pg.waitForTimeout(300); await ev(() => { const a = window.__expedition; if (a.nav.flight) a.nav.skipFlight(); }); await pg.waitForTimeout(1500);
      const r = await ev(() => ({ id: window.__expedition.currentStopDef().id, flag: !!window.__expedition.store.data.flags.pathSwitched }));
      assert(r.id === 'g_cap' && r.flag, JSON.stringify(r));
    });
    await atest('AT-06 the substance tracker shows amounts and concentrations from the shared model and passes its conservation check', async () => {
      const r = await ev(() => { const t = document.getElementById('tracker'); const txt = t.textContent; const conc = [...t.querySelectorAll('button')].find(b => /Concentration/.test(b.textContent)); conc && conc.click(); return { txt, ok: !!t.querySelector('.tr-check.ok'), bad: !!t.querySelector('.tr-check.bad'), after: t.textContent }; });
      assert(/120/.test(r.txt) && /Water/.test(r.txt), 'filtrate 120 cm³ not shown'); assert(r.ok && !r.bad, 'conservation check'); assert(/g\/dm³/.test(r.after), 'concentration view');
    });
    await atest('AT-07 ADH control changes urine volume using the shared model (0 % → 14.46, 100 % → 0.64 cm³/min)', async () => {
      await ev(() => window.__expedition.travelToId('d_lumen')); await pg.waitForTimeout(3500);
      const read = async (v) => { await ev(v => { const e = window.__expedition.world.current; e.set('adh', v); }, v); await pg.waitForTimeout(200); return ev(() => document.querySelector('#env-ctrl .ec-stats').textContent); };
      const a = await read(0), b = await read(1); await read(0.75);
      assert(/urine 14\.46/.test(a), a); assert(/urine 0\.64/.test(b), b);
    });
    await atest('AT-08 glomerular pressure control: 45 mmHg stops filtration', async () => {
      await ev(() => window.__expedition.travelToId('g_flow')); await pg.waitForTimeout(3500);
      await ev(() => window.__expedition.world.current.set('bpPressure', 45 / 55)); await pg.waitForTimeout(200);
      const t = await ev(() => document.querySelector('#env-ctrl .ec-stats').textContent); assert(/45 mmHg → 0 cm³/.test(t), t);
      await ev(() => window.__expedition.world.current.set('bpPressure', 1));
    });
    await atest('AT-09 homeostasis simulator: feedback on and off give different, plotted results with a table view', async () => {
      await ev(() => window.__expedition.openTool('homeostasis')); await pg.waitForTimeout(800);
      const r = await ev(() => ({ charts: document.querySelectorAll('#modal-root .linechart').length, table: !!document.querySelector('#modal-root details table, #modal-root table') }));
      assert(r.charts >= 3, 'charts ' + r.charts); assert(r.table, 'no table view'); await closeModals();
    });
    await atest('AT-10 filtration data lab: correct bar heights on the correct scale are accepted (MS 4a)', async () => {
      await ev(() => window.__expedition.openTool('datalab')); await pg.waitForTimeout(500);
      const res = await ev(() => {
        const m = document.querySelector('#modal-root'); const scale = [...m.querySelectorAll('.seg button')].find(b => /0 to 20/.test(b.textContent)); scale.click();
        const rows = [...m.querySelector('table').querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent));
        const ins = m.querySelectorAll('.dl-inputs input'); rows.forEach((r, i) => { ins[i].value = r[3]; ins[i].dispatchEvent(new Event('input', { bubbles: true })); ins[i].dispatchEvent(new Event('change', { bubbles: true })); });
        const btn = [...m.querySelectorAll('.dl-task')[0].querySelectorAll('button')].find(b => /Check/i.test(b.textContent)); btn.click();
        return m.querySelector('.dl-task .feedback').textContent;
      });
      assert(/✔|correct/i.test(res) && !/not|wrong/i.test(res.slice(0, 20)), res); await closeModals();
    });
    await atest('AT-11 all tools and five investigations open; investigations are labelled as NOT required practicals', async () => {
      for (const t of ['waterBalance', 'osmosisCells', 'treatment', 'inv:filter', 'inv:reabs', 'inv:adh', 'inv:dialysis', 'inv:data']) {
        await ev(t => window.__expedition.openTool(t), t); await pg.waitForTimeout(250);
        const txt = await ev(() => document.querySelector('#modal-root').textContent); assert(txt.length > 200, t + ' empty');
        if (t.startsWith('inv:')) assert(/NOT an AQA required practical/.test(txt), t + ' label');
        await closeModals();
      }
      assert(!errs.length, errs.join(' | '));
    });
    await atest('AT-12 a 6-mark question shows level descriptors and is self-assessed (no automatic keyword mark)', async () => {
      await ev(() => window.__expedition.openJournal('exam')); await pg.waitForTimeout(500);
      const r = await ev(() => { const m = document.querySelector('#modal-root'); return { lv: /Level 3/.test(m.textContent), self: /Self-assessed/.test(m.textContent), six: (m.textContent.match(/\(6 marks\)/g) || []).length }; });
      assert(r.self, 'no self-assessed tag'); assert(r.six >= 3 || r.lv, JSON.stringify(r)); await closeModals();
    });
    await atest('AT-13 every journal tab renders; the report downloads as HTML', async () => {
      await ev(() => window.__expedition.openJournal()); await pg.waitForTimeout(300);
      const n = await ev(() => document.querySelectorAll('#modal-root [role=tab]').length); assert(n >= 8, 'tabs ' + n);
      for (let i = 0; i < n; i++) { await ev(i => document.querySelectorAll('#modal-root [role=tab]')[i].click(), i); await pg.waitForTimeout(120); }
      await closeModals(); assert(!errs.length, errs.join(' | '));
      await ev(() => window.__expedition.openJournal('summary')); await pg.waitForTimeout(300);
      const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 10000 }), ev(() => [...document.querySelectorAll('#modal-root button')].find(b => /Download report/.test(b.textContent)).click())]);
      await closeModals();
      const p = await dl.path(); const html = fs.readFileSync(p, 'utf8'); assert(/Renal Expedition/.test(html) && html.length > 2000, 'report content');
    });
    await atest('AT-14 accessibility settings apply: high contrast, reduced motion, dyslexia font, large text', async () => {
      const cls = await ev(() => { const s = window.__expedition.settings; ['highContrast', 'reducedMotion', 'dyslexia', 'largeText'].forEach(k => s.set(k, true)); const c = document.documentElement.className; ['highContrast', 'dyslexia', 'largeText'].forEach(k => s.set(k, false)); return c; });
      for (const c of ['high-contrast', 'reduce-motion', 'dyslexia', 'large-text']) assert(cls.includes(c), c);
    });
    await atest('AT-15 keyboard: the map opens from its button and with M, Esc closes it and focus returns to the button; every button has an accessible name', async () => {
      await closeModals(); await pg.focus('#btn-map'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(300);
      assert(await ev(() => !!document.querySelector('#modal-root [role=dialog]')), 'map did not open from its button');
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(200); assert(await ev(() => !document.querySelector('#modal-root [role=dialog]')), 'map did not close');
      assert(await ev(() => document.activeElement?.id === 'btn-map'), 'focus did not return to the map button');
      await ev(() => document.activeElement.blur()); await pg.keyboard.press('m'); await pg.waitForTimeout(300);
      assert(await ev(() => !!document.querySelector('#modal-root [role=dialog]')), 'M key did not open the map'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
      const unnamed = await ev(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && !(b.textContent.trim() || b.getAttribute('aria-valuetext'))).map(b => b.outerHTML.slice(0, 80)));
      assert(!unnamed.length, unnamed.join(' '));
    });
    await atest('AT-16 dialogs are labelled modal dialogs and a polite live region exists for announcements', async () => {
      await ev(() => window.__expedition.openHelp()); await pg.waitForTimeout(200);
      const r = await ev(() => { const d = document.querySelector('#modal-root [role=dialog]'); return { modal: d?.getAttribute('aria-modal'), lab: d && document.getElementById(d.getAttribute('aria-labelledby'))?.textContent, live: document.querySelectorAll('[aria-live=polite]').length }; });
      assert(r.modal === 'true' && r.lab, JSON.stringify(r)); assert(r.live >= 1); await closeModals();
    });
    await atest('AT-17 progress is saved under the renalExpedition namespace and survives a reload', async () => {
      const keys = await ev(() => Object.keys(localStorage)); assert(keys.includes('renalExpedition.progress.v1'), keys.join());
      const before = await ev(() => Object.keys(window.__expedition.store.data.visited).length); await boot();
      const after = await ev(() => Object.keys(window.__expedition.store.data.visited).length); assert(after >= before && after > 3, `${before} → ${after}`);
    });
    await atest('AT-18 topic mission from the URL (?mission=adh) starts in that mission', async () => {
      await boot('mission=adh&intro=0'); await pg.waitForTimeout(800);
      const r = await ev(() => ({ ex: window.__expedition.store.data.expedition, stop: window.__expedition.currentStopDef().id })); assert(r.ex === 'adh' && r.stop === 'b_water', JSON.stringify(r));
    });
    await atest('AT-19 low graphics quality (?quality=low) loads and renders', async () => {
      await boot('quality=low&intro=0'); assert(await ev(() => window.__expedition.world.qualityName === 'low'), 'not low'); assert(!errs.length, errs.join(' | '));
      await ev(() => window.__expedition.settings.set('quality', 'auto'));
    });
    await atest('AT-20 the Foundation pathway hides Higher Tier questions from the score but keeps them available', async () => {
      const r = await ev(() => { const a = window.__expedition; a.store.data.pathway = 'foundation'; a.store.save(); return a.store.data.pathway; }); assert(r === 'foundation');
      await ev(() => window.__expedition.openChallenge('cp_adh')); await pg.waitForTimeout(300);
      const txt = await ev(() => document.querySelector('#modal-root')?.textContent || ''); assert(/Higher Tier/i.test(txt), 'HT content not labelled');
      await closeModals(); await ev(() => { const a = window.__expedition; a.store.data.pathway = 'higher'; a.store.save(); });
    });
    await atest('AT-21 narrow (tablet portrait) layout loads with no overlapping fixed panels covering the navbar', async () => {
      await pg.setViewportSize({ width: 820, height: 1100 }); await pg.waitForTimeout(800);
      const r = await ev(() => { const n = document.getElementById('navbar').getBoundingClientRect(); return { h: n.height, inView: n.bottom <= innerHeight + 1 }; }); assert(r.inView, JSON.stringify(r));
      await pg.setViewportSize({ width: 1280, height: 800 });
    });
    // ---------------- V1.1 interface tests
    const layoutCheck = () => ev(() => {
      const vis = (el) => el && !el.hidden && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' && el.getBoundingClientRect().height > 0;
      const R = (id) => { const el = document.getElementById(id); return vis(el) ? { id, r: el.getBoundingClientRect() } : null; };
      const left = ['panel-left', 'scale-hud'].map(R).filter(Boolean), right = ['tracker', 'env-ctrl'].map(R).filter(Boolean);
      const top = R('topbar'), nav = R('navbar'), bad = [];
      const ov = (a, b) => a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1;
      for (const a of left) for (const b of right) if (ov(a, b)) bad.push(a.id + '×' + b.id);
      for (const a of [...left, ...right]) { if (top && ov(a, top)) bad.push(a.id + '×topbar'); if (nav && ov(a, nav)) bad.push(a.id + '×navbar'); if (a.r.left < -1 || a.r.right > innerWidth + 1) bad.push(a.id + ' off-screen'); }
      if (left.length > 1 && ov(left[0], left[1])) bad.push('panel-left×scale-hud'); if (right.length > 1 && ov(right[0], right[1])) bad.push('tracker×env-ctrl');
      if (nav && (nav.r.bottom > innerHeight + 1 || nav.r.left < -1 || nav.r.right > innerWidth + 1)) bad.push('navbar outside the viewport');
      if (top && document.getElementById('topbar').scrollWidth > innerWidth + 2) bad.push('top bar overflows');
      return bad;
    });
    await atest('AT-23 responsive layout: no fixed panels overlap at 1920×1080, 1600×900, 1366×768, 1280×800, 1024×768 and 820×1100, also with large text + dyslexia font', async () => {
      await closeModals(); await ev(() => window.__expedition.travelToId('g_cap')); await pg.waitForTimeout(3500);
      const fails = [];
      for (const [w, h] of [[1920, 1080], [1600, 900], [1366, 768], [1280, 800], [1024, 768], [820, 1100]]) {
        await pg.setViewportSize({ width: w, height: h }); await pg.waitForTimeout(500);
        const b = await layoutCheck(); if (b.length) fails.push(`${w}×${h}: ${b.join(', ')}`);
      }
      await ev(() => { const s = window.__expedition.settings; s.set('largeText', true); s.set('dyslexia', true); });
      for (const [w, h] of [[1366, 768], [1024, 768]]) { await pg.setViewportSize({ width: w, height: h }); await pg.waitForTimeout(500); const b = await layoutCheck(); if (b.length) fails.push(`large text ${w}×${h}: ${b.join(', ')}`); }
      await ev(() => { const s = window.__expedition.settings; s.set('largeText', false); s.set('dyslexia', false); });
      await pg.setViewportSize({ width: 1280, height: 800 }); await pg.waitForTimeout(300);
      assert(!fails.length, fails.join(' ; '));
    });
    await atest('AT-24 compact tracker: one bar per filtered substance with a stated denominator, retention of cells and proteins, expandable detail and full collapse', async () => {
      await ev(() => window.__expedition.travelToId('l_bottom')); await pg.waitForTimeout(3500);
      const r = await ev(() => {
        const t = document.getElementById('tracker'), bars = [...t.querySelectorAll('[role=meter]')];
        const out = { n: bars.length, vals: bars.map(b => [b.getAttribute('aria-valuetext'), +b.getAttribute('aria-valuenow')]), denom: (document.getElementById('tr-denom') || {}).textContent || '', txt: t.textContent };
        const det = document.getElementById('tracker-detail'); out.hidden0 = det.hidden; t.querySelector('.tr-expand').click(); out.hidden1 = det.hidden; out.table = !!det.querySelector('table'); t.querySelector('.tr-expand').click(); out.hidden2 = det.hidden;
        const col = t.querySelector('.panel-head button'); col.click(); out.collapsed = t.classList.contains('collapsed') || !t.querySelector('.tr-bar-row')?.offsetParent; col.click();
        return out;
      });
      assert(r.n >= 4, 'bars ' + r.n); assert(r.vals.every(([, v]) => v >= 0 && v <= 100), JSON.stringify(r.vals));
      assert(/filtered at the glomerulus/.test(r.denom), 'denominator not stated');
      assert(/Red blood cells/.test(r.txt) && /proteins/i.test(r.txt), 'retention indicators');
      assert(r.hidden0 && !r.hidden1 && r.table && r.hidden2, 'detail toggle'); assert(r.collapsed, 'collapse');
      const w = r.vals.find(([l]) => /Water/.test(l)); assert(w && w[1] > 5 && w[1] < 30, 'water after the loop ' + JSON.stringify(w));
    });
    await atest('AT-25 focus mode hides the panels, keeps the 3D view and navigation, and a visible control restores them', async () => {
      const r = await ev(() => { const a = window.__expedition; a.setFocusMode(true, true);
        const hid = (id) => { const e = document.getElementById(id); return !e || e.offsetParent === null || getComputedStyle(e).visibility === 'hidden'; };
        const o = { left: hid('hud-left'), right: hid('hud-right'), nav: !hid('navbar'), exit: !hid('focus-exit') };
        document.getElementById('focus-exit').click(); o.back = !hid('hud-left') && !hid('hud-right'); return o; });
      assert(r.left && r.right, 'panels still shown'); assert(r.nav, 'navigation hidden'); assert(r.exit, 'no restore control'); assert(r.back, 'restore failed');
    });
    await atest('AT-26 the "Highlight" control isolates one substance’s particles and restores all of them', async () => {
      await ev(() => window.__expedition.travelToId('p_cell')); await pg.waitForTimeout(3500);
      await pg.selectOption('#ec-isolate', 'glucose'); await pg.waitForTimeout(200);
      const op = () => ev(() => { const o = {}; window.__expedition.world.current.group.traverse(m => { const id = m.material?.userData?.subId; if (id) o[id] = Math.min(o[id] ?? 1, m.material.opacity); }); return o; });
      const a = await op(); assert(a.glucose === 1 && a.water < 0.5 && a.urea < 0.5, JSON.stringify(a));
      await pg.selectOption('#ec-isolate', ''); await pg.waitForTimeout(200);
      const b = await op(); assert(Object.values(b).every(v => v >= 0.5), JSON.stringify(b));
    });
    await atest('AT-27 the loop of Henle states that the countercurrent mechanism is not simulated; the barrier states it is a simplified size model', async () => {
      await ev(() => window.__expedition.travelToId('l_bottom')); await pg.waitForTimeout(3000);
      const t = await ev(() => document.getElementById('env-ctrl').textContent); assert(/not simulated/i.test(t), t.slice(0, 200));
      await ev(() => window.__expedition.travelToId('g_barrier')); await pg.waitForTimeout(3000);
      const lab = await ev(() => { const o = []; window.__expedition.world.current.group.traverse(m => { if (m.userData.labelText) o.push(m.userData.labelText); }); return o.join(' | '); });
      assert(/Simplified size model/.test(lab) && /charge/.test(lab), lab.slice(0, 300));
    });
    // ---------------- V1.2 visual-geometry checks (these check structure, not appearance)
    await atest('AT-28 deamination and urea scenes are separate: each stop shows only its own molecules and labels; water is shown as a product', async () => {
      await ev(() => window.__expedition.travelToId('m_deam')); await pg.waitForTimeout(2500);
      const vis = (re) => ev((src) => { const re = new RegExp(src); let n = 0; window.__expedition.world.current.group.traverse(o => { if (o.userData.labelText && re.test(o.userData.labelText)) { let v = true; for (let p = o; p; p = p.parent) if (!p.visible) v = false; if (v) n++; } }); return n; }, re.source);
      assert(await vis(/→ CO\(NH₂\)₂/) === 0, 'urea equation visible at the deamination stop');
      const mito = await ev(() => { let n = 0; window.__expedition.world.current.group.traverse(o => { if (/mitochondri/i.test(o.userData.pick || '')) n++; }); return n; }); assert(mito === 0, 'no molecule-sized mitochondria');
      await ev(() => window.__expedition.travelToId('m_urea')); await pg.waitForTimeout(2500);
      assert(await vis(/Excess amino acid/) === 0, 'deamination labels visible at the urea stop');
      assert(await vis(/\+  H₂O/) === 1, 'equation with water product not shown');
      assert(await vis(/Atoms in = atoms out/) === 1, 'atom-conservation note missing');
    });
    await atest('AT-29 aquaporins span the bilayer (extend beyond both leaflets of heads) and the bilayer has heads and tails', async () => {
      await ev(() => window.__expedition.travelToId('d_cell')); await pg.waitForTimeout(3000);
      const r = await ev(() => { const T = window.__expedition.world.THREE || null; const out = { ch: null, headY: 0, tails: 0 }; const g = window.__expedition.world.current.group; g.updateMatrixWorld(true);
        g.traverse(o => {
          if (o.isInstancedMesh && /phospholipid/.test(o.userData.pick || '')) { if (o.geometry.type === 'SphereGeometry') { const m = o.instanceMatrix.array; for (let i = 0; i < o.count; i++) out.headY = Math.max(out.headY, Math.abs(m[i * 16 + 13])); } else out.tails = o.count; }
          if (o.isMesh && !o.isInstancedMesh && /aquaporin \(water channel: 4/.test(o.userData.pick || '') && o.parent.visible && !out.ch) { o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox; out.ch = [bb.min.y + o.position.y, bb.max.y + o.position.y, o.parent.children.length]; }
        }); return out; });
      assert(r.ch, 'no visible aquaporin'); assert(r.tails > 0, 'no lipid tails');
      assert(r.ch[0] < -r.headY && r.ch[1] > r.headY, `channel y ${r.ch[0].toFixed(2)}..${r.ch[1].toFixed(2)} does not span heads at ±${r.headY.toFixed(2)}`);
      assert(r.ch[2] === 4, 'tetramer should have 4 subunits, got ' + r.ch[2]);
    });
    await atest('AT-30 PCT brush border: microvilli are short (≈ 1 µm), round-tipped and densely packed on the apical membrane', async () => {
      await ev(() => window.__expedition.travelToId('p_lumen')); await pg.waitForTimeout(3000);
      const r = await ev(() => { let o2 = null; window.__expedition.world.current.group.traverse(o => { if (o.isInstancedMesh && /microvilli/.test(o.userData.pick || '')) o2 = o; }); if (!o2) return null; o2.geometry.computeBoundingBox(); const bb = o2.geometry.boundingBox; return { h: bb.max.y - bb.min.y, w: bb.max.x - bb.min.x, base: bb.min.y, n: o2.count, type: o2.geometry.type }; });
      assert(r, 'no microvilli'); assert(r.h <= 1.2 && r.h / r.w > 3, `height ${r.h} width ${r.w}`); assert(Math.abs(r.base) < 0.05, 'microvilli must start on the membrane'); assert(r.type === 'CapsuleGeometry', r.type); assert(r.n > 8000, 'count ' + r.n);
    });
    await atest('AT-31 kidney collecting system: the pelvis and ureter are one continuous surface (no gap) and the cut-open calyces are drawn', async () => {
      await ev(() => window.__expedition.travelToId('k_cut')); await pg.waitForTimeout(3000);
      const r = await ev(() => { const o = { pel: null, cal: 0 }; window.__expedition.world.current.group.traverse(m => { if (m.isMesh && m.userData.pick === 'renal pelvis') { m.geometry.computeBoundingBox(); o.pel = [m.geometry.boundingBox.max.y, m.geometry.boundingBox.min.y]; } if (m.isMesh && m.userData.pick === 'minor calyx') o.cal++; }); return o; });
      assert(r.pel && r.pel[1] < -8, 'pelvis surface does not continue into the ureter: ' + JSON.stringify(r.pel)); assert(r.cal >= 7, 'minor calyces: ' + r.cal);
    });
    await atest('AT-32 scale notifications are small and dismissible', async () => {
      await ev(() => window.__expedition.travelToId('b_whole')); await pg.waitForTimeout(2500); await ev(() => window.__expedition.travelToId('k_cut')); await pg.waitForTimeout(1500);
      const r = await ev(() => { const t = document.querySelector('#toasts .toast.small'); if (!t) return null; const b = t.querySelector('.toast-x'); const ok = !!b && !!b.getAttribute('aria-label'); b && b.click(); return { ok, gone: !document.body.contains(t) }; });
      assert(r && r.ok, 'no small dismissible scale toast'); assert(r.gone, 'toast not dismissed');
    });
    await atest('AT-22 no runtime errors were logged during the whole walkthrough', async () => { assert(!errs.length, errs.join(' | ')); });
  } finally { await browser.close(); srv.close(); }
}
