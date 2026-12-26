export type Team = 1 | 2; // 1 = Yellow (Player / Bottom), 2 = Blue (Enemy / Top)

export type GameMode = 'campaign' | 'roguelike' | 'classic' | 'sandbox';

export type ArenaRuleId =
  | 'balanced'
  | 'mirrored'
  | 'multiply_blitz'
  | 'fortress_siege'
  | 'ricochet_storm'
  | 'twin_boss';

export type BoxTier = 'blue' | 'cyan' | 'gold' | 'purple' | 'mythic';

export type BoxEffectKind = 'add' | 'multiply';

export interface SideBox {
  id: number; // 0..3 left (top to bottom), 4..7 right (top to bottom)
  side: 'left' | 'right';
  slotIndex: number; // 0..3 from top to bottom
  x: number;
  y: number;
  width: number;
  height: number;
  wallYMin: number;
  wallYMax: number;
  kind: BoxEffectKind;
  value: number; // e.g. 1, 5, 25, 99, or 2 (for x2 multiply)
  enemyBaseValue: number; // un-upgraded value used by AI in roguelike mode so player upgrades never buff AI
  owner: Team | 0; // 1 = Yellow frontline, 2 = Blue frontline, 0 = contested
  tier: BoxTier;
  charge: number; // current charge progress (0 .. maxCharge)
  maxCharge: number; // primary wall hits required to trigger
  cooldown: number; // remaining post-trigger cooldown seconds
  maxCooldown: number; // total cooldown duration after trigger
  lastTeam: Team; // which team currently owns the charge bar
  flashTimer: number; // visual flash when hit or triggered
  triggerPulse: number; // 0..1 animation when triggered
}

export interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  team: Team;
  bouncesLeft: number;
  pierceLeft: number;
  splashRadius: number; // 0 = single cell, 1 = 3x3 cross, 2 = 3x3 full + cross
  speed: number;
  isBonus: boolean;
}

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface CannonState {
  team: Team;
  x: number;
  y: number;
  angle: number; // radians; for bottom cannon -PI/2 is straight up; for top cannon +PI/2 is straight down
  sweepDir: 1 | -1;
  fireCooldown: number;
  overdriveCooldown: number;
  bonusAmmoQueue: number; // queued bonus bullets from wall multiplier boxes
  recoil: number; // 0..1 visual barrel kickback
  coreHp: number;
  maxCoreHp: number;
  // Upgradable stats
  fireRate: number; // volleys per second
  multishot: number; // bullets per normal volley
  bulletSpeed: number;
  maxBounces: number;
  pierce: number;
  splashRadius: number;
  chargePower: number; // charge added per primary wall hit (default 1)
  sideTurrets: number; // 0, 1, or 2 auxiliary wall-farming barrels
}

export type CardRarity = 'rare' | 'epic' | 'legendary';

export interface UpgradeCard {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  rarity: CardRarity;
  icon: string;
  maxStacks?: number;
}

export interface SandboxConfig {
  yellowAutoAim: boolean;
  yellowFireRate: number;
  yellowMultishot: number;
  blueFireRate: number;
  blueMultishot: number;
  chargeSensitivity: number; // multiplier on charge speed (0.5x .. 5x)
  bulletSpeedMultiplier: number;
  allowBonusChain: boolean; // whether bonus bullets can re-charge walls (runaway mode)
}

export interface GameSnapshot {
  mode: GameMode;
  wave: number;
  campaignLevelId: number;
  campaignTitle: string;
  ruleBadge: string;
  enemyTitle: string;
  lastStandActive: boolean;
  paused: boolean;
  speedMultiplier: 1 | 2 | 3;
  autoSweep: boolean;
  autoSweepPower: number; // 自動擺頭時的火力倍率（1 = 不打折）
  muted: boolean;
  yellowRatio: number; // 0..100
  blueRatio: number; // 0..100
  yellowAmmoQueue: number;
  blueAmmoQueue: number;
  yellowCoreHp: number;
  yellowMaxCoreHp: number;
  blueCoreHp: number;
  blueMaxCoreHp: number;
  activeBullets: number;
  xp: number;
  xpToNext: number;
  level: number;
  totalCaptures: number;
  pendingLevelUps: number;
  outcome: 'playing' | 'victory' | 'defeat';
  acquiredCards: Record<string, number>;
  activeSynergies: string[];
  empCharge: number; // 0..100 active ultimate gauge
  selectedBoxId: number | null;
}
