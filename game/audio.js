// Lullock — the soft night sound: a quiet two-tone pad made with the
// Web Audio API, generated in code, no audio files. It starts only after
// the player's first gesture (the browser's autoplay rule) and quiets
// with every stage, so the session ends almost silent.

export class LullockAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.oscillators = [];
    this.muted = false;
    this.started = false;
    // One gain per stage, Dusk to Drift: the pad fades as the night does.
    this.stageGains = [0.05, 0.035, 0.022, 0.012];
  }

  // Begin the pad. Safe to call on every gesture; it starts only once.
  start() {
    if (this.started) {
      if (this.context && this.context.state === 'suspended') void this.context.resume();
      return;
    }
    this.started = true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = this.muted ? 0 : this.stageGains[0];
      const lowpass = this.context.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 620;
      this.master.connect(lowpass);
      lowpass.connect(this.context.destination);
      // A warm fifth, slightly detuned so it breathes: 174 Hz and 261 Hz.
      for (const [frequency, detune] of [[174, -4], [261, 5], [348, 0]]) {
        const osc = this.context.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = frequency;
        osc.detune.value = detune;
        const voice = this.context.createGain();
        voice.gain.value = frequency === 348 ? 0.25 : 0.5;
        osc.connect(voice);
        voice.connect(this.master);
        osc.start();
        this.oscillators.push(osc);
      }
    } catch {
      // No audio on this browser: the game plays on silently.
      this.context = null;
    }
  }

  // Ease the pad down to the gain of `stageIndex`.
  setStage(stageIndex) {
    if (!this.context || !this.master) return;
    const target = this.muted ? 0 : this.stageGains[stageIndex % this.stageGains.length];
    this.master.gain.linearRampToValueAtTime(target, this.context.currentTime + 2.5);
  }

  // A soft chime when the moon settles into the crescent.
  chime() {
    if (!this.context || this.muted) return;
    try {
      const now = this.context.currentTime;
      const osc = this.context.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.9);
      const gain = this.context.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.12, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
      osc.connect(gain);
      gain.connect(this.context.destination);
      osc.start(now);
      osc.stop(now + 1.7);
    } catch {
      // A missed chime is fine; the game plays on.
    }
  }

  // Toggle the pad on and off. Returns the new muted state.
  toggleMute() {
    this.muted = !this.muted;
    if (this.context && this.master) {
      this.master.gain.linearRampToValueAtTime(this.muted ? 0 : 0.02, this.context.currentTime + 0.4);
    }
    return this.muted;
  }
}
