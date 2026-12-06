import * as THREE from 'three';
import { h } from './dom.js';

/** Small self-contained 3D viewer used by the investigations (drag to rotate, wheel/buttons to zoom). */
export class MiniViewer {
  constructor(container, { distance = 7, fov = 40, reducedMotion = false } = {}) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070b10);
    this.camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 100);
    this.dist = distance; this.rotX = -0.35; this.rotY = 0.5;
    this.pivot = new THREE.Group(); this.scene.add(this.pivot);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x302020, 1.4));
    const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(3, 5, 4); this.scene.add(dl);
    const dl2 = new THREE.DirectionalLight(0x9fc0ff, 0.8); dl2.position.set(-4, -2, -3); this.scene.add(dl2);
    this.labelLayer = h('div', { class: 'viewer-labels', 'aria-hidden': 'true' });
    this.labels = [];
    container.append(this.renderer.domElement, this.labelLayer,
      h('div', { class: 'viewer-hint' }, 'Drag to rotate · scroll or +/− to zoom'),
      h('div', { class: 'viewer-tools' },
        h('button', { class: 'icon-btn', 'aria-label': 'Zoom in', onclick: () => { this.dist = Math.max(2, this.dist * 0.85); } }, '+'),
        h('button', { class: 'icon-btn', 'aria-label': 'Zoom out', onclick: () => { this.dist = Math.min(30, this.dist * 1.15); } }, '−'),
        h('button', { class: 'icon-btn', 'aria-label': 'Reset view', onclick: () => { this.rotX = -0.35; this.rotY = 0.5; this.dist = distance; } }, '⟲')));
    const el = this.renderer.domElement;
    el.setAttribute('tabindex', '0'); el.setAttribute('aria-label', 'Rotatable 3D model. Use arrow keys to rotate.');
    let down = false, px = 0, py = 0;
    el.addEventListener('pointerdown', (e) => { down = true; px = e.clientX; py = e.clientY; el.setPointerCapture?.(e.pointerId); });
    el.addEventListener('pointermove', (e) => { if (!down) return; this.rotY += (e.clientX - px) * 0.01; this.rotX = Math.max(-1.4, Math.min(1.4, this.rotX + (e.clientY - py) * 0.01)); px = e.clientX; py = e.clientY; });
    el.addEventListener('pointerup', () => { down = false; });
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.dist = Math.max(2, Math.min(30, this.dist * (e.deltaY > 0 ? 1.08 : 0.92))); }, { passive: false });
    el.addEventListener('keydown', (e) => {
      const k = { ArrowLeft: [0, -0.1], ArrowRight: [0, 0.1], ArrowUp: [-0.1, 0], ArrowDown: [0.1, 0] }[e.key];
      if (k) { e.preventDefault(); this.rotX = Math.max(-1.4, Math.min(1.4, this.rotX + k[0])); this.rotY += k[1]; }
    });
    this.onFrame = null;
    this.last = performance.now(); this.t = 0;
    this.running = true;
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(container);
    this.resize();
    const loop = () => { if (!this.running) return; this.raf = requestAnimationFrame(loop); this.render(); };
    loop();
  }
  resize() {
    const w = Math.max(10, this.container.clientWidth), hgt = Math.max(10, this.container.clientHeight);
    this.renderer.setSize(w, hgt, false); this.camera.aspect = w / hgt; this.camera.updateProjectionMatrix();
  }
  /** label at obj (+offset). With lead = [dx, dy] (px) the label sits away from the point, joined by a leader line. */
  addLabel(text, obj, offset = new THREE.Vector3(), { lead = null, cls = '' } = {}) {
    const el = h('div', { class: 'vlabel ' + cls + (lead ? ' lead' : '') }, text); this.labelLayer.append(el);
    let line = null;
    if (lead) {
      if (!this.svg) { this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.svg.setAttribute('class', 'viewer-leaders'); this.labelLayer.prepend(this.svg); }
      line = document.createElementNS('http://www.w3.org/2000/svg', 'line'); line.setAttribute('class', 'leader ' + cls); this.svg.append(line);
    }
    const L = { el, obj, offset, visible: true, lead, line }; this.labels.push(L); return L;
  }
  clearLabels() { this.labels.forEach(l => { l.el.remove(); if (l.line) l.line.remove(); }); this.labels = []; }
  render() {
    const now = performance.now(); const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.t += dt; const t = this.t;
    if (this.onFrame) this.onFrame(dt, t);
    this.camera.position.set(Math.sin(this.rotY) * Math.cos(this.rotX) * this.dist, -Math.sin(this.rotX) * this.dist, Math.cos(this.rotY) * Math.cos(this.rotX) * this.dist);
    this.camera.lookAt(0, 0, 0);
    this.renderer.render(this.scene, this.camera);
    const w = this.container.clientWidth, hh = this.container.clientHeight, v = new THREE.Vector3();
    this.labels.forEach(L => {
      if (!L.visible || (L.obj && !L.obj.visible && L.obj.parent)) { L.el.style.display = 'none'; if (L.line) L.line.style.display = 'none'; return; }
      if (L.obj) L.obj.getWorldPosition(v); else v.set(0, 0, 0);
      v.add(L.offset).project(this.camera);
      const hide = v.z > 1;
      L.el.style.display = hide ? 'none' : '';
      const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * hh;
      if (L.lead) {
        const lx = x + L.lead[0], ly = y + L.lead[1];
        L.el.style.left = lx + 'px'; L.el.style.top = ly + 'px';
        L.line.style.display = hide ? 'none' : '';
        L.line.setAttribute('x1', x); L.line.setAttribute('y1', y); L.line.setAttribute('x2', lx); L.line.setAttribute('y2', ly);
      } else { L.el.style.left = x + 'px'; L.el.style.top = y + 'px'; }
    });
  }
  dispose() {
    this.running = false; cancelAnimationFrame(this.raf); this.ro.disconnect();
    this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
    this.renderer.dispose();
    try { this.renderer.forceContextLoss(); } catch (e) { /* ignore */ }
    this.renderer.domElement.remove();
  }
}
