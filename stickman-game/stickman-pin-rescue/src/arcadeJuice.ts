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
  const feverMult = getFeverCoinMultiplier();
  // Reward cross-game shared arcade vault bonus on every clear (boosted +50% during FEVER TIME!)
  addSharedWalletCoins(Math.round((15 + Math.min(25, nextStreak * 5)) * feverMult));
  registerFeverHit(nextStreak >= 2 ? `🔥 ${nextStreak} 連勝!` : undefined);
  showStickmanDramaQuip(pickVictoryQuip(nextStreak), 'cheer');
  return { info, multiplier: getStreakMultiplier(nextStreak) * feverMult };
}

export function recordStreakLoss(gameSlug: string, reasonHint?: string): StreakInfo {
  const cur = loadStreak(gameSlug);
  const info: StreakInfo = { streak: 0, bestStreak: cur.bestStreak };
  try {
    localStorage.setItem(STREAK_KEY_PREFIX + gameSlug, JSON.stringify(info));
  } catch {
    // ignore
  }
  triggerGagFail(gameSlug, reasonHint);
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


// =============================================================================
// Shared Stickman Series Media Loader, Mastered MP3 BGM & Kenney CC0 SFX Engine
// =============================================================================

export type SharedSfxName =
  | 'click'
  | 'confirm'
  | 'error'
  | 'drop'
  | 'metal'
  | 'plate'
  | 'glass'
  | 'wood'
  | 'punch'
  | 'bell';

export type SharedParticleKind = 'flare' | 'smoke' | 'flame' | 'glow' | 'ring' | 'star' | 'spark';
export type BgmMode = 'orchestral' | 'synth';
const BGM_MODE_KEY = 'stickman_arcade_bgm_mode_v1';

/** Resolves a shared file inside stickman-game/ from both GitHub Pages (../) and local dist/ (../../) */
export function sharedAssetUrl(relPath: string): string {
  if (typeof window === 'undefined') return '../' + relPath;
  const p = window.location.pathname.replace(/\\/g, '/');
  const prefix = p.includes('/dist/') ? '../../' : '../';
  return prefix + relPath;
}

const sharedImageCache = new Map<string, HTMLImageElement>();

/** Cached non-blocking image loader for shared CC0 / hand-painted sprites & particles */
export function getSharedImage(relPath: string): HTMLImageElement | null {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  let img = sharedImageCache.get(relPath);
  if (!img) {
    img = new Image();
    img.src = sharedAssetUrl(relPath);
    sharedImageCache.set(relPath, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/** Draw a Kenney CC0 soft-alpha particle sprite (zero allocation, optional additive bloom!) */
export function drawSharedParticle(
  ctx: CanvasRenderingContext2D,
  kind: SharedParticleKind,
  x: number,
  y: number,
  size: number,
  alpha = 1,
  rotation = 0,
  additive = false
): boolean {
  const img = getSharedImage(`assets/particles/${kind}.png`);
  if (!img) return false;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  if (additive) ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  if (rotation) ctx.rotate(rotation);
  ctx.drawImage(img, -size * 0.5, -size * 0.5, size, size);
  ctx.restore();
  return true;
}

const sfxPools = new Map<SharedSfxName, HTMLAudioElement[]>();
const sfxCursors = new Map<SharedSfxName, number>();

/** Play a real Kenney CC0 foley/UI sound effect with overlapping voice pooling */
export function playSharedSfx(name: SharedSfxName, vol = 0.42): void {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
  try {
    let pool = sfxPools.get(name);
    if (!pool) {
      const url = sharedAssetUrl(`assets/sfx/${name}.ogg`);
      pool = Array.from({ length: 3 }, () => {
        const a = new Audio(url);
        a.preload = 'auto';
        return a;
      });
      sfxPools.set(name, pool);
      sfxCursors.set(name, 0);
    }
    const idx = (sfxCursors.get(name) ?? 0) % pool.length;
    sfxCursors.set(name, idx + 1);
    const audio = pool[idx];
    audio.volume = Math.max(0, Math.min(1, vol));
    audio.currentTime = 0;
    void audio.play().catch(() => {});
  } catch {
    // Graceful silent fallback if autoplay locked
  }
}

function pickCuratedMp3Track(): string {
  if (typeof window === 'undefined') return 'audio/bgm_day.mp3';
  const p = window.location.pathname.toLowerCase();
  if (p.includes('neon-frontline') || p.includes('crowd-runner') || p.includes('number-tower')) {
    return 'audio/bgm_epic.mp3';
  }
  if (p.includes('pin-rescue') || p.includes('ricochet') || p.includes('draw-rescue')) {
    return 'audio/bgm_night.mp3';
  }
  return 'audio/bgm_day.mp3';
}

export type HapticPreset = 'tap' | 'good' | 'combo' | 'hit' | 'boss' | 'win' | 'fail' | 'chest';

export function haptic(preset: HapticPreset): void {
  // Layer crisp Kenney CC0 real foley/UI SFX on every game feedback event!
  switch (preset) {
    case 'tap':
      playSharedSfx('click', 0.24);
      break;
    case 'good':
      playSharedSfx('drop', 0.28);
      break;
    case 'combo':
      playSharedSfx('confirm', 0.3);
      break;
    case 'hit':
      playSharedSfx('punch', 0.36);
      break;
    case 'boss':
      playSharedSfx('plate', 0.44);
      break;
    case 'win':
      playSharedSfx('bell', 0.42);
      break;
    case 'fail':
      playSharedSfx('error', 0.36);
      break;
    case 'chest':
      playSharedSfx('confirm', 0.44);
      break;
  }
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
const PIANO_MELODY_HZ = [523.25, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 587.33, 659.25, 783.99, 880.0, 1174.66];
let pianoStepCursor = 0;

/** Play a sparkling rising-pitch harmonic combo chime (adapts to Arcade / Cartoon / Piano sound pack & feeds FEVER TIME!) */
export function playComboChime(comboIndex: number): void {
  const ctx = getAudioCtx();
  registerFeverHit();
  if (!ctx) return;
  const pack = loadSoundPack();
  const now = ctx.currentTime;
  const freq = PENTATONIC_HZ[Math.min(PENTATONIC_HZ.length - 1, Math.max(0, comboIndex))];

  if (pack === 'cartoon') {
    // Bouncy spring Boing + cartoon bubble Pop!
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.55, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.45, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.92, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.24);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
    return;
  }

  if (pack === 'piano') {
    // Soothing Music-Box / Electric Piano pentatonic melody chord!
    const note = PIANO_MELODY_HZ[pianoStepCursor++ % PIANO_MELODY_HZ.length];
    for (const [ratio, amp, decay] of [
      [1, 0.09, 0.52],
      [1.5, 0.036, 0.42],
      [2, 0.025, 0.3],
    ] as const) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note * ratio, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(amp, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + decay);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + decay + 0.03);
    }
    return;
  }

  // Default 'arcade': Fundamental bell + octave shimmer harmonic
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
  private mode: BgmMode = 'orchestral';
  private mp3El: HTMLAudioElement | null = null;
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
      const savedMode = localStorage.getItem(BGM_MODE_KEY);
      if (savedMode === 'orchestral' || savedMode === 'synth') {
        this.mode = savedMode;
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

  public getMode(): BgmMode {
    return this.mode;
  }

  public setMode(m: BgmMode): BgmMode {
    this.mode = m;
    try {
      localStorage.setItem(BGM_MODE_KEY, m);
    } catch {
      // ignore
    }
    if (!this.muted) {
      this.stop();
      this.start();
    }
    return this.mode;
  }

  public setVolume(v: number): number {
    this.volume = Math.max(0, Math.min(1, v));
    try {
      localStorage.setItem(BGM_VOL_KEY, this.volume.toFixed(2));
    } catch {
      // ignore
    }
    if (this.mp3El) {
      this.mp3El.volume = Math.min(1, this.volume * (this.intense ? 0.52 : 0.42));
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
    if (this.mp3El) {
      this.mp3El.volume = Math.min(1, this.volume * (this.intense ? 0.52 : 0.42));
      this.mp3El.playbackRate = this.intense ? 1.06 : 1.0;
    }
    if (this.active && !this.muted && this.mode === 'synth') {
      this.stop();
      this.start();
    }
  }

  private startSynthLoop(): void {
    if (this.timer !== null || typeof window === 'undefined') return;
    const ms = this.intense ? 148 : 178;
    this.timer = window.setInterval(() => this.tick(), ms);
  }

  public start(): void {
    if (this.muted || this.active || typeof window === 'undefined') return;
    this.active = true;
    if (this.mode === 'orchestral' && typeof Audio !== 'undefined') {
      try {
        if (!this.mp3El) {
          this.mp3El = new Audio(sharedAssetUrl(pickCuratedMp3Track()));
          this.mp3El.loop = true;
          this.mp3El.preload = 'auto';
        }
        this.mp3El.volume = Math.min(1, this.volume * (this.intense ? 0.52 : 0.42));
        this.mp3El.playbackRate = this.intense ? 1.06 : 1.0;
        void this.mp3El.play().catch(() => {
          // If MP3 cannot play (e.g. offline/blocked), seamlessly fall back to synth
          if (this.active && !this.muted) this.startSynthLoop();
        });
        return;
      } catch {
        // Fallback below
      }
    }
    this.startSynthLoop();
  }

  public stop(): void {
    this.active = false;
    if (this.mp3El) {
      try {
        this.mp3El.pause();
      } catch {
        // ignore
      }
    }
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

// =============================================================================
// Viral Growth Toolkit: Daily Global Seed, ?vs= Friend Challenge,
// Wordle Emoji Battle Cards, Fake-Ad Roasts & 1-Click PNG Boast Poster!
// =============================================================================

export const PUBLIC_ARCADE_URL = 'https://suyungsheng-kh.github.io/game/stickman-game/';

export const GAME_VIRAL_META: Record<string, { title: string; emoji: string }> = {
  pin: { title: '#01 拔插銷救人', emoji: '📍' },
  parking: { title: '#02 移車出庫', emoji: '🏎️' },
  barrage: { title: '#03 極限彈幕', emoji: '💥' },
  tower: { title: '#04 數字攻塔', emoji: '🏰' },
  draw: { title: '#05 一筆畫救援', emoji: '✏️' },
  runner: { title: '#06 倍增跑酷', emoji: '🏃' },
  sort: { title: '#07 彩虹試管分類', emoji: '🧪' },
  ricochet: { title: '#08 神射反彈狙擊', emoji: '🏹' },
  screw: { title: '#09 拔螺絲拆鐵板', emoji: '🔩' },
};

const FAKE_AD_ROASTS = [
  '你是手機假廣告裡請來的工讀生嗎？😂 再試一次雪恥！',
  '連廣告裡專挑 -15 紅門的火柴人都忍不住搖頭了！',
  '差一點就能一發入魂封神，快把紀錄搶回來！',
  '手滑沒關係，反正這裡零廣告，一秒重來直接雪恥！',
  '只有真正用腦的玩家才過得了這關，別被假廣告打敗！',
];

export function getFakeAdRoast(seed = Date.now()): string {
  return FAKE_AD_ROASTS[Math.abs(Math.floor(seed)) % FAKE_AD_ROASTS.length];
}

export function getDailySeedInfo(): { dayKey: number; label: string } {
  const d = new Date();
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return {
    dayKey: y * 10000 + m * 100 + day,
    label: `${String(m).padStart(2, '0')}/${String(day).padStart(2, '0')}`,
  };
}

/** Deterministic daily 5-stage indices across early/mid/late stages (same worldwide today!) */
export function getDailyStageIndices(slug: string, totalStages = 30, count = 5): number[] {
  const { dayKey } = getDailySeedInfo();
  let hash = dayKey >>> 0;
  for (let i = 0; i < slug.length; i++) {
    hash = ((hash * 31) ^ slug.charCodeAt(i)) >>> 0;
  }
  const rand = () => {
    hash = (hash + 0x6d2b79f5) >>> 0;
    let t = hash;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const buckets: [number, number][] = [
    [0, Math.min(4, totalStages - 1)],
    [Math.min(5, totalStages - 1), Math.min(9, totalStages - 1)],
    [Math.min(10, totalStages - 1), Math.min(14, totalStages - 1)],
    [Math.min(15, totalStages - 1), Math.min(19, totalStages - 1)],
    [Math.min(20, totalStages - 1), Math.min(26, totalStages - 1)],
  ];
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const [lo, hi] = buckets[i % buckets.length];
    const span = Math.max(1, hi - lo + 1);
    let pick = lo + Math.floor(rand() * span);
    while (out.includes(pick) && out.length < totalStages) {
      pick = (pick + 1) % totalStages;
    }
    out.push(pick);
  }
  return out;
}

export function getIncomingVsTarget(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const v = new URLSearchParams(window.location.search).get('vs');
    return v && v.trim() ? v.trim() : null;
  } catch {
    return null;
  }
}

export function getGlobalPercentile(stars: number, speedrunSec?: number | null): {
  pct: number;
  grade: string;
} {
  if (typeof speedrunSec === 'number' && speedrunSec > 0) {
    const pct = Math.max(55, Math.min(99, Math.round(100 - Math.max(1, (speedrunSec - 18) * 0.55))));
    const grade = speedrunSec <= 32 ? 'S+ 傳說神手' : speedrunSec <= 50 ? 'S 黃金極速王' : speedrunSec <= 75 ? 'A+ 街機老司機' : 'A 實機通關者';
    return { pct, grade };
  }
  const pct = stars <= 0 ? 0 : Math.min(99, Math.round(30 + Math.pow(Math.min(1, stars / 90), 0.62) * 69));
  const grade = stars >= 80 ? 'S+ 滿星終結者' : stars >= 45 ? 'S 黃金破關王' : stars >= 15 ? 'A+ 街機高手' : 'A 假廣告粉碎者';
  return { pct, grade };
}

export function buildViralShareText(opts: {
  gameSlug: string;
  totalStars: number;
  streak?: number;
  speedrunSec?: number | null;
  dailyLabel?: string;
}): string {
  const meta = GAME_VIRAL_META[opts.gameSlug] ?? { title: '火柴人街機', emoji: '🎮' };
  const { pct, grade } = getGlobalPercentile(opts.totalStars, opts.speedrunSec);
  const vsToken =
    typeof opts.speedrunSec === 'number' && opts.speedrunSec > 0
      ? `${opts.gameSlug}-${opts.speedrunSec.toFixed(1)}s`
      : `${opts.gameSlug}-${Math.max(9, opts.totalStars)}`;
  const vsUrl = `${PUBLIC_ARCADE_URL}?vs=${encodeURIComponent(vsToken)}`;

  if (typeof opts.speedrunSec === 'number' && opts.speedrunSec > 0) {
    return (
      `🔥 火柴人假廣告遊樂場｜${meta.emoji} ${meta.title}\n` +
      `📅 ${opts.dailyLabel ? `${opts.dailyLabel} 每日全球同題 5 關極速賽` : '5 關極速賽'}：⏱️ ${opts.speedrunSec.toFixed(1)} 秒全破！\n` +
      `🏆 評級：${grade}（擊敗全球 ${pct}% 玩家）\n` +
      `⭐⭐⭐⭐⭐ 5/5 CLEAR!\n` +
      `「廣告裡故意玩超爛氣死人，你敢破我的 ${opts.speedrunSec.toFixed(1)} 秒紀錄嗎？」\n` +
      `👉 ${vsUrl}`
    );
  }

  const filled = Math.min(5, Math.max(1, Math.round((opts.totalStars / 90) * 5)));
  const bar = '🟨'.repeat(filled) + '⬛'.repeat(5 - filled);
  return (
    `🔥 火柴人假廣告遊樂場｜${meta.emoji} ${meta.title}\n` +
    `⭐ 戰役星數：${opts.totalStars} / 90${pct > 0 ? `（擊敗全球 ${pct}% 玩家 · ${grade}）` : ''}\n` +
    `${opts.streak && opts.streak >= 2 ? `🔥 目前 ${opts.streak} 連勝中！\n` : ''}` +
    `📊 進度條：${bar}\n` +
    `「免看廣告直接實機開玩！你敢來破我的紀錄嗎？」\n` +
    `👉 ${vsUrl}`
  );
}

export async function copyViralText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  } catch {
    return false;
  }
}

export function downloadGamePosterPng(opts: {
  gameSlug: string;
  totalStars: number;
  streak: number;
  speedrunSec?: number | null;
}): void {
  if (typeof document === 'undefined') return;
  const meta = GAME_VIRAL_META[opts.gameSlug] ?? { title: '火柴人街機', emoji: '🎮' };
  const skinState = loadSkinState();
  const skin = STICKMAN_SKINS.find((s) => s.id === skinState.equipped) ?? STICKMAN_SKINS[0];
  const { pct, grade } = getGlobalPercentile(opts.totalStars, opts.speedrunSec);
  const W = 1080;
  const H = 1080;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  if (!ctx) return;

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0a0f2c');
  bg.addColorStop(0.55, '#13193b');
  bg.addColorStop(1, '#040611');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(148,163,184,0.08)';
  ctx.lineWidth = 2;
  for (let x = 0; x < W; x += 60) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y < H; y += 60) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(32, 32, W - 64, H - 64, 36);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.font = '900 28px "Noto Sans TC", system-ui, sans-serif';
  ctx.fillText('🔥 STICKMAN ARCADE HALL · 零假廣告實機挑戰', W / 2, 102);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px "Noto Sans TC", system-ui, sans-serif';
  ctx.fillText(`${meta.emoji} ${meta.title}`, W / 2, 184);

  // Equipped 2.5D Volumetric Stickman Hero
  const sx = W / 2;
  const sy = 445;
  ctx.fillStyle = 'rgba(251,191,36,0.24)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 88, 92, 20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.lineCap = 'round';
  const limb = skin.isRainbow ? '#34d399' : skin.limbColor;
  const band = skin.isRainbow ? '#f472b6' : skin.headbandColor;
  for (const pass of [{ w: 22, c: '#0f172a' }, { w: 13, c: limb }]) {
    ctx.strokeStyle = pass.c; ctx.lineWidth = pass.w;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 70); ctx.lineTo(sx, sy + 18);
    ctx.moveTo(sx, sy + 18); ctx.lineTo(sx - 36, sy + 84);
    ctx.moveTo(sx, sy + 18); ctx.lineTo(sx + 36, sy + 84);
    ctx.moveTo(sx, sy - 44); ctx.lineTo(sx - 56, sy - 80);
    ctx.moveTo(sx, sy - 44); ctx.lineTo(sx + 56, sy - 86);
    ctx.stroke();
  }
  const hg = ctx.createRadialGradient(sx - 14, sy - 122, 5, sx + 5, sy - 104, 42);
  hg.addColorStop(0, '#ffffff'); hg.addColorStop(0.6, '#f1f5f9'); hg.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = hg; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(sx, sy - 108, 38, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = band; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(sx, sy - 108, 34, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath(); ctx.arc(sx - 12, sy - 103, 5, 0, Math.PI * 2); ctx.arc(sx + 12, sy - 103, 5, 0, Math.PI * 2); ctx.fill();

  // Main Stat Card
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(110, 588, W - 220, 224, 28);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(
    typeof opts.speedrunSec === 'number' && opts.speedrunSec > 0
      ? `⏱️ ${opts.speedrunSec.toFixed(1)}s 極速全破`
      : `⭐ ${opts.totalStars} / 90 星`,
    W / 2,
    662
  );
  ctx.fillStyle = '#38bdf8';
  ctx.font = '900 32px "Noto Sans TC", system-ui, sans-serif';
  ctx.fillText(
    `${grade}${pct > 0 ? `  ·  🏆 擊敗全球 ${pct}% 玩家` : ''}${opts.streak >= 2 ? `  ·  🔥 ${opts.streak} 連勝` : ''}`,
    W / 2,
    746
  );

  ctx.fillStyle = '#fda4af';
  ctx.font = '900 30px "Noto Sans TC", system-ui, sans-serif';
  ctx.fillText('「廣告裡故意玩超爛氣死人，你敢來破我的紀錄嗎？」', W / 2, 886);

  ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(180, 932, W - 360, 74, 37);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 30px system-ui, monospace';
  ctx.fillText('👉  suyungsheng-kh.github.io/game/stickman-game', W / 2, 969);

  const link = document.createElement('a');
  link.download = `stickman-${opts.gameSlug}-poster.png`;
  link.href = cv.toDataURL('image/png');
  link.click();
}

// =============================================================================
// Safe Per-Stage Randomness: Golden Lucky Events + Endless Roguelite Mutators!
// =============================================================================

export interface StageLuckyEvent {
  id: 'double_gold' | 'speed_bonus' | 'star3_jackpot' | 'lucky_target';
  badge: string;
  desc: string;
  coinMult: number;
  bonusCoins: number;
}

const LUCKY_EVENT_POOL: StageLuckyEvent[] = [
  {
    id: 'double_gold',
    badge: '✨ 黃金雙倍奇遇',
    desc: '本局觸發黃金光環：過關金幣直接 ×2.0！',
    coinMult: 2,
    bonusCoins: 0,
  },
  {
    id: 'speed_bonus',
    badge: '⚡ 閃電紅包奇遇',
    desc: '本局觸發閃電紅包：順手通關額外 +90 💰！',
    coinMult: 1,
    bonusCoins: 90,
  },
  {
    id: 'star3_jackpot',
    badge: '🌟 滿星彩蛋奇遇',
    desc: '本局觸發滿星大紅包：三星通關額外 +120 💰！',
    coinMult: 1,
    bonusCoins: 120,
  },
  {
    id: 'lucky_target',
    badge: '🎯 黃金彩蛋降臨',
    desc: '關卡中刷出黃金紅利彩蛋：觸發或過關拿 +80 💰！',
    coinMult: 1,
    bonusCoins: 80,
  },
];

export function rollStageLuckyEvent(forceChance = 0.45): StageLuckyEvent | null {
  if (Math.random() > forceChance) return null;
  const pick = LUCKY_EVENT_POOL[Math.floor(Math.random() * LUCKY_EVENT_POOL.length)];
  return { ...pick };
}

export interface EndlessMutatorCard {
  id: 'gold_rush' | 'vault_drop' | 'streak_shield' | 'fever_dice' | 'bounty_hunter' | 'lucky_charm';
  emoji: string;
  title: string;
  tag: string;
  desc: string;
  accent: string;
  coinMult?: number;
  flatBonus?: number;
  instantVaultCoins?: number;
  streakBoost?: number;
  floorsDuration: number;
}

export const ENDLESS_MUTATORS: EndlessMutatorCard[] = [
  {
    id: 'gold_rush',
    emoji: '🔥',
    title: '豪賭黃金狂潮',
    tag: '金幣 ×2.5',
    desc: '接下來 2 層無盡過關金幣全面 ×2.5 倍！',
    accent: 'from-amber-500/25 to-rose-500/25 border-amber-400/70',
    coinMult: 2.5,
    floorsDuration: 2,
  },
  {
    id: 'vault_drop',
    emoji: '🧲',
    title: '跨作金庫空投',
    tag: '立刻 +120 💰',
    desc: '立即向全 9 作通用金庫空投 +120 💰，換造型更輕鬆！',
    accent: 'from-cyan-500/25 to-blue-500/25 border-cyan-400/70',
    instantVaultCoins: 120,
    floorsDuration: 1,
  },
  {
    id: 'streak_shield',
    emoji: '🛡️',
    title: '連勝火焰增壓',
    tag: '連勝 +2 層',
    desc: '立刻把連勝火焰衝高 +2，直接啟動更高金幣倍率！',
    accent: 'from-emerald-500/25 to-teal-500/25 border-emerald-400/70',
    streakBoost: 2,
    floorsDuration: 2,
  },
  {
    id: 'fever_dice',
    emoji: '🎲',
    title: '奇蹟幸運骰',
    tag: '隨機 80~240 💰',
    desc: '擲出幸運金骰！立刻獲得隨機高額賞金並灑滿煙火！',
    accent: 'from-fuchsia-500/25 to-purple-500/25 border-fuchsia-400/70',
    instantVaultCoins: 140,
    floorsDuration: 1,
  },
  {
    id: 'bounty_hunter',
    emoji: '👑',
    title: '魔王懸賞契約',
    tag: '每層 +90 💰',
    desc: '接下來 3 層每次過關額外領取 +90 💰 懸賞紅利！',
    accent: 'from-yellow-500/25 to-orange-500/25 border-yellow-400/70',
    flatBonus: 90,
    floorsDuration: 3,
  },
  {
    id: 'lucky_charm',
    emoji: '✨',
    title: '奇遇保底護符',
    tag: '必出雙倍彩蛋',
    desc: '接下來 2 層 100% 必出黃金奇遇（過關金幣 ×2.0）！',
    accent: 'from-violet-500/25 to-pink-500/25 border-violet-400/70',
    coinMult: 2.0,
    floorsDuration: 2,
  },
];

export function pickThreeMutators(): EndlessMutatorCard[] {
  const pool = [...ENDLESS_MUTATORS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}

export function applyMutatorImmediateEffect(gameSlug: string, card: EndlessMutatorCard): {
  instantCoins: number;
  toast: string;
} {
  haptic('chest');
  playComboChime(6);
  if (card.id === 'fever_dice') {
    const rolled = 80 + Math.floor(Math.random() * 17) * 10; // 80..240
    addSharedWalletCoins(rolled);
    return { instantCoins: rolled, toast: `🎲 奇蹟幸運骰擲出 +${rolled} 💰 已匯入跨作金庫！` };
  }
  if (card.instantVaultCoins) {
    addSharedWalletCoins(card.instantVaultCoins);
    return {
      instantCoins: card.instantVaultCoins,
      toast: `🧲 空投成功！+${card.instantVaultCoins} 💰 已匯入跨 9 作通用金庫！`,
    };
  }
  if (card.streakBoost) {
    for (let i = 0; i < card.streakBoost; i++) recordStreakWin(gameSlug);
    return { instantCoins: 0, toast: `🛡️ 連勝火焰 +${card.streakBoost}！金幣倍率瞬間暴衝！` };
  }
  return {
    instantCoins: 0,
    toast: `${card.emoji} 已裝備無盡詞綴【${card.title}】(${card.tag})！`,
  };
}

// =============================================================================
// #3 Three Synthesized Toy Sound Packs (Arcade / Cartoon / Healing Piano)
// =============================================================================

export type SoundPackId = 'arcade' | 'cartoon' | 'piano';

export interface SoundPackDef {
  id: SoundPackId;
  emoji: string;
  name: string;
  desc: string;
}

export const SOUND_PACKS: SoundPackDef[] = [
  { id: 'arcade', emoji: '🎮', name: '經典街機', desc: '清脆復古街機升調鈴音' },
  { id: 'cartoon', emoji: '🦆', name: '爆笑卡通', desc: '彈簧 Boing、滑哨與搞笑呱呱聲' },
  { id: 'piano', emoji: '🎹', name: '療癒鋼琴', desc: '每次操作自動串出音樂盒鋼琴旋律' },
];

const SOUND_PACK_KEY = 'stickman_arcade_sound_pack_v1';

export function loadSoundPack(): SoundPackId {
  try {
    const v = localStorage.getItem(SOUND_PACK_KEY);
    if (v === 'arcade' || v === 'cartoon' || v === 'piano') return v;
  } catch {
    // ignore
  }
  return 'arcade';
}

export function setSoundPack(pack: SoundPackId): SoundPackId {
  try {
    localStorage.setItem(SOUND_PACK_KEY, pack);
  } catch {
    // ignore
  }
  playPackSfx('cheer');
  return pack;
}

export function playPackSfx(kind: 'boing' | 'fail' | 'fever' | 'cheer'): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const pack = loadSoundPack();
  const now = ctx.currentTime;

  if (kind === 'fail') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    if (pack === 'cartoon') {
      // Hilarious downward slide whistle + rubber bonk!
      osc.type = 'sine';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(175, now + 0.34);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    } else if (pack === 'piano') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(329.63, now);
      osc.frequency.setValueAtTime(293.66, now + 0.12);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.28);
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    }
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
    return;
  }

  if (kind === 'fever') {
    const notes = pack === 'piano' ? [523.25, 659.25, 783.99, 1046.5, 1318.51] : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = pack === 'cartoon' ? 'sine' : 'triangle';
      const t0 = now + idx * 0.055;
      osc.frequency.setValueAtTime(f, t0);
      if (pack === 'cartoon') osc.frequency.exponentialRampToValueAtTime(f * 1.25, t0 + 0.14);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.095, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.26);
    });
    return;
  }

  // 'boing' or 'cheer'
  playComboChime(kind === 'cheer' ? 4 : 2);
}

// =============================================================================
// #2 Live Viewer Roast Danmaku + 18-Entry Gag Fail Museum (0/18)
// =============================================================================

export interface GagFailDef {
  id: string;
  gameSlug: string;
  emoji: string;
  title: string;
  roast: string;
}

export const GAG_FAIL_CATALOG: GagFailDef[] = [
  { id: 'pin_lava', gameSlug: 'pin', emoji: '🔥', title: '岩漿泡湯浴', roast: '笑死把火柴人拿去泡岩漿溫泉 😂' },
  { id: 'pin_goblin', gameSlug: 'pin', emoji: '👹', title: '哥布林下午茶', roast: '哥布林：感謝外送免費火柴人 🍖' },
  { id: 'park_ped', gameSlug: 'parking', emoji: '📱', title: '撞飛低頭族', roast: '路人：我只是滑個手機怎麼飛起來了 📱' },
  { id: 'park_cone', gameSlug: 'parking', emoji: '🚧', title: '三角錐殺手', roast: '駕照是不是雞腿換的啊 🚗💨' },
  { id: 'bar_wave', gameSlug: 'barrage', emoji: '💥', title: '彈幕海淹沒', roast: '沒刷 +99 紫晶牆的下場 😂' },
  { id: 'bar_wall', gameSlug: 'barrage', emoji: '🧱', title: '只顧打 +1 牆', roast: '右邊 +99 這麼大竟然不刷！？' },
  { id: 'tow_math', gameSlug: 'tower', emoji: '🧮', title: '體育老師教數學', roast: '12 < 15 都衝過去，廣告工讀生是你！' },
  { id: 'tow_curse', gameSlug: 'tower', emoji: '💀', title: '沒拿聖盾硬扛咒', roast: '除以 2 詛咒直接把戰力腰斬啦 💀' },
  { id: 'draw_bee', gameSlug: 'draw', emoji: '🐝', title: '蜂窩頭慘案', roast: '蜜蜂：謝謝你的漏風愛心小窩 🐝' },
  { id: 'draw_rock', gameSlug: 'draw', emoji: '🪨', title: '紙片人壓扁', roast: '這條線根本扛不住滾石啊 🪨😂' },
  { id: 'run_red', gameSlug: 'runner', emoji: '🚪', title: '紅門真香工讀生', roast: '明明有 ×2 藍門怎麼跑進 -15 紅門啦 😂' },
  { id: 'run_saw', gameSlug: 'runner', emoji: '⚙️', title: '電鋸理髮師', roast: '千人軍團一秒被剃成平頭 ⚙️' },
  { id: 'sort_jam', gameSlug: 'sort', emoji: '🧪', title: '暗黑料理調酒師', roast: '這杯八色混搭魔藥誰敢喝啦 🧪' },
  { id: 'sort_cork', gameSlug: 'sort', emoji: '🔒', title: '軟木塞卡死', roast: '按 Z 悔棋不用錢啦 🤣' },
  { id: 'rico_hostage', gameSlug: 'ricochet', emoji: '🆘', title: '人質：我謝謝你喔', roast: '反派還沒死先把人質帶走了 🆘😂' },
  { id: 'rico_ammo', gameSlug: 'ricochet', emoji: '🔫', title: '描邊大師空包彈', roast: '人體描邊藝術家認證 🎯' },
  { id: 'screw_jam', gameSlug: 'screw', emoji: '🔩', title: '螺絲全鎖死', roast: '恭喜成功把自己鎖在工坊裡 🔩' },
  { id: 'screw_lock', gameSlug: 'screw', emoji: '🔧', title: '硬拔金鎖手抽筋', roast: '金鎖要先拆別塊板才能開啦 🔧😂' },
];

const GAG_STORAGE_KEY = 'stickman_arcade_gags_v1';

export function loadUnlockedGags(): string[] {
  try {
    const raw = localStorage.getItem(GAG_STORAGE_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return arr.map(String);
    }
  } catch {
    // ignore
  }
  return [];
}

const VIEWER_DANMAKU_POOL = [
  '這操作是假廣告工讀生吧 😂',
  '笑死竟然真的翻車了 🤣',
  '我阿嬤都比你會玩啦 👵',
  '主播冷靜！按 R 一秒雪恥！',
  '人質／火柴人：我謝謝你喔 💦',
  '沒關係反正這裡零廣告，再來！',
  '這波翻車操作我給 100 分 🤡',
  '觀眾席全員笑翻 wwwww',
];

export function triggerGagFail(gameSlug: string, reasonHint?: string): GagFailDef | null {
  playPackSfx('fail');
  const candidates = GAG_FAIL_CATALOG.filter((g) => g.gameSlug === gameSlug);
  const unlocked = loadUnlockedGags();
  let pick =
    (reasonHint && reasonHint.includes('人質')
      ? candidates.find((c) => c.id === 'rico_hostage')
      : undefined) ||
    candidates.find((c) => !unlocked.includes(c.id)) ||
    candidates[Math.floor(Math.random() * Math.max(1, candidates.length))] ||
    GAG_FAIL_CATALOG[0];

  let isNew = false;
  if (pick && !unlocked.includes(pick.id)) {
    isNew = true;
    unlocked.push(pick.id);
    try {
      localStorage.setItem(GAG_STORAGE_KEY, JSON.stringify(unlocked));
    } catch {
      // ignore
    }
  }
  // Consolation coin reward so failing feels hilarious & rewarding!
  addSharedWalletCoins(15);

  const lines = [
    pick.roast,
    VIEWER_DANMAKU_POOL[Math.floor(Math.random() * VIEWER_DANMAKU_POOL.length)],
    VIEWER_DANMAKU_POOL[(Math.floor(Math.random() * VIEWER_DANMAKU_POOL.length) + 3) % VIEWER_DANMAKU_POOL.length],
    '🎁 翻車安慰獎 +15 💰 已入帳！',
  ];
  spawnViewerDanmaku(lines);
  if (isNew) {
    showStickmanDramaQuip(`🤡 解鎖翻車圖鑑【${pick.emoji} ${pick.title}】+15💰！`, 'gag');
  } else {
    showStickmanDramaQuip(pick.roast, 'gag');
  }
  return pick;
}

// =============================================================================
// #5 Pure-Joy FEVER TIME + #1 Living Stickman Drama + Global DOM Fun Overlay
// =============================================================================

let feverComboCount = 0;
let feverLastHitMs = 0;
let feverUntilMs = 0;
let feverEndTimer: number | null = null;
let overlayRoot: HTMLDivElement | null = null;
let feverBannerEl: HTMLDivElement | null = null;
let quipEl: HTMLDivElement | null = null;
let quipTimer: number | null = null;
let idleWatcherBound = false;
let idleTimer: number | null = null;

const VICTORY_QUIPS = [
  '輕鬆拿下！這比假廣告簡單多了 😎',
  '完美操作！下一個挑戰在哪？🔥',
  '手速快到連自己都怕 ⚡',
  '這就是實機玩家的實力！👑',
  '太絲滑了，根本藝術品 ✨',
];

const IDLE_QUIPS = [
  '還在算嗎？我快站到睡著了 💤',
  '偷偷告訴你：這關其實有好幾種解法喔 👀',
  '卡關了可以點上方「💡 提示」或「🎲 換題」喔！',
  '火柴人伸懶腰中……快出招吧！🤸',
];

function pickVictoryQuip(streak: number): string {
  if (streak >= 3) return `🔥 ${streak} 連勝制霸中！誰來阻止我！！`;
  return VICTORY_QUIPS[Math.floor(Math.random() * VICTORY_QUIPS.length)];
}

export function isFeverActive(): boolean {
  return Date.now() < feverUntilMs;
}

export function getFeverCoinMultiplier(): number {
  return isFeverActive() ? 1.5 : 1.0;
}

function ensureFunOverlay(): HTMLDivElement | null {
  if (typeof document === 'undefined') return null;
  if (overlayRoot && document.body.contains(overlayRoot)) return overlayRoot;

  if (!document.getElementById('stickman-fun-styles')) {
    const style = document.createElement('style');
    style.id = 'stickman-fun-styles';
    style.textContent = `
      @keyframes smDanmakuFly {
        0% { transform: translateX(102vw); opacity: 0.95; }
        100% { transform: translateX(-115%); opacity: 0.92; }
      }
      @keyframes smFeverBorder {
        0% { box-shadow: inset 0 0 38px rgba(250, 204, 21, 0.72), inset 0 0 12px rgba(244, 63, 94, 0.85); }
        50% { box-shadow: inset 0 0 46px rgba(217, 70, 239, 0.78), inset 0 0 16px rgba(56, 189, 248, 0.9); }
        100% { box-shadow: inset 0 0 38px rgba(250, 204, 21, 0.72), inset 0 0 12px rgba(244, 63, 94, 0.85); }
      }
      @keyframes smQuipPop {
        0% { transform: translateY(14px) scale(0.92); opacity: 0; }
        100% { transform: translateY(0) scale(1); opacity: 1; }
      }
    `;
    document.head.appendChild(style);
  }

  overlayRoot = document.createElement('div');
  overlayRoot.id = 'stickman-fun-overlay';
  overlayRoot.style.cssText =
    'position:fixed;inset:0;pointer-events:none;z-index:9998;overflow:hidden;font-family:"Noto Sans TC",system-ui,sans-serif;';
  document.body.appendChild(overlayRoot);

  feverBannerEl = document.createElement('div');
  feverBannerEl.style.cssText =
    'position:fixed;top:12px;left:50%;transform:translateX(-50%);display:none;padding:6px 18px;border-radius:999px;background:linear-gradient(90deg,#f59e0b,#ec4899,#38bdf8);color:#020617;font-weight:900;font-size:13px;letter-spacing:0.06em;box-shadow:0 0 26px rgba(250,204,21,0.7);border:2px solid #fef08a;';
  overlayRoot.appendChild(feverBannerEl);

  quipEl = document.createElement('div');
  quipEl.style.cssText =
    'position:fixed;left:16px;bottom:16px;display:none;max-width:300px;padding:9px 14px;border-radius:18px 18px 18px 4px;background:rgba(15,23,42,0.92);color:#fef08a;border:2px solid #fbbf24;font-size:12px;font-weight:900;box-shadow:0 10px 26px rgba(0,0,0,0.45);';
  overlayRoot.appendChild(quipEl);

  if (!idleWatcherBound && typeof window !== 'undefined') {
    idleWatcherBound = true;
    const resetIdle = () => {
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        if (document.visibilityState === 'visible') {
          showStickmanDramaQuip(IDLE_QUIPS[Math.floor(Math.random() * IDLE_QUIPS.length)], 'idle');
        }
      }, 11000);
    };
    window.addEventListener('pointerdown', resetIdle, { passive: true });
    window.addEventListener('keydown', resetIdle, { passive: true });
    resetIdle();
  }

  return overlayRoot;
}

export function spawnViewerDanmaku(lines: string[]): void {
  const root = ensureFunOverlay();
  if (!root) return;
  const palette = ['#fef08a', '#ffffff', '#7dd3fc', '#fda4af', '#a7f3d0'];
  lines.forEach((line, idx) => {
    const el = document.createElement('div');
    const topPct = 14 + ((idx * 11 + Math.floor(Math.random() * 8)) % 48);
    const dur = 4.2 + Math.random() * 1.6;
    el.textContent = `💬 ${line}`;
    el.style.cssText = `position:fixed;top:${topPct}%;left:0;white-space:nowrap;font-size:16px;font-weight:900;color:${palette[idx % palette.length]};text-shadow:0 2px 6px rgba(0,0,0,0.92),0 0 2px #020617;animation:smDanmakuFly ${dur.toFixed(2)}s linear ${(idx * 0.28).toFixed(2)}s forwards;`;
    root.appendChild(el);
    window.setTimeout(() => el.remove(), Math.ceil((dur + idx * 0.28 + 0.3) * 1000));
  });
}

export function showStickmanDramaQuip(text: string, tone: 'idle' | 'cheer' | 'gag' = 'cheer'): void {
  ensureFunOverlay();
  if (!quipEl) return;
  const prefix = tone === 'gag' ? '🤡 火柴人吐槽：' : tone === 'idle' ? '🥱 火柴人：' : '😎 火柴人：';
  quipEl.textContent = `${prefix}${text}`;
  quipEl.style.borderColor = tone === 'gag' ? '#fb7185' : tone === 'idle' ? '#38bdf8' : '#fbbf24';
  quipEl.style.color = tone === 'gag' ? '#fecdd3' : tone === 'idle' ? '#bae6fd' : '#fef08a';
  quipEl.style.display = 'block';
  quipEl.style.animation = 'smQuipPop 0.24s ease-out';
  if (quipTimer !== null) window.clearTimeout(quipTimer);
  quipTimer = window.setTimeout(() => {
    if (quipEl) quipEl.style.display = 'none';
  }, 3400);
}

export function registerFeverHit(customLabel?: string): void {
  const now = Date.now();
  if (now - feverLastHitMs <= 5200) {
    feverComboCount += 1;
  } else {
    feverComboCount = 1;
  }
  feverLastHitMs = now;

  if (feverComboCount >= 3 && !isFeverActive()) {
    feverUntilMs = now + 8000;
    feverComboCount = 0;
    addSharedWalletCoins(15);
    arcadeBgm.setIntense(true);
    playPackSfx('fever');
    const root = ensureFunOverlay();
    if (root && feverBannerEl) {
      root.style.animation = 'smFeverBorder 0.7s ease-in-out infinite';
      feverBannerEl.textContent = customLabel
        ? `🔥 FEVER TIME!! ${customLabel} · 全操作金幣 +50% +15💰`
        : '🔥 FEVER TIME!! 連擊狂熱啟動 · 金幣 +50% (+15💰)';
      feverBannerEl.style.display = 'block';
      spawnViewerDanmaku(['🔥 FEVER TIME!! 主播開無雙啦！', '這節奏太神了吧 UNSTOPPABLE!! ⚡']);
    }
    if (feverEndTimer !== null) window.clearTimeout(feverEndTimer);
    feverEndTimer = window.setTimeout(() => {
      arcadeBgm.setIntense(false);
      if (overlayRoot) overlayRoot.style.animation = '';
      if (feverBannerEl) feverBannerEl.style.display = 'none';
    }, 8000);
  }
}
