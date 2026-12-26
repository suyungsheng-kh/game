export interface WallSeg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface PinDef {
  id: string;
  hx: number;
  hy: number;
  tx: number;
  ty: number;
  color?: 'gold' | 'crimson' | 'cyan';
}

export interface FluidClusterDef {
  kind: 'gold' | 'lava' | 'water' | 'acid';
  x: number;
  y: number;
  cols: number;
  rows: number;
  spacing?: number;
}

export interface SpecialItemDef {
  kind: 'sword' | 'bomb' | 'boulder' | 'crate';
  x: number;
  y: number;
}

export interface SpringDef {
  id: string;
  x: number; // center X on floor
  y: number; // floor Y
  vx: number; // launch velocity X
  vy: number; // launch velocity Y (negative = upward)
}

export interface TimedPinDef {
  pinId: string;
  fuseSec: number;
}

export interface GoblinDef {
  id: string;
  x: number;
  y: number;
}

export interface PinLevelDef {
  id: number;
  chapter?: 1 | 2 | 3;
  title: string;
  subtitle: string;
  hint: string;
  parTimeSec: number;
  hero: { x: number; y: number };
  hostage?: { x: number; y: number };
  hostages?: { x: number; y: number }[];
  goblins: GoblinDef[];
  walls: WallSeg[];
  pins: PinDef[];
  clusters: FluidClusterDef[];
  items: SpecialItemDef[];
  springs?: SpringDef[];
  timedPin?: TimedPinDef;
  decorLabels?: { x: number; y: number; text: string; color?: string }[];
}

export const PIN_STAGE_W = 480;
export const PIN_STAGE_H = 580;

export const PIN_CHAPTERS = [
  { id: 1 as const, title: '第 1 章：經典救援篇', range: [1, 12] as const, badge: '水火・巨石・聖劍' },
  { id: 2 as const, title: '第 2 章：毒酸與彈簧篇', range: [13, 21] as const, badge: '強酸・木箱・跳台' },
  { id: 3 as const, title: '第 3 章：雙人質與火山篇', range: [22, 30] as const, badge: '雙人質・限時熔岩' },
];

export const PIN_LEVELS: PinLevelDef[] = [
  // ================= CHAPTER 1 (LEVELS 1 - 12) =================
  {
    id: 1,
    chapter: 1,
    title: '英雄救美第一課',
    subtitle: '夥伴被困在岩漿正下方！千萬別像廣告裡那樣直接拔開底栓！',
    hint: '1. 先拔右側藍色斜插銷把岩漿排進右下廢料池 → 2. 等流乾後拔開左門讓主角與夥伴會合獲救！',
    parTimeSec: 12,
    hero: { x: 95, y: 515 },
    hostage: { x: 215, y: 515 },
    goblins: [],
    walls: [
      { x1: 48, y1: 385, x2: 48, y2: 520 },
      { x1: 48, y1: 520, x2: 280, y2: 520 },
      { x1: 48, y1: 385, x2: 145, y2: 385 },
      { x1: 145, y1: 120, x2: 145, y2: 385 },
      { x1: 280, y1: 120, x2: 280, y2: 225 },
      { x1: 280, y1: 315, x2: 280, y2: 520 },
      { x1: 280, y1: 225, x2: 430, y2: 310 },
      { x1: 280, y1: 315, x2: 335, y2: 350 },
      { x1: 430, y1: 310, x2: 430, y2: 520 },
      { x1: 335, y1: 350, x2: 335, y2: 520 },
      { x1: 335, y1: 520, x2: 430, y2: 520 },
    ],
    pins: [
      { id: 'p_lava', hx: 118, hy: 268, tx: 286, ty: 315, color: 'crimson' },
      { id: 'p_drain', hx: 294, hy: 192, tx: 280, ty: 318, color: 'cyan' },
      { id: 'p_door', hx: 148, hy: 352, tx: 148, ty: 522, color: 'gold' },
    ],
    clusters: [{ kind: 'lava', x: 212, y: 225, cols: 6, rows: 4, spacing: 17 }],
    items: [],
    decorLabels: [{ x: 382, y: 495, text: '🔥 排廢池', color: '#94a3b8' }],
  },
  {
    id: 2,
    chapter: 1,
    title: '水火鋪橋救人記',
    subtitle: '滾燙岩漿隔開了兩人！降下清涼泉水把岩漿鋪成黑曜石安全通道！',
    hint: '1. 先拔上方藍色插銷讓泉水冷卻中央岩漿池 → 2. 再拔左右兩道門，兩人即可踏過黑曜石安全團聚！',
    parTimeSec: 13,
    hero: { x: 100, y: 515 },
    hostage: { x: 380, y: 515 },
    goblins: [],
    walls: [
      { x1: 50, y1: 385, x2: 50, y2: 520 },
      { x1: 50, y1: 520, x2: 430, y2: 520 },
      { x1: 430, y1: 385, x2: 430, y2: 520 },
      { x1: 50, y1: 385, x2: 170, y2: 385 },
      { x1: 310, y1: 385, x2: 430, y2: 385 },
      { x1: 170, y1: 75, x2: 170, y2: 385 },
      { x1: 310, y1: 75, x2: 310, y2: 385 },
    ],
    pins: [
      { id: 'p_water', hx: 140, hy: 195, tx: 316, ty: 195, color: 'cyan' },
      { id: 'p_left', hx: 162, hy: 350, tx: 162, ty: 522, color: 'gold' },
      { id: 'p_right', hx: 318, hy: 350, tx: 318, ty: 522, color: 'gold' },
    ],
    clusters: [
      { kind: 'water', x: 240, y: 138, cols: 6, rows: 4, spacing: 17 },
      { kind: 'lava', x: 240, y: 478, cols: 6, rows: 3, spacing: 17 },
    ],
    items: [],
  },
  {
    id: 3,
    chapter: 1,
    title: '哥布林綁架事件',
    subtitle: '邪惡紅火柴人綁架了夥伴與黃金！先火攻消滅敵人，再冷卻鋪路！',
    hint: '1. 拔左上岩漿消滅紅火柴人 → 2. 拔右上泉水冷卻地上的岩漿 → 3. 拔開左右牢門救出夥伴並奪回黃金！',
    parTimeSec: 16,
    hero: { x: 105, y: 515 },
    hostage: { x: 395, y: 515 },
    goblins: [{ id: 'g1', x: 240, y: 515 }],
    walls: [
      { x1: 55, y1: 385, x2: 55, y2: 520 },
      { x1: 55, y1: 520, x2: 435, y2: 520 },
      { x1: 435, y1: 385, x2: 435, y2: 520 },
      { x1: 55, y1: 385, x2: 185, y2: 385 },
      { x1: 295, y1: 385, x2: 435, y2: 385 },
      { x1: 125, y1: 70, x2: 125, y2: 185 },
      { x1: 125, y1: 185, x2: 185, y2: 255 },
      { x1: 232, y1: 70, x2: 232, y2: 185 },
      { x1: 248, y1: 70, x2: 248, y2: 185 },
      { x1: 355, y1: 70, x2: 355, y2: 185 },
      { x1: 355, y1: 185, x2: 295, y2: 255 },
      { x1: 185, y1: 255, x2: 185, y2: 385 },
      { x1: 295, y1: 255, x2: 295, y2: 385 },
    ],
    pins: [
      { id: 'p_lava', hx: 95, hy: 185, tx: 236, ty: 185, color: 'crimson' },
      { id: 'p_water', hx: 385, hy: 185, tx: 244, ty: 185, color: 'cyan' },
      { id: 'p_left', hx: 172, hy: 350, tx: 172, ty: 522, color: 'gold' },
      { id: 'p_right', hx: 312, hy: 350, tx: 312, ty: 522, color: 'gold' },
    ],
    clusters: [
      { kind: 'lava', x: 178, y: 130, cols: 5, rows: 4, spacing: 17 },
      { kind: 'water', x: 302, y: 130, cols: 6, rows: 4, spacing: 17 },
      { kind: 'gold', x: 355, y: 465, cols: 4, rows: 4, spacing: 16 },
    ],
    items: [],
  },
  {
    id: 4,
    chapter: 1,
    title: '天降巨石砸惡徒',
    subtitle: '「滾動巨石」機關登場！利用萬鈞巨石壓扁門口的看守吧！',
    hint: '千萬別先開左門或人質牢門！先拔上方藍色插銷讓巨石滾落砸扁紅火柴人，等巨石停穩後再拔左右門救人！',
    parTimeSec: 14,
    hero: { x: 105, y: 515 },
    hostage: { x: 380, y: 515 },
    goblins: [{ id: 'g1', x: 245, y: 515 }],
    walls: [
      { x1: 55, y1: 385, x2: 55, y2: 520 },
      { x1: 55, y1: 520, x2: 430, y2: 520 },
      { x1: 430, y1: 385, x2: 430, y2: 520 },
      { x1: 55, y1: 385, x2: 195, y2: 385 },
      { x1: 295, y1: 385, x2: 430, y2: 385 },
      { x1: 110, y1: 85, x2: 110, y2: 185 },
      { x1: 110, y1: 185, x2: 195, y2: 265 },
      { x1: 225, y1: 85, x2: 225, y2: 215 },
      { x1: 195, y1: 265, x2: 195, y2: 385 },
      { x1: 295, y1: 120, x2: 295, y2: 385 },
      { x1: 425, y1: 120, x2: 425, y2: 250 },
    ],
    pins: [
      { id: 'p_boulder', hx: 82, hy: 190, tx: 230, ty: 220, color: 'cyan' },
      { id: 'p_bait', hx: 448, hy: 245, tx: 292, ty: 245, color: 'crimson' },
      { id: 'p_left', hx: 168, hy: 350, tx: 168, ty: 522, color: 'gold' },
      { id: 'p_right', hx: 318, hy: 350, tx: 318, ty: 522, color: 'gold' },
    ],
    clusters: [{ kind: 'lava', x: 360, y: 190, cols: 5, rows: 3, spacing: 17 }],
    items: [{ kind: 'boulder', x: 165, y: 155 }],
    decorLabels: [{ x: 360, y: 138, text: '⚠️ 陷阱勿拔', color: '#f87171' }],
  },
  {
    id: 5,
    chapter: 1,
    title: '拔劍護駕！',
    subtitle: '紅火柴人守在牢籠前！先取得傳說聖劍變身騎士，正面突圍救人奪寶！',
    hint: '別碰左上岩漿陷阱！1. 拔左中藍色插銷拿聖劍 → 2. 拔左門斬殺紅火柴人 → 3. 拔右上黃金與人質牢門！',
    parTimeSec: 16,
    hero: { x: 120, y: 515 },
    hostage: { x: 398, y: 515 },
    goblins: [{ id: 'g1', x: 245, y: 515 }],
    walls: [
      { x1: 65, y1: 65, x2: 65, y2: 520 },
      { x1: 178, y1: 65, x2: 178, y2: 385 },
      { x1: 65, y1: 520, x2: 438, y2: 520 },
      { x1: 438, y1: 385, x2: 438, y2: 520 },
      { x1: 178, y1: 385, x2: 280, y2: 385 },
      { x1: 280, y1: 110, x2: 280, y2: 385 },
      { x1: 368, y1: 110, x2: 368, y2: 385 },
      { x1: 368, y1: 385, x2: 438, y2: 385 },
    ],
    pins: [
      { id: 'p_bait', hx: 38, hy: 180, tx: 182, ty: 180, color: 'crimson' },
      { id: 'p_sword', hx: 38, hy: 300, tx: 182, ty: 300, color: 'cyan' },
      { id: 'p_gate', hx: 184, hy: 350, tx: 184, ty: 522, color: 'gold' },
      { id: 'p_gold', hx: 395, hy: 250, tx: 276, ty: 250, color: 'gold' },
      { id: 'p_hostage', hx: 362, hy: 350, tx: 362, ty: 522, color: 'gold' },
    ],
    clusters: [
      { kind: 'lava', x: 122, y: 125, cols: 5, rows: 3, spacing: 17 },
      { kind: 'gold', x: 324, y: 195, cols: 4, rows: 4, spacing: 16 },
    ],
    items: [{ kind: 'sword', x: 122, y: 265 }],
  },
  {
    id: 6,
    chapter: 1,
    title: '防爆門與定時爆破',
    subtitle: '兩名惡徒包夾！確認左右兩道防爆門都緊閉，再投下炸彈清場救人！',
    hint: '務必先保留左右兩道直立防爆門！先拔炸彈消滅兩名敵人，再放下黃金並開啟雙門團聚！',
    parTimeSec: 17,
    hero: { x: 98, y: 515 },
    hostage: { x: 400, y: 515 },
    goblins: [
      { id: 'g1', x: 220, y: 515 },
      { id: 'g2', x: 285, y: 515 },
    ],
    walls: [
      { x1: 50, y1: 385, x2: 50, y2: 520 },
      { x1: 50, y1: 520, x2: 442, y2: 520 },
      { x1: 442, y1: 385, x2: 442, y2: 520 },
      { x1: 50, y1: 385, x2: 165, y2: 385 },
      { x1: 345, y1: 385, x2: 442, y2: 385 },
      { x1: 95, y1: 165, x2: 95, y2: 265 },
      { x1: 95, y1: 265, x2: 185, y2: 345 },
      { x1: 195, y1: 165, x2: 195, y2: 255 },
      { x1: 205, y1: 65, x2: 205, y2: 255 },
      { x1: 305, y1: 65, x2: 305, y2: 255 },
      { x1: 320, y1: 165, x2: 320, y2: 255 },
      { x1: 425, y1: 165, x2: 425, y2: 265 },
      { x1: 425, y1: 265, x2: 345, y2: 345 },
      { x1: 185, y1: 345, x2: 165, y2: 385 },
      { x1: 345, y1: 345, x2: 345, y2: 385 },
    ],
    pins: [
      { id: 'p_bomb', hx: 68, hy: 262, tx: 200, ty: 262, color: 'cyan' },
      { id: 'p_gold', hx: 176, hy: 175, tx: 310, ty: 175, color: 'gold' },
      { id: 'p_bait', hx: 452, hy: 262, tx: 315, ty: 262, color: 'crimson' },
      { id: 'p_door_l', hx: 158, hy: 350, tx: 158, ty: 522, color: 'gold' },
      { id: 'p_door_r', hx: 348, hy: 350, tx: 348, ty: 522, color: 'gold' },
    ],
    clusters: [
      { kind: 'gold', x: 255, y: 120, cols: 5, rows: 4, spacing: 17 },
      { kind: 'lava', x: 372, y: 215, cols: 5, rows: 3, spacing: 17 },
    ],
    items: [{ kind: 'bomb', x: 145, y: 230 }],
  },
  {
    id: 7,
    chapter: 1,
    title: '斜橋分流生死一線',
    subtitle: '夥伴與主角都在斜橋正下方！先藉斜橋排開岩漿，再抽橋接住黃金！',
    hint: '1. 保留藍色斜橋，先拔紅栓讓岩漿順橋流進右坑燙死紅火柴人 → 2. 流乾後拔掉斜橋、黃金與主角門完成救援！',
    parTimeSec: 18,
    hero: { x: 92, y: 515 },
    hostage: { x: 225, y: 515 },
    goblins: [{ id: 'g1', x: 380, y: 515 }],
    walls: [
      { x1: 45, y1: 385, x2: 45, y2: 520 },
      { x1: 45, y1: 385, x2: 155, y2: 385 },
      { x1: 175, y1: 55, x2: 175, y2: 305 },
      { x1: 265, y1: 55, x2: 265, y2: 265 },
      { x1: 265, y1: 265, x2: 430, y2: 355 },
      { x1: 430, y1: 355, x2: 430, y2: 520 },
      { x1: 322, y1: 372, x2: 322, y2: 520 },
      { x1: 322, y1: 520, x2: 430, y2: 520 },
      { x1: 175, y1: 305, x2: 155, y2: 355 },
      { x1: 282, y1: 375, x2: 282, y2: 520 },
      { x1: 45, y1: 520, x2: 282, y2: 520 },
    ],
    pins: [
      { id: 'p_gold', hx: 145, hy: 155, tx: 270, ty: 155, color: 'gold' },
      { id: 'p_lava', hx: 145, hy: 255, tx: 270, ty: 255, color: 'crimson' },
      { id: 'p_bridge', hx: 142, hy: 292, tx: 328, ty: 375, color: 'cyan' },
      { id: 'p_hero', hx: 148, hy: 352, tx: 148, ty: 522, color: 'gold' },
    ],
    clusters: [
      { kind: 'gold', x: 220, y: 105, cols: 5, rows: 4, spacing: 17 },
      { kind: 'lava', x: 220, y: 210, cols: 5, rows: 3, spacing: 17 },
    ],
    items: [],
  },
  {
    id: 8,
    chapter: 1,
    title: '巨石轉向救人質',
    subtitle: '巨石正對著下方！善用斜插銷把巨石導向紅火柴人，再降下受困高台的夥伴！',
    hint: '1. 保留藍色斜橋，先拔巨石讓它順著斜橋滾去右邊砸扁紅火柴人 → 2. 拔掉斜橋 → 3. 拔高台黃金插銷讓夥伴安全降落與主角團聚！',
    parTimeSec: 17,
    hero: { x: 175, y: 515 },
    hostage: { x: 220, y: 138 },
    goblins: [{ id: 'g1', x: 378, y: 515 }],
    walls: [
      { x1: 175, y1: 50, x2: 175, y2: 305 },
      { x1: 265, y1: 50, x2: 265, y2: 265 },
      { x1: 265, y1: 265, x2: 430, y2: 355 },
      { x1: 430, y1: 355, x2: 430, y2: 520 },
      { x1: 322, y1: 372, x2: 322, y2: 520 },
      { x1: 322, y1: 520, x2: 430, y2: 520 },
      { x1: 175, y1: 305, x2: 130, y2: 365 },
      { x1: 130, y1: 365, x2: 130, y2: 520 },
      { x1: 282, y1: 375, x2: 282, y2: 520 },
      { x1: 130, y1: 520, x2: 282, y2: 520 },
    ],
    pins: [
      { id: 'p_hostage_plat', hx: 145, hy: 148, tx: 270, ty: 148, color: 'gold' },
      { id: 'p_boulder', hx: 145, hy: 252, tx: 270, ty: 252, color: 'crimson' },
      { id: 'p_bridge', hx: 142, hy: 292, tx: 328, ty: 375, color: 'cyan' },
    ],
    clusters: [],
    items: [{ kind: 'boulder', x: 220, y: 215 }],
  },
  {
    id: 9,
    chapter: 1,
    title: '聖劍融化危機',
    subtitle: '聖劍正下方就是岩漿！保住聖劍才能擊敗看守人質的紅火柴人！',
    hint: '1. 先拔右上泉水流入岩漿池冷卻 → 2. 拔聖劍與冷卻池插銷武裝主角 → 3. 拔開大門斬殺敵人，救出夥伴並領取寶藏！',
    parTimeSec: 18,
    hero: { x: 135, y: 515 },
    hostage: { x: 405, y: 515 },
    goblins: [{ id: 'g1', x: 270, y: 515 }],
    walls: [
      { x1: 80, y1: 60, x2: 80, y2: 520 },
      { x1: 195, y1: 60, x2: 195, y2: 210 },
      { x1: 195, y1: 285, x2: 195, y2: 385 },
      { x1: 225, y1: 75, x2: 225, y2: 180 },
      { x1: 345, y1: 75, x2: 345, y2: 185 },
      { x1: 225, y1: 180, x2: 195, y2: 210 },
      { x1: 345, y1: 185, x2: 195, y2: 285 },
      { x1: 80, y1: 520, x2: 440, y2: 520 },
      { x1: 440, y1: 385, x2: 440, y2: 520 },
      { x1: 195, y1: 385, x2: 440, y2: 385 },
    ],
    pins: [
      { id: 'p_sword', hx: 52, hy: 165, tx: 200, ty: 165, color: 'gold' },
      { id: 'p_water', hx: 372, hy: 182, tx: 220, ty: 182, color: 'cyan' },
      { id: 'p_basin', hx: 52, hy: 305, tx: 200, ty: 305, color: 'crimson' },
      { id: 'p_door', hx: 205, hy: 350, tx: 205, ty: 522, color: 'gold' },
      { id: 'p_cage', hx: 372, hy: 350, tx: 372, ty: 522, color: 'gold' },
    ],
    clusters: [
      { kind: 'lava', x: 138, y: 262, cols: 5, rows: 3, spacing: 17 },
      { kind: 'water', x: 285, y: 132, cols: 6, rows: 4, spacing: 17 },
      { kind: 'gold', x: 332, y: 465, cols: 4, rows: 4, spacing: 16 },
    ],
    items: [{ kind: 'sword', x: 138, y: 130 }],
  },
  {
    id: 10,
    chapter: 1,
    title: '一水雙用救援陣',
    subtitle: '只有一桶水！先用岩漿解決二樓綁匪，再把同一灘岩漿冷卻救出右廂夥伴！',
    hint: '1. 拔左上岩漿燙死二樓紅火柴人 → 2. 拔右上泉水冷卻二樓岩漿 → 3. 拔二樓地板、右側黃金與人質房門完成救援！',
    parTimeSec: 20,
    hero: { x: 165, y: 515 },
    hostage: { x: 405, y: 515 },
    goblins: [{ id: 'g1', x: 225, y: 332 }],
    walls: [
      { x1: 75, y1: 60, x2: 75, y2: 165 },
      { x1: 75, y1: 165, x2: 165, y2: 230 },
      { x1: 205, y1: 60, x2: 205, y2: 165 },
      { x1: 235, y1: 60, x2: 235, y2: 165 },
      { x1: 365, y1: 60, x2: 365, y2: 165 },
      { x1: 365, y1: 165, x2: 285, y2: 230 },
      { x1: 165, y1: 230, x2: 165, y2: 345 },
      { x1: 285, y1: 230, x2: 285, y2: 345 },
      { x1: 315, y1: 230, x2: 315, y2: 345 },
      { x1: 420, y1: 230, x2: 420, y2: 350 },
      { x1: 420, y1: 350, x2: 350, y2: 395 },
      { x1: 115, y1: 380, x2: 115, y2: 520 },
      { x1: 165, y1: 345, x2: 115, y2: 380 },
      { x1: 350, y1: 395, x2: 442, y2: 395 },
      { x1: 442, y1: 395, x2: 442, y2: 520 },
      { x1: 115, y1: 520, x2: 442, y2: 520 },
    ],
    pins: [
      { id: 'p_lava', hx: 48, hy: 165, tx: 210, ty: 165, color: 'crimson' },
      { id: 'p_water', hx: 392, hy: 165, tx: 230, ty: 165, color: 'cyan' },
      { id: 'p_mid', hx: 135, hy: 338, tx: 292, ty: 338, color: 'gold' },
      { id: 'p_gold', hx: 445, hy: 342, tx: 310, ty: 342, color: 'gold' },
      { id: 'p_cell', hx: 355, hy: 365, tx: 355, ty: 522, color: 'gold' },
    ],
    clusters: [
      { kind: 'lava', x: 140, y: 115, cols: 5, rows: 3, spacing: 17 },
      { kind: 'water', x: 300, y: 115, cols: 6, rows: 4, spacing: 17 },
      { kind: 'gold', x: 368, y: 292, cols: 4, rows: 4, spacing: 16 },
    ],
    items: [],
  },
  {
    id: 11,
    chapter: 1,
    title: '爆破聖劍雙重突破',
    subtitle: '炸彈加聖劍突破雙重封鎖，拯救被囚禁在最深處的夥伴！',
    hint: '1. 保持門緊閉，拔中央炸彈炸掉一號守衛 → 2. 拔左中聖劍武裝主角（別拔左上岩漿！） → 3. 依序開門斬殺二號守衛，最後打開最右牢門！',
    parTimeSec: 21,
    hero: { x: 102, y: 515 },
    hostage: { x: 412, y: 515 },
    goblins: [
      { id: 'g1', x: 225, y: 515 },
      { id: 'g2', x: 335, y: 515 },
    ],
    walls: [
      { x1: 50, y1: 70, x2: 50, y2: 520 },
      { x1: 50, y1: 520, x2: 445, y2: 520 },
      { x1: 445, y1: 385, x2: 445, y2: 520 },
      { x1: 155, y1: 70, x2: 155, y2: 385 },
      { x1: 178, y1: 95, x2: 178, y2: 385 },
      { x1: 275, y1: 95, x2: 275, y2: 385 },
      { x1: 298, y1: 80, x2: 298, y2: 385 },
      { x1: 385, y1: 80, x2: 385, y2: 385 },
      { x1: 385, y1: 385, x2: 445, y2: 385 },
    ],
    pins: [
      { id: 'p_bait', hx: 28, hy: 165, tx: 160, ty: 165, color: 'crimson' },
      { id: 'p_sword', hx: 28, hy: 275, tx: 160, ty: 275, color: 'cyan' },
      { id: 'p_bomb', hx: 286, hy: 210, tx: 174, ty: 210, color: 'cyan' },
      { id: 'p_gold', hx: 410, hy: 215, tx: 294, ty: 215, color: 'gold' },
      { id: 'p_door1', hx: 164, hy: 355, tx: 164, ty: 522, color: 'gold' },
      { id: 'p_door2', hx: 286, hy: 355, tx: 286, ty: 522, color: 'gold' },
      { id: 'p_cage', hx: 380, hy: 355, tx: 380, ty: 522, color: 'gold' },
    ],
    clusters: [
      { kind: 'lava', x: 102, y: 118, cols: 4, rows: 3, spacing: 16 },
      { kind: 'gold', x: 342, y: 155, cols: 4, rows: 4, spacing: 16 },
    ],
    items: [
      { kind: 'sword', x: 102, y: 240 },
      { kind: 'bomb', x: 226, y: 165 },
    ],
  },
  {
    id: 12,
    chapter: 1,
    title: '第一章魔王城救援',
    subtitle: '排廢岩漿、水火中和、聖劍武裝、討伐魔王、救出夥伴奪回秘寶！',
    hint: '左側：拔藍色排廢栓排乾岩漿 → 拔紅色斜栓清空通道 → 再降下聖劍（先降劍會滑進岩漿坑！）；右側：拔泉水冷卻岩漿，再拔黃金栓與紅栓；最後開中門斬殺魔王、再開右牢門救出夥伴！',
    parTimeSec: 26,
    hero: { x: 155, y: 515 },
    hostage: { x: 418, y: 515 },
    goblins: [{ id: 'g_boss', x: 270, y: 515 }],
    walls: [
      { x1: 24, y1: 295, x2: 24, y2: 520 },
      { x1: 24, y1: 520, x2: 92, y2: 520 },
      { x1: 92, y1: 345, x2: 92, y2: 520 },
      { x1: 110, y1: 220, x2: 24, y2: 295 },
      { x1: 110, y1: 60, x2: 110, y2: 220 },
      { x1: 110, y1: 310, x2: 110, y2: 520 },
      { x1: 202, y1: 60, x2: 202, y2: 385 },
      { x1: 220, y1: 60, x2: 220, y2: 165 },
      { x1: 302, y1: 60, x2: 302, y2: 135 },
      { x1: 220, y1: 165, x2: 325, y2: 235 },
      { x1: 325, y1: 60, x2: 325, y2: 190 },
      { x1: 392, y1: 60, x2: 392, y2: 385 },
      { x1: 325, y1: 235, x2: 325, y2: 385 },
      { x1: 392, y1: 385, x2: 452, y2: 385 },
      { x1: 452, y1: 385, x2: 452, y2: 520 },
      { x1: 110, y1: 520, x2: 452, y2: 520 },
      { x1: 202, y1: 385, x2: 325, y2: 385 },
    ],
    pins: [
      { id: 'p_sword', hx: 82, hy: 155, tx: 206, ty: 155, color: 'gold' },
      { id: 'p_drain', hx: 96, hy: 192, tx: 110, ty: 314, color: 'cyan' },
      { id: 'p_lava1', hx: 222, hy: 272, tx: 106, ty: 312, color: 'crimson' },
      { id: 'p_water', hx: 314, hy: 45, tx: 314, ty: 232, color: 'cyan' },
      { id: 'p_gold', hx: 416, hy: 160, tx: 322, ty: 160, color: 'gold' },
      { id: 'p_lava2', hx: 416, hy: 315, tx: 322, ty: 315, color: 'crimson' },
      { id: 'p_boss_door', hx: 208, hy: 355, tx: 208, ty: 522, color: 'gold' },
      { id: 'p_hostage_door', hx: 388, hy: 355, tx: 388, ty: 522, color: 'gold' },
    ],
    clusters: [
      { kind: 'lava', x: 156, y: 252, cols: 4, rows: 3, spacing: 16 },
      { kind: 'water', x: 262, y: 118, cols: 5, rows: 4, spacing: 16 },
      { kind: 'gold', x: 358, y: 112, cols: 3, rows: 4, spacing: 16 },
      { kind: 'lava', x: 358, y: 275, cols: 3, rows: 3, spacing: 16 },
    ],
    items: [{ kind: 'sword', x: 156, y: 122 }],
  },

  // ================= CHAPTER 2: 毒酸、木箱與彈簧篇 (LEVELS 13 - 21) =================
  {
    id: 13,
    chapter: 2,
    title: '劇毒酸液警告！',
    subtitle: '全新「劇毒酸液」登場！千萬別倒水進酸液（水會變毒水）！先排進廢酸槽！',
    hint: '別拔上方水栓，也別拔紅色斜底板！1. 只拔左側黃色排酸閥把強酸排進左下廢酸池 → 2. 流乾後再開右門救出夥伴！',
    parTimeSec: 14,
    hero: { x: 390, y: 515 },
    hostage: { x: 255, y: 515 },
    goblins: [],
    walls: [
      // Right Hero + Center Hostage floor
      { x1: 195, y1: 520, x2: 435, y2: 520 },
      { x1: 435, y1: 385, x2: 435, y2: 520 },
      { x1: 335, y1: 385, x2: 435, y2: 385 },
      // Center tower: Water (bait!) above Acid
      { x1: 195, y1: 60, x2: 195, y2: 225 },
      { x1: 195, y1: 315, x2: 195, y2: 520 },
      { x1: 335, y1: 60, x2: 335, y2: 385 },
      // Left Acid disposal pit
      { x1: 195, y1: 225, x2: 50, y2: 310 },
      { x1: 195, y1: 315, x2: 140, y2: 350 },
      { x1: 50, y1: 310, x2: 50, y2: 520 },
      { x1: 140, y1: 350, x2: 140, y2: 520 },
      { x1: 50, y1: 520, x2: 140, y2: 520 },
    ],
    pins: [
      { id: 'p_water_bait', hx: 362, hy: 160, tx: 190, ty: 160, color: 'cyan' },
      { id: 'p_acid_floor', hx: 362, hy: 268, tx: 190, ty: 315, color: 'crimson' },
      { id: 'p_drain', hx: 180, hy: 192, tx: 195, ty: 318, color: 'gold' },
      { id: 'p_door', hx: 332, hy: 352, tx: 332, ty: 522, color: 'gold' },
    ],
    clusters: [
      { kind: 'water', x: 265, y: 110, cols: 5, rows: 3, spacing: 17 },
      { kind: 'acid', x: 265, y: 230, cols: 6, rows: 4, spacing: 17 },
    ],
    items: [],
    decorLabels: [
      { x: 95, y: 495, text: '🧪 廢酸槽', color: '#a3e635' },
      { x: 265, y: 74, text: '⚠️ 禁加水', color: '#38bdf8' },
    ],
  },
  {
    id: 14,
    chapter: 2,
    title: '以毒攻火大蒸發',
    subtitle: '沒有泉水怎麼辦？強酸遇上岩漿會產生高溫中和反應，兩者同歸於盡完全氣化！',
    hint: '1. 拔開上方綠色強酸插銷，讓強酸落入中央岩漿池完全中和蒸發 → 2. 等煙霧散去地面淨空，再拔左右門讓兩人團聚！',
    parTimeSec: 14,
    hero: { x: 98, y: 515 },
    hostage: { x: 382, y: 515 },
    goblins: [],
    walls: [
      { x1: 50, y1: 385, x2: 50, y2: 520 },
      { x1: 50, y1: 520, x2: 430, y2: 520 },
      { x1: 430, y1: 385, x2: 430, y2: 520 },
      { x1: 50, y1: 385, x2: 175, y2: 385 },
      { x1: 305, y1: 385, x2: 430, y2: 385 },
      { x1: 175, y1: 75, x2: 175, y2: 385 },
      { x1: 305, y1: 75, x2: 305, y2: 385 },
    ],
    pins: [
      { id: 'p_acid', hx: 145, hy: 195, tx: 310, ty: 195, color: 'cyan' },
      { id: 'p_left', hx: 166, hy: 350, tx: 166, ty: 522, color: 'gold' },
      { id: 'p_right', hx: 314, hy: 350, tx: 314, ty: 522, color: 'gold' },
    ],
    clusters: [
      { kind: 'acid', x: 240, y: 138, cols: 5, rows: 4, spacing: 16 },
      { kind: 'lava', x: 240, y: 478, cols: 4, rows: 3, spacing: 16 },
    ],
    items: [],
  },
  {
    id: 15,
    chapter: 2,
    title: '木箱防線擋紅魔',
    subtitle: '全新「實心木箱」登場！降下木箱卡死紅火柴人的去路，放心救走右側夥伴！',
    hint: '左側紅火柴人正虎視眈眈！1. 先拔中央上方木箱插銷，讓大木箱掉下來堵住左廊 → 2. 再拔右側門讓主角與夥伴安心團聚並領取黃金！',
    parTimeSec: 15,
    hero: { x: 265, y: 515 },
    hostage: { x: 405, y: 515 },
    goblins: [{ id: 'g1', x: 95, y: 515 }],
    walls: [
      { x1: 48, y1: 385, x2: 48, y2: 520 },
      { x1: 48, y1: 520, x2: 442, y2: 520 },
      { x1: 442, y1: 385, x2: 442, y2: 520 },
      { x1: 48, y1: 385, x2: 155, y2: 385 },
      // Crate drop shaft at x=155..215
      { x1: 155, y1: 140, x2: 155, y2: 385 },
      { x1: 215, y1: 140, x2: 215, y2: 385 },
      { x1: 215, y1: 385, x2: 295, y2: 385 },
      // Gold drop shaft at x=295..370
      { x1: 295, y1: 120, x2: 295, y2: 385 },
      { x1: 370, y1: 120, x2: 370, y2: 385 },
      { x1: 370, y1: 385, x2: 442, y2: 385 },
    ],
    pins: [
      // Goblin gate (if pulled without crate, goblin kills hero!)
      { id: 'p_gob', hx: 142, hy: 352, tx: 142, ty: 522, color: 'crimson' },
      // Crate pin
      { id: 'p_crate', hx: 130, hy: 255, tx: 220, ty: 255, color: 'cyan' },
      // Gold pin
      { id: 'p_gold', hx: 396, hy: 235, tx: 290, ty: 235, color: 'gold' },
      // Hostage door
      { id: 'p_hostage', hx: 376, hy: 352, tx: 376, ty: 522, color: 'gold' },
    ],
    clusters: [{ kind: 'gold', x: 332, y: 175, cols: 4, rows: 4, spacing: 16 }],
    items: [{ kind: 'crate', x: 185, y: 215 }],
    decorLabels: [{ x: 185, y: 128, text: '📦 路障木箱', color: '#d97706' }],
  },
  {
    id: 16,
    chapter: 2,
    title: '彈簧飛躍毒酸池',
    subtitle: '全新「強力彈簧跳台」登場！助跑踩上彈簧，帥氣飛越劇毒深淵救出高台夥伴！',
    hint: '千萬別拔上方紅色岩漿陷阱！直接拔開主角門與右側高台牢門，主角會踩上彈簧飛越毒酸池與夥伴會合！',
    parTimeSec: 13,
    hero: { x: 88, y: 515 },
    hostage: { x: 395, y: 365 },
    goblins: [],
    walls: [
      // Left start platform with Spring at x=165
      { x1: 45, y1: 385, x2: 45, y2: 520 },
      { x1: 45, y1: 520, x2: 195, y2: 520 },
      { x1: 45, y1: 385, x2: 135, y2: 385 },
      // Acid Abyss Pit at x=195..315, y=520..560
      { x1: 195, y1: 520, x2: 195, y2: 562 },
      { x1: 195, y1: 562, x2: 315, y2: 562 },
      { x1: 315, y1: 370, x2: 315, y2: 562 },
      // Right High Ledge (y=370, x=315..445)
      { x1: 315, y1: 370, x2: 445, y2: 370 },
      { x1: 445, y1: 235, x2: 445, y2: 370 },
      // Overhead Lava Trap above Landing Zone (bait!)
      { x1: 295, y1: 65, x2: 295, y2: 175 },
      { x1: 410, y1: 65, x2: 410, y2: 175 },
    ],
    pins: [
      { id: 'p_start', hx: 132, hy: 350, tx: 132, ty: 522, color: 'gold' },
      { id: 'p_cage', hx: 355, hy: 225, tx: 355, ty: 372, color: 'cyan' },
      { id: 'p_bait', hx: 435, hy: 175, tx: 290, ty: 175, color: 'crimson' },
    ],
    clusters: [
      { kind: 'acid', x: 255, y: 540, cols: 6, rows: 2, spacing: 17 },
      { kind: 'lava', x: 352, y: 125, cols: 5, rows: 3, spacing: 17 },
    ],
    items: [],
    springs: [{ id: 'sp1', x: 170, y: 518, vx: 215, vy: -465 }],
    decorLabels: [{ x: 352, y: 55, text: '⚠️ 陷阱勿動', color: '#f87171' }],
  },
  {
    id: 17,
    chapter: 2,
    title: '彈簧炸彈投石機',
    subtitle: '高牆擋住投彈路線？讓炸彈掉在彈簧上，拋物線空投炸飛高牆後的雙惡徒！',
    hint: '1. 先拔左上炸彈插銷，炸彈落在彈簧上會拋射越過中央高牆炸死兩名敵人 → 2. 再拔中央地道門與人質門救人奪寶！',
    parTimeSec: 17,
    hero: { x: 82, y: 515 },
    hostage: { x: 412, y: 515 },
    goblins: [
      { id: 'g1', x: 295, y: 515 },
      { id: 'g2', x: 340, y: 515 },
    ],
    walls: [
      // Ground floor
      { x1: 42, y1: 385, x2: 42, y2: 520 },
      { x1: 42, y1: 520, x2: 448, y2: 520 },
      { x1: 448, y1: 385, x2: 448, y2: 520 },
      { x1: 42, y1: 385, x2: 125, y2: 385 },
      // Bomb drop shaft onto Spring at x=165, y=518
      { x1: 135, y1: 95, x2: 135, y2: 220 },
      { x1: 198, y1: 95, x2: 198, y2: 220 },
      // Ground Bunker Divider (open air above y=405 so catapulted Bomb arcs cleanly over!)
      { x1: 232, y1: 405, x2: 232, y2: 430 },
      // Right Gold loft & Hostage cell
      { x1: 368, y1: 110, x2: 368, y2: 385 },
      { x1: 448, y1: 110, x2: 448, y2: 385 },
    ],
    pins: [
      { id: 'p_bomb', hx: 110, hy: 215, tx: 204, ty: 215, color: 'cyan' },
      { id: 'p_hero', hx: 122, hy: 352, tx: 122, ty: 522, color: 'gold' },
      { id: 'p_mid', hx: 232, hy: 405, tx: 232, ty: 522, color: 'gold' },
      { id: 'p_cage', hx: 372, hy: 355, tx: 372, ty: 522, color: 'gold' },
      { id: 'p_gold', hx: 465, hy: 235, tx: 364, ty: 235, color: 'gold' },
    ],
    clusters: [{ kind: 'gold', x: 408, y: 175, cols: 3, rows: 4, spacing: 16 }],
    items: [{ kind: 'bomb', x: 166, y: 170 }],
    springs: [{ id: 'sp_catapult', x: 168, y: 518, vx: 185, vy: -485 }],
  },
  {
    id: 18,
    chapter: 2,
    title: '雙重化學反應鏈',
    subtitle: '先用岩漿消滅二樓惡徒，再讓同一批岩漿墜入一樓強酸池雙雙氣化！',
    hint: '1. 拔左上岩漿燙死二樓紅火柴人 → 2. 拔二樓底板讓岩漿掉進一樓強酸池中和蒸發 → 3. 拔黃金與左右門救出夥伴！',
    parTimeSec: 19,
    hero: { x: 95, y: 515 },
    hostage: { x: 400, y: 515 },
    goblins: [{ id: 'g1', x: 240, y: 325 }],
    walls: [
      // Ground corridor
      { x1: 48, y1: 385, x2: 48, y2: 520 },
      { x1: 48, y1: 520, x2: 440, y2: 520 },
      { x1: 440, y1: 385, x2: 440, y2: 520 },
      { x1: 48, y1: 385, x2: 175, y2: 385 },
      { x1: 315, y1: 385, x2: 440, y2: 385 },
      // 2nd Floor Goblin chamber (x=180..300, y=255..335)
      { x1: 180, y1: 70, x2: 180, y2: 335 },
      { x1: 300, y1: 255, x2: 300, y2: 335 },
      // Top-right Gold tank feeding Center
      { x1: 315, y1: 70, x2: 315, y2: 185 },
      { x1: 425, y1: 70, x2: 425, y2: 185 },
      { x1: 425, y1: 185, x2: 300, y2: 245 },
    ],
    pins: [
      { id: 'p_lava', hx: 150, hy: 175, tx: 305, ty: 175, color: 'crimson' },
      { id: 'p_mid', hx: 150, hy: 332, tx: 305, ty: 332, color: 'cyan' },
      { id: 'p_gold', hx: 448, hy: 182, tx: 310, ty: 182, color: 'gold' },
      { id: 'p_left', hx: 180, hy: 350, tx: 180, ty: 522, color: 'gold' },
      { id: 'p_right', hx: 302, hy: 350, tx: 302, ty: 522, color: 'gold' },
    ],
    clusters: [
      { kind: 'lava', x: 240, y: 122, cols: 5, rows: 3, spacing: 17 },
      { kind: 'acid', x: 240, y: 482, cols: 5, rows: 3, spacing: 16 },
      { kind: 'gold', x: 370, y: 128, cols: 4, rows: 4, spacing: 16 },
    ],
    items: [],
  },
  {
    id: 19,
    chapter: 2,
    title: '陷阱活門與彈簧飛躍',
    subtitle: '紅火柴人正站在強酸活門上！先抽掉活門讓他墜入酸池，再踩彈簧飛躍救人！',
    hint: '千萬別先開主角門！1. 先拔中央紅色活門插銷，讓紅火柴人掉進底下的強酸坑溶解 → 2. 再拔主角門與右側牢門，主角會踩彈簧帥氣飛越酸坑救出夥伴！',
    parTimeSec: 15,
    hero: { x: 88, y: 515 },
    hostage: { x: 405, y: 515 },
    goblins: [{ id: 'g1', x: 260, y: 508 }],
    walls: [
      // Left platform with Spring at x=180
      { x1: 45, y1: 385, x2: 45, y2: 520 },
      { x1: 45, y1: 520, x2: 212, y2: 520 },
      { x1: 45, y1: 385, x2: 140, y2: 385 },
      // Sunken Acid Pit (x=212..308, y=520..564)
      { x1: 212, y1: 520, x2: 212, y2: 564 },
      { x1: 212, y1: 564, x2: 308, y2: 564 },
      { x1: 308, y1: 520, x2: 308, y2: 564 },
      // Right platform with Hostage
      { x1: 308, y1: 520, x2: 445, y2: 520 },
      { x1: 445, y1: 385, x2: 445, y2: 520 },
      { x1: 355, y1: 385, x2: 445, y2: 385 },
    ],
    pins: [
      { id: 'p_hero', hx: 138, hy: 350, tx: 138, ty: 522, color: 'gold' },
      { id: 'p_trap', hx: 326, hy: 505, tx: 208, ty: 505, color: 'crimson' },
      { id: 'p_cage', hx: 355, hy: 350, tx: 355, ty: 522, color: 'gold' },
    ],
    clusters: [{ kind: 'acid', x: 260, y: 545, cols: 5, rows: 2, spacing: 16 }],
    items: [],
    springs: [{ id: 'sp_jump', x: 180, y: 518, vx: 195, vy: -430 }],
  },
  {
    id: 20,
    chapter: 2,
    title: '聖劍飛空奇襲',
    subtitle: '先取聖劍武裝主角，再踩彈簧飛上高台斬殺綁匪救出夥伴！',
    hint: '1. 先拔左上聖劍插銷讓主角裝備聖劍 → 2. 拔主角門助跑踩上彈簧飛上右側二樓斬殺紅火柴人 → 3. 拔高台牢門與黃金插銷！',
    parTimeSec: 17,
    hero: { x: 95, y: 515 },
    hostage: { x: 412, y: 365 },
    goblins: [{ id: 'g1', x: 330, y: 365 }],
    walls: [
      // Left Hero + Sword shaft
      { x1: 48, y1: 90, x2: 48, y2: 520 },
      { x1: 142, y1: 90, x2: 142, y2: 385 },
      { x1: 48, y1: 520, x2: 205, y2: 520 },
      // Acid pit in middle
      { x1: 205, y1: 520, x2: 205, y2: 562 },
      { x1: 205, y1: 562, x2: 295, y2: 562 },
      { x1: 295, y1: 370, x2: 295, y2: 562 },
      // Right upper balcony (y=370, x=295..448)
      { x1: 295, y1: 370, x2: 448, y2: 370 },
      { x1: 448, y1: 90, x2: 448, y2: 370 },
      { x1: 368, y1: 90, x2: 368, y2: 225 },
    ],
    pins: [
      { id: 'p_sword', hx: 26, hy: 245, tx: 146, ty: 245, color: 'cyan' },
      { id: 'p_go', hx: 142, hy: 352, tx: 142, ty: 522, color: 'gold' },
      { id: 'p_cage', hx: 375, hy: 230, tx: 375, ty: 372, color: 'gold' },
      { id: 'p_gold', hx: 466, hy: 195, tx: 364, ty: 195, color: 'gold' },
    ],
    clusters: [
      { kind: 'acid', x: 250, y: 540, cols: 4, rows: 2, spacing: 17 },
      { kind: 'gold', x: 408, y: 140, cols: 3, rows: 3, spacing: 16 },
    ],
    items: [{ kind: 'sword', x: 95, y: 205 }],
    springs: [{ id: 'sp1', x: 178, y: 518, vx: 198, vy: -465 }],
  },
  {
    id: 21,
    chapter: 2,
    title: '木箱緩衝護人質',
    subtitle: '巨石滾過紅火柴人後還會繼續衝向人質！先降下木箱築起防撞牆！',
    hint: '1. 先拔右中木箱插銷，讓木箱落在人質前方當防撞牆 → 2. 再拔左上巨石滾下壓扁紅火柴人（木箱會擋住巨石保護人質！） → 3. 最後拔主角高台插銷跳下團聚！',
    parTimeSec: 17,
    hero: { x: 385, y: 245 },
    hostage: { x: 418, y: 515 },
    goblins: [{ id: 'g1', x: 190, y: 515 }],
    walls: [
      // Gentle Left Boulder ramp -> Ground floor
      { x1: 50, y1: 260, x2: 50, y2: 375 },
      { x1: 50, y1: 375, x2: 175, y2: 520 },
      { x1: 145, y1: 260, x2: 145, y2: 365 },
      { x1: 175, y1: 520, x2: 448, y2: 520 },
      { x1: 448, y1: 120, x2: 448, y2: 520 },
      // Low Crate shaft at x=310..366 so Crate lands immediately in front of Hostage!
      { x1: 310, y1: 280, x2: 310, y2: 430 },
      { x1: 366, y1: 120, x2: 366, y2: 430 },
    ],
    pins: [
      { id: 'p_crate', hx: 285, hy: 418, tx: 370, ty: 418, color: 'cyan' },
      { id: 'p_boulder', hx: 30, hy: 370, tx: 152, ty: 370, color: 'crimson' },
      { id: 'p_hero_plat', hx: 466, hy: 255, tx: 362, ty: 255, color: 'gold' },
    ],
    clusters: [],
    items: [
      { kind: 'boulder', x: 98, y: 332 },
      { kind: 'crate', x: 338, y: 388 },
    ],
  },

  // ================= CHAPTER 3: 雙人質與限時熔岩篇 (LEVELS 22 - 30) =================
  {
    id: 22,
    chapter: 3,
    title: '左右為難雙人質',
    subtitle: '「雙人質救援」登場！兩名夥伴分別受困左右牢房，一人都不能少！',
    hint: '1. 先拔中央泉水把地面岩漿池冷卻成黑曜石 → 2. 拔開主角高台與左右兩間牢房插銷，一次救出兩名夥伴！',
    parTimeSec: 16,
    hero: { x: 240, y: 285 },
    hostages: [
      { x: 88, y: 515 },
      { x: 392, y: 515 },
    ],
    goblins: [],
    walls: [
      { x1: 42, y1: 385, x2: 42, y2: 520 },
      { x1: 42, y1: 520, x2: 438, y2: 520 },
      { x1: 438, y1: 385, x2: 438, y2: 520 },
      { x1: 42, y1: 385, x2: 150, y2: 385 },
      { x1: 330, y1: 385, x2: 438, y2: 385 },
      // Center Tower: Water on top (y=60..175), Hero on mid platform (y=292)
      { x1: 185, y1: 60, x2: 185, y2: 350 },
      { x1: 295, y1: 60, x2: 295, y2: 350 },
    ],
    pins: [
      { id: 'p_water', hx: 155, hy: 165, tx: 300, ty: 165, color: 'cyan' },
      { id: 'p_hero', hx: 322, hy: 292, tx: 180, ty: 292, color: 'gold' },
      { id: 'p_left_cage', hx: 145, hy: 350, tx: 145, ty: 522, color: 'gold' },
      { id: 'p_right_cage', hx: 335, hy: 350, tx: 335, ty: 522, color: 'gold' },
    ],
    clusters: [
      { kind: 'water', x: 240, y: 115, cols: 5, rows: 4, spacing: 16 },
      { kind: 'lava', x: 240, y: 480, cols: 6, rows: 3, spacing: 17 },
    ],
    items: [],
  },
  {
    id: 23,
    chapter: 3,
    title: '火山爆發倒數 14 秒！',
    subtitle: '「限時熔岩閥門」登場！14 秒後頂部岩漿閘門將自動崩開！先鋪好泉水護盾！',
    hint: '頂部紅色熔岩栓 14 秒後會自動爆開！1. 立刻先拔右側藍色泉水注入大廳（就算熔岩噴發也會瞬間冷卻！） → 2. 拔開炸彈炸掉守衛，再開左右門救人！',
    parTimeSec: 15,
    hero: { x: 92, y: 515 },
    hostage: { x: 405, y: 515 },
    goblins: [{ id: 'g1', x: 202, y: 515 }],
    timedPin: { pinId: 'p_volcano', fuseSec: 14 },
    walls: [
      { x1: 45, y1: 385, x2: 45, y2: 520 },
      { x1: 45, y1: 520, x2: 442, y2: 520 },
      { x1: 442, y1: 385, x2: 442, y2: 520 },
      { x1: 45, y1: 385, x2: 165, y2: 385 },
      { x1: 345, y1: 385, x2: 442, y2: 385 },
      // Vertical Bomb shaft directly above Goblin at x=202!
      { x1: 170, y1: 140, x2: 170, y2: 340 },
      { x1: 234, y1: 140, x2: 234, y2: 340 },
      // Center Volcano Lava Tank (Timed!)
      { x1: 246, y1: 55, x2: 246, y2: 205 },
      { x1: 332, y1: 55, x2: 332, y2: 205 },
      // Right Water Tank
      { x1: 348, y1: 110, x2: 348, y2: 235 },
      { x1: 438, y1: 110, x2: 438, y2: 245 },
      { x1: 438, y1: 245, x2: 345, y2: 340 },
    ],
    pins: [
      { id: 'p_volcano', hx: 228, hy: 198, tx: 336, ty: 198, color: 'crimson' },
      { id: 'p_bomb', hx: 145, hy: 255, tx: 238, ty: 255, color: 'cyan' },
      { id: 'p_water', hx: 458, hy: 235, tx: 344, ty: 235, color: 'cyan' },
      { id: 'p_left', hx: 158, hy: 350, tx: 158, ty: 522, color: 'gold' },
      { id: 'p_right', hx: 352, hy: 350, tx: 352, ty: 522, color: 'gold' },
    ],
    clusters: [
      { kind: 'lava', x: 289, y: 132, cols: 4, rows: 3, spacing: 16 },
      { kind: 'water', x: 392, y: 178, cols: 5, rows: 4, spacing: 16 },
    ],
    items: [{ kind: 'bomb', x: 202, y: 215 }],
  },
  {
    id: 24,
    chapter: 3,
    title: '高塔雙姝大救援',
    subtitle: '二樓與一樓各困住一名夥伴！先清空一樓綁匪，再讓二樓夥伴平安降落！',
    hint: '1. 保持左門關閉，拔炸彈炸飛一樓兩名紅火柴人 → 2. 拔二樓高台插銷讓上方夥伴降落一樓 → 3. 開啟左右門讓三人團聚！',
    parTimeSec: 17,
    hero: { x: 92, y: 515 },
    hostages: [
      { x: 245, y: 172 },
      { x: 405, y: 515 },
    ],
    goblins: [
      { id: 'g1', x: 220, y: 515 },
      { id: 'g2', x: 280, y: 515 },
    ],
    walls: [
      { x1: 45, y1: 385, x2: 45, y2: 520 },
      { x1: 45, y1: 520, x2: 442, y2: 520 },
      { x1: 442, y1: 385, x2: 442, y2: 520 },
      { x1: 45, y1: 385, x2: 162, y2: 385 },
      { x1: 342, y1: 385, x2: 442, y2: 385 },
      // Center Tower holding Hostage #1 on top!
      { x1: 200, y1: 65, x2: 200, y2: 200 },
      { x1: 290, y1: 65, x2: 290, y2: 200 },
      // Side Bomb Chute
      { x1: 88, y1: 160, x2: 88, y2: 260 },
      { x1: 88, y1: 260, x2: 185, y2: 345 },
      { x1: 175, y1: 160, x2: 175, y2: 255 },
      // Side Gold Chute
      { x1: 315, y1: 140, x2: 315, y2: 255 },
      { x1: 420, y1: 140, x2: 420, y2: 265 },
      { x1: 420, y1: 265, x2: 335, y2: 345 },
    ],
    pins: [
      { id: 'p_bomb', hx: 62, hy: 255, tx: 180, ty: 255, color: 'cyan' },
      { id: 'p_top_hostage', hx: 172, hy: 182, tx: 295, ty: 182, color: 'gold' },
      { id: 'p_gold', hx: 445, hy: 255, tx: 310, ty: 255, color: 'gold' },
      { id: 'p_left', hx: 156, hy: 350, tx: 156, ty: 522, color: 'gold' },
      { id: 'p_right', hx: 348, hy: 350, tx: 348, ty: 522, color: 'gold' },
    ],
    clusters: [{ kind: 'gold', x: 368, y: 198, cols: 4, rows: 4, spacing: 16 }],
    items: [{ kind: 'bomb', x: 132, y: 215 }],
  },
  {
    id: 25,
    chapter: 3,
    title: '限時酸火對沖救援',
    subtitle: '15 秒後火山熔岩即將傾瀉！用強酸與岩漿精準對沖氣化，搶救下方雙人質！',
    hint: '1. 立刻拔開上方強酸插銷（甚至直接同時拔開熔岩栓），讓強酸與熔岩在半空混合完全蒸發 → 2. 再拔左右牢門救出雙人質！',
    parTimeSec: 15,
    hero: { x: 240, y: 515 },
    hostages: [
      { x: 88, y: 515 },
      { x: 395, y: 515 },
    ],
    goblins: [],
    timedPin: { pinId: 'p_volcano', fuseSec: 15 },
    walls: [
      { x1: 42, y1: 385, x2: 42, y2: 520 },
      { x1: 42, y1: 520, x2: 440, y2: 520 },
      { x1: 440, y1: 385, x2: 440, y2: 520 },
      { x1: 42, y1: 385, x2: 165, y2: 385 },
      { x1: 315, y1: 385, x2: 440, y2: 385 },
      // Mixing funnel above Hero!
      { x1: 115, y1: 65, x2: 115, y2: 175 },
      { x1: 115, y1: 175, x2: 195, y2: 255 },
      { x1: 228, y1: 65, x2: 228, y2: 175 },
      { x1: 252, y1: 65, x2: 252, y2: 175 },
      { x1: 365, y1: 65, x2: 365, y2: 175 },
      { x1: 365, y1: 175, x2: 285, y2: 255 },
      { x1: 195, y1: 255, x2: 195, y2: 345 },
      { x1: 285, y1: 255, x2: 285, y2: 345 },
    ],
    pins: [
      // Volcano Lava (left hopper) + Acid (right hopper) -> meet in closed mixing basin (p_mix) BEFORE reaching Hero!
      { id: 'p_volcano', hx: 88, hy: 175, tx: 232, ty: 175, color: 'crimson' },
      { id: 'p_acid', hx: 392, hy: 175, tx: 248, ty: 175, color: 'cyan' },
      { id: 'p_mix', hx: 168, hy: 342, tx: 292, ty: 342, color: 'gold' },
      { id: 'p_left', hx: 150, hy: 350, tx: 150, ty: 522, color: 'gold' },
      { id: 'p_right', hx: 330, hy: 350, tx: 330, ty: 522, color: 'gold' },
    ],
    clusters: [
      { kind: 'lava', x: 172, y: 120, cols: 5, rows: 3, spacing: 16 },
      { kind: 'acid', x: 308, y: 120, cols: 6, rows: 4, spacing: 16 },
    ],
    items: [],
  },
  {
    id: 26,
    chapter: 3,
    title: '飛空聖劍救雙姝',
    subtitle: '拾取聖劍、踏上彈簧飛越強酸峽谷，斬殺惡徒解救高台雙人質！',
    hint: '1. 拔左上聖劍武裝主角 → 2. 拔起跑門讓主角踩彈簧飛上右側平台斬殺紅火柴人 → 3. 拔開兩道高台柵欄救出兩名夥伴！',
    parTimeSec: 18,
    hero: { x: 92, y: 515 },
    hostages: [
      { x: 382, y: 365 },
      { x: 424, y: 365 },
    ],
    goblins: [{ id: 'g1', x: 325, y: 365 }],
    walls: [
      { x1: 45, y1: 90, x2: 45, y2: 520 },
      { x1: 140, y1: 90, x2: 140, y2: 385 },
      { x1: 45, y1: 520, x2: 205, y2: 520 },
      { x1: 205, y1: 520, x2: 205, y2: 562 },
      { x1: 205, y1: 562, x2: 292, y2: 562 },
      { x1: 292, y1: 370, x2: 292, y2: 562 },
      { x1: 292, y1: 370, x2: 455, y2: 370 },
      { x1: 455, y1: 210, x2: 455, y2: 370 },
    ],
    pins: [
      { id: 'p_sword', hx: 24, hy: 245, tx: 144, ty: 245, color: 'cyan' },
      { id: 'p_go', hx: 140, hy: 352, tx: 140, ty: 522, color: 'gold' },
      { id: 'p_cage1', hx: 360, hy: 230, tx: 360, ty: 372, color: 'gold' },
      { id: 'p_bait', hx: 24, hy: 145, tx: 144, ty: 145, color: 'crimson' },
    ],
    clusters: [
      { kind: 'lava', x: 92, y: 108, cols: 4, rows: 2, spacing: 16 },
      { kind: 'acid', x: 248, y: 540, cols: 4, rows: 2, spacing: 16 },
    ],
    items: [{ kind: 'sword', x: 92, y: 208 }],
    springs: [{ id: 'sp1', x: 176, y: 518, vx: 198, vy: -465 }],
  },
  {
    id: 27,
    chapter: 3,
    title: '限時巨石破雙魔',
    subtitle: '16 秒火山倒數！先將熔岩排進右坑，再用巨石碾壓雙惡徒救出雙人質！',
    hint: '1. 立刻拔右上排廢栓與火山熔岩栓，讓熔岩順斜橋流進右下坑消滅一號敵人 → 2. 拔左上巨石壓扁二號敵人 → 3. 開門救出雙人質！',
    parTimeSec: 18,
    hero: { x: 88, y: 515 },
    hostages: [
      { x: 265, y: 515 },
      { x: 305, y: 515 },
    ],
    goblins: [
      { id: 'g1', x: 185, y: 515 },
      { id: 'g2', x: 398, y: 515 },
    ],
    timedPin: { pinId: 'p_volcano', fuseSec: 16 },
    walls: [
      // Left Hero + Center Goblin-1 + Hostages
      { x1: 42, y1: 385, x2: 42, y2: 520 },
      { x1: 42, y1: 520, x2: 335, y2: 520 },
      { x1: 335, y1: 375, x2: 335, y2: 520 },
      { x1: 42, y1: 385, x2: 135, y2: 385 },
      // Boulder shaft above Goblin-1
      { x1: 145, y1: 95, x2: 145, y2: 235 },
      { x1: 218, y1: 95, x2: 218, y2: 235 },
      // Volcano Lava above Right Chute -> Goblin-2 Pit
      { x1: 250, y1: 65, x2: 250, y2: 245 },
      { x1: 345, y1: 65, x2: 345, y2: 195 },
      { x1: 345, y1: 195, x2: 445, y2: 295 },
      { x1: 250, y1: 245, x2: 365, y2: 345 },
      { x1: 445, y1: 295, x2: 445, y2: 520 },
      { x1: 365, y1: 345, x2: 365, y2: 520 },
      { x1: 365, y1: 520, x2: 445, y2: 520 },
    ],
    pins: [
      { id: 'p_volcano', hx: 228, hy: 185, tx: 350, ty: 185, color: 'crimson' },
      { id: 'p_boulder', hx: 120, hy: 225, tx: 222, ty: 225, color: 'cyan' },
      { id: 'p_hero', hx: 132, hy: 352, tx: 132, ty: 522, color: 'gold' },
      { id: 'p_cage', hx: 235, hy: 352, tx: 235, ty: 522, color: 'gold' },
    ],
    clusters: [{ kind: 'lava', x: 298, y: 135, cols: 4, rows: 3, spacing: 16 }],
    items: [{ kind: 'boulder', x: 182, y: 188 }],
  },
  {
    id: 28,
    chapter: 3,
    title: '水火酸三元素試煉',
    subtitle: '左翼「水冷岩漿取聖劍」，右翼「酸火氣化救人質」，雙管齊下！',
    hint: '左側：拔泉水冷卻左岩漿後拿聖劍；右側：拔強酸與右岩漿中和蒸發；最後拔地面雙門斬殺守衛並救出雙人質！',
    parTimeSec: 22,
    hero: { x: 135, y: 515 },
    hostages: [
      { x: 365, y: 515 },
      { x: 412, y: 515 },
    ],
    goblins: [{ id: 'g1', x: 245, y: 515 }],
    walls: [
      // Left Sword + Lava + Water wing
      { x1: 68, y1: 60, x2: 68, y2: 520 },
      { x1: 175, y1: 60, x2: 175, y2: 205 },
      { x1: 175, y1: 275, x2: 175, y2: 385 },
      { x1: 198, y1: 75, x2: 198, y2: 170 },
      { x1: 285, y1: 75, x2: 285, y2: 175 },
      { x1: 198, y1: 170, x2: 175, y2: 205 },
      { x1: 285, y1: 175, x2: 175, y2: 275 },
      // Right Acid + Lava wing above Hostages? Wait: keep Acid+Lava in center-right corridor (x=295..345) before Hostage door!
      { x1: 305, y1: 75, x2: 305, y2: 385 },
      { x1: 395, y1: 75, x2: 395, y2: 240 },
      { x1: 395, y1: 240, x2: 345, y2: 305 },
      { x1: 345, y1: 305, x2: 345, y2: 385 },
      { x1: 345, y1: 385, x2: 445, y2: 385 },
      { x1: 445, y1: 385, x2: 445, y2: 520 },
      { x1: 68, y1: 520, x2: 445, y2: 520 },
      { x1: 175, y1: 385, x2: 305, y2: 385 },
    ],
    pins: [
      { id: 'p_sword', hx: 42, hy: 160, tx: 180, ty: 160, color: 'gold' },
      { id: 'p_water', hx: 298, hy: 172, tx: 194, ty: 172, color: 'cyan' },
      { id: 'p_basin', hx: 42, hy: 295, tx: 180, ty: 295, color: 'crimson' },
      { id: 'p_acid', hx: 418, hy: 185, tx: 302, ty: 185, color: 'cyan' },
      { id: 'p_door_l', hx: 185, hy: 352, tx: 185, ty: 522, color: 'gold' },
      { id: 'p_door_r', hx: 295, hy: 352, tx: 295, ty: 522, color: 'gold' },
      { id: 'p_cage', hx: 350, hy: 352, tx: 350, ty: 522, color: 'gold' },
    ],
    clusters: [
      { kind: 'lava', x: 122, y: 252, cols: 4, rows: 3, spacing: 16 },
      { kind: 'water', x: 242, y: 125, cols: 5, rows: 3, spacing: 16 },
      { kind: 'acid', x: 350, y: 132, cols: 5, rows: 3, spacing: 16 },
      { kind: 'lava', x: 325, y: 482, cols: 3, rows: 2, spacing: 16 },
    ],
    items: [{ kind: 'sword', x: 122, y: 122 }],
  },
  {
    id: 29,
    chapter: 3,
    title: '絕命 16 秒彈簧空投',
    subtitle: '火山倒數 16 秒！先用彈簧空投炸彈轟飛守衛，再引泉水鎮壓火山救出雙人質！',
    hint: '1. 先拔左上炸彈空投越過中牆炸掉雙守衛 → 2. 立刻拔右上泉水鎮壓火山岩漿 → 3. 開啟地面所有柵欄救出雙人質！',
    parTimeSec: 18,
    hero: { x: 82, y: 515 },
    hostages: [
      { x: 392, y: 515 },
      { x: 428, y: 515 },
    ],
    goblins: [
      { id: 'g1', x: 295, y: 515 },
      { id: 'g2', x: 340, y: 515 },
    ],
    timedPin: { pinId: 'p_volcano', fuseSec: 16 },
    walls: [
      { x1: 40, y1: 385, x2: 40, y2: 520 },
      { x1: 40, y1: 520, x2: 455, y2: 520 },
      { x1: 455, y1: 385, x2: 455, y2: 520 },
      { x1: 40, y1: 385, x2: 122, y2: 385 },
      { x1: 368, y1: 205, x2: 368, y2: 385 },
      { x1: 368, y1: 385, x2: 455, y2: 385 },
      // Bomb drop onto Spring
      { x1: 135, y1: 95, x2: 135, y2: 215 },
      { x1: 198, y1: 95, x2: 198, y2: 215 },
      // Ground Bunker Divider (open air above y=405 for clean catapult arc!)
      { x1: 232, y1: 405, x2: 232, y2: 430 },
      // Volcano + Water above Right Arena
      { x1: 268, y1: 48, x2: 268, y2: 145 },
      { x1: 345, y1: 48, x2: 345, y2: 145 },
      { x1: 360, y1: 48, x2: 360, y2: 145 },
      { x1: 448, y1: 48, x2: 448, y2: 145 },
      { x1: 448, y1: 145, x2: 368, y2: 205 },
    ],
    pins: [
      { id: 'p_bomb', hx: 112, hy: 210, tx: 204, ty: 210, color: 'cyan' },
      { id: 'p_volcano', hx: 245, hy: 145, tx: 350, ty: 145, color: 'crimson' },
      { id: 'p_water', hx: 468, hy: 145, tx: 356, ty: 145, color: 'cyan' },
      { id: 'p_hero', hx: 120, hy: 352, tx: 120, ty: 522, color: 'gold' },
      { id: 'p_mid', hx: 232, hy: 405, tx: 232, ty: 522, color: 'gold' },
      { id: 'p_cage', hx: 368, hy: 352, tx: 368, ty: 522, color: 'gold' },
    ],
    clusters: [
      { kind: 'lava', x: 306, y: 105, cols: 4, rows: 3, spacing: 16 },
      { kind: 'water', x: 404, y: 105, cols: 5, rows: 4, spacing: 16 },
    ],
    items: [{ kind: 'bomb', x: 166, y: 168 }],
    springs: [{ id: 'sp_cat', x: 168, y: 518, vx: 185, vy: -485 }],
  },
  {
    id: 30,
    chapter: 3,
    title: '傳說終章：IQ 300 終極救援',
    subtitle: '限時火山、排廢取劍、泉水鎮壓、魔王決戰、雙人質與皇家秘寶大團圓！',
    hint: '1. 左側拔藍色排廢栓排乾岩漿，再拔紅色斜栓清空通道，才降下聖劍 → 2. 右側立刻拔中央泉水鎮壓限時火山岩漿並降下黃金 → 3. 開中門斬殺魔王，再開右牢門救出雙人質！',
    parTimeSec: 26,
    hero: { x: 152, y: 515 },
    hostages: [
      { x: 405, y: 515 },
      { x: 435, y: 515 },
    ],
    goblins: [{ id: 'g_boss', x: 268, y: 515 }],
    timedPin: { pinId: 'p_lava2', fuseSec: 17 },
    walls: [
      { x1: 22, y1: 295, x2: 22, y2: 520 },
      { x1: 22, y1: 520, x2: 90, y2: 520 },
      { x1: 90, y1: 345, x2: 90, y2: 520 },
      { x1: 108, y1: 220, x2: 22, y2: 295 },
      { x1: 108, y1: 60, x2: 108, y2: 220 },
      { x1: 108, y1: 310, x2: 108, y2: 520 },
      { x1: 200, y1: 60, x2: 200, y2: 385 },
      { x1: 218, y1: 60, x2: 218, y2: 165 },
      { x1: 300, y1: 60, x2: 300, y2: 135 },
      { x1: 218, y1: 165, x2: 322, y2: 235 },
      { x1: 322, y1: 60, x2: 322, y2: 190 },
      { x1: 388, y1: 60, x2: 388, y2: 385 },
      { x1: 322, y1: 235, x2: 322, y2: 385 },
      { x1: 388, y1: 385, x2: 460, y2: 385 },
      { x1: 460, y1: 385, x2: 460, y2: 520 },
      { x1: 108, y1: 520, x2: 460, y2: 520 },
      { x1: 200, y1: 385, x2: 322, y2: 385 },
    ],
    pins: [
      { id: 'p_sword', hx: 80, hy: 155, tx: 204, ty: 155, color: 'gold' },
      { id: 'p_drain', hx: 94, hy: 192, tx: 108, ty: 314, color: 'cyan' },
      { id: 'p_lava1', hx: 220, hy: 272, tx: 104, ty: 312, color: 'crimson' },
      { id: 'p_water', hx: 312, hy: 45, tx: 312, ty: 232, color: 'cyan' },
      { id: 'p_gold', hx: 412, hy: 160, tx: 318, ty: 160, color: 'gold' },
      { id: 'p_lava2', hx: 412, hy: 315, tx: 318, ty: 315, color: 'crimson' },
      { id: 'p_boss_door', hx: 206, hy: 355, tx: 206, ty: 522, color: 'gold' },
      { id: 'p_hostage_door', hx: 384, hy: 355, tx: 384, ty: 522, color: 'gold' },
    ],
    clusters: [
      { kind: 'lava', x: 154, y: 252, cols: 4, rows: 3, spacing: 16 },
      { kind: 'water', x: 260, y: 118, cols: 5, rows: 4, spacing: 16 },
      { kind: 'gold', x: 355, y: 112, cols: 3, rows: 4, spacing: 16 },
      { kind: 'lava', x: 355, y: 275, cols: 3, rows: 3, spacing: 16 },
    ],
    items: [{ kind: 'sword', x: 154, y: 122 }],
  },
];

// Endless Procedural Pin Rescue Level Generator (Infinite verified variations via archetype + mirror + hazard scaling!)
const ENDLESS_ARCHETYPE_IDS = [3, 4, 5, 6, 7, 9, 10, 14, 16, 17, 19, 20, 22, 23, 25, 28, 29, 30];
const ENDLESS_ADJECTIVES = [
  '混沌鏡像',
  '深淵試煉',
  '煉金迴廊',
  '疾風救援',
  '紅魔要塞',
  '黑曜迷城',
  '強酸地窟',
  '幻影高塔',
];

export function generateEndlessPinLevel(floorNum: number, customSeed?: number): PinLevelDef {
  const seed = ((customSeed ?? floorNum) * 2654435761) >>> 0;
  const poolIdx = customSeed !== undefined ? seed % PIN_LEVELS.length : (floorNum - 1) % ENDLESS_ARCHETYPE_IDS.length;
  const templateId = customSeed !== undefined ? PIN_LEVELS[poolIdx].id : ENDLESS_ARCHETYPE_IDS[poolIdx];
  const base = PIN_LEVELS.find((l) => l.id === templateId) || PIN_LEVELS[0];
  const mirrored = ((seed >>> 3) & 1) === 1;
  const adj = ENDLESS_ADJECTIVES[seed % ENDLESS_ADJECTIVES.length];
  const bonusGold = ((seed >>> 5) & 1) === 1;

  const mx = (x: number) => (mirrored ? PIN_STAGE_W - x : x);

  const cloned: PinLevelDef = {
    ...structuredClone(base),
    id: 1000 + floorNum,
    title:
      customSeed !== undefined
        ? `🎲 隨機地牢變體 · ${adj}`
        : `無盡救援 第 ${floorNum} 層 · ${adj}`,
    subtitle:
      (mirrored ? `${base.subtitle}（鏡像變體地牢）` : base.subtitle) +
      (bonusGold ? ' · ✨ 額外黃金寶藏出沒！' : ''),
    hero: { x: mx(base.hero.x), y: base.hero.y },
    hostage: base.hostage ? { x: mx(base.hostage.x), y: base.hostage.y } : undefined,
    hostages: base.hostages?.map((h) => ({ x: mx(h.x), y: h.y })),
    goblins: base.goblins.map((g) => ({ ...g, x: mx(g.x) })),
    walls: base.walls.map((w) => ({ x1: mx(w.x1), y1: w.y1, x2: mx(w.x2), y2: w.y2 })),
    pins: base.pins.map((p) => ({ ...p, hx: mx(p.hx), tx: mx(p.tx) })),
    clusters: base.clusters.map((c) => ({ ...c, x: mx(c.x) })),
    items: base.items.map((it) => ({ ...it, x: mx(it.x) })),
    springs: base.springs?.map((sp) => ({
      ...sp,
      x: mx(sp.x),
      vx: mirrored ? -sp.vx : sp.vx,
    })),
    decorLabels: base.decorLabels?.map((d) => ({ ...d, x: mx(d.x) })),
  };

  // Randomly drop extra harmless gold coins near hero on 50% of runs for instant lucky surprise!
  if (bonusGold) {
    cloned.clusters.push({
      kind: 'gold',
      x: Math.max(90, Math.min(PIN_STAGE_W - 90, cloned.hero.x + (mirrored ? -22 : 22))),
      y: Math.max(90, cloned.hero.y - 46),
      cols: 3,
      rows: 2,
      spacing: 11,
    });
  }

  // On deeper Endless floors (>= 8), tighten timed volcano fuse slightly for extra adrenaline!
  if (cloned.timedPin && floorNum >= 8) {
    cloned.timedPin = {
      ...cloned.timedPin,
      fuseSec: Math.max(12, cloned.timedPin.fuseSec - Math.floor(floorNum / 12)),
    };
  }

  return cloned;
}
