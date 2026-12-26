import { ArenaRuleId, BoxEffectKind } from './types';

export interface WallBoxSpec {
  kind: BoxEffectKind;
  value: number;
}

export interface BarrageCampaignLevel {
  id: number;
  chapter: 1 | 2 | 3;
  title: string;
  rule: ArenaRuleId;
  ruleBadge: string;
  tip: string;
  territorySplit: 'even' | 'dramatic' | 'enemy_adv';
  leftBoxes: [WallBoxSpec, WallBoxSpec, WallBoxSpec, WallBoxSpec];
  rightBoxes: [WallBoxSpec, WallBoxSpec, WallBoxSpec, WallBoxSpec];
  playerLoadout: {
    fireRate: number;
    multishot: number;
    bulletSpeed: number;
    maxBounces: number;
    pierce: number;
    splashRadius: number;
    chargePower: number;
    sideTurrets: number;
    bonusAmmo: number;
  };
  enemy: {
    title: string;
    coreHp: number;
    fireRate: number;
    multishot: number;
    bulletSpeed: number;
    maxBounces: number;
    pierce: number;
    sideTurrets: number;
    burstInterval: number;
    enemyBoxCap: number;
  };
  /** 自動擺頭時的主砲火力倍率（1 = 不打折） */
  autoSweepPower: number;
}

export const BARRAGE_CHAPTERS = [
  { id: 1 as const, title: '第 1 章：沙漏陣地試煉', range: [1, 10] as const, badge: '鏡像反轉・倍率連射・反彈入門' },
  { id: 2 as const, title: '第 2 章：雙翼變陣風暴', range: [11, 20] as const, badge: '圍城突破・銀行球風暴・雙側砲塔' },
  { id: 3 as const, title: '第 3 章：紫晶魔王總決戰', range: [21, 30] as const, badge: '極限混戰・魔王雙砲・全規則總考驗' },
];

const add = (value: number): WallBoxSpec => ({ kind: 'add', value });
const mul = (value: number): WallBoxSpec => ({ kind: 'multiply', value });

interface RuleBlueprint {
  rule: ArenaRuleId;
  ruleBadge: string;
  tip: string;
  /** 第 2 章起改用的提示（規則有變時才需要） */
  laterTip?: string;
  territorySplit: 'even' | 'dramatic' | 'enemy_adv';
  build: (
    idx: number,
    tier: number
  ) => Pick<BarrageCampaignLevel, 'leftBoxes' | 'rightBoxes' | 'playerLoadout' | 'enemy'>;
}

const RULE_ROTATION: RuleBlueprint[] = [
  // 0: Balanced Standard Hourglass
  {
    rule: 'balanced',
    ruleBadge: '⚡ 雙翼對決',
    tip: '右側高倍率牆快速充能，搶先推進中線壓垮敵方核心！',
    territorySplit: 'even',
    build: (id, ch) => ({
      leftBoxes: [add(1 + ch), add(2 + ch), add(2 + ch), add(3 + ch)],
      rightBoxes: [add(5 * ch), add(8 * ch), add(10 * ch), add(15 * ch)],
      playerLoadout: {
        fireRate: 4.1 + ch * 0.35,
        multishot: 2 + (ch === 3 ? 1 : 0),
        bulletSpeed: 405 + ch * 15,
        maxBounces: 5,
        pierce: 1,
        splashRadius: 0,
        chargePower: 1.05,
        sideTurrets: 0,
        bonusAmmo: 10,
      },
      enemy: {
        title: ch === 1 ? '藍軍哨戒砲手' : ch === 2 ? '藍軍突擊中士' : '藍軍鋼鐵砲長',
        coreHp: 70 + id * 7,
        fireRate: 3.1 + id * 0.08,
        multishot: 2 + (ch >= 3 ? 1 : 0),
        bulletSpeed: 385 + id * 3,
        maxBounces: 5,
        pierce: 1,
        sideTurrets: ch === 3 ? 1 : 0,
        burstInterval: Math.max(6.5, 11 - id * 0.14),
        enemyBoxCap: 4 + ch * 3,
      },
    }),
  },
  // 1: Mirrored Left-High (Breaks right-wall autopilot!)
  {
    rule: 'mirrored',
    ruleBadge: '🪞 鏡像反轉陣',
    tip: '小心左右對調！高倍率紫晶牆移至【左側】，往左斜射才能搶贏充能！',
    territorySplit: 'dramatic',
    build: (id, ch) => ({
      leftBoxes: [add(12 * ch), add(18 * ch), add(25 * ch), add(35 * ch)],
      rightBoxes: [add(1), add(1), add(2), add(2)],
      playerLoadout: {
        fireRate: 4.2 + ch * 0.3,
        multishot: 2 + (ch >= 2 ? 1 : 0),
        bulletSpeed: 415 + ch * 15,
        maxBounces: 6,
        pierce: 1,
        splashRadius: 0,
        chargePower: 1.1,
        sideTurrets: 0,
        bonusAmmo: 12,
      },
      enemy: {
        title: ch === 1 ? '左翼伏擊兵' : ch === 2 ? '鏡像狙擊隊長' : '逆向壓制將軍',
        coreHp: 78 + id * 7,
        fireRate: 3.3 + id * 0.085,
        multishot: 2 + (ch >= 2 ? 1 : 0),
        bulletSpeed: 395 + id * 3,
        maxBounces: 6,
        pierce: 1,
        sideTurrets: ch >= 2 ? 1 : 0,
        burstInterval: Math.max(6, 10.5 - id * 0.14),
        enemyBoxCap: 5 + ch * 3,
      },
    }),
  },
  // 2: Multiply Blitz (×2 / ×3 chambers!)
  {
    rule: 'multiply_blitz',
    ruleBadge: '✖️ 倍率狂潮',
    tip: '先積攢左牆基礎彈藥，再觸發右牆 ×2／×3 倍率艙瞬間引爆彈幕海嘯！',
    territorySplit: 'even',
    build: (id, ch) => ({
      leftBoxes: [add(4 * ch), add(6 * ch), add(8 * ch), add(12 * ch)],
      rightBoxes: [mul(2), add(10 * ch), mul(2), mul(ch === 3 ? 3 : 2)],
      playerLoadout: {
        fireRate: 4.3 + ch * 0.3,
        multishot: 3,
        bulletSpeed: 420 + ch * 12,
        maxBounces: 5,
        pierce: 1,
        splashRadius: 0,
        chargePower: 1.15,
        sideTurrets: 0,
        bonusAmmo: 16,
      },
      enemy: {
        title: ch === 1 ? '倍率充能兵' : ch === 2 ? '超載反應砲長' : '紫晶裂變元帥',
        coreHp: 88 + id * 8,
        fireRate: 3.4 + id * 0.09,
        multishot: 2 + (ch >= 2 ? 1 : 0),
        bulletSpeed: 400 + id * 3,
        maxBounces: 5,
        pierce: 1,
        sideTurrets: ch >= 3 ? 1 : 0,
        burstInterval: Math.max(5.8, 10 - id * 0.13),
        enemyBoxCap: 6 + ch * 3,
      },
    }),
  },
  // 3: Fortress Siege (Enemy starts with 65% territory! Player gets Pierce + Splash!)
  {
    rule: 'fortress_siege',
    ruleBadge: '🛡️ 堡壘圍城戰',
    tip: '敵軍開局佔據 65% 領地！我方配置貫穿爆破彈，直轟中路破防並反搶側牆！',
    laterTip: '敵軍開局佔據 65% 領地！先按住下方側牆充能站穩腳步，再逐格往上反攻！',
    territorySplit: 'enemy_adv',
    build: (id, ch) => ({
      leftBoxes: [add(8), add(15), add(12), add(20)],
      rightBoxes: [add(10), add(20), add(15), add(25)],
      playerLoadout: {
        fireRate: 4.5 + ch * 0.35,
        multishot: 3 + (ch === 3 ? 1 : 0),
        bulletSpeed: 435 + ch * 15,
        maxBounces: 5,
        // 貫穿與爆破加在一起會幾秒推平全場，第 2 章起要靠升級卡取得
        pierce: ch === 1 ? 2 : 1,
        splashRadius: ch === 1 ? 1 : 0,
        chargePower: 1.2,
        sideTurrets: ch >= 2 ? 1 : 0,
        bonusAmmo: 20,
      },
      enemy: {
        title: ch === 1 ? '要塞守門官' : ch === 2 ? '重裝鐵壁上校' : '暗紅堡壘霸主',
        coreHp: 96 + id * 8,
        fireRate: 3.35 + id * 0.085,
        multishot: 3,
        bulletSpeed: 395 + id * 3,
        maxBounces: 5,
        pierce: 1,
        sideTurrets: ch >= 2 ? 1 : 0,
        burstInterval: Math.max(5.5, 9.8 - id * 0.12),
        enemyBoxCap: 6 + ch * 4,
      },
    }),
  },
  // 4: Ricochet Storm (+4 Extra Bounces & Extreme Bank-Shot Chambers)
  {
    rule: 'ricochet_storm',
    ruleBadge: '🌪️ 反彈風暴陣',
    tip: '全彈道額外 +4 次反彈！對準側牆打出 Z 字形斜角彈幕，一次連刷多格充能！',
    territorySplit: 'dramatic',
    build: (id, ch) => ({
      leftBoxes: [add(15 * ch), mul(2), add(25 * ch), add(10 * ch)],
      rightBoxes: [add(10 * ch), add(25 * ch), mul(2), add(15 * ch)],
      playerLoadout: {
        fireRate: 4.4 + ch * 0.3,
        multishot: 2 + (ch >= 2 ? 1 : 0),
        bulletSpeed: 460 + ch * 18,
        maxBounces: 9,
        pierce: 1 + (ch === 3 ? 1 : 0),
        splashRadius: 0,
        chargePower: 1.25,
        sideTurrets: 0,
        bonusAmmo: 14,
      },
      enemy: {
        title: ch === 1 ? '彈珠台斥候' : ch === 2 ? '折射風暴射手' : '光速彈射宗師',
        coreHp: 85 + id * 8,
        fireRate: 3.45 + id * 0.09,
        multishot: 2 + (ch >= 2 ? 1 : 0),
        bulletSpeed: 430 + id * 3,
        maxBounces: 8,
        pierce: 1,
        sideTurrets: ch >= 2 ? 1 : 0,
        burstInterval: Math.max(5.5, 9.5 - id * 0.12),
        enemyBoxCap: 7 + ch * 3,
      },
    }),
  },
  // 5: Twin-Cannon Boss Showdown
  {
    rule: 'twin_boss',
    ruleBadge: '👑 魔王雙砲決戰',
    tip: '雙方啟動輔助側砲全面對決！鎖定高倍率紫晶牆壓制魔王反擊波次！',
    territorySplit: 'even',
    build: (id, ch) => ({
      leftBoxes: [add(20), mul(2), add(30), add(50)],
      rightBoxes: [add(50), add(30), mul(2), add(20)],
      playerLoadout: {
        fireRate: 4.8 + ch * 0.4,
        multishot: 3 + (ch === 3 ? 1 : 0),
        bulletSpeed: 445 + ch * 15,
        maxBounces: 6,
        pierce: ch === 1 ? 2 : 1,
        splashRadius: 0,
        chargePower: 1.25,
        sideTurrets: ch >= 2 ? 2 : 1,
        bonusAmmo: 24,
      },
      enemy: {
        title: ch === 1 ? '👑 藍軍重裝先鋒' : ch === 2 ? '👑 雙翼霓虹統帥' : '👑 終極彈幕大魔王',
        coreHp: 115 + id * 9,
        fireRate: 3.7 + id * 0.095,
        multishot: 3 + (ch === 3 ? 2 : 1),
        bulletSpeed: 415 + id * 3,
        maxBounces: 6,
        pierce: 1,
        sideTurrets: ch >= 2 ? 2 : 1,
        burstInterval: Math.max(4.8, 8.8 - id * 0.12),
        enemyBoxCap: 8 + ch * 4,
      },
    }),
  },
];

const STAGE_TITLES: string[] = [
  '沙漏陣地初戰',
  '左翼鏡像反轉！',
  '×2 倍率初體驗',
  '逆風堡壘突圍',
  '斜角反彈風暴',
  '雙砲先鋒對決',
  '雙翼加速壓制',
  '反轉紫晶搶奪戰',
  '倍率連鎖海嘯',
  '第一章終戰：重裝統帥',
  '中盤高壓圍城',
  '極速 Z 字折射',
  '對稱翼砲拉鋸',
  '左牆極限刷分',
  '雙倍超載狂潮',
  '鐵壁防線大突破',
  '九段反彈迷宮',
  '雙側砲塔全面開火',
  '鏡像高壓狙擊戰',
  '第二章終戰：霓虹將軍',
  '紫晶狂潮前哨',
  '暗紅堡壘反攻戰',
  '光速折射風暴',
  '雙翼魔導對轟',
  '左翼終極紫晶牆',
  '×3 核爆倍率試煉',
  '絕地 35% 領地逆轉',
  '極限銀行球總考驗',
  '魔王城近衛雙砲',
  '最終決戰：極限彈幕之神',
];

// Deterministic rule order ensuring NO two adjacent stages share the same rule,
// while every 10th stage (S10, S20, S30) is an epic Twin-Boss chapter finale!
const RULE_INDICES: number[] = [
  0, 1, 2, 3, 4, 5, 0, 1, 2, 5,
  3, 4, 0, 1, 2, 3, 4, 5, 1, 5,
  2, 3, 4, 0, 1, 2, 3, 4, 0, 5,
];

/** 第 2、3 章：放著自動擺頭只有六成火力，親手瞄準高倍率牆才有全火力 */
const AUTO_SWEEP_POWER = 0.6;

/**
 * 第 2、3 章的藍軍火力倍率（第 1 章維持 1）。
 * 射速與齊射各乘上平方根，側牆獎勵上限直接相乘。
 */
const STAGE_PRESSURE: Record<number, number> = {
  11: 4, 12: 2.6, 13: 3.2, 14: 3, 15: 5.2, 16: 3.3, 17: 2.5, 18: 3.1, 19: 3, 20: 4,
  21: 2.8, 22: 4.2, 23: 6.8, 24: 2.4, 25: 3.4, 26: 2.1, 27: 4.4, 28: 6.8, 29: 2.6, 30: 4.6,
};

export const BARRAGE_CAMPAIGN_LEVELS: BarrageCampaignLevel[] = Array.from({ length: 30 }, (_, idx) => {
  const id = idx + 1;
  const chapter: 1 | 2 | 3 = id <= 10 ? 1 : id <= 20 ? 2 : 3;
  const bp = RULE_ROTATION[RULE_INDICES[idx]];
  const built = bp.build(id, chapter);
  const pressure = STAGE_PRESSURE[id] ?? 1;
  return {
    id,
    chapter,
    title: STAGE_TITLES[idx],
    rule: bp.rule,
    ruleBadge: bp.ruleBadge,
    tip: (chapter >= 2 && bp.laterTip) || bp.tip,
    territorySplit: bp.territorySplit,
    ...built,
    enemy: {
      ...built.enemy,
      fireRate: built.enemy.fireRate * Math.sqrt(pressure),
      multishot: Math.round(built.enemy.multishot * Math.sqrt(pressure)),
      enemyBoxCap: Math.round(built.enemy.enemyBoxCap * pressure),
    },
    autoSweepPower: chapter >= 2 ? AUTO_SWEEP_POWER : 1,
  };
});
