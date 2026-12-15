export interface SortSaveData {
  coins: number;
  sortStars: Record<number, number>; // levelId -> 1..3
  endlessSortBest: number;
  bestPerfectTubes: number;
  bestSpeedrunSec: number | null;
  gachaOwned: string[]; // 'titleIdx-borderIdx-badgeIdx'
  activeNameplate: string;
}

export const GACHA_TITLES = [
  '見習鍊金火柴人',
  '彩虹調藥師',
  '試管魔術師',
  '零失誤純化專家',
  '盲盒透視大師',
  '元素調和宗師',
  '煉金術大魔導',
  '傳說賢者之石',
];

export const GACHA_BORDERS = [
  '#a855f7',
  '#38bdf8',
  '#facc15',
  '#34d399',
  '#f43f5e',
  '#fb923c',
  '#ec4899',
  '#22d3ee',
];

export const GACHA_BADGES = ['🧪', '⚗️', '🌈', '✨', '👑'];

const STORAGE_KEY = 'stickman_color_sort_save_v1';

export function loadSortSave(): SortSaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<SortSaveData>;
      return {
        coins: Number(p.coins ?? 120),
        sortStars: p.sortStars ?? {},
        endlessSortBest: Number(p.endlessSortBest ?? 0),
        bestPerfectTubes: Number(p.bestPerfectTubes ?? 0),
        bestSpeedrunSec: typeof p.bestSpeedrunSec === 'number' ? p.bestSpeedrunSec : null,
        gachaOwned: Array.isArray(p.gachaOwned) && p.gachaOwned.length > 0 ? p.gachaOwned : ['0-0-0'],
        activeNameplate: typeof p.activeNameplate === 'string' ? p.activeNameplate : '0-0-0',
      };
    }
  } catch {
    // ignore
  }
  return {
    coins: 120,
    sortStars: {},
    endlessSortBest: 0,
    bestPerfectTubes: 0,
    bestSpeedrunSec: null,
    gachaOwned: ['0-0-0'],
    activeNameplate: '0-0-0',
  };
}

export function persistSortSave(data: SortSaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}
