import {
  type DrawLevelDef,
  simulateLevelHeadless,
  isPointDrawable,
  isSegmentDrawable,
  resampleStroke,
  STROKE_STEP,
} from './drawEngine.ts';

// Helper to build clean smooth arch/dome hint strokes
function dome(cx: number, bottomY: number, rx: number, ry: number, steps = 14): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const ang = Math.PI - (i / steps) * Math.PI;
    pts.push([Math.round(cx + Math.cos(ang) * rx), Math.round(bottomY - Math.sin(ang) * ry)]);
  }
  return pts;
}

// Closed capsule ring around (cx, cy) — ideal for wrapping stickmen on narrow pillars or cliffs
function ring(cx: number, cy: number, rx: number, ry: number, steps = 18): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const ang = -Math.PI * 0.5 + (i / steps) * Math.PI * 2;
    pts.push([Math.round(cx + Math.cos(ang) * rx), Math.round(cy + Math.sin(ang) * ry)]);
  }
  return pts;
}

const RAW_DRAW_LEVELS: DrawLevelDef[] = [
  // ===========================================================================
  // 第 1 章：蜂巢與岩漿初遇篇 (Stages 1 - 10)
  // ===========================================================================
  {
    id: 1,
    chapter: 1,
    title: '初遇殺人蜂',
    subtitle: '一筆畫出堅固的防護罩把火柴人蓋起來，撐過 5 秒不被蜂群叮到！',
    maxInk: 480,
    star3Ink: 240,
    star2Ink: 340,
    surviveSec: 5.0,
    stickmen: [{ x: 380, y: 404 }],
    blocks: [{ x: 380, y: 460, w: 680, h: 72, kind: 'stone' }],
    hives: [{ x: 380, y: 110, count: 10, beeSpeed: 245 }],
    hintStroke: [
      [310, 412],
      ...dome(380, 408, 68, 72, 12),
      [450, 412],
    ],
  },
  {
    id: 2,
    chapter: 1,
    title: '左右蜂巢夾擊',
    subtitle: '兩座蜂巢從左右兩側同時俯衝，千萬別在底部留縫隙！',
    maxInk: 480,
    star3Ink: 245,
    star2Ink: 350,
    surviveSec: 5.0,
    stickmen: [{ x: 380, y: 404 }],
    blocks: [{ x: 380, y: 460, w: 680, h: 72, kind: 'stone' }],
    hives: [
      { x: 140, y: 150, count: 7, beeSpeed: 250 },
      { x: 620, y: 150, count: 7, beeSpeed: 250 },
    ],
    hintStroke: [
      [312, 414],
      ...dome(380, 410, 68, 74, 12),
      [448, 414],
    ],
  },
  {
    id: 3,
    chapter: 1,
    title: '懸崖邊的危機',
    subtitle: '右邊就是滾燙岩漿！畫出夠穩的護罩，別被蜜蜂撞下懸崖！',
    maxInk: 500,
    star3Ink: 270,
    star2Ink: 375,
    surviveSec: 5.0,
    stickmen: [{ x: 310, y: 374 }],
    blocks: [{ x: 215, y: 445, w: 350, h: 106, kind: 'stone' }],
    lava: [{ x: 390, y: 454, w: 370, h: 56 }],
    hives: [{ x: 120, y: 145, count: 12, beeSpeed: 255 }],
    hintStroke: [
      [246, 382],
      ...dome(310, 380, 64, 68, 12),
      [376, 378],
      [406, 382],
      [406, 438],
    ],
  },
  {
    id: 4,
    chapter: 1,
    title: '岩漿孤島',
    subtitle: '火柴人被困在岩漿海中央的小石柱上！畫出跨岸拱橋或鎖緊底座！',
    maxInk: 560,
    star3Ink: 330,
    star2Ink: 440,
    surviveSec: 5.0,
    stickmen: [{ x: 380, y: 364 }],
    blocks: [
      { x: 100, y: 445, w: 200, h: 110, kind: 'stone' },
      { x: 380, y: 432, w: 76, h: 100, kind: 'stone' },
      { x: 660, y: 445, w: 200, h: 110, kind: 'stone' },
    ],
    lava: [
      { x: 200, y: 458, w: 142, h: 52 },
      { x: 418, y: 458, w: 142, h: 52 },
    ],
    hives: [{ x: 380, y: 105, count: 14, beeSpeed: 265 }],
    hintStroke: [
      [328, 434],
      [328, 368],
      ...dome(380, 368, 52, 68, 12),
      [432, 368],
      [432, 434],
    ],
  },
  {
    id: 5,
    chapter: 1,
    title: '石坑封蓋術',
    subtitle: '省墨秘訣！利用現成的地形石牆，只畫一塊屋頂就能擋住全部蜜蜂！',
    maxInk: 400,
    star3Ink: 185,
    star2Ink: 270,
    surviveSec: 5.0,
    stickmen: [{ x: 380, y: 398 }],
    blocks: [
      { x: 380, y: 458, w: 300, h: 82, kind: 'stone' },
      { x: 265, y: 370, w: 70, h: 140, kind: 'stone' },
      { x: 495, y: 370, w: 70, h: 140, kind: 'stone' },
    ],
    lava: [
      { x: 0, y: 458, w: 230, h: 52 },
      { x: 530, y: 458, w: 230, h: 52 },
    ],
    hives: [
      { x: 220, y: 115, count: 7, beeSpeed: 260 },
      { x: 540, y: 115, count: 7, beeSpeed: 260 },
    ],
    hintStroke: [
      [255, 290],
      [380, 286],
      [505, 290],
    ],
  },
  {
    id: 6,
    chapter: 1,
    title: '釘子吊掛初體驗',
    subtitle: '把墨水線繞過半空中的鐵釘，把保護罩牢牢掛住不被吹翻！',
    maxInk: 560,
    star3Ink: 320,
    star2Ink: 430,
    surviveSec: 5.0,
    stickmen: [{ x: 380, y: 374 }],
    blocks: [{ x: 380, y: 438, w: 180, h: 92, kind: 'stone' }],
    pegs: [{ x: 380, y: 268, r: 10 }],
    lava: [
      { x: 0, y: 458, w: 290, h: 52 },
      { x: 470, y: 458, w: 290, h: 52 },
    ],
    hives: [
      { x: 140, y: 165, count: 8, beeSpeed: 260 },
      { x: 620, y: 165, count: 8, beeSpeed: 260 },
    ],
    hintStroke: [
      [318, 382],
      [318, 326],
      [356, 268],
      [362, 248],
      [380, 242],
      [398, 248],
      [404, 268],
      [442, 326],
      [442, 382],
    ],
  },
  {
    id: 7,
    chapter: 1,
    title: '尖刺洞窟求生',
    subtitle: '兩側牆壁佈滿尖刺！畫出剛好卡在地面與洞壁之間的穩固罩子！',
    maxInk: 500,
    star3Ink: 260,
    star2Ink: 365,
    surviveSec: 5.0,
    stickmen: [{ x: 380, y: 400 }],
    blocks: [
      { x: 380, y: 458, w: 460, h: 78, kind: 'stone' },
      { x: 160, y: 300, w: 48, h: 260, kind: 'stone' },
      { x: 600, y: 300, w: 48, h: 260, kind: 'stone' },
    ],
    spikes: [
      { x: 184, y: 320, w: 20, h: 98, dir: 'right' },
      { x: 556, y: 320, w: 20, h: 98, dir: 'left' },
    ],
    hives: [{ x: 380, y: 110, count: 14, beeSpeed: 265 }],
    hintStroke: [
      [312, 410],
      ...dome(380, 408, 68, 74, 12),
      [448, 410],
    ],
  },
  {
    id: 8,
    chapter: 1,
    title: '冰坡急煞車',
    subtitle: '火柴人站在光滑的斜冰坡上，快滑進岩漿了！一筆擋滑又防蜂！',
    maxInk: 560,
    star3Ink: 320,
    star2Ink: 465,
    surviveSec: 5.0,
    stickmen: [{ x: 255, y: 274 }],
    blocks: [
      { x: 255, y: 342, w: 300, h: 28, angle: 0.24, kind: 'ice' },
      { x: 100, y: 430, w: 120, h: 160, kind: 'stone' },
    ],
    pegs: [{ x: 215, y: 225, r: 9 }],
    lava: [{ x: 380, y: 456, w: 380, h: 54 }],
    hives: [{ x: 560, y: 130, count: 10, beeSpeed: 255 }],
    hintStroke: [
      [212, 248],
      [192, 234],
      [190, 210],
      [212, 196],
      [286, 224],
      [318, 286],
      [308, 326],
      [194, 298],
      [194, 240],
    ],
  },
  {
    id: 9,
    chapter: 1,
    title: '高低階梯防線',
    subtitle: '蜂群＋頭頂空投炸彈雙重夾擊！利用左右高台架斜橋把炸彈導走，地上小罩會被炸飛！',
    maxInk: 380,
    star3Ink: 260,
    star2Ink: 320,
    surviveSec: 5.0,
    stickmen: [{ x: 390, y: 394 }],
    blocks: [
      { x: 195, y: 410, w: 220, h: 160, kind: 'stone' },
      { x: 390, y: 454, w: 210, h: 82, kind: 'stone' },
      { x: 590, y: 395, w: 210, h: 190, kind: 'stone' },
    ],
    bombs: [{ x: 390, y: 115, r: 16, vx: -22, fuse: 2.2, blastRadius: 86 }],
    hives: [
      { x: 160, y: 145, count: 8, beeSpeed: 260 },
      { x: 590, y: 115, count: 8, beeSpeed: 260 },
    ],
    hintStroke: [
      [274, 316],
      [390, 286],
      [512, 284],
    ],
  },
  {
    id: 10,
    chapter: 1,
    title: '第一章試煉：蜂王大軍',
    subtitle: '狂風＋22 隻殺人蜂雙側總攻！一定要把護罩兩腳夾緊石島側壁才不會被吹飛！',
    maxInk: 580,
    star3Ink: 340,
    star2Ink: 450,
    surviveSec: 5.0,
    stickmen: [{ x: 380, y: 368 }],
    blocks: [{ x: 380, y: 432, w: 80, h: 92, kind: 'stone' }],
    lava: [
      { x: 0, y: 456, w: 340, h: 54 },
      { x: 420, y: 456, w: 340, h: 54 },
    ],
    fans: [{ x: 80, y: 240, w: 600, h: 180, fx: 520, fy: 0 }],
    hives: [
      { x: 120, y: 340, count: 11, beeSpeed: 275 },
      { x: 640, y: 340, count: 11, beeSpeed: 275 },
    ],
    hintStroke: [
      [326, 434],
      [326, 370],
      ...dome(380, 368, 54, 72, 14),
      [434, 370],
      [434, 434],
    ],
  },

  // ===========================================================================
  // 第 2 章：滾石、尖刺與強風篇 (Stages 11 - 20，機關交錯不連重複)
  // ===========================================================================
  {
    id: 11,
    chapter: 2,
    title: '滾石斜坡導流',
    subtitle: '巨石衝向滑冰台、右方就是岩漿！把擋牆下緣卡進斜坡底溝，別畫普通小罩子！',
    maxInk: 480,
    star3Ink: 250,
    star2Ink: 350,
    surviveSec: 5.0,
    stickmen: [{ x: 500, y: 404 }],
    blocks: [
      { x: 195, y: 360, w: 300, h: 28, angle: 0.26, kind: 'stone' },
      { x: 465, y: 462, w: 230, h: 74, kind: 'ice' },
    ],
    pegs: [{ x: 430, y: 330, r: 10 }],
    lava: [{ x: 580, y: 458, w: 180, h: 52 }],
    boulders: [{ x: 90, y: 265, r: 30, vx: 135 }],
    hintStroke: [
      [404, 415],
      [404, 326],
      [410, 308],
      [430, 304],
      [454, 314],
      [554, 336],
      [564, 415],
    ],
  },
  {
    id: 12,
    chapter: 2,
    title: '強風吹拂峭壁',
    subtitle: '左方強力風扇狂吹！如果只畫一般罩子會被吹進右方岩漿，快勾住鐵釘！',
    maxInk: 560,
    star3Ink: 310,
    star2Ink: 430,
    surviveSec: 5.0,
    stickmen: [{ x: 330, y: 374 }],
    blocks: [{ x: 250, y: 446, w: 420, h: 108, kind: 'stone' }],
    pegs: [{ x: 220, y: 325, r: 10 }],
    lava: [{ x: 460, y: 456, w: 300, h: 54 }],
    fans: [{ x: 20, y: 220, w: 460, h: 200, fx: 540, fy: 0 }],
    hives: [{ x: 520, y: 120, count: 10, beeSpeed: 255 }],
    hintStroke: [
      [194, 382],
      [194, 314],
      [210, 298],
      [234, 298],
      [396, 312],
      [406, 382],
    ],
  },
  {
    id: 13,
    chapter: 2,
    title: '雙人質一筆同救',
    subtitle: '火柴人勇者與粉紅人質站在一起！用一條大穹頂把兩人一次保住！',
    maxInk: 560,
    star3Ink: 310,
    star2Ink: 430,
    surviveSec: 5.0,
    stickmen: [
      { x: 325, y: 404 },
      { x: 435, y: 404, isHostage: true },
    ],
    blocks: [{ x: 380, y: 462, w: 680, h: 74, kind: 'stone' }],
    hives: [
      { x: 180, y: 115, count: 8, beeSpeed: 260 },
      { x: 580, y: 115, count: 8, beeSpeed: 260 },
    ],
    hintStroke: [
      [256, 415],
      [268, 336],
      [380, 318],
      [492, 336],
      [504, 415],
    ],
  },
  {
    id: 14,
    chapter: 2,
    title: '天降雙巨岩',
    subtitle: '雙巨岩＋定時炸彈正從正上方墜落！借兩根石柱架出高空「∧」字形導流屋頂！',
    maxInk: 460,
    star3Ink: 280,
    star2Ink: 360,
    surviveSec: 5.0,
    stickmen: [{ x: 380, y: 404 }],
    blocks: [
      { x: 380, y: 462, w: 680, h: 74, kind: 'stone' },
      { x: 255, y: 365, w: 54, h: 120, kind: 'stone' },
      { x: 505, y: 365, w: 54, h: 120, kind: 'stone' },
    ],
    bombs: [{ x: 380, y: 135, r: 16, vx: 18, fuse: 2.2, blastRadius: 88 }],
    boulders: [
      { x: 350, y: 95, r: 28, delay: 0.1 },
      { x: 410, y: 65, r: 28, delay: 0.5 },
    ],
    hintStroke: [
      [245, 294],
      [380, 218],
      [515, 294],
    ],
  },
  {
    id: 15,
    chapter: 2,
    title: '雙釘懸空避風港',
    subtitle: '上升強風與側風交錯！同時勾住兩顆鐵釘把火柴人穩穩護在石台上！',
    maxInk: 560,
    star3Ink: 310,
    star2Ink: 530,
    surviveSec: 5.0,
    stickmen: [{ x: 380, y: 374 }],
    blocks: [{ x: 380, y: 444, w: 126, h: 106, kind: 'stone' }],
    pegs: [
      { x: 295, y: 310, r: 10 },
      { x: 465, y: 310, r: 10 },
    ],
    lava: [
      { x: 0, y: 458, w: 317, h: 52 },
      { x: 443, y: 458, w: 317, h: 52 },
    ],
    fans: [{ x: 40, y: 230, w: 680, h: 180, fx: 680, fy: -150 }],
    hives: [{ x: 380, y: 105, count: 14, beeSpeed: 270 }],
    hintStroke: [
      [304, 434],
      [304, 382],
      [270, 312],
      [280, 290],
      [300, 284],
      [460, 284],
      [480, 290],
      [490, 312],
      [456, 382],
      [456, 434],
    ],
  },
  {
    id: 16,
    chapter: 2,
    title: '巨石與蜂群夾殺',
    subtitle: '滑冰地面遇上左衝巨石＋右襲蜂群！務必勾住左上方鐵釘固定防線！',
    maxInk: 560,
    star3Ink: 330,
    star2Ink: 440,
    surviveSec: 5.0,
    stickmen: [{ x: 420, y: 404 }],
    blocks: [
      { x: 380, y: 462, w: 420, h: 74, kind: 'ice' },
      { x: 165, y: 245, w: 230, h: 26, angle: 0.36, kind: 'stone' },
    ],
    pegs: [{ x: 345, y: 328, r: 10 }],
    lava: [{ x: 590, y: 458, w: 170, h: 52 }],
    fans: [{ x: 240, y: 330, w: 350, h: 100, fx: 460, fy: 0 }],
    boulders: [{ x: 85, y: 140, r: 28, vx: 110 }],
    hives: [{ x: 635, y: 130, count: 12, beeSpeed: 260 }],
    hintStroke: [
      [320, 415],
      [322, 318],
      [345, 304],
      [475, 324],
      [500, 415],
    ],
  },
  {
    id: 17,
    chapter: 2,
    title: '隔岸雙人質',
    subtitle: '兩人被岩漿河隔在兩岸！一筆畫出跨河連體雙屋頂，誰也不能放棄！',
    maxInk: 740,
    star3Ink: 520,
    star2Ink: 715,
    surviveSec: 5.0,
    stickmen: [
      { x: 215, y: 384 },
      { x: 545, y: 384, isHostage: true },
    ],
    blocks: [
      { x: 165, y: 452, w: 250, h: 100, kind: 'stone' },
      { x: 595, y: 452, w: 250, h: 100, kind: 'stone' },
    ],
    lava: [{ x: 290, y: 458, w: 180, h: 52 }],
    hives: [
      { x: 215, y: 115, count: 8, beeSpeed: 260 },
      { x: 545, y: 115, count: 8, beeSpeed: 260 },
    ],
    hintStroke: [
      [148, 392],
      [158, 326],
      [272, 326],
      [282, 392],
      [478, 392],
      [488, 326],
      [602, 326],
      [612, 392],
    ],
  },
  {
    id: 18,
    chapter: 2,
    title: '雙尖刺夾道滾石',
    subtitle: '左右石壁佈滿尖刺＋頭頂落石炸彈！借左右高牆架出峽谷天頂，把所有危機擋在上方！',
    maxInk: 520,
    star3Ink: 430,
    star2Ink: 475,
    surviveSec: 5.0,
    stickmen: [{ x: 380, y: 404 }],
    blocks: [
      { x: 380, y: 462, w: 500, h: 74, kind: 'stone' },
      { x: 160, y: 320, w: 46, h: 210, kind: 'stone' },
      { x: 600, y: 320, w: 46, h: 210, kind: 'stone' },
    ],
    spikes: [
      { x: 183, y: 345, w: 20, h: 78, dir: 'right' },
      { x: 557, y: 345, w: 20, h: 78, dir: 'left' },
    ],
    bombs: [{ x: 384, y: 118, r: 16, vx: 35, fuse: 2.35, blastRadius: 88 }],
    boulders: [{ x: 355, y: 78, r: 26, vx: -15 }],
    hives: [{ x: 260, y: 115, count: 9, beeSpeed: 260 }],
    hintStroke: [
      [152, 204],
      [380, 162],
      [608, 204],
    ],
  },
  {
    id: 19,
    chapter: 2,
    title: '逆風尖刺走廊',
    subtitle: '右方強風要把火柴人吹向左邊尖刺！勾住右邊鐵釘把風和蜜蜂一起擋住！',
    maxInk: 540,
    star3Ink: 300,
    star2Ink: 420,
    surviveSec: 5.0,
    stickmen: [{ x: 430, y: 400 }],
    blocks: [
      { x: 380, y: 458, w: 680, h: 78, kind: 'stone' },
      { x: 110, y: 330, w: 46, h: 200, kind: 'stone' },
    ],
    spikes: [{ x: 133, y: 320, w: 22, h: 98, dir: 'right' }],
    pegs: [{ x: 530, y: 332, r: 10 }],
    fans: [{ x: 160, y: 260, w: 560, h: 160, fx: -740, fy: 0 }],
    hives: [{ x: 250, y: 115, count: 14, beeSpeed: 270 }],
    hintStroke: [
      [355, 408],
      [368, 318],
      [524, 306],
      [548, 316],
      [556, 336],
      [546, 358],
      [506, 362],
      [502, 408],
    ],
  },
  {
    id: 20,
    chapter: 2,
    title: '第二章試煉：巨岩雪崩',
    subtitle: '三顆巨石＋定時炸彈連環轟炸！借雙石柱架起高空尖頂把炸彈與落石彈進岩漿！',
    maxInk: 520,
    star3Ink: 290,
    star2Ink: 400,
    surviveSec: 5.0,
    stickmen: [{ x: 380, y: 404 }],
    blocks: [
      { x: 380, y: 462, w: 420, h: 74, kind: 'stone' },
      { x: 245, y: 360, w: 48, h: 130, kind: 'stone' },
      { x: 515, y: 360, w: 48, h: 130, kind: 'stone' },
    ],
    bombs: [{ x: 378, y: 130, r: 16, vx: -20, fuse: 2.2, blastRadius: 88 }],
    lava: [
      { x: 0, y: 458, w: 170, h: 52 },
      { x: 590, y: 458, w: 170, h: 52 },
    ],
    boulders: [
      { x: 335, y: 80, r: 24, delay: 0.1 },
      { x: 380, y: 65, r: 26, delay: 0.65 },
      { x: 425, y: 80, r: 24, delay: 1.2 },
    ],
    hives: [{ x: 640, y: 120, count: 12, beeSpeed: 265 }],
    hintStroke: [
      [238, 286],
      [380, 212],
      [522, 286],
    ],
  },

  // ===========================================================================
  // 第 3 章：地獄蜂巢總攻擊篇 (Stages 21 - 30)
  // ===========================================================================
  {
    id: 21,
    chapter: 3,
    title: '定時炸彈導流',
    subtitle: '滋滋作響的定時炸彈正從正上方掉落！畫道斜坡把它彈到遠處引爆！',
    maxInk: 440,
    star3Ink: 200,
    star2Ink: 310,
    surviveSec: 5.0,
    stickmen: [{ x: 380, y: 404 }],
    blocks: [
      { x: 380, y: 462, w: 720, h: 74, kind: 'stone' },
      { x: 270, y: 350, w: 42, h: 150, kind: 'stone' },
      { x: 490, y: 392, w: 42, h: 70, kind: 'stone' },
    ],
    bombs: [{ x: 375, y: 115, r: 16, vx: 15, fuse: 2.3, blastRadius: 82 }],
    hintStroke: [
      [256, 258],
      [304, 264],
      [506, 344],
    ],
  },
  {
    id: 22,
    chapter: 3,
    title: '爆彈與蜂巢',
    subtitle: '炸彈落向頭頂、蜂群從右側撲來！畫出帶斜坡的封閉防空洞！',
    maxInk: 560,
    star3Ink: 310,
    star2Ink: 430,
    surviveSec: 5.0,
    stickmen: [{ x: 440, y: 404 }],
    blocks: [
      { x: 380, y: 462, w: 720, h: 74, kind: 'stone' },
      { x: 545, y: 365, w: 44, h: 120, kind: 'stone' },
    ],
    bombs: [{ x: 430, y: 100, r: 16, vx: -25, fuse: 2.2, blastRadius: 82 }],
    hives: [{ x: 650, y: 140, count: 12, beeSpeed: 270 }],
    hintStroke: [
      [346, 415],
      [362, 326],
      [512, 290],
      [582, 290],
      [584, 355],
    ],
  },
  {
    id: 23,
    chapter: 3,
    title: '三蜂巢圍城',
    subtitle: '狂風＋三座蜂巢 27 隻蜜蜂合圍！把墨水堡壘緊緊夾在孤島石壁兩側！',
    maxInk: 580,
    star3Ink: 340,
    star2Ink: 460,
    surviveSec: 5.0,
    stickmen: [{ x: 380, y: 368 }],
    blocks: [{ x: 380, y: 432, w: 84, h: 92, kind: 'stone' }],
    fans: [{ x: 80, y: 240, w: 600, h: 180, fx: -540, fy: 0 }],
    lava: [
      { x: 0, y: 458, w: 338, h: 52 },
      { x: 422, y: 458, w: 338, h: 52 },
    ],
    hives: [
      { x: 110, y: 345, count: 9, beeSpeed: 280 },
      { x: 380, y: 92, count: 9, beeSpeed: 280 },
      { x: 650, y: 345, count: 9, beeSpeed: 280 },
    ],
    hintStroke: [
      [324, 434],
      [324, 368],
      ...dome(380, 366, 56, 74, 14),
      [436, 368],
      [436, 434],
    ],
  },
  {
    id: 24,
    chapter: 3,
    title: '雙釘懸空吊籃',
    subtitle: '腳下石台窄到像針尖！把保護籃同時掛在上方雙釘上，下面蜜蜂也鑽不進！',
    maxInk: 720,
    star3Ink: 520,
    star2Ink: 685,
    surviveSec: 5.0,
    stickmen: [{ x: 380, y: 314 }],
    blocks: [{ x: 380, y: 342, w: 46, h: 16, kind: 'wood' }],
    pegs: [
      { x: 300, y: 245, r: 10 },
      { x: 460, y: 245, r: 10 },
    ],
    lava: [{ x: 0, y: 458, w: 760, h: 52 }],
    hives: [
      { x: 130, y: 360, count: 8, beeSpeed: 265 },
      { x: 630, y: 360, count: 8, beeSpeed: 265 },
    ],
    hintStroke: [
      [274, 248],
      [284, 224],
      [304, 218],
      [456, 218],
      [476, 224],
      [486, 248],
      [466, 376],
      [294, 376],
      [274, 262],
    ],
  },
  {
    id: 25,
    chapter: 3,
    title: '雙彈齊發',
    subtitle: '兩顆炸彈從左右斜上方同時空投！畫出對稱尖頂把兩顆炸彈往兩邊彈飛！',
    maxInk: 520,
    star3Ink: 270,
    star2Ink: 390,
    surviveSec: 5.0,
    stickmen: [{ x: 380, y: 404 }],
    blocks: [
      { x: 380, y: 462, w: 720, h: 74, kind: 'stone' },
      { x: 250, y: 375, w: 44, h: 100, kind: 'stone' },
      { x: 510, y: 375, w: 44, h: 100, kind: 'stone' },
    ],
    bombs: [
      { x: 342, y: 115, r: 16, vx: -18, fuse: 2.3, blastRadius: 80 },
      { x: 418, y: 115, r: 16, vx: 18, fuse: 2.3, blastRadius: 80 },
    ],
    hives: [{ x: 380, y: 80, count: 10, beeSpeed: 265 }],
    hintStroke: [
      [242, 314],
      [380, 218],
      [518, 314],
    ],
  },
  {
    id: 26,
    chapter: 3,
    title: '冰坡雙人質',
    subtitle: '兩位火柴人正沿著對稱斜冰坡滑向中央岩漿坑！一筆同時擋滑又防蜂！',
    maxInk: 820,
    star3Ink: 560,
    star2Ink: 770,
    surviveSec: 5.0,
    stickmen: [
      { x: 210, y: 294 },
      { x: 550, y: 294, isHostage: true },
    ],
    blocks: [
      { x: 185, y: 360, w: 250, h: 26, angle: 0.22, kind: 'ice' },
      { x: 575, y: 360, w: 250, h: 26, angle: -0.22, kind: 'ice' },
    ],
    pegs: [
      { x: 280, y: 344, r: 9 },
      { x: 480, y: 344, r: 9 },
    ],
    lava: [{ x: 295, y: 458, w: 170, h: 52 }],
    hives: [{ x: 380, y: 95, count: 14, beeSpeed: 265 }],
    hintStroke: [
      [142, 326],
      [152, 246],
      [284, 250],
      [294, 328],
      [466, 328],
      [476, 250],
      [608, 246],
      [618, 326],
    ],
  },
  {
    id: 27,
    chapter: 3,
    title: '風洞炸彈走廊',
    subtitle: '強風推著炸彈與火柴人衝向右側尖刺！勾住左釘擋風，再把炸彈彈飛！',
    maxInk: 580,
    star3Ink: 340,
    star2Ink: 460,
    surviveSec: 5.0,
    stickmen: [{ x: 330, y: 400 }],
    blocks: [
      { x: 380, y: 458, w: 720, h: 78, kind: 'stone' },
      { x: 660, y: 330, w: 44, h: 200, kind: 'stone' },
    ],
    spikes: [{ x: 616, y: 320, w: 22, h: 98, dir: 'left' }],
    pegs: [{ x: 230, y: 332, r: 10 }],
    fans: [{ x: 30, y: 240, w: 580, h: 170, fx: 480, fy: 0 }],
    bombs: [{ x: 300, y: 110, r: 16, vx: 65, fuse: 2.2, blastRadius: 82 }],
    hives: [{ x: 560, y: 120, count: 10, beeSpeed: 270 }],
    hintStroke: [
      [204, 410],
      [204, 336],
      [214, 312],
      [236, 304],
      [284, 294],
      [406, 344],
      [406, 410],
    ],
  },
  {
    id: 28,
    chapter: 3,
    title: '上下樓雙人質',
    subtitle: '勇者在二樓、人質在一樓，兩座蜂巢同時進攻！用一筆「S」或雙層包圍全數守護！',
    maxInk: 700,
    star3Ink: 460,
    star2Ink: 675,
    surviveSec: 5.0,
    stickmen: [
      { x: 380, y: 244 },
      { x: 380, y: 404, isHostage: true },
    ],
    blocks: [
      { x: 380, y: 462, w: 680, h: 74, kind: 'stone' },
      { x: 380, y: 282, w: 190, h: 24, kind: 'stone' },
    ],
    hives: [
      { x: 120, y: 150, count: 10, beeSpeed: 270 },
      { x: 640, y: 310, count: 10, beeSpeed: 270 },
    ],
    hintStroke: [
      [272, 415],
      [272, 200],
      [380, 178],
      [488, 200],
      [488, 415],
    ],
  },
  {
    id: 29,
    chapter: 3,
    title: '天崩地裂',
    subtitle: '巨岩＋炸彈＋強風尖刺＋雙蜂巢五重夾擊！借石柱架起高空斜屋頂才守得住！',
    maxInk: 560,
    star3Ink: 310,
    star2Ink: 490,
    surviveSec: 5.0,
    stickmen: [{ x: 380, y: 400 }],
    blocks: [
      { x: 380, y: 458, w: 340, h: 78, kind: 'stone' },
      { x: 255, y: 356, w: 46, h: 130, kind: 'stone' },
      { x: 505, y: 356, w: 46, h: 130, kind: 'stone' },
    ],
    fans: [{ x: 280, y: 340, w: 200, h: 85, fx: 640, fy: 0 }],
    spikes: [{ x: 462, y: 345, w: 20, h: 74, dir: 'left' }],
    lava: [
      { x: 0, y: 458, w: 210, h: 52 },
      { x: 550, y: 458, w: 210, h: 52 },
    ],
    boulders: [
      { x: 340, y: 80, r: 24, delay: 0.1 },
      { x: 420, y: 80, r: 24, delay: 0.8 },
    ],
    bombs: [{ x: 380, y: 125, r: 16, vx: 20, fuse: 2.4, blastRadius: 80 }],
    hives: [
      { x: 120, y: 145, count: 8, beeSpeed: 275 },
      { x: 640, y: 145, count: 8, beeSpeed: 275 },
    ],
    hintStroke: [
      [246, 278],
      [380, 208],
      [514, 280],
      // 折回柱內往下垂，擋住強風把火柴人推向尖刺
      [446, 284],
      [444, 385],
    ],
  },
  {
    id: 30,
    chapter: 3,
    title: '終極試煉：達文西神筆',
    subtitle: '雙人質＋3 座地獄蜂巢＋落石＋岩漿海！使出畢生功力畫出傳說級一筆神盾！',
    maxInk: 680,
    star3Ink: 440,
    star2Ink: 560,
    surviveSec: 5.0,
    stickmen: [
      { x: 335, y: 368 },
      { x: 425, y: 368, isHostage: true },
    ],
    blocks: [{ x: 380, y: 432, w: 224, h: 92, kind: 'stone' }],
    pegs: [
      { x: 280, y: 300, r: 9 },
      { x: 480, y: 300, r: 9 },
    ],
    lava: [
      { x: 0, y: 458, w: 268, h: 52 },
      { x: 492, y: 458, w: 268, h: 52 },
    ],
    boulders: [{ x: 380, y: 78, r: 26, delay: 0.45 }],
    hives: [
      { x: 105, y: 165, count: 9, beeSpeed: 280 },
      { x: 380, y: 135, count: 8, beeSpeed: 280 },
      { x: 655, y: 165, count: 9, beeSpeed: 280 },
    ],
    hintStroke: [
      [256, 424],
      [256, 300],
      [280, 276],
      [380, 224],
      [480, 276],
      [504, 300],
      [504, 424],
    ],
  },
];

// Golden First 5 Fast-Paced Reorder: S02 Lava Island, S03 Hanging Peg, S04 Rolling Boulder, S05 Timed Bomb!
const DRAW_GOLDEN_ORDER = [
  1, 4, 6, 11, 21, 2, 3, 5, 7, 10,
  12, 13, 14, 15, 8, 16, 17, 18, 19, 20,
  22, 9, 23, 24, 25, 26, 27, 28, 29, 30,
];
const _drawByOrigId = new Map(RAW_DRAW_LEVELS.map((l) => [l.id, l]));
export const DRAW_LEVELS: DrawLevelDef[] = DRAW_GOLDEN_ORDER.map((origId, idx) => {
  const base = _drawByOrigId.get(origId)!;
  return {
    ...base,
    id: idx + 1,
    chapter: (idx < 10 ? 1 : idx < 20 ? 2 : 3) as 1 | 2 | 3,
    // +15% creative ink budget so 2–3 different structural shapes all work (star3Ink stays sharp!)
    maxInk: Math.round(base.maxInk * 1.15),
  };
});

// =============================================================================
// Procedural Endless Rescue Generator (Verified against headless physics!)
// =============================================================================

export function generateEndlessDrawLevel(floorNum: number): DrawLevelDef {
  let s = ((floorNum * 2654435761) ^ 0x517cc1b7) >>> 0 || 1;
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const template = (floorNum - 1) % 5;
  const beeScale = Math.min(26, 10 + floorNum * 2);
  const beeSpeed = Math.min(295, 250 + floorNum * 4);
  const id = 4000 + floorNum;

  if (template === 0) {
    // Island fortress over lava + dual hives + optional peg
    const islandW = Math.max(156, 210 - Math.min(48, floorNum * 5));
    const cx = 320 + Math.round(rand() * 120);
    const half = islandW / 2;
    return {
      id,
      title: `無盡救援 第 ${floorNum} 關 · 岩漿孤島`,
      subtitle: '把墨水護罩穩穩卡在石島兩側，扛住蜂群猛攻 5 秒！',
      maxInk: 580,
      star3Ink: 340,
      star2Ink: 460,
      surviveSec: 5.0,
      stickmen: [{ x: cx, y: 368 }],
      blocks: [{ x: cx, y: 432, w: islandW, h: 92, kind: 'stone' }],
      lava: [
        { x: 0, y: 458, w: Math.max(20, cx - half), h: 52 },
        { x: cx + half, y: 458, w: Math.max(20, 760 - (cx + half)), h: 52 },
      ],
      hives: [
        { x: 115, y: 140, count: Math.ceil(beeScale * 0.5), beeSpeed },
        { x: 645, y: 140, count: Math.floor(beeScale * 0.5), beeSpeed },
      ],
      hintStroke: [
        [cx - half - 10, 424],
        [cx - half - 10, 368],
        ...dome(cx, 366, half + 10, 74, 14),
        [cx + half + 10, 368],
        [cx + half + 10, 424],
      ],
    };
  }

  if (template === 1) {
    // Boulder avalanche + twin pillars + hive
    const cx = 340 + Math.round(rand() * 80);
    return {
      id,
      title: `無盡救援 第 ${floorNum} 關 · 巨岩蜂潮`,
      subtitle: '借兩側石柱架起堅固尖頂，把巨岩彈飛並鎖死蜂群！',
      maxInk: 520,
      star3Ink: 270,
      star2Ink: 390,
      surviveSec: 5.0,
      stickmen: [{ x: cx, y: 404 }],
      blocks: [
        { x: 380, y: 462, w: 680, h: 74, kind: 'stone' },
        { x: cx - 125, y: 360, w: 48, h: 130, kind: 'stone' },
        { x: cx + 125, y: 360, w: 48, h: 130, kind: 'stone' },
      ],
      boulders: [
        { x: cx - 35, y: 80, r: 25, delay: 0.1 },
        { x: cx + 35, y: 72, r: 25, delay: 0.65 },
      ],
      hives: [{ x: cx < 380 ? 640 : 120, y: 120, count: beeScale, beeSpeed }],
      hintStroke: [
        [cx - 134, 286],
        [cx, 212],
        [cx + 134, 286],
      ],
    };
  }

  if (template === 2) {
    // Wind + Peg Anchor over Cliff Lava
    const dir = rand() < 0.5 ? 1 : -1;
    if (dir === 1) {
      return {
        id,
        title: `無盡救援 第 ${floorNum} 關 · 狂風峭壁`,
        subtitle: '強風往右狂吹！務必勾住左方鐵釘固定防護罩！',
        maxInk: 560,
        star3Ink: 310,
        star2Ink: 430,
        surviveSec: 5.0,
        stickmen: [{ x: 330, y: 374 }],
        blocks: [{ x: 250, y: 446, w: 420, h: 108, kind: 'stone' }],
        pegs: [{ x: 220, y: 325, r: 10 }],
        lava: [{ x: 460, y: 456, w: 300, h: 54 }],
        fans: [{ x: 20, y: 220, w: 460, h: 200, fx: 520, fy: 0 }],
        hives: [{ x: 560, y: 120, count: beeScale, beeSpeed }],
        hintStroke: [
          [194, 382],
          [194, 314],
          [210, 298],
          [234, 298],
          [396, 312],
          [406, 382],
        ],
      };
    }
    return {
      id,
      title: `無盡救援 第 ${floorNum} 關 · 逆風峭壁`,
      subtitle: '強風往左狂吹！務必勾住右方鐵釘固定防護罩！',
      maxInk: 560,
      star3Ink: 310,
      star2Ink: 430,
      surviveSec: 5.0,
      stickmen: [{ x: 430, y: 374 }],
      blocks: [{ x: 510, y: 446, w: 420, h: 108, kind: 'stone' }],
      pegs: [{ x: 540, y: 325, r: 10 }],
      lava: [{ x: 0, y: 456, w: 300, h: 54 }],
      fans: [{ x: 280, y: 220, w: 460, h: 200, fx: -520, fy: 0 }],
      hives: [{ x: 200, y: 120, count: beeScale, beeSpeed }],
      hintStroke: [
        [566, 382],
        [566, 314],
        [550, 298],
        [526, 298],
        [364, 312],
        [354, 382],
      ],
    };
  }

  if (template === 3) {
    // Bomb + Twin Hives Pit
    return {
      id,
      title: `無盡救援 第 ${floorNum} 關 · 爆彈蜂巢`,
      subtitle: '架起斜頂把炸彈彈向深淵，同時封死蜂群入口！',
      maxInk: 520,
      star3Ink: 270,
      star2Ink: 390,
      surviveSec: 5.0,
      stickmen: [{ x: 380, y: 404 }],
      blocks: [
        { x: 380, y: 462, w: 720, h: 74, kind: 'stone' },
        { x: 255, y: 372, w: 44, h: 106, kind: 'stone' },
        { x: 505, y: 372, w: 44, h: 106, kind: 'stone' },
      ],
      bombs: [
        { x: 344, y: 115, r: 16, vx: -16, fuse: 2.3, blastRadius: 80 },
        { x: 416, y: 115, r: 16, vx: 16, fuse: 2.3, blastRadius: 80 },
      ],
      hives: [
        { x: 140, y: 125, count: Math.ceil(beeScale * 0.5), beeSpeed },
        { x: 620, y: 125, count: Math.floor(beeScale * 0.5), beeSpeed },
      ],
      hintStroke: [
        [246, 310],
        [380, 218],
        [514, 310],
      ],
    };
  }

  // Template 4: Dual Hostages + Triple Hives Fortress
  return {
    id,
    title: `無盡救援 第 ${floorNum} 關 · 雙人質總攻`,
    subtitle: '一筆守護勇者與粉紅人質兩人，扛過三路蜂群圍攻！',
    maxInk: 680,
    star3Ink: 430,
    star2Ink: 550,
    surviveSec: 5.0,
    stickmen: [
      { x: 335, y: 368 },
      { x: 425, y: 368, isHostage: true },
    ],
    blocks: [{ x: 380, y: 432, w: 224, h: 92, kind: 'stone' }],
    pegs: [
      { x: 280, y: 300, r: 9 },
      { x: 480, y: 300, r: 9 },
    ],
    lava: [
      { x: 0, y: 458, w: 268, h: 52 },
      { x: 492, y: 458, w: 268, h: 52 },
    ],
    hives: [
      { x: 105, y: 165, count: Math.ceil(beeScale / 3), beeSpeed },
      { x: 380, y: 100, count: Math.ceil(beeScale / 3), beeSpeed },
      { x: 655, y: 165, count: Math.ceil(beeScale / 3), beeSpeed },
    ],
    hintStroke: [
      [256, 424],
      [256, 300],
      [280, 276],
      [380, 232],
      [480, 276],
      [504, 300],
      [504, 424],
    ],
  };
}

// Keep unused imports tree-shaken cleanly if needed by verifier scripts
export { simulateLevelHeadless, isPointDrawable, isSegmentDrawable, resampleStroke, STROKE_STEP, ring };
