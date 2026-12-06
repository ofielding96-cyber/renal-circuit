// Procedural sound (Web Audio API) + optional narration (speech synthesis).
// Nothing is downloaded; audio starts only after the user switches it on.
export class AudioEngine {
  constructor(settings) {
    this.settings = settings; this.ctx = null; this.enabled = false;
    this.speechOK = typeof window !== 'undefined' && 'speechSynthesis' in window;
  }
  ensure() {
    if (this.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = this.settings.get('volume'); this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 2, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), ch = buf.getChannelData(0);
      let last = 0; for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; ch[i] = last * 3.5; }
      const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      this.ambFilter = this.ctx.createBiquadFilter(); this.ambFilter.type = 'lowpass'; this.ambFilter.frequency.value = 300;
      this.ambGain = this.ctx.createGain(); this.ambGain.gain.value = 0;
      src.connect(this.ambFilter).connect(this.ambGain).connect(this.master); src.start();
      return true;
    } catch (e) { this.ctx = null; return false; }
  }
  setEnabled(on) {
    this.enabled = on;
    if (on) { if (!this.ensure()) return false; this.ctx.resume(); }
    else if (this.ctx) this.ctx.suspend();
    if (!on) this.stopSpeech();
    return true;
  }
  setVolume(v) { if (this.master) this.master.gain.value = v; }
  /** ambience: quiet room tone in the lab, a soft low hum inside cells (illustrative, not real cell sounds) */
  update(envId, dt) {
    if (!this.enabled || !this.ctx) return;
    const lab = envId === 'lab';
    this.ambGain.gain.setTargetAtTime(lab ? 0.05 : 0.1, this.ctx.currentTime, 0.4);
    this.ambFilter.frequency.setTargetAtTime(lab ? 500 : 240, this.ctx.currentTime, 0.4);
  }
  speak(text, onEnd) {
    if (!this.speechOK) return false;
    this.stopSpeech();
    const u = new SpeechSynthesisUtterance(text);
    const voices = speechSynthesis.getVoices();
    const lang = this.settings.get('lang') || 'en-GB';
    const v = voices.find(x => x.lang && x.lang.replace('_', '-').toLowerCase() === lang.toLowerCase()) || voices.find(x => /^en/i.test(x.lang));
    if (v) u.voice = v;
    u.lang = lang; u.rate = Number(this.settings.get('speechRate')) || 0.95;
    u.onend = () => onEnd && onEnd(); u.onerror = () => onEnd && onEnd();
    speechSynthesis.speak(u);
    return true;
  }
  stopSpeech() { if (this.speechOK) speechSynthesis.cancel(); }
}
