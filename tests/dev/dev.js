// Developer harness: renders one environment from a viewpoint for visual checks.  dev.html?env=animal&vp=a_in
import * as THREE from 'three';
import { World } from '../../src/world/world.js';
const P = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true });
renderer.setSize(innerWidth, innerHeight, false); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.03, 400); scene.add(camera);
const world = new World(scene, camera, renderer, P.get('q') || 'high');
const env = world.enter(P.get('env') || 'lab');
const v = env.vps[P.get('vp')] || Object.values(env.vps)[0];
if (v) { camera.position.copy(v.pos); camera.lookAt(v.look); }
if (env.onEnterVp) env.onEnterVp(P.get('vp'));
for (const [k, val] of P) if (k.startsWith('set_')) env.set(k.slice(4), JSON.parse(val));
let t = 0; const loop = () => { requestAnimationFrame(loop); t += 1 / 60; world.update(1 / 60, t); renderer.render(scene, camera); window.__frames = (window.__frames || 0) + 1; };
loop();
