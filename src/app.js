import { ScaleHud, LEVELS, openInspector } from './ui/scale.js';
import { FieldTasks } from './ui/fieldtasks.js';
import { EnvControls } from './ui/envctrl.js';
import { Tracker } from './ui/tracker.js';
import { EXPEDITIONS, expeditionOf, LENGTHS, MISSIONS } from './content/expeditions.js';
import { h, openModal, modalOpen, toast } from './ui/dom.js';
import { STOPS, CHECKPOINTS, checkpointOf, CINEMATIC } from './content/stops.js';
import { HOTSPOTS } from './content/hotspots.js';
import { CHALLENGES } from './content/questions.js';
import { VOCAB } from './content/vocab.js';
import { Navigator } from './nav/navigator.js';
import { HotspotLayer } from './ui/hotspots.js';
import { renderQuestion } from './ui/quiz.js';
import { openJournal } from './ui/journal.js';
import { openInvestigation, openInvestigationMenu } from './ui/investigations.js';
import { openWaterBalance, openOsmosisCells } from './ui/bodywater.js';
import { openCertificate } from './ui/report.js';
import { computeProgress, evaluateBadges, checkpointStatus, BADGES, challengeDone, certificateReady, INV_NAMES } from './core/progress.js';
import { storageOK } from './core/state.js';
import { PATHWAYS, PATHWAY_IDS, pathwayOf, HOTSPOT_CLASS, CLS } from './content/curriculum.js';
import { t, setLang } from './i18n/strings.js';

const ENV_INFO = {
  body: ['The human body', 'Whole body · urinary system and liver'],
  molecules: ['Inside a liver cell', 'Molecules · making urea (HT)'],
  kidney: ['The kidney', 'Organ · cut open'],
  nephron: ['A nephron', 'Tissue · one filtering unit'],
  glomerulus: ['The glomerulus', 'Filtration'],
  pct: ['The kidney tubule', 'Selective reabsorption'],
  loop: ['The medulla', 'Loop of Henle and tubules'],
  duct: ['The collecting duct', 'Water balance · ADH (HT)'],
  clinic: ['Kidney treatment clinic', 'Human scale · dialysis and transplant'],
  dialyser: ['Inside a dialyser', 'Dialysis membrane']
};
// per checkpoint: activities and specimen inspector presets offered in the panel
const CP_TOOLS = {
  cp_body: [['waterBalance', 'Water balance board'], ['osmosisCells', 'Body cells and osmosis']],
  cp_filter: [['inv:filter', INV_NAMES.filter], ['datalab', INV_NAMES.datalab]],
  cp_reabs: [['inv:reabs', INV_NAMES.reabs]],
  cp_adh: [['inv:adh', INV_NAMES.adh], ['homeostasis', INV_NAMES.homeostasis]],
  cp_urine: [['inv:data', INV_NAMES.data]],
  cp_treat: [['inv:dialysis', INV_NAMES.dialysis], ['treatment', INV_NAMES.treatment]]
};
const SPEC_STOPS = { cp_kidney: ['kidney', 'glomerulus', 'rbc'], cp_filter: ['rbc', 'albumin', 'glucose'], cp_reabs: ['cell', 'rbc', 'glucose'], cp_adh: ['cell', 'aquaporin', 'urea'] };
const LEVEL_ORDER = ['room', 'body', 'organ', 'tissue', 'cell', 'molecular'];

export class App {
  constructor({ renderer, scene, camera, world, settings, store, audio }) {
    Object.assign(this, { renderer, scene, camera, world, settings, store, audio });
    this.cardDef = null; this.fpsSamples = []; this.lowFpsWarned = false; this.transitioning = false; this.cine = null;
  }

  init() {
    const s = this.settings, store = this.store;
    setLang(s.get('lang') || 'en-GB');
    this.applyDisplaySettings();
    this.nav = new Navigator({
      camera: this.camera, world: this.world, canvas: this.renderer.domElement, settings: s, stops: STOPS,
      hooks: {
        inputBlocked: () => modalOpen() || this.transitioning || !!this.cine,
        onLockChange: (locked) => this.onLockChange(locked),
        toast: (m, k) => toast(m, k),
        onArrive: (i) => this.onArrive(i),
        onFlight: (on, st) => this.onFlight(on, st),
        onClick: (ndc) => this.onSceneClick(ndc),
        transition: (from, to, done) => this.miniaturise(from, to, done),
        isAvailable: () => true
      }
    });
    this.hotspots = new HotspotLayer({ world: this.world, camera: this.camera, layerEl: document.getElementById('hotspot-layer'), store, glowTex: this.world.glow, onOpen: (d) => this.openCard(d) });
    this.fieldTasks = new FieldTasks(this);
    this.scaleHud = new ScaleHud(this);
    this.envCtrl = new EnvControls(this);
    this.tracker = new Tracker(this);
    this.bindTopbar();
    this.bindKeys();
    store.on('change', () => this.onStoreChange());
    s.on('change', (k, v) => this.onSetting(k, v));
    this.applyUrl();
    let start = Math.min(STOPS.length - 1, store.data.lastStop || 0);
    if (this.urlStop != null) start = this.urlStop;
    this.nav.teleportToStop(start);
    this.currentStop = start;
    this.applyExpedition(false);
    this.applyEnrichment();
    this.renderNavbar(); this.renderPanel(); this.updateProgress();
    if (!storageOK) toast('Your browser is blocking local storage, so progress will not be saved after you close this page. Use “Export report” in the journal to keep your work.', 'warn', 9000);
    if (!store.data.introSeen || this.urlMission) this.openIntro();
  }

  /** ?mission=<id> starts a topic mission or length; ?pathway=foundation|higher|advanced; ?stop=<id> starts at a location */
  applyUrl() {
    try {
      const p = new URLSearchParams(location.search);
      const m = p.get('mission');
      if (m && EXPEDITIONS[m]) { this.store.data.expedition = m; this.store.save(); this.urlMission = m; }
      const pw = p.get('pathway'); if (pw && PATHWAYS[pw]) { this.store.data.pathway = pw; this.store.save(); }
      const st = p.get('stop'), i = STOPS.findIndex(x => x.id === st);
      if (i >= 0) this.urlStop = i;
      else if (this.urlMission) { const ex = EXPEDITIONS[m]; if (ex.stops) this.urlStop = STOPS.findIndex(x => x.id === ex.stops[0]); }
      if (p.get('intro') === '0') { this.store.data.introSeen = true; this.urlMission = null; }
    } catch (e) { /* ignore */ }
  }

  currentStopDef() { return STOPS[this.currentStop ?? this.nav.stopIndex]; }
  expedition() { return expeditionOf(this.store.data); }

  // ---------- events ----------
  onArrive(i) {
    const store = this.store, st = STOPS[i];
    store.visit(i); store.data.lastStop = i;
    if (st.path && store.data.path !== st.path) store.data.path = st.path;
    store.save();
    this.currentStop = i;
    this.renderNavbar(); this.renderPanel();
    this.envCtrl.mount(this.world.current, st.id);
  }
  onFlight(on, st) { this.flying = on; this.flightTarget = st; this.renderNavbar(); }
  onLockChange(locked) {
    document.getElementById('crosshair').hidden = !locked;
    this.hotspots.setLocked(locked);
    if (!locked) document.getElementById('interact-prompt').hidden = true;
    this.renderNavbar();
  }
  onStoreChange() {
    this.updateProgress();
    const fresh = evaluateBadges(this.store);
    fresh.forEach(b => toast(h('span', {}, h('strong', {}, `Badge earned: ${b.name}`), h('br'), b.desc), 'badge', 6500));
    clearTimeout(this._rp); this._rp = setTimeout(() => { if (!this.panelBusy()) this.renderPanel(); }, 60);
  }
  panelBusy() { const p = document.getElementById('panel-left'), a = document.activeElement; return p && a && p.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName); }
  onSetting(k, v) {
    if (['reducedMotion', 'largeText', 'dyslexia', 'highContrast'].includes(k)) this.applyDisplaySettings();
    if (k === 'showEnrichment') this.applyEnrichment();
    if (k === 'volume') this.audio.setVolume(v);
    if (k === 'lang') setLang(v);
    if (k === 'mouseLock' || k === 'moveSpeed') this.renderNavbar();
  }
  applyDisplaySettings() {
    const r = document.documentElement, s = this.settings;
    r.classList.toggle('large-text', !!s.get('largeText'));
    r.classList.toggle('dyslexia', !!s.get('dyslexia'));
    r.classList.toggle('reduce-motion', !!s.get('reducedMotion'));
    r.classList.toggle('high-contrast', !!s.get('highContrast'));
  }
  /** Beyond-GCSE hotspots (and the loop's salt-gradient overlay offer) can be hidden */
  applyEnrichment() { this.hotspots.enrich = !!this.settings.get('showEnrichment'); }

  /** click in the 3D view: structure identification for field tasks */
  onSceneClick(ndc) {
    if (this.transitioning || this.cine) return true;
    const hit = this.world.pick(ndc);
    if (!hit || !hit.id) return false;
    const advanced = this.fieldTasks.onPick(hit.id);
    const stop = this.currentStopDef().id;
    const low = hit.id.toLowerCase();
    const hs = HOTSPOTS.find(x => x.stop === stop && x.vocab.some(v => low.startsWith(v.toLowerCase()) || v.toLowerCase() === low) && (!this.hotspots.idFilter || this.hotspots.idFilter.has(x.id)));
    const name = hit.id[0].toUpperCase() + hit.id.slice(1);
    const def = VOCAB[low] || VOCAB[Object.keys(VOCAB).find(k => low.startsWith(k.toLowerCase())) || ''];
    toast(h('span', {}, h('strong', {}, name), advanced ? ' – found ✓' : '', def ? h('span', { class: 'small' }, ' · ', def) : null,
      hs ? h('button', { class: 'btn small', style: { marginLeft: '8px' }, onclick: () => this.openCard(hs) }, 'Learn more') : null), 'info', 4000);
    return true;
  }

  // ---------- travel ----------
  travelTo(i) {
    // V1.1: a request made during a scene transition is remembered (the latest wins) and carried out when it ends,
    // instead of being silently dropped
    if (this.transitioning) { this.pendingTravel = i; return; }
    this.closeCard();
    if (this.nav.mode === 'guided' && STOPS[i].env === this.world.current?.id && !this.nav.flight) this.nav.goToStop(i, 'auto');
    else this.nav.goToStop(i, 'fade');
  }
  travelToId(id) { const i = STOPS.findIndex(s => s.id === id); if (i >= 0) this.travelTo(i); }
  goOverview() { this.travelToId('b_whole'); }
  /** jump to the same place on the other pathway (blood ⇄ filtrate) */
  switchPathway() {
    const st = this.currentStopDef();
    if (!st.twin) { toast('There is no parallel pathway at this location. Pathway switches are available inside the glomerulus, the tubule, the loop and the collecting duct.', 'info', 5000); return; }
    const twin = STOPS.find(s => s.id === st.twin);
    this.store.data.path = twin.path; this.store.flag('pathSwitched');
    toast(`Switched to the ${twin.path === 'blood' ? 'BLOOD' : 'FILTRATE'} pathway: ${twin.name}.`, 'info', 3500);
    this.travelToId(twin.id);
  }
  openInv(id) { this.nav.exitLock(); openInvestigation(this, id); }
  /** tools opened from field tasks, controls and panels */
  openTool(name) {
    this.nav.exitLock();
    if (name === 'waterBalance') return openWaterBalance(this);
    if (name === 'osmosisCells') return openOsmosisCells(this);
    if (name.startsWith('inv:')) return openInvestigation(this, name.slice(4));
    return openInvestigation(this, name); // datalab, homeostasis, treatment
  }

  /** the transition between environments (a fade with a zoom cue; plain fade with reduced motion) */
  miniaturise(from, to, done) {
    if (this.transitioning) return;
    this.transitioning = true; this.closeCard();
    const el = document.getElementById('transition'), lbl = document.getElementById('transition-text'), sub = document.getElementById('transition-sub');
    const dir = LEVEL_ORDER.indexOf(to.level) - LEVEL_ORDER.indexOf(from?.level || 'body');
    lbl.textContent = dir > 0 ? 'Zooming in…' : dir < 0 ? 'Zooming out…' : 'Travelling…';
    sub.textContent = `${to.name} · ${LEVELS[to.level].name}`;
    const reduced = !!this.settings.get('reducedMotion');
    el.classList.toggle('zoom-in', dir >= 0); el.classList.toggle('zoom-out', dir < 0);
    el.hidden = false; requestAnimationFrame(() => el.classList.add('on'));
    const half = reduced ? 260 : 650;
    setTimeout(() => {
      try { done(); } catch (e) { console.error(e); }
      setTimeout(() => { el.classList.remove('on'); setTimeout(() => { el.hidden = true; this.transitioning = false; const p = this.pendingTravel; this.pendingTravel = null; if (p != null && STOPS[p] && STOPS[p].id !== this.currentStopDef().id) this.travelTo(p); }, reduced ? 200 : 450); }, reduced ? 60 : 250);
    }, half);
  }

  // ---------- opening cinematic (optional, skippable) ----------
  playCinematic(after) {
    this.nav.exitLock(); this.closeCard();
    const reduced = !!this.settings.get('reducedMotion');
    const el = h('div', { id: 'cinematic', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Opening sequence' });
    const cap = h('p', { class: 'cine-cap', 'aria-live': 'polite' });
    const skip = h('button', { class: 'btn primary', onclick: () => end() }, 'Skip ▶▶ (Esc)');
    const pause = h('button', { class: 'btn', 'aria-pressed': 'false', onclick: () => { paused = !paused; pause.setAttribute('aria-pressed', String(paused)); pause.textContent = paused ? '▶ Resume' : '⏸ Pause'; if (!paused) schedule(); else clearTimeout(timer); } }, '⏸ Pause');
    el.append(h('div', { class: 'cine-bar' }, h('span', { class: 'cine-title' }, 'Renal Expedition'), pause, skip), cap);
    document.getElementById('app').append(el);
    let i = -1, timer = null, paused = false;
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); end(); } };
    document.addEventListener('keydown', onKey, true);
    this.cine = { end: () => end() };
    const show = () => {
      const step = CINEMATIC[i];
      const k = STOPS.findIndex(s => s.id === step.stop);
      cap.textContent = step.text;
      if (STOPS[k].env !== this.world.current?.id || reduced) this.nav.goToStop(k, 'fade'); else this.nav.goToStop(k, 'auto');
      schedule();
    };
    const schedule = () => { clearTimeout(timer); timer = setTimeout(() => { if (paused) return; i++; if (i >= CINEMATIC.length) end(); else show(); }, i < 0 ? 50 : CINEMATIC[i].ms * (reduced ? 1.2 : 1)); };
    const end = () => {
      if (!this.cine) return;
      clearTimeout(timer); document.removeEventListener('keydown', onKey, true); el.remove(); this.cine = null;
      this.settings.set('cinematicSeen', true);
      const k = STOPS.findIndex(s => s.id === 'b_whole');
      if (this.nav.stopIndex !== k) this.nav.goToStop(k, 'fade');
      skip.blur(); this.renderer.domElement.focus();
      after && after();
    };
    setTimeout(() => skip.focus(), 30);
    schedule();
  }

  // ---------- top bar ----------
  bindTopbar() {
    const $ = (id) => document.getElementById(id);
    $('btn-panel').addEventListener('click', () => {
      const p = $('panel-left'); const c = p.classList.toggle('collapsed');
      $('btn-panel').setAttribute('aria-expanded', String(!c));
    });
    $('btn-map').addEventListener('click', () => this.openMap());
    $('btn-journal').addEventListener('click', () => this.openJournal());
    $('btn-invest').addEventListener('click', () => { this.nav.exitLock(); openInvestigationMenu(this); });
    $('btn-exam').addEventListener('click', () => this.openJournal('exam'));
    $('btn-badges').addEventListener('click', () => this.openBadges());
    $('btn-settings').addEventListener('click', () => this.openSettings());
    $('btn-help').addEventListener('click', () => this.openHelp());
    $('btn-full').addEventListener('click', () => this.toggleFullscreen());
    $('btn-audio').addEventListener('click', () => this.toggleAudio());
    $('btn-focus').addEventListener('click', () => this.setFocusMode(!this.focusMode));
    $('focus-exit').addEventListener('click', () => this.setFocusMode(false));
    this.setAudioIcon(false);
    // the side columns stop above the navigation bar, whatever height it wraps to
    const nav = $('navbar'), setNavH = () => document.documentElement.style.setProperty('--nav-h', Math.ceil(nav.getBoundingClientRect().height) + 'px');
    if (window.ResizeObserver) new ResizeObserver(setNavH).observe(nav); setNavH();
    if (this.settings.get('focusMode')) this.setFocusMode(true, true);
  }
  /** Focus mode: hide both side columns (checkpoint panel, scale, tracker, controls). The top bar, the navigation bar and
   *  the hotspot markers stay; a "Show panels" button and the V key restore them. */
  setFocusMode(on, silent) {
    this.focusMode = !!on;
    document.body.classList.toggle('focus-mode', this.focusMode);
    const b = document.getElementById('btn-focus'), x = document.getElementById('focus-exit');
    b.setAttribute('aria-pressed', String(this.focusMode)); x.hidden = !this.focusMode;
    this.settings.set('focusMode', this.focusMode);
    if (!silent) toast(this.focusMode ? 'Focus mode: side panels hidden. Press V or “Show panels” to bring them back.' : 'Side panels shown.', 'info', 2500);
  }
  toggleAudio() {
    const on = !this.audio.enabled;
    const ok = this.audio.setEnabled(on);
    if (!ok && on) { toast('Sound is not supported in this browser.', 'warn'); return; }
    this.settings.set('audio', on); this.setAudioIcon(on);
    toast(on ? 'Sound on: a gentle ambient hum. Use “Listen” on information cards for narration.' : 'Sound off.', 'info', 3000);
  }
  setAudioIcon(on) {
    const b = document.getElementById('btn-audio'); b.setAttribute('aria-pressed', String(on));
    document.getElementById('audio-icon').innerHTML = on
      ? '<svg class="ico" viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8a5 5 0 0 1 0 8M18.5 5.5a8.5 8.5 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="2"/></svg>'
      : '<svg class="ico" viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 9l6 6M22 9l-6 6" stroke="currentColor" stroke-width="2"/></svg>';
  }
  toggleFullscreen() {
    const el = document.documentElement;
    try {
      if (!document.fullscreenElement) (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
      else (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } catch (e) { toast('Full screen is not available in this browser or frame.', 'warn'); }
  }

  bindKeys() {
    window.addEventListener('keydown', (e) => {
      const a = document.activeElement;
      if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT')) return;
      if (modalOpen() || this.cine || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyE' || (e.code === 'Enter' && this.nav.locked)) {
        if (this.hotspots.target) { e.preventDefault(); this.nav.exitLock(); this.hotspots.openTarget(); }
      }
      else if (e.code === 'KeyH') this.openHelp();
      else if (e.code === 'KeyJ' && !e.repeat) { this.nav.exitLock(); this.openJournal(); }
      else if (e.code === 'KeyB' && !e.repeat) this.scaleHud.togglePause();
      else if (e.code === 'KeyM' && !e.repeat) this.openMap();
      else if (e.code === 'KeyQ' && !e.repeat) this.goOverview();
      else if (e.code === 'KeyX' && !e.repeat) this.switchPathway();
      else if (e.code === 'KeyV' && !e.repeat) this.setFocusMode(!this.focusMode);
      else if (e.code === 'KeyG' && !e.repeat) this.setMode(this.nav.mode === 'guided' ? 'free' : 'guided');
      else if (this.nav.mode === 'guided' && e.code === 'KeyN') this.next();
      else if (this.nav.mode === 'guided' && e.code === 'KeyP') this.prev();
      else if (e.code === 'Escape' && !this.nav.locked && this.cardDef) this.closeCard();
    });
  }

  // ---------- navbar ----------
  setMode(m) {
    if (m === 'free' && this.nav.mode !== 'free') toast(this.settings.get('mouseLock')
      ? 'Free exploration: click the view to lock the mouse, then use W A S D or the arrow keys to move. Press Esc to release the mouse.'
      : 'Free exploration: drag with the mouse to look, and use W A S D or the arrow keys to move.', 'info', 6000);
    this.nav.setMode(m); this.renderNavbar();
  }
  modeStops() { const ex = this.expedition(); return STOPS.map((s, i) => i).filter(i => !ex.stops || ex.stops.includes(STOPS[i].id)); }
  nextInMode(i) { const n = this.modeStops().find(k => k > i); return n === undefined ? null : n; }
  prevInMode(i) { const m = this.modeStops().filter(k => k < i); return m.length ? m[m.length - 1] : null; }
  inMode(i) { return this.modeStops().includes(i); }
  next() {
    if (this.nav.flight) { this.nav.skipFlight(); return; }
    const j = this.nextInMode(this.nav.stopIndex);
    if (j !== null) this.travelTo(j);
    else toast(h('span', {}, 'End of the guided route. Finish any investigations and exam practice, then write your summary in the journal. ', h('button', { class: 'btn small', onclick: () => this.openJournal('summary') }, 'Open summary')), 'info', 9000);
  }
  prev() { if (this.nav.flight) return; const j = this.prevInMode(this.nav.stopIndex); if (j !== null) this.travelTo(j); }
  setExpedition(id) {
    if (!EXPEDITIONS[id] || this.store.data.expedition === id) return;
    this.store.data.expedition = id; this.store.save();
    this.applyExpedition(true);
  }
  applyExpedition(announce) {
    const ex = this.expedition();
    this.hotspots.idFilter = ex.hotspots || ex.stops ? new Set(HOTSPOTS.filter(x => (!ex.hotspots || ex.hotspots.includes(x.id)) || (ex.stops && !ex.stops.includes(x.stop))).map(x => x.id)) : null;
    this.fieldTasks.include = new Set(ex.fieldTasks);
    if (announce) {
      toast(`${ex.name} (${ex.time}): ${ex.desc}`, 'info', 6500);
      this.store.change('expedition');
      this.renderNavbar(); this.renderPanel();
    }
  }

  renderNavbar() {
    const bar = document.getElementById('navbar'); bar.innerHTML = '';
    const mode = this.nav.mode;
    bar.append(h('div', { class: 'seg', role: 'group', 'aria-label': 'Exploration mode' },
      h('button', { 'aria-pressed': String(mode === 'guided'), onclick: () => this.setMode('guided'), title: 'Guided route (G)' }, t('nav.guided')),
      h('button', { 'aria-pressed': String(mode === 'free'), onclick: () => this.setMode('free'), title: 'Free exploration (G)' }, t('nav.free'))));
    const st = this.currentStopDef();
    if (mode === 'guided') {
      const i = this.nav.stopIndex;
      const ms = this.modeStops(), nj = this.nextInMode(i), nextSt = nj !== null ? STOPS[nj] : null, pos = ms.indexOf(i);
      bar.append(
        h('button', { class: 'btn', onclick: () => this.prev(), disabled: this.prevInMode(i) === null || this.flying, title: 'Previous stop (P)' }, t('nav.prev')),
        h('div', { class: 'nav-stop', title: `${this.expedition().name} · drag or use the arrow keys to look around` }, this.flying
          ? [h('strong', {}, `Travelling to ${this.flightTarget?.name || ''}…`)]
          : [h('strong', {}, st.name), h('span', {}, pos >= 0 ? `Stop ${pos + 1} of ${ms.length} · ${this.expedition().name}` : 'Extra stop')]),
        h('button', { class: 'btn primary', onclick: () => this.next(), title: this.flying ? 'Skip the journey' : nextSt ? `Next stop: ${nextSt.name} (N)` : 'Finish (N)', 'aria-label': this.flying ? 'Skip the journey' : nextSt ? `Next stop: ${nextSt.name}` : 'Finish' }, this.flying ? t('nav.skip') : (nextSt ? 'Next ▶' : 'Finish ▶')));
    } else {
      const ctr = h('div', { class: 'free-ctrls' });
      if (this.settings.get('mouseLock')) ctr.append(h('button', { class: 'btn primary', onclick: () => this.nav.requestLock() }, this.nav.locked ? 'Mouse locked (Esc to release)' : 'Lock mouse to look'));
      const speed = h('input', { type: 'range', min: 1, max: 10, step: 0.5, value: this.settings.get('moveSpeed'), 'aria-label': 'Movement speed' });
      speed.addEventListener('input', () => this.settings.set('moveSpeed', Number(speed.value)));
      ctr.append(h('label', {}, 'Speed', speed),
        h('button', { class: 'btn', onclick: () => this.nav.resetPosition(), title: 'Return to the nearest viewpoint' }, 'Reset position'),
        h('span', { class: 'keyhint' }, h('kbd', {}, 'W'), h('kbd', {}, 'A'), h('kbd', {}, 'S'), h('kbd', {}, 'D'), ' / arrows move', this.world.current?.walk ? '' : [' · ', h('kbd', {}, 'R'), h('kbd', {}, 'F'), ' up/down'], ' · ', h('kbd', {}, 'E'), ' examine'));
      bar.append(ctr);
    }
    if (st.twin) bar.append(h('button', { class: 'btn', onclick: () => this.switchPathway(), title: 'Switch between the blood and filtrate pathways (X)', 'aria-label': `Switch to the ${st.path === 'blood' ? 'filtrate' : 'blood'} pathway` }, `⇄ ${st.path === 'blood' ? 'Filtrate' : 'Blood'}`));
    bar.append(h('button', { class: 'btn', onclick: () => this.openMap(), title: 'Route map (M)' }, '☰ ' + t('nav.map')));
  }

  // ---------- checkpoint panel ----------
  renderPanel() {
    const p = document.getElementById('panel-left'); if (!p) return;
    const st = this.currentStopDef(), cp = checkpointOf(st.id);
    const d = this.store.data, stat = checkpointStatus(d, cp.id), exp = this.expedition();
    p.innerHTML = '';
    p.append(
      h('div', { class: 'panel-head' }, h('span', { class: 'cp-kicker' }, `Checkpoint ${cp.n} of ${CHECKPOINTS.length} · ${cp.area} · spec ${cp.spec}`)),
      h('h2', { class: 'cp-title' }, cp.title),
      h('p', { class: 'cp-brief' }, cp.brief),
      h('p', { class: 'cp-focus' }, h('strong', {}, 'Focus: '), cp.focus));
    if (st.path) p.append(h('p', { class: `path-pill ${st.path}` }, st.path === 'blood' ? '● Following the BLOOD' : '● Following the FILTRATE', st.twin ? h('button', { class: 'btn small', onclick: () => this.switchPathway() }, '⇄ Switch') : null));
    const ch = CHALLENGES[cp.id] || [];
    const chDone = challengeDone(d, cp.id);
    p.append(h('ul', { class: 'checklist' },
      h('li', { class: stat.visited ? 'done' : '' }, h('span', { class: 'tick' }, stat.visited ? '✓' : ''), `Visit ${cp.stops.length > 1 ? 'each location' : 'this location'}`),
      h('li', { class: stat.found === stat.total ? 'done' : '' }, h('span', { class: 'tick' }, stat.found === stat.total ? '✓' : ''), `Discover hotspots (${stat.found}/${stat.total})`),
      ch.length ? h('li', { class: chDone ? 'done' : '' }, h('span', { class: 'tick' }, chDone ? '✓' : ''), `Checkpoint challenge (${ch.filter(q => d.answers[q.id]?.done).length}/${ch.length})${exp.challenges ? '' : ' – optional here'}`) : null));
    const btns = h('div', { class: 'btn-col' });
    if (ch.length) btns.append(h('button', { class: 'btn primary', onclick: () => this.openChallenge(cp.id) }, chDone ? t('panel.review') : t('panel.challenge')));
    btns.append(h('button', { class: 'btn', onclick: () => this.openJournal('observations') }, t('panel.observe')));
    (CP_TOOLS[cp.id] || []).forEach(([tool, label]) => {
      const invId = tool.replace(/^inv:/, ''), counted = exp.investigations.includes(invId) || ['waterBalance', 'osmosisCells'].includes(tool);
      btns.append(h('button', { class: 'btn', onclick: () => this.openTool(tool) }, label + (counted ? '' : ' (optional)')));
    });
    if (SPEC_STOPS[cp.id]) btns.append(h('button', { class: 'btn', onclick: () => openInspector(this, SPEC_STOPS[cp.id]) }, 'Specimen inspector'));
    p.append(btns);
    const ft = h('div', { class: 'ft-wrap' }); this.fieldTasks.mount(ft, st.id); if (ft.childNodes.length) p.append(ft);
    const det = h('details', { class: 'more' }, h('summary', {}, 'All locations'));
    det.append(this.stopList());
    p.append(det);
  }
  stopList(onPick) {
    const d = this.store.data;
    const list = h('ul', { class: 'cp-list' });
    STOPS.forEach((s2, j) => {
      const c2 = checkpointOf(s2.id), st2 = checkpointStatus(d, c2.id), visited = !!d.visited[j], cur = j === this.currentStop;
      list.append(h('li', {}, h('button', {
        class: `${cur ? 'current' : ''} ${st2.complete ? 'complete' : visited ? 'visited' : ''} ${this.inMode(j) ? '' : 'extra'}`,
        onclick: () => { onPick && onPick(); this.travelTo(j); }, 'aria-label': `${s2.name}${s2.path ? ` (${s2.path} pathway)` : ''}${st2.complete ? ' – checkpoint complete' : visited ? ' – visited' : ''}${this.inMode(j) ? '' : ' – not in this route'}`, 'aria-current': cur ? 'location' : null
      }, h('span', { class: 'cp-n' }, st2.complete ? '✓' : c2.n), s2.name, s2.path ? h('span', { class: `path-dot ${s2.path}`, title: s2.path === 'blood' ? 'Blood pathway' : 'Filtrate pathway', 'aria-hidden': 'true' }) : null, h('span', { class: 'cp-meta' }, !this.inMode(j) ? 'extra' : visited ? 'visited' : ''))));
    });
    return list;
  }

  updateProgress() {
    const pr = computeProgress(this.store.data);
    document.getElementById('progress-fill').style.width = pr.pct + '%';
    document.getElementById('progress-pct').textContent = pr.pct + '%';
    const bar = document.querySelector('.progress'), pw = pathwayOf(this.store.data);
    bar.setAttribute('aria-valuenow', pr.pct);
    bar.title = `${pw.name}: GCSE progress ${pr.pct}%` + (pw.enrichment ? ` · Enrichment explored: ${pr.enrichment.found} of ${pr.enrichment.total} (not part of the GCSE percentage)` : '');
    bar.setAttribute('aria-label', bar.title);
  }
  setPathway(id) {
    if (!PATHWAYS[id] || this.store.data.pathway === id) return;
    this.store.data.pathway = id; this.store.save(); this.store.change && this.store.change('pathway');
    this.renderPanel(); this.updateProgress();
    toast(`Pathway: ${PATHWAYS[id].name}. ${id === 'foundation' ? 'Higher Tier-only items are now optional.' : id === 'advanced' ? 'Enrichment is tracked separately from your GCSE progress.' : ''}`, 'info', 4500);
  }

  // ---------- hotspot card ----------
  openCard(def) {
    this.nav.exitLock();
    const card = document.getElementById('card');
    if (this.store.discover(def.id)) toast(`New discovery: ${def.title}`, 'info', 2500);
    this.cardDef = def;
    card.innerHTML = '';
    const cp = checkpointOf(def.stop);
    const speakText = `${def.title}. ${def.narr || def.text} ${def.sf} ${def.misconception ? 'Common misconception: ' + def.misconception : ''}`;
    const listen = h('button', { class: 'btn small', onclick: () => {
      if (!this.audio.speechOK) { toast('Narration is not supported in this browser.', 'warn'); return; }
      if (listen.dataset.on === '1') { this.audio.stopSpeech(); listen.dataset.on = '0'; listen.textContent = t('card.listen'); return; }
      listen.dataset.on = '1'; listen.textContent = t('card.stop');
      this.audio.speak(speakText, () => { listen.dataset.on = '0'; listen.textContent = t('card.listen'); });
    } }, t('card.listen'));
    const top = h('div', { class: 'card-top' },
      h('div', {}, h('span', { class: 'tag' }, `Checkpoint ${cp.n}`), ...cardTags(def)),
      h('button', { class: 'icon-btn', 'aria-label': 'Close information card', onclick: () => this.closeCard() }, '✕'));
    const q = def.q ? { id: def.id + '_q', ao: def.q.ao || (def.q.type === 'short' ? 'AO2' : 'AO1'), ...def.q,
      marks: def.q.marks || (def.q.type === 'short' ? (Number((def.q.prompt.match(/\((\d) marks?\)/) || [])[1]) || Math.min(3, def.q.points.length)) : 1) } : null;
    card.append(...[top, h('h2', { tabindex: '-1', id: 'card-title' }, def.title),
      h('div', { class: 'row' }, listen),
      objectivesSec(def),
      h('div', { class: 'card-sec' }, h('h4', {}, t('card.what')), h('p', {}, def.text)),
      h('div', { class: 'card-sec sf' }, h('h4', {}, t('card.sf')), h('p', {}, def.sf)),
      def.deep ? h('details', { class: 'card-sec more deep' }, h('summary', {}, 'Go deeper (optional, not needed for the exam)'), h('p', { class: 'small' }, def.deep)) : null,
      h('div', { class: 'card-sec' }, h('h4', {}, t('card.vocab')), h('div', { class: 'vocab' }, def.vocab.map(v => h('span', { tabindex: '0', title: VOCAB[v] || VOCAB[v.toLowerCase()] || '' }, v)))),
      def.misconception ? h('div', { class: 'card-sec misc' }, h('h4', {}, t('card.misc')), h('p', {}, def.misconception)) : null,
      q ? h('div', { class: 'card-sec' }, h('h4', {}, t('card.check')), renderQuestion(q, this.store, { compact: true })) : null].filter(Boolean));
    card.hidden = false;
    card.querySelector('#card-title').focus();
    if (this.settings.get('autoNarrate') && this.audio.speechOK) listen.click();
  }
  closeCard() { const c = document.getElementById('card'); if (c.hidden) return; c.hidden = true; this.cardDef = null; this.audio.stopSpeech(); this.renderer.domElement.focus(); }

  // ---------- modals ----------
  openMap() {
    this.nav.exitLock();
    let m;
    const d = this.store.data, ex = this.expedition();
    const groups = CHECKPOINTS.map(cp => {
      const stat = checkpointStatus(d, cp.id);
      return h('div', { class: 'map-cp' }, h('h3', {}, `${cp.n}. ${cp.title}`, stat.complete ? ' ✓' : '', h('span', { class: 'small muted' }, ` · ${cp.area}`)),
        h('div', { class: 'btn-wrap' }, cp.stops.map(id => { const j = STOPS.findIndex(s => s.id === id), s = STOPS[j];
          return h('button', { class: `btn small ${j === this.currentStop ? 'primary' : ''} ${this.inMode(j) ? '' : 'extra'}`, 'aria-current': j === this.currentStop ? 'location' : null, onclick: () => { m.close(); this.travelTo(j); } },
            s.path ? h('span', { class: `path-dot ${s.path}`, 'aria-hidden': 'true' }) : null, s.name, d.visited[j] ? ' ✓' : '', this.inMode(j) ? '' : ' (extra)'); })));
    });
    m = openModal({ title: 'Route map: from blood to urine', wide: true, content: h('div', {},
      h('p', { class: 'small muted' }, `${ex.name}. `, h('span', { class: 'path-dot blood', 'aria-hidden': 'true' }), ' blood pathway · ', h('span', { class: 'path-dot filtrate', 'aria-hidden': 'true' }), ' filtrate pathway. Your progress is kept wherever you go. Q returns to the whole body.'),
      h('div', { class: 'map-grid' }, groups)) });
  }
  openChallenge(cpId) {
    this.nav.exitLock();
    const cp = CHECKPOINTS.find(c => c.id === cpId);
    const wrap = h('div', {}, h('p', { class: 'muted' }, 'Answer each question. You get feedback straight away and can try again – understanding matters more than speed.'));
    (CHALLENGES[cpId] || []).forEach(q => wrap.append(renderQuestion(q, this.store, {})));
    openModal({ title: `Checkpoint ${cp.n} challenge: ${cp.title}`, content: wrap });
  }
  openJournal(tab) { this.nav.exitLock(); openJournal(this, tab); }

  openBadges() {
    this.nav.exitLock();
    const d = this.store.data;
    const grid = h('div', { class: 'badge-grid' }, BADGES.map(b => h('div', { class: `badge ${d.badges[b.id] ? 'earned' : ''}` },
      h('div', { class: 'b-icon', 'aria-hidden': 'true' }, b.icon),
      h('div', {}, h('h4', {}, b.name, d.badges[b.id] ? ' ✓ earned' : ''), h('p', { class: 'small muted', style: { margin: 0 } }, b.desc)))));
    const cert = certificateReady(d);
    openModal({ title: 'Badges & certificate', content: h('div', {}, h('p', { class: 'muted' }, 'Badges reward understanding – correct answers and completed tasks – not speed.'), grid,
      h('h3', {}, 'Expedition completion certificate'),
      cert.ready ? h('p', {}, 'You have completed the expedition!') : h('div', {}, h('p', {}, `Still to do for the ${cert.mode.name} route:`), h('ul', { class: 'small' }, cert.missing.slice(0, 12).map(m => h('li', {}, m)), cert.missing.length > 12 ? h('li', {}, `…and ${cert.missing.length - 12} more`) : null)),
      h('button', { class: 'btn primary', disabled: !cert.ready, onclick: () => openCertificate(this) }, 'View certificate')) });
  }

  openHelp() {
    this.nav.exitLock();
    const row = (k, tx) => h('tr', {}, h('td', {}, k), h('td', {}, tx));
    openModal({ title: 'Help & controls', content: h('div', {},
      h('h3', {}, 'Your mission'),
      h('p', {}, 'Investigate how the kidneys keep the body’s internal environment constant. Follow the blood into the kidney, through the filter and along the tubule, track dissolved substances, and discover how the body makes urine without losing the materials it needs. Then visit the clinic to explore dialysis and transplants.'),
      h('h3', {}, 'Controls'),
      h('table', { class: 'compare' }, h('tbody', {},
        row('Guided route', 'Next / Previous buttons, or N and P. Drag the view or use the arrow keys (or I J K L) to look around.'),
        row('Free exploration', 'W A S D or arrow keys to move; R / Space up and F / C down; hold Shift to go faster.'),
        row('Looking around', 'Drag with the mouse, or turn on mouse lock in Settings (Esc releases it).'),
        row('Hotspots', 'Select a glowing marker (Tab also reaches them). With the mouse locked, aim at one and press E.'),
        row('Identify structures', 'Click a particle or structure in the 3D view to name it (field tasks use this). Every field task also has a keyboard list.'),
        row('Blood ⇄ filtrate', 'Where the two pathways run side by side, “Switch pathway” (X) jumps to the same place on the other one.'),
        row('Substance tracker', 'Top right. Follows one minute of blood flow from the renal artery to urine. Each bar shows how much of what was filtered is still in the filtrate. “Details” opens the amounts, the concentration view and the conservation check.'),
        row('Scale', 'The Scale steps (bottom left) move between body, organ, tissue, cell and molecular levels. ▸ opens what is enlarged and a scale bar where the view is calibrated.'),
        row('Highlight', 'In the Controls panel, choose one substance to follow; the other particles fade.'),
        row('Focus mode', 'The ◧ button (or V) hides the side panels for a clear view; “Show panels” brings them back.'),
        row('Other keys', 'G switch mode · M route map · Q whole body · X switch pathway · V focus mode · J journal · H help · B pause or resume the biology · Esc close a panel.'))),
      h('h3', {}, 'Reading what you see'),
      h('ul', {},
        h('li', {}, '3D models are ILLUSTRATIVE models based on scientific evidence. Where a view is calibrated, a scale bar shows real size; otherwise the scale panel says what is enlarged.'),
        h('li', {}, 'Molecules are drawn as symbols with a fixed shape and colour (water = blue drop, glucose = yellow hexagon, urea = purple triangle, ions = green cross, protein = orange cluster), hugely enlarged and far fewer than in reality.'),
        h('li', {}, 'All numbers come from one simplified kidney model with rounded typical values. They are for learning, not for medical use.'),
        h('li', {}, 'Items tagged “Beyond GCSE” are enrichment; “Higher Tier” items are for Higher Tier only; “Biology only” items are in GCSE Biology but not Combined Science.')),
      h('h3', {}, 'Saving'),
      h('p', {}, 'Progress saves automatically in this browser on this device. Use the journal’s “Summary & export” tab to print or download your report.'),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => this.openIntro() }, 'Show the mission briefing again'), h('button', { class: 'btn', onclick: () => { document.querySelectorAll('.modal-wrap').forEach(x => x.querySelector('.close')?.click()); this.playCinematic(); } }, 'Replay the opening sequence'))) });
  }

  openSettings() {
    this.nav.exitLock();
    const s = this.settings;
    const toggle = (key, label, hint) => {
      const cb = h('input', { type: 'checkbox', class: 'switch', id: 'set-' + key }); cb.checked = !!s.get(key);
      cb.addEventListener('change', () => s.set(key, cb.checked));
      return h('div', { class: 'set-row' }, h('label', { for: 'set-' + key }, label, hint ? h('small', {}, hint) : null), cb);
    };
    const range = (key, label, min, max, step, fmt = (v) => v) => {
      const out = h('span', { class: 'muted' }, fmt(s.get(key)));
      const r = h('input', { type: 'range', min, max, step, value: s.get(key), id: 'set-' + key });
      r.addEventListener('input', () => { s.set(key, Number(r.value)); out.textContent = fmt(Number(r.value)); });
      return h('div', { class: 'set-row' }, h('label', { for: 'set-' + key }, label, h('small', {}, out)), r);
    };
    const expSel = h('select', { id: 'set-exp' },
      h('optgroup', { label: 'Expedition length' }, LENGTHS.map(id => h('option', { value: id }, `${EXPEDITIONS[id].name} (${EXPEDITIONS[id].time})`))),
      h('optgroup', { label: 'Topic missions' }, MISSIONS.map(id => h('option', { value: id }, `${EXPEDITIONS[id].name} (${EXPEDITIONS[id].time})`))));
    expSel.value = this.expedition().id;
    expSel.addEventListener('change', () => this.setExpedition(expSel.value));
    const pwSel = h('select', { id: 'set-pathway' }, PATHWAY_IDS.map(id => h('option', { value: id }, PATHWAYS[id].name)));
    pwSel.value = pathwayOf(this.store.data).id;
    pwSel.addEventListener('change', () => this.setPathway(pwSel.value));
    const reloadBtn = h('button', { class: 'btn primary', hidden: true, onclick: () => location.reload() }, 'Reload now');
    const qual = h('select', { id: 'set-quality' }, ...[['auto', 'Automatic'], ['high', 'High'], ['low', 'Low (older laptops)']].map(([v, tx]) => h('option', { value: v }, tx)));
    qual.value = s.get('quality');
    qual.addEventListener('change', () => { s.set('quality', qual.value); toast('Graphics quality changes after the page reloads – your progress is saved.', 'info'); reloadBtn.hidden = false; });
    const name = h('input', { type: 'text', id: 'set-name', value: this.store.data.name || '', maxlength: 60, placeholder: 'Your name (for the certificate)', class: 'text-in' });
    name.addEventListener('input', () => { this.store.data.name = name.value; this.store.save(); });
    openModal({ title: 'Settings', content: h('div', { class: 'settings-grid' },
      h('div', { class: 'set-row' }, h('label', { for: 'set-pathway' }, 'Curriculum pathway', h('small', {}, 'Decides which items count towards your GCSE progress. All environments stay open on every pathway.')), pwSel),
      h('div', { class: 'set-row' }, h('label', { for: 'set-exp' }, 'Expedition or mission', h('small', {}, 'Your progress is kept when you switch.')), expSel),
      h('div', { class: 'set-row' }, h('label', { for: 'set-quality' }, 'Graphics quality', h('small', {}, `Currently running: ${this.world.qualityName}. Low reduces particle counts, detail and resolution.`)), h('div', {}, qual, reloadBtn)),
      toggle('reducedMotion', 'Reduced motion', 'Fades instead of flights and zooms.'),
      toggle('mouseLock', 'Use mouse lock in free exploration', 'When on, clicking the view locks the mouse (Esc releases it). When off, drag to look.'),
      range('sensitivity', 'Look sensitivity', 0.3, 2.5, 0.1, v => v.toFixed(1) + '×'),
      toggle('invertY', 'Invert vertical look'),
      range('moveSpeed', 'Movement speed (free exploration)', 1, 10, 0.5),
      range('flightSpeed', 'Guided travel speed', 4, 16, 1),
      range('bioSpeed', 'Speed of the biology (flowing blood and moving particles)', 0.25, 2, 0.25, v => v + '×'),
      toggle('tracker', 'Show the substance tracker'),
      toggle('showEnrichment', 'Show Beyond GCSE hotspots', 'Extra detail such as how the loop of Henle works.'),
      range('volume', 'Sound volume', 0, 1, 0.05, v => Math.round(v * 100) + '%'),
      toggle('autoNarrate', 'Read information cards aloud automatically', 'Uses your browser’s built-in voice.'),
      range('speechRate', 'Narration speed', 0.6, 1.4, 0.05, v => v.toFixed(2) + '×'),
      toggle('largeText', 'Larger text'),
      toggle('highContrast', 'High contrast', 'Stronger outlines and text contrast in panels and markers.'),
      toggle('dyslexia', 'Dyslexia-friendly display', 'Wider letter and line spacing, cream-tinted panels.'),
      toggle('syllables', 'Show syllables in the vocabulary list'),
      toggle('wordParts', 'Show word parts in the vocabulary list'),
      h('div', { class: 'set-row' }, h('label', { for: 'set-name' }, 'Name for certificate & report', h('small', {}, 'Stored only in this browser.')), name),
      h('div', { class: 'set-row' }, h('span', {}, 'Reset all progress', h('small', {}, 'Deletes discoveries, answers and journal entries in this browser.')),
        h('button', { class: 'btn', onclick: () => { if (confirm('Delete all expedition progress on this device? This cannot be undone.')) { this.store.reset(); location.reload(); } } }, 'Reset…'))) });
  }

  openIntro() {
    this.nav.exitLock();
    const name = h('input', { type: 'text', value: this.store.data.name || '', maxlength: 60, 'aria-label': 'Your name (optional)', placeholder: 'Your name (optional, for your certificate)', class: 'text-in' });
    let m;
    const opt = (ex) => h('label', { class: 'exp-opt' },
      h('input', { type: 'radio', name: 'exp', value: ex.id, checked: this.expedition().id === ex.id }),
      h('span', {}, h('strong', {}, `${ex.name} `), h('span', { class: 'muted small' }, ex.time), h('br'), h('span', { class: 'small' }, ex.desc)));
    const exSel = h('div', { class: 'exp-choice', role: 'radiogroup', 'aria-label': 'Expedition length' }, LENGTHS.map(id => opt(EXPEDITIONS[id])));
    const curPw = pathwayOf(this.store.data).id;
    const pwSel = h('div', { class: 'exp-choice', role: 'radiogroup', 'aria-label': 'Curriculum pathway' }, PATHWAY_IDS.map(id => h('label', { class: 'exp-opt' },
      h('input', { type: 'radio', name: 'pathway', value: id, checked: curPw === id }),
      h('span', {}, h('strong', {}, PATHWAYS[id].name), h('br'), h('span', { class: 'small' }, PATHWAYS[id].desc)))));
    const misSel = h('details', { class: 'more', open: EXPEDITIONS[this.expedition().id].kind === 'mission' }, h('summary', {}, 'Or choose a topic mission'),
      h('div', { class: 'exp-choice', role: 'radiogroup', 'aria-label': 'Topic mission' }, MISSIONS.map(id => opt(EXPEDITIONS[id]))));
    const cine = h('input', { type: 'checkbox', id: 'intro-cine' }); cine.checked = !this.settings.get('cinematicSeen');
    const go = (mode) => {
      this.store.data.name = name.value; this.store.data.introSeen = true;
      this.store.data.expedition = m.el.querySelector('input[name=exp]:checked')?.value || 'core';
      this.store.data.pathway = m.el.querySelector('input[name=pathway]:checked')?.value || 'higher'; this.store.save(); this.applyExpedition(false);
      m.close(); this.setMode(mode);
      const start = () => {
        if (!this.inMode(this.nav.stopIndex)) this.travelTo(this.modeStops()[0]);
        this.renderPanel(); this.renderNavbar(); this.updateProgress();
        if (mode === 'guided') toast('Press “Next” to follow the route. Select glowing markers to investigate.', 'info', 6000);
      };
      if (cine.checked) this.playCinematic(start); else start();
    };
    m = openModal({ title: 'Renal Expedition: Journey Through the Nephron', content: h('div', {},
      h('div', { class: 'intro-hero' },
        h('p', { style: { margin: 0, fontSize: '1.1rem' } }, h('strong', {}, 'Mission briefing. '), 'From blood to urine: travel from the whole body into a kidney, through its filter and along its tubules, down to single molecules crossing a membrane.'),
        h('p', {}, 'Your task: find out how the kidneys keep the body’s water and nitrogen balance – filtering the blood and taking back what the body needs – and how kidney failure is treated.')),
      h('ul', {},
        h('li', {}, 'Follow the blood or the filtrate, and switch between them where they run side by side.'),
        h('li', {}, 'A substance tracker follows water, glucose, urea, ions, proteins and cells all the way to urine.'),
        h('li', {}, 'Change ADH, blood pressure, energy supply and dialysis fluid and see the effects – all from one shared model.'),
        h('li', {}, 'Five virtual investigations (none is an AQA required practical), a data lab, a homeostasis simulator and a treatment evaluation.')),
      name,
      h('h3', { style: { margin: '14px 0 6px' } }, 'Choose your pathway'), pwSel,
      h('h3', { style: { margin: '14px 0 6px' } }, 'Choose your expedition length'), exSel, misSel,
      h('label', { class: 'chk small', for: 'intro-cine', style: { marginTop: '10px' } }, cine, 'Play the 35-second opening sequence first (you can skip it at any time)'),
      h('div', { class: 'intro-modes' },
        h('button', { class: 'mode-card', onclick: () => go('guided') }, h('strong', {}, 'Guided route →'), 'Travel between locations with Next and Previous. Look around and investigate at each one. Recommended first.'),
        h('button', { class: 'mode-card', onclick: () => go('free') }, h('strong', {}, 'Free exploration →'), 'Move around each environment with the keyboard and mouse.')),
      h('p', { class: 'small muted' }, 'Comfort: if motion makes you feel unwell, turn on “Reduced motion” in Settings. 3D models are illustrative; the scale panel tells you what is calibrated.')),
      onClose: () => { this.store.data.introSeen = true; this.store.save(); } });
  }

  // ---------- frame ----------
  frame(dt, time) {
    this.nav.update(dt);
    const bs = Number(this.settings.get('bioSpeed')) || 1;
    this._bioT = (this._bioT ?? time) + dt * bs;
    this.world.update(dt * bs, this._bioT);
    const target = this.hotspots.update(time);
    this.fieldTasks.update(dt);
    this.scaleHud.update();
    this.envCtrl.update();
    this.tracker.update();
    const prompt = document.getElementById('interact-prompt');
    const msg = (this.nav.locked && target) ? `Press E to examine: ${target.def.title}` : '';
    if (msg) { if (prompt.hidden || prompt.textContent !== msg) { prompt.hidden = false; prompt.textContent = msg; } }
    else if (!prompt.hidden) prompt.hidden = true;
    const env = this.world.current;
    if (env && (env.id !== this.lastEnv || this.currentStop !== this.lastStopShown)) {
      this.lastEnv = env.id; this.lastStopShown = this.currentStop;
      const [nm, role] = ENV_INFO[env.id] || ['', ''];
      document.getElementById('loc-name').textContent = nm;
      document.getElementById('loc-role').textContent = role;
      document.getElementById('loc-level').textContent = LEVELS[this.currentStopDef().level]?.short || '';
      this.envCtrl.mount(env, this.currentStopDef().id);
      this.renderNavbar();
    }
    this.audio.update(env?.id, dt);
    if (dt > 0) {
      this.fpsSamples.push(1 / dt); if (this.fpsSamples.length > 240) this.fpsSamples.shift();
      if (!this.lowFpsWarned && this.world.qualityName === 'high' && this.fpsSamples.length === 240) {
        const avg = this.fpsSamples.reduce((a, b) => a + b, 0) / 240;
        if (avg < 24) {
          this.lowFpsWarned = true;
          toast(h('span', {}, 'Running slowly? ', h('button', { class: 'btn small', onclick: () => { this.settings.set('quality', 'low'); location.reload(); } }, 'Switch to low graphics')), 'warn', 12000);
        }
      }
    }
  }
}

/** classification tags for a hotspot card: GCSE content is never hidden behind an "enrichment" label */
function cardTags(def) {
  const c = HOTSPOT_CLASS[def.id]; if (!c) return [];
  const set = new Set(c.obj.map(o => o[0]));
  const gcse = set.has('core') || set.has('ht');
  return [
    gcse ? h('span', { class: 'tag gcse', title: 'Contains examinable content for AQA GCSE Biology 8461' }, t('card.gcse')) : h('span', { class: 'tag ext', title: 'Optional: this card has no compulsory GCSE content for this section' }, 'Optional'),
    set.has('ht') ? h('span', { class: 'tag ht', title: 'Higher Tier only' }, t('card.ht')) : null,
    c.bio ? h('span', { class: 'tag bio', title: 'Separate Biology only (not in Combined Science); examined at both tiers' }, 'Biology only') : null,
    set.has('beyond') ? h('span', { class: 'tag ext', title: 'Some names or detail on this card go beyond the GCSE specification' }, t('card.ext')) : null,
    h('span', { class: 'tag', title: 'AQA 8461 specification reference' }, `Spec ${c.spec}`)].filter(Boolean);
}
/** what this card asks you to know, each objective with its curriculum class */
function objectivesSec(def) {
  const c = HOTSPOT_CLASS[def.id]; if (!c) return null;
  return h('div', { class: 'card-sec objectives' }, h('h4', {}, 'What you need to know'),
    h('ul', { class: 'obj-list' }, c.obj.map(([k, txt]) => h('li', { class: 'obj-' + k }, h('span', { class: 'tag obj-tag ' + k, title: CLS[k].desc }, CLS[k].short), ' ', txt))));
}
