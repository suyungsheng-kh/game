// =============================================================================
// Stickman Arcade Juice & Mobile Retention Engine
// - Procedural Chiptune/Arcade BGM Loop (with intense Boss/Fever tempo boost!)
// - Mobile Haptic Vibration (navigator.vibrate)
// - Rising-Pitch Combo Chimes
// - Cross-Game Wearable Stickman Skins (shared across all 6 games!)
// - Win Streak Flame Multiplier (x1.0 -> x1.2 -> x1.5 -> x2.0)
// - Milestone Star Chests (15★ / 30★ / 45★ / 60★ / 75★ / 90★)
// =============================================================================

export type SkinId = 'classic' | 'cyber' | 'inferno' | 'ninja' | 'rainbow' | 'emperor';

export interface StickmanSkinDef {
  id: SkinId;
  name: string;
  desc: string;
  price: number; // 0 = default, -1 = milestone chest exclusive or purchasable
  limbColor: string;
  headbandColor: string;
  accentColor: string;
  hasCape?: boolean;
  hasVisor?: boolean;
  hasCrown?: boolean;
  hasScarf?: boolean;
  isRainbow?: boolean;
  previewEmoji: string;
}

export const STICKMAN_SKINS: StickmanSkinDef[] = [
  {
    id: 'classic',
    name: '黃金武士',
    desc: '經典飄逸黃金頭帶＋冰藍四肢，系列招牌主角！',
    price: 0,
    limbColor: '#38bdf8',
    headbandColor: '#fbbf24',
    accentColor: '#fde047',
    previewEmoji: '🥋',
  },
  {
    id: 'cyber',
    name: '賽博霓虹',
    desc: '未來感發光霓虹護目鏡＋電光青身軀＋洋紅飄帶！',
    price: 220,
    limbColor: '#22d3ee',
    headbandColor: '#e879f9',
    accentColor: '#38bdf8',
    hasVisor: true,
    previewEmoji: '🕶️',
  },
  {
    id: 'inferno',
    name: '炎魔披風',
    desc: '背後飄動烈焰赤紅戰袍＋熔岩金四肢，霸氣爆棚！',
    price: 320,
    limbColor: '#fb923c',
    headbandColor: '#ef4444',
    accentColor: '#f97316',
    hasCape: true,
    previewEmoji: '🔥',
  },
  {
    id: 'ninja',
    name: '暗影忍者',
    desc: '暗紫忍裝＋血紅長圍巾＋銳利紅眼，鬼步極速！',
    price: 380,
    limbColor: '#a78bfa',
    headbandColor: '#f43f5e',
    accentColor: '#e11d48',
    hasScarf: true,
    previewEmoji: '🥷',
  },
  {
    id: 'rainbow',
    name: '彩虹神筆',
    desc: '動態全彩漸變頭帶與霓虹拖尾，全場最耀眼！',
    price: 480,
    limbColor: '#34d399',
    headbandColor: '#f472b6',
    accentColor: '#fde047',
    isRainbow: true,
    previewEmoji: '🌈',
  },
  {
    id: 'emperor',
    name: '黃金帝王',
    desc: '帝王尖冠＋尊榮黃金披風，達 45★ 寶箱或 680 金幣解鎖！',
    price: 680,
    limbColor: '#facc15',
    headbandColor: '#fef08a',
    accentColor: '#f59e0b',
    hasCrown: true,
    hasCape: true,
    previewEmoji: '👑',
  },
];

const SKIN_STORAGE_KEY = 'stickman_arcade_skins_v1';
const BGM_MUTE_KEY = 'stickman_arcade_bgm_muted_v1';
const BGM_VOL_KEY = 'stickman_arcade_bgm_vol_v1';
const SHARED_WALLET_KEY = 'stickman_arcade_shared_wallet_v1';
const STREAK_KEY_PREFIX = 'stickman_arcade_streak_v1_';
const CHEST_KEY_PREFIX = 'stickman_arcade_chests_v1_';

// =============================================================================
// Cross-Game Shared Arcade Coin Wallet (Aggregates & syncs across all 6 games!)
// =============================================================================

export function getSharedWalletCoins(): number {
  try {
    return Math.max(0, Number(localStorage.getItem(SHARED_WALLET_KEY) || 0));
  } catch {
    return 0;
  }
}

export function addSharedWalletCoins(delta: number): number {
  const next = Math.max(0, Math.round(getSharedWalletCoins() + delta));
  try {
    localStorage.setItem(SHARED_WALLET_KEY, String(next));
  } catch {
    // ignore
  }
  return next;
}

/** Total spendable coins across this game's local balance + the shared cross-game vault */
export function getCombinedCoins(localCoins: number): number {
  return Math.max(0, localCoins) + getSharedWalletCoins();
}

export interface SkinSaveState {
  unlocked: SkinId[];
  equipped: SkinId;
}

export function loadSkinState(): SkinSaveState {
  try {
    const raw = localStorage.getItem(SKIN_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<SkinSaveState>;
      const unlocked: SkinId[] = Array.isArray(p.unlocked) && p.unlocked.length > 0 ? p.unlocked : ['classic'];
      if (!unlocked.includes('classic')) unlocked.unshift('classic');
      const equipped: SkinId = p.equipped && unlocked.includes(p.equipped) ? p.equipped : 'classic';
      return { unlocked, equipped };
    }
  } catch {
    // ignore
  }
  return { unlocked: ['classic'], equipped: 'classic' };
}

export function saveSkinState(state: SkinSaveState): void {
  try {
    localStorage.setItem(SKIN_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function unlockAndEquipSkin(skinId: SkinId): SkinSaveState {
  const cur = loadSkinState();
  if (!cur.unlocked.includes(skinId)) {
    cur.unlocked.push(skinId);
  }
  cur.equipped = skinId;
  saveSkinState(cur);
  return cur;
}

export function equipSkin(skinId: SkinId): SkinSaveState {
  const cur = loadSkinState();
  if (cur.unlocked.includes(skinId)) {
    cur.equipped = skinId;
    saveSkinState(cur);
  }
  return cur;
}

export function getActiveSkin(): StickmanSkinDef {
  const st = loadSkinState();
  return STICKMAN_SKINS.find((s) => s.id === st.equipped) ?? STICKMAN_SKINS[0];
}

export function getActiveSkinColors(timeSec: number): {
  skin: StickmanSkinDef;
  limbColor: string;
  headbandColor: string;
  accentColor: string;
} {
  const skin = getActiveSkin();
  if (skin.isRainbow) {
    const hue = Math.floor((timeSec * 130) % 360);
    return {
      skin,
      limbColor: `hsl(${hue}, 92%, 64%)`,
      headbandColor: `hsl(${(hue + 120) % 360}, 95%, 65%)`,
      accentColor: `hsl(${(hue + 240) % 360}, 95%, 68%)`,
    };
  }
  return {
    skin,
    limbColor: skin.limbColor,
    headbandColor: skin.headbandColor,
    accentColor: skin.accentColor,
  };
}

// =============================================================================
// Win Streak Flame Multiplier (x1.0 -> x1.2 -> x1.5 -> x2.0)
// =============================================================================

export interface StreakInfo {
  streak: number;
  bestStreak: number;
}

export function loadStreak(gameSlug: string): StreakInfo {
  try {
    const raw = localStorage.getItem(STREAK_KEY_PREFIX + gameSlug);
    if (raw) {
      const p = JSON.parse(raw) as Partial<StreakInfo>;
      return {
        streak: Math.max(0, Number(p.streak || 0)),
        bestStreak: Math.max(0, Number(p.bestStreak || 0)),
      };
    }
  } catch {
    // ignore
  }
  return { streak: 0, bestStreak: 0 };
}

export function getStreakMultiplier(streak: number): number {
  if (streak >= 5) return 2.0;
  if (streak >= 3) return 1.5;
  if (streak >= 2) return 1.2;
  return 1.0;
}

export function recordStreakWin(gameSlug: string): { info: StreakInfo; multiplier: number } {
  const cur = loadStreak(gameSlug);
  const nextStreak = cur.streak + 1;
  const info: StreakInfo = {
    streak: nextStreak,
    bestStreak: Math.max(cur.bestStreak, nextStreak),
  };
  try {
    localStorage.setItem(STREAK_KEY_PREFIX + gameSlug, JSON.stringify(info));
  } catch {
    // ignore
  }
  // Reward cross-game shared arcade vault bonus on every clear!
  addSharedWalletCoins(15 + Math.min(25, nextStreak * 5));
  return { info, multiplier: getStreakMultiplier(nextStreak) };
}

export function recordStreakLoss(gameSlug: string): StreakInfo {
  const cur = loadStreak(gameSlug);
  const info: StreakInfo = { streak: 0, bestStreak: cur.bestStreak };
  try {
    localStorage.setItem(STREAK_KEY_PREFIX + gameSlug, JSON.stringify(info));
  } catch {
    // ignore
  }
  return info;
}

// =============================================================================
// Milestone Star Chests (15★ / 30★ / 45★ / 60★ / 75★ / 90★)
// =============================================================================

export interface MilestoneChestDef {
  stars: number;
  coins: number;
  skinReward?: SkinId;
  label: string;
}

export const MILESTONE_CHESTS: MilestoneChestDef[] = [
  { stars: 15, coins: 150, label: '銅星寶箱' },
  { stars: 30, coins: 220, skinReward: 'cyber', label: '銀星寶箱' },
  { stars: 45, coins: 280, skinReward: 'inferno', label: '金星寶箱' },
  { stars: 60, coins: 350, skinReward: 'ninja', label: '紫晶寶箱' },
  { stars: 75, coins: 420, skinReward: 'rainbow', label: '彩虹寶箱' },
  { stars: 90, coins: 600, skinReward: 'emperor', label: '制霸皇冠箱' },
];

export function loadClaimedChests(gameSlug: string): number[] {
  try {
    const raw = localStorage.getItem(CHEST_KEY_PREFIX + gameSlug);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return arr.map(Number);
    }
  } catch {
    // ignore
  }
  return [];
}

export function claimMilestoneChest(
  gameSlug: string,
  chestStars: number
): { ok: false } | { ok: true; coins: number; unlockedSkin?: StickmanSkinDef; claimed: number[] } {
  const def = MILESTONE_CHESTS.find((c) => c.stars === chestStars);
  if (!def) return { ok: false };
  const claimed = loadClaimedChests(gameSlug);
  if (claimed.includes(chestStars)) return { ok: false };
  claimed.push(chestStars);
  try {
    localStorage.setItem(CHEST_KEY_PREFIX + gameSlug, JSON.stringify(claimed));
  } catch {
    // ignore
  }
  let unlockedSkin: StickmanSkinDef | undefined;
  if (def.skinReward) {
    const curSkins = loadSkinState();
    if (!curSkins.unlocked.includes(def.skinReward)) {
      unlockAndEquipSkin(def.skinReward);
      unlockedSkin = STICKMAN_SKINS.find((s) => s.id === def.skinReward);
    }
  }
  haptic('chest');
  playComboChime(7);
  return { ok: true, coins: def.coins, unlockedSkin, claimed };
}

// =============================================================================
// Mobile Haptic Vibration & Rising-Pitch Combo Chimes
// =============================================================================

export type HapticPreset = 'tap' | 'good' | 'combo' | 'hit' | 'boss' | 'win' | 'fail' | 'chest';

export function haptic(preset: HapticPreset): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    switch (preset) {
      case 'tap':
        navigator.vibrate(10);
        break;
      case 'good':
        navigator.vibrate(18);
        break;
      case 'combo':
        navigator.vibrate([14, 24, 18]);
        break;
      case 'hit':
        navigator.vibrate(28);
        break;
      case 'boss':
        navigator.vibrate([32, 26, 48]);
        break;
      case 'win':
        navigator.vibrate([22, 35, 22, 35, 55]);
        break;
      case 'fail':
        navigator.vibrate([65, 35, 90]);
        break;
      case 'chest':
        navigator.vibrate([20, 30, 30, 30, 60]);
        break;
    }
  } catch {
    // ignore unsupported browsers
  }
}

let sharedAudioCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx) {
    const AC =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AC) sharedAudioCtx = new AC();
  }
  if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];

/** Play a sparkling rising-pitch harmonic combo chime (comboIndex 0..8+) */
export function playComboChime(comboIndex: number): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const freq = PENTATONIC_HZ[Math.min(PENTATONIC_HZ.length - 1, Math.max(0, comboIndex))];
  // Fundamental bell + octave shimmer harmonic for rich Steam-grade tactile chime
  for (const [mult, amp, type] of [
    [1, 0.09, 'triangle'],
    [2, 0.032, 'sine'],
  ] as const) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq * mult, now);
    osc.frequency.exponentialRampToValueAtTime(freq * mult * 1.06, now + 0.14);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }
}

// =============================================================================
// Rich 4-Channel Low-Pass Filtered Arcade Synth Orchestra BGM
// (Kick/Hi-Hat Groove + Warm Chord Pads + Punchy Bass + 32-Step Heroic Lead)
// =============================================================================

class ArcadeBgmSynth {
  private muted = false;
  private volume = 0.72;
  private timer: number | null = null;
  private step = 0;
  private intense = false;
  private active = false;
  private noiseBuf: AudioBuffer | null = null;

  constructor() {
    try {
      this.muted = localStorage.getItem(BGM_MUTE_KEY) === '1';
      const savedVol = localStorage.getItem(BGM_VOL_KEY);
      if (savedVol !== null) {
        const parsed = Number(savedVol);
        if (!Number.isNaN(parsed)) this.volume = Math.max(0, Math.min(1, parsed));
      }
    } catch {
      this.muted = false;
    }
    if (typeof window !== 'undefined') {
      const autoStart = () => {
        if (!this.active && !this.muted) {
          this.start();
        }
      };
      window.addEventListener('pointerdown', autoStart, { passive: true });
      window.addEventListener('keydown', autoStart, { passive: true });
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(v: number): number {
    this.volume = Math.max(0, Math.min(1, v));
    try {
      localStorage.setItem(BGM_VOL_KEY, this.volume.toFixed(2));
    } catch {
      // ignore
    }
    return this.volume;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(BGM_MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    if (this.muted) {
      this.stop();
    } else {
      this.start();
    }
    return this.muted;
  }

  public setIntense(v: boolean): void {
    if (this.intense === v) return;
    this.intense = v;
    if (this.active && !this.muted) {
      this.stop();
      this.start();
    }
  }

  public start(): void {
    if (this.muted || this.timer !== null || typeof window === 'undefined') return;
    this.active = true;
    const ms = this.intense ? 148 : 178;
    this.timer = window.setInterval(() => this.tick(), ms);
  }

  public stop(): void {
    this.active = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private ensureNoise(ctx: AudioContext): AudioBuffer {
    if (!this.noiseBuf) {
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.06), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    return this.noiseBuf;
  }

  private tick(): void {
    if (this.muted || this.volume <= 0.01) return;
    const ctx = getAudioCtx();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const s = this.step++ % 32;
    const bar = Math.floor(s / 8); // 0..3 => Cm -> Ab -> Bb -> G
    const shift = this.intense ? 1.12246 : 1.0; // +2 semitones during Boss/FEVER
    const vol = this.volume;

    // Warm master low-pass filter so synth sounds lush & non-fatiguing
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.intense ? 2900 : 2100, now);
    filter.connect(ctx.destination);

    // 1. Punchy Sub Kick on downbeats (0, 4, 8, 12...)
    if (s % 4 === 0) {
      const kick = ctx.createOscillator();
      const kg = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(125, now);
      kick.frequency.exponentialRampToValueAtTime(42, now + 0.09);
      kg.gain.setValueAtTime(0.095 * vol, now);
      kg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      kick.connect(kg);
      kg.connect(ctx.destination);
      kick.start(now);
      kick.stop(now + 0.13);
    }

    // 1b. Crisp Soft Hi-Hat on off-beats
    if (s % 2 === 1) {
      const src = ctx.createBufferSource();
      src.buffer = this.ensureNoise(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(6800, now);
      const hg = ctx.createGain();
      hg.gain.setValueAtTime((this.intense ? 0.022 : 0.013) * vol, now);
      hg.gain.exponentialRampToValueAtTime(0.0008, now + 0.038);
      src.connect(hp);
      hp.connect(hg);
      hg.connect(ctx.destination);
      src.start(now);
    }

    // 2. Warm Lush Chord Pad on each bar start (s % 8 === 0)
    const chords = [
      [261.63, 311.13, 392.0], // Cm
      [207.65, 261.63, 311.13], // Ab
      [233.08, 293.66, 349.23], // Bb
      [196.0, 246.94, 293.66], // G
    ];
    if (s % 8 === 0) {
      for (const note of chords[bar]) {
        const osc = ctx.createOscillator();
        const pg = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note * shift, now);
        pg.gain.setValueAtTime(0.001, now);
        pg.gain.linearRampToValueAtTime(0.018 * vol, now + 0.06);
        pg.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
        osc.connect(pg);
        pg.connect(filter);
        osc.start(now);
        osc.stop(now + 1.2);
      }
    }

    // 3. Driving Synth Bassline (every even step)
    const bassRoots = [130.81, 103.83, 116.54, 98.0];
    if (s % 2 === 0) {
      const oct = s % 4 === 2 ? 1.5 : 1.0;
      const bf = bassRoots[bar] * oct * shift;
      const osc = ctx.createOscillator();
      const bg = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bf, now);
      bg.gain.setValueAtTime(0.001, now);
      bg.gain.linearRampToValueAtTime(0.032 * vol, now + 0.012);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(bg);
      bg.connect(filter);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    // 4. Expressive 32-Step Heroic Arcade Lead Melody
    const lead32 = [
      523.25, 0, 622.25, 587.33, 523.25, 0, 392.0, 466.16,
      523.25, 622.25, 698.46, 622.25, 587.33, 0, 523.25, 0,
      587.33, 0, 698.46, 622.25, 587.33, 523.25, 466.16, 0,
      392.0, 466.16, 523.25, 587.33, 622.25, 587.33, 523.25, 0,
    ];
    const lf = lead32[s];
    if (lf > 0) {
      const freq = lf * shift;
      const osc = ctx.createOscillator();
      const lg = ctx.createGain();
      osc.type = this.intense ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      lg.gain.setValueAtTime(0.001, now);
      lg.gain.linearRampToValueAtTime((this.intense ? 0.032 : 0.028) * vol, now + 0.012);
      lg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(lg);
      lg.connect(filter);
      osc.start(now);
      osc.stop(now + 0.19);
    }
  }
}

export const arcadeBgm = new ArcadeBgmSynth();
