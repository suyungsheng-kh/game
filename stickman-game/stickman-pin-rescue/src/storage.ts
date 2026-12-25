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
  pinStars: Record<number, number>;
  endlessPinBest: number;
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
  { id: 'p_rookie', text: '看著廣告手癢的', rarity: 'common' },
  { id: 'p_lava', text: '總是被岩漿燙熟的', rarity: 'common' },
  { id: 'p_acid', text: '差點往強酸倒水的', rarity: 'common' },
  { id: 'p_calm', text: '冷靜觀察機關的', rarity: 'rare' },
  { id: 'p_water', text: '精通水火化黑曜石的', rarity: 'rare' },
  { id: 'p_spring', text: '彈簧空投炸彈的', rarity: 'rare' },
  { id: 'p_iq200', text: '智商突破 250 的', rarity: 'epic' },
  { id: 'p_buster', text: '假廣告終結者之', rarity: 'epic' },
];

export const TITLE_SUFFIXES: TitleOption[] = [
  { id: 's_stick', text: '拔針見習生', rarity: 'common' },
  { id: 's_actor', text: '廣告失敗演員', rarity: 'common' },
  { id: 's_pin', text: '拔插銷達人', rarity: 'common' },
  { id: 's_savior', text: '雙人質救援王', rarity: 'rare' },
  { id: 's_knight', text: '聖劍勇者火柴人', rarity: 'rare' },
  { id: 's_phys', text: '流體力學大師', rarity: 'rare' },
  { id: 's_legend', text: '無盡地牢傳奇', rarity: 'epic' },
  { id: 's_god', text: 'IQ 300 機關之神', rarity: 'epic' },
];

export const BADGE_OPTIONS: BadgeOption[] = [
  { id: 'b_stick', emoji: '🏃', label: '經典火柴人', bgClass: 'from-amber-400 to-orange-500', rarity: 'common' },
  { id: 'b_pin', emoji: '📍', label: '黃金插銷', bgClass: 'from-yellow-300 to-amber-500', rarity: 'common' },
  { id: 'b_sword', emoji: '⚔️', label: '勇者聖劍', bgClass: 'from-cyan-400 to-blue-600', rarity: 'rare' },
  { id: 'b_heart', emoji: '💖', label: '完美救援', bgClass: 'from-pink-500 to-rose-600', rarity: 'rare' },
  { id: 'b_crown', emoji: '👑', label: 'IQ 傳奇王冠', bgClass: 'from-fuchsia-500 to-purple-600', rarity: 'epic' },
];

const STORAGE_KEY = 'stickman_pin_rescue_save_v1';
const LEGACY_KEY = 'stickman_those_games_save_v1';

const DEFAULT_SAVE: SaveData = {
  coins: 150,
  pinStars: {},
  endlessPinBest: 0,
  unlockedPrefixes: ['p_rookie', 'p_lava'],
  unlockedSuffixes: ['s_stick', 's_actor'],
  unlockedBadges: ['b_stick'],
  nameplate: {
    prefixId: 'p_rookie',
    suffixId: 's_stick',
    badgeId: 'b_stick',
  },
  rankRecords: [
    {
      id: 'npc_1',
      date: '官方示範',
      score: 4350,
      iqTitle: 'IQ 190 火柴人傳奇智將',
      clearedCount: 6,
      totalTimeSec: 64,
      nameplateText: '冷靜觀察機關的 拔插銷達人',
    },
    {
      id: 'npc_2',
      date: '廣告演員',
      score: 750,
      iqTitle: 'IQ 15 廣告演員',
      clearedCount: 1,
      totalTimeSec: 88,
      nameplateText: '總是被岩漿燙熟的 廣告失敗演員',
    },
  ],
};

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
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
