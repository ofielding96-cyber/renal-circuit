import * as THREE from 'three';
import { rng } from './noise.js';

// Procedural canvas textures. Everything is generated in the browser: no image downloads.
function canvas(w, hgt = w) { const c = document.createElement('canvas'); c.width = w; c.height = hgt; return c; }
function finish(c, repeat = true, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Soft round sprite for glows and particles. */
export function glowTexture(size = 64) {
  const c = canvas(size), ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  return finish(c, false);
}

/** Laboratory floor: large pale vinyl tiles with faint speckle. */
export function floorTexture(size = 512) {
  const c = canvas(size), ctx = c.getContext('2d'), r = rng(7);
  ctx.fillStyle = '#9aa7b1'; ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i++) { const v = 130 + r() * 60; ctx.fillStyle = `rgba(${v},${v + 6},${v + 10},0.35)`; ctx.fillRect(r() * size, r() * size, 2, 2); }
  ctx.strokeStyle = 'rgba(40,50,60,0.45)'; ctx.lineWidth = 3;
  for (let i = 0; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * size / 2, 0); ctx.lineTo(i * size / 2, size); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i * size / 2); ctx.lineTo(size, i * size / 2); ctx.stroke(); }
  return finish(c);
}

/** Plain painted wall with subtle variation. */
export function wallTexture(size = 256) {
  const c = canvas(size), ctx = c.getContext('2d'), r = rng(11);
  ctx.fillStyle = '#c9d3da'; ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i++) { ctx.fillStyle = `rgba(255,255,255,${0.05 * r()})`; ctx.fillRect(r() * size, r() * size, 3, 3); }
  return finish(c);
}

/** Cellulose cell wall: layered criss-crossing microfibrils (stylised, enlarged). Greyscale, multiplied by the wall colour. */
export function celluloseTexture(size = 256) {
  const c = canvas(size), ctx = c.getContext('2d'), r = rng(23);
  ctx.fillStyle = '#d8d8d8'; ctx.fillRect(0, 0, size, size);
  for (let layer = 0; layer < 3; layer++) {
    const a = [0.35, -0.6, 1.2][layer];
    ctx.strokeStyle = `rgba(110,110,110,${0.22 + 0.08 * layer})`; ctx.lineWidth = 1.4;
    for (let i = -size; i < size * 2; i += 6 + r() * 5) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + Math.tan(a) * size, size); ctx.stroke();
    }
  }
  // tile seam fix: blur by redrawing shifted copies
  ctx.globalAlpha = 0.5; ctx.drawImage(c, size / 2, 0); ctx.drawImage(c, -size / 2, 0); ctx.globalAlpha = 1;
  return finish(c);
}

/** Striated muscle: alternating dark A-bands and light I-bands (along u). */
export function striationTexture(size = 256) {
  const c = canvas(size, 64), ctx = c.getContext('2d');
  for (let x = 0; x < size; x++) {
    const u = (x / size) * 8 % 1; // 8 sarcomeres per tile
    const dark = u > 0.25 && u < 0.75 ? 1 : 0, zline = Math.abs(u) < 0.03 || Math.abs(u - 1) < 0.03 ? 1 : 0;
    const g = 210 - dark * 85 - zline * 120 + (Math.abs(u - 0.5) < 0.04 ? 30 : 0);
    ctx.fillStyle = `rgb(${g},${g},${g})`; ctx.fillRect(x, 0, 1, 64);
  }
  return finish(c);
}

/** Text sign (station names). Returns a texture with a dark navy panel and teal accent. */
export function signTexture(title, sub = '', icon = '', w = 512, hgt = 160) {
  const c = canvas(w, hgt), ctx = c.getContext('2d');
  ctx.fillStyle = '#0d1824'; ctx.fillRect(0, 0, w, hgt);
  ctx.fillStyle = '#4fd1c5'; ctx.fillRect(0, 0, 10, hgt);
  ctx.strokeStyle = '#2b4258'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, w - 4, hgt - 4);
  ctx.fillStyle = '#eef3f7'; ctx.font = 'bold 46px "Segoe UI", Arial, sans-serif'; ctx.textBaseline = 'middle';
  ctx.fillText((icon ? icon + '  ' : '') + title, 34, sub ? hgt * 0.38 : hgt / 2, w - 50);
  if (sub) { ctx.fillStyle = '#a9bccd'; ctx.font = '28px "Segoe UI", Arial, sans-serif'; ctx.fillText(sub, 34, hgt * 0.74, w - 50); }
  return finish(c, false);
}

/** Agar / soil / generic speckle */
export function speckleTexture(base = '#c8b27a', dots = 'rgba(90,70,40,0.35)', size = 256, n = 1500, seed = 3) {
  const c = canvas(size), ctx = c.getContext('2d'), r = rng(seed);
  ctx.fillStyle = base; ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < n; i++) { ctx.fillStyle = dots; const s = 1 + r() * 3; ctx.fillRect(r() * size, r() * size, s, s); }
  return finish(c);
}

/** Wood grain for benches */
export function woodTexture(size = 256) {
  const c = canvas(size), ctx = c.getContext('2d'), r = rng(5);
  ctx.fillStyle = '#3a4652'; ctx.fillRect(0, 0, size, size); // dark resin lab bench top
  for (let i = 0; i < 300; i++) { ctx.fillStyle = `rgba(255,255,255,${0.02 + 0.02 * r()})`; ctx.fillRect(r() * size, r() * size, 6 + r() * 30, 1); }
  return finish(c);
}

/**
 * Tileable sheet of cells (V1.1): a Worley/Voronoi pattern gives polygonal cells with darker boundaries and an optional
 * nucleus in each cell. Returns { map, bump } – a colour texture and a matching height texture (cell bodies raised,
 * boundaries sunk) – so tubule walls, capsule walls and tissue read as living epithelium rather than flat plastic.
 * cells = cells across the tile; elong > 1 stretches cells along u (e.g. squamous / cuboidal look).
 */
const _sheetCache = new Map();
export function cellSheetTexture({ base = '#d9b48c', edge = '#8a5a3c', nucleus = '#6b4a7a', cells = 8, size = 256, seed = 4, nuclei = true, elong = 1, jitter = 0.8, edgeW = 0.09, tone = 0.12 } = {}) {
  const key = JSON.stringify(arguments[0] || {});
  if (_sheetCache.has(key)) return _sheetCache.get(key);
  const r = rng(seed), n = cells, pts = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pts.push([(i + 0.5 + (r() - 0.5) * jitter) / n, (j + 0.5 + (r() - 0.5) * jitter) / n, r()]);
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const B = hex(base), E = hex(edge), N = hex(nucleus);
  const c = canvas(size), cb = canvas(size), ctx = c.getContext('2d'), bx = cb.getContext('2d');
  const img = ctx.createImageData(size, size), bimg = bx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size; let d1 = 9, d2 = 9, best = null, bdx = 0, bdy = 0;
    const cx = Math.floor(u * n), cy = Math.floor(v * n);
    for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
      const gx = (cx + ox + n) % n, gy = (cy + oy + n) % n, p = pts[gy * n + gx];
      let dx = (p[0] + (cx + ox - gx) / n) - u; const dy = (p[1] + (cy + oy - gy) / n) - v;
      dx /= elong; const d = Math.sqrt(dx * dx + dy * dy) * n;
      if (d < d1) { d2 = d1; d1 = d; best = p; bdx = dx; bdy = dy; } else if (d < d2) d2 = d;
    }
    const e = Math.min(1, (d2 - d1) / (edgeW * 2)); // 0 at the boundary
    const shade = 1 - tone + tone * 2 * best[2];
    let col = B.map(k => k * shade);
    const nd = Math.sqrt(bdx * bdx + bdy * bdy) * n;
    let hgt = 0.35 + 0.55 * Math.min(1, d2 - d1 + 0.2);
    if (nuclei && nd < 0.2) { const k = Math.min(1, (0.2 - nd) / 0.05); col = col.map((c0, i) => c0 * (1 - k * 0.8) + N[i] * k * 0.8); hgt += 0.12 * k; }
    col = col.map((c0, i) => c0 * e + E[i] * (1 - e));
    hgt *= 0.4 + 0.6 * e;
    const o = (y * size + x) * 4;
    img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
    const hv = Math.max(0, Math.min(255, hgt * 255)); bimg.data[o] = bimg.data[o + 1] = bimg.data[o + 2] = hv; bimg.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0); bx.putImageData(bimg, 0, 0);
  const res = { map: finish(c), bump: finish(cb, true, false) };
  _sheetCache.set(key, res);
  return res;
}
/** a texture's repeat as a new clone (so one generated canvas can be tiled differently on different meshes) */
export function tiled(tex, ru, rv) { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(ru, rv); return t; }

/**
 * V1.2: vessel lining (endothelium) adapted from the Bloodstream expedition's lining texture: flattened cells elongated
 * along the flow (u), thin darker borders and only faint, pale nuclei – clearly different from the cuboidal tubule
 * linings. Tileable. Returns { map, bump }. gx = cells along the vessel per repeat, gy = cells around.
 */
const _liningCache = new Map();
export function liningTexture({ tint = '#cf6f7a', gx = 6, gy = 8, size = 256, seed = 77 } = {}) {
  const key = [tint, gx, gy, size, seed].join('|');
  if (_liningCache.has(key)) return _liningCache.get(key);
  const c = canvas(size), ctx = c.getContext('2d'), img = ctx.createImageData(size, size), d = img.data;
  const b = canvas(size), bctx = b.getContext('2d'), bimg = bctx.createImageData(size, size), bd = bimg.data;
  const rand = rng(seed), pts = [];
  for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) pts.push([(i + 0.15 + 0.7 * rand()) / gx, (j + 0.15 + 0.7 * rand()) / gy]);
  const col = new THREE.Color(tint), sx = gy / gx * 0.45; // anisotropy: cells long along u
  for (let y = 0; y < size; y++) {
    const v = y / size, cj = Math.floor(v * gy);
    for (let x = 0; x < size; x++) {
      const u = x / size, ci = Math.floor(u * gx);
      let f1 = 9, f2 = 9;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const p = pts[((cj + dj + gy) % gy) * gx + ((ci + di + gx) % gx)];
        let dx = p[0] - u, dy = p[1] - v; dx -= Math.round(dx); dy -= Math.round(dy);
        const dd = Math.hypot(dx * sx * gx, dy * gy);
        if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd;
      }
      const edge = Math.min(1, (f2 - f1) / 0.09), nucleus = Math.max(0, 1 - f1 / 0.16);
      const fibre = 0.5 + 0.5 * Math.sin((v * gy * 5 + Math.sin(u * Math.PI * 4) * 0.6) * Math.PI * 2);
      const g = (178 + 52 * edge + 14 * nucleus - 6 * fibre) / 230, o = (y * size + x) * 4;
      d[o] = Math.min(255, col.r * 255 * g * (1 - 0.06 * nucleus)); d[o + 1] = Math.min(255, col.g * 255 * g); d[o + 2] = Math.min(255, col.b * 255 * g * (1 + 0.1 * nucleus)); d[o + 3] = 255;
      const bb = 120 + 100 * edge + 30 * nucleus; bd[o] = bd[o + 1] = bd[o + 2] = bb; bd[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0); bctx.putImageData(bimg, 0, 0);
  const mk = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const out = { map: mk(c, true), bump: mk(b, false) }; _liningCache.set(key, out); return out;
}
