export interface NameplatePart {
  id: string;
  text: string;
  rarity: 'common' | 'rare' | 'epic';
}

export interface BadgeOption {
  id: string;
  emoji: string;
  label: string;
  bgClass: string;
}

export const TITLE_PREFIXES: NameplatePart[] = [
  { id: 'p_rookie', text: '手抖描邊的', rarity: 'common' },
  { id: 'p_calm', text: '一筆封神的', rarity: 'common' },
  { id: 'p_ink', text: '省墨大師級', rarity: 'rare' },
  { id: 'p_arch', text: '鋼鐵穹頂的', rarity: 'rare' },
  { id: 'p_anchor', text: '鐵釘吊掛的', rarity: 'rare' },
  { id: 'p_ramp', text: '斜坡導流的', rarity: 'rare' },
  { id: 'p_davinci', text: '達文西附體的', rarity: 'epic' },
  { id: 'p_iq250', text: '蜂群剋星', rarity: 'epic' },
];

export const TITLE_SUFFIXES: NameplatePart[] = [
  { id: 's_stickman', text: '火柴人畫師', rarity: 'common' },
  { id: 's_shield', text: '護罩建築師', rarity: 'common' },
  { id: 's_beekeeper', text: '養蜂場終結者', rarity: 'rare' },
  { id: 's_bridge', text: '岩漿造橋王', rarity: 'rare' },
  { id: 's_wind', text: '抗風工程師', rarity: 'rare' },
  { id: 's_twin', text: '雙人質救星', rarity: 'rare' },
  { id: 's_legend', text: '神筆救世主', rarity: 'epic' },
  { id: 's_god', text: '牛頓本人', rarity: 'epic' },
];

export const BADGE_OPTIONS: BadgeOption[] = [
  { id: 'b_pencil', emoji: '✏️', label: '見習神筆', bgClass: 'from-emerald-400 to-teal-600' },
  { id: 'b_bee', emoji: '🐝', label: '蜂群剋星', bgClass: 'from-amber-400 to-orange-500' },
  { id: 'b_dome', emoji: '🛡️', label: '鋼鐵穹頂', bgClass: 'from-sky-400 to-blue-600' },
  { id: 'b_rock', emoji: '🪨', label: '擋石奇才', bgClass: 'from-slate-400 to-slate-600' },
  { id: 'b_crown', emoji: '👑', label: '神筆畫聖', bgClass: 'from-yellow-300 to-amber-500' },
];

export interface RankRecord {
  id: string;
  date: string;
  score: number;
  stagesCleared: number;
  avgInkLeftPct: number;
  totalSec: number;
  iqTitle: string;
  nameplateText: string;
}

export interface SaveData {
  coins: number;
  drawStars: Record<number, number>; // levelId -> 1..3
  endlessDrawBest: number;
  unlockedPrefixes: string[];
  unlockedSuffixes: string[];
  unlockedBadges: string[];
  nameplate: {
    prefixId: string;
    suffixId: string;
    badgeId: string;
  };
  rankRecords: RankRecord[];
}

const STORAGE_KEY = 'stickman_draw_rescue_save_v1';

export const DEFAULT_SAVE: SaveData = {
  coins: 120,
  drawStars: {},
  endlessDrawBest: 0,
  unlockedPrefixes: ['p_rookie'],
  unlockedSuffixes: ['s_stickman'],
  unlockedBadges: ['b_pencil'],
  nameplate: {
    prefixId: 'p_rookie',
    suffixId: 's_stickman',
    badgeId: 'b_pencil',
  },
  rankRecords: [],
};

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      drawStars: parsed.drawStars ?? {},
      endlessDrawBest: parsed.endlessDrawBest ?? 0,
      nameplate: { ...DEFAULT_SAVE.nameplate, ...(parsed.nameplate ?? {}) },
      unlockedPrefixes: parsed.unlockedPrefixes ?? DEFAULT_SAVE.unlockedPrefixes,
      unlockedSuffixes: parsed.unlockedSuffixes ?? DEFAULT_SAVE.unlockedSuffixes,
      unlockedBadges: parsed.unlockedBadges ?? DEFAULT_SAVE.unlockedBadges,
      rankRecords: parsed.rankRecords ?? [],
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSave(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function formatNameplate(np: SaveData['nameplate']): {
  fullText: string;
  badge: BadgeOption;
} {
  const prefix = TITLE_PREFIXES.find((p) => p.id === np.prefixId) ?? TITLE_PREFIXES[0];
  const suffix = TITLE_SUFFIXES.find((s) => s.id === np.suffixId) ?? TITLE_SUFFIXES[0];
  const badge = BADGE_OPTIONS.find((b) => b.id === np.badgeId) ?? BADGE_OPTIONS[0];
  return {
    fullText: `${prefix.text}${suffix.text}`,
    badge,
  };
}
