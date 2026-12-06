import * as THREE from 'three';
import { World, QUALITY } from './world/world.js';
import { Settings, Store, SETTINGS_KEY } from './core/state.js';
import { AudioEngine } from './core/audio.js';
import { App } from './app.js';

const $ = (id) => document.getElementById(id);

function showFatal(title, detail, tips = []) {
  const el = $('fatal');
  el.hidden = false;
  el.innerHTML = '';
  const box = document.createElement('div'); box.className = 'fatal-box';
  box.innerHTML = `<h2>${title}</h2><p>${detail}</p>${tips.length ? `<ul>${tips.map(t => `<li>${t}</li>`).join('')}</ul>` : ''}
    <p><button class="btn primary" onclick="location.reload()">Try again</button></p>`;
  el.append(box);
  $('loading').classList.add('done');
}

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

function pickQuality(setting, renderer) {
  if (setting === 'high' || setting === 'low') return setting;
  const gl = renderer.getContext();
  const cores = navigator.hardwareConcurrency || 4;
  const mobile = /Mobi|Android|iPad|iPhone/i.test(navigator.userAgent);
  let weak = mobile || cores <= 2 || renderer.capabilities.maxTextureSize < 8192;
  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    if (/SwiftShader|llvmpipe|Software|Basic Render/i.test(name)) weak = true;
  } catch (e) { /* ignore */ }
  return weak ? 'low' : 'high';
}

async function boot() {
  const fill = $('load-fill'), msg = $('load-msg');
  const progress = (p, m) => { fill.style.width = Math.round(p * 100) + '%'; if (m) msg.textContent = m; };

  window.addEventListener('error', (e) => {
    if (!booted) showFatal('Something went wrong while starting the expedition', `Error: ${String(e.message || e.error || 'unknown')}`, ['Reload the page.', 'Try a different up-to-date browser (Chrome, Edge, Firefox or Safari).']);
    else console.error(e.error || e.message);
  });

  if (location.protocol === 'file:') {
    // Works from a file, but warn that some browsers restrict features (e.g. downloads) offline.
    console.info('Running from a local file.');
  }
  if (!webglAvailable()) {
    showFatal('3D graphics (WebGL) are not available',
      'This expedition needs WebGL, which lets the browser draw 3D graphics. Your browser or device has it switched off or does not support it.',
      ['Use an up-to-date version of Chrome, Edge, Firefox or Safari.', 'In Chrome/Edge, check Settings → System → “Use graphics acceleration when available” is switched on.', 'Ask your IT technician whether hardware acceleration is disabled on school computers.']);
    return;
  }

  const settings = new Settings();
  const store = new Store();
  progress(0.02, 'Preparing the body model…');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: false, powerPreference: 'high-performance' });
  } catch (e) {
    showFatal('Could not start 3D graphics', 'The browser refused to create a WebGL context. This can happen if the graphics driver is blocked or too many 3D pages are open.', ['Close other tabs that use 3D graphics and reload.', 'Restart the browser.', 'Try another browser.']);
    return;
  }
  const qualityName = pickQuality(settings.get('quality'), renderer);
  const Q = QUALITY[qualityName];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.pixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Neutral tone mapping keeps biological colours true to hue (no bloom, no glare).
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.03, 400);
  scene.add(camera);

  const world = new World(scene, camera, renderer, qualityName);
  world.renderScale = renderer.getPixelRatio();
  try {
    await world.build(progress);
  } catch (e) {
    console.error(e);
    showFatal('The 3D environment could not be built', `Details: ${String(e && e.message || e)}`, ['Try the Low graphics setting: add <code>?quality=low</code> to the address and reload.', 'Reload the page.']);
    return;
  }

  progress(0.96, 'Opening the field journal…');
  const audio = new AudioEngine(settings);
  const app = new App({ renderer, scene, camera, world, settings, store, audio });
  app.init();
  window.__expedition = app; // handy for teachers / debugging in the console

  const resize = () => {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    showFatal('The graphics card stopped responding', 'The browser lost the 3D graphics context (this sometimes happens on busy or older computers). Your progress has been saved.', ['Select “Try again” to reload.', 'If it keeps happening, choose Low graphics quality in Settings.']);
  });

  let last = performance.now();
  let time = 0;
  const loop = () => {
    requestAnimationFrame(loop);
    const now = performance.now(); const dt = Math.min(0.05, (now - last) / 1000); last = now;
    time += dt;
    try {
      if (!app.suspended) {
        app.frame(dt, time);
        renderer.render(scene, camera);
      }
    } catch (e) {
      if (!loop.errShown) { loop.errShown = true; console.error(e); }
    }
  };
  progress(1, 'Ready.');
  booted = true;
  $('app').removeAttribute('aria-hidden');
  setTimeout(() => $('loading').classList.add('done'), 150);
  setTimeout(() => $('loading').remove(), 900);
  loop();
}

let booted = false;
// URL override for teachers: ?quality=low|high
try {
  const q = new URLSearchParams(location.search).get('quality');
  if (q === 'low' || q === 'high') localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'), quality: q }));
} catch (e) { /* ignore */ }

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
