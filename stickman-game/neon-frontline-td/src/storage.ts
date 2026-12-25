export interface TitlePart {
  id: string;
  label: string;
  rarity: 'common' | 'rare' | 'epic';
}

export interface BadgeDef {
  id: string;
  icon: string;
  label: string;
  color: string;
}

export interface BarrageSaveData {
  bestWave: number;
  bestCaptures: number;
  coins: number;
  campaignStars: Record<number, number>; // levelId (1..30) -> 1..3 stars
  ownedPrefixes: string[];
  ownedSuffixes: string[];
  ownedBadges: string[];
  equippedTitle: {
    prefixId: string;
    suffixId: string;
    badgeId: string;
  };
}

export const TITLE_PREFIXES: TitlePart[] = [
  { id: 'p_rookie', label: '見習擦砲的', rarity: 'common' },
  { id: 'p_bankshot', label: '斜角反彈的', rarity: 'common' },
  { id: 'p_amethyst', label: '紫晶刷牆的', rarity: 'rare' },
  { id: 'p_overdrive', label: '背水超載的', rarity: 'rare' },
  { id: 'p_hourglass', label: '沙漏制霸的', rarity: 'rare' },
  { id: 'p_twin', label: '雙翼連射的', rarity: 'rare' },
  { id: 'p_god', label: '彈幕海嘯的', rarity: 'epic' },
  { id: 'p_mythic', label: '假廣告終結的', rarity: 'epic' },
];

export const TITLE_SUFFIXES: TitlePart[] = [
  { id: 's_gunner', label: '火柴人砲手', rarity: 'common' },
  { id: 's_sniper', label: '反彈狙擊手', rarity: 'common' },
  { id: 's_captain', label: '陣地指揮官', rarity: 'rare' },
  { id: 's_breaker', label: '破盾突擊長', rarity: 'rare' },
  { id: 's_master', label: '倍率煉金師', rarity: 'rare' },
  { id: 's_storm', label: '霓虹風暴王', rarity: 'rare' },
  { id: 's_marshal', label: '紫晶大元帥', rarity: 'epic' },
  { id: 's_legend', label: '極限彈幕戰神', rarity: 'epic' },
];

export const BADGE_OPTIONS: BadgeDef[] = [
  { id: 'b_cannon', icon: '💥', label: '主砲徽章', color: '#fbbf24' },
  { id: 'b_gem', icon: '💎', label: '紫晶徽章', color: '#e879f9' },
  { id: 'b_bolt', icon: '⚡', label: '超載雷電', color: '#38bdf8' },
  { id: 'b_shield', icon: '🛡️', label: '鐵壁指揮', color: '#34d399' },
  { id: 'b_crown', icon: '👑', label: '彈幕皇冠', color: '#facc15' },
];

export const GACHA_COST = 100;
const SAVE_KEY = 'stickman_barrage_save_v1';

export function getDefaultBarrageSave(): BarrageSaveData {
  return {
    bestWave: 1,
    bestCaptures: 0,
    coins: 120,
    campaignStars: {},
    ownedPrefixes: ['p_rookie'],
    ownedSuffixes: ['s_gunner'],
    ownedBadges: ['b_cannon'],
    equippedTitle: {
      prefixId: 'p_rookie',
      suffixId: 's_gunner',
      badgeId: 'b_cannon',
    },
  };
}

export function loadBarrageSave(): BarrageSaveData {
  const def = getDefaultBarrageSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return def;
    const p = JSON.parse(raw) as Partial<BarrageSaveData>;
    return {
      bestWave: Math.max(1, Number(p.bestWave || 1)),
      bestCaptures: Math.max(0, Number(p.bestCaptures || 0)),
      coins: typeof p.coins === 'number' ? p.coins : def.coins,
      campaignStars: p.campaignStars ?? {},
      ownedPrefixes:
        Array.isArray(p.ownedPrefixes) && p.ownedPrefixes.length > 0
          ? p.ownedPrefixes
          : def.ownedPrefixes,
      ownedSuffixes:
        Array.isArray(p.ownedSuffixes) && p.ownedSuffixes.length > 0
          ? p.ownedSuffixes
          : def.ownedSuffixes,
      ownedBadges:
        Array.isArray(p.ownedBadges) && p.ownedBadges.length > 0
          ? p.ownedBadges
          : def.ownedBadges,
      equippedTitle: p.equippedTitle ?? def.equippedTitle,
    };
  } catch {
    return def;
  }
}

export function saveBarrageData(data: BarrageSaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export function countBarrageStars(data: BarrageSaveData): number {
  return Object.values(data.campaignStars).reduce((acc, s) => acc + s, 0);
}

export function formatBarrageTitle(data: BarrageSaveData): { text: string; badge: BadgeDef } {
  const pre = TITLE_PREFIXES.find((p) => p.id === data.equippedTitle.prefixId) ?? TITLE_PREFIXES[0];
  const suf = TITLE_SUFFIXES.find((s) => s.id === data.equippedTitle.suffixId) ?? TITLE_SUFFIXES[0];
  const badge = BADGE_OPTIONS.find((b) => b.id === data.equippedTitle.badgeId) ?? BADGE_OPTIONS[0];
  return { text: `${pre.label}${suf.label}`, badge };
}

export function rollBarrageGacha(
  data: BarrageSaveData
): { ok: false; reason: string } | { ok: true; next: BarrageSaveData; itemLabel: string; isNew: boolean } {
  if (data.coins < GACHA_COST) {
    return { ok: false, reason: `金幣不足！需要 ${GACHA_COST} 金幣。` };
  }
  const next: BarrageSaveData = structuredClone(data);
  next.coins -= GACHA_COST;

  const unowned: { kind: 'p' | 's' | 'b'; id: string; label: string }[] = [];
  for (const p of TITLE_PREFIXES) {
    if (!next.ownedPrefixes.includes(p.id)) unowned.push({ kind: 'p', id: p.id, label: `稱號前綴「${p.label}」` });
  }
  for (const s of TITLE_SUFFIXES) {
    if (!next.ownedSuffixes.includes(s.id)) unowned.push({ kind: 's', id: s.id, label: `稱號後綴「${s.label}」` });
  }
  for (const b of BADGE_OPTIONS) {
    if (!next.ownedBadges.includes(b.id)) unowned.push({ kind: 'b', id: b.id, label: `徽章「${b.icon} ${b.label}」` });
  }

  if (unowned.length > 0) {
    const pick = unowned[Math.floor(Math.random() * unowned.length)];
    if (pick.kind === 'p') next.ownedPrefixes.push(pick.id);
    else if (pick.kind === 's') next.ownedSuffixes.push(pick.id);
    else next.ownedBadges.push(pick.id);
    saveBarrageData(next);
    return { ok: true, next, itemLabel: pick.label, isNew: true };
  }

  // All 320 combos unlocked — refund 60 coins
  next.coins += 60;
  saveBarrageData(next);
  return { ok: true, next, itemLabel: '已全圖鑑制霸！回饋 +60 金幣', isNew: false };
}
