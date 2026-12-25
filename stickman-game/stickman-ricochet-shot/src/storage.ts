export interface RicochetSaveData {
  coins: number;
  ricochetStars: Record<number, number>;
  endlessRicochetBest: number;
  bestBankKills: number;
  bestSpeedrunSec: number | null;
  gachaOwned: string[];
  activeNameplate: string;
}

export const GACHA_TITLES = [
  '見習神槍手',
  '反彈幾何師',
  '一彈雙殺特務',
  '爆破狙擊手',
  '傳送門幽靈',
  '子彈轉彎魔術師',
  '黃金鷹眼教官',
  '傳說一發入魂王',
];

export const GACHA_BORDERS = [
  '#f43f5e',
  '#facc15',
  '#38bdf8',
  '#34d399',
  '#c084fc',
  '#fb923c',
  '#22d3ee',
  '#fde047',
];

export const GACHA_BADGES = ['🏹', '🎯', '💥', '🌀', '👑'];

const STORAGE_KEY = 'stickman_ricochet_shot_save_v1';

export function loadRicochetSave(): RicochetSaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<RicochetSaveData>;
      return {
        coins: Number(p.coins ?? 120),
        ricochetStars: p.ricochetStars ?? {},
        endlessRicochetBest: Number(p.endlessRicochetBest ?? 0),
        bestBankKills: Number(p.bestBankKills ?? 0),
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
    ricochetStars: {},
    endlessRicochetBest: 0,
    bestBankKills: 0,
    bestSpeedrunSec: null,
    gachaOwned: ['0-0-0'],
    activeNameplate: '0-0-0',
  };
}

export function persistRicochetSave(data: RicochetSaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}
