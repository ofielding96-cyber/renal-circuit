import * as THREE from 'three';
import { h } from './dom.js';
import { HOTSPOTS } from '../content/hotspots.js';
import { STOPS } from '../content/stops.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _dir = new THREE.Vector3();
const MAX_LABELS = 4, DOT = 26, DOT_SMALL = 16;
const ENV_OF = Object.fromEntries(STOPS.map(s => [s.id, s.env]));

/**
 * Screen-space hotspot markers (real, focusable HTML buttons) anchored to 3D positions, plus a soft beacon in the scene.
 * Adapted from Digestive Expedition: markers are created per environment the first time it is entered; hidden structures
 * are culled with a raycast against opaque geometry (translucent membranes do not hide markers); distance bands are
 * relative to each environment's size; labels are placed so they never overlap each other or the fixed UI.
 */
export class HotspotLayer {
  constructor({ world, camera, layerEl, store, glowTex, onOpen }) {
    Object.assign(this, { world, camera, layer: layerEl, store, glowTex, onOpen });
    this.items = []; this.builtEnvs = new Set(); this.frame = 0; this.target = null; this.locked = false;
    this.idFilter = null; this.enrich = true;
    this.ray = new THREE.Raycaster();
  }
  setLocked(v) { this.locked = v; }

  ensureEnv(env) {
    if (!env || this.builtEnvs.has(env.id)) return;
    this.builtEnvs.add(env.id);
    HOTSPOTS.filter(d => ENV_OF[d.stop] === env.id).forEach(def => {
      const a = env.anchors[def.anchor];
      if (!a) { console.warn('Missing anchor', def.id, def.anchor); return; }
      const pos = a; // live reference: environments may move an anchor (e.g. the plant membrane during plasmolysis)
      const label = h('span', { class: 'hs-label' }, h('span', { class: 'hs-state', 'aria-hidden': 'true' }), def.title);
      const btn = h('button', { class: 'hs', type: 'button', 'aria-label': `Investigate: ${def.title}`, title: def.title }, h('span', { class: 'hs-dot', 'aria-hidden': 'true' }), label);
      btn.addEventListener('click', (e) => { e.stopPropagation(); this.onOpen(def); });
      btn.hidden = true; this.layer.append(btn);
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: 0x6ff3e0, transparent: true, depthWrite: false, opacity: 0.45 }));
      spr.position.copy(pos); spr.userData.noPick = true; env.group.add(spr);
      this.items.push({ def, env: env.id, pos, btn, label, spr, visible: false, los: true, phase: Math.random() * 6, lw: 0 });
    });
  }

  blockedRects() {
    const out = [];
    for (const id of ['panel-left', 'navbar', 'card', 'scale-hud', 'env-ctrl', 'topbar']) {
      const el = document.getElementById(id);
      if (!el || el.hidden || el.offsetParent === null) continue;
      if (el.classList.contains('collapsed')) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) out.push({ x0: r.left - 6, y0: r.top - 6, x1: r.right + 6, y1: r.bottom + 6 });
    }
    return out;
  }

  /** a marker is hidden if an opaque object lies between the camera and the anchor */
  occluded(it, env, dist) {
    _dir.copy(it.pos).sub(this.camera.position).normalize();
    this.ray.set(this.camera.position, _dir); this.ray.far = dist * 0.92;
    const hits = this.ray.intersectObjects(env.pickables, false);
    for (const hit of hits) {
      const o = hit.object, m = o.material;
      if (!o.visible || (m && (m.transparent && m.opacity < 0.9))) continue;
      let vis = true; for (let p = o; p; p = p.parent) if (!p.visible) { vis = false; break; }
      if (!vis) continue;
      if (m && m.clippingPlanes && m.clippingPlanes.some(pl => pl.distanceToPoint(hit.point) < 0)) continue;
      return true;
    }
    return false;
  }

  update(time) {
    const env = this.world.current; if (!env) return null;
    this.ensureEnv(env);
    const cam = this.camera, W = window.innerWidth, H = window.innerHeight;
    cam.getWorldDirection(_w); this.frame++;
    if (this.frame % 30 === 1 || !this._blocked || time - (this._blockedT ?? -1) > 0.25) { this._blocked = this.blockedRects(); this._blockedT = time; }
    const blocked = this._blocked, safe = { x0: 14, y0: 66, x1: W - 14, y1: H - 14 };
    const range = env.hsRange || (env.walk ? 9 : 70), near = range * 0.45, mid = range * 0.75;
    const cands = [];
    this.items.forEach((it, idx) => {
      if (it.env !== env.id) { if (!it.btn.hidden) this.hide(it); return; }
      const found = !!this.store.data.hotspots[it.def.id];
      const inScope = (!this.idFilter || this.idFilter.has(it.def.id)) && (this.enrich || !it.def.enrich);
      it.spr.material.color.setHex(found ? 0x8fb8d8 : 0x6ff3e0);
      const sc = env.walk ? 0.12 : range / 60;
      it.spr.scale.setScalar(((found ? 0.4 : 0.65) + Math.sin(time * 3 + it.phase) * 0.08) * sc);
      it.spr.visible = inScope; it.spr.position.copy(it.pos);
      const dist = it.pos.distanceTo(cam.position);
      let vis = inScope && dist < range && _v.copy(it.pos).sub(cam.position).dot(_w) > 0;
      if (vis && (idx + this.frame) % 10 === 0) it.los = !this.occluded(it, env, dist);
      vis = vis && it.los;
      if (!vis) return this.hide(it);
      _v.copy(it.pos).project(cam);
      if (_v.z > 1) return this.hide(it);
      const x = (_v.x * 0.5 + 0.5) * W, y = (-_v.y * 0.5 + 0.5) * H;
      if (x < safe.x0 || x > safe.x1 || y < safe.y0 || y > safe.y1) return this.hide(it);
      if (blocked.some(r => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1)) return this.hide(it);
      const sd = Math.hypot(x - W / 2, y - H / 2);
      cands.push({ it, x, y, dist, found, sd, pr: dist / range * 60 + (found ? 8 : 0) + sd * 0.004 });
    });
    cands.sort((a, b) => a.pr - b.pr);
    let best = null, bestD = Infinity;
    cands.forEach(c => { if (c.sd < 90 && c.dist < mid && c.sd < bestD) { bestD = c.sd; best = c.it; } });
    const placed = [];
    const overlaps = (r) => placed.some(p => r.x0 < p.x1 && r.x1 > p.x0 && r.y0 < p.y1 && r.y1 > p.y0)
      || blocked.some(p => r.x0 < p.x1 && r.x1 > p.x0 && r.y0 < p.y1 && r.y1 > p.y0)
      || r.x0 < safe.x0 || r.x1 > safe.x1 || r.y0 < safe.y0 || r.y1 > safe.y1;
    const kept = [];
    for (const c of cands) {
      const it = c.it;
      c.band = c.dist < near ? 'near' : c.dist < mid ? 'mid' : 'far';
      c.ds = c.band === 'far' ? DOT_SMALL : DOT;
      const hr = c.band === 'far' ? c.ds / 2 + 3 : 20;
      const dotR = { x0: c.x - hr, y0: c.y - hr, x1: c.x + hr, y1: c.y + hr };
      const hit = (p) => dotR.x0 < p.x1 && dotR.x1 > p.x0 && dotR.y0 < p.y1 && dotR.y1 > p.y0;
      if (placed.some(hit) || blocked.some(hit)) { this.hide(it); continue; }
      placed.push(dotR); kept.push(c);
      it.btn.hidden = false; it.visible = true;
      it.btn.style.transform = `translate(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px)`;
      it.btn.classList.toggle('found', c.found);
      it.btn.classList.toggle('far', c.band === 'far');
    }
    let labels = 0;
    for (const c of kept) {
      const it = c.it, ds = c.ds;
      const wantLabel = (c.band !== 'far' || it === best) && labels < MAX_LABELS;
      let side = null;
      if (wantLabel) {
        if (!it.lw) it.lw = it.label.offsetWidth || (it.def.title.length * 7.5 + 40);
        const lw = it.lw, lh = 26;
        const opts = [['r', c.x + ds / 2 + 6, c.y - lh / 2], ['l', c.x - ds / 2 - 6 - lw, c.y - lh / 2], ['t', c.x - lw / 2, c.y - ds / 2 - 6 - lh], ['b', c.x - lw / 2, c.y + ds / 2 + 6]];
        for (const [s, lx, ly] of opts) { const r = { x0: lx, y0: ly, x1: lx + lw, y1: ly + lh }; if (!overlaps(r)) { side = s; placed.push(r); labels++; break; } }
      }
      if (it.btn.dataset.side !== (side || '')) it.btn.dataset.side = side || '';
      it.btn.classList.toggle('labelled', !!side);
    }
    this.items.forEach(it => it.btn.classList.toggle('targeted', it === best && this.locked));
    this.target = best;
    return best;
  }
  hide(it) { if (!it.btn.hidden) it.btn.hidden = true; it.visible = false; }
  openTarget() { if (this.target) this.onOpen(this.target.def); }
}
