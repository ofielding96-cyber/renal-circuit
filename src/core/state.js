// Progress + settings, saved locally in the browser (localStorage). No accounts, no server.
// The namespace is unique to Renal Expedition so it never touches Bloodstream, Digestive or Cellular Expedition saves.
export const NS = 'renalExpedition';
const KEY = NS + '.progress.v1';
const SKEY = NS + '.settings.v1';
export const SETTINGS_KEY = SKEY;

const prefersReduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const DEFAULT_SETTINGS = {
  quality: 'auto', reducedMotion: prefersReduced, mouseLock: false, sensitivity: 1, invertY: false,
  moveSpeed: 4, flightSpeed: 9, audio: false, volume: 0.6, autoNarrate: false,
  largeText: false, dyslexia: false, syllables: false, wordParts: true, showEnrichment: true, highContrast: false,
  lang: 'en-GB', speechRate: 0.95, bioSpeed: 1, tracker: true, trackerView: 'amount', trackerDetail: false, scaleOpen: false, focusMode: false, cinematicSeen: false
};

function freshProgress() {
  return {
    version: 1, name: '', expedition: 'core', pathway: 'higher', created: new Date().toISOString(),
    visited: {}, unlocked: { 0: true }, hotspots: {}, answers: {}, fieldTasks: {},
    observations: {}, predictions: {}, investigations: {}, badges: {}, drawings: {}, comparisons: {}, flags: {},
    lastStop: 0, introSeen: false, path: 'blood'
  };
}

class Emitter {
  constructor() { this.l = {}; }
  on(e, f) { (this.l[e] = this.l[e] || []).push(f); return () => this.off(e, f); }
  off(e, f) { this.l[e] = (this.l[e] || []).filter(x => x !== f); }
  emit(e, ...a) { (this.l[e] || []).forEach(f => { try { f(...a); } catch (err) { console.error(err); } }); }
}

function load(key, fallback) {
  try { const raw = localStorage.getItem(key); if (!raw) return fallback; return { ...fallback, ...JSON.parse(raw) }; }
  catch (e) { return fallback; }
}

export const storageOK = (() => { try { localStorage.setItem(NS + '.__t', '1'); localStorage.removeItem(NS + '.__t'); return true; } catch (e) { return false; } })();

export class Settings extends Emitter {
  constructor() { super(); this.data = load(SKEY, { ...DEFAULT_SETTINGS }); }
  get(k) { return this.data[k]; }
  set(k, v) {
    this.data[k] = v;
    try { localStorage.setItem(SKEY, JSON.stringify(this.data)); } catch (e) { /* storage unavailable */ }
    this.emit('change', k, v);
  }
}

export class Store extends Emitter {
  constructor() {
    super();
    this.data = load(KEY, freshProgress());
    const f = freshProgress();
    for (const k of Object.keys(f)) if (this.data[k] == null) this.data[k] = f[k];
    this._t = null;
  }
  save() {
    clearTimeout(this._t);
    this._t = setTimeout(() => this.flush(), 250);
  }
  flush() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* ignore */ } }
  change(what) { this.save(); this.emit('change', what); }
  reset() { this.data = freshProgress(); this.data.introSeen = true; this.flush(); this.change('reset'); }

  visit(i) { if (!this.data.visited[i]) { this.data.visited[i] = Date.now(); this.data.unlocked[i] = true; this.change('visit'); } }
  unlock(i) { if (!this.data.unlocked[i]) { this.data.unlocked[i] = true; this.change('unlock'); } }
  discover(id) { if (!this.data.hotspots[id]) { this.data.hotspots[id] = Date.now(); this.change('hotspot'); return true; } return false; }
  answer(id) { return this.data.answers[id]; }
  setAnswer(id, rec) { this.data.answers[id] = { ...(this.data.answers[id] || {}), ...rec }; this.change('answer'); }
  setText(bucket, id, text) { this.data[bucket][id] = text; this.save(); }
  flag(k, v = true) { if (this.data.flags[k] !== v) { this.data.flags[k] = v; this.change('flag'); } }
  inv(id) { return this.data.investigations[id] || (this.data.investigations[id] = {}); }
  setInv(id, patch) { this.data.investigations[id] = { ...this.inv(id), ...patch }; this.change('investigation'); }
}
