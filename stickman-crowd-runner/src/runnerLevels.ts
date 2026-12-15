import {
  type RunnerLevelDef,
  type TrackEventDef,
  type GateDef,
  simulateRunnerBot,
} from './runnerEngine.ts';

const g = (
  z: number,
  left: GateDef,
  right: GateDef,
  oscillate?: { amp: number; speed: number; phase?: number }
): TrackEventDef => ({ kind: 'gate_pair', z, left, right, ...(oscillate ? { oscillate } : {}) });

const saw = (
  z: number,
  x: number,
  radius = 0.25,
  oscillate?: { amp: number; speed: number; phase?: number }
): TrackEventDef => ({ kind: 'saw', z, x, radius, ...(oscillate ? { oscillate } : {}) });

const pit = (z: number, zLen: number, xMin: number, xMax: number): TrackEventDef => ({
  kind: 'pit',
  z,
  zLen,
  xMin,
  xMax,
});

const barrel = (
  z: number,
  x: number,
  hp: number,
  rewardKind: 'squad' | 'firepower',
  rewardValue: number
): TrackEventDef => ({ kind: 'barrel', z, x, hp, rewardKind, rewardValue });

const squad = (z: number, x: number, width: number, count: number): TrackEventDef => ({
  kind: 'enemy_squad',
  z,
  x,
  width,
  count,
});

interface RawStage {
  id: number;
  chapter: 1 | 2 | 3;
  title: string;
  subtitle: string;
  startCount: number;
  speed: number;
  length: number;
  bossName: string;
  /** Boss HP as fraction of smart bot's arriving power (auto-calibrated for crisp challenge!) */
  bossRatio: number;
  events: TrackEventDef[];
}

const RAW_STAGES: RawStage[] = [
  // ===========================================================================
  // 第 1 章：算術閘門初體驗 (Stages 1 - 10)
  // ===========================================================================
  {
    id: 1,
    chapter: 1,
    title: '藍門倍增初體驗',
    subtitle: '左右滑動帶領火柴人穿越藍色算術門，避開紅門，衝垮終點紅魔！',
    startCount: 6,
    speed: 250,
    length: 2500,
    bossName: '哥布林隊長',
    bossRatio: 0.62,
    events: [
      g(550, { op: 'add', value: 12 }, { op: 'sub', value: 4 }),
      g(1150, { op: 'sub', value: 8 }, { op: 'mul', value: 2 }),
      g(1750, { op: 'add', value: 20 }, { op: 'div', value: 2 }),
      squad(2150, 0, 1.9, 14),
    ],
  },
  {
    id: 2,
    chapter: 1,
    title: '先加還是先乘？',
    subtitle: '兩邊都是藍門！當場心算「+18」和「×2」哪一邊能滾出更大軍團！',
    startCount: 10,
    speed: 255,
    length: 2650,
    bossName: '鐵甲守門員',
    bossRatio: 0.68,
    events: [
      g(550, { op: 'add', value: 18 }, { op: 'mul', value: 2 }), // 28 vs 20
      g(1150, { op: 'add', value: 15 }, { op: 'mul', value: 2 }), // 43 vs 56
      saw(1550, 0.35, 0.28),
      g(1950, { op: 'mul', value: 2 }, { op: 'add', value: 35 }), // 112 vs 91
      squad(2300, 0, 1.9, 25),
    ],
  },
  {
    id: 3,
    chapter: 1,
    title: '電鋸閃避實戰',
    subtitle: '橋面上出現高速旋轉電鋸！貼邊閃過鋸片再切入倍增門！',
    startCount: 8,
    speed: 260,
    length: 2800,
    bossName: '電鋸狂魔',
    bossRatio: 0.65,
    events: [
      g(500, { op: 'add', value: 14 }, { op: 'sub', value: 6 }),
      saw(950, -0.35, 0.28),
      g(1350, { op: 'div', value: 2 }, { op: 'mul', value: 2 }),
      saw(1750, 0.3, 0.28),
      g(2150, { op: 'add', value: 25 }, { op: 'sub', value: 15 }),
      squad(2480, 0, 1.9, 22),
    ],
  },
  {
    id: 4,
    chapter: 1,
    title: '紅軍伏擊戰',
    subtitle: '單側出現紅軍攔路小隊！可以繞道閃避，或直接用彈幕掃光他們！',
    startCount: 10,
    speed: 265,
    length: 2900,
    bossName: '紅軍千夫長',
    bossRatio: 0.56,
    events: [
      g(520, { op: 'mul', value: 2 }, { op: 'add', value: 5 }),
      squad(980, -0.56, 0.54, 12),
      g(1420, { op: 'add', value: 24 }, { op: 'sub', value: 10 }),
      squad(1860, 0.56, 0.54, 16),
      g(2280, { op: 'sub', value: 18 }, { op: 'mul', value: 2 }),
      squad(2600, 0, 1.9, 24),
    ],
  },
  {
    id: 5,
    chapter: 1,
    title: '雙重紅門陷阱',
    subtitle: '兩邊都是扣分紅門？挑損失比較小的那一邊止血求生！',
    startCount: 14,
    speed: 265,
    length: 2950,
    bossName: '算術詐欺師',
    bossRatio: 0.56,
    events: [
      g(520, { op: 'add', value: 22 }, { op: 'sub', value: 8 }),
      g(1020, { op: 'sub', value: 8 }, { op: 'div', value: 2 }), // 28 vs 18
      saw(1420, 0.0, 0.25),
      g(1820, { op: 'mul', value: 3 }, { op: 'add', value: 30 }),
      g(2320, { op: 'sub', value: 25 }, { op: 'div', value: 2 }), // 59 vs 42
      squad(2650, 0, 1.9, 14),
    ],
  },
  {
    id: 6,
    chapter: 1,
    title: '斷橋獨木行',
    subtitle: '橋面出現深淵斷裂！看清實心橋面提早換道，別把人潮送進無底洞！',
    startCount: 10,
    speed: 270,
    length: 3000,
    bossName: '深淵守橋王',
    bossRatio: 0.68,
    events: [
      g(480, { op: 'add', value: 16 }, { op: 'sub', value: 5 }),
      pit(880, 170, -0.05, 1.0),
      g(1420, { op: 'div', value: 2 }, { op: 'mul', value: 2 }),
      pit(1820, 170, -1.0, 0.05),
      g(2320, { op: 'add', value: 30 }, { op: 'sub', value: 20 }),
      squad(2680, 0, 1.9, 26),
    ],
  },
  {
    id: 7,
    chapter: 1,
    title: '擺盪電鋸廊',
    subtitle: '電鋸開始左右來回滑動！算準節奏從鋸片背後穿過去！',
    startCount: 12,
    speed: 270,
    length: 3050,
    bossName: '齒輪指揮官',
    bossRatio: 0.66,
    events: [
      g(500, { op: 'mul', value: 2 }, { op: 'add', value: 6 }),
      saw(1000, 0, 0.24, { amp: 0.58, speed: 2.3 }),
      g(1520, { op: 'sub', value: 12 }, { op: 'add', value: 24 }),
      saw(2000, 0, 0.24, { amp: 0.58, speed: 2.6, phase: 2.1 }),
      g(2450, { op: 'mul', value: 2 }, { op: 'add', value: 20 }),
      squad(2760, 0, 1.9, 32),
    ],
  },
  {
    id: 8,
    chapter: 1,
    title: '火力鐵桶初登場',
    subtitle: '對準前方金黃色鐵桶掃射，並即時閃開中段電鋸與斷橋！',
    startCount: 10,
    speed: 270,
    length: 3100,
    bossName: '重裝鐵桶怪',
    bossRatio: 0.74,
    events: [
      g(480, { op: 'add', value: 15 }, { op: 'sub', value: 6 }),
      barrel(1020, 0.48, 10, 'firepower', 1),
      pit(1280, 150, -1.0, -0.05),
      g(1620, { op: 'sub', value: 14 }, { op: 'mul', value: 2 }),
      barrel(2120, -0.48, 16, 'squad', 30),
      g(2550, { op: 'mul', value: 2 }, { op: 'add', value: 25 }),
      squad(2840, 0, 1.9, 38),
    ],
  },
  {
    id: 9,
    chapter: 1,
    title: '假廣告名場面',
    subtitle: '經典廣告考題重現！先選大加法、再衝三倍門，別犯廣告演員的低級錯！',
    startCount: 8,
    speed: 275,
    length: 3200,
    bossName: '廣告導演魔',
    bossRatio: 0.72,
    events: [
      g(500, { op: 'add', value: 20 }, { op: 'mul', value: 2 }), // 28 vs 16
      saw(950, 0.32, 0.26),
      g(1380, { op: 'add', value: 25 }, { op: 'mul', value: 2 }), // 53 vs 56
      pit(1780, 160, -1.0, -0.05),
      g(2240, { op: 'mul', value: 3 }, { op: 'add', value: 60 }), // 168 vs 116
      squad(2660, 0, 1.9, 42),
      g(2940, { op: 'add', value: 30 }, { op: 'sub', value: 40 }),
    ],
  },
  {
    id: 10,
    chapter: 1,
    title: '第一章終戰：紅魔巨漢',
    subtitle: '突破雙波紅軍與斷橋電鋸，率領百人軍團推倒第一章守關巨魔！',
    startCount: 12,
    speed: 280,
    length: 3350,
    bossName: '紅魔巨漢',
    bossRatio: 0.72,
    events: [
      g(480, { op: 'add', value: 18 }, { op: 'sub', value: 8 }),
      barrel(1020, 0.45, 12, 'firepower', 1),
      g(1480, { op: 'mul', value: 2 }, { op: 'add', value: 15 }),
      saw(1880, -0.32, 0.26),
      squad(2260, 0, 1.9, 32),
      g(2660, { op: 'div', value: 2 }, { op: 'mul', value: 3 }),
      pit(2960, 150, -0.05, 1.0),
    ],
  },

  // ===========================================================================
  // 第 2 章：射擊洗門與機關橋 (Stages 11 - 20)
  // ===========================================================================
  {
    id: 11,
    chapter: 2,
    title: '射擊洗白紅門！',
    subtitle: '帶準星的紅門可以被子彈射擊！提早對準它掃射，把紅門洗成超大藍門，輕鬆推倒魔王！',
    startCount: 14,
    speed: 270,
    length: 3200,
    bossName: '紅門煉金魔',
    bossRatio: 0.54,
    events: [
      g(680, { op: 'sub', value: 6, shootable: true, maxValue: 35, hitsPerTick: 1 }, { op: 'sub', value: 8 }),
      pit(1020, 145, -0.02, 1.0),
      g(1520, { op: 'sub', value: 8 }, { op: 'sub', value: 7, shootable: true, maxValue: 42, hitsPerTick: 1 }),
      saw(1920, 0.44, 0.25),
      g(2400, { op: 'mul', value: 2 }, { op: 'sub', value: 20 }),
      squad(2840, 0, 1.9, 30),
    ],
  },
  {
    id: 12,
    chapter: 2,
    title: '火力升級連射洗門',
    subtitle: '先切往右側打爆火力鐵桶拿到雙管雷射，再切回左側把紅門洗成神門！',
    startCount: 12,
    speed: 280,
    length: 3350,
    bossName: '雷射審判者',
    bossRatio: 0.76,
    events: [
      barrel(600, 0.48, 10, 'firepower', 1),
      pit(900, 150, -1.0, -0.02),
      g(1320, { op: 'sub', value: 12, shootable: true, maxValue: 48, hitsPerTick: 1 }, { op: 'sub', value: 18 }),
      saw(1760, -0.45, 0.28),
      g(2260, { op: 'mul', value: 2 }, { op: 'add', value: 18 }),
      barrel(2740, 0.48, 18, 'squad', 45),
      squad(3050, 0, 1.9, 48),
    ],
  },
  {
    id: 13,
    chapter: 2,
    title: '左右移動滑門',
    subtitle: '算術門的分界線會左右滑動！盯緊藍門位置臨場變換車道！',
    startCount: 14,
    speed: 280,
    length: 3350,
    bossName: '幻影操門師',
    bossRatio: 0.7,
    events: [
      g(600, { op: 'add', value: 22 }, { op: 'sub', value: 10 }, { amp: 0.4, speed: 2.0 }),
      saw(1100, 0.32, 0.26),
      g(1620, { op: 'sub', value: 15 }, { op: 'mul', value: 2 }, { amp: 0.42, speed: 2.3, phase: 1.4 }),
      pit(2080, 160, -1.0, -0.05),
      g(2600, { op: 'mul', value: 2 }, { op: 'div', value: 2 }, { amp: 0.38, speed: 2.2, phase: 2.6 }),
      squad(3000, 0, 1.9, 45),
    ],
  },
  {
    id: 14,
    chapter: 2,
    title: '雙桶搶射大賽',
    subtitle: '左右各有火力桶與兵力桶，算好距離先打火力再收割兵力！',
    startCount: 14,
    speed: 285,
    length: 3450,
    bossName: '軍火庫魔王',
    bossRatio: 0.72,
    events: [
      barrel(620, 0.45, 10, 'firepower', 1),
      g(1160, { op: 'add', value: 25 }, { op: 'sub', value: 12 }),
      barrel(1720, -0.45, 16, 'squad', 40),
      saw(2140, 0, 0.25, { amp: 0.52, speed: 2.4 }),
      g(2660, { op: 'mul', value: 2 }, { op: 'add', value: 30 }),
      squad(3100, 0, 1.9, 55),
    ],
  },
  {
    id: 15,
    chapter: 2,
    title: '斷橋鋸陣雙重關',
    subtitle: '斷橋接連電鋸，走位稍慢半拍就會損失慘重！',
    startCount: 15,
    speed: 285,
    length: 3450,
    bossName: '斷橋屠夫',
    bossRatio: 0.7,
    events: [
      g(520, { op: 'add', value: 20 }, { op: 'sub', value: 10 }),
      pit(940, 160, 0.0, 1.0),
      saw(1340, -0.35, 0.27),
      g(1820, { op: 'sub', value: 12, shootable: true, maxValue: 40, hitsPerTick: 1 }, { op: 'mul', value: 2 }),
      pit(2280, 160, -1.0, 0.0),
      g(2780, { op: 'mul', value: 2 }, { op: 'div', value: 2 }),
      squad(3150, 0, 1.9, 48),
    ],
  },
  {
    id: 16,
    chapter: 2,
    title: '紅軍雙線圍堵',
    subtitle: '先掃射火力桶並靈活閃過斷橋電鋸，遠距離把兩波紅軍打殘！',
    startCount: 16,
    speed: 285,
    length: 3500,
    bossName: '赤潮大將軍',
    bossRatio: 0.76,
    events: [
      barrel(560, 0.48, 10, 'firepower', 1),
      pit(860, 155, -1.0, -0.02),
      g(1220, { op: 'mul', value: 2 }, { op: 'add', value: 12 }),
      squad(1620, 0, 1.9, 28),
      saw(1860, -0.46, 0.28),
      g(2140, { op: 'add', value: 35 }, { op: 'sub', value: 18 }),
      squad(2540, 0, 1.9, 36),
      g(2980, { op: 'mul', value: 2 }, { op: 'add', value: 28 }),
    ],
  },
  {
    id: 17,
    chapter: 2,
    title: '洗門雙重奏',
    subtitle: '連續兩道射擊洗門＋閃電鋸！專心對準目標洗出 +55 神門！',
    startCount: 14,
    speed: 285,
    length: 3550,
    bossName: '雙門守衛神',
    bossRatio: 0.77,
    events: [
      barrel(540, -0.48, 10, 'firepower', 1),
      pit(860, 150, 0.02, 1.0),
      g(1320, { op: 'sub', value: 14 }, { op: 'sub', value: 10, shootable: true, maxValue: 52, hitsPerTick: 1 }),
      saw(1740, 0.45, 0.28),
      g(2420, { op: 'sub', value: 14, shootable: true, maxValue: 58, hitsPerTick: 1 }, { op: 'div', value: 2 }),
      pit(2740, 150, 0.02, 1.0),
      g(3060, { op: 'mul', value: 2 }, { op: 'add', value: 30 }),
      squad(3340, 0, 1.9, 50),
    ],
  },
  {
    id: 18,
    chapter: 2,
    title: '三管等離子進化',
    subtitle: '連破兩座錯位火力桶進化 Lv.3 三管等離子砲，閃過斷橋瞬間融化敵軍！',
    startCount: 15,
    speed: 290,
    length: 3600,
    bossName: '鋼鐵泰坦',
    bossRatio: 0.77,
    events: [
      barrel(560, 0.48, 10, 'firepower', 1),
      pit(860, 155, -1.0, -0.02),
      g(1200, { op: 'add', value: 25 }, { op: 'sub', value: 12 }),
      barrel(1680, 0.48, 16, 'firepower', 1),
      pit(1940, 150, -1.0, -0.02),
      squad(2240, 0, 1.9, 46),
      g(2660, { op: 'mul', value: 3 }, { op: 'add', value: 45 }),
      saw(3060, 0, 0.26, { amp: 0.55, speed: 2.5 }),
      squad(3360, 0, 1.9, 65),
    ],
  },
  {
    id: 19,
    chapter: 2,
    title: '極限算術考場',
    subtitle: '四道雙藍／雙紅算術門接踵而來，每道門都考驗你一秒心算力！',
    startCount: 16,
    speed: 290,
    length: 3600,
    bossName: '心算魔導師',
    bossRatio: 0.74,
    events: [
      g(550, { op: 'add', value: 24 }, { op: 'mul', value: 2 }), // 40 vs 32
      g(1120, { op: 'mul', value: 2 }, { op: 'add', value: 32 }), // 80 vs 72
      saw(1560, -0.35, 0.27),
      g(2020, { op: 'sub', value: 20 }, { op: 'div', value: 2 }), // 60 vs 40
      pit(2420, 160, 0.0, 1.0),
      g(2940, { op: 'mul', value: 3 }, { op: 'add', value: 95 }), // 180 vs 155
      squad(3300, 0, 1.9, 55),
    ],
  },
  {
    id: 20,
    chapter: 2,
    title: '第二章終戰：雙斧炎魔',
    subtitle: '火力升滿、紅門洗白、穿過擺盪電鋸，迎戰第二章終極 BOSS！',
    startCount: 16,
    speed: 295,
    length: 3750,
    bossName: '雙斧炎魔',
    bossRatio: 0.74,
    events: [
      barrel(580, -0.45, 10, 'firepower', 1),
      g(1220, { op: 'sub', value: 12, shootable: true, maxValue: 50, hitsPerTick: 1 }, { op: 'add', value: 18 }),
      saw(1680, 0, 0.25, { amp: 0.56, speed: 2.5 }),
      g(2180, { op: 'mul', value: 2 }, { op: 'div', value: 2 }, { amp: 0.35, speed: 2.0 }),
      barrel(2680, 0.45, 18, 'firepower', 1),
      squad(3100, 0, 1.9, 55),
      g(3450, { op: 'mul', value: 2 }, { op: 'add', value: 50 }),
    ],
  },

  // ===========================================================================
  // 第 3 章：千人軍團大決戰 (Stages 21 - 30)
  // ===========================================================================
  {
    id: 21,
    chapter: 3,
    title: '霓虹高速天橋',
    subtitle: '跑速全面提升！在高速衝刺中精準切入三倍門並閃過雙鋸！',
    startCount: 18,
    speed: 305,
    length: 3750,
    bossName: '霓虹巨神兵',
    bossRatio: 0.74,
    events: [
      g(550, { op: 'add', value: 28 }, { op: 'mul', value: 2 }),
      saw(1020, -0.35, 0.27),
      saw(1420, 0.35, 0.27),
      g(1900, { op: 'mul', value: 3 }, { op: 'add', value: 55 }),
      pit(2350, 170, -1.0, -0.02),
      g(2880, { op: 'mul', value: 2 }, { op: 'sub', value: 35 }),
      squad(3360, 0, 1.9, 75),
    ],
  },
  {
    id: 22,
    chapter: 3,
    title: '洗門狂潮',
    subtitle: '雙可射擊紅門＋斷橋電鋸！先拿三管火力再洗白神門才推得倒血色門神！',
    startCount: 16,
    speed: 305,
    length: 3850,
    bossName: '血色門神',
    bossRatio: 0.78,
    events: [
      barrel(540, -0.48, 10, 'firepower', 1),
      pit(860, 155, 0.02, 1.0),
      g(1320, { op: 'sub', value: 16 }, { op: 'sub', value: 12, shootable: true, maxValue: 58, hitsPerTick: 1 }),
      barrel(1780, -0.48, 16, 'firepower', 1),
      saw(2060, 0.45, 0.28),
      g(2520, { op: 'sub', value: 15, shootable: true, maxValue: 68, hitsPerTick: 1 }, { op: 'div', value: 2 }),
      pit(2840, 155, 0.02, 1.0),
      g(3160, { op: 'mul', value: 3 }, { op: 'add', value: 60 }),
      squad(3540, 0, 1.9, 85),
    ],
  },
  {
    id: 23,
    chapter: 3,
    title: '雙鋸夾擊地獄',
    subtitle: '左右擺盪電鋸＋斷橋連環出擊！保住主力再進最終倍增門！',
    startCount: 20,
    speed: 310,
    length: 3900,
    bossName: '電鋸魔帝',
    bossRatio: 0.72,
    events: [
      g(520, { op: 'add', value: 30 }, { op: 'sub', value: 15 }),
      saw(1000, 0, 0.24, { amp: 0.58, speed: 2.7 }),
      g(1520, { op: 'mul', value: 2 }, { op: 'add', value: 25 }),
      pit(1980, 175, 0.02, 1.0),
      saw(2440, 0, 0.24, { amp: 0.58, speed: 2.9, phase: 1.8 }),
      g(2980, { op: 'mul', value: 3 }, { op: 'div', value: 2 }),
      squad(3480, 0, 1.9, 90),
    ],
  },
  {
    id: 24,
    chapter: 3,
    title: '紅軍大軍團硬碰硬',
    subtitle: '重裝紅軍＋斷橋鋸陣！務必左右切線打爆雙火力桶再衝 ×3 門！',
    startCount: 20,
    speed: 310,
    length: 3950,
    bossName: '赤紅大元帥',
    bossRatio: 0.77,
    events: [
      barrel(540, 0.48, 10, 'firepower', 1),
      pit(820, 155, -1.0, -0.02),
      g(1140, { op: 'add', value: 35 }, { op: 'sub', value: 15 }),
      squad(1560, 0, 1.9, 34),
      barrel(2020, 0.48, 16, 'firepower', 1),
      saw(2280, -0.46, 0.28),
      g(2580, { op: 'mul', value: 3 }, { op: 'add', value: 45 }),
      squad(3020, 0, 1.9, 68),
      g(3460, { op: 'mul', value: 2 }, { op: 'add', value: 50 }),
    ],
  },
  {
    id: 25,
    chapter: 3,
    title: '滑門心算風暴',
    subtitle: '四座移動滑門＋斷橋雙鋸，臨場心算同時走位閃避！',
    startCount: 22,
    speed: 305,
    length: 3950,
    bossName: '時空魔術師',
    bossRatio: 0.62,
    events: [
      g(600, { op: 'add', value: 32 }, { op: 'mul', value: 2 }, { amp: 0.34, speed: 2.0 }),
      pit(1020, 150, -1.0, -0.02),
      saw(1380, 0.46, 0.24),
      g(1760, { op: 'mul', value: 2 }, { op: 'sub', value: 22 }, { amp: 0.36, speed: 2.2, phase: 1.2 }),
      barrel(2240, 0.48, 12, 'squad', 55),
      pit(2540, 150, -1.0, -0.02),
      g(2940, { op: 'div', value: 2 }, { op: 'mul', value: 3 }, { amp: 0.36, speed: 2.1, phase: 2.5 }),
      squad(3440, 0, 1.9, 80),
    ],
  },
  {
    id: 26,
    chapter: 3,
    title: '千人海嘯計畫',
    subtitle: '連衝三道倍增神門，把火柴人軍團擴編突破 500 人大關！',
    startCount: 18,
    speed: 310,
    length: 4000,
    bossName: '深淵巨像',
    bossRatio: 0.62,
    events: [
      g(540, { op: 'add', value: 32 }, { op: 'sub', value: 10 }),
      g(1120, { op: 'mul', value: 2 }, { op: 'add', value: 35 }),
      saw(1600, -0.38, 0.23),
      g(2120, { op: 'mul', value: 3 }, { op: 'add', value: 90 }),
      pit(2600, 160, -1.0, -0.14),
      g(3160, { op: 'mul', value: 2 }, { op: 'sub', value: 80 }),
      squad(3620, 0, 1.9, 115),
    ],
  },
  {
    id: 27,
    chapter: 3,
    title: '斷橋鐵桶特快車',
    subtitle: '邊躲左右斷橋邊點射雙鐵桶，毫釐不差掌控整條高架橋！',
    startCount: 20,
    speed: 310,
    length: 4050,
    bossName: '高架橋暴君',
    bossRatio: 0.62,
    events: [
      barrel(580, -0.48, 9, 'firepower', 1),
      pit(980, 150, 0.02, 1.0),
      g(1520, { op: 'mul', value: 2 }, { op: 'add', value: 20 }),
      barrel(2060, 0.48, 12, 'squad', 65),
      pit(2480, 150, -1.0, -0.02),
      g(3040, { op: 'mul', value: 3 }, { op: 'div', value: 2 }),
      squad(3580, 0, 1.9, 95),
    ],
  },
  {
    id: 28,
    chapter: 3,
    title: '等離子洗門地獄',
    subtitle: '錯位雙火力桶＋斷橋＋洗白紅門！閃鋸拿滿火力才能擊穿虛空審判神！',
    startCount: 22,
    speed: 315,
    length: 4100,
    bossName: '虛空審判神',
    bossRatio: 0.62,
    events: [
      barrel(540, 0.48, 9, 'firepower', 1),
      pit(880, 140, -1.0, -0.04),
      g(1360, { op: 'sub', value: 9, shootable: true, maxValue: 68, hitsPerTick: 1 }, { op: 'sub', value: 18 }),
      barrel(1840, 0.48, 13, 'firepower', 1),
      saw(2260, 0, 0.23, { amp: 0.54, speed: 2.5 }),
      g(2820, { op: 'mul', value: 3 }, { op: 'add', value: 70 }),
      saw(3160, -0.46, 0.24),
      squad(3440, 0, 1.9, 82),
      g(3780, { op: 'mul', value: 2 }, { op: 'div', value: 2 }),
    ],
  },
  {
    id: 29,
    chapter: 3,
    title: '魔王城前哨總攻',
    subtitle: '所有機關全數壓境！電鋸、斷橋、滑門、紅軍齊發，殺出一條血路！',
    startCount: 24,
    speed: 320,
    length: 4200,
    bossName: '末日雙頭魔',
    bossRatio: 0.75,
    events: [
      barrel(560, 0.45, 10, 'firepower', 1),
      g(1140, { op: 'add', value: 40 }, { op: 'mul', value: 2 }),
      saw(1600, -0.35, 0.27),
      g(2120, { op: 'mul', value: 2 }, { op: 'sub', value: 25 }, { amp: 0.36, speed: 2.3 }),
      pit(2580, 175, -0.02, 1.0),
      squad(3060, 0, 1.9, 95),
      g(3580, { op: 'mul', value: 3 }, { op: 'add', value: 90 }),
      saw(3920, 0.35, 0.26),
    ],
  },
  {
    id: 30,
    chapter: 3,
    title: '終極決戰：千人軍團斬魔神',
    subtitle: '全軍突擊！火力 Lv.3 ＋ 射擊洗門 ＋ 連續三倍擴編，率領千人大軍推翻紅魔大帝！',
    startCount: 25,
    speed: 325,
    length: 4350,
    bossName: '終極紅魔大帝',
    bossRatio: 0.76,
    events: [
      barrel(550, -0.45, 10, 'firepower', 1),
      g(1220, { op: 'sub', value: 14, shootable: true, maxValue: 70, hitsPerTick: 1 }, { op: 'add', value: 25 }),
      barrel(1760, 0.45, 16, 'firepower', 1),
      saw(2180, 0, 0.24, { amp: 0.56, speed: 2.8 }),
      g(2720, { op: 'mul', value: 3 }, { op: 'div', value: 2 }),
      pit(3160, 175, -1.0, -0.02),
      squad(3620, 0, 1.9, 130),
      g(4020, { op: 'mul', value: 3 }, { op: 'add', value: 120 }),
    ],
  },
];

function calibrateLevel(raw: RawStage): RunnerLevelDef {
  // First simulate with bossHp = 1 to measure exact arriving army power of a smart player!
  const probe: RunnerLevelDef = {
    id: raw.id,
    chapter: raw.chapter,
    title: raw.title,
    subtitle: raw.subtitle,
    startCount: raw.startCount,
    speed: raw.speed,
    length: raw.length,
    bossHp: 1,
    bossName: raw.bossName,
    star3Remain: 1,
    star2Remain: 1,
    events: raw.events,
  };
  const sim = simulateRunnerBot(probe, 'smart');
  const effectivePower = Math.max(15, Math.round(sim.crowd * (1 + (sim.firepower - 1) * 0.32)));
  // Multi-route friendly calibration: allows 2–3 distinct gate/barrel strategies to clear, while optimal path earns 3 stars!
  const chapterBoost = raw.chapter === 3 ? 0.03 : raw.chapter === 2 ? 0.01 : -0.04;
  const tunedRatio = Math.max(0.48, Math.min(0.8, raw.bossRatio + chapterBoost));
  const bossHp = Math.max(10, Math.round((effectivePower * tunedRatio) / 5) * 5);
  const expectedRemain = Math.max(4, Math.round(sim.crowd - bossHp / (1 + (sim.firepower - 1) * 0.32)));
  const star3Remain = Math.max(3, Math.round(expectedRemain * 0.68));
  const star2Remain = Math.max(2, Math.round(expectedRemain * 0.35));

  return {
    ...probe,
    bossHp,
    star3Remain,
    star2Remain,
  };
}

// Golden First 5 Fast-Paced Reorder: S02 Saw Dodge, S03 Shootable Red Gate, S04 Broken Bridge, S05 Weapon Barrel + Shootable Gates!
const RUNNER_GOLDEN_ORDER = [
  1, 3, 11, 6, 12, 2, 4, 5, 8, 10,
  13, 14, 7, 15, 9, 16, 17, 18, 19, 20,
  21, 22, 23, 24, 25, 26, 27, 28, 29, 30,
];
const _runnerByOrigId = new Map(RAW_STAGES.map((s) => [s.id, s]));
export const RUNNER_LEVELS: RunnerLevelDef[] = RUNNER_GOLDEN_ORDER.map((origId, idx) =>
  calibrateLevel({
    ..._runnerByOrigId.get(origId)!,
    id: idx + 1,
    chapter: (idx < 10 ? 1 : idx < 20 ? 2 : 3) as 1 | 2 | 3,
  })
);

// =============================================================================
// Procedural Endless Crowd Runner Generator (Auto-calibrated!)
// =============================================================================

export function generateEndlessRunnerLevel(stageNum: number): RunnerLevelDef {
  const f = Math.max(1, stageNum);
  for (let attempt = 0; attempt < 25; attempt++) {
    let s = ((f * 2654435761 + attempt * 40503) ^ 0x85ebca6b) >>> 0 || 1;
    const rand = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const speed = Math.min(340, 265 + f * 6);
    const segments = Math.min(9, 5 + Math.floor(f / 2));
    const events: TrackEventDef[] = [];
    let curZ = 540;

    for (let i = 0; i < segments; i++) {
      const roll = rand();
      if (i === 0 && f >= 2 && roll < 0.55) {
        events.push(barrel(curZ, rand() < 0.5 ? -0.45 : 0.45, 10, 'firepower', 1));
        curZ += 520;
        continue;
      }

      if (i % 2 === 0 || roll < 0.52) {
        const leftGood = rand() < 0.5;
        const isMul = i >= 2 && rand() < 0.55;
        const shootRed = f >= 2 && !isMul && rand() < 0.45;
        const goodGate: GateDef = isMul
          ? { op: 'mul', value: rand() < 0.35 && f >= 4 ? 3 : 2 }
          : { op: 'add', value: Math.round(14 + f * 3 + rand() * 14) };
        const badGate: GateDef = shootRed
          ? { op: 'sub', value: Math.round(10 + f), shootable: true, maxValue: 40 + f * 3, hitsPerTick: 1 }
          : rand() < 0.45
            ? { op: 'div', value: 2 }
            : { op: 'sub', value: Math.round(10 + f * 2 + rand() * 10) };

        const osc =
          f >= 3 && rand() < 0.35
            ? { amp: 0.36, speed: 2.0 + rand() * 0.6, phase: rand() * 6 }
            : undefined;
        events.push(g(curZ, leftGood ? goodGate : badGate, leftGood ? badGate : goodGate, osc));
        curZ += shootRed ? 620 : 520;
      } else if (roll < 0.74) {
        if (rand() < 0.6) {
          const osc =
            f >= 3 && rand() < 0.5 ? { amp: 0.55, speed: 2.3 + rand() * 0.6, phase: rand() * 6 } : undefined;
          events.push(saw(curZ, osc ? 0 : rand() < 0.5 ? -0.35 : 0.35, 0.25, osc));
        } else {
          const leftPit = rand() < 0.5;
          events.push(pit(curZ, 165, leftPit ? -1.0 : 0.0, leftPit ? 0.0 : 1.0));
        }
        curZ += 460;
      } else if (roll < 0.88) {
        events.push(
          barrel(
            curZ,
            rand() < 0.5 ? -0.45 : 0.45,
            12 + Math.min(10, f),
            rand() < 0.35 ? 'firepower' : 'squad',
            rand() < 0.35 ? 1 : Math.round(25 + f * 4)
          )
        );
        curZ += 500;
      } else {
        events.push(squad(curZ, 0, 1.9, Math.round(14 + f * 4)));
        curZ += 480;
      }
    }

    events.push(
      g(
        curZ,
        rand() < 0.5 ? { op: 'mul', value: 2 } : { op: 'add', value: 25 + f * 4 },
        rand() < 0.5 ? { op: 'sub', value: 15 + f * 2 } : { op: 'mul', value: 2 }
      )
    );
    const length = curZ + 460;

    const candidate = calibrateLevel({
      id: 5000 + f,
      chapter: 3,
      title: `無盡跑酷 第 ${f} 關`,
      subtitle: '高速算術閘門、射擊洗紅門與隨機機關，挑戰你的最高人潮紀錄！',
      startCount: 10 + Math.min(18, f * 2),
      speed,
      length,
      bossName: `第 ${f} 關紅魔暴君`,
      bossRatio: Math.min(0.78, 0.66 + f * 0.012),
      events,
    });
    const check = simulateRunnerBot(candidate, 'smart');
    if (check.won && check.stars === 3 && candidate.bossHp >= 25) return candidate;
  }
  return RUNNER_LEVELS[(f - 1) % RUNNER_LEVELS.length];
}
