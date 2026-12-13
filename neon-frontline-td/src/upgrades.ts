import { BoxTier, CannonState, SideBox, UpgradeCard } from './types';

export function tierForBox(kind: 'add' | 'multiply', value: number): BoxTier {
  if (kind === 'multiply') return 'mythic';
  if (value >= 60) return 'purple';
  if (value >= 20) return 'gold';
  if (value >= 5) return 'cyan';
  return 'blue';
}

export function maxChargeForBox(kind: 'add' | 'multiply', value: number): number {
  if (kind === 'multiply') return 20;
  if (value <= 1) return 3;
  if (value <= 2) return 4;
  if (value <= 5) return 5;
  if (value <= 15) return 9;
  if (value <= 35) return 13;
  if (value <= 65) return 16;
  if (value <= 99) return 18;
  return 22;
}

export function cooldownForBox(kind: 'add' | 'multiply', value: number): number {
  if (kind === 'multiply') return 3.0;
  if (value <= 2) return 0.45;
  if (value <= 6) return 0.85;
  if (value <= 20) return 1.4;
  if (value <= 50) return 2.1;
  return 2.9;
}

export const UPGRADE_POOL: UpgradeCard[] = [
  {
    id: 'fan_volley',
    name: '扇形散射核心',
    subtitle: '主砲齊射 +1 發',
    description: '主砲每次常規射擊額外增加 1 發光束膠囊，逐步擴展為寬廣扇形彈幕。',
    rarity: 'epic',
    icon: '🌊',
    maxStacks: 6,
  },
  {
    id: 'rapid_barrel',
    name: '超頻連發線圈',
    subtitle: '主砲射速 +20%',
    description: '縮短主砲常規射擊冷卻時間，穩定提高火力輸出與刷牆頻率。',
    rarity: 'rare',
    icon: '⚡',
    maxStacks: 6,
  },
  {
    id: 'pierce_round',
    name: '超導穿透光束',
    subtitle: '領地穿透 +1 格',
    description: '每發子彈可連續吞噬多格敵方領地才消散，強化防線推進能力。',
    rarity: 'legendary',
    icon: '🗡️',
    maxStacks: 3,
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
    subtitle: '側牆充能效率 +30%',
    description: '主砲子彈撞擊兩側倍率方塊時，累積的充能進度條提升 30%。',
    rarity: 'epic',
    icon: '🔋',
    maxStacks: 5,
  },
  {
    id: 'left_evolve_99',
    name: '紫晶超載進化',
    subtitle: '單一最低格數值 +25',
    description: '將場上數值最低的一個倍率槽強化 +25（最高可進化至史詩紫晶 +99 大招槽）！',
    rarity: 'legendary',
    icon: '🟪',
    maxStacks: 6,
  },
  {
    id: 'right_boost',
    name: '右翼增幅改造',
    subtitle: '右側全方塊數值 +8',
    description: '走廊右側 4 個倍率方塊同步提升 +8，從青色逐步養成金色與紫晶防線。',
    rarity: 'epic',
    icon: '🚀',
    maxStacks: 6,
  },
  {
    id: 'ricochet_coat',
    name: '量子鏡面塗層',
    subtitle: '彈跳次數 +2・彈速 +12%',
    description: '子彈飛行更快且可在走廊兩側多反彈 2 次，單發即可連續撞擊多個倍率牆。',
    rarity: 'rare',
    icon: '🪃',
    maxStacks: 4,
  },
  {
    id: 'side_drones',
    name: '雙翼火柴人砲手',
    subtitle: '召喚左右翼副砲兵刷牆',
    description: '召喚兩名火柴人副砲手駐守基地左右翼，自動朝兩側倍率牆發射充能彈！',
    rarity: 'legendary',
    icon: '🪖',
    maxStacks: 2,
  },
  {
    id: 'multiply_gate',
    name: '裂變倍增矩陣',
    subtitle: '解鎖神話級【×2】牆面',
    description: '將一個側邊槽位升級為金色神話【×2】矩陣，觸發時翻倍待發獎勵彈並補 +20 發！',
    rarity: 'legendary',
    icon: '✨',
    maxStacks: 2,
  },
  {
    id: 'instant_barrage',
    name: '戰術彈幕支援',
    subtitle: '立即支援 +45 發黃金彈幕',
    description: '立刻向主砲注入 45 發支援膠囊彈幕推進戰線，並修復己方核心護盾 30 點。',
    rarity: 'rare',
    icon: '☄️',
  },
  {
    id: 'all_walls_up',
    name: '全域防線強化',
    subtitle: '全場 8 個方塊 +4',
    description: '左右兩側全部 8 個充能槽同步強化 +4，並立即推進 35% 充能進度。',
    rarity: 'rare',
    icon: '🏛️',
    maxStacks: 6,
  },
];

export function pickThreeCards(acquired: Record<string, number>): UpgradeCard[] {
  const available = UPGRADE_POOL.filter((c) => {
    if (!c.maxStacks) return true;
    return (acquired[c.id] || 0) < c.maxStacks;
  });

  const weighted: UpgradeCard[] = [];
  for (const card of available) {
    const copies = card.rarity === 'rare' ? 5 : card.rarity === 'epic' ? 3 : 2;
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

function syncBoxMeta(b: SideBox) {
  b.tier = tierForBox(b.kind, b.value);
  b.maxCharge = maxChargeForBox(b.kind, b.value);
  b.maxCooldown = cooldownForBox(b.kind, b.value);
}

export function applyUpgradeCard(
  cardId: string,
  player: CannonState,
  boxes: SideBox[]
): void {
  switch (cardId) {
    case 'fan_volley':
      player.multishot += 1;
      break;
    case 'rapid_barrel':
      player.fireRate *= 1.2;
      break;
    case 'pierce_round':
      player.pierce += 1;
      break;
    case 'splash_warhead':
      player.splashRadius = Math.min(2, player.splashRadius + 1);
      break;
    case 'wall_overcharge':
      player.chargePower *= 1.3;
      break;
    case 'left_evolve_99': {
      const candidates = boxes
        .filter((b) => b.kind === 'add' && b.value < 99)
        .sort((a, b) => a.value - b.value || b.slotIndex - a.slotIndex);
      const target = candidates[0] ?? boxes[3];
      if (target) {
        target.kind = 'add';
        target.value = Math.min(99, target.value + 25);
        syncBoxMeta(target);
        target.triggerPulse = 1;
      }
      break;
    }
    case 'right_boost': {
      for (const b of boxes) {
        if (b.side === 'right' && b.kind === 'add') {
          b.value = Math.min(120, b.value + 8);
          syncBoxMeta(b);
          b.triggerPulse = 1;
        }
      }
      break;
    }
    case 'ricochet_coat':
      player.maxBounces += 2;
      player.bulletSpeed *= 1.12;
      break;
    case 'side_drones':
      player.sideTurrets = Math.min(2, player.sideTurrets + 1);
      break;
    case 'multiply_gate': {
      const cand =
        boxes.find((b) => b.id === 3 && b.kind !== 'multiply') ??
        boxes.find((b) => b.id === 6 && b.kind !== 'multiply') ??
        boxes[2];
      if (cand) {
        cand.kind = 'multiply';
        cand.value = 2;
        syncBoxMeta(cand);
        cand.triggerPulse = 1;
      }
      break;
    }
    case 'instant_barrage':
      player.bonusAmmoQueue = Math.min(300, player.bonusAmmoQueue + 45);
      player.coreHp = Math.min(player.maxCoreHp, player.coreHp + 30);
      break;
    case 'all_walls_up':
      for (const b of boxes) {
        if (b.kind === 'add') {
          b.value = Math.min(120, b.value + 4);
          syncBoxMeta(b);
        }
        b.lastTeam = 1;
        b.charge = Math.min(b.maxCharge - 0.2, b.charge + b.maxCharge * 0.35);
        b.triggerPulse = 0.8;
      }
      break;
  }
}
