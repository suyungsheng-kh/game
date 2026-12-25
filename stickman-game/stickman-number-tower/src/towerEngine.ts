// =============================================================================
// 火柴人：數字攻塔 — 規則引擎、精確求解器、難度分析與關卡產生器
// （本檔不依賴任何其他模組，可直接被 Node 離線腳本載入驗證）
//
// 核心規則：
//   1. 每座塔必須「由下往上」逐層攻略，只能進入該塔最低一層尚未突破的房間。
//   2. 戰力必須「嚴格大於」敵人才能擊敗並吸收其戰力。
//   3. 💣 火藥桶：使「正上方」與「左右相鄰塔同一層」尚未擊敗的敵人戰力減半（十字爆破）。
//   4. 🛡️ 聖盾可抵銷一次詛咒（-N 陷阱或 ÷N 詛咒）。
//   5. 鎖住的房間需先取得同色鑰匙；魔王天守需先肅清前面所有塔的敵人。
// =============================================================================

export type RoomKind =
  | 'enemy'
  | 'boss'
  | 'add'
  | 'mul'
  | 'shield'
  | 'curse_sub'
  | 'curse_div'
  | 'barrel';

export type KeyColor = 'red' | 'cyan';

export interface RoomDef {
  id: string;
  kind: RoomKind;
  value: number;
  label: string;
  lockColor?: KeyColor;
  grantsKey?: KeyColor;
  rescuesHostage?: boolean;
}

export interface TowerDef {
  id: string;
  name: string;
  unlockMode: 'open' | 'prev_enemies';
  rooms: RoomDef[];
}

export interface TowerLevelDef {
  id: number;
  chapter?: 1 | 2 | 3;
  title: string;
  subtitle: string;
  heroStartPower: number;
  towers: TowerDef[];
}

export interface TowerSimState {
  power: number;
  shields: number;
  keys: { red: boolean; cyan: boolean };
  cleared: Record<string, boolean>;
  roomValues: Record<string, number>;
}

export const TOWER_CHAPTERS = [
  { id: 1 as const, title: '第 1 章：見習勇者爬塔篇', range: [1, 10] as const, badge: '先加後乘 × 火藥桶／聖盾搶先看' },
  { id: 2 as const, title: '第 2 章：聖盾與火藥桶篇', range: [11, 20] as const, badge: '聖盾破咒・十字火藥' },
  { id: 3 as const, title: '第 3 章：魔王城極限算術篇', range: [21, 30] as const, badge: '四塔迷陣・極限算術' },
];

// -----------------------------------------------------------------------------
// 1. 規則（UI 使用的物件版）
// -----------------------------------------------------------------------------

export function makeInitialTowerState(level: TowerLevelDef): TowerSimState {
  const roomValues: Record<string, number> = {};
  for (const t of level.towers) {
    for (const r of t.rooms) roomValues[r.id] = r.value;
  }
  return {
    power: level.heroStartPower,
    shields: 0,
    keys: { red: false, cyan: false },
    cleared: {},
    roomValues,
  };
}

export function isTowerUnlocked(level: TowerLevelDef, state: TowerSimState, tIdx: number): boolean {
  const t = level.towers[tIdx];
  if (!t) return false;
  if (t.unlockMode === 'open' || tIdx === 0) return true;
  for (let i = 0; i < tIdx; i++) {
    for (const r of level.towers[i].rooms) {
      if ((r.kind === 'enemy' || r.kind === 'boss') && !state.cleared[r.id]) return false;
    }
  }
  return true;
}

export type RoomBlockReason = 'cleared' | 'tower_locked' | 'below' | 'key_red' | 'key_cyan';

/** 回傳房間目前無法進入的原因；可進入時回傳 null。 */
export function getRoomBlockReason(
  level: TowerLevelDef,
  state: TowerSimState,
  tIdx: number,
  rIdx: number
): RoomBlockReason | null {
  const tower = level.towers[tIdx];
  const room = tower?.rooms[rIdx];
  if (!tower || !room) return 'cleared';
  if (state.cleared[room.id]) return 'cleared';
  if (!isTowerUnlocked(level, state, tIdx)) return 'tower_locked';
  for (let i = 0; i < rIdx; i++) {
    if (!state.cleared[tower.rooms[i].id]) return 'below';
  }
  if (room.lockColor && !state.keys[room.lockColor]) {
    return room.lockColor === 'red' ? 'key_red' : 'key_cyan';
  }
  return null;
}

export function isRoomAccessible(
  level: TowerLevelDef,
  state: TowerSimState,
  tIdx: number,
  room: RoomDef
): boolean {
  const rIdx = level.towers[tIdx]?.rooms.findIndex((r) => r.id === room.id) ?? -1;
  if (rIdx < 0) return false;
  return getRoomBlockReason(level, state, tIdx, rIdx) === null;
}

/** 火藥桶十字爆破範圍：正上方 + 左右相鄰塔同一層。 */
export function getBarrelTargets(
  level: TowerLevelDef,
  tIdx: number,
  rIdx: number
): { tIdx: number; rIdx: number }[] {
  const out: { tIdx: number; rIdx: number }[] = [];
  const tower = level.towers[tIdx];
  if (!tower) return out;
  if (rIdx + 1 < tower.rooms.length) out.push({ tIdx, rIdx: rIdx + 1 });
  for (const nt of [tIdx - 1, tIdx + 1]) {
    const tw = level.towers[nt];
    if (tw && rIdx < tw.rooms.length) out.push({ tIdx: nt, rIdx });
  }
  return out;
}

export interface RoomActionOutcome {
  success: boolean;
  nextState: TowerSimState;
  failReason?: string;
  shieldBlocked?: boolean;
  blastedRoomIds?: string[];
}

export function applyTowerRoomAction(
  level: TowerLevelDef,
  state: TowerSimState,
  tIdx: number,
  rIdx: number
): RoomActionOutcome | null {
  const tower = level.towers[tIdx];
  const room = tower?.rooms[rIdx];
  if (!room || getRoomBlockReason(level, state, tIdx, rIdx) !== null) return null;

  const curVal = state.roomValues[room.id];
  const next: TowerSimState = {
    power: state.power,
    shields: state.shields,
    keys: { ...state.keys },
    cleared: { ...state.cleared, [room.id]: true },
    roomValues: { ...state.roomValues },
  };

  let shieldBlocked = false;
  const blastedRoomIds: string[] = [];

  if (room.kind === 'enemy' || room.kind === 'boss') {
    if (next.power <= curVal) {
      return {
        success: false,
        nextState: state,
        failReason:
          next.power === curVal
            ? `戰力平手（${next.power} vs ${curVal}）無法擊破！必須「嚴格大於 (>)」敵人才能獲勝！`
            : `戰力不足（你的戰力 ${next.power} <= 敵方 ${curVal}）！先攻略其他塔累積戰力，或改變加乘順序吧！`,
      };
    }
    next.power += curVal;
  } else if (room.kind === 'add') {
    next.power += curVal;
  } else if (room.kind === 'mul') {
    next.power *= curVal;
  } else if (room.kind === 'shield') {
    next.shields += 1;
  } else if (room.kind === 'curse_sub') {
    if (next.shields > 0) {
      next.shields -= 1;
      shieldBlocked = true;
    } else {
      if (next.power <= curVal) {
        return {
          success: false,
          nextState: state,
          failReason: `戰力（${next.power}）不足以承受 -${curVal} 陷阱而歸零倒下！先拿聖盾或累積戰力再來！`,
        };
      }
      next.power -= curVal;
    }
  } else if (room.kind === 'curse_div') {
    if (next.shields > 0) {
      next.shields -= 1;
      shieldBlocked = true;
    } else {
      next.power = Math.max(1, Math.floor(next.power / curVal));
    }
  } else if (room.kind === 'barrel') {
    for (const tg of getBarrelTargets(level, tIdx, rIdx)) {
      const adj = level.towers[tg.tIdx].rooms[tg.rIdx];
      if (!next.cleared[adj.id] && (adj.kind === 'enemy' || adj.kind === 'boss')) {
        next.roomValues[adj.id] = Math.max(1, Math.floor(next.roomValues[adj.id] / 2));
        blastedRoomIds.push(adj.id);
      }
    }
  }

  if (room.grantsKey) next.keys[room.grantsKey] = true;

  return { success: true, nextState: next, shieldBlocked, blastedRoomIds };
}

export function isTowerStageWon(level: TowerLevelDef, state: TowerSimState): boolean {
  for (const t of level.towers) {
    for (const r of t.rooms) {
      if ((r.kind === 'enemy' || r.kind === 'boss') && !state.cleared[r.id]) return false;
    }
  }
  return true;
}

// -----------------------------------------------------------------------------
// 2. 高速編譯版模擬（求解器與難度分析共用，規則與上方完全一致）
// -----------------------------------------------------------------------------

const K_ENEMY = 0;
const K_BOSS = 1;
const K_ADD = 2;
const K_MUL = 3;
const K_SHIELD = 4;
const K_CSUB = 5;
const K_CDIV = 6;
const K_BARREL = 7;
const KIND_CODE: Record<RoomKind, number> = {
  enemy: K_ENEMY,
  boss: K_BOSS,
  add: K_ADD,
  mul: K_MUL,
  shield: K_SHIELD,
  curse_sub: K_CSUB,
  curse_div: K_CDIV,
  barrel: K_BARREL,
};
const keyBit = (k?: KeyColor) => (k === 'red' ? 1 : k === 'cyan' ? 2 : 0);

interface CRoom {
  kind: number;
  value: number;
  gi: number;
  grant: number;
  lock: number;
  id: string;
  /** 火藥桶爆破目標：[塔, 層, 全域索引] */
  targets: [number, number, number][];
}

interface Compiled {
  towers: { rooms: CRoom[]; prevEnemies: boolean; lastEnemy: number }[];
  hasBarrel: boolean;
  roomCount: number;
}

interface FState {
  h: number[];
  power: number;
  shields: number;
  keys: number;
  vals: number[] | null;
}

const FAIL = 1 as const;

function compileLevel(level: TowerLevelDef): Compiled {
  let gi = 0;
  let hasBarrel = false;
  const giOf: number[][] = level.towers.map((t) => t.rooms.map(() => gi++));
  const towers = level.towers.map((t, tIdx) => {
    let lastEnemy = -1;
    const rooms: CRoom[] = t.rooms.map((r, rIdx) => {
      if (r.kind === 'enemy' || r.kind === 'boss') lastEnemy = rIdx;
      if (r.kind === 'barrel') hasBarrel = true;
      const targets: [number, number, number][] =
        r.kind === 'barrel'
          ? getBarrelTargets(level, tIdx, rIdx).map((x) => [x.tIdx, x.rIdx, giOf[x.tIdx][x.rIdx]])
          : [];
      return {
        kind: KIND_CODE[r.kind],
        value: r.value,
        gi: giOf[tIdx][rIdx],
        grant: keyBit(r.grantsKey),
        lock: keyBit(r.lockColor),
        id: r.id,
        targets,
      };
    });
    return { rooms, prevEnemies: t.unlockMode === 'prev_enemies' && tIdx > 0, lastEnemy };
  });
  return { towers, hasBarrel, roomCount: gi };
}

function initialFState(c: Compiled, level: TowerLevelDef): FState {
  return {
    h: c.towers.map(() => 0),
    power: level.heroStartPower,
    shields: 0,
    keys: 0,
    vals: c.hasBarrel ? c.towers.flatMap((t) => t.rooms.map((r) => r.value)) : null,
  };
}

function fstateFromSim(c: Compiled, level: TowerLevelDef, st: TowerSimState): FState {
  const h = level.towers.map((t) => {
    let k = 0;
    while (k < t.rooms.length && st.cleared[t.rooms[k].id]) k++;
    return k;
  });
  return {
    h,
    power: st.power,
    shields: st.shields,
    keys: (st.keys.red ? 1 : 0) | (st.keys.cyan ? 2 : 0),
    vals: c.hasBarrel
      ? level.towers.flatMap((t) => t.rooms.map((r) => st.roomValues[r.id] ?? r.value))
      : null,
  };
}

function fWon(c: Compiled, s: FState): boolean {
  for (let i = 0; i < c.towers.length; i++) if (s.h[i] <= c.towers[i].lastEnemy) return false;
  return true;
}

function fUnlocked(c: Compiled, s: FState, t: number): boolean {
  if (!c.towers[t].prevEnemies) return true;
  for (let i = 0; i < t; i++) if (s.h[i] <= c.towers[i].lastEnemy) return false;
  return true;
}

/** 回傳：null = 無法進入；FAIL = 進入後失敗；否則為新狀態。 */
function fStep(c: Compiled, s: FState, t: number): FState | typeof FAIL | null {
  const tower = c.towers[t];
  const r = s.h[t];
  if (r >= tower.rooms.length) return null;
  if (!fUnlocked(c, s, t)) return null;
  const room = tower.rooms[r];
  if (room.lock && !(s.keys & room.lock)) return null;

  const v = s.vals ? s.vals[room.gi] : room.value;
  let power = s.power;
  let shields = s.shields;
  let vals = s.vals;
  switch (room.kind) {
    case K_ENEMY:
    case K_BOSS:
      if (power <= v) return FAIL;
      power += v;
      break;
    case K_ADD:
      power += v;
      break;
    case K_MUL:
      power *= v;
      break;
    case K_SHIELD:
      shields += 1;
      break;
    case K_CSUB:
      if (shields > 0) shields -= 1;
      else {
        if (power <= v) return FAIL;
        power -= v;
      }
      break;
    case K_CDIV:
      if (shields > 0) shields -= 1;
      else power = Math.max(1, Math.floor(power / v));
      break;
    case K_BARREL:
      if (vals) {
        vals = vals.slice();
        for (const [tt, rr, gj] of room.targets) {
          const k = c.towers[tt].rooms[rr].kind;
          if (s.h[tt] <= rr && (k === K_ENEMY || k === K_BOSS)) {
            vals[gj] = Math.max(1, Math.floor(vals[gj] / 2));
          }
        }
      }
      break;
  }
  const h = s.h.slice();
  h[t] = r + 1;
  return { h, power, shields, keys: s.keys | room.grant, vals };
}

function fSig(s: FState): string {
  return s.h.join('.') + '|' + s.power + '|' + s.shields + '|' + s.keys + (s.vals ? '|' + s.vals.join(',') : '');
}

interface SafeMove {
  t: number;
  room: CRoom;
  next: FState;
}

function fSafeMoves(c: Compiled, s: FState): SafeMove[] {
  const out: SafeMove[] = [];
  for (let t = 0; t < c.towers.length; t++) {
    const n = fStep(c, s, t);
    if (n && n !== FAIL) out.push({ t, room: c.towers[t].rooms[s.h[t]], next: n });
  }
  return out;
}

// -----------------------------------------------------------------------------
// 3. 精確求解器（提示 / 死鎖偵測）
// -----------------------------------------------------------------------------

/**
 * 從任意局面找出「能通關且最終戰力最高」的下一步；無解時 solvable = false（算術死鎖）。
 */
export function findNextWinningTowerMove(
  level: TowerLevelDef,
  currentState: TowerSimState
): { solvable: boolean; nextRoomId: string | null; maxFinalPower: number } {
  const c = compileLevel(level);
  const s0 = fstateFromSim(c, level, currentState);
  if (fWon(c, s0)) return { solvable: true, nextRoomId: null, maxFinalPower: s0.power };

  const memo = new Map<string, number>();
  const best = (s: FState): number => {
    if (fWon(c, s)) return s.power;
    const k = fSig(s);
    const m = memo.get(k);
    if (m !== undefined) return m;
    let b = -1;
    for (const mv of fSafeMoves(c, s)) {
      const r = best(mv.next);
      if (r > b) b = r;
    }
    memo.set(k, b);
    return b;
  };

  let bestPower = -1;
  let bestRoom: string | null = null;
  for (const mv of fSafeMoves(c, s0)) {
    const r = best(mv.next);
    if (r > bestPower) {
      bestPower = r;
      bestRoom = mv.room.id;
    }
  }
  return { solvable: bestPower > 0, nextRoomId: bestPower > 0 ? bestRoom : null, maxFinalPower: bestPower };
}

/** 從初始局面求出一條完整通關路線（房間 id 序列）；無解回傳 null。 */
export function solveTowerLevel(level: TowerLevelDef): string[] | null {
  const c = compileLevel(level);
  const memo = new Map<string, boolean>();
  const path: string[] = [];
  const dfs = (s: FState): boolean => {
    if (fWon(c, s)) return true;
    const k = fSig(s);
    if (memo.has(k)) return false;
    memo.set(k, false);
    for (const mv of fSafeMoves(c, s)) {
      path.push(mv.room.id);
      if (dfs(mv.next)) return true;
      path.pop();
    }
    return false;
  };
  return dfs(initialFState(c, level)) ? path : null;
}

// -----------------------------------------------------------------------------
// 4. 難度分析
// -----------------------------------------------------------------------------

export interface TowerAnalysis {
  solvable: boolean;
  /** 每步從「不會立即失敗」的房間中隨機挑選時的通關機率 */
  pRandom: number;
  /** 通關路線總數 */
  winPaths: number;
  /** 開局安全步數 / 其中仍可通關的步數 */
  firstSafe: number;
  firstWinning: number;
  /** 三種直覺口訣能否通關 */
  greedyFight: boolean;
  greedyBuff: boolean;
  greedyMax: boolean;
  maxFinalPower: number;
  states: number;
  aborted: boolean;
}

type GreedyKind = 'fight' | 'buff' | 'max';

function curseLoss(s: FState, mv: SafeMove): number {
  return s.power - mv.next.power;
}

function greedyPick(kind: GreedyKind, s: FState, moves: SafeMove[]): SafeMove {
  const val = (m: SafeMove) => (s.vals ? s.vals[m.room.gi] : m.room.value);
  const fightOrder = [0, 0, 1, 2, 3, 4, 5, 5]; // enemy,boss,add,mul,shield,barrel,curse...
  const buffOrder = [4, 4, 0, 1, 2, 3, 5, 5]; // add,mul,shield,barrel,enemy,curse
  if (kind === 'max') {
    return moves.slice().sort((a, b) => {
      const d = b.next.power - a.next.power;
      if (d) return d;
      return fightOrder[a.room.kind] - fightOrder[b.room.kind];
    })[0];
  }
  const order = kind === 'fight' ? fightOrder : buffOrder;
  return moves.slice().sort((a, b) => {
    const d = order[a.room.kind] - order[b.room.kind];
    if (d) return d;
    const ka = a.room.kind;
    if (ka === K_ENEMY || ka === K_BOSS) return val(a) - val(b); // 先打最弱
    if (ka === K_ADD || ka === K_MUL) return val(b) - val(a); // 先拿最大
    if (ka === K_CSUB || ka === K_CDIV) return curseLoss(s, a) - curseLoss(s, b); // 損失最小
    return a.t - b.t;
  })[0];
}

function runGreedy(c: Compiled, level: TowerLevelDef, kind: GreedyKind): boolean {
  let s = initialFState(c, level);
  for (let step = 0; step <= c.roomCount; step++) {
    if (fWon(c, s)) return true;
    const moves = fSafeMoves(c, s);
    if (!moves.length) return false;
    s = greedyPick(kind, s, moves).next;
  }
  return fWon(c, s);
}

export function quickGreedyCheck(level: TowerLevelDef): { fight: boolean; buff: boolean; max: boolean } {
  const c = compileLevel(level);
  return {
    fight: runGreedy(c, level, 'fight'),
    buff: runGreedy(c, level, 'buff'),
    max: runGreedy(c, level, 'max'),
  };
}

export function analyzeTowerLevel(level: TowerLevelDef, maxStates = 400000): TowerAnalysis {
  const c = compileLevel(level);
  const memo = new Map<string, { p: number; w: number; b: number }>();
  let aborted = false;
  const rec = (s: FState): { p: number; w: number; b: number } => {
    if (fWon(c, s)) return { p: 1, w: 1, b: s.power };
    const k = fSig(s);
    const m = memo.get(k);
    if (m) return m;
    if (memo.size >= maxStates) {
      aborted = true;
      return { p: 0, w: 0, b: -1 };
    }
    const moves = fSafeMoves(c, s);
    let p = 0;
    let w = 0;
    let b = -1;
    for (const mv of moves) {
      const r = rec(mv.next);
      p += r.p / moves.length;
      w += r.w;
      if (r.b > b) b = r.b;
    }
    const res = { p, w, b };
    memo.set(k, res);
    return res;
  };
  const s0 = initialFState(c, level);
  const root = rec(s0);
  const first = fSafeMoves(c, s0);
  const firstWinning = first.filter((mv) => rec(mv.next).w > 0).length;
  return {
    solvable: root.w > 0,
    pRandom: root.p,
    winPaths: root.w,
    firstSafe: first.length,
    firstWinning,
    greedyFight: runGreedy(c, level, 'fight'),
    greedyBuff: runGreedy(c, level, 'buff'),
    greedyMax: runGreedy(c, level, 'max'),
    maxFinalPower: root.b,
    states: memo.size,
    aborted,
  };
}

// -----------------------------------------------------------------------------
// 5. 關卡產生器（沿著隱藏的正解路線建構，保證有解；再由分析器篩選難度）
// -----------------------------------------------------------------------------

export interface TowerPuzzleSpec {
  /** 每座塔的樓層數；若 bossTower 為 true，最後一座為魔王天守 */
  floors: number[];
  heroStart: number;
  add?: number;
  mul?: number;
  shield?: number;
  curseSub?: number;
  curseDiv?: number;
  barrel?: number;
  keys?: number;
  bossTower?: boolean;
  /** 敵人戰力相對於當下戰力的比例範圍（越接近 1 越緊） */
  tight?: [number, number];
  /** 乘法神兵為 ×3 的機率 */
  mulBig?: number;
}

export interface TowerLevelMeta {
  id: number;
  chapter?: 1 | 2 | 3;
  title: string;
  subtitle: string;
}

export function makeRng(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ENEMY_NAMES = [
  ['哥布林', '史萊姆', '骷髏兵', '蝙蝠群', '野狼'],
  ['狼騎兵', '獸人戰士', '暗影刺客', '骸骨戰將', '岩石魔像'],
  ['黑騎士', '冰霜巫妖', '黑曜鐵衛', '雙頭食人魔', '熔岩巨人'],
  ['深淵泰坦', '遠古飛龍', '虛空魔將', '末日巨像', '混沌魔龍'],
];
const BOSS_NAMES = ['紅魔哨長', '骸骨君王', '炎獄魔將', '深淵魔王', '紅魔大帝'];
const ADD_NAMES = ['雙刃戰斧', '力量藥水', '龍鱗護手', '聖殿戰鎧', '烈焰長槍', '勇者披風'];
const CSUB_NAMES = ['腐蝕陷阱', '毒沼地刺', '落石機關'];
const CDIV_NAMES = ['減半魔沼', '衰弱詛咒', '石化凝視'];
const TOWER_NAMES = ['哥布林哨塔', '軍械塔', '骷髏塔', '詛咒塔', '火藥塔', '冰霜塔', '暗影塔', '熔岩塔'];

function niceFloor(v: number): number {
  if (v >= 100000) return Math.floor(v / 1000) * 1000;
  if (v >= 10000) return Math.floor(v / 100) * 100;
  if (v >= 1000) return Math.floor(v / 10) * 10;
  if (v >= 200) return Math.floor(v / 5) * 5;
  return Math.max(1, Math.floor(v));
}

function enemyLabel(value: number, rand: () => number): string {
  const tier = value < 60 ? 0 : value < 600 ? 1 : value < 6000 ? 2 : 3;
  const pool = ENEMY_NAMES[tier];
  return pool[Math.floor(rand() * pool.length)];
}

/** 依規格產生一關；若隨機配置不合法則回傳 null（呼叫端換種子重試）。 */
export function generateTowerPuzzle(
  spec: TowerPuzzleSpec,
  seed: number,
  meta: TowerLevelMeta
): TowerLevelDef | null {
  const rand = makeRng(seed);
  const U = (a: number, b: number) => a + (b - a) * rand();
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
  const floors = spec.floors;
  const nT = floors.length;
  const bossT = spec.bossTower ? nT - 1 : -1;

  // (1) 隱藏正解路線：依剩餘樓層數加權隨機交錯各塔，魔王天守最後
  const remain = floors.slice();
  const plan: [number, number][] = [];
  const lowerTowers = [...Array(nT).keys()].filter((t) => t !== bossT);
  for (;;) {
    const total = lowerTowers.reduce((a, t) => a + remain[t], 0);
    if (total === 0) break;
    let x = rand() * total;
    let chosen = lowerTowers[0];
    for (const t of lowerTowers) {
      if (x < remain[t]) {
        chosen = t;
        break;
      }
      x -= remain[t];
    }
    plan.push([chosen, floors[chosen] - remain[chosen]]);
    remain[chosen]--;
  }
  if (bossT >= 0) for (let r = 0; r < floors[bossT]; r++) plan.push([bossT, r]);
  const N = plan.length;
  const stepOf: number[][] = floors.map((f) => Array(f).fill(-1));
  plan.forEach(([t, r], i) => (stepOf[t][r] = i));

  // (2) 房間種類：每座塔頂為敵人，路線最後一步為魔王
  const kinds: RoomKind[][] = floors.map((f) => Array<RoomKind>(f).fill('enemy'));
  const [lastT, lastR] = plan[N - 1];
  kinds[lastT][lastR] = 'boss';
  const freeSteps: number[] = [];
  for (let i = 0; i < N; i++) {
    const [t, r] = plan[i];
    if (r === floors[t] - 1) continue; // 塔頂
    freeSteps.push(i);
  }
  const featureList: RoomKind[] = [];
  const push = (k: RoomKind, n?: number) => {
    for (let i = 0; i < (n ?? 0); i++) featureList.push(k);
  };
  push('shield', spec.shield);
  push('curse_sub', spec.curseSub);
  push('curse_div', spec.curseDiv);
  push('barrel', spec.barrel);
  push('mul', spec.mul);
  push('add', spec.add);
  if (featureList.length > freeSteps.length) return null;
  // 洗牌可用步驟
  for (let i = freeSteps.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [freeSteps[i], freeSteps[j]] = [freeSteps[j], freeSteps[i]];
  }
  const used = new Set<number>();
  for (const k of featureList) {
    const okStep = (i: number) => {
      if (used.has(i)) return false;
      if (i === 0 && k !== 'add' && k !== 'shield') return false; // 第一步不放乘法、詛咒、火藥
      return true;
    };
    const idx = freeSteps.find(okStep);
    if (idx === undefined) return null;
    used.add(idx);
    const [t, r] = plan[idx];
    kinds[t][r] = k;
  }

  // (3) 鑰匙與鎖
  const grants: (KeyColor | undefined)[][] = floors.map((f) => Array(f).fill(undefined));
  const locks: (KeyColor | undefined)[][] = floors.map((f) => Array(f).fill(undefined));
  const colors: KeyColor[] = ['red', 'cyan'];
  for (let k = 0; k < Math.min(2, spec.keys ?? 0); k++) {
    const grantCands: number[] = [];
    for (let i = 0; i < N - 3; i++) {
      const [t, r] = plan[i];
      if (kinds[t][r] === 'enemy' && !grants[t][r]) grantCands.push(i);
    }
    if (!grantCands.length) return null;
    const g = pick(grantCands);
    const [gt, gr] = plan[g];
    const lockCands: number[] = [];
    for (let i = g + 1; i < N; i++) {
      const [t, r] = plan[i];
      if (t === gt || t === bossT || locks[t][r] || kinds[t][r] === 'boss') continue;
      // 只鎖「在拿到鑰匙之前，該層本來就可能被走到」的房間，鎖才有意義
      if (r > 0 && stepOf[t][r - 1] > g) continue;
      lockCands.push(i);
    }
    if (!lockCands.length) return null;
    const l = pick(lockCands);
    grants[gt][gr] = colors[k];
    const [lt, lr] = plan[l];
    locks[lt][lr] = colors[k];
  }

  // (4) 沿路線模擬並決定數值
  const tight = spec.tight ?? [0.6, 0.95];
  const mulBig = spec.mulBig ?? 0.3;
  const values: number[][] = floors.map((f) => Array(f).fill(0));
  const halved: number[][] = floors.map((f) => Array(f).fill(0));
  let P = spec.heroStart;
  let shields = 0;
  for (let i = 0; i < N; i++) {
    const [t, r] = plan[i];
    const k = kinds[t][r];
    if (k === 'enemy' || k === 'boss') {
      const ratio = k === 'boss' ? U(0.86, 0.97) : U(tight[0], tight[1]);
      const eff = Math.min(P - 1, niceFloor(P * ratio));
      if (eff < 1) return null;
      values[t][r] = eff * 2 ** halved[t][r];
      P += eff;
    } else if (k === 'add') {
      const v = niceFloor(P * U(0.3, 0.8));
      values[t][r] = v;
      P += v;
    } else if (k === 'mul') {
      const v = rand() < mulBig ? 3 : 2;
      values[t][r] = v;
      P *= v;
    } else if (k === 'shield') {
      values[t][r] = 1;
      shields++;
    } else if (k === 'curse_sub') {
      if (shields > 0) {
        shields--;
        values[t][r] = niceFloor(P * U(1.0, 1.6)); // 沒有聖盾就會倒下
      } else {
        const v = niceFloor(P * U(0.2, 0.45));
        if (v >= P) return null;
        values[t][r] = v;
        P -= v;
      }
    } else if (k === 'curse_div') {
      if (shields > 0) {
        shields--;
        values[t][r] = rand() < 0.5 ? 3 : 4;
      } else {
        values[t][r] = 2;
        P = Math.max(1, Math.floor(P / 2));
      }
    } else if (k === 'barrel') {
      values[t][r] = 2;
      let effective = 0;
      const tgs: [number, number][] = [[t, r + 1], [t - 1, r], [t + 1, r]];
      for (const [tt, rr] of tgs) {
        if (tt < 0 || tt >= nT || rr >= floors[tt]) continue;
        const kk = kinds[tt][rr];
        if ((kk === 'enemy' || kk === 'boss') && stepOf[tt][rr] > i) {
          halved[tt][rr]++;
          effective++;
        }
      }
      if (!effective) return null; // 炸不到任何後續敵人的火藥桶沒有意義
    }
  }

  // (5) 組裝關卡
  const towerNames = TOWER_NAMES.slice();
  for (let i = towerNames.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [towerNames[i], towerNames[j]] = [towerNames[j], towerNames[i]];
  }
  let rid = 1;
  const towers: TowerDef[] = floors.map((f, t) => ({
    id: `t${t + 1}`,
    name: t === bossT || (bossT < 0 && t === lastT) ? '魔王天守' : towerNames[t],
    unlockMode: t === bossT ? 'prev_enemies' : 'open',
    rooms: Array.from({ length: f }, (_, r) => {
      const k = kinds[t][r];
      const v = values[t][r];
      const label =
        k === 'enemy'
          ? enemyLabel(v / 2 ** halved[t][r], rand)
          : k === 'boss'
            ? pick(BOSS_NAMES)
            : k === 'add'
              ? pick(ADD_NAMES)
              : k === 'mul'
                ? v === 3
                  ? '三倍雷戟'
                  : '倍增聖劍'
                : k === 'shield'
                  ? '神聖護盾'
                  : k === 'curse_sub'
                    ? pick(CSUB_NAMES)
                    : k === 'curse_div'
                      ? pick(CDIV_NAMES)
                      : '破甲火藥桶';
      const room: RoomDef = { id: `r${rid++}`, kind: k, value: v, label };
      if (grants[t][r]) room.grantsKey = grants[t][r];
      if (locks[t][r]) room.lockColor = locks[t][r];
      if (k === 'boss') room.rescuesHostage = true;
      return room;
    }),
  }));

  return {
    id: meta.id,
    ...(meta.chapter ? { chapter: meta.chapter } : {}),
    title: meta.title,
    subtitle: meta.subtitle,
    heroStartPower: spec.heroStart,
    towers,
  };
}

// -----------------------------------------------------------------------------
// 6. 無限摩天塔：依樓層即時產生並篩選（口訣破解不了、亂點勝率隨樓層下降）
// -----------------------------------------------------------------------------

export function endlessSpecForFloor(floorNum: number, rand: () => number): TowerPuzzleSpec {
  const f = Math.max(1, floorNum);
  const nT = f <= 2 ? 2 : f <= 6 ? 3 : 4;
  const totalRooms = Math.min(14, 5 + f);
  const bossTower = f >= 3 && rand() < 0.5;
  const floors: number[] = Array(nT).fill(1);
  if (bossTower) floors[nT - 1] = rand() < 0.5 ? 1 : 2;
  let left = totalRooms - floors.reduce((a, b) => a + b, 0);
  const growable = bossTower ? nT - 1 : nT;
  let guard = 0;
  while (left > 0 && guard++ < 200) {
    const t = Math.floor(rand() * growable);
    if (floors[t] < 5) {
      floors[t]++;
      left--;
    }
  }
  const free = floors.reduce((a, b) => a + b, 0) - nT;
  const spec: TowerPuzzleSpec = {
    floors,
    heroStart: 15 + f * 12,
    bossTower,
    add: 1,
    mul: f === 1 || f >= 4 ? 2 : 1,
    shield: f >= 2 ? 1 : 0,
    curseDiv: f >= 2 ? 1 : 0,
    curseSub: f >= 5 ? 1 : 0,
    barrel: f >= 3 ? 1 : 0,
    keys: f >= 4 ? (f >= 8 ? 2 : 1) : 0,
    tight: [Math.min(0.75, 0.58 + f * 0.02), 0.96],
  };
  // 特殊房間數量不得超過可用樓層
  type CountKey = 'add' | 'curseSub' | 'barrel' | 'mul' | 'curseDiv' | 'shield';
  const order: CountKey[] = ['add', 'curseSub', 'barrel', 'mul', 'curseDiv', 'shield'];
  let need = order.reduce((a, k) => a + (spec[k] ?? 0), 0);
  for (const key of order) {
    while (need > free && (spec[key] ?? 0) > 0) {
      spec[key] = (spec[key] ?? 0) - 1;
      need--;
    }
  }
  return spec;
}

export function generateEndlessTowerLevel(floorNum: number): TowerLevelDef {
  const f = Math.max(1, floorNum);
  const target = Math.max(0.04, 0.36 - f * 0.032);
  const meta: TowerLevelMeta = {
    id: 3000 + f,
    title: `無盡摩天塔 第 ${f} 層`,
    subtitle: '由下往上逐層攻略！算準塔與塔之間的攻略順序、加乘時機、聖盾與火藥桶，斬殺頂樓魔神！',
  };
  let best: TowerLevelDef | null = null;
  let bestScore = Infinity;
  for (let attempt = 0; attempt < 160; attempt++) {
    const seed = (f * 2654435761 + attempt * 40503 + 12345) >>> 0;
    const spec = endlessSpecForFloor(f, makeRng(seed ^ 0x9e3779b9));
    const lvl = generateTowerPuzzle(spec, seed, meta);
    if (!lvl) continue;
    const g = quickGreedyCheck(lvl);
    const greedyPasses = (g.fight ? 1 : 0) + (g.buff ? 1 : 0) + (g.max ? 1 : 0);
    if (greedyPasses > 0 && best) continue;
    const a = analyzeTowerLevel(lvl, 40000);
    if (!a.solvable || a.aborted) continue;
    const score =
      greedyPasses * 10 +
      Math.max(0, a.pRandom - target) * 20 +
      (a.pRandom > 0.75 ? 5 : 0) +
      (a.firstWinning === a.firstSafe ? 0.5 : 0);
    if (score < bestScore) {
      best = lvl;
      bestScore = score;
    }
    if (score === 0) break;
  }
  if (best) return best;
  // 極端情況的保底：放寬規格直到產生出可解關卡
  for (let s = 1; ; s++) {
    const lvl = generateTowerPuzzle({ floors: [3, 3], heroStart: 15 + f * 12, add: 1, mul: 1 }, s, meta);
    if (lvl && solveTowerLevel(lvl)) return lvl;
  }
}
