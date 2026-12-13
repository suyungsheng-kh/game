export interface NameplateConfig {
  prefixId: string;
  suffixId: string;
  badgeId: string;
}

export interface RankRecord {
  id: string;
  date: string;
  score: number;
  iqTitle: string;
  clearedCount: number;
  totalTimeSec: number;
  nameplateText: string;
}

export interface SaveData {
  coins: number;
  towerStars: Record<number, number>;
  endlessTowerBest: number;
  highestPowerReached: number;
  unlockedPrefixes: string[];
  unlockedSuffixes: string[];
  unlockedBadges: string[];
  nameplate: NameplateConfig;
  rankRecords: RankRecord[];
}

export interface TitleOption {
  id: string;
  text: string;
  rarity: 'common' | 'rare' | 'epic';
}

export interface BadgeOption {
  id: string;
  emoji: string;
  label: string;
  bgClass: string;
  rarity: 'common' | 'rare' | 'epic';
}

export const TITLE_PREFIXES: TitleOption[] = [
  { id: 'p_rookie', text: '把 15 拿去撞 35 的', rarity: 'common' },
  { id: 'p_math', text: '數學是體育老師教的', rarity: 'common' },
  { id: 'p_greedy', text: '開局就亂撿乘二聖劍的', rarity: 'common' },
  { id: 'p_calc', text: '心算比計算機還快的', rarity: 'rare' },
  { id: 'p_shield', text: '用聖盾白嫖減半詛咒的', rarity: 'rare' },
  { id: 'p_barrel', text: '火藥桶精準破甲的', rarity: 'rare' },
  { id: 'p_99999', text: '戰力突破 99999 的', rarity: 'epic' },
  { id: 'p_god', text: '摩天塔算術支配者之', rarity: 'epic' },
];

export const TITLE_SUFFIXES: TitleOption[] = [
  { id: 's_stick', text: '爬塔見習火柴人', rarity: 'common' },
  { id: 's_actor', text: '假廣告重災演員', rarity: 'common' },
  { id: 's_slayer', text: '哥布林收割者', rarity: 'common' },
  { id: 's_paladin', text: '黃金聖殿騎士', rarity: 'rare' },
  { id: 's_tact', text: '先加後乘精算師', rarity: 'rare' },
  { id: 's_breaker', text: '魔王城破陣先鋒', rarity: 'rare' },
  { id: 's_legend', text: '無盡摩天塔霸主', rarity: 'epic' },
  { id: 's_king', text: '一刀 99999 弒神王', rarity: 'epic' },
];

export const BADGE_OPTIONS: BadgeOption[] = [
  { id: 'b_tower', emoji: '🏰', label: '摩天雙塔', bgClass: 'from-violet-500 to-purple-700', rarity: 'common' },
  { id: 'b_sword', emoji: '⚔️', label: '倍增聖劍', bgClass: 'from-amber-400 to-orange-500', rarity: 'common' },
  { id: 'b_shield', emoji: '🛡️', label: '破咒聖盾', bgClass: 'from-cyan-400 to-blue-600', rarity: 'rare' },
  { id: 'b_dragon', emoji: '🐉', label: '屠龍戰紋', bgClass: 'from-rose-500 to-red-700', rarity: 'rare' },
  { id: 'b_crown', emoji: '👑', label: '99999 至尊冠', bgClass: 'from-yellow-300 to-amber-600', rarity: 'epic' },
];

const STORAGE_KEY = 'stickman_number_tower_save_v1';

const DEFAULT_SAVE: SaveData = {
  coins: 150,
  towerStars: {},
  endlessTowerBest: 0,
  highestPowerReached: 15,
  unlockedPrefixes: ['p_rookie', 'p_math'],
  unlockedSuffixes: ['s_stick', 's_actor'],
  unlockedBadges: ['b_tower'],
  nameplate: {
    prefixId: 'p_rookie',
    suffixId: 's_stick',
    badgeId: 'b_tower',
  },
  rankRecords: [
    {
      id: 'npc_1',
      date: '官方精算師',
      score: 4450,
      iqTitle: 'IQ 220 摩天塔精算神',
      clearedCount: 6,
      totalTimeSec: 55,
      nameplateText: '心算比計算機還快的 先加後乘精算師',
    },
    {
      id: 'npc_2',
      date: '廣告演員',
      score: 680,
      iqTitle: 'IQ 12 體育老師門徒',
      clearedCount: 1,
      totalTimeSec: 85,
      nameplateText: '把 15 拿去撞 35 的 假廣告重災演員',
    },
  ],
};

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      nameplate: {
        ...DEFAULT_SAVE.nameplate,
        ...(parsed.nameplate || {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSave(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function formatNameplate(np: NameplateConfig): { fullText: string; badge: BadgeOption } {
  const p = TITLE_PREFIXES.find((x) => x.id === np.prefixId) || TITLE_PREFIXES[0];
  const s = TITLE_SUFFIXES.find((x) => x.id === np.suffixId) || TITLE_SUFFIXES[0];
  const b = BADGE_OPTIONS.find((x) => x.id === np.badgeId) || BADGE_OPTIONS[0];
  return {
    fullText: `${p.text}${s.text}`,
    badge: b,
  };
}
