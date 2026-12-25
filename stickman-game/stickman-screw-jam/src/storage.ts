export interface ScrewSaveData {
  coins: number;
  screwStars: Record<number, number>;
  endlessScrewBest: number;
  bestSpeedrunSec: number | null;
  totalPlatesDropped: number;
  gachaOwned: string[];
  activeNameplate: string;
}

export const GACHA_TITLES = [
  '見習拆栓火柴人',
  '氣動扳手達人',
  '鋼板重力魔術師',
  '工坊零失誤技師',
  '鎖栓破解專家',
  '齒輪工坊總工頭',
  '極速拆解大師',
  '傳說蒸汽工藝王',
];

export const GACHA_BORDERS = [
  '#f59e0b',
  '#38bdf8',
  '#f43f5e',
  '#34d399',
  '#a855f7',
  '#fb923c',
  '#22d3ee',
  '#fde047',
];

export const GACHA_BADGES = ['🔩', '🔧', '⚙️', '🛠️', '👑'];

const STORAGE_KEY = 'stickman_screw_jam_save_v1';

export function loadScrewSave(): ScrewSaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<ScrewSaveData>;
      return {
        coins: Number(p.coins ?? 120),
        screwStars: p.screwStars ?? {},
        endlessScrewBest: Number(p.endlessScrewBest ?? 0),
        bestSpeedrunSec: typeof p.bestSpeedrunSec === 'number' ? p.bestSpeedrunSec : null,
        totalPlatesDropped: Number(p.totalPlatesDropped ?? 0),
        gachaOwned: Array.isArray(p.gachaOwned) && p.gachaOwned.length > 0 ? p.gachaOwned : ['0-0-0'],
        activeNameplate: typeof p.activeNameplate === 'string' ? p.activeNameplate : '0-0-0',
      };
    }
  } catch {
    // ignore
  }
  return {
    coins: 120,
    screwStars: {},
    endlessScrewBest: 0,
    bestSpeedrunSec: null,
    totalPlatesDropped: 0,
    gachaOwned: ['0-0-0'],
    activeNameplate: '0-0-0',
  };
}

export function persistScrewSave(data: ScrewSaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}
