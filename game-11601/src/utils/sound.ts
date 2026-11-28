// Audio & Music Engine combining Kenney CC0 SFX + Web Audio Scratch MIDI Synthesizer

type SfxName =
  | 'click'
  | 'select'
  | 'confirm'
  | 'victory'
  | 'error'
  | 'stamp'
  | 'clue'
  | 'switch'
  | 'open'
  | 'pop';

const SFX_PATHS: Record<SfxName, string> = {
  click: './assets/sfx/click.wav',
  select: './assets/sfx/select.wav',
  confirm: './assets/sfx/confirm.wav',
  victory: './assets/sfx/victory.wav',
  error: './assets/sfx/error.wav',
  stamp: './assets/sfx/stamp.wav',
  clue: './assets/sfx/clue.wav',
  switch: './assets/sfx/switch.wav',
  open: './assets/sfx/open.wav',
  pop: './assets/sfx/pop.wav',
};

class SoundEngine {
  private muted = false;
  private ctx: AudioContext | null = null;
  private audioCache: Partial<Record<SfxName, HTMLAudioElement>> = {};

  constructor() {
    try {
      const saved = localStorage.getItem('cb11501_muted');
      this.muted = saved === 'true';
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
      localStorage.setItem('cb11501_muted', String(this.muted));
    } catch {
      // ignore
    }
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playSfx(name: SfxName, volume = 0.45): void {
    if (this.muted || typeof window === 'undefined') return;
    try {
      let base = this.audioCache[name];
      if (!base) {
        base = new Audio(SFX_PATHS[name]);
        this.audioCache[name] = base;
      }
      const clone = base.cloneNode() as HTMLAudioElement;
      clone.volume = Math.min(1, Math.max(0, volume));
      clone.play().catch(() => {
        this.playSynthFallback(name);
      });
    } catch {
      this.playSynthFallback(name);
    }
  }

  private playSynthFallback(name: SfxName): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (name === 'error') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.linearRampToValueAtTime(120, now + 0.22);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (name === 'stamp' || name === 'confirm') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.start(now);
      osc.stop(now + 0.07);
    }
  }

  /**
   * Dramatic Ace-Attorney-style Objection / Verdict Sting
   */
  public playObjectionSting(): void {
    if (this.muted) return;
    this.playSfx('stamp', 0.65);
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [261.63, 329.63, 392.0, 523.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.03);
      gain.gain.setValueAtTime(0.12, now + idx * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.03);
      osc.stop(now + 0.38);
    });
  }

  /**
   * Plays an authentic Scratch 3.0 MIDI Note (60 = Middle C = 261.63 Hz)
   */
  public playMidiNote(midiNote: number, durationSec = 0.36): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freq = 440 * Math.pow(2, (midiNote - 69) / 12);

    // Dual-oscillator electric piano timbre
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.22, now);

    osc1.connect(gain);
    osc2.connect(osc2Gain);
    osc2Gain.connect(gain);
    gain.connect(ctx.destination);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.26, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + durationSec + 0.02);
    osc2.stop(now + durationSec + 0.02);
  }

  /**
   * Tank cannon / explosion synth SFX
   */
  public playCannonShot(isHit = false): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isHit ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(isHit ? 160 : 420, now);
    osc.frequency.exponentialRampToValueAtTime(isHit ? 42 : 95, now + (isHit ? 0.25 : 0.12));
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isHit ? 0.26 : 0.13));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isHit ? 0.28 : 0.14));
  }
}

export const soundEngine = new SoundEngine();
