import { sound } from './audio';
import { arcadeBgm, drawSharedParticle, getActiveSkinColors, getSharedImage, haptic, playComboChime } from './arcadeJuice';
import { BarrageCampaignLevel } from './campaignLevels';
import {
  Bullet,
  CannonState,
  FloatingText,
  GameMode,
  GameSnapshot,
  SandboxConfig,
  SideBox,
  Spark,
  Team,
} from './types';
import {
  applyUpgradeCard,
  cooldownForBox,
  maxChargeForBox,
  tierForBox,
} from './upgrades';

export const CANVAS_W = 576; // 16 * 36
export const CANVAS_H = 864; // 24 * 36

// Cached Nano Banana Sci-Fi Orbital Arena Deck Backdrop
let barrageStageBgImg: HTMLImageElement | null = null;
function getBarrageStageBg(): HTMLImageElement | null {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  if (!barrageStageBgImg) {
    barrageStageBgImg = new Image();
    barrageStageBgImg.src = './art/stage-bg.jpg';
  }
  return barrageStageBgImg.complete && barrageStageBgImg.naturalWidth > 0 ? barrageStageBgImg : null;
}
export const MAJOR_GRID = 36;
export const CELL_SIZE = 9; // 4x4 fine cells per major grid square
export const GRID_W = CANVAS_W / CELL_SIZE; // 64
export const GRID_H = CANVAS_H / CELL_SIZE; // 96

export const X_LEFT = 144; // 4 * 36
export const X_RIGHT = 432; // 12 * 36
export const Y_CORR_TOP = 252; // 7 * 36
export const Y_CORR_BOT = 612; // 17 * 36
export const Y_MID = 432; // 12 * 36

// Exact Pythagorean circle: 144^2 + 252^2 = 84240 = 288^2 + 36^2
export const DOME_R_SQ = 144 * 144 + 252 * 252; // 84240
export const DOME_R = Math.sqrt(DOME_R_SQ); // ~290.24128

const TOP_CANNON_X = 288;
const TOP_CANNON_Y = 30;
const BOT_CANNON_X = 288;
const BOT_CANNON_Y = 834;
const CANNON_BASE_R = 40;

interface WallSeg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  sampleGx: number;
  sampleGy: number;
}

interface DualCharge {
  yellow: number;
  blue: number;
}

export class NeonTerritoryEngine {
  public mode: GameMode = 'roguelike';
  public wave: number = 1;
  public paused: boolean = false;
  public speedMultiplier: 1 | 2 | 3 = 1;
  public autoSweep: boolean = true;
  public pointerActive: boolean = false;
  public pointerX: number = 288;
  public pointerY: number = 432;

  public inArena = new Uint8Array(GRID_W * GRID_H);
  public grid = new Uint8Array(GRID_W * GRID_H); // 0 = outside, 1 = Yellow, 2 = Blue
  public totalArenaCells = 0;
  public yellowCells = 0;
  public blueCells = 0;

  public boxes: SideBox[] = [];
  private boxCharges: DualCharge[] = [];
  public selectedBoxId: number | null = null;

  public player!: CannonState;
  public enemy!: CannonState;

  public bullets: Bullet[] = [];
  public sparks: Spark[] = [];
  public floatingTexts: FloatingText[] = [];

  public xp = 0;
  public xpToNext = 110;
  public level = 1;
  public totalCaptures = 0;
  public pendingLevelUps = 0;
  public outcome: 'playing' | 'victory' | 'defeat' = 'playing';
  public acquiredCards: Record<string, number> = {};
  public enemyTitle = '火柴人哨戒兵';
  public campaignLevelId = 1;
  public campaignTitle = '';
  public ruleBadge = '';
  private campaignIsBoss = false;
  public lastStandActive = false;
  public feverCharge = 0; // 0..100
  public feverTimer = 0; // >0 while 4s FEVER active
  public empCharge = 45; // 0..100 Vampire Survivors / Archero Active EMP Nova Ultimate!
  private empWaveAnim = 0; // >0 expanding EMP shockwave ring (0..1)
  public activeSynergies: string[] = [];
  private boxCombo = 0;
  private flashAlpha = 0;
  private animTime = 0;

  public sandbox: SandboxConfig = {
    yellowAutoAim: true,
    yellowFireRate: 3.8,
    yellowMultishot: 2,
    blueFireRate: 3.6,
    blueMultishot: 2,
    chargeSensitivity: 1.0,
    bulletSpeedMultiplier: 1.0,
    allowBonusChain: false,
  };

  private wallSegments: WallSeg[] = [];
  private maxBullets = 900;
  private enemyBurstTimer = 8.0;

  constructor() {
    this.precomputeArenaMaskAndWalls();
    this.initBoxesForMode('roguelike');
    this.startGame('roguelike', 1, true);
  }

  public isPointInArena(x: number, y: number, pad = 0): boolean {
    if (x < 0 || x > CANVAS_W || y < 0 || y > CANVAS_H) return false;
    if (y >= Y_CORR_TOP && y <= Y_CORR_BOT) {
      return x >= X_LEFT - pad && x <= X_RIGHT + pad;
    }
    const rLimit = DOME_R + pad;
    if (y < Y_CORR_TOP) {
      const dx = x - 288;
      const dy = y - 0;
      return dx * dx + dy * dy <= rLimit * rLimit;
    }
    const dx = x - 288;
    const dy = y - CANVAS_H;
    return dx * dx + dy * dy <= rLimit * rLimit;
  }

  private precomputeArenaMaskAndWalls() {
    let count = 0;
    for (let gy = 0; gy < GRID_H; gy++) {
      const cy = (gy + 0.5) * CELL_SIZE;
      for (let gx = 0; gx < GRID_W; gx++) {
        const cx = (gx + 0.5) * CELL_SIZE;
        const idx = gy * GRID_W + gx;
        // Slight +4.5px pad so clipped circular dome edges have zero dark sub-cell gaps
        if (this.isPointInArena(cx, cy, 4.5)) {
          this.inArena[idx] = 1;
          count++;
        } else {
          this.inArena[idx] = 0;
        }
      }
    }
    this.totalArenaCells = count;

    // Precompute outer glowing wall segments for dynamic Yellow/Blue neon border
    const segs: WallSeg[] = [];

    // Left straight corridor wall (x = X_LEFT, y = 252..612)
    for (let y = Y_CORR_TOP; y < Y_CORR_BOT; y += CELL_SIZE) {
      const gy = Math.min(GRID_H - 1, Math.floor((y + 4.5) / CELL_SIZE));
      const gx = Math.floor((X_LEFT + 4.5) / CELL_SIZE);
      segs.push({ x1: X_LEFT, y1: y, x2: X_LEFT, y2: y + CELL_SIZE, sampleGx: gx, sampleGy: gy });
    }
    // Right straight corridor wall (x = X_RIGHT, y = 252..612)
    for (let y = Y_CORR_TOP; y < Y_CORR_BOT; y += CELL_SIZE) {
      const gy = Math.min(GRID_H - 1, Math.floor((y + 4.5) / CELL_SIZE));
      const gx = Math.floor((X_RIGHT - 4.5) / CELL_SIZE);
      segs.push({ x1: X_RIGHT, y1: y, x2: X_RIGHT, y2: y + CELL_SIZE, sampleGx: gx, sampleGy: gy });
    }

    // Top dome arcs: center (288, 0), radius DOME_R
    // Left arc: angle from PI - asin(36/DOME_R) down to PI - acos(144/DOME_R)
    const topLeftStart = Math.atan2(36, -288);
    const topLeftEnd = Math.atan2(Y_CORR_TOP, X_LEFT - 288);
    const stepsArc = 28;
    for (let i = 0; i < stepsArc; i++) {
      const a1 = topLeftStart + ((topLeftEnd - topLeftStart) * i) / stepsArc;
      const a2 = topLeftStart + ((topLeftEnd - topLeftStart) * (i + 1)) / stepsArc;
      const x1 = 288 + Math.cos(a1) * DOME_R;
      const y1 = Math.sin(a1) * DOME_R;
      const x2 = 288 + Math.cos(a2) * DOME_R;
      const y2 = Math.sin(a2) * DOME_R;
      const mx = 288 + Math.cos((a1 + a2) * 0.5) * (DOME_R - 6);
      const my = Math.sin((a1 + a2) * 0.5) * (DOME_R - 6);
      segs.push({
        x1,
        y1,
        x2,
        y2,
        sampleGx: Math.max(0, Math.min(GRID_W - 1, Math.floor(mx / CELL_SIZE))),
        sampleGy: Math.max(0, Math.min(GRID_H - 1, Math.floor(my / CELL_SIZE))),
      });
    }

    // Top right arc
    const topRightStart = Math.atan2(Y_CORR_TOP, X_RIGHT - 288);
    const topRightEnd = Math.atan2(36, 288);
    for (let i = 0; i < stepsArc; i++) {
      const a1 = topRightStart + ((topRightEnd - topRightStart) * i) / stepsArc;
      const a2 = topRightStart + ((topRightEnd - topRightStart) * (i + 1)) / stepsArc;
      const x1 = 288 + Math.cos(a1) * DOME_R;
      const y1 = Math.sin(a1) * DOME_R;
      const x2 = 288 + Math.cos(a2) * DOME_R;
      const y2 = Math.sin(a2) * DOME_R;
      const mx = 288 + Math.cos((a1 + a2) * 0.5) * (DOME_R - 6);
      const my = Math.sin((a1 + a2) * 0.5) * (DOME_R - 6);
      segs.push({
        x1,
        y1,
        x2,
        y2,
        sampleGx: Math.max(0, Math.min(GRID_W - 1, Math.floor(mx / CELL_SIZE))),
        sampleGy: Math.max(0, Math.min(GRID_H - 1, Math.floor(my / CELL_SIZE))),
      });
    }

    // Bottom dome arcs: center (288, CANVAS_H), radius DOME_R
    const botLeftStart = Math.atan2(-36, -288);
    const botLeftEnd = Math.atan2(Y_CORR_BOT - CANVAS_H, X_LEFT - 288);
    for (let i = 0; i < stepsArc; i++) {
      const a1 = botLeftStart + ((botLeftEnd - botLeftStart) * i) / stepsArc;
      const a2 = botLeftStart + ((botLeftEnd - botLeftStart) * (i + 1)) / stepsArc;
      const x1 = 288 + Math.cos(a1) * DOME_R;
      const y1 = CANVAS_H + Math.sin(a1) * DOME_R;
      const x2 = 288 + Math.cos(a2) * DOME_R;
      const y2 = CANVAS_H + Math.sin(a2) * DOME_R;
      const mx = 288 + Math.cos((a1 + a2) * 0.5) * (DOME_R - 6);
      const my = CANVAS_H + Math.sin((a1 + a2) * 0.5) * (DOME_R - 6);
      segs.push({
        x1,
        y1,
        x2,
        y2,
        sampleGx: Math.max(0, Math.min(GRID_W - 1, Math.floor(mx / CELL_SIZE))),
        sampleGy: Math.max(0, Math.min(GRID_H - 1, Math.floor(my / CELL_SIZE))),
      });
    }

    const botRightStart = Math.atan2(Y_CORR_BOT - CANVAS_H, X_RIGHT - 288);
    const botRightEnd = Math.atan2(-36, 288);
    for (let i = 0; i < stepsArc; i++) {
      const a1 = botRightStart + ((botRightEnd - botRightStart) * i) / stepsArc;
      const a2 = botRightStart + ((botRightEnd - botRightStart) * (i + 1)) / stepsArc;
      const x1 = 288 + Math.cos(a1) * DOME_R;
      const y1 = CANVAS_H + Math.sin(a1) * DOME_R;
      const x2 = 288 + Math.cos(a2) * DOME_R;
      const y2 = CANVAS_H + Math.sin(a2) * DOME_R;
      const mx = 288 + Math.cos((a1 + a2) * 0.5) * (DOME_R - 6);
      const my = CANVAS_H + Math.sin((a1 + a2) * 0.5) * (DOME_R - 6);
      segs.push({
        x1,
        y1,
        x2,
        y2,
        sampleGx: Math.max(0, Math.min(GRID_W - 1, Math.floor(mx / CELL_SIZE))),
        sampleGy: Math.max(0, Math.min(GRID_H - 1, Math.floor(my / CELL_SIZE))),
      });
    }

    this.wallSegments = segs;
  }

  public initBoxesForMode(mode: GameMode) {
    const slotYs = [
      { y: 270, wallMin: 252, wallMax: 345 },
      { y: 348, wallMin: 345, wallMax: 432 },
      { y: 444, wallMin: 432, wallMax: 519 },
      { y: 522, wallMin: 519, wallMax: 612 },
    ];

    // Roguelike starts with grounded +1/+2 & +3/+5 walls so you earn +25/+99 across waves!
    // Classic & Sandbox keep the iconic Left +1 vs Right +99 high-drama setup.
    const leftValues = mode === 'roguelike' ? [1, 1, 2, 2] : [1, 1, 1, 1];
    const rightValues = mode === 'roguelike' ? [3, 5, 3, 5] : [99, 99, 99, 99];

    this.boxes = [];
    this.boxCharges = [];

    for (let i = 0; i < 4; i++) {
      const s = slotYs[i];
      const val = leftValues[i];
      this.boxes.push({
        id: i,
        side: 'left',
        slotIndex: i,
        x: 12,
        y: s.y,
        width: 120,
        height: 72,
        wallYMin: s.wallMin,
        wallYMax: s.wallMax,
        kind: 'add',
        value: val,
        enemyBaseValue: mode === 'roguelike' ? val : val,
        owner: i < 2 ? 2 : 1,
        tier: tierForBox('add', val),
        charge: 0,
        maxCharge: maxChargeForBox('add', val),
        cooldown: 0,
        maxCooldown: cooldownForBox('add', val),
        lastTeam: 1,
        flashTimer: 0,
        triggerPulse: 0,
      });
      this.boxCharges.push({ yellow: 0, blue: 0 });
    }

    for (let i = 0; i < 4; i++) {
      const s = slotYs[i];
      const val = rightValues[i];
      const preCharge = mode === 'classic' ? (i === 3 ? 8 : i === 0 ? 5 : 0) : 0;
      this.boxes.push({
        id: 4 + i,
        side: 'right',
        slotIndex: i,
        x: 444,
        y: s.y,
        width: 120,
        height: 72,
        wallYMin: s.wallMin,
        wallYMax: s.wallMax,
        kind: 'add',
        value: val,
        enemyBaseValue: mode === 'roguelike' ? Math.min(4, val) : val,
        owner: i < 2 ? 2 : 1,
        tier: tierForBox('add', val),
        charge: preCharge,
        maxCharge: maxChargeForBox('add', val),
        cooldown: 0,
        maxCooldown: cooldownForBox('add', val),
        lastTeam: 1,
        flashTimer: 0,
        triggerPulse: 0,
      });
      this.boxCharges.push({
        yellow: preCharge,
        blue: 0,
      });
    }
  }

  public initBoxesDefault() {
    this.initBoxesForMode('classic');
  }

  public resetTerritory(splitMode: 'even' | 'dramatic' | 'enemy_adv' = 'even') {
    let yCount = 0;
    let bCount = 0;
    for (let gy = 0; gy < GRID_H; gy++) {
      const cy = (gy + 0.5) * CELL_SIZE;
      for (let gx = 0; gx < GRID_W; gx++) {
        const idx = gy * GRID_W + gx;
        if (!this.inArena[idx]) {
          this.grid[idx] = 0;
          continue;
        }
        let borderY = Y_MID;
        if (splitMode === 'dramatic') {
          // Asymmetric initial battlement contour
          const colWave = Math.sin((gx - 32) * 0.28) * 32 + Math.cos(gx * 0.8) * 14;
          borderY = Y_MID - 36 + colWave;
        } else if (splitMode === 'enemy_adv') {
          // Fortress Siege: Enemy starts pushing down to ~64% territory!
          const colWave = Math.sin((gx - 32) * 0.24) * 18;
          borderY = Y_MID + 96 + colWave;
        }
        if (cy >= borderY) {
          this.grid[idx] = 1;
          yCount++;
        } else {
          this.grid[idx] = 2;
          bCount++;
        }
      }
    }
    this.yellowCells = yCount;
    this.blueCells = bCount;
  }

  public startCampaignLevel(lvl: BarrageCampaignLevel) {
    this.mode = 'campaign';
    this.wave = lvl.id;
    this.campaignLevelId = lvl.id;
    this.campaignTitle = lvl.title;
    this.ruleBadge = lvl.ruleBadge;
    this.campaignIsBoss = lvl.rule === 'twin_boss';
    this.outcome = 'playing';
    this.paused = false;
    this.bullets = [];
    this.sparks = [];
    this.floatingTexts = [];
    this.selectedBoxId = null;
    this.feverCharge = 0;
    this.feverTimer = 0;
    this.empCharge = 45;
    this.empWaveAnim = 0;
    this.activeSynergies = [];
    this.boxCombo = 0;
    this.flashAlpha = 0;
    arcadeBgm.setIntense(false);

    this.xp = 0;
    this.xpToNext = 125;
    this.level = 1;
    this.totalCaptures = 0;
    this.pendingLevelUps = 0;
    this.acquiredCards = {};

    const slotYs = [
      { y: 270, wallMin: 252, wallMax: 345 },
      { y: 348, wallMin: 345, wallMax: 432 },
      { y: 444, wallMin: 432, wallMax: 519 },
      { y: 522, wallMin: 519, wallMax: 612 },
    ];

    this.boxes = [];
    this.boxCharges = [];
    for (let i = 0; i < 4; i++) {
      const s = slotYs[i];
      const spec = lvl.leftBoxes[i];
      this.boxes.push({
        id: i,
        side: 'left',
        slotIndex: i,
        x: 12,
        y: s.y,
        width: 120,
        height: 72,
        wallYMin: s.wallMin,
        wallYMax: s.wallMax,
        kind: spec.kind,
        value: spec.value,
        enemyBaseValue: Math.min(lvl.enemy.enemyBoxCap, spec.kind === 'multiply' ? 6 : spec.value),
        owner: i < 2 ? 2 : 1,
        tier: tierForBox(spec.kind, spec.value),
        charge: 0,
        maxCharge: maxChargeForBox(spec.kind, spec.value),
        cooldown: 0,
        maxCooldown: cooldownForBox(spec.kind, spec.value),
        lastTeam: 1,
        flashTimer: 0,
        triggerPulse: 0,
      });
      this.boxCharges.push({ yellow: 0, blue: 0 });
    }
    for (let i = 0; i < 4; i++) {
      const s = slotYs[i];
      const spec = lvl.rightBoxes[i];
      this.boxes.push({
        id: 4 + i,
        side: 'right',
        slotIndex: i,
        x: 444,
        y: s.y,
        width: 120,
        height: 72,
        wallYMin: s.wallMin,
        wallYMax: s.wallMax,
        kind: spec.kind,
        value: spec.value,
        enemyBaseValue: Math.min(lvl.enemy.enemyBoxCap, spec.kind === 'multiply' ? 6 : spec.value),
        owner: i < 2 ? 2 : 1,
        tier: tierForBox(spec.kind, spec.value),
        charge: 0,
        maxCharge: maxChargeForBox(spec.kind, spec.value),
        cooldown: 0,
        maxCooldown: cooldownForBox(spec.kind, spec.value),
        lastTeam: 1,
        flashTimer: 0,
        triggerPulse: 0,
      });
      this.boxCharges.push({ yellow: 0, blue: 0 });
    }

    const pl = lvl.playerLoadout;
    this.player = {
      team: 1,
      x: BOT_CANNON_X,
      y: BOT_CANNON_Y,
      angle: -Math.PI / 2 + (lvl.rule === 'mirrored' ? -0.25 : 0.25),
      sweepDir: lvl.rule === 'mirrored' ? -1 : 1,
      fireCooldown: 0.05,
      overdriveCooldown: 0,
      bonusAmmoQueue: pl.bonusAmmo,
      recoil: 0,
      coreHp: 100,
      maxCoreHp: 100,
      fireRate: pl.fireRate,
      multishot: pl.multishot,
      bulletSpeed: pl.bulletSpeed,
      maxBounces: pl.maxBounces,
      pierce: pl.pierce,
      splashRadius: pl.splashRadius,
      chargePower: pl.chargePower,
      sideTurrets: pl.sideTurrets,
    };

    const en = lvl.enemy;
    this.enemyTitle = en.title;
    this.enemyBurstTimer = en.burstInterval;
    this.enemy = {
      team: 2,
      x: TOP_CANNON_X,
      y: TOP_CANNON_Y,
      angle: Math.PI / 2 - 0.2,
      sweepDir: 1,
      fireCooldown: 0.1,
      overdriveCooldown: 0,
      bonusAmmoQueue: 6 + Math.floor(lvl.id * 0.5),
      recoil: 0,
      coreHp: en.coreHp,
      maxCoreHp: en.coreHp,
      fireRate: en.fireRate,
      multishot: en.multishot,
      bulletSpeed: en.bulletSpeed,
      maxBounces: en.maxBounces,
      pierce: en.pierce,
      splashRadius: 0,
      chargePower: 1 + lvl.id * 0.03,
      sideTurrets: en.sideTurrets,
    };

    this.resetTerritory(lvl.territorySplit);
    this.updateWallOwnership();
  }

  public startGame(mode: GameMode, wave = 1, fullReset = true) {
    this.mode = mode;
    this.wave = wave;
    this.outcome = 'playing';
    this.paused = false;
    this.bullets = [];
    this.sparks = [];
    this.floatingTexts = [];
    this.selectedBoxId = null;
    this.feverCharge = 0;
    this.feverTimer = 0;
    this.empCharge = Math.max(45, this.empCharge);
    this.empWaveAnim = 0;
    this.boxCombo = 0;
    this.flashAlpha = 0;
    arcadeBgm.setIntense(false);

    if (fullReset) {
      this.empCharge = 45;
      this.activeSynergies = [];
      this.xp = 0;
      this.xpToNext = 110;
      this.level = 1;
      this.totalCaptures = 0;
      this.pendingLevelUps = 0;
      this.acquiredCards = {};
      this.initBoxesForMode(mode);

      this.player = {
        team: 1,
        x: BOT_CANNON_X,
        y: BOT_CANNON_Y,
        angle: -Math.PI / 2 + 0.25,
        sweepDir: 1,
        fireCooldown: 0.05,
        overdriveCooldown: 0,
        bonusAmmoQueue: mode === 'classic' ? 12 : 8,
        recoil: 0,
        coreHp: 100,
        maxCoreHp: 100,
        fireRate: 4.0,
        multishot: 2,
        bulletSpeed: 400,
        maxBounces: 5,
        pierce: 1,
        splashRadius: 0,
        chargePower: 1.0,
        sideTurrets: 0,
      };
    } else {
      // Advancing to next wave in Roguelike mode: keep player upgrades & evolved boxes!
      this.player.coreHp = this.player.maxCoreHp;
      this.player.bonusAmmoQueue = 12;
      for (let i = 0; i < this.boxes.length; i++) {
        this.boxes[i].charge = 0;
        this.boxes[i].cooldown = 0;
        this.boxCharges[i] = { yellow: 0, blue: 0 };
      }
    }

    // Build distinct enemy wave archetype with smooth progression (no difficulty cliff!)
    const arch = this.buildEnemyArchetype(mode, wave);
    // Adaptive difficulty: enemy scales with player's accumulated roguelike level so late waves stay tense
    if (mode === 'roguelike') {
      const lvBonus = Math.max(0, this.level - 1);
      arch.fireRate *= 1 + lvBonus * 0.035;
      arch.multishot = Math.min(12, arch.multishot + Math.floor(lvBonus / 5));
      arch.coreHp = Math.round(arch.coreHp * (1 + lvBonus * 0.05));
    }
    this.enemyTitle = arch.title;
    this.enemyBurstTimer = arch.burstInterval;
    this.enemy = {
      team: 2,
      x: TOP_CANNON_X,
      y: TOP_CANNON_Y,
      angle: Math.PI / 2 - 0.2,
      sweepDir: 1,
      fireCooldown: 0.1,
      overdriveCooldown: 0,
      bonusAmmoQueue: wave > 1 ? 6 + wave * 3 : 4,
      recoil: 0,
      coreHp: arch.coreHp,
      maxCoreHp: arch.coreHp,
      fireRate: arch.fireRate,
      multishot: arch.multishot,
      bulletSpeed: arch.bulletSpeed,
      maxBounces: arch.maxBounces,
      pierce: arch.pierce,
      splashRadius: 0,
      chargePower: 1 + (wave - 1) * 0.1,
      sideTurrets: arch.sideTurrets,
    };

    // Scale enemy base wall values gently with wave without touching player's upgrades
    if (mode === 'roguelike') {
      for (const b of this.boxes) {
        b.enemyBaseValue = Math.min(18, (b.side === 'right' ? 3 : 1) + Math.floor(wave * 0.8));
      }
    }

    if (mode === 'sandbox') {
      this.syncSandboxStats();
    }

    this.resetTerritory(mode === 'classic' ? 'dramatic' : 'even');
    this.updateWallOwnership();
  }

  private buildEnemyArchetype(mode: GameMode, wave: number) {
    if (mode !== 'roguelike') {
      return {
        title: mode === 'classic' ? '藍軍火柴人砲長' : '沙盒藍軍砲手',
        coreHp: 110,
        fireRate: 3.9,
        multishot: 2,
        bulletSpeed: 395,
        maxBounces: 5,
        pierce: 1,
        sideTurrets: 0,
        burstInterval: 999,
      };
    }

    const cycle = (wave - 1) % 5;
    const tier = Math.floor((wave - 1) / 5);
    const rateScale = 1 + (wave - 1) * 0.17;
    const hpScale = 1 + (wave - 1) * 0.28;
    const suffix = tier > 0 ? ` ★${tier + 1}` : '';

    switch (cycle) {
      case 0:
        return {
          title: `火柴人哨戒兵${suffix}`,
          coreHp: Math.round((wave === 1 ? 52 : 85) * hpScale),
          fireRate: (wave === 1 ? 2.95 : 3.45) * rateScale,
          multishot: Math.min(8, 2 + tier * 2),
          bulletSpeed: Math.min(540, 385 + wave * 12),
          maxBounces: 5 + Math.min(3, tier),
          pierce: 1 + Math.min(2, tier),
          sideTurrets: tier >= 1 ? 1 : 0,
          burstInterval: 9.5,
        };
      case 1:
        return {
          title: `火柴人機槍手${suffix}`,
          coreHp: Math.round(95 * hpScale),
          fireRate: 4.35 * rateScale,
          multishot: Math.min(8, 2 + tier * 2),
          bulletSpeed: Math.min(550, 410 + wave * 12),
          maxBounces: 5 + Math.min(3, tier),
          pierce: 1 + Math.min(2, tier),
          sideTurrets: tier >= 1 ? 1 : 0,
          burstInterval: 8.5,
        };
      case 2:
        return {
          title: `火柴人散彈隊長${suffix}`,
          coreHp: Math.round(120 * hpScale),
          fireRate: 3.35 * rateScale,
          multishot: Math.min(9, 4 + tier * 2),
          bulletSpeed: Math.min(540, 395 + wave * 12),
          maxBounces: 5 + Math.min(3, tier),
          pierce: 1 + Math.min(2, tier),
          sideTurrets: tier >= 1 ? 1 : 0,
          burstInterval: 8.0,
        };
      case 3:
        return {
          title: `火柴人雙翼技師${suffix}`,
          coreHp: Math.round(140 * hpScale),
          fireRate: 3.75 * rateScale,
          multishot: Math.min(9, 3 + tier * 2),
          bulletSpeed: Math.min(545, 405 + wave * 12),
          maxBounces: 6 + Math.min(3, tier),
          pierce: 1 + Math.min(2, tier + 1),
          sideTurrets: 1,
          burstInterval: 7.2,
        };
      case 4:
      default:
        return {
          title: `火柴人重裝將軍${suffix}`,
          coreHp: Math.round(190 * hpScale),
          fireRate: 4.1 * rateScale,
          multishot: Math.min(10, 5 + tier * 2),
          bulletSpeed: Math.min(560, 415 + wave * 12),
          maxBounces: 6 + Math.min(3, tier),
          pierce: 2 + Math.min(2, tier),
          sideTurrets: 1,
          burstInterval: 6.2,
        };
    }
  }

  public syncSandboxStats() {
    if (this.mode !== 'sandbox') return;
    this.autoSweep = this.sandbox.yellowAutoAim;
    this.player.fireRate = this.sandbox.yellowFireRate;
    this.player.multishot = this.sandbox.yellowMultishot;
    this.player.bulletSpeed = 420 * this.sandbox.bulletSpeedMultiplier;
    this.player.chargePower = this.sandbox.chargeSensitivity;

    this.enemy.fireRate = this.sandbox.blueFireRate;
    this.enemy.multishot = this.sandbox.blueMultishot;
    this.enemy.bulletSpeed = 420 * this.sandbox.bulletSpeedMultiplier;
    this.enemy.chargePower = this.sandbox.chargeSensitivity;
  }

  public selectUpgrade(cardId: string) {
    this.acquiredCards[cardId] = (this.acquiredCards[cardId] || 0) + 1;
    applyUpgradeCard(cardId, this.player, this.boxes);

    // Vampire Survivors Dual-Chip Synergy Evolutions!
    const has = (id: string) => (this.acquiredCards[id] || 0) > 0;
    const unlockSynergy = (key: string, label: string, applyFn: () => void) => {
      if (!this.activeSynergies.includes(key)) {
        this.activeSynergies.push(key);
        applyFn();
        this.flashAlpha = 0.45;
        playComboChime(10);
        haptic('boss');
        this.floatingTexts.push({
          x: CANVAS_W * 0.5,
          y: Y_MID - 30,
          vy: -32,
          text: `🌟 羈絆進化！${label}`,
          color: '#fde047',
          life: 2.1,
          maxLife: 2.1,
          scale: 1.25,
        });
      }
    };
    if (has('fan_volley') && has('pierce_round')) {
      unlockSynergy('supernova', '超新星稜鏡砲', () => {
        this.player.multishot += 2;
        this.player.pierce += 1;
      });
    }
    if (has('splash_warhead') && has('wall_overcharge')) {
      unlockSynergy('plasma_storm', '電漿共振風暴', () => {
        this.player.splashRadius += 1;
        this.player.chargePower *= 1.35;
        this.player.bonusAmmoQueue += 35;
      });
    }
    if (has('rapid_barrel') && has('ricochet_coat')) {
      unlockSynergy('quantum_phantom', '量子幻影極速', () => {
        this.player.fireRate *= 1.28;
        this.player.maxBounces += 3;
        this.player.bulletSpeed += 90;
      });
    }

    // Sync box charges array bounds
    for (let i = 0; i < this.boxes.length; i++) {
      this.boxCharges[i].yellow = this.boxes[i].charge;
    }
    if (this.pendingLevelUps > 0) {
      this.pendingLevelUps--;
    }
    sound.playCardSelect();
  }

  public triggerEmpNova(): boolean {
    if (this.outcome !== 'playing' || this.paused || this.empCharge < 100) return false;
    this.empCharge = 0;
    this.empWaveAnim = 0.01;
    this.flashAlpha = 0.58;
    haptic('boss');
    playComboChime(11);
    sound.playBoxTrigger(99);

    // Vaporize ALL enemy blue bullets and convert 45% into yellow bonus barrage!
    let clearedBlue = 0;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (b.team === 2) {
        clearedBlue++;
        if (this.sparks.length < 220) {
          this.sparks.push({
            x: b.x,
            y: b.y,
            vx: (Math.random() - 0.5) * 180,
            vy: (Math.random() - 0.5) * 180,
            life: 0.35,
            maxLife: 0.35,
            color: '#38bdf8',
            size: 3.2,
          });
        }
        this.bullets.splice(i, 1);
      }
    }

    const bonusVolley = Math.max(24, Math.min(110, 20 + Math.round(clearedBlue * 0.45)));
    this.player.bonusAmmoQueue = Math.min(350, this.player.bonusAmmoQueue + bonusVolley);
    this.enemy.coreHp = Math.max(1, this.enemy.coreHp - 10);

    // Supercharge all 8 side boxes toward Yellow!
    for (let i = 0; i < this.boxes.length; i++) {
      this.boxCharges[i].yellow = Math.min(
        this.boxes[i].maxCharge * 0.96,
        this.boxCharges[i].yellow + this.boxes[i].maxCharge * 0.45
      );
      this.boxes[i].triggerPulse = 0.9;
    }

    this.floatingTexts.push({
      x: CANVAS_W * 0.5,
      y: Y_MID,
      vy: -36,
      text: `⚡ EMP 脈衝清屏！彈幕 +${bonusVolley}`,
      color: '#38bdf8',
      life: 1.5,
      maxLife: 1.5,
      scale: 1.25,
    });
    return true;
  }

  public setBoxPreset(boxId: number, kind: 'add' | 'multiply', value: number) {
    const b = this.boxes.find((x) => x.id === boxId);
    if (!b) return;
    b.kind = kind;
    b.value = value;
    b.enemyBaseValue = value;
    b.tier = tierForBox(kind, value);
    b.maxCharge = maxChargeForBox(kind, value);
    b.maxCooldown = cooldownForBox(kind, value);
    b.cooldown = 0;
    b.charge = 0;
    this.boxCharges[boxId] = { yellow: 0, blue: 0 };
    b.triggerPulse = 1;
    sound.playCardSelect();
  }

  public hitTestBox(canvasX: number, canvasY: number): SideBox | null {
    for (const b of this.boxes) {
      if (
        canvasX >= b.x &&
        canvasX <= b.x + b.width &&
        canvasY >= b.y &&
        canvasY <= b.y + b.height
      ) {
        return b;
      }
    }
    return null;
  }

  public hitTestMuteButton(canvasX: number, canvasY: number): boolean {
    const mx = CANVAS_W - 40;
    const my = CANVAS_H - 42;
    return Math.hypot(canvasX - mx, canvasY - my) <= 24;
  }

  public step(dt: number) {
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.5);
    if (this.feverTimer > 0) {
      this.feverTimer = Math.max(0, this.feverTimer - dt);
      if (this.feverTimer === 0) arcadeBgm.setIntense(false);
    }

    if (this.paused || this.outcome !== 'playing') return;
    if ((this.mode === 'roguelike' || this.mode === 'campaign') && this.pendingLevelUps > 0) return;

    const clampedDt = Math.min(0.033, dt);
    const steps = this.speedMultiplier;
    for (let s = 0; s < steps; s++) {
      this.stepSingle(clampedDt);
      if (this.outcome !== 'playing') break;
    }
  }

  private stepSingle(dt: number) {
    this.animTime += dt;
    const isCh3BossOvercharge =
      ((this.mode === 'campaign' && this.campaignLevelId >= 21) || (this.mode === 'roguelike' && this.wave >= 5)) &&
      this.enemy.coreHp < this.enemy.maxCoreHp * 0.5;
    this.empCharge = Math.min(100, this.empCharge + dt * (isCh3BossOvercharge ? 11.2 : 7.5));
    if (this.empWaveAnim > 0) {
      this.empWaveAnim += dt * 2.1;
      if (this.empWaveAnim >= 1) this.empWaveAnim = 0;
    }
    const yellowPct = (this.yellowCells / Math.max(1, this.totalArenaCells)) * 100;
    const bluePct = 100 - yellowPct;
    this.lastStandActive = yellowPct < 28;

    this.updateWallOwnership();
    this.updateCannonAimAndFire(this.player, dt, true);
    this.updateCannonAimAndFire(this.enemy, dt, false);

    // Enemy periodic tactical surge in Wave 2+ or Campaign mode
    if ((this.mode === 'roguelike' && this.wave >= 2) || this.mode === 'campaign') {
      this.enemyBurstTimer -= dt;
      if (this.enemyBurstTimer <= 0) {
        this.enemyBurstTimer = Math.max(6.0, 10.0 - this.wave * 0.35);
        this.enemy.bonusAmmoQueue = Math.min(160, this.enemy.bonusAmmoQueue + 6 + this.wave * 3);
      }
    }

    // Frontline siege pressure when surrounding enemy base (>= 72% territory)
    if (yellowPct >= 72) {
      this.enemy.coreHp = Math.max(0, this.enemy.coreHp - 5.5 * dt);
    } else if (bluePct >= 72) {
      this.player.coreHp = Math.max(0, this.player.coreHp - 4.0 * dt);
    }

    this.updateBullets(dt);
    this.updateEffects(dt);
    this.checkOutcome();
  }

  private updateWallOwnership() {
    for (const box of this.boxes) {
      const gyStart = Math.max(0, Math.floor(box.wallYMin / CELL_SIZE));
      const gyEnd = Math.min(GRID_H - 1, Math.floor((box.wallYMax - 1) / CELL_SIZE));
      const gxStart =
        box.side === 'left'
          ? Math.floor(X_LEFT / CELL_SIZE)
          : Math.floor(X_RIGHT / CELL_SIZE) - 3;

      let yCount = 0;
      let total = 0;
      for (let gy = gyStart; gy <= gyEnd; gy++) {
        for (let gx = gxStart; gx < gxStart + 3; gx++) {
          const owner = this.grid[gy * GRID_W + gx];
          if (owner !== 0) {
            total++;
            if (owner === 1) yCount++;
          }
        }
      }
      const ratio = total > 0 ? yCount / total : 0.5;
      if (ratio >= 0.58) box.owner = 1;
      else if (ratio <= 0.42) box.owner = 2;
      else box.owner = 0;
    }
  }

  private updateCannonAimAndFire(c: CannonState, dt: number, isPlayer: boolean) {
    const baseAngle = isPlayer ? -Math.PI / 2 : Math.PI / 2;
    const maxSpread = 0.92; // ~53 deg sweep so shots hit both walls AND center!

    if (isPlayer && (this.pointerActive || !this.autoSweep)) {
      const targetAngle = Math.atan2(this.pointerY - c.y, this.pointerX - c.x);
      // Clamp upward cone
      let diff = targetAngle - baseAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      diff = Math.max(-1.22, Math.min(1.22, diff));
      c.angle = baseAngle + diff;
    } else {
      // Smooth pendulum sweep (AI slightly biases toward high-value walls or threatening breakthroughs!)
      const sweepSpeed = isPlayer ? 1.45 : 1.35 + Math.min(0.8, (this.wave - 1) * 0.1);
      let nextDiff = c.angle - baseAngle + c.sweepDir * sweepSpeed * dt;
      if (nextDiff > maxSpread) {
        nextDiff = maxSpread;
        c.sweepDir = -1;
      } else if (nextDiff < -maxSpread) {
        nextDiff = -maxSpread;
        c.sweepDir = 1;
      }
      c.angle = baseAngle + nextDiff;
    }

    c.recoil = Math.max(0, c.recoil - dt * 6);

    // Normal volley firing (with Comeback Overdrive +45% and FEVER +50% fire rate!)
    const feverBoost = isPlayer && this.feverTimer > 0 ? 1.5 : 1.0;
    const effectiveFireRate =
      (isPlayer && this.lastStandActive ? c.fireRate * 1.45 : c.fireRate) * feverBoost;
    c.fireCooldown -= dt;
    if (c.fireCooldown <= 0) {
      c.fireCooldown = 1 / Math.max(0.5, effectiveFireRate);
      this.fireVolley(c, c.multishot, false, 0.34);

      // Optional auxiliary side wall-farming turrets!
      if (c.sideTurrets >= 1) {
        this.spawnBullet(c, baseAngle + 0.72, false);
        this.spawnBullet(c, baseAngle - 0.72, false);
      }
      if (c.sideTurrets >= 2) {
        this.spawnBullet(c, baseAngle + 0.86, false);
        this.spawnBullet(c, baseAngle - 0.86, false);
      }
    }

    // Overdrive bonus volley queue (fires concentric sweeping fan waves)
    if (c.bonusAmmoQueue > 0) {
      c.overdriveCooldown -= dt;
      if (c.overdriveCooldown <= 0) {
        const batch = Math.min(c.bonusAmmoQueue, c.bonusAmmoQueue > 60 ? 11 : 9);
        c.bonusAmmoQueue -= batch;
        c.overdriveCooldown = 0.072;
        this.fireVolley(c, batch, true, 0.68);
      }
    }
  }

  private fireVolley(c: CannonState, count: number, isBonus: boolean, arcSpread: number) {
    if (this.bullets.length >= this.maxBullets) return;
    c.recoil = 1;
    if (c.team === 1) {
      sound.playShoot(isBonus);
    }

    if (count <= 1) {
      this.spawnBullet(c, c.angle, isBonus);
      return;
    }
    const effectiveArc = Math.min(1.05, arcSpread * Math.min(1.5, 0.6 + count * 0.08));
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1) - 0.5;
      this.spawnBullet(c, c.angle + t * effectiveArc, isBonus);
    }
  }

  private spawnBullet(c: CannonState, angle: number, isBonus: boolean) {
    if (this.bullets.length >= this.maxBullets) return;
    const muzzleDist = CANNON_BASE_R + 14;
    const bx = c.x + Math.cos(angle) * muzzleDist;
    const by = c.y + Math.sin(angle) * muzzleDist;
    const extraPierce = c.team === 1 && this.lastStandActive && !isBonus ? 1 : 0;
    this.bullets.push({
      x: bx,
      y: by,
      vx: Math.cos(angle) * c.bulletSpeed,
      vy: Math.sin(angle) * c.bulletSpeed,
      team: c.team,
      bouncesLeft: c.maxBounces,
      pierceLeft: c.pierce + extraPierce,
      splashRadius: c.splashRadius,
      speed: c.bulletSpeed,
      isBonus,
    });
  }

  private updateBullets(dt: number) {
    const subSteps = 4; // 4 substeps prevents high-speed tunneling across 9px cells & dome walls
    const subDt = dt / subSteps;

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      let alive = true;

      for (let s = 0; s < subSteps; s++) {
        const nx = b.x + b.vx * subDt;
        const ny = b.y + b.vy * subDt;

        // 1. Check outer wall collision & reflection
        const wallHit = this.resolveWallCollision(b, nx, ny);
        if (!wallHit.alive) {
          alive = false;
          break;
        }

        // 2. Check enemy cannon core hit!
        const targetCannon = b.team === 1 ? this.enemy : this.player;
        const distToCore = Math.hypot(b.x - targetCannon.x, b.y - targetCannon.y);
        if (distToCore <= CANNON_BASE_R + 10) {
          const coreDmg = b.team === 1 ? 3.2 : 2.2;
          targetCannon.coreHp = Math.max(0, targetCannon.coreHp - coreDmg);
          this.spawnSparks(b.x, b.y, b.team === 1 ? '#fde047' : '#38bdf8', 6);
          alive = false;
          break;
        }

        // 3. Check fine territory cell ownership
        const gx = Math.floor(b.x / CELL_SIZE);
        const gy = Math.floor(b.y / CELL_SIZE);
        if (gx >= 0 && gx < GRID_W && gy >= 0 && gy < GRID_H) {
          const idx = gy * GRID_W + gx;
          const owner = this.grid[idx];
          if (owner !== 0 && owner !== b.team) {
            this.captureAt(gx, gy, b.team, b.splashRadius);
            this.spawnSparks(
              b.x,
              b.y,
              b.team === 1 ? '#fef08a' : '#7dd3fc',
              2
            );
            if (b.team === 1) {
              sound.playCapture();
            }
            b.pierceLeft--;
            if (b.pierceLeft <= 0) {
              alive = false;
              break;
            }
          }
        }
      }

      if (!alive) {
        // Fast swap-remove
        const last = this.bullets.pop()!;
        if (i < this.bullets.length) {
          this.bullets[i] = last;
        }
      }
    }
  }

  private resolveWallCollision(
    b: Bullet,
    nx: number,
    ny: number
  ): { alive: boolean } {
    // Top / Bottom canvas boundaries
    if (ny <= 6) {
      b.y = 6;
      b.vy = Math.abs(b.vy);
      b.bouncesLeft--;
      return { alive: b.bouncesLeft >= 0 };
    }
    if (ny >= CANVAS_H - 6) {
      b.y = CANVAS_H - 6;
      b.vy = -Math.abs(b.vy);
      b.bouncesLeft--;
      return { alive: b.bouncesLeft >= 0 };
    }
    if (nx <= 4) {
      b.x = 4;
      b.vx = Math.abs(b.vx);
      b.bouncesLeft--;
      return { alive: b.bouncesLeft >= 0 };
    }
    if (nx >= CANVAS_W - 4) {
      b.x = CANVAS_W - 4;
      b.vx = -Math.abs(b.vx);
      b.bouncesLeft--;
      return { alive: b.bouncesLeft >= 0 };
    }

    // Central Corridor straight walls (252 <= ny <= 612)
    if (ny >= Y_CORR_TOP && ny <= Y_CORR_BOT) {
      if (nx <= X_LEFT + 3 && b.vx < 0) {
        b.x = X_LEFT + 3.2;
        b.y = ny;
        b.vx = Math.abs(b.vx);
        b.bouncesLeft--;
        this.onCorridorWallHit('left', ny, b.team, b.isBonus);
        return { alive: b.bouncesLeft >= 0 };
      }
      if (nx >= X_RIGHT - 3 && b.vx > 0) {
        b.x = X_RIGHT - 3.2;
        b.y = ny;
        b.vx = -Math.abs(b.vx);
        b.bouncesLeft--;
        this.onCorridorWallHit('right', ny, b.team, b.isBonus);
        return { alive: b.bouncesLeft >= 0 };
      }
      b.x = nx;
      b.y = ny;
      return { alive: true };
    }

    // Top Dome circular arc: center (288, 0), radius DOME_R
    if (ny < Y_CORR_TOP) {
      const dx = nx - 288;
      const dy = ny - 0;
      const distSq = dx * dx + dy * dy;
      const limitR = DOME_R - 3;
      if (distSq > limitR * limitR) {
        const dist = Math.sqrt(distSq) || 1;
        // Inward normal points toward (288, 0)
        const normX = -dx / dist;
        const normY = -dy / dist;
        const dot = b.vx * normX + b.vy * normY;
        if (dot < 0) {
          b.vx -= 2 * dot * normX;
          b.vy -= 2 * dot * normY;
          b.bouncesLeft--;
        }
        b.x = 288 + (dx / dist) * (limitR - 0.5);
        b.y = (dy / dist) * (limitR - 0.5);
        return { alive: b.bouncesLeft >= 0 };
      }
      b.x = nx;
      b.y = ny;
      return { alive: true };
    }

    // Bottom Dome circular arc: center (288, CANVAS_H), radius DOME_R
    const dx = nx - 288;
    const dy = ny - CANVAS_H;
    const distSq = dx * dx + dy * dy;
    const limitR = DOME_R - 3;
    if (distSq > limitR * limitR) {
      const dist = Math.sqrt(distSq) || 1;
      const normX = -dx / dist;
      const normY = -dy / dist;
      const dot = b.vx * normX + b.vy * normY;
      if (dot < 0) {
        b.vx -= 2 * dot * normX;
        b.vy -= 2 * dot * normY;
        b.bouncesLeft--;
      }
      b.x = 288 + (dx / dist) * (limitR - 0.5);
      b.y = CANVAS_H + (dy / dist) * (limitR - 0.5);
      return { alive: b.bouncesLeft >= 0 };
    }

    b.x = nx;
    b.y = ny;
    return { alive: true };
  }

  private onCorridorWallHit(
    side: 'left' | 'right',
    y: number,
    team: Team,
    isBonus: boolean
  ) {
    const wallX = side === 'left' ? X_LEFT : X_RIGHT;

    // Bonus bullets bounce & spark visually, but do NOT re-charge wall boxes (prevents runaway infinite loop)
    const allowChain = this.mode === 'sandbox' && this.sandbox.allowBonusChain;
    if (isBonus && !allowChain) {
      this.spawnSparks(wallX, y, team === 1 ? '#fde047' : '#38bdf8', 1);
      return;
    }

    const cannon = team === 1 ? this.player : this.enemy;
    const queueCap = allowChain ? 999 : 300;

    for (let i = 0; i < this.boxes.length; i++) {
      const box = this.boxes[i];
      if (box.side !== side) continue;
      if (y >= box.wallYMin && y <= box.wallYMax) {
        // Frontline Territory Ownership check: must control or contest this wall segment!
        if ((team === 1 && box.owner === 2) || (team === 2 && box.owner === 1)) {
          this.spawnSparks(wallX, y, '#64748b', 1);
          break;
        }

        if (box.cooldown > 0) {
          this.spawnSparks(wallX, y, '#94a3b8', 1);
          break;
        }

        const dual = this.boxCharges[i];
        if (team === 1) {
          dual.yellow += cannon.chargePower;
          box.lastTeam = 1;
          box.charge = dual.yellow;
        } else {
          dual.blue += cannon.chargePower;
          box.lastTeam = 2;
          box.charge = dual.blue;
        }
        box.flashTimer = 0.12;

        this.spawnSparks(
          wallX,
          y,
          box.tier === 'purple' ? '#e879f9' : team === 1 ? '#fde047' : '#38bdf8',
          2
        );

        if (team === 1) {
          sound.playWallCharge(box.charge / box.maxCharge, box.tier === 'purple');
        }

        const currentCharge = team === 1 ? dual.yellow : dual.blue;
        if (currentCharge >= box.maxCharge) {
          if (team === 1) dual.yellow = 0;
          else dual.blue = 0;
          box.charge = team === 1 ? dual.blue : dual.yellow;
          box.cooldown = box.maxCooldown;
          box.triggerPulse = 1.0;

          // Player gets full upgraded box value; in Roguelike mode Enemy uses un-upgraded enemyBaseValue!
          let added = 0;
          if (team === 2 && (this.mode === 'roguelike' || this.mode === 'campaign')) {
            added = box.enemyBaseValue;
            cannon.bonusAmmoQueue = Math.min(queueCap, cannon.bonusAmmoQueue + added);
          } else if (box.kind === 'multiply') {
            added = Math.max(20, cannon.bonusAmmoQueue * (box.value - 1) + 20);
            cannon.bonusAmmoQueue = Math.min(queueCap, cannon.bonusAmmoQueue + added);
          } else {
            added = box.value;
            cannon.bonusAmmoQueue = Math.min(queueCap, cannon.bonusAmmoQueue + added);
          }

          if (team === 1) {
            sound.playBoxTrigger(added);
            playComboChime(this.boxCombo++);
            haptic(added >= 20 ? 'combo' : 'good');
            if (this.feverTimer <= 0) {
              this.feverCharge = Math.min(100, this.feverCharge + (box.kind === 'multiply' ? 45 : 28));
              if (this.feverCharge >= 100) {
                this.feverCharge = 0;
                this.feverTimer = 4.0;
                this.flashAlpha = 0.36;
                this.player.bonusAmmoQueue = Math.min(queueCap, this.player.bonusAmmoQueue + 65);
                arcadeBgm.setIntense(true);
                haptic('boss');
                playComboChime(8);
                this.floatingTexts.push({
                  x: CANVAS_W * 0.5,
                  y: CANVAS_H * 0.52,
                  vy: -42,
                  text: '🔥 FEVER 狂熱彈幕 +65!!',
                  color: '#fde047',
                  life: 1.25,
                  maxLife: 1.25,
                  scale: 1.35,
                });
              }
            }
          }

          const popupLabel =
            team === 2 && (this.mode === 'roguelike' || this.mode === 'campaign')
              ? `+${added}`
              : box.kind === 'multiply'
              ? `×${box.value} 超載!`
              : `+${box.value}!`;

          this.floatingTexts.push({
            x: box.x + box.width * 0.5,
            y: box.y + box.height * 0.4,
            vy: -48,
            text: popupLabel,
            color:
              team === 1
                ? box.tier === 'purple'
                  ? '#f0abfc'
                  : '#fef08a'
                : '#7dd3fc',
            life: 0.85,
            maxLife: 0.85,
            scale: added >= 50 ? 1.35 : 1.0,
          });
        }
        break;
      }
    }
  }

  private captureAt(gx: number, gy: number, team: Team, splashRadius: number) {
    let capturedForPlayer = 0;

    const flipCell = (cx: number, cy: number) => {
      if (cx < 0 || cx >= GRID_W || cy < 0 || cy >= GRID_H) return;
      const idx = cy * GRID_W + cx;
      if (!this.inArena[idx]) return;
      const prev = this.grid[idx];
      if (prev === team) return;
      this.grid[idx] = team;
      if (team === 1) {
        this.yellowCells++;
        if (prev === 2) this.blueCells--;
        capturedForPlayer++;
      } else {
        this.blueCells++;
        if (prev === 1) this.yellowCells--;
      }
    };

    flipCell(gx, gy);
    if (splashRadius >= 1) {
      flipCell(gx - 1, gy);
      flipCell(gx + 1, gy);
      flipCell(gx, gy - 1);
      flipCell(gx, gy + 1);
    }
    if (splashRadius >= 2) {
      flipCell(gx - 1, gy - 1);
      flipCell(gx + 1, gy - 1);
      flipCell(gx - 1, gy + 1);
      flipCell(gx + 1, gy + 1);
      flipCell(gx, gy - 2);
      flipCell(gx, gy + 2);
    }

    if (capturedForPlayer > 0) {
      this.totalCaptures += capturedForPlayer;
      if (this.mode === 'roguelike' || this.mode === 'campaign') {
        this.xp += capturedForPlayer;
        while (this.xp >= this.xpToNext) {
          this.xp -= this.xpToNext;
          this.level++;
          this.xpToNext = Math.round(this.xpToNext * 1.35 + 45);
          this.pendingLevelUps++;
        }
      }
    }
  }

  private spawnSparks(x: number, y: number, color: string, count: number) {
    if (this.sparks.length > 260) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 110;
      const life = 0.16 + Math.random() * 0.18;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life,
        maxLife: life,
        color,
        size: 1.8 + Math.random() * 2.0,
      });
    }
  }

  private updateEffects(dt: number) {
    for (const box of this.boxes) {
      if (box.flashTimer > 0) box.flashTimer = Math.max(0, box.flashTimer - dt);
      if (box.triggerPulse > 0) box.triggerPulse = Math.max(0, box.triggerPulse - dt * 2.8);
      if (box.cooldown > 0) box.cooldown = Math.max(0, box.cooldown - dt);
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt;
      if (sp.life <= 0) {
        const last = this.sparks.pop()!;
        if (i < this.sparks.length) this.sparks[i] = last;
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  private checkOutcome() {
    const yellowPct = (this.yellowCells / Math.max(1, this.totalArenaCells)) * 100;
    const bluePct = 100 - yellowPct;

    if (this.enemy.coreHp <= 0 || yellowPct >= 85) {
      this.outcome = 'victory';
      sound.playVictory();
    } else if (this.player.coreHp <= 0 || bluePct >= 85) {
      this.outcome = 'defeat';
    }
  }

  public getSnapshot(): GameSnapshot {
    const yellowRatio = (this.yellowCells / Math.max(1, this.totalArenaCells)) * 100;
    return {
      mode: this.mode,
      wave: this.wave,
      campaignLevelId: this.campaignLevelId,
      campaignTitle: this.campaignTitle,
      ruleBadge: this.ruleBadge,
      enemyTitle: this.enemyTitle,
      lastStandActive: this.lastStandActive,
      paused: this.paused,
      speedMultiplier: this.speedMultiplier,
      autoSweep: this.autoSweep,
      muted: sound.muted,
      yellowRatio,
      blueRatio: 100 - yellowRatio,
      yellowAmmoQueue: this.player.bonusAmmoQueue,
      blueAmmoQueue: this.enemy.bonusAmmoQueue,
      yellowCoreHp: Math.ceil(this.player.coreHp),
      yellowMaxCoreHp: this.player.maxCoreHp,
      blueCoreHp: Math.ceil(this.enemy.coreHp),
      blueMaxCoreHp: this.enemy.maxCoreHp,
      activeBullets: this.bullets.length,
      xp: this.xp,
      xpToNext: this.xpToNext,
      level: this.level,
      totalCaptures: this.totalCaptures,
      pendingLevelUps: this.pendingLevelUps,
      outcome: this.outcome,
      acquiredCards: { ...this.acquiredCards },
      activeSynergies: [...this.activeSynergies],
      empCharge: Math.floor(this.empCharge),
      selectedBoxId: this.selectedBoxId,
    };
  }

  // =========================================================================
  // 1:1 Neon Canvas Renderer
  // =========================================================================
  public render(ctx: CanvasRenderingContext2D) {
    ctx.save();

    // 1. Pitch-black outer background + Nano Banana Sci-Fi Plasma Arena Deck
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const barrageBg = getBarrageStageBg();
    if (barrageBg) {
      const sc = Math.max(CANVAS_W / barrageBg.naturalWidth, CANVAS_H / barrageBg.naturalHeight);
      const dw = barrageBg.naturalWidth * sc;
      const dh = barrageBg.naturalHeight * sc;
      ctx.save();
      ctx.globalAlpha = 0.58;
      ctx.drawImage(barrageBg, (CANVAS_W - dw) * 0.5, (CANVAS_H - dh) * 0.5, dw, dh);
      const bVig = ctx.createRadialGradient(
        CANVAS_W * 0.5,
        CANVAS_H * 0.5,
        Math.min(CANVAS_W, CANVAS_H) * 0.2,
        CANVAS_W * 0.5,
        CANVAS_H * 0.5,
        Math.max(CANVAS_W, CANVAS_H) * 0.72
      );
      bVig.addColorStop(0, 'rgba(0,0,0,0)');
      bVig.addColorStop(1, 'rgba(4,6,14,0.62)');
      ctx.fillStyle = bVig;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.restore();
    }

    // 2 & 3. Render fine territory grid + Major 36px Grid Lines smoothly clipped inside the Arena
    ctx.save();
    this.clipArenaPath(ctx);

    for (let gy = 0; gy < GRID_H; gy++) {
      const py = gy * CELL_SIZE;
      let gx = 0;
      while (gx < GRID_W) {
        const owner = this.grid[gy * GRID_W + gx];
        if (owner === 0) {
          gx++;
          continue;
        }
        let endGx = gx + 1;
        while (endGx < GRID_W && this.grid[gy * GRID_W + endGx] === owner) {
          endGx++;
        }
        ctx.fillStyle = owner === 1 ? 'rgba(87, 73, 22, 0.80)' : 'rgba(5, 20, 58, 0.80)';
        ctx.fillRect(gx * CELL_SIZE, py, (endGx - gx) * CELL_SIZE, CELL_SIZE);
        gx = endGx;
      }
    }

    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(10, 14, 26, 0.52)';
    ctx.beginPath();
    for (let x = MAJOR_GRID; x < CANVAS_W; x += MAJOR_GRID) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_H);
    }
    for (let y = MAJOR_GRID; y < CANVAS_H; y += MAJOR_GRID) {
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_W, y);
    }
    ctx.stroke();

    // Subtle electric blue grid highlight over upper arena
    ctx.strokeStyle = 'rgba(56, 130, 246, 0.16)';
    ctx.beginPath();
    for (let x = MAJOR_GRID; x < CANVAS_W; x += MAJOR_GRID) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, Y_MID);
    }
    for (let y = MAJOR_GRID; y < Y_MID; y += MAJOR_GRID) {
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_W, y);
    }
    ctx.stroke();

    // 6. Glowing White Jagged Territory Boundary Contour (also clipped cleanly inside arena!)
    this.renderTerritoryContour(ctx);
    ctx.restore();

    // 4. Horizontal grey divider bar in left/right margins
    ctx.fillStyle = '#2c2f38';
    ctx.fillRect(0, Y_MID - 5, X_LEFT - 2, 10);
    ctx.fillRect(X_RIGHT + 2, Y_MID - 5, CANVAS_W - X_RIGHT - 2, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.fillRect(0, Y_MID - 5, X_LEFT - 2, 1.5);
    ctx.fillRect(X_RIGHT + 2, Y_MID - 5, CANVAS_W - X_RIGHT - 2, 1.5);

    // 5. Render the 8 Side Wall Multiplier Boxes (+1 / +99)
    this.renderSideBoxes(ctx);

    // 7. Dynamic Neon Outer Arena Border (Gold on Yellow cells, Cyan on Blue cells)
    this.renderArenaOuterWalls(ctx);

    // 8. Aiming laser guide when player manually aims
    if (this.pointerActive || !this.autoSweep) {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(this.player.x, this.player.y);
      ctx.lineTo(
        this.player.x + Math.cos(this.player.angle) * 260,
        this.player.y + Math.sin(this.player.angle) * 260
      );
      ctx.stroke();
      ctx.restore();
    }

    // 8.5 Archero Boss Surge Red Laser Telegraph (1.35s warning before enemy surge barrage!)
    const showBossTelegraph =
      this.outcome === 'playing' &&
      ((this.mode === 'roguelike' && this.wave >= 2) || this.mode === 'campaign') &&
      this.enemyBurstTimer > 0 &&
      this.enemyBurstTimer <= 1.35;
    if (showBossTelegraph) {
      const urg = 1 - this.enemyBurstTimer / 1.35; // 0 -> 1
      const blink = 0.45 + Math.abs(Math.sin(this.animTime * 22)) * 0.5;
      ctx.save();
      ctx.strokeStyle = `rgba(244, 63, 94, ${(blink * (0.45 + urg * 0.5)).toFixed(2)})`;
      ctx.lineWidth = 2.2 + urg * 2.4;
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = -this.animTime * 90;
      for (const spread of [-0.22, 0, 0.22]) {
        const a = this.enemy.angle + spread;
        ctx.beginPath();
        ctx.moveTo(this.enemy.x, this.enemy.y);
        ctx.lineTo(this.enemy.x + Math.cos(a) * 520, this.enemy.y + Math.sin(a) * 520);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      // Crisp warning badge beneath top turret
      ctx.fillStyle = 'rgba(127, 29, 29, 0.92)';
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(this.enemy.x - 66, this.enemy.y + 44, 132, 22, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fecaca';
      ctx.font = '900 11px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`⚠️ 重砲蓄力 ${this.enemyBurstTimer.toFixed(1)}s`, this.enemy.x, this.enemy.y + 55);
      ctx.restore();
    }

    // 8.6 Active EMP Nova Expanding Electromagnetic Shockwave Ring!
    if (this.empWaveAnim > 0) {
      const rad = this.empWaveAnim * 880;
      const alpha = Math.max(0, 1 - this.empWaveAnim);
      ctx.save();
      ctx.strokeStyle = `rgba(56, 189, 248, ${(alpha * 0.95).toFixed(2)})`;
      ctx.lineWidth = 14 * alpha + 3;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(253, 224, 71, ${(alpha * 0.85).toFixed(2)})`;
      ctx.lineWidth = 5 * alpha + 1.5;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, Math.max(0, rad - 18), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 8.7 Stage 1 / Wave 1 Zero-Text Interactive Aim Reticle onto High-Value Right Wall (+99)!
    if (
      this.outcome === 'playing' &&
      this.animTime < 4.5 &&
      !this.pointerActive &&
      ((this.mode === 'campaign' && this.campaignLevelId === 1) || (this.mode === 'roguelike' && this.wave === 1))
    ) {
      const targetBox = this.boxes[7] || this.boxes[4];
      if (targetBox) {
        const tx = targetBox.x + targetBox.width * 0.5;
        const ty = targetBox.y + targetBox.height * 0.5;
        const prog = (this.animTime * 1.1) % 1;
        ctx.save();
        ctx.strokeStyle = `rgba(253, 224, 71, ${(0.85 * (1 - prog * 0.5)).toFixed(2)})`;
        ctx.lineWidth = 2.6;
        ctx.setLineDash([7, 5]);
        ctx.lineDashOffset = -this.animTime * 60;
        ctx.beginPath();
        ctx.moveTo(this.player.x, this.player.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(tx, ty, 16 + prog * 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(tx, ty, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(tx, ty, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 8.8 Chapter 3 Finale Boss Reactor Overcharge Aura (<50% HP)!
    if (
      this.outcome === 'playing' &&
      ((this.mode === 'campaign' && this.campaignLevelId >= 21) || (this.mode === 'roguelike' && this.wave >= 5)) &&
      this.enemy.coreHp < this.enemy.maxCoreHp * 0.5
    ) {
      const pulse = 1 + Math.sin(this.animTime * 11) * 0.12;
      ctx.save();
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.78)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(this.enemy.x, this.enemy.y, 68 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 9. Render Glowing Capsule Bullets
    this.renderBullets(ctx);

    // 10. Render Top (Blue) & Bottom (Yellow) Neon Cannons
    this.renderCannon(ctx, this.enemy, false);
    this.renderCannon(ctx, this.player, true);

    // 11. Sparks & Floating "+99!" Popups
    this.renderEffects(ctx);

    // 12. Bottom-right Mute Button inside Arena
    this.renderCanvasMuteButton(ctx);

    ctx.restore();
  }

  private clipArenaPath(ctx: CanvasRenderingContext2D) {
    ctx.beginPath();
    const topLeftStart = Math.atan2(36, -288);
    const topLeftEnd = Math.atan2(Y_CORR_TOP, X_LEFT - 288);
    const topRightStart = Math.atan2(Y_CORR_TOP, X_RIGHT - 288);
    const topRightEnd = Math.atan2(36, 288);

    const botRightStart = Math.atan2(-36, 288);
    const botRightEnd = Math.atan2(Y_CORR_BOT - CANVAS_H, X_RIGHT - 288);
    const botLeftStart = Math.atan2(Y_CORR_BOT - CANVAS_H, X_LEFT - 288);
    const botLeftEnd = Math.atan2(-36, -288);

    ctx.moveTo(0, 0);
    ctx.lineTo(0, 36);
    ctx.arc(288, 0, DOME_R, topLeftStart, topLeftEnd, true);
    ctx.lineTo(X_LEFT, Y_CORR_BOT);
    ctx.arc(288, CANVAS_H, DOME_R, botLeftStart, botLeftEnd, true);
    ctx.lineTo(0, CANVAS_H);
    ctx.lineTo(CANVAS_W, CANVAS_H);
    ctx.lineTo(CANVAS_W, CANVAS_H - 36);
    ctx.arc(288, CANVAS_H, DOME_R, botRightStart, botRightEnd, true);
    ctx.lineTo(X_RIGHT, Y_CORR_TOP);
    ctx.arc(288, 0, DOME_R, topRightStart, topRightEnd, true);
    ctx.lineTo(CANVAS_W, 0);
    ctx.closePath();
    ctx.clip();
  }

  private renderSideBoxes(ctx: CanvasRenderingContext2D) {
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      const dual = this.boxCharges[i];
      const activeCharge = Math.max(dual.yellow, dual.blue);
      const fillRatio = Math.min(1, activeCharge / Math.max(1, b.maxCharge));

      const palette = this.getBoxPalette(b.tier);
      const isSelected = this.mode === 'sandbox' && this.selectedBoxId === b.id;

      ctx.save();
      const cx = b.x + b.width * 0.5;
      const cy = b.y + b.height * 0.5;
      if (b.triggerPulse > 0) {
        const s = 1 + b.triggerPulse * 0.08;
        ctx.translate(cx, cy);
        ctx.scale(s, s);
        ctx.translate(-cx, -cy);
      }

      // Base dark card fill
      ctx.fillStyle = palette.bg;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.width, b.height, 4);
      ctx.fill();

      // Rising neon progress fill from bottom
      if (fillRatio > 0.01) {
        const fillH = b.height * fillRatio;
        const fy = b.y + b.height - fillH;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(b.x + 1, b.y + 1, b.width - 2, b.height - 2, 3);
        ctx.clip();

        const grad = ctx.createLinearGradient(b.x, fy, b.x, b.y + b.height);
        grad.addColorStop(0, palette.fillTop);
        grad.addColorStop(1, palette.fillBottom);
        ctx.fillStyle = grad;
        ctx.fillRect(b.x, fy, b.width, fillH);

        // Glowing top lip of charge bar
        ctx.fillStyle = palette.lip;
        ctx.fillRect(b.x, fy, b.width, 2.5);
        ctx.restore();
      }

      // Hit flash overlay
      if (b.flashTimer > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${b.flashTimer * 1.6})`;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.width, b.height, 4);
        ctx.fill();
      }

      // Neon border
      ctx.shadowColor = palette.glow;
      ctx.shadowBlur = b.triggerPulse > 0 ? 18 : isSelected ? 14 : 6;
      ctx.strokeStyle = isSelected ? '#ffffff' : palette.border;
      ctx.lineWidth = isSelected ? 2.8 : 2;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.width, b.height, 4);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Cooldown veil after triggering big burst
      if (b.cooldown > 0) {
        const cdRatio = Math.min(1, b.cooldown / Math.max(0.1, b.maxCooldown));
        ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
        ctx.fillRect(b.x + 2, b.y + 2, b.width - 4, (b.height - 4) * cdRatio);
      }

      // Frontline territory ownership indicator bar along the wall-facing edge
      const stripX = b.side === 'left' ? b.x + b.width - 4 : b.x + 1;
      ctx.fillStyle =
        b.owner === 1 ? '#fde047' : b.owner === 2 ? '#38bdf8' : '#e2e8f0';
      ctx.fillRect(stripX, b.y + 4, 3, b.height - 8);

      // Bold centered label (+1, +99, x2)
      const label = b.kind === 'multiply' ? `×${b.value}` : `+${b.value}`;
      ctx.fillStyle =
        b.cooldown > 0
          ? 'rgba(255,255,255,0.62)'
          : b.owner === 2 && this.mode === 'roguelike'
          ? 'rgba(255,255,255,0.72)'
          : '#ffffff';
      ctx.font = '800 31px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, cy + 1);

      if (this.mode === 'sandbox') {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.font = '600 10px system-ui, sans-serif';
        ctx.fillText('點擊調整', cx, b.y + b.height - 9);
      }

      ctx.restore();
    }
  }

  private getBoxPalette(tier: SideBox['tier']) {
    switch (tier) {
      case 'purple':
        return {
          bg: '#2c0b3f',
          fillTop: '#c026d3',
          fillBottom: '#9333ea',
          lip: '#f5d0fe',
          border: '#a855f7',
          glow: '#d946ef',
        };
      case 'gold':
        return {
          bg: '#3b2506',
          fillTop: '#f59e0b',
          fillBottom: '#b45309',
          lip: '#fef08a',
          border: '#fbbf24',
          glow: '#f59e0b',
        };
      case 'cyan':
        return {
          bg: '#083344',
          fillTop: '#06b6d4',
          fillBottom: '#0369a1',
          lip: '#a5f3fc',
          border: '#22d3ee',
          glow: '#06b6d4',
        };
      case 'mythic':
        return {
          bg: '#450a26',
          fillTop: '#f43f5e',
          fillBottom: '#be185d',
          lip: '#fde047',
          border: '#fbbf24',
          glow: '#f43f5e',
        };
      case 'blue':
      default:
        return {
          bg: '#132a4e',
          fillTop: '#2563eb',
          fillBottom: '#1d4ed8',
          lip: '#93c5fd',
          border: '#3b82f6',
          glow: '#3b82f6',
        };
    }
  }

  private renderTerritoryContour(ctx: CanvasRenderingContext2D) {
    const path = new Path2D();

    for (let gy = 0; gy < GRID_H; gy++) {
      const py = gy * CELL_SIZE;
      for (let gx = 0; gx < GRID_W; gx++) {
        const idx = gy * GRID_W + gx;
        const owner = this.grid[idx];
        if (owner === 0) continue;

        // Check right neighbor
        if (gx + 1 < GRID_W) {
          const rightOwner = this.grid[idx + 1];
          if (rightOwner !== 0 && rightOwner !== owner) {
            const x = (gx + 1) * CELL_SIZE;
            path.moveTo(x, py);
            path.lineTo(x, py + CELL_SIZE);
          }
        }
        // Check bottom neighbor
        if (gy + 1 < GRID_H) {
          const botOwner = this.grid[idx + GRID_W];
          if (botOwner !== 0 && botOwner !== owner) {
            const px = gx * CELL_SIZE;
            const y = py + CELL_SIZE;
            path.moveTo(px, y);
            path.lineTo(px + CELL_SIZE, y);
          }
        }
      }
    }

    ctx.save();
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';

    // Outer electric blue-white bloom
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.72)';
    ctx.lineWidth = 6.5;
    ctx.shadowColor = '#60a5fa';
    ctx.shadowBlur = 12;
    ctx.stroke(path);

    // Crisp pure white neon core
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 6;
    ctx.stroke(path);

    ctx.restore();
  }

  private renderArenaOuterWalls(ctx: CanvasRenderingContext2D) {
    const yellowPath = new Path2D();
    const bluePath = new Path2D();

    for (const seg of this.wallSegments) {
      const owner = this.grid[seg.sampleGy * GRID_W + seg.sampleGx];
      const target = owner === 2 ? bluePath : yellowPath;
      target.moveTo(seg.x1, seg.y1);
      target.lineTo(seg.x2, seg.y2);
    }

    ctx.save();
    ctx.lineCap = 'round';

    // Blue perimeter glow
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 5.5;
    ctx.shadowColor = '#0284c7';
    ctx.shadowBlur = 14;
    ctx.stroke(bluePath);

    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2.4;
    ctx.shadowBlur = 4;
    ctx.stroke(bluePath);

    // Yellow perimeter glow
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 5.5;
    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 14;
    ctx.stroke(yellowPath);

    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.6;
    ctx.shadowBlur = 4;
    ctx.stroke(yellowPath);

    ctx.restore();
  }

  private renderBullets(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.lineCap = 'round';

    // Batch by team for minimal canvas state switches & blazing performance!
    for (const team of [1, 2] as const) {
      const outerPath = new Path2D();
      for (let i = 0; i < this.bullets.length; i++) {
        const b = this.bullets[i];
        if (b.team !== team) continue;
        const spd = Math.hypot(b.vx, b.vy) || 1;
        const dx = (b.vx / spd) * 6.5;
        const dy = (b.vy / spd) * 6.5;
        outerPath.moveTo(b.x - dx, b.y - dy);
        outerPath.lineTo(b.x + dx, b.y + dy);
      }

      if (team === 1) {
        // Golden neon outer glow
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
        ctx.lineWidth = 8.5;
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 10;
        ctx.stroke(outerPath);

        // Hot lemon-white capsule core
        ctx.strokeStyle = '#fef9c3';
        ctx.lineWidth = 4.2;
        ctx.shadowBlur = 0;
        ctx.stroke(outerPath);
      } else {
        // Electric cyan outer glow
        ctx.strokeStyle = 'rgba(14, 165, 233, 0.85)';
        ctx.lineWidth = 8.5;
        ctx.shadowColor = '#0284c7';
        ctx.shadowBlur = 10;
        ctx.stroke(outerPath);

        // Hot ice-blue capsule core
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 4.2;
        ctx.shadowBlur = 0;
        ctx.stroke(outerPath);
      }
    }

    ctx.restore();
  }

  private renderCannon(ctx: CanvasRenderingContext2D, c: CannonState, isPlayer: boolean) {
    ctx.save();
    ctx.translate(c.x, c.y);

    const borderGlow = isPlayer ? '#f59e0b' : '#0284c7';
    const borderCore = isPlayer ? '#fde047' : '#38bdf8';
    const bodyFill = isPlayer ? '#2e1205' : '#07193d';
    const hpRatio = Math.max(0, Math.min(1, c.coreHp / Math.max(1, c.maxCoreHp)));
    const yellowPct = (this.yellowCells / Math.max(1, this.totalArenaCells)) * 100;

    // 0. Auxiliary Stickman Flank Gunners when sideTurrets > 0 (or Hand-Painted Tactical Escort Drones for Enemy!)
    if (c.sideTurrets > 0) {
      this.renderFlankStickmanCrew(ctx, c, isPlayer);
    } else if (!isPlayer && ((this.mode === 'roguelike' && (this.wave - 1) % 5 === 4) || (this.mode === 'campaign' && this.campaignIsBoss))) {
      // Hovering Audit Tactical Drones flanking Enemy Boss!
      const droneImg = getSharedImage('assets/sprites/audit_drone.png');
      if (droneImg) {
        for (const sign of [-1, 1] as const) {
          const dx = sign * 78;
          const dy = 14 + Math.sin(this.animTime * 4.5 + sign) * 5;
          ctx.save();
          ctx.translate(dx, dy);
          ctx.rotate(Math.sin(this.animTime * 3 + sign) * 0.08);
          drawSharedParticle(ctx, 'glow', 0, 12, 34, 0.35, 0, true);
          ctx.drawImage(droneImg, -22, -22, 44, 44);
          ctx.restore();
        }
      }
    }

    // Pulsing Comeback Overdrive halo when player is in Last Stand (<28%)
    if (isPlayer && this.lastStandActive) {
      const pulseR = CANNON_BASE_R + 7 + Math.sin(this.animTime * 12) * 3;
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.75)';
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 16;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 1. Rotating rectangular nozzle / barrel
    ctx.save();
    ctx.rotate(c.angle);
    const kick = c.recoil * 5;
    const barrelLen = CANNON_BASE_R + 18 - kick;
    const barrelHalfW = 12.5;

    ctx.shadowColor = borderGlow;
    ctx.shadowBlur = 14;
    ctx.fillStyle = bodyFill;
    ctx.strokeStyle = borderCore;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(12, -barrelHalfW, barrelLen - 12, barrelHalfW * 2, 3);
    ctx.fill();
    ctx.stroke();

    // Muzzle accent stripe
    ctx.fillStyle = borderCore;
    ctx.fillRect(barrelLen - 6, -barrelHalfW + 2, 3, (barrelHalfW - 2) * 2);
    ctx.restore();

    // 2. Circular turret cockpit base
    ctx.shadowColor = borderGlow;
    ctx.shadowBlur = 15;
    ctx.fillStyle = bodyFill;
    ctx.strokeStyle = borderCore;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, CANNON_BASE_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 3. Core HP arc ring inside turret
    if (hpRatio < 0.999) {
      ctx.strokeStyle = isPlayer ? '#fb7185' : '#22d3ee';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, CANNON_BASE_R - 6, -Math.PI, -Math.PI + Math.PI * 2 * hpRatio);
      ctx.stroke();
    }

    // 4. Expressive Stickman Gunner Commander operating the turret!
    const isPanicking = isPlayer
      ? this.lastStandActive || hpRatio < 0.35
      : yellowPct >= 72 || hpRatio < 0.35;
    const isCheering = c.bonusAmmoQueue >= 15 && !isPanicking;
    this.renderStickmanPilot(ctx, c, isPlayer, isCheering, isPanicking);

    // 5. Bonus Ammo Queue Pill Badge beside turret
    if (c.bonusAmmoQueue > 0) {
      const badgeX = CANNON_BASE_R + 24;
      const badgeY = isPlayer ? -10 : 10;
      ctx.save();
      ctx.fillStyle = isPlayer ? 'rgba(120, 53, 15, 0.92)' : 'rgba(12, 74, 110, 0.92)';
      ctx.strokeStyle = borderCore;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(badgeX - 24, badgeY - 11, 48, 22, 11);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isPlayer ? '#fef08a' : '#bae6fd';
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+${c.bonusAmmoQueue}`, badgeX, badgeY + 0.5);
      ctx.restore();
    }

    ctx.restore();
  }

  private renderStickmanPilot(
    ctx: CanvasRenderingContext2D,
    c: CannonState,
    isPlayer: boolean,
    isCheering: boolean,
    isPanicking: boolean
  ) {
    ctx.save();
    const kickOffset = c.recoil * (isPlayer ? 2.8 : -2.8);
    const bodyY = (isPlayer ? 6 : -6) + kickOffset;
    const headY = bodyY + (isPlayer ? -8 : 8);
    const headR = 11;
    const outline = '#0f172a';
    const limbColor = isPlayer ? '#fef3c7' : '#e0f2fe';

    // Stickman torso & arms gripping the rotating turret handles!
    const gripDist = 20 - c.recoil * 3;
    const leftGripX = Math.cos(c.angle - 0.52) * gripDist;
    const leftGripY = Math.sin(c.angle - 0.52) * gripDist;
    const rightGripX = Math.cos(c.angle + 0.52) * gripDist;
    const rightGripY = Math.sin(c.angle + 0.52) * gripDist;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Dark outer stroke for crisp contrast
    ctx.strokeStyle = outline;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(0, bodyY + (isPlayer ? 13 : -13));
    ctx.lineTo(0, bodyY);
    ctx.moveTo(-4, bodyY);
    ctx.lineTo(leftGripX, leftGripY);
    ctx.moveTo(4, bodyY);
    ctx.lineTo(rightGripX, rightGripY);
    ctx.stroke();

    // Inner bright stickman limbs
    ctx.strokeStyle = limbColor;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // 2.5D cylindrical top-left specular rim highlight on limbs & torso
    ctx.save();
    ctx.translate(-0.75, -0.75);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();

    // Fluttering hero headband tails & Cape (Player with Cross-Game Wearable Skins!)
    const playerSkin = isPlayer ? getActiveSkinColors(this.animTime) : null;
    if (isPlayer && playerSkin) {
      if (playerSkin.skin.hasCape) {
        const cw = Math.sin(this.animTime * 9) * 4;
        ctx.save();
        ctx.fillStyle = playerSkin.skin.id === 'emperor' ? '#facc15' : '#dc2626';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-6, bodyY - 2);
        ctx.quadraticCurveTo(-18, bodyY + 10 + cw, -14, bodyY + 26 + cw);
        ctx.lineTo(14, bodyY + 26 - cw * 0.5);
        ctx.quadraticCurveTo(18, bodyY + 10, 6, bodyY - 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      const wave1 = Math.sin(this.animTime * 9) * 3;
      const wave2 = Math.cos(this.animTime * 11) * 3;
      ctx.strokeStyle = playerSkin.headbandColor;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(-headR + 1, headY - 2);
      ctx.lineTo(-headR - 11, headY - 6 + wave1);
      ctx.moveTo(-headR + 1, headY);
      ctx.lineTo(-headR - 10, headY + 4 + wave2);
      ctx.stroke();
    }

    // 2.5D Volumetric Cel-Shaded Sphere Stickman Head (matches stickmanDraw.ts & arcadeArt.ts family!)
    const shakeX = isPanicking ? Math.sin(this.animTime * 36) * 1.6 : 0;
    const hx = shakeX;
    const hy = headY;

    // Subtle chin-to-neck ambient occlusion shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.beginPath();
    ctx.ellipse(hx, hy + (isPlayer ? headR * 0.86 : -headR * 0.86), headR * 0.48, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    const isEnemyBoss =
      !isPlayer &&
      ((this.mode === 'roguelike' && (this.wave - 1) % 5 === 4) ||
        (this.mode === 'campaign' && this.campaignIsBoss));
    const headGrad = ctx.createRadialGradient(
      hx - headR * 0.36,
      hy - headR * 0.38,
      headR * 0.12,
      hx + headR * 0.14,
      hy + headR * 0.18,
      headR * 1.15
    );
    if (isPlayer) {
      headGrad.addColorStop(0, '#ffffff');
      headGrad.addColorStop(0.58, '#f1f5f9');
      headGrad.addColorStop(1, '#cbd5e1');
    } else if (isEnemyBoss) {
      headGrad.addColorStop(0, '#fff1f2');
      headGrad.addColorStop(0.58, '#ffe4e6');
      headGrad.addColorStop(1, '#fda4af');
    } else {
      headGrad.addColorStop(0, '#ffffff');
      headGrad.addColorStop(0.58, '#e2e8f0');
      headGrad.addColorStop(1, '#94a3b8');
    }

    ctx.fillStyle = headGrad;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(hx, hy, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glossy forehead specular highlight bean
    ctx.save();
    ctx.translate(hx - headR * 0.36, hy - headR * 0.38);
    ctx.rotate(-0.55);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.beginPath();
    ctx.ellipse(0, 0, headR * 0.28, headR * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Headgear per faction, wearable skin & wave archetype!
    if (isPlayer && playerSkin) {
      // Hero tactical headband across forehead (colored by equipped skin!)
      ctx.strokeStyle = playerSkin.headbandColor;
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.arc(hx, hy, headR - 1.2, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      // Subtle specular glint along headband top
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(hx, hy, headR - 2.1, Math.PI * 1.22, Math.PI * 1.56);
      ctx.stroke();
      ctx.fillStyle = playerSkin.accentColor;
      ctx.beginPath();
      ctx.arc(hx, hy - headR + 2.2, 2.6, 0, Math.PI * 2);
      ctx.fill();
      if (playerSkin.skin.hasCrown) {
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(hx - 6, hy - headR + 1);
        ctx.lineTo(hx - 7, hy - headR - 8);
        ctx.lineTo(hx - 2, hy - headR - 4);
        ctx.lineTo(hx, hy - headR - 10);
        ctx.lineTo(hx + 2, hy - headR - 4);
        ctx.lineTo(hx + 7, hy - headR - 8);
        ctx.lineTo(hx + 6, hy - headR + 1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      if (playerSkin.skin.hasVisor) {
        ctx.fillStyle = '#22d3ee';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(hx - 7, hy - 3.5, 14, 5, 2);
        ctx.fill();
        ctx.stroke();
      }
      if (playerSkin.skin.hasScarf) {
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(hx - 6, bodyY - 2);
        ctx.lineTo(hx + 6, bodyY - 2);
        ctx.stroke();
      }
    } else {
      // Enemy Boss Archetype headgear
      const cycle = this.mode === 'roguelike' ? (this.wave - 1) % 5 : 0;
      if (cycle === 4 || (this.mode === 'campaign' && this.campaignIsBoss)) {
        // Boss Horns (Heavy General!)
        ctx.fillStyle = '#e11d48';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1.6;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(hx + s * 6, hy - 7);
          ctx.lineTo(hx + s * 13, hy - 16);
          ctx.lineTo(hx + s * 2, hy - 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (cycle === 2 || cycle === 3) {
        // Officer crest / dual tech antennas
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(hx - 6, hy - 9);
        ctx.lineTo(hx - 10, hy - 16);
        ctx.moveTo(hx + 6, hy - 9);
        ctx.lineTo(hx + 10, hy - 16);
        ctx.stroke();
      } else {
        // Tactical blue visor band
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.arc(hx, hy, headR - 1.2, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    }

    // Expressive Stickman Faces!
    const lookX = Math.cos(c.angle) * 2.2;
    const lookY = Math.sin(c.angle) * 1.5;
    ctx.strokeStyle = outline;
    ctx.fillStyle = outline;
    ctx.lineWidth = 1.8;

    if (isPanicking) {
      // Wide O_O eyes + open O mouth + flying sweat drop!
      ctx.beginPath();
      ctx.arc(hx - 3.6, hy - 1, 1.9, 0, Math.PI * 2);
      ctx.arc(hx + 3.6, hy - 1, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(hx, hy + 4.2, 2.3, 3.0, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Animated cyan sweat drop
      const dropOffset = (this.animTime * 20) % 7;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(hx + 13, hy - 5 + dropOffset, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (isCheering) {
      // Fired-up happy ^ ^ eyes!
      for (const ex of [-3.6, 3.6]) {
        ctx.beginPath();
        ctx.arc(hx + ex, hy - 0.5, 2.4, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(hx, hy + 2.5, 3.5, 0, Math.PI);
      ctx.stroke();
    } else if (!isPlayer) {
      // Rival angry eyebrows + smirk
      ctx.beginPath();
      ctx.moveTo(hx - 6 + lookX * 0.5, hy - 4);
      ctx.lineTo(hx - 1.5 + lookX * 0.5, hy - 1.5);
      ctx.moveTo(hx + 6 + lookX * 0.5, hy - 4);
      ctx.lineTo(hx + 1.5 + lookX * 0.5, hy - 1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hx - 3.2 + lookX * 0.5, hy + 0.2 + lookY * 0.4, 1.5, 0, Math.PI * 2);
      ctx.arc(hx + 3.2 + lookX * 0.5, hy + 0.2 + lookY * 0.4, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(hx, hy + 4.2, 2.8, 0.15, Math.PI - 0.15);
      ctx.stroke();
    } else {
      // Hero determined brows & focused eyes tracking aim
      ctx.beginPath();
      ctx.moveTo(hx - 5.5 + lookX * 0.4, hy - 3.6);
      ctx.lineTo(hx - 1.5 + lookX * 0.4, hy - 2.1);
      ctx.moveTo(hx + 5.5 + lookX * 0.4, hy - 3.6);
      ctx.lineTo(hx + 1.5 + lookX * 0.4, hy - 2.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hx - 3.2 + lookX * 0.5, hy - 0.2 + lookY * 0.5, 1.5, 0, Math.PI * 2);
      ctx.arc(hx + 3.2 + lookX * 0.5, hy - 0.2 + lookY * 0.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(hx + lookX * 0.3, hy + 3.5, 2.6, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }

    ctx.restore();
  }

  private renderFlankStickmanCrew(
    ctx: CanvasRenderingContext2D,
    c: CannonState,
    isPlayer: boolean
  ) {
    const baseAngle = isPlayer ? -Math.PI / 2 : Math.PI / 2;
    const borderCore = isPlayer ? '#fde047' : '#38bdf8';
    const bodyFill = isPlayer ? '#2e1205' : '#07193d';

    for (const sign of [-1, 1] as const) {
      ctx.save();
      const fx = sign * 74;
      const fy = isPlayer ? 2 : -2;
      ctx.translate(fx, fy);

      // Mini side barrel pointing toward multiplier wall
      const aimAng = baseAngle + sign * 0.72;
      ctx.save();
      ctx.rotate(aimAng);
      ctx.fillStyle = bodyFill;
      ctx.strokeStyle = borderCore;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(6, -5, 18 - c.recoil * 2.5, 10, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Cute mini Stickman Gunner helper (or Tactical Escort Drone for Enemy side turrets!)
      const droneImg = !isPlayer ? getSharedImage('assets/sprites/audit_drone.png') : null;
      if (droneImg) {
        const hover = Math.sin(this.animTime * 5 + sign) * 3;
        drawSharedParticle(ctx, 'glow', 0, 10 + hover, 28, 0.32, 0, true);
        ctx.drawImage(droneImg, -18, -18 + hover, 36, 36);
        ctx.restore();
        continue;
      }
      const bob = Math.sin(this.animTime * 7 + sign) * 1.2;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(0, 2 + bob);
      ctx.moveTo(0, 4 + bob);
      ctx.lineTo(Math.cos(aimAng) * 10, Math.sin(aimAng) * 10);
      ctx.stroke();

      ctx.strokeStyle = isPlayer ? '#fde68a' : '#bae6fd';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Mini 2.5D Volumetric Sphere Stickman head
      const mhGrad = ctx.createRadialGradient(-2.4, -6.5 + bob, 0.8, 0.8, -3.2 + bob, 7.8);
      mhGrad.addColorStop(0, '#ffffff');
      mhGrad.addColorStop(0.6, '#f1f5f9');
      mhGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = mhGrad;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -4 + bob, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.ellipse(-2.4, -6.5 + bob, 2.0, 1.0, -0.5, 0, Math.PI * 2);
      ctx.fill();

      // Little helmet band
      ctx.strokeStyle = borderCore;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -4 + bob, 6, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();

      // Cute dot eyes
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-2.2, -3.5 + bob, 1.1, 0, Math.PI * 2);
      ctx.arc(2.2, -3.5 + bob, 1.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  private renderEffects(ctx: CanvasRenderingContext2D) {
    // Sparks (with Kenney CC0 additive plasma flare!)
    for (const sp of this.sparks) {
      const alpha = Math.max(0, sp.life / sp.maxLife);
      drawSharedParticle(ctx, 'flare', sp.x, sp.y, sp.size * 4.2 + 4, alpha * 0.75, sp.life * 7, true);
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating "+99!" popups
    for (const ft of this.floatingTexts) {
      const alpha = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(20 * ft.scale)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = '#000000';
      ctx.shadowBlur = 6;
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  private renderCanvasMuteButton(ctx: CanvasRenderingContext2D) {
    const mx = CANVAS_W - 40;
    const my = CANVAS_H - 42;

    ctx.save();
    ctx.fillStyle = 'rgba(20, 20, 24, 0.72)';
    ctx.beginPath();
    ctx.arc(mx, my, 20, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Speaker icon
    ctx.beginPath();
    ctx.moveTo(mx - 8, my - 3);
    ctx.lineTo(mx - 4, my - 3);
    ctx.lineTo(mx + 1, my - 8);
    ctx.lineTo(mx + 1, my + 8);
    ctx.lineTo(mx - 4, my + 3);
    ctx.lineTo(mx - 8, my + 3);
    ctx.closePath();
    ctx.fill();

    if (sound.muted) {
      // Mute slash indicator
      ctx.beginPath();
      ctx.moveTo(mx + 5, my - 4);
      ctx.lineTo(mx + 11, my + 4);
      ctx.moveTo(mx + 11, my - 4);
      ctx.lineTo(mx + 5, my + 4);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(mx - 10, my - 10);
      ctx.lineTo(mx + 10, my + 10);
      ctx.stroke();
    } else {
      // Sound waves
      ctx.beginPath();
      ctx.arc(mx + 2, my, 5, -0.7, 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mx + 2, my, 9, -0.75, 0.75);
      ctx.stroke();
    }

    // Bottom-left FEVER Overdrive Gauge + Golden Aura + Flash!
    const feverActive = this.feverTimer > 0;
    const feverPct = feverActive ? this.feverTimer / 4.0 : this.feverCharge / 100;
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.8)';
    ctx.strokeStyle = feverActive ? '#fde047' : 'rgba(232, 121, 249, 0.5)';
    ctx.lineWidth = feverActive ? 2.4 : 1.5;
    ctx.beginPath();
    ctx.roundRect(14, CANVAS_H - 36, 152, 20, 999);
    ctx.fill();
    ctx.stroke();
    if (feverPct > 0.01) {
      const fg = ctx.createLinearGradient(16, 0, 164, 0);
      fg.addColorStop(0, feverActive ? '#f97316' : '#e879f9');
      fg.addColorStop(1, '#fde047');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.roundRect(16, CANVAS_H - 34, Math.max(8, 148 * feverPct), 16, 999);
      ctx.fill();
    }
    ctx.fillStyle = feverActive ? '#020617' : '#f8fafc';
    ctx.font = '900 10px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(feverActive ? '🔥 FEVER 狂熱彈幕!' : '⚡ FEVER 能量槽', 90, CANVAS_H - 25.5);
    if (feverActive) {
      ctx.strokeStyle = `rgba(250, 204, 21, ${(0.45 + Math.sin(this.animTime * 18) * 0.25).toFixed(2)})`;
      ctx.lineWidth = 7;
      ctx.strokeRect(4, 4, CANVAS_W - 8, CANVAS_H - 8);
    }
    if (this.flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(255, 255, 255, ${this.flashAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }
    ctx.restore();

    ctx.restore();
  }
}
