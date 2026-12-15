// =============================================================================
// 火柴人：一筆畫救援 — 純 TypeScript 2D 剛體畫線、蜂群 AI 與機關物理引擎
// （零 DOM / Canvas 依賴，可直接由 Node 離線腳本進行 100% 決定性物理實測！）
// =============================================================================

export const WORLD_W = 760;
export const WORLD_H = 510;
export const INK_RADIUS = 6;
export const STROKE_STEP = 10;
export const STICKMAN_RADIUS = 16;
export const BEE_RADIUS = 7.5;
export const GRAVITY = 600;

export interface Vec2 {
  x: number;
  y: number;
}

export interface StickmanDef {
  x: number;
  y: number;
  isHostage?: boolean;
}

export interface BlockDef {
  /** Center X, Center Y, Width, Height, optional rotation in radians */
  x: number;
  y: number;
  w: number;
  h: number;
  angle?: number;
  kind?: 'stone' | 'wood' | 'ice';
}

export interface PegDef {
  x: number;
  y: number;
  r?: number;
}

export interface HiveDef {
  x: number;
  y: number;
  count: number;
  delay?: number;
  beeSpeed?: number;
}

export interface LavaDef {
  x: number; // left
  y: number; // top
  w: number;
  h: number;
}

export interface SpikeDef {
  x: number; // left
  y: number; // top
  w: number;
  h: number;
  dir: 'up' | 'down' | 'left' | 'right';
}

export interface BoulderDef {
  x: number;
  y: number;
  r: number;
  vx?: number;
  vy?: number;
  delay?: number;
}

export interface BombDef {
  x: number;
  y: number;
  r?: number;
  vx?: number;
  vy?: number;
  fuse?: number;
  blastRadius?: number;
}

export interface FanDef {
  x: number; // left
  y: number; // top
  w: number;
  h: number;
  fx: number; // acceleration X
  fy: number; // acceleration Y
}

export interface DrawLevelDef {
  id: number;
  chapter?: 1 | 2 | 3;
  title: string;
  subtitle: string;
  maxInk: number;
  star3Ink: number;
  star2Ink: number;
  surviveSec?: number;
  stickmen: StickmanDef[];
  blocks: BlockDef[];
  pegs?: PegDef[];
  hives?: HiveDef[];
  lava?: LavaDef[];
  spikes?: SpikeDef[];
  boulders?: BoulderDef[];
  bombs?: BombDef[];
  fans?: FanDef[];
  /** 經離線物理引擎實測可通關的參考一筆畫路徑 */
  hintStroke: [number, number][];
}

export const DRAW_CHAPTERS = [
  { id: 1 as const, title: '第 1 章：蜂巢與岩漿初遇篇', range: [1, 10] as const, badge: '蜂群・吊掛 × 滾石／炸彈搶先看' },
  { id: 2 as const, title: '第 2 章：滾石、尖刺與強風篇', range: [11, 20] as const, badge: '落石導流・強風錨定・雙人質' },
  { id: 3 as const, title: '第 3 章：地獄蜂巢總攻擊篇', range: [21, 30] as const, badge: '三蜂巢・爆彈・終極一筆畫' },
];

// -----------------------------------------------------------------------------
// Runtime Simulation Entities
// -----------------------------------------------------------------------------

export interface SimStickman {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  isHostage: boolean;
  stung: boolean;
  hurtKind?: 'bee' | 'lava' | 'spike' | 'boulder' | 'bomb' | 'fall';
  sweatPhase: number;
}

export interface SimBee {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  phase: number;
  hitCooldown: number;
  alive: boolean;
}

export interface SimBoulder {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  angle: number;
  omega: number;
  delay: number;
  active: boolean;
}

export interface SimBomb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  angle: number;
  fuse: number;
  maxFuse: number;
  blastRadius: number;
  exploded: boolean;
  explosionAge: number;
}

export interface SimRigidStroke {
  /** Center of mass in world space */
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  omega: number;
  mass: number;
  invMass: number;
  inertia: number;
  invInertia: number;
  /** Local vertices relative to COM */
  localPts: Vec2[];
  /** Cached world vertices updated after every integrate/correction */
  worldPts: Vec2[];
  /** Total drawn pixel length */
  length: number;
}

export interface SimEvent {
  type: 'bee_bonk' | 'boulder_hit' | 'explosion' | 'fail' | 'win';
  x?: number;
  y?: number;
  reason?: string;
}

export interface DrawSimWorld {
  level: DrawLevelDef;
  phase: 'drawing' | 'running' | 'won' | 'lost';
  elapsed: number;
  surviveSec: number;
  failReason: string;
  stickmen: SimStickman[];
  bees: SimBee[];
  boulders: SimBoulder[];
  bombs: SimBomb[];
  hiveSpawned: number[];
  stroke: SimRigidStroke | null;
  rngState: number;
  events: SimEvent[];
}

// Deterministic fast PRNG (Mulberry32)
function nextRand(world: DrawSimWorld): number {
  world.rngState = (world.rngState + 0x6d2b79f5) >>> 0;
  let t = world.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// -----------------------------------------------------------------------------
// Geometry Helpers (OBB, Segment-Circle, Point-Segment)
// -----------------------------------------------------------------------------

export function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function closestPointOnSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): { x: number; y: number; t: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-8) return { x: ax, y: ay, t: 0 };
  let t = ((px - ax) * abx + (py - ay) * aby) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return { x: ax + abx * t, y: ay + aby * t, t };
}

function getBlockCorners(b: BlockDef): Vec2[] {
  const hw = b.w * 0.5;
  const hh = b.h * 0.5;
  const ang = b.angle ?? 0;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const local: [number, number][] = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  return local.map(([lx, ly]) => ({
    x: b.x + lx * c - ly * s,
    y: b.y + lx * s + ly * c,
  }));
}

/** Circle vs Oriented Box collision info: normal points FROM box TO circle */
function circleVsBlock(
  cx: number,
  cy: number,
  cr: number,
  b: BlockDef
): { nx: number; ny: number; pen: number; contactX: number; contactY: number } | null {
  const ang = b.angle ?? 0;
  const cos = Math.cos(-ang);
  const sin = Math.sin(-ang);
  const dx = cx - b.x;
  const dy = cy - b.y;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;

  const hw = b.w * 0.5;
  const hh = b.h * 0.5;
  const clampedX = Math.max(-hw, Math.min(hw, lx));
  const clampedY = Math.max(-hh, Math.min(hh, ly));

  let nlx = lx - clampedX;
  let nly = ly - clampedY;
  const dSq = nlx * nlx + nly * nly;

  if (dSq > cr * cr) return null;

  let pen: number;
  if (dSq > 1e-8) {
    const d = Math.sqrt(dSq);
    nlx /= d;
    nly /= d;
    pen = cr - d;
  } else {
    // Circle center is inside OBB: push out along nearest face
    const ox = hw - Math.abs(lx);
    const oy = hh - Math.abs(ly);
    if (ox < oy) {
      nlx = lx >= 0 ? 1 : -1;
      nly = 0;
      pen = ox + cr;
    } else {
      nlx = 0;
      nly = ly >= 0 ? 1 : -1;
      pen = oy + cr;
    }
  }

  // Rotate normal and contact back to world space
  const wCos = Math.cos(ang);
  const wSin = Math.sin(ang);
  const nx = nlx * wCos - nly * wSin;
  const ny = nlx * wSin + nly * wCos;
  const contactX = b.x + clampedX * wCos - clampedY * wSin;
  const contactY = b.y + clampedX * wSin + clampedY * wCos;

  return { nx, ny, pen, contactX, contactY };
}

function pointInsideRect(px: number, py: number, r: number, rx: number, ry: number, rw: number, rh: number): boolean {
  const cx = Math.max(rx, Math.min(rx + rw, px));
  const cy = Math.max(ry, Math.min(ry + rh, py));
  return distSq(px, py, cx, cy) <= r * r;
}

// -----------------------------------------------------------------------------
// Drawing Validation (Prevents drawing inside terrain, stickmen, or hazards)
// -----------------------------------------------------------------------------

export function isPointDrawable(level: DrawLevelDef, x: number, y: number): boolean {
  const margin = INK_RADIUS + 2;
  if (x < margin || x > WORLD_W - margin || y < margin || y > WORLD_H - margin) return false;

  for (const b of level.blocks) {
    if (circleVsBlock(x, y, INK_RADIUS + 1.5, b)) return false;
  }
  for (const p of level.pegs ?? []) {
    const pr = (p.r ?? 9) + INK_RADIUS + 1.5;
    if (distSq(x, y, p.x, p.y) < pr * pr) return false;
  }
  for (const s of level.stickmen) {
    const sr = STICKMAN_RADIUS + INK_RADIUS + 4;
    if (distSq(x, y, s.x, s.y) < sr * sr) return false;
  }
  for (const h of level.hives ?? []) {
    const hr = 22 + INK_RADIUS;
    if (distSq(x, y, h.x, h.y) < hr * hr) return false;
  }
  for (const r of level.boulders ?? []) {
    const rr = r.r + INK_RADIUS + 3;
    if (distSq(x, y, r.x, r.y) < rr * rr) return false;
  }
  for (const bm of level.bombs ?? []) {
    const br = (bm.r ?? 15) + INK_RADIUS + 3;
    if (distSq(x, y, bm.x, bm.y) < br * br) return false;
  }
  for (const lv of level.lava ?? []) {
    if (pointInsideRect(x, y, INK_RADIUS, lv.x, lv.y, lv.w, lv.h)) return false;
  }
  return true;
}

export function isSegmentDrawable(level: DrawLevelDef, ax: number, ay: number, bx: number, by: number): boolean {
  const d = Math.hypot(bx - ax, by - ay);
  const steps = Math.max(1, Math.ceil(d / 6));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!isPointDrawable(level, ax + (bx - ax) * t, ay + (by - ay) * t)) return false;
  }
  return true;
}

export function measureStrokeLength(pts: Vec2[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return len;
}

/** Resample a coarse polyline (such as hintStroke) into smooth evenly-spaced points */
export function resampleStroke(rawPts: Vec2[], step = STROKE_STEP, maxLength = Infinity): Vec2[] {
  if (rawPts.length === 0) return [];
  if (rawPts.length === 1) return [{ x: rawPts[0].x, y: rawPts[0].y }];
  const out: Vec2[] = [{ x: rawPts[0].x, y: rawPts[0].y }];
  let total = 0;
  for (let i = 1; i < rawPts.length; i++) {
    const ax = out[out.length - 1].x;
    const ay = out[out.length - 1].y;
    const bx = rawPts[i].x;
    const by = rawPts[i].y;
    const segLen = Math.hypot(bx - ax, by - ay);
    if (segLen < 1e-4) continue;
    let cur = step;
    while (cur <= segLen) {
      if (total + step > maxLength) return out;
      const t = cur / segLen;
      out.push({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t });
      total += step;
      cur += step;
    }
    const rem = Math.hypot(bx - out[out.length - 1].x, by - out[out.length - 1].y);
    if (rem >= 3 && total + rem <= maxLength) {
      out.push({ x: bx, y: by });
      total += rem;
    }
  }
  return out;
}

// -----------------------------------------------------------------------------
// Build Rigid Body Stroke
// -----------------------------------------------------------------------------

function updateStrokeWorldPts(st: SimRigidStroke): void {
  const c = Math.cos(st.angle);
  const s = Math.sin(st.angle);
  for (let i = 0; i < st.localPts.length; i++) {
    const lp = st.localPts[i];
    st.worldPts[i].x = st.x + lp.x * c - lp.y * s;
    st.worldPts[i].y = st.y + lp.x * s + lp.y * c;
  }
}

export function buildRigidStroke(pts: Vec2[]): SimRigidStroke | null {
  if (pts.length < 2) return null;

  let totalLen = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (l < 1e-4) continue;
    totalLen += l;
    cx += ((pts[i].x + pts[i - 1].x) * 0.5) * l;
    cy += ((pts[i].y + pts[i - 1].y) * 0.5) * l;
  }
  if (totalLen < 4) return null;
  cx /= totalLen;
  cy /= totalLen;

  const localPts = pts.map((p) => ({ x: p.x - cx, y: p.y - cy }));
  const worldPts = pts.map((p) => ({ x: p.x, y: p.y }));

  // Mass scales smoothly with ink length (light enough that wind/boulders/swarms flip sloppy unanchored domes!)
  const mass = Math.max(1.6, Math.min(13.5, totalLen * 0.025));
  let inertia = 0;
  for (let i = 1; i < localPts.length; i++) {
    const a = localPts[i - 1];
    const b = localPts[i];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l < 1e-4) continue;
    const dm = mass * (l / totalLen);
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    inertia += dm * (mx * mx + my * my + (l * l) / 12);
  }
  inertia = Math.max(inertia, mass * 320);

  return {
    x: cx,
    y: cy,
    angle: 0,
    vx: 0,
    vy: 0,
    omega: 0,
    mass,
    invMass: 1 / mass,
    inertia,
    invInertia: 1 / inertia,
    localPts,
    worldPts,
    length: totalLen,
  };
}

// -----------------------------------------------------------------------------
// Create & Step Simulation World
// -----------------------------------------------------------------------------

export function createDrawWorld(level: DrawLevelDef): DrawSimWorld {
  return {
    level,
    phase: 'drawing',
    elapsed: 0,
    surviveSec: level.surviveSec ?? 5.0,
    failReason: '',
    stickmen: level.stickmen.map((s, i) => ({
      x: s.x,
      y: s.y,
      vx: 0,
      vy: 0,
      r: STICKMAN_RADIUS,
      isHostage: !!s.isHostage,
      stung: false,
      sweatPhase: i * 1.7,
    })),
    bees: [],
    boulders: (level.boulders ?? []).map((b) => ({
      x: b.x,
      y: b.y,
      vx: b.vx ?? 0,
      vy: b.vy ?? 0,
      r: b.r,
      angle: 0,
      omega: (b.vx ?? 0) / Math.max(10, b.r),
      delay: b.delay ?? 0,
      active: (b.delay ?? 0) <= 0,
    })),
    bombs: (level.bombs ?? []).map((bm) => ({
      x: bm.x,
      y: bm.y,
      vx: bm.vx ?? 0,
      vy: bm.vy ?? 0,
      r: bm.r ?? 15,
      angle: 0,
      fuse: bm.fuse ?? 2.3,
      maxFuse: bm.fuse ?? 2.3,
      blastRadius: bm.blastRadius ?? 82,
      exploded: false,
      explosionAge: 0,
    })),
    hiveSpawned: (level.hives ?? []).map(() => 0),
    stroke: null,
    rngState: ((level.id * 2654435761) ^ 0x9e3779b9) >>> 0,
    events: [],
  };
}

export function commitStrokeAndStart(world: DrawSimWorld, pts: Vec2[]): boolean {
  if (world.phase !== 'drawing') return false;
  world.stroke = pts.length >= 2 ? buildRigidStroke(pts) : null;
  world.phase = 'running';
  world.elapsed = 0;
  return true;
}

function applyStrokeStaticImpulse(
  st: SimRigidStroke,
  contactX: number,
  contactY: number,
  nx: number,
  ny: number,
  pen: number,
  restitution = 0.08,
  friction = 0.62
): void {
  // Positional correction
  const rx = contactX - st.x;
  const ry = contactY - st.y;
  const rCrossN = rx * ny - ry * nx;
  const effInvMass = st.invMass + rCrossN * rCrossN * st.invInertia;
  if (effInvMass <= 1e-9) return;

  const corr = Math.max(0, pen - 0.02) * 0.92;
  const corrImpulse = corr / effInvMass;
  st.x += nx * corrImpulse * st.invMass;
  st.y += ny * corrImpulse * st.invMass;
  st.angle += rCrossN * corrImpulse * st.invInertia;

  // Relative velocity at contact point
  const vx = st.vx - st.omega * ry;
  const vy = st.vy + st.omega * rx;
  const vn = vx * nx + vy * ny;
  if (vn < 0) {
    const jn = (-(1 + restitution) * vn) / effInvMass;
    st.vx += nx * jn * st.invMass;
    st.vy += ny * jn * st.invMass;
    st.omega += rCrossN * jn * st.invInertia;

    // Tangential friction
    const tx = -ny;
    const ty = nx;
    const vt = vx * tx + vy * ty;
    const rCrossT = rx * ty - ry * tx;
    const effInvT = st.invMass + rCrossT * rCrossT * st.invInertia;
    if (effInvT > 1e-9) {
      let jt = -vt / effInvT;
      const maxJt = jn * friction;
      if (jt > maxJt) jt = maxJt;
      else if (jt < -maxJt) jt = -maxJt;
      st.vx += tx * jt * st.invMass;
      st.vy += ty * jt * st.invMass;
      st.omega += rCrossT * jt * st.invInertia;
    }
  }
}

function resolveCircleVsRigidStroke(
  circle: { x: number; y: number; vx: number; vy: number; r: number },
  circleMass: number,
  st: SimRigidStroke,
  restitution: number,
  friction: number,
  pushStrokeScale = 1.0
): boolean {
  const cInvM = 1 / circleMass;
  let hit = false;
  const pts = st.worldPts;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const q = closestPointOnSegment(circle.x, circle.y, a.x, a.y, b.x, b.y);
    const dx = circle.x - q.x;
    const dy = circle.y - q.y;
    const minDist = circle.r + INK_RADIUS;
    const dSq = dx * dx + dy * dy;
    if (dSq >= minDist * minDist) continue;

    hit = true;
    let d = Math.sqrt(dSq);
    let nx: number;
    let ny: number;
    if (d > 1e-5) {
      nx = dx / d;
      ny = dy / d;
    } else {
      const segLen = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      nx = -(b.y - a.y) / segLen;
      ny = (b.x - a.x) / segLen;
      d = 0;
    }
    const pen = minDist - d;

    const rx = q.x - st.x;
    const ry = q.y - st.y;
    const rCrossN = rx * ny - ry * nx;
    const sInvM = st.invMass * pushStrokeScale;
    const sInvI = st.invInertia * pushStrokeScale;
    const effInv = cInvM + sInvM + rCrossN * rCrossN * sInvI;
    if (effInv <= 1e-9) continue;

    // Crisp anti-penetration positional separation
    const corr = Math.max(0, pen - 0.02) * 0.96;
    const cImp = corr / effInv;
    circle.x += nx * cImp * cInvM;
    circle.y += ny * cImp * cInvM;
    st.x -= nx * cImp * sInvM;
    st.y -= ny * cImp * sInvM;
    st.angle -= rCrossN * cImp * sInvI;

    // Velocity impulse
    const svx = st.vx - st.omega * ry;
    const svy = st.vy + st.omega * rx;
    const rvx = circle.vx - svx;
    const rvy = circle.vy - svy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      const jn = (-(1 + restitution) * vn) / effInv;
      circle.vx += nx * jn * cInvM;
      circle.vy += ny * jn * cInvM;
      st.vx -= nx * jn * sInvM;
      st.vy -= ny * jn * sInvM;
      st.omega -= rCrossN * jn * sInvI;

      // Tangential friction
      const tx = -ny;
      const ty = nx;
      const vt = rvx * tx + rvy * ty;
      const rCrossT = rx * ty - ry * tx;
      const effInvT = cInvM + sInvM + rCrossT * rCrossT * sInvI;
      if (effInvT > 1e-9) {
        let jt = -vt / effInvT;
        const maxJt = jn * friction;
        if (jt > maxJt) jt = maxJt;
        else if (jt < -maxJt) jt = -maxJt;
        circle.vx += tx * jt * cInvM;
        circle.vy += ty * jt * cInvM;
        st.vx -= tx * jt * sInvM;
        st.vy -= ty * jt * sInvM;
        st.omega -= rCrossT * jt * sInvI;
      }
    }
    updateStrokeWorldPts(st);
  }
  return hit;
}

function resolveCircleVsTerrain(
  circle: { x: number; y: number; vx: number; vy: number; r: number },
  level: DrawLevelDef,
  restitution: number,
  friction: number,
  collideSpikes = false
): void {
  // World side & ceiling bounds (floor is open if lava is below, solid otherwise? Keep side walls & ceiling solid!)
  if (circle.x < circle.r) {
    circle.x = circle.r;
    if (circle.vx < 0) circle.vx = -circle.vx * restitution;
  } else if (circle.x > WORLD_W - circle.r) {
    circle.x = WORLD_W - circle.r;
    if (circle.vx > 0) circle.vx = -circle.vx * restitution;
  }
  if (circle.y < circle.r) {
    circle.y = circle.r;
    if (circle.vy < 0) circle.vy = -circle.vy * restitution;
  }

  for (const b of level.blocks) {
    const col = circleVsBlock(circle.x, circle.y, circle.r, b);
    if (!col) continue;
    circle.x += col.nx * col.pen;
    circle.y += col.ny * col.pen;
    const vn = circle.vx * col.nx + circle.vy * col.ny;
    if (vn < 0) {
      const f = b.kind === 'ice' ? friction * 0.15 : friction;
      circle.vx -= (1 + restitution) * vn * col.nx;
      circle.vy -= (1 + restitution) * vn * col.ny;
      const tx = -col.ny;
      const ty = col.nx;
      const vt = circle.vx * tx + circle.vy * ty;
      circle.vx -= vt * Math.min(1, f * 0.35) * tx;
      circle.vy -= vt * Math.min(1, f * 0.35) * ty;
    }
  }

  for (const p of level.pegs ?? []) {
    const pr = p.r ?? 9;
    const dx = circle.x - p.x;
    const dy = circle.y - p.y;
    const minD = circle.r + pr;
    const dSq = dx * dx + dy * dy;
    if (dSq < minD * minD && dSq > 1e-6) {
      const d = Math.sqrt(dSq);
      const nx = dx / d;
      const ny = dy / d;
      circle.x += nx * (minD - d);
      circle.y += ny * (minD - d);
      const vn = circle.vx * nx + circle.vy * ny;
      if (vn < 0) {
        circle.vx -= (1 + restitution) * vn * nx;
        circle.vy -= (1 + restitution) * vn * ny;
      }
    }
  }

  if (collideSpikes) {
    for (const sp of level.spikes ?? []) {
      const col = circleVsBlock(circle.x, circle.y, circle.r, {
        x: sp.x + sp.w * 0.5,
        y: sp.y + sp.h * 0.5,
        w: sp.w,
        h: sp.h,
      });
      if (!col) continue;
      circle.x += col.nx * col.pen;
      circle.y += col.ny * col.pen;
      const vn = circle.vx * col.nx + circle.vy * col.ny;
      if (vn < 0) {
        circle.vx -= (1 + restitution) * vn * col.nx;
        circle.vy -= (1 + restitution) * vn * col.ny;
      }
    }
  }
}

function resolveRigidStrokeVsTerrain(st: SimRigidStroke, level: DrawLevelDef, inWind = false): void {
  const blocks = level.blocks;
  const pegs = level.pegs ?? [];
  const spikes = level.spikes ?? [];
  const blockCorners = blocks.map(getBlockCorners);
  const stoneFriction = inWind ? 0.14 : 0.42;

  for (let iter = 0; iter < 5; iter++) {
    updateStrokeWorldPts(st);
    const pts = st.worldPts;

    // 1. Stroke vertices vs World bounds
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.x < INK_RADIUS) applyStrokeStaticImpulse(st, p.x, p.y, 1, 0, INK_RADIUS - p.x, 0.08, stoneFriction);
      else if (p.x > WORLD_W - INK_RADIUS)
        applyStrokeStaticImpulse(st, p.x, p.y, -1, 0, p.x - (WORLD_W - INK_RADIUS), 0.08, stoneFriction);
      if (p.y < INK_RADIUS) applyStrokeStaticImpulse(st, p.x, p.y, 0, 1, INK_RADIUS - p.y, 0.08, stoneFriction);
      else if (p.y > WORLD_H - INK_RADIUS)
        applyStrokeStaticImpulse(st, p.x, p.y, 0, -1, p.y - (WORLD_H - INK_RADIUS), 0.08, stoneFriction);
    }

    updateStrokeWorldPts(st);

    // 2. Stroke vertices AND segment midpoints vs Blocks & Spikes (prevents mid-segment sagging into terrain!)
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      for (let bIdx = 0; bIdx < blocks.length; bIdx++) {
        const b = blocks[bIdx];
        const col = circleVsBlock(p.x, p.y, INK_RADIUS, b);
        if (col) {
          const fr = b.kind === 'ice' ? 0.06 : stoneFriction;
          applyStrokeStaticImpulse(st, col.contactX, col.contactY, col.nx, col.ny, col.pen, 0.06, fr);
        }
      }
      if (i > 0) {
        const mx = (pts[i - 1].x + p.x) * 0.5;
        const my = (pts[i - 1].y + p.y) * 0.5;
        for (let bIdx = 0; bIdx < blocks.length; bIdx++) {
          const b = blocks[bIdx];
          const col = circleVsBlock(mx, my, INK_RADIUS, b);
          if (col) {
            const fr = b.kind === 'ice' ? 0.06 : stoneFriction;
            applyStrokeStaticImpulse(st, col.contactX, col.contactY, col.nx, col.ny, col.pen, 0.06, fr);
          }
        }
      }
      for (const sp of spikes) {
        const col = circleVsBlock(p.x, p.y, INK_RADIUS, {
          x: sp.x + sp.w * 0.5,
          y: sp.y + sp.h * 0.5,
          w: sp.w,
          h: sp.h,
        });
        if (col) {
          applyStrokeStaticImpulse(st, col.contactX, col.contactY, col.nx, col.ny, col.pen, 0.05, stoneFriction);
        }
      }
    }

    updateStrokeWorldPts(st);

    // 3. Block corners vs Stroke segments (high corner grip rewards straddling ledges/cliffs!)
    for (let bIdx = 0; bIdx < blocks.length; bIdx++) {
      const corners = blockCorners[bIdx];
      const b = blocks[bIdx];
      const fr = b.kind === 'ice' ? 0.08 : 0.72;
      for (const c of corners) {
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1];
          const bPt = pts[i];
          const q = closestPointOnSegment(c.x, c.y, a.x, a.y, bPt.x, bPt.y);
          const dx = q.x - c.x;
          const dy = q.y - c.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < INK_RADIUS * INK_RADIUS && dSq > 1e-6) {
            const d = Math.sqrt(dSq);
            applyStrokeStaticImpulse(st, c.x, c.y, dx / d, dy / d, INK_RADIUS - d, 0.05, fr);
          }
        }
      }
    }

    updateStrokeWorldPts(st);

    // 4. Peg circles vs Stroke segments (high peg grip rewards hooking iron pins!)
    for (const peg of pegs) {
      const pr = peg.r ?? 9;
      const minD = pr + INK_RADIUS;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const bPt = pts[i];
        const q = closestPointOnSegment(peg.x, peg.y, a.x, a.y, bPt.x, bPt.y);
        const dx = q.x - peg.x;
        const dy = q.y - peg.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < minD * minD && dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          applyStrokeStaticImpulse(st, peg.x + (dx / d) * pr, peg.y + (dy / d) * pr, dx / d, dy / d, minD - d, 0.04, 0.86);
        }
      }
    }
  }
  updateStrokeWorldPts(st);
}

function triggerFail(
  world: DrawSimWorld,
  stickman: SimStickman,
  kind: NonNullable<SimStickman['hurtKind']>,
  reason: string
): void {
  if (world.phase !== 'running') return;
  stickman.stung = true;
  stickman.hurtKind = kind;
  world.phase = 'lost';
  world.failReason = reason;
  world.events.push({ type: 'fail', x: stickman.x, y: stickman.y, reason });
}

export function stepDrawWorld(world: DrawSimWorld, dt: number): void {
  world.events.length = 0;
  if (world.phase !== 'running') {
    // Still animate explosion age if lost/won
    for (const bm of world.bombs) {
      if (bm.exploded) bm.explosionAge += dt;
    }
    return;
  }

  const clampedDt = Math.min(dt, 1 / 30);
  const substeps = 6;
  const subDt = clampedDt / substeps;
  const level = world.level;
  const fans = level.fans ?? [];

  for (let sub = 0; sub < substeps; sub++) {
    world.elapsed += subDt;

    // 1. Spawn Bees from Hives
    const hives = level.hives ?? [];
    for (let hIdx = 0; hIdx < hives.length; hIdx++) {
      const hive = hives[hIdx];
      const delay = hive.delay ?? 0.12;
      if (world.elapsed < delay) continue;
      const spawned = world.hiveSpawned[hIdx];
      const interval = Math.max(0.06, 0.9 / Math.max(4, hive.count));
      const shouldHave = Math.min(hive.count, Math.floor((world.elapsed - delay) / interval) + 1);
      while (world.hiveSpawned[hIdx] < shouldHave) {
        const idx = world.hiveSpawned[hIdx]++;
        const ang = (idx / Math.max(1, hive.count)) * Math.PI * 2 + nextRand(world) * 0.6;
        const speed = hive.beeSpeed ?? 255;
        world.bees.push({
          id: hIdx * 100 + idx,
          x: hive.x + Math.cos(ang) * 14,
          y: hive.y + Math.sin(ang) * 14,
          vx: Math.cos(ang) * 90,
          vy: Math.sin(ang) * 90,
          speed: speed * (0.92 + nextRand(world) * 0.18),
          phase: nextRand(world) * Math.PI * 2,
          hitCooldown: 0,
          alive: true,
        });
      }
    }

    // 2. Integrate Rigid Stroke (Gravity + Wind Fans + Damping)
    let strokeInWind = false;
    if (world.stroke) {
      const st = world.stroke;
      st.vy += GRAVITY * subDt;
      for (const f of fans) {
        if (pointInsideRect(st.x, st.y, 26, f.x, f.y, f.w, f.h)) {
          strokeInWind = true;
          st.vx += f.fx * 2.15 * subDt;
          st.vy += f.fy * 1.45 * subDt;
        }
      }
      st.vx *= strokeInWind ? 0.998 : 0.995;
      st.vy *= 0.996;
      st.omega *= 0.985;
      // Cap extreme velocities for stability
      const maxV = 680;
      const spd = Math.hypot(st.vx, st.vy);
      if (spd > maxV) {
        st.vx = (st.vx / spd) * maxV;
        st.vy = (st.vy / spd) * maxV;
      }
      st.omega = Math.max(-9, Math.min(9, st.omega));
      st.x += st.vx * subDt;
      st.y += st.vy * subDt;
      st.angle += st.omega * subDt;
      resolveRigidStrokeVsTerrain(st, level, strokeInWind);
    }

    // 3. Integrate Stickmen
    for (const sm of world.stickmen) {
      sm.sweatPhase += subDt * 6;
      sm.vy += GRAVITY * subDt;
      for (const f of fans) {
        if (pointInsideRect(sm.x, sm.y, sm.r, f.x, f.y, f.w, f.h)) {
          sm.vx += f.fx * subDt;
          sm.vy += f.fy * subDt;
        }
      }
      sm.vx *= 0.992;
      sm.x += sm.vx * subDt;
      sm.y += sm.vy * subDt;
      resolveCircleVsTerrain(sm, level, 0.12, 0.72, false);
      if (world.stroke) {
        resolveCircleVsRigidStroke(sm, 1.15, world.stroke, 0.1, 0.55, 0.55);
        resolveCircleVsTerrain(sm, level, 0.1, 0.72, false);
        // Second projection pass ensures falling ink NEVER visibly overlaps stickman's head!
        resolveCircleVsRigidStroke(sm, 1.15, world.stroke, 0.05, 0.4, 0.75);
        resolveRigidStrokeVsTerrain(world.stroke, level, strokeInWind);
      }
    }

    // Stickman vs Stickman separation
    for (let i = 0; i < world.stickmen.length; i++) {
      for (let j = i + 1; j < world.stickmen.length; j++) {
        const a = world.stickmen[i];
        const b = world.stickmen[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minD = a.r + b.r;
        const dSq = dx * dx + dy * dy;
        if (dSq < minD * minD && dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const nx = dx / d;
          const ny = dy / d;
          const push = (minD - d) * 0.5;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }

    // 4. Integrate Boulders
    for (const bd of world.boulders) {
      if (!bd.active) {
        bd.delay -= subDt;
        if (bd.delay <= 0) bd.active = true;
        else continue;
      }
      bd.vy += GRAVITY * subDt;
      for (const f of fans) {
        if (pointInsideRect(bd.x, bd.y, bd.r, f.x, f.y, f.w, f.h)) {
          bd.vx += f.fx * 0.45 * subDt;
          bd.vy += f.fy * 0.45 * subDt;
        }
      }
      bd.x += bd.vx * subDt;
      bd.y += bd.vy * subDt;
      bd.angle += (bd.vx / Math.max(12, bd.r)) * subDt;
      resolveCircleVsTerrain(bd, level, 0.32, 0.004, true);
      if (world.stroke) {
        const boulderMass = 6.8 * (bd.r / 22) * (bd.r / 22);
        const hit = resolveCircleVsRigidStroke(bd, boulderMass, world.stroke, 0.34, 0.14, 1.65);
        if (hit) {
          // Second hard-separation pass prevents heavy boulders from sinking into thin ink lines!
          resolveCircleVsRigidStroke(bd, boulderMass, world.stroke, 0.2, 0.1, 1.2);
          if (Math.hypot(bd.vx, bd.vy) > 95) {
            world.events.push({ type: 'boulder_hit', x: bd.x, y: bd.y });
          }
        }
        resolveRigidStrokeVsTerrain(world.stroke, level, strokeInWind);
      }
    }

    // 5. Integrate Bombs & Detonation
    for (const bm of world.bombs) {
      if (bm.exploded) {
        bm.explosionAge += subDt;
        continue;
      }
      bm.vy += GRAVITY * subDt;
      for (const f of fans) {
        if (pointInsideRect(bm.x, bm.y, bm.r, f.x, f.y, f.w, f.h)) {
          bm.vx += f.fx * 0.7 * subDt;
          bm.vy += f.fy * 0.7 * subDt;
        }
      }
      bm.x += bm.vx * subDt;
      bm.y += bm.vy * subDt;
      bm.angle += (bm.vx / Math.max(10, bm.r)) * subDt;
      resolveCircleVsTerrain(bm, level, 0.46, 0.004, true);
      if (world.stroke) {
        resolveCircleVsRigidStroke(bm, 1.4, world.stroke, 0.48, 0.22, 0.65);
        resolveRigidStrokeVsTerrain(world.stroke, level);
      }
      bm.fuse -= subDt;
      if (bm.fuse <= 0) {
        bm.exploded = true;
        bm.explosionAge = 0;
        world.events.push({ type: 'explosion', x: bm.x, y: bm.y });
        // Blast impulse on ink stroke (flips unanchored domes if bomb explodes right on top!)
        if (world.stroke) {
          const dx = world.stroke.x - bm.x;
          const dy = world.stroke.y - bm.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < bm.blastRadius * 2.1) {
            const strength = (1 - d / (bm.blastRadius * 2.1)) * 780;
            world.stroke.vx += (dx / d) * strength;
            world.stroke.vy += (dy / d) * strength - 220;
            world.stroke.omega += (dx >= 0 ? 1 : -1) * 5.2;
          }
        }
        // Check blast damage on stickmen (deflect bombs away before detonation!)
        for (const sm of world.stickmen) {
          const d = Math.hypot(sm.x - bm.x, sm.y - bm.y);
          if (d < bm.blastRadius + sm.r + 12) {
            triggerFail(world, sm, 'bomb', '💥 炸彈在火柴人身邊引爆了！畫道斜坡把炸彈彈遠一點吧！');
          }
        }
      }
    }

    // 6. Integrate Angry Bee Swarm AI & Shield Ramming
    for (let i = 0; i < world.bees.length; i++) {
      const bee = world.bees[i];
      if (!bee.alive) continue;
      if (bee.hitCooldown > 0) bee.hitCooldown -= subDt;

      // Steer toward nearest stickman
      let target = world.stickmen[0];
      let bestD = Infinity;
      for (const sm of world.stickmen) {
        const d = distSq(bee.x, bee.y, sm.x, sm.y);
        if (d < bestD) {
          bestD = d;
          target = sm;
        }
      }
      const dx = target.x - bee.x;
      const dy = target.y - bee.y;
      const dist = Math.hypot(dx, dy) || 1;
      const buzzAngle = Math.sin(world.elapsed * 16 + bee.phase) * 0.42;
      const dirX = dx / dist;
      const dirY = dy / dist;
      const steerX = dirX * Math.cos(buzzAngle) - dirY * Math.sin(buzzAngle);
      const steerY = dirX * Math.sin(buzzAngle) + dirY * Math.cos(buzzAngle);

      const accel = bee.hitCooldown > 0 ? 520 : 1450;
      bee.vx += steerX * accel * subDt;
      bee.vy += steerY * accel * subDt;

      // Flock separation so bees spread out and probe for gaps!
      for (let j = i + 1; j < world.bees.length; j++) {
        const other = world.bees[j];
        const sdx = bee.x - other.x;
        const sdy = bee.y - other.y;
        const sdSq = sdx * sdx + sdy * sdy;
        if (sdSq < 324 && sdSq > 1e-4) {
          const sd = Math.sqrt(sdSq);
          const push = (18 - sd) * 24 * subDt;
          const nx = sdx / sd;
          const ny = sdy / sd;
          bee.vx += nx * push;
          bee.vy += ny * push;
          other.vx -= nx * push;
          other.vy -= ny * push;
        }
      }

      const spd = Math.hypot(bee.vx, bee.vy);
      if (spd > bee.speed) {
        bee.vx = (bee.vx / spd) * bee.speed;
        bee.vy = (bee.vy / spd) * bee.speed;
      }

      bee.x += bee.vx * subDt;
      bee.y += bee.vy * subDt;

      // Bee vs Terrain (bounces cleanly around walls/ledges)
      const beeProxy = { x: bee.x, y: bee.y, vx: bee.vx, vy: bee.vy, r: BEE_RADIUS };
      resolveCircleVsTerrain(beeProxy, level, 0.65, 0.05, true);
      bee.x = beeProxy.x;
      bee.y = beeProxy.y;
      bee.vx = beeProxy.vx;
      bee.vy = beeProxy.vy;

      // Bee vs Drawn Ink Shield (double-pass hard bounce prevents bees clipping into stroke!)
      if (world.stroke) {
        const hit = resolveCircleVsRigidStroke(beeProxy, 1.12, world.stroke, 0.92, 0.08, 1.0);
        if (hit) {
          resolveCircleVsRigidStroke(beeProxy, 1.12, world.stroke, 0.4, 0.04, 0.5);
        }
        bee.x = beeProxy.x;
        bee.y = beeProxy.y;
        bee.vx = beeProxy.vx;
        bee.vy = beeProxy.vy;
        if (hit) {
          bee.hitCooldown = 0.12;
          world.events.push({ type: 'bee_bonk', x: bee.x, y: bee.y });
          resolveRigidStrokeVsTerrain(world.stroke, level, strokeInWind);
        }
      }
    }

    // 7. Hazard Checks against Every Stickman
    for (const sm of world.stickmen) {
      if (sm.y > WORLD_H + 14) {
        triggerFail(world, sm, 'fall', '😱 火柴人掉進深淵啦！畫個牢靠的底座或橋樑托住他！');
        break;
      }
      for (const lv of level.lava ?? []) {
        if (pointInsideRect(sm.x, sm.y, sm.r - 2, lv.x, lv.y, lv.w, lv.h)) {
          triggerFail(world, sm, 'lava', '🔥 哎呀！火柴人掉進岩漿池變成烤肉串啦！');
          break;
        }
      }
      if (world.phase !== 'running') break;

      for (const sp of level.spikes ?? []) {
        if (pointInsideRect(sm.x, sm.y, sm.r - 2, sp.x, sp.y, sp.w, sp.h)) {
          triggerFail(world, sm, 'spike', '⚡ 刺到了！別讓火柴人被推去撞尖刺陣！');
          break;
        }
      }
      if (world.phase !== 'running') break;

      for (const bd of world.boulders) {
        if (!bd.active) continue;
        const minD = sm.r + bd.r - 2;
        if (distSq(sm.x, sm.y, bd.x, bd.y) < minD * minD) {
          triggerFail(world, sm, 'boulder', '🪨 咚！火柴人被滾石壓成紙片人啦！畫斜坡導開巨石！');
          break;
        }
      }
      if (world.phase !== 'running') break;

      for (const bee of world.bees) {
        const minD = sm.r + BEE_RADIUS - 2;
        if (distSq(sm.x, sm.y, bee.x, bee.y) < minD * minD) {
          triggerFail(world, sm, 'bee', '🐝 嗡嗡叮！蜜蜂鑽進缺口把火柴人叮成豬頭啦！');
          break;
        }
      }
      if (world.phase !== 'running') break;
    }

    if (world.phase !== 'running') return;

    // 8. Check Survival Victory!
    if (world.elapsed >= world.surviveSec) {
      world.phase = 'won';
      world.events.push({ type: 'win' });
      return;
    }
  }
}

/** Headless helper: simulate a full run with a given raw stroke (or empty stroke) */
export function simulateLevelHeadless(
  level: DrawLevelDef,
  rawStroke: [number, number][] | null
): { won: boolean; elapsed: number; failReason: string; inkUsed: number } {
  const world = createDrawWorld(level);
  const pts = rawStroke
    ? resampleStroke(
        rawStroke.map(([x, y]) => ({ x, y })),
        STROKE_STEP,
        level.maxInk
      )
    : [];
  const inkUsed = measureStrokeLength(pts);
  commitStrokeAndStart(world, pts);

  const dt = 1 / 60;
  const maxSteps = Math.ceil(((level.surviveSec ?? 5) + 0.5) * 60);
  for (let i = 0; i < maxSteps && world.phase === 'running'; i++) {
    stepDrawWorld(world, dt);
  }
  return {
    won: world.phase === 'won',
    elapsed: world.elapsed,
    failReason: world.failReason,
    inkUsed,
  };
}
