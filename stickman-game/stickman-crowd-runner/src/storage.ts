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
  { id: 'p_rookie', text: '狂撞紅門的', rarity: 'common' },
  { id: 'p_math', text: '秒算倍率的', rarity: 'common' },
  { id: 'p_wash', text: '射擊洗門王', rarity: 'rare' },
  { id: 'p_dodge', text: '鬼步閃電鋸的', rarity: 'rare' },
  { id: 'p_bridge', text: '獨木橋狂奔的', rarity: 'rare' },
  { id: 'p_plasma', text: '等離子連射的', rarity: 'rare' },
  { id: 'p_legion', text: '千人海嘯級', rarity: 'epic' },
  { id: 'p_iq250', text: '倍增算術神', rarity: 'epic' },
];

export const TITLE_SUFFIXES: NameplatePart[] = [
  { id: 's_runner', text: '火柴人小隊長', rarity: 'common' },
  { id: 's_commander', text: '藍軍總指揮', rarity: 'common' },
  { id: 's_breaker', text: '拆桶神槍手', rarity: 'rare' },
  { id: 's_giant', text: '巨魔終結者', rarity: 'rare' },
  { id: 's_slider', text: '滑門算數師', rarity: 'rare' },
  { id: 's_vanguard', text: '先鋒突擊長', rarity: 'rare' },
  { id: 's_emperor', text: '千人軍團大帝', rarity: 'epic' },
  { id: 's_legend', text: '真廣告救世主', rarity: 'epic' },
];

export const BADGE_OPTIONS: BadgeOption[] = [
  { id: 'b_run', emoji: '🏃', label: '見習領跑員', bgClass: 'from-cyan-400 to-blue-600' },
  { id: 'b_gate', emoji: '🚪', label: '倍增閘門王', bgClass: 'from-sky-400 to-indigo-600' },
  { id: 'b_barrel', emoji: '🛢️', label: '拆桶火力王', bgClass: 'from-amber-400 to-orange-600' },
  { id: 'b_saw', emoji: '⚙️', label: '閃鋸鬼步王', bgClass: 'from-rose-400 to-red-600' },
  { id: 'b_crown', emoji: '👑', label: '千軍萬馬皇', bgClass: 'from-yellow-300 to-amber-500' },
];

export interface RankRecord {
  id: string;
  date: string;
  score: number;
  stagesCleared: number;
  peakCrowd: number;
  iqTitle: string;
  nameplateText: string;
}

export interface SaveData {
  coins: number;
  runnerStars: Record<number, number>; // levelId -> 1..3
  endlessRunnerBest: number;
  peakCrowdEver: number;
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

const STORAGE_KEY = 'stickman_crowd_runner_save_v1';

export const DEFAULT_SAVE: SaveData = {
  coins: 120,
  runnerStars: {},
  endlessRunnerBest: 0,
  peakCrowdEver: 10,
  unlockedPrefixes: ['p_rookie'],
  unlockedSuffixes: ['s_runner'],
  unlockedBadges: ['b_run'],
  nameplate: {
    prefixId: 'p_rookie',
    suffixId: 's_runner',
    badgeId: 'b_run',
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
      runnerStars: parsed.runnerStars ?? {},
      endlessRunnerBest: parsed.endlessRunnerBest ?? 0,
      peakCrowdEver: parsed.peakCrowdEver ?? 10,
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
