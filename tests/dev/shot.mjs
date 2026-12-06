// node tests/dev/shot.mjs "env=animal&vp=a_in" out.png
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const srv = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); const f = path.join(root, p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(d); }); });
await new Promise(r => srv.listen(0, r));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pg = await b.newPage({ viewport: { width: 1000, height: 640 } });
const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const shots = process.argv.slice(2);
for (let i = 0; i < shots.length; i += 2) {
  await pg.goto(`http://localhost:${srv.address().port}/tests/dev/dev.html?${shots[i]}`);
  await pg.waitForFunction(() => window.__frames > 8, null, { timeout: 120000 }).catch(e => errs.push('timeout'));
  await pg.screenshot({ path: shots[i + 1] });
}
if (errs.length) console.log('ERRORS:', errs.join('\n'));
await b.close(); srv.close();
