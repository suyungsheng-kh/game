import { BoxTier, CannonState, SideBox, UpgradeCard } from './types';

export function tierForBox(kind: 'add' | 'multiply', value: number): BoxTier {
  if (kind === 'multiply') return 'mythic';
  if (value >= 99) return 'purple';
  if (value >= 25) return 'gold';
  if (value >= 5) return 'cyan';
  return 'blue';
}

export function maxChargeForBox(kind: 'add' | 'multiply', value: number): number {
  if (kind === 'multiply') return 14;
  if (value <= 1) return 2;
  if (value <= 5) return 4;
  if (value <= 15) return 7;
  if (value <= 50) return 10;
  if (value <= 99) return 13;
  return 16;
}

export const UPGRADE_POOL: UpgradeCard[] = [
  {
    id: 'fan_volley',
    name: '扇形散射核心',
    subtitle: '主砲齊射 +2 發',
    description: '主砲每次常規射擊額外增加 2 發光束膠囊，形成更寬廣的扇形彈幕弧線。',
    rarity: 'epic',
    icon: '🌊',
    maxStacks: 6,
  },
  {
    id: 'rapid_barrel',
    name: '超頻連發線圈',
    subtitle: '主砲射速 +30%',
    description: '大幅縮短主砲冷卻時間，並加快 +99 超載彈幕的傾瀉速度。',
    rarity: 'rare',
    icon: '⚡',
    maxStacks: 6,
  },
  {
    id: 'pierce_round',
    name: '超導穿透光束',
    subtitle: '領地穿透 +1 格',
    description: '每發子彈可連續吞噬多格敵方領地才消散，瞬間鑿穿藍方防線！',
    rarity: 'legendary',
    icon: '🗡️',
    maxStacks: 4,
  },
  {
    id: 'splash_warhead',
    name: '電漿擴散彈頭',
    subtitle: '命中範圍染色擴張',
    description: '子彈命中白色領地邊界時產生電漿爆裂，一次染黃周圍十字／九宮格區域！',
    rarity: 'legendary',
    icon: '💥',
    maxStacks: 2,
  },
  {
    id: 'wall_overcharge',
    name: '共振充能晶片',
    subtitle: '側牆充能效率 +60%',
    description: '子彈反彈撞擊兩側 +1 / +99 方塊時，累積的紫色充能進度條大幅提升！',
    rarity: 'epic',
    icon: '🔋',
    maxStacks: 5,
  },
  {
    id: 'left_evolve_99',
    name: '左翼紫晶改造',
    subtitle: '左側方塊進化為 +99',
    description: '將左側一個低階方塊直接改造成史詩級紫色【+99】狂暴倍率槽！',
    rarity: 'legendary',
    icon: '🟪',
    maxStacks: 4,
  },
  {
    id: 'right_boost',
    name: '右翼極限增幅',
    subtitle: '右側全方塊數值 +35',
    description: '走廊右側所有倍率方塊數值全面提升 +35（最高突破 +199 彈幕風暴）！',
    rarity: 'epic',
    icon: '🚀',
    maxStacks: 4,
  },
  {
    id: 'ricochet_coat',
    name: '量子鏡面塗層',
    subtitle: '彈跳次數 +3・彈速 +18%',
    description: '子彈飛行更快且可在走廊兩側來回多次反彈，單發即可連續刷滿多個倍率牆。',
    rarity: 'rare',
    icon: '🪃',
    maxStacks: 5,
  },
  {
    id: 'side_drones',
    name: '雙翼斜射副砲',
    subtitle: '加裝自動刷牆副砲',
    description: '在主砲兩側加裝斜向副砲，自動朝左右倍率牆發射充能彈，躺著觸發 +99！',
    rarity: 'legendary',
    icon: '🛸',
    maxStacks: 2,
  },
  {
    id: 'multiply_gate',
    name: '裂變倍增矩陣',
    subtitle: '解鎖神話級【×2】牆面',
    description: '將一個側邊槽位升級為金色神話【×2】矩陣，觸發時直接翻倍當前待發彈藥並補 +40 發！',
    rarity: 'legendary',
    icon: '✨',
    maxStacks: 2,
  },
  {
    id: 'instant_barrage',
    name: '緊急傾瀉指令',
    subtitle: '立即發射 +150 發黃金彈幕',
    description: '立刻向主砲注入 150 發超載膠囊彈幕，並修復己方主砲核心護盾 35 點。',
    rarity: 'rare',
    icon: '☄️',
  },
  {
    id: 'all_walls_up',
    name: '全域防線升級',
    subtitle: '全場 8 個方塊 +15',
    description: '左右兩側全部 8 個充能槽同步強化 +15，並立即推進 50% 充能條。',
    rarity: 'epic',
    icon: '🏛️',
    maxStacks: 5,
  },
];

export function pickThreeCards(acquired: Record<string, number>): UpgradeCard[] {
  const available = UPGRADE_POOL.filter((c) => {
    if (!c.maxStacks) return true;
    return (acquired[c.id] || 0) < c.maxStacks;
  });

  const weighted: UpgradeCard[] = [];
  for (const card of available) {
    const copies = card.rarity === 'rare' ? 4 : card.rarity === 'epic' ? 3 : 2;
    for (let i = 0; i < copies; i++) weighted.push(card);
  }

  const chosen: UpgradeCard[] = [];
  const usedIds = new Set<string>();
  let guard = 0;
  while (chosen.length < 3 && guard < 100 && weighted.length > 0) {
    guard++;
    const pick = weighted[Math.floor(Math.random() * weighted.length)];
    if (!usedIds.has(pick.id)) {
      usedIds.add(pick.id);
      chosen.push(pick);
    }
  }
  return chosen;
}

export function applyUpgradeCard(
  cardId: string,
  player: CannonState,
  boxes: SideBox[]
): void {
  switch (cardId) {
    case 'fan_volley':
      player.multishot += 2;
      break;
    case 'rapid_barrel':
      player.fireRate *= 1.3;
      break;
    case 'pierce_round':
      player.pierce += 1;
      break;
    case 'splash_warhead':
      player.splashRadius = Math.min(2, player.splashRadius + 1);
      break;
    case 'wall_overcharge':
      player.chargePower *= 1.6;
      break;
    case 'left_evolve_99': {
      const leftCandidates = boxes
        .filter((b) => b.side === 'left' && b.kind === 'add' && b.value < 99)
        .sort((a, b) => b.slotIndex - a.slotIndex); // upgrade bottom-left first (closest to player!)
      const target = leftCandidates[0] ?? boxes[3];
      if (target) {
        target.kind = 'add';
        target.value = Math.max(99, target.value + 99);
        target.tier = tierForBox(target.kind, target.value);
        target.maxCharge = maxChargeForBox(target.kind, target.value);
        target.triggerPulse = 1;
      }
      break;
    }
    case 'right_boost': {
      for (const b of boxes) {
        if (b.side === 'right' && b.kind === 'add') {
          b.value = Math.min(299, b.value + 35);
          b.tier = tierForBox(b.kind, b.value);
          b.maxCharge = maxChargeForBox(b.kind, b.value);
          b.triggerPulse = 1;
        }
      }
      break;
    }
    case 'ricochet_coat':
      player.maxBounces += 3;
      player.bulletSpeed *= 1.18;
      break;
    case 'side_drones':
      player.sideTurrets = Math.min(2, player.sideTurrets + 1);
      break;
    case 'multiply_gate': {
      // Pick bottom-right or bottom-left non-multiply box
      const cand =
        boxes.find((b) => b.id === 3 && b.kind !== 'multiply') ??
        boxes.find((b) => b.id === 6 && b.kind !== 'multiply') ??
        boxes[2];
      if (cand) {
        cand.kind = 'multiply';
        cand.value = 2;
        cand.tier = 'mythic';
        cand.maxCharge = maxChargeForBox('multiply', 2);
        cand.triggerPulse = 1;
      }
      break;
    }
    case 'instant_barrage':
      player.bonusAmmoQueue += 150;
      player.coreHp = Math.min(player.maxCoreHp, player.coreHp + 35);
      break;
    case 'all_walls_up':
      for (const b of boxes) {
        if (b.kind === 'add') {
          b.value += 15;
          b.tier = tierForBox(b.kind, b.value);
          b.maxCharge = maxChargeForBox(b.kind, b.value);
        }
        b.lastTeam = 1;
        b.charge = Math.min(b.maxCharge - 0.2, b.charge + b.maxCharge * 0.5);
        b.triggerPulse = 0.8;
      }
      break;
  }
}
