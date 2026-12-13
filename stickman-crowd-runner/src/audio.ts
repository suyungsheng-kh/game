// Procedural Web Audio API synthesizer for Stickman: Crowd / Math Gate Runner!

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private lastShot = 0;
  private lastClash = 0;

  constructor() {
    try {
      this.muted = localStorage.getItem('stickman_crowd_runner_muted') === '1';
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
      localStorage.setItem('stickman_crowd_runner_muted', this.muted ? '1' : '0');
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
    gainVal = 0.13,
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
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick() {
    this.playTone(580, 740, 0.06, 'triangle', 0.11);
  }

  public playGoodGate(isMul = false) {
    this.playTone(520, isMul ? 1040 : 780, 0.14, 'triangle', 0.16);
    if (isMul) this.playTone(780, 1280, 0.18, 'sine', 0.13, 0.06);
  }

  public playBadGate() {
    this.playTone(260, 110, 0.18, 'sawtooth', 0.14);
  }

  public playGateTickUp() {
    const now = performance.now();
    if (now - this.lastShot < 48) return;
    this.lastShot = now;
    this.playTone(680 + Math.random() * 120, 820, 0.035, 'sine', 0.045);
  }

  public playBarrelBreak() {
    this.playTone(440, 880, 0.12, 'triangle', 0.15);
    this.playTone(660, 1120, 0.14, 'sine', 0.13, 0.05);
  }

  public playClashPop() {
    const now = performance.now();
    if (now - this.lastClash < 42) return;
    this.lastClash = now;
    this.playTone(300 + Math.random() * 140, 150, 0.05, 'square', 0.06);
  }

  public playSawSlice() {
    const now = performance.now();
    if (now - this.lastClash < 55) return;
    this.lastClash = now;
    this.playTone(190, 95, 0.08, 'sawtooth', 0.1);
  }

  public playBossHit() {
    const now = performance.now();
    if (now - this.lastClash < 45) return;
    this.lastClash = now;
    this.playTone(165 + Math.random() * 60, 75, 0.07, 'triangle', 0.12);
  }

  public playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.01, 0.22, 'triangle', 0.15, idx * 0.08);
    });
  }

  public playFail() {
    this.playTone(320, 140, 0.22, 'sawtooth', 0.16);
    this.playTone(180, 72, 0.34, 'square', 0.13, 0.14);
  }

  public playGacha() {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, idx) => {
      this.playTone(n, n, 0.16, 'sine', 0.14, idx * 0.07);
    });
  }
}

export const sound = new SoundEngine();
