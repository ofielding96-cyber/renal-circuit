import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

/**
 * Camera controller (adapted from Digestive Expedition).
 *  guided – travel between viewpoints ("stops"); look around with drag or keys while at a stop
 *  free   – move with WASD / arrows inside the current environment (walk at eye height in the
 *           laboratory, fly inside cells); solid structures such as the nucleus are not passable
 * Switching environment is a transition handled by the app (the miniaturisation sequence).
 */
export class Navigator {
  constructor({ camera, world, canvas, settings, stops, hooks }) {
    Object.assign(this, { camera, world, canvas, settings, stops, hooks });
    this.pos = new THREE.Vector3(); this.yaw = 0; this.pitch = 0; this.vel = new THREE.Vector3();
    this.mode = 'guided'; this.stopIndex = 0; this.flight = null; this.keys = new Set();
    this.locked = false; this.dragging = false; this.lastToast = {};
    this.fadeEl = document.getElementById('fade');
    this.bind();
  }

  bind() {
    const typing = () => { const a = document.activeElement; return a && (/INPUT|TEXTAREA|SELECT/.test(a.tagName) || a.isContentEditable); };
    this._kd = (e) => {
      if (typing() || this.hooks.inputBlocked()) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && document.activeElement === this.canvas) e.preventDefault();
      this.keys.add(e.code);
    };
    this._ku = (e) => this.keys.delete(e.code);
    window.addEventListener('keydown', this._kd); window.addEventListener('keyup', this._ku);
    window.addEventListener('blur', () => this.keys.clear());
    let px = 0, py = 0, moved = 0;
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.locked || e.button !== 0) return;
      this.dragging = true; moved = 0; px = e.clientX; py = e.clientY; this.canvas.setPointerCapture?.(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.locked) { this.look(e.movementX, e.movementY); return; }
      if (!this.dragging || this.flight) return;
      const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      this.look(-dx * 1.1, -dy * 1.1);
    });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!this.dragging) return; this.dragging = false;
      if (moved < 5 && !this.hooks.inputBlocked()) {
        const r = this.canvas.getBoundingClientRect();
        const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        const handled = this.hooks.onClick(ndc);
        if (!handled && this.mode === 'free' && this.settings.get('mouseLock')) this.requestLock();
      }
    });
    this.canvas.addEventListener('pointercancel', () => { this.dragging = false; });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === this.canvas; this.hooks.onLockChange(this.locked); });
    document.addEventListener('pointerlockerror', () => this.hooks.toast('Mouse lock is not available here – drag with the mouse to look around instead.', 'info'));
  }
  requestLock() { try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ } }
  exitLock() { if (document.pointerLockElement) document.exitPointerLock(); }

  look(dx, dy) {
    const s = 0.0022 * this.settings.get('sensitivity'), inv = this.settings.get('invertY') ? -1 : 1;
    this.yaw -= dx * s; this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dy * s * inv));
  }
  setLook(dir) { const d = dir.clone().normalize(); this.yaw = Math.atan2(-d.x, -d.z); this.pitch = Math.asin(Math.max(-1, Math.min(1, d.y))); }
  forward() { return new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }
  applyCamera() { this.camera.position.copy(this.pos); this.camera.rotation.order = 'YXZ'; this.camera.rotation.set(this.pitch, this.yaw, 0); }

  vpOf(i) { const st = this.stops[i]; const env = this.world.get(st.env); return env.vps[st.id] || Object.values(env.vps)[0]; }

  /** place the camera at a stop instantly (entering its environment) */
  teleportToStop(i) {
    const st = this.stops[i];
    this.world.enter(st.env);
    const v = this.vpOf(i);
    this.pos.copy(v.pos); this.setLook(v.look.clone().sub(v.pos)); this.vel.set(0, 0, 0);
    this.stopIndex = i; this.flight = null; this.applyCamera();
    const env = this.world.current; if (env.onEnterVp) env.onEnterVp(st.id);
    this.hooks.onArrive(i);
  }

  fadeTo(fn, ms = 380) { const el = this.fadeEl; el.classList.add('on'); setTimeout(() => { fn(); requestAnimationFrame(() => el.classList.remove('on')); }, ms); }

  /** travel to stop i. Same environment: a short flight (or fade with reduced motion). Different environment: app transition. */
  goToStop(i, how = 'auto') {
    if (i < 0 || i >= this.stops.length) return;
    this.exitLock();
    const same = this.world.current && this.stops[i].env === this.world.current.id;
    if (!same) { this.hooks.transition(this.stops[this.stopIndex], this.stops[i], () => this.teleportToStop(i)); return; }
    if (how === 'auto') how = this.settings.get('reducedMotion') ? 'fade' : 'fly';
    if (how === 'fly') {
      const v = this.vpOf(i), from = this.pos.clone(), dist = from.distanceTo(v.pos);
      const speed = (this.settings.get('flightSpeed') || 8) * (this.world.current.speed || 1) * (this.world.current.walk ? 0.35 : 1.6);
      this.flight = { from, to: v.pos.clone(), look: v.look.clone(), t: 0, dur: Math.max(1.2, Math.min(5, dist / speed)), idx: i, y0: this.yaw, p0: this.pitch };
      this.hooks.onFlight(true, this.stops[i]);
    } else this.fadeTo(() => this.teleportToStop(i));
  }
  skipFlight() { if (this.flight) { const i = this.flight.idx; this.flight = null; this.hooks.onFlight(false); this.teleportToStop(i); } }

  setMode(m) { if (m === this.mode) return; this.mode = m; this.vel.set(0, 0, 0); if (this.flight) this.skipFlight(); if (m === 'guided') { this.exitLock(); this.fadeTo(() => this.teleportToStop(this.nearestStop())); } }
  nearestStop() {
    let best = this.stopIndex, bd = Infinity;
    this.stops.forEach((st, i) => { if (st.env !== this.world.current?.id || !this.hooks.isAvailable(i)) return; const d = this.vpOf(i).pos.distanceTo(this.pos); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  resetPosition() { this.fadeTo(() => this.teleportToStop(this.mode === 'free' ? this.nearestStop() : this.stopIndex)); }
  toast(key, msg) { const n = performance.now(); if (this.lastToast[key] && n - this.lastToast[key] < 3500) return; this.lastToast[key] = n; this.hooks.toast(msg, 'info'); }

  update(dt) {
    const k = this.keys;
    if (!this.flight) {
      const ks = 1.6 * dt * (this.settings.get('sensitivity') || 1);
      if (k.has('KeyJ')) this.yaw += ks; if (k.has('KeyL')) this.yaw -= ks;
      if (k.has('KeyI')) this.pitch = Math.min(1.45, this.pitch + ks); if (k.has('KeyK')) this.pitch = Math.max(-1.45, this.pitch - ks);
    }
    if (this.flight) this.updateFlight(dt);
    else if (this.mode === 'free') this.updateFree(dt);
    else {
      const ks = 1.4 * dt;
      if (k.has('ArrowLeft') || k.has('KeyA')) this.yaw += ks; if (k.has('ArrowRight') || k.has('KeyD')) this.yaw -= ks;
      if (k.has('ArrowUp') || k.has('KeyW')) this.pitch = Math.min(1.45, this.pitch + ks); if (k.has('ArrowDown') || k.has('KeyS')) this.pitch = Math.max(-1.45, this.pitch - ks);
    }
    this.applyCamera();
  }

  updateFlight(dt) {
    const f = this.flight; f.t += dt / f.dur; const u = ease(f.t);
    this.pos.copy(f.from).lerp(f.to, u);
    const d = f.look.clone().sub(f.to).normalize(), ty = Math.atan2(-d.x, -d.z), tp = Math.asin(Math.max(-1, Math.min(1, d.y)));
    this.yaw = f.y0 + angDiff(f.y0, ty) * u; this.pitch = f.p0 + (tp - f.p0) * u;
    if (f.t >= 1) { const i = f.idx; this.flight = null; this.hooks.onFlight(false); this.stopIndex = i; const env = this.world.current; if (env.onEnterVp) env.onEnterVp(this.stops[i].id); this.hooks.onArrive(i); }
  }

  updateFree(dt) {
    const k = this.keys, env = this.world.current; if (!env) return;
    const fwd = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const str = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    const vert = env.walk ? 0 : (k.has('KeyR') || k.has('Space') ? 1 : 0) - (k.has('KeyF') || k.has('KeyC') ? 1 : 0);
    const f = this.forward(); if (env.walk) { f.y = 0; f.normalize(); }
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const want = new THREE.Vector3().addScaledVector(f, fwd).addScaledVector(right, str).addScaledVector(UP, vert);
    if (want.lengthSq() > 1) want.normalize();
    let speed = (this.settings.get('moveSpeed') || 4) * (env.walk ? 0.8 : 2.2) * (env.speed || 1);
    if (k.has('ShiftLeft') || k.has('ShiftRight')) speed *= 2;
    want.multiplyScalar(speed);
    this.vel.lerp(want, 1 - Math.exp(-dt * 7));
    if (this.vel.lengthSq() < 1e-6) return;
    const next = this.pos.clone().addScaledVector(this.vel, dt);
    // solid structures (nucleus, benches): slide around them
    for (const s of env.solids) {
      const d = next.clone().sub(s.c); if (env.walk) d.y = 0;
      const l = d.length();
      if (l < s.r) { if (l < 1e-4) d.set(1, 0, 0); d.setLength(s.r); next.copy(s.c).add(d); if (env.walk) next.y = this.pos.y; if (s.msg) this.toast('solid', s.msg); }
    }
    env.bounds(next);
    this.pos.copy(next);
  }
}
