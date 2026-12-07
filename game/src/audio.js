// Sound: every sound is synthesized with WebAudio, so the game ships no audio
// files at all. A whistle, a kick thump, a crowd cheer and a small menu blip.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  /** Build the audio graph on the first user gesture; browsers block it before then. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return true;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** A short burst of filtered noise, the raw material of cheers and thumps. */
  noise(seconds, filterFreq, gainValue, when = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
    src.stop(t + seconds);
  }

  /** A tone that slides from one pitch to another, used for whistles and blips. */
  tone(freqFrom, freqTo, seconds, type, gainValue, when = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t + seconds);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + seconds);
  }

  /** The referee's whistle: two sharp blasts. */
  whistle(long = false) {
    if (!this.ensure()) return;
    this.tone(2350, 2350, long ? 0.5 : 0.18, 'square', 0.12);
    this.tone(2350, 2350, long ? 0.5 : 0.18, 'square', 0.12, long ? 0.6 : 0.24);
    if (long) this.tone(2350, 2350, 0.5, 'square', 0.12, 1.2);
  }

  /** A kick: a low thump with a little click on top. */
  kick(hard = false) {
    if (!this.ensure()) return;
    this.tone(hard ? 160 : 130, 45, 0.14, 'sine', hard ? 0.5 : 0.35);
    this.noise(0.05, 900, 0.15);
  }

  /** The crowd rising into a cheer that swells and fades over a couple of seconds. */
  cheer() {
    if (!this.ensure()) return;
    this.noise(2.2, 700, 0.4);
    this.noise(1.6, 1100, 0.25, 0.15);
    this.tone(520, 780, 0.7, 'sine', 0.06, 0.1);
  }

  /** A soft click for menus and the kickoff whistle's little brother. */
  blip() {
    if (!this.ensure()) return;
    this.tone(660, 880, 0.09, 'sine', 0.18);
  }
}
