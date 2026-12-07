// CSS audit: lists (and with --prune, removes) rules whose every selector names a class or id that appears nowhere in
// src/**/*.js or index.html. Dynamic class names built from a prefix (e.g. 'obj-' + k, 'tr-' + id) are whitelisted below.
import fs from 'fs'; import path from 'path';
const FILE = 'css/style.css';
const DYNAMIC = [/^obj-/, /^tr-(water|glucose|urea|ions|rbc|protein)$/, /^path-dot$/, /^(blood|filtrate)$/];
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const src = walk('src').filter(f => f.endsWith('.js')).map(f => fs.readFileSync(f, 'utf8')).join('\n') + fs.readFileSync('index.html', 'utf8');
const used = new Map();
const isUsed = (n) => { if (used.has(n)) return used.get(n); const r = DYNAMIC.some(d => d.test(n)) || new RegExp('(^|[^\\w-])' + n.replace(/-/g, '\\-') + '($|[^\\w-])').test(src); used.set(n, r); return r; };
const deadSel = (sel) => { const s = sel.replace(/\[[^\]]*\]/g, '').replace(/::?[a-z-]+(\([^)]*\))?/g, ''); const toks = [...s.matchAll(/[.#]([a-zA-Z_][\w-]*)/g)].map(m => m[1]); return toks.some(t => !isUsed(t)); };
let css = fs.readFileSync(FILE, 'utf8');
const removed = [];
function walkCss(text) {
  let out = '', i = 0;
  while (i < text.length) {
    if (text.startsWith('/*', i)) { const j = text.indexOf('*/', i) + 2; out += text.slice(i, j); i = j; continue; }
    const ob = text.indexOf('{', i); if (ob < 0) { out += text.slice(i); break; }
    const cmt = text.indexOf('/*', i); if (cmt >= 0 && cmt < ob) { out += text.slice(i, cmt); i = cmt; continue; }
    let depth = 1, j = ob + 1; while (depth && j < text.length) { if (text[j] === '{') depth++; else if (text[j] === '}') depth--; j++; }
    const pre = text.slice(i, ob), body = text.slice(ob + 1, j - 1);
    const lead = pre.match(/^\s*/)[0], sel = pre.trim();
    if (sel.startsWith('@media') || sel.startsWith('@supports')) {
      const inner = walkCss(body);
      if (inner.trim()) out += lead + sel + ' {' + inner + '}'; else removed.push(sel + ' (now empty)');
    } else if (sel.startsWith('@')) out += text.slice(i, j);
    else {
      const sels = sel.split(',').map(s => s.trim()), keep = sels.filter(s => !deadSel(s));
      if (!keep.length) removed.push(sel);
      else if (keep.length < sels.length) { removed.push(sels.filter(s => deadSel(s)).join(', ') + '  (from a group)'); out += lead + keep.join(', ') + ' {' + body + '}'; }
      else out += text.slice(i, j);
    }
    i = j;
  }
  return out;
}
const res = walkCss(css);
console.log(`${removed.length} rules or selectors reference only unused classes/ids:`); removed.forEach(r => console.log('  ' + r.replace(/\s+/g, ' ').slice(0, 140)));
if (process.argv.includes('--prune')) { fs.writeFileSync(FILE, res.replace(/\n{3,}/g, '\n\n')); console.log('pruned', FILE); }
