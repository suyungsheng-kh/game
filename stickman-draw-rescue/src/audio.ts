// Procedural Web Audio API synthesizer for Stickman: Draw to Save!

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private lastDrawTick = 0;
  private lastBuzz = 0;

  constructor() {
    try {
      this.muted = localStorage.getItem('stickman_draw_rescue_muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem('stickman_draw_rescue_muted', this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    return this.muted;
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.14,
    delay = 0
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick() {
    this.playTone(580, 740, 0.06, 'triangle', 0.11);
  }

  public playDrawTick(inkRatio: number) {
    const now = performance.now();
    if (now - this.lastDrawTick < 42) return;
    this.lastDrawTick = now;
    const base = 360 + (1 - inkRatio) * 320;
    this.playTone(base, base + 55, 0.04, 'sine', 0.055);
  }

  public playBlockedDraw() {
    this.playTone(190, 130, 0.08, 'sawtooth', 0.09);
  }

  public playRelease() {
    this.playTone(320, 560, 0.12, 'triangle', 0.12);
  }

  public playBeeBonk() {
    const now = performance.now();
    if (now - this.lastBuzz < 75) return;
    this.lastBuzz = now;
    this.playTone(260 + Math.random() * 140, 150, 0.055, 'sawtooth', 0.045);
  }

  public playBoulderHit() {
    this.playTone(135, 58, 0.14, 'triangle', 0.16);
  }

  public playExplosion() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    this.playTone(140, 34, 0.34, 'sawtooth', 0.2);
    const bufferSize = Math.floor(ctx.sampleRate * 0.28);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.32));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 650;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  public playTick(lastSecond = false) {
    this.playTone(lastSecond ? 880 : 620, lastSecond ? 980 : 640, 0.07, 'triangle', 0.1);
  }

  public playStingFail() {
    this.playTone(460, 160, 0.22, 'sawtooth', 0.16);
    this.playTone(230, 95, 0.32, 'square', 0.12, 0.14);
  }

  public playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.01, 0.22, 'triangle', 0.15, idx * 0.09);
    });
  }

  public playGacha() {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, idx) => {
      this.playTone(n, n, 0.16, 'sine', 0.14, idx * 0.07);
    });
  }
}

export const sound = new SoundEngine();
