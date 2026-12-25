// =============================================================================
// 火柴人：倍增跑酷 — 純 TypeScript 偽 3D 跑道、算術閘門與軍團模擬引擎
// （零 DOM 依賴，可直接由 Node 離線腳本進行 30 關通關與難度實測！）
// =============================================================================

export type GateOp = 'add' | 'sub' | 'mul' | 'div';

export interface GateDef {
  op: GateOp;
  value: number;
  /** 可被子彈射擊升級（紅門負數可洗白成藍門正數！） */
  shootable?: boolean;
  maxValue?: number;
  /** 每幾發子彈數值 +1（預設 2） */
  hitsPerTick?: number;
}

export interface OscillateDef {
  amp: number;
  speed: number;
  phase?: number;
}

export interface GatePairEvent {
  kind: 'gate_pair';
  z: number;
  left: GateDef;
  right: GateDef;
  /** 左右門分界 X（預設 0） */
  divider?: number;
  oscillate?: OscillateDef;
}

export interface SawEvent {
  kind: 'saw';
  z: number;
  x: number;
  radius: number;
  oscillate?: OscillateDef;
}

export interface PitEvent {
  kind: 'pit';
  z: number;
  zLen: number;
  xMin: number;
  xMax: number;
}

export interface BarrelEvent {
  kind: 'barrel';
  z: number;
  x: number;
  hp: number;
  rewardKind: 'squad' | 'firepower';
  rewardValue: number;
}

export interface EnemySquadEvent {
  kind: 'enemy_squad';
  z: number;
  x: number;
  width: number;
  count: number;
}

export type TrackEventDef =
  | GatePairEvent
  | SawEvent
  | PitEvent
  | BarrelEvent
  | EnemySquadEvent;

export interface RunnerLevelDef {
  id: number;
  chapter?: 1 | 2 | 3;
  title: string;
  subtitle: string;
  startCount: number;
  speed: number;
  length: number;
  bossHp: number;
  bossName: string;
  star3Remain: number;
  star2Remain: number;
  events: TrackEventDef[];
}

export const RUNNER_CHAPTERS = [
  { id: 1 as const, title: '第 1 章：算術閘門初體驗', range: [1, 10] as const, badge: '倍增電鋸 × 洗門／斷橋／火力桶搶先看' },
  { id: 2 as const, title: '第 2 章：射擊洗門與機關橋', range: [11, 20] as const, badge: '洗白紅門・拆桶升火・斷橋' },
  { id: 3 as const, title: '第 3 章：千人軍團大決戰', range: [21, 30] as const, badge: '移動滑門・高速鋸陣・巨魔決戰' },
];

// -----------------------------------------------------------------------------
// Runtime State Types
// -----------------------------------------------------------------------------

export interface SimGateSide {
  op: GateOp;
  value: number;
  shootable: boolean;
  maxValue: number;
  hitsPerTick: number;
  hitAcc: number;
  flash: number;
}

export interface SimGatePair {
  kind: 'gate_pair';
  id: number;
  z: number;
  baseDivider: number;
  divider: number;
  oscillate?: OscillateDef;
  left: SimGateSide;
  right: SimGateSide;
  triggered: boolean;
  chosenSide?: 'left' | 'right';
}

export interface SimSaw {
  kind: 'saw';
  id: number;
  z: number;
  baseX: number;
  x: number;
  radius: number;
  oscillate?: OscillateDef;
  hitTimer: number;
}

export interface SimPit {
  kind: 'pit';
  id: number;
  z: number;
  zLen: number;
  xMin: number;
  xMax: number;
  hitTimer: number;
}

export interface SimBarrel {
  kind: 'barrel';
  id: number;
  z: number;
  x: number;
  hp: number;
  maxHp: number;
  rewardKind: 'squad' | 'firepower';
  rewardValue: number;
  broken: boolean;
  passed: boolean;
  flash: number;
}

export interface SimEnemySquad {
  kind: 'enemy_squad';
  id: number;
  z: number;
  x: number;
  width: number;
  count: number;
  maxCount: number;
  cleared: boolean;
  flash: number;
}

export type SimTrackObj = SimGatePair | SimSaw | SimPit | SimBarrel | SimEnemySquad;

export interface SimBullet {
  x: number;
  z: number;
  vz: number;
  dmg: number;
  tier: number;
  alive: boolean;
}

export interface SimPopup {
  x: number;
  z: number;
  text: string;
  color: string;
  age: number;
  maxAge: number;
}

export interface RunnerEventFx {
  type: 'good_gate' | 'bad_gate' | 'gate_tick' | 'barrel_break' | 'clash' | 'saw' | 'boss_hit' | 'win' | 'fail';
  isMul?: boolean;
  x?: number;
  z?: number;
  text?: string;
}

export interface RunnerSimWorld {
  level: RunnerLevelDef;
  phase: 'running' | 'boss' | 'won' | 'lost';
  time: number;
  playerX: number;
  targetX: number;
  playerZ: number;
  crowd: number;
  peakCrowd: number;
  firepower: number; // 1..3
  shootCooldown: number;
  objects: SimTrackObj[];
  bullets: SimBullet[];
  popups: SimPopup[];
  bossHp: number;
  bossMaxHp: number;
  bossClashTimer: number;
  giantTimer: number; // Mob Control Giant Champion active duration!
  failReason: string;
  events: RunnerEventFx[];
}

export function formatGateText(g: { op: GateOp; value: number }): string {
  if (g.op === 'add') return `+${g.value}`;
  if (g.op === 'sub') return `-${g.value}`;
  if (g.op === 'mul') return `×${g.value}`;
  return `÷${g.value}`;
}

export function isGatePositive(g: { op: GateOp; value: number }): boolean {
  return g.op === 'add' || g.op === 'mul';
}

export function applyGateMath(crowd: number, g: { op: GateOp; value: number }): number {
  if (g.op === 'add') return Math.min(9999, crowd + g.value);
  if (g.op === 'mul') return Math.min(9999, crowd * g.value);
  if (g.op === 'sub') return Math.max(0, crowd - g.value);
  return Math.max(0, Math.floor(crowd / Math.max(1, g.value)));
}

export function getSquadHalfWidth(crowd: number): number {
  return Math.min(0.36, 0.08 + Math.sqrt(Math.max(1, crowd)) * 0.022);
}

export function createRunnerWorld(level: RunnerLevelDef): RunnerSimWorld {
  let idAcc = 1;
  const objects: SimTrackObj[] = level.events.map((ev) => {
    const id = idAcc++;
    if (ev.kind === 'gate_pair') {
      const makeSide = (s: GateDef): SimGateSide => ({
        op: s.op,
        value: s.value,
        shootable: !!s.shootable,
        maxValue: s.maxValue ?? (s.op === 'sub' ? 35 : s.value + 35),
        hitsPerTick: s.hitsPerTick ?? 2,
        hitAcc: 0,
        flash: 0,
      });
      return {
        kind: 'gate_pair',
        id,
        z: ev.z,
        baseDivider: ev.divider ?? 0,
        divider: ev.divider ?? 0,
        oscillate: ev.oscillate,
        left: makeSide(ev.left),
        right: makeSide(ev.right),
        triggered: false,
      };
    }
    if (ev.kind === 'saw') {
      return {
        kind: 'saw',
        id,
        z: ev.z,
        baseX: ev.x,
        x: ev.x,
        radius: ev.radius,
        oscillate: ev.oscillate,
        hitTimer: 0,
      };
    }
    if (ev.kind === 'pit') {
      return {
        kind: 'pit',
        id,
        z: ev.z,
        zLen: ev.zLen,
        xMin: ev.xMin,
        xMax: ev.xMax,
        hitTimer: 0,
      };
    }
    if (ev.kind === 'barrel') {
      return {
        kind: 'barrel',
        id,
        z: ev.z,
        x: ev.x,
        hp: ev.hp,
        maxHp: ev.hp,
        rewardKind: ev.rewardKind,
        rewardValue: ev.rewardValue,
        broken: false,
        passed: false,
        flash: 0,
      };
    }
    return {
      kind: 'enemy_squad',
      id,
      z: ev.z,
      x: ev.x,
      width: ev.width,
      count: ev.count,
      maxCount: ev.count,
      cleared: false,
      flash: 0,
    };
  });

  return {
    level,
    phase: 'running',
    time: 0,
    playerX: 0,
    targetX: 0,
    playerZ: 0,
    crowd: level.startCount,
    peakCrowd: level.startCount,
    firepower: 1,
    shootCooldown: 0,
    objects,
    bullets: [],
    popups: [],
    bossHp: level.bossHp,
    bossMaxHp: level.bossHp,
    bossClashTimer: 0,
    giantTimer: 0,
    failReason: '',
    events: [],
  };
}

function addPopup(world: RunnerSimWorld, x: number, z: number, text: string, color: string) {
  world.popups.push({ x, z, text, color, age: 0, maxAge: 0.9 });
}

function failWorld(world: RunnerSimWorld, reason: string) {
  if (world.phase === 'won' || world.phase === 'lost') return;
  world.crowd = 0;
  world.phase = 'lost';
  world.failReason = reason;
  world.events.push({ type: 'fail', text: reason });
}

export function stepRunnerWorld(world: RunnerSimWorld, dt: number): void {
  world.events.length = 0;
  const clampedDt = Math.min(dt, 1 / 24);
  world.time += clampedDt;
  if (world.giantTimer > 0) {
    world.giantTimer = Math.max(0, world.giantTimer - clampedDt);
  }

  // Update popups
  for (const p of world.popups) p.age += clampedDt;
  world.popups = world.popups.filter((p) => p.age < p.maxAge);

  if (world.phase === 'won' || world.phase === 'lost') return;

  // Update oscillating objects
  for (const obj of world.objects) {
    if (obj.kind === 'gate_pair') {
      if (obj.oscillate && !obj.triggered) {
        obj.divider =
          obj.baseDivider +
          Math.sin(world.time * obj.oscillate.speed + (obj.oscillate.phase ?? 0)) * obj.oscillate.amp;
      }
      if (obj.left.flash > 0) obj.left.flash = Math.max(0, obj.left.flash - clampedDt * 5);
      if (obj.right.flash > 0) obj.right.flash = Math.max(0, obj.right.flash - clampedDt * 5);
    } else if (obj.kind === 'saw') {
      if (obj.oscillate) {
        obj.x =
          obj.baseX +
          Math.sin(world.time * obj.oscillate.speed + (obj.oscillate.phase ?? 0)) * obj.oscillate.amp;
      }
      if (obj.hitTimer > 0) obj.hitTimer = Math.max(0, obj.hitTimer - clampedDt);
    } else if (obj.kind === 'pit') {
      if (obj.hitTimer > 0) obj.hitTimer = Math.max(0, obj.hitTimer - clampedDt);
    } else if (obj.kind === 'barrel' || obj.kind === 'enemy_squad') {
      if (obj.flash > 0) obj.flash = Math.max(0, obj.flash - clampedDt * 5);
    }
  }

  // Boss Showdown Phase!
  if (world.phase === 'boss') {
    world.playerX += (0 - world.playerX) * Math.min(1, clampedDt * 6);
    world.bossClashTimer += clampedDt;

    // Rapid dramatic clash: each stickman carries (1 + (firepower-1)*0.32) combat power against bossHp!
    const dpsMultiplier = 1 + (world.firepower - 1) * 0.32;
    const clashRate = Math.max(24, Math.ceil(Math.max(world.bossMaxHp, world.crowd) / 1.45));
    const dmgStep = Math.max(1, Math.round(clashRate * clampedDt));

    if (world.bossHp > 0 && world.crowd > 0) {
      const bossDamage = Math.min(world.bossHp, Math.ceil(dmgStep * dpsMultiplier));
      const crowdLoss = Math.min(world.crowd, Math.max(1, Math.floor(bossDamage / dpsMultiplier)));
      world.bossHp = Math.max(0, world.bossHp - bossDamage);
      world.crowd = Math.max(0, world.crowd - crowdLoss);
      world.events.push({ type: 'boss_hit', x: 0, z: world.level.length + 75 });
    }

    if (world.bossHp <= 0) {
      // Ensure at least 1 hero stands victorious if boss hit 0 on exact same tick
      if (world.crowd <= 0) world.crowd = 1;
      world.phase = 'won';
      world.events.push({ type: 'win' });
    } else if (world.crowd <= 0) {
      failWorld(
        world,
        `👑 差一點！${world.level.bossName} 還剩 ${world.bossHp} 血量！多穿過藍色倍增門或射擊洗白紅門吧！`
      );
    }
    return;
  }

  // Running Phase
  const clampedTarget = Math.max(-0.82, Math.min(0.82, world.targetX));
  world.playerX += (clampedTarget - world.playerX) * Math.min(1, clampedDt * 15);

  const prevZ = world.playerZ;
  world.playerZ += world.level.speed * clampedDt;

  // Auto-fire cyan volley darts forward (scales cleanly with crowd & firepower!)
  world.shootCooldown -= clampedDt;
  if (world.shootCooldown <= 0 && world.crowd > 0) {
    const baseRate = 0.14 - Math.min(0.065, Math.sqrt(world.crowd) * 0.0045);
    const interval = Math.max(0.045, baseRate / (1 + (world.firepower - 1) * 0.45));
    world.shootCooldown = interval;

    const streams = world.firepower >= 3 ? 3 : world.firepower === 2 ? 2 : 1;
    const dmgPerDart = 1 + Math.floor(Math.sqrt(world.crowd) * 0.16);
    const spread = Math.min(0.16, getSquadHalfWidth(world.crowd) * 0.55);
    for (let s = 0; s < streams; s++) {
      const offset = streams === 1 ? 0 : streams === 2 ? (s === 0 ? -spread : spread) : (s - 1) * spread;
      world.bullets.push({
        x: Math.max(-0.92, Math.min(0.92, world.playerX + offset)),
        z: world.playerZ + 18,
        vz: world.level.speed + 780,
        dmg: dmgPerDart,
        tier: world.firepower,
        alive: true,
      });
    }
  }

  // Advance bullets & check hits against shootable gates, barrels, enemy squads!
  for (const b of world.bullets) {
    if (!b.alive) continue;
    const oldZ = b.z;
    b.z += b.vz * clampedDt;
    if (b.z > world.playerZ + 680 || b.z > world.level.length + 50) {
      b.alive = false;
      continue;
    }

    for (const obj of world.objects) {
      if (!b.alive) break;
      if (obj.kind === 'barrel' && !obj.broken && !obj.passed) {
        if (oldZ <= obj.z + 18 && b.z >= obj.z - 18 && Math.abs(b.x - obj.x) <= 0.28) {
          b.alive = false;
          obj.hp = Math.max(0, obj.hp - b.dmg);
          obj.flash = 1;
          if (obj.hp <= 0) {
            obj.broken = true;
            if (obj.rewardKind === 'squad') {
              world.crowd = Math.min(9999, world.crowd + obj.rewardValue);
              world.peakCrowd = Math.max(world.peakCrowd, world.crowd);
              addPopup(world, obj.x, obj.z, `🛢️ +${obj.rewardValue} 兵力！`, '#34d399');
            } else {
              world.firepower = Math.min(3, world.firepower + obj.rewardValue);
              addPopup(world, obj.x, obj.z, `🔥 火力升級 Lv.${world.firepower}！`, '#fde047');
            }
            world.events.push({ type: 'barrel_break', x: obj.x, z: obj.z });
          }
        }
      } else if (obj.kind === 'enemy_squad' && !obj.cleared) {
        if (oldZ <= obj.z + 22 && b.z >= obj.z - 22 && Math.abs(b.x - obj.x) <= obj.width * 0.52) {
          b.alive = false;
          obj.count = Math.max(0, obj.count - b.dmg);
          obj.flash = 1;
          if (obj.count <= 0) {
            obj.cleared = true;
            addPopup(world, obj.x, obj.z, '💥 敵軍殲滅！', '#6ee7b7');
            world.events.push({ type: 'clash', x: obj.x, z: obj.z });
          }
        }
      } else if (obj.kind === 'gate_pair' && !obj.triggered) {
        if (oldZ <= obj.z + 12 && b.z >= obj.z - 12) {
          const side = b.x < obj.divider ? obj.left : obj.right;
          if (side.shootable && (side.op === 'sub' || side.op === 'add')) {
            b.alive = false;
            side.flash = 1;
            side.hitAcc += Math.max(1, Math.min(3, b.dmg));
            while (side.hitAcc >= side.hitsPerTick) {
              side.hitAcc -= side.hitsPerTick;
              if (side.op === 'sub') {
                side.value -= 1;
                if (side.value <= 0) {
                  side.op = 'add';
                  side.value = 1;
                }
              } else if (side.op === 'add' && side.value < side.maxValue) {
                side.value += 1;
              }
            }
            world.events.push({ type: 'gate_tick', x: b.x, z: obj.z });
          }
        }
      }
    }
  }
  world.bullets = world.bullets.filter((b) => b.alive);

  // Check Player Squad Collisions with Track Objects
  const squadR = getSquadHalfWidth(world.crowd);
  for (const obj of world.objects) {
    if (obj.kind === 'gate_pair' && !obj.triggered) {
      if (prevZ < obj.z && world.playerZ >= obj.z) {
        obj.triggered = true;
        const chooseLeft = world.playerX < obj.divider;
        obj.chosenSide = chooseLeft ? 'left' : 'right';
        const chosen = chooseLeft ? obj.left : obj.right;
        const before = world.crowd;
        world.crowd = applyGateMath(world.crowd, chosen);
        world.peakCrowd = Math.max(world.peakCrowd, world.crowd);
        const good = isGatePositive(chosen);
        addPopup(
          world,
          world.playerX,
          obj.z,
          formatGateText(chosen),
          good ? (chosen.op === 'mul' ? '#fde047' : '#38bdf8') : '#fb7185'
        );
        world.events.push({
          type: good ? 'good_gate' : 'bad_gate',
          isMul: chosen.op === 'mul',
          x: world.playerX,
          z: obj.z,
        });
        if (world.crowd <= 0 && before > 0) {
          failWorld(world, `🚪 誤入紅色陷阱門（${formatGateText(chosen)}），火柴人小隊全軍覆沒！`);
          return;
        }
      }
    } else if (obj.kind === 'saw') {
      if (Math.abs(world.playerZ - obj.z) <= 34 && obj.hitTimer <= 0) {
        const distX = Math.abs(world.playerX - obj.x);
        const overlap = obj.radius + squadR * 0.65 - distX;
        if (overlap > 0.02) {
          obj.hitTimer = 0.14;
          const ratio = Math.min(1, overlap / (obj.radius + 0.14));
          const lost = Math.max(3, Math.round(world.crowd * (0.24 + ratio * 0.34)));
          world.crowd = Math.max(0, world.crowd - lost);
          // Physical lateral recoil away from spinning saw blade!
          const pushDir = world.playerX >= obj.x ? 1 : -1;
          world.playerX = Math.max(-0.82, Math.min(0.82, world.playerX + pushDir * 0.12));
          addPopup(world, obj.x, obj.z, `⚙️ -${lost}`, '#fb7185');
          world.events.push({ type: 'saw', x: obj.x, z: obj.z });
          if (world.crowd <= 0) {
            failWorld(world, '⚙️ 哎呀！小隊被旋轉電鋸切光啦！提前左右閃避鋸片吧！');
            return;
          }
        }
      }
    } else if (obj.kind === 'pit') {
      if (world.playerZ >= obj.z && world.playerZ <= obj.z + obj.zLen && obj.hitTimer <= 0) {
        const left = Math.max(world.playerX - squadR * 0.7, obj.xMin);
        const right = Math.min(world.playerX + squadR * 0.7, obj.xMax);
        if (right > left) {
          obj.hitTimer = 0.12;
          const frac = (right - left) / Math.max(0.12, squadR * 1.4);
          const lost = Math.max(3, Math.round(world.crowd * (0.28 + frac * 0.44)));
          world.crowd = Math.max(0, world.crowd - lost);
          addPopup(world, world.playerX, world.playerZ, `🕳️ -${lost}`, '#f87171');
          world.events.push({ type: 'saw', x: world.playerX, z: world.playerZ });
          if (world.crowd <= 0) {
            failWorld(world, '🕳️ 小隊整批掉進斷橋深淵啦！看好橋面缺口提早換道！');
            return;
          }
        }
      }
    } else if (obj.kind === 'barrel' && !obj.broken && !obj.passed) {
      if (prevZ < obj.z && world.playerZ >= obj.z) {
        obj.passed = true;
        if (Math.abs(world.playerX - obj.x) <= 0.24 + squadR * 0.45) {
          // Physically shatter the barrel on collision so stickmen NEVER clip through a solid barrel!
          obj.broken = true;
          if (world.giantTimer > 0) {
            // Mob Control Giant Champion one-punch smashes barrels for FREE + instant reward!
            if (obj.rewardKind === 'firepower') {
              world.firepower = Math.min(3, world.firepower + 1);
              addPopup(world, obj.x, obj.z, '👑 巨人破桶 🔥火力UP!', '#fde047');
            } else {
              world.crowd = Math.min(9999, world.crowd + obj.rewardValue);
              world.peakCrowd = Math.max(world.peakCrowd, world.crowd);
              addPopup(world, obj.x, obj.z, `👑 巨人破桶 +${obj.rewardValue}`, '#fde047');
            }
            world.events.push({ type: 'barrel_break', x: obj.x, z: obj.z });
          } else {
            const pushDir = world.playerX >= obj.x ? 1 : -1;
            world.playerX = Math.max(-0.82, Math.min(0.82, world.playerX + pushDir * 0.14));
            const lost = Math.min(world.crowd, Math.max(4, Math.round(world.crowd * 0.24)));
            world.crowd = Math.max(0, world.crowd - lost);
            addPopup(world, obj.x, obj.z, `💥 -${lost}`, '#fb923c');
            world.events.push({ type: 'clash', x: obj.x, z: obj.z });
            if (world.crowd <= 0) {
              failWorld(world, '🛢️ 沒打爆鐵桶直接撞上去了！提早對準鐵桶傾瀉火力或閃開！');
              return;
            }
          }
        }
      }
    } else if (obj.kind === 'enemy_squad' && !obj.cleared) {
      if (prevZ < obj.z && world.playerZ >= obj.z) {
        const distX = Math.abs(world.playerX - obj.x);
        if (distX <= obj.width * 0.46 + squadR * 0.42) {
          obj.cleared = true;
          const efficiency = (world.firepower >= 2 ? 0.85 : 1.0) * (world.giantTimer > 0 ? 0.55 : 1.0);
          const cost = Math.ceil(obj.count * efficiency);
          if (world.crowd > cost) {
            world.crowd -= cost;
            addPopup(
              world,
              obj.x,
              obj.z,
              world.giantTimer > 0 ? `👊 巨人橫掃 -${cost}` : `⚔️ -${cost}`,
              world.giantTimer > 0 ? '#fde047' : '#fca5a5'
            );
            world.events.push({ type: 'clash', x: obj.x, z: obj.z });
          } else {
            failWorld(world, `⚔️ 紅軍小隊（${obj.count} 人）擋住了去路！先多衝藍門擴編兵力吧！`);
            return;
          }
        }
      }
    }
  }

  // Reached Boss Castle Plaza!
  if (world.playerZ >= world.level.length) {
    world.playerZ = world.level.length;
    world.phase = 'boss';
  }
}

// -----------------------------------------------------------------------------
// Headless Smart-Steering Simulator (Used by offline 30-level verifier!)
// -----------------------------------------------------------------------------

export function simulateRunnerBot(
  level: RunnerLevelDef,
  mode: 'smart' | 'center'
): { won: boolean; crowd: number; peakCrowd: number; firepower: number; stars: number; failReason: string } {
  const world = createRunnerWorld(level);
  const dt = 1 / 60;

  for (let step = 0; step < 3600 && (world.phase === 'running' || world.phase === 'boss'); step++) {
    if (mode === 'smart' && world.phase === 'running') {
      // Find nearest upcoming active hazard / gate / barrel to steer optimally!
      let desiredX = world.playerX;
      let bestZ = Infinity;

      // Priority 1: imminent saw or pit within 220 units -> dodge!
      let dodging = false;
      for (const obj of world.objects) {
        if (obj.kind === 'saw' && obj.z >= world.playerZ - 20 && obj.z - world.playerZ < 210) {
          desiredX = obj.x >= 0 ? -0.68 : 0.68;
          dodging = true;
          break;
        }
        if (obj.kind === 'pit' && obj.z + obj.zLen >= world.playerZ && obj.z - world.playerZ < 210) {
          const mid = (obj.xMin + obj.xMax) * 0.5;
          desiredX = mid >= 0 ? -0.68 : 0.68;
          dodging = true;
          break;
        }
      }

      if (!dodging) {
        for (const obj of world.objects) {
          if (obj.kind === 'gate_pair' && !obj.triggered && obj.z >= world.playerZ && obj.z < bestZ) {
            bestZ = obj.z;
            // Evaluate expected crowd after left vs right (including shootable potential!)
            const leftVal = applyGateMath(world.crowd, obj.left) + (obj.left.shootable ? 12 : 0);
            const rightVal = applyGateMath(world.crowd, obj.right) + (obj.right.shootable ? 12 : 0);
            desiredX = leftVal >= rightVal ? Math.max(-0.72, obj.divider - 0.45) : Math.min(0.72, obj.divider + 0.45);
          } else if (obj.kind === 'barrel' && !obj.broken && !obj.passed && obj.z >= world.playerZ + 40 && obj.z - world.playerZ < 420 && obj.z < bestZ) {
            bestZ = obj.z;
            desiredX = obj.x;
          } else if (obj.kind === 'enemy_squad' && !obj.cleared && obj.z >= world.playerZ && obj.z < bestZ && obj.width < 1.2) {
            // Avoid single-lane enemy squad if we can just step around it!
            bestZ = obj.z;
            desiredX = obj.x >= 0 ? -0.68 : 0.68;
          }
        }
      }
      world.targetX = desiredX;
    } else if (mode === 'center') {
      world.targetX = 0.05; // slightly right of center (classic bad ad actor!)
    }
    stepRunnerWorld(world, dt);
  }

  const stars =
    world.phase !== 'won'
      ? 0
      : world.crowd >= level.star3Remain
        ? 3
        : world.crowd >= level.star2Remain
          ? 2
          : 1;
  return {
    won: world.phase === 'won',
    crowd: world.crowd,
    peakCrowd: world.peakCrowd,
    firepower: world.firepower,
    stars,
    failReason: world.failReason,
  };
}
