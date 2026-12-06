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
