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
  parkingStars: Record<number, number>;
  endlessParkingBest: number;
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
  { id: 'p_rookie', text: '駕照剛考到的', rarity: 'common' },
  { id: 'p_honk', text: '在停車場瘋狂按喇叭的', rarity: 'common' },
  { id: 'p_curb', text: '老是擦撞黃黑護欄的', rarity: 'common' },
  { id: 'p_yield', text: '禮讓低頭族路人的', rarity: 'rare' },
  { id: 'p_drift', text: '秋名山一把出庫的', rarity: 'rare' },
  { id: 'p_bfs', text: '看穿四步借位死鎖的', rarity: 'rare' },
  { id: 'p_zero', text: '零擦撞完美清空的', rarity: 'epic' },
  { id: 'p_king', text: '地獄停車場統治者之', rarity: 'epic' },
];

export const TITLE_SUFFIXES: TitleOption[] = [
  { id: 's_stick', text: '火柴人新手駕駛', rarity: 'common' },
  { id: 's_sanbao', text: '廣告馬路三寶', rarity: 'common' },
  { id: 's_valet', text: '皇家泊車總管', rarity: 'common' },
  { id: 's_limo', text: '加長禮車領航員', rarity: 'rare' },
  { id: 's_rush', text: '尖峰時刻疏導王', rarity: 'rare' },
  { id: 's_tact', text: '空間推演大師', rarity: 'rare' },
  { id: 's_legend', text: '無盡車陣破關王', rarity: 'epic' },
  { id: 's_god', text: '傳說級火柴人車神', rarity: 'epic' },
];

export const BADGE_OPTIONS: BadgeOption[] = [
  { id: 'b_car', emoji: '🏎️', label: '赤紅超跑', bgClass: 'from-rose-500 to-red-600', rarity: 'common' },
  { id: 'b_taxi', emoji: '🚕', label: '閃電計程車', bgClass: 'from-amber-400 to-orange-500', rarity: 'common' },
  { id: 'b_cone', emoji: '🚧', label: '施工突破者', bgClass: 'from-orange-500 to-amber-600', rarity: 'rare' },
  { id: 'b_police', emoji: '🚓', label: '交通特勤隊', bgClass: 'from-sky-400 to-blue-600', rarity: 'rare' },
  { id: 'b_crown', emoji: '👑', label: '秋名山車神冠', bgClass: 'from-fuchsia-500 to-purple-600', rarity: 'epic' },
];

const STORAGE_KEY = 'stickman_parking_jam_save_v1';
const LEGACY_KEY = 'stickman_those_games_save_v1';

const DEFAULT_SAVE: SaveData = {
  coins: 150,
  parkingStars: {},
  endlessParkingBest: 0,
  unlockedPrefixes: ['p_rookie', 'p_honk'],
  unlockedSuffixes: ['s_stick', 's_sanbao'],
  unlockedBadges: ['b_car'],
  nameplate: {
    prefixId: 'p_rookie',
    suffixId: 's_stick',
    badgeId: 'b_car',
  },
  rankRecords: [
    {
      id: 'npc_1',
      date: '官方車神',
      score: 4100,
      iqTitle: 'S 級秋名山車神',
      clearedCount: 5,
      totalTimeSec: 58,
      nameplateText: '秋名山一把出庫的 皇家泊車總管',
    },
    {
      id: 'npc_2',
      date: '廣告三寶',
      score: 700,
      iqTitle: '雞腿駕照實習生',
      clearedCount: 1,
      totalTimeSec: 92,
      nameplateText: '在停車場瘋狂按喇叭的 廣告馬路三寶',
    },
  ],
};

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const validPrefix = TITLE_PREFIXES.some((p) => p.id === parsed.nameplate?.prefixId)
      ? parsed.nameplate!.prefixId
      : DEFAULT_SAVE.nameplate.prefixId;
    const validSuffix = TITLE_SUFFIXES.some((s) => s.id === parsed.nameplate?.suffixId)
      ? parsed.nameplate!.suffixId
      : DEFAULT_SAVE.nameplate.suffixId;
    const validBadge = BADGE_OPTIONS.some((b) => b.id === parsed.nameplate?.badgeId)
      ? parsed.nameplate!.badgeId
      : DEFAULT_SAVE.nameplate.badgeId;

    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      unlockedPrefixes: Array.from(new Set([...DEFAULT_SAVE.unlockedPrefixes, ...(parsed.unlockedPrefixes || []).filter((id) => TITLE_PREFIXES.some((p) => p.id === id))])),
      unlockedSuffixes: Array.from(new Set([...DEFAULT_SAVE.unlockedSuffixes, ...(parsed.unlockedSuffixes || []).filter((id) => TITLE_SUFFIXES.some((s) => s.id === id))])),
      unlockedBadges: Array.from(new Set([...DEFAULT_SAVE.unlockedBadges, ...(parsed.unlockedBadges || []).filter((id) => BADGE_OPTIONS.some((b) => b.id === id))])),
      nameplate: {
        prefixId: validPrefix,
        suffixId: validSuffix,
        badgeId: validBadge,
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
