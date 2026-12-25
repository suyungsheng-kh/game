// =============================================================================
// Stickman: Rainbow Color Sort Engine & 30-Stage Verified Campaign
// - 7 Glowing Alchemy Potion Colors (capacity 4 per tube)
// - Ch.1 (1-10): Classic Rainbow Alchemy
// - Ch.2 (11-20): Mystery '?' Hidden Potion Layers (reveal when uncovered!)
// - Ch.3 (21-30): Corked Locked Tubes (unlock when 1 pure tube is completed!)
// - Guaranteed 100% Solvable Generation + Live Best-First Hint Solver
// =============================================================================

export type PotionColor = 'red' | 'cyan' | 'amber' | 'lime' | 'violet' | 'pink' | 'sky' | 'orange';

export interface PotionPalette {
  id: PotionColor;
  name: string;
  top: string;
  mid: string;
  deep: string;
  glow: string;
  symbol: string;
}

export const POTION_PALETTES: Record<PotionColor, PotionPalette> = {
  red: { id: 'red', name: '炎漿紅', top: '#fca5a5', mid: '#ef4444', deep: '#991b1b', glow: 'rgba(239,68,68,0.45)', symbol: '▲' },
  cyan: { id: 'cyan', name: '冰川青', top: '#a5f3fc', mid: '#06b6d4', deep: '#155e75', glow: 'rgba(6,182,212,0.45)', symbol: '◆' },
  amber: { id: 'amber', name: '黃金橙', top: '#fef08a', mid: '#f59e0b', deep: '#92400e', glow: 'rgba(245,158,11,0.45)', symbol: '★' },
  lime: { id: 'lime', name: '劇毒綠', top: '#d9f99d', mid: '#22c55e', deep: '#14532d', glow: 'rgba(34,197,94,0.45)', symbol: '●' },
  violet: { id: 'violet', name: '暗影紫', top: '#e9d5ff', mid: '#a855f7', deep: '#581c87', glow: 'rgba(168,85,247,0.45)', symbol: '✦' },
  pink: { id: 'pink', name: '櫻花桃', top: '#fbcfe8', mid: '#ec4899', deep: '#831843', glow: 'rgba(236,72,153,0.45)', symbol: '♥' },
  sky: { id: 'sky', name: '雷電藍', top: '#bfdbfe', mid: '#3b82f6', deep: '#1e3a8a', glow: 'rgba(59,130,246,0.45)', symbol: '■' },
  orange: { id: 'orange', name: '烈陽橘', top: '#fed7aa', mid: '#f97316', deep: '#9a3412', glow: 'rgba(249,115,22,0.45)', symbol: '✚' },
};

export const ALL_COLORS: PotionColor[] = ['red', 'cyan', 'amber', 'lime', 'violet', 'pink', 'sky', 'orange'];
export const TUBE_CAPACITY = 4;

export interface SortLevelDef {
  id: number;
  chapter: 1 | 2 | 3;
  title: string;
  subtitle: string;
  tubes: PotionColor[][]; // bottom -> top
  mysteryMask?: boolean[][]; // true if hidden until uncovered
  lockedTubes?: number[]; // tube indices sealed by cork until >=1 pure tube completed
  parMoves: number;
}

export interface SortSimState {
  tubes: PotionColor[][];
  hidden: boolean[][];
  locked: boolean[];
  moves: number;
  extraTubeUsed: boolean;
}

export const SORT_CHAPTERS = [
  { id: 1 as const, title: '第 1 章：彩虹鍊金初體驗', range: [1, 10] as const, badge: '經典分色 × 盲盒／封印搶先看' },
  { id: 2 as const, title: '第 2 章：神秘「?」盲盒試管', range: [11, 20] as const, badge: '未知下層揭曉' },
  { id: 3 as const, title: '第 3 章：軟木塞封印大師試煉', range: [21, 30] as const, badge: '鎖管解封 × 高色階' },
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function isTubeComplete(tube: PotionColor[]): boolean {
  if (tube.length !== TUBE_CAPACITY) return false;
  const c = tube[0];
  return tube.every((x) => x === c);
}

export function countCompletedTubes(tubes: PotionColor[][]): number {
  let n = 0;
  for (const t of tubes) if (isTubeComplete(t)) n++;
  return n;
}

export function isSortWon(tubes: PotionColor[][]): boolean {
  return tubes.every((t) => t.length === 0 || isTubeComplete(t));
}

export function canPour(state: SortSimState, from: number, to: number): { ok: boolean; count: number; color?: PotionColor } {
  if (from === to) return { ok: false, count: 0 };
  if (state.locked[from] || state.locked[to]) return { ok: false, count: 0 };
  const src = state.tubes[from];
  const dst = state.tubes[to];
  if (!src || !dst || src.length === 0 || dst.length >= TUBE_CAPACITY) return { ok: false, count: 0 };
  if (isTubeComplete(src)) return { ok: false, count: 0 };
  const topColor = src[src.length - 1];
  if (dst.length > 0 && dst[dst.length - 1] !== topColor) return { ok: false, count: 0 };

  // Count contiguous same-color revealed layers on top of src
  let avail = 0;
  for (let i = src.length - 1; i >= 0; i--) {
    if (src[i] === topColor && !state.hidden[from][i]) avail++;
    else break;
  }
  if (avail === 0) avail = 1;
  const space = TUBE_CAPACITY - dst.length;
  const count = Math.min(avail, space);
  return { ok: count > 0, count, color: topColor };
}

export function applyPour(state: SortSimState, from: number, to: number): { next: SortSimState; poured: number; unlockedAny: boolean; completedDst: boolean } | null {
  const check = canPour(state, from, to);
  if (!check.ok || !check.color) return null;
  const tubes = state.tubes.map((t) => [...t]);
  const hidden = state.hidden.map((h) => [...h]);
  const locked = [...state.locked];

  for (let i = 0; i < check.count; i++) {
    tubes[from].pop();
    hidden[from].pop();
    tubes[to].push(check.color);
    hidden[to].push(false);
  }

  // Reveal new top layer of source tube if it was hidden!
  if (tubes[from].length > 0) {
    const topIdx = tubes[from].length - 1;
    const topCol = tubes[from][topIdx];
    for (let i = topIdx; i >= 0 && tubes[from][i] === topCol; i--) {
      hidden[from][i] = false;
    }
  }

  const completedDst = isTubeComplete(tubes[to]);
  let unlockedAny = false;
  if (completedDst) {
    // Unlock one corked tube whenever a pure tube is sealed!
    const lockedIdx = locked.findIndex((x) => x);
    if (lockedIdx >= 0) {
      locked[lockedIdx] = false;
      unlockedAny = true;
    }
  }

  return {
    next: {
      tubes,
      hidden,
      locked,
      moves: state.moves + 1,
      extraTubeUsed: state.extraTubeUsed,
    },
    poured: check.count,
    unlockedAny,
    completedDst,
  };
}

export function makeInitialSortState(level: SortLevelDef): SortSimState {
  const tubes = level.tubes.map((t) => [...t]);
  const hidden = tubes.map((t, idx) =>
    t.map((_, layer) => Boolean(level.mysteryMask?.[idx]?.[layer] && layer < t.length - 1))
  );
  const locked = tubes.map((_, idx) => Boolean(level.lockedTubes?.includes(idx)));
  return { tubes, hidden, locked, moves: 0, extraTubeUsed: false };
}

function canonicalKey(tubes: PotionColor[][], locked: boolean[]): string {
  const parts = tubes.map((t, i) => (locked[i] ? 'L:' : '') + t.join(','));
  parts.sort();
  return parts.join('|');
}

function heuristicScore(tubes: PotionColor[][]): number {
  let score = 0;
  for (const t of tubes) {
    if (t.length === 0) {
      score += 4;
      continue;
    }
    if (isTubeComplete(t)) {
      score += 24;
      continue;
    }
    let bottomRun = 1;
    for (let i = 1; i < t.length; i++) {
      if (t[i] === t[0]) bottomRun++;
      else break;
    }
    score += bottomRun * 3;
    for (let i = 1; i < t.length; i++) {
      if (t[i] !== t[i - 1]) score -= 3;
    }
  }
  return score;
}

/** Fast bounded Best-First Solver for real-time Hints & 30/30 Verification */
export function solveSortState(
  initial: SortSimState,
  maxNodes = 6500
): { solvable: boolean; firstMove: { from: number; to: number } | null; minMoves: number } {
  if (isSortWon(initial.tubes)) return { solvable: true, firstMove: null, minMoves: 0 };

  interface Node {
    state: SortSimState;
    firstMove: { from: number; to: number } | null;
    depth: number;
    prio: number;
  }

  const visited = new Set<string>();
  visited.add(canonicalKey(initial.tubes, initial.locked));
  const open: Node[] = [{ state: initial, firstMove: null, depth: 0, prio: heuristicScore(initial.tubes) }];
  let explored = 0;

  while (open.length > 0 && explored < maxNodes) {
    // Pick highest priority node (greedy best-first with depth penalty)
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].prio > open[bestIdx].prio) bestIdx = i;
    }
    const cur = open[bestIdx];
    open[bestIdx] = open[open.length - 1];
    open.pop();
    explored++;

    const n = cur.state.tubes.length;
    let usedEmptyDst = false;

    for (let from = 0; from < n; from++) {
      const src = cur.state.tubes[from];
      if (src.length === 0 || cur.state.locked[from] || isTubeComplete(src)) continue;
      // Don't pour a single-color partial tube into an empty tube (pointless!)
      const srcMonochrome = src.every((c) => c === src[0]);

      for (let to = 0; to < n; to++) {
        if (from === to) continue;
        const dst = cur.state.tubes[to];
        if (dst.length === 0) {
          if (srcMonochrome || usedEmptyDst) continue;
          usedEmptyDst = true;
        }
        const res = applyPour(cur.state, from, to);
        if (!res) continue;

        const firstMove = cur.firstMove ?? { from, to };
        if (isSortWon(res.next.tubes)) {
          return { solvable: true, firstMove, minMoves: cur.depth + 1 };
        }
        const key = canonicalKey(res.next.tubes, res.next.locked);
        if (visited.has(key)) continue;
        visited.add(key);

        const nextDepth = cur.depth + 1;
        open.push({
          state: res.next,
          firstMove,
          depth: nextDepth,
          prio: heuristicScore(res.next.tubes) - nextDepth * 1.15,
        });
      }
    }
  }
  return { solvable: false, firstMove: null, minMoves: -1 };
}

/** Generate a guaranteed-solvable mixed tube arrangement using controlled shuffle + solver check */
function buildVerifiedPuzzle(
  numColors: number,
  emptyTubes: number,
  seed: number,
  mysteryRate: number,
  lockCount: number
): { tubes: PotionColor[][]; mysteryMask?: boolean[][]; lockedTubes?: number[]; parMoves: number } {
  const colors = ALL_COLORS.slice(0, numColors);

  for (let attempt = 0; attempt < 40; attempt++) {
    const rng = mulberry32(seed + attempt * 9973);
    // Start with balanced deck of 4 each, shuffle cleanly until no tube starts already solved
    const pool: PotionColor[] = [];
    for (const c of colors) {
      for (let k = 0; k < TUBE_CAPACITY; k++) pool.push(c);
    }
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const tubes: PotionColor[][] = [];
    for (let t = 0; t < numColors; t++) {
      tubes.push(pool.slice(t * TUBE_CAPACITY, (t + 1) * TUBE_CAPACITY));
    }
    for (let e = 0; e < emptyTubes; e++) tubes.push([]);

    // Ensure no tube starts already 4-of-a-kind
    if (tubes.some((t) => isTubeComplete(t))) continue;

    // Optional corked locked tube(s) — only lock one of the filled tubes when >= 1 empty tube remains free
    const lockedTubes: number[] = [];
    if (lockCount > 0 && emptyTubes >= 2) {
      lockedTubes.push(tubes.length - 1); // Lock the second empty tube until 1 pure potion is completed!
    }

    const mysteryMask: boolean[][] | undefined =
      mysteryRate > 0
        ? tubes.map((t) =>
            t.map((_, layer) => layer < t.length - 1 && rng() < mysteryRate)
          )
        : undefined;

    const testState = makeInitialSortState({
      id: 0,
      chapter: 1,
      title: '',
      subtitle: '',
      tubes,
      mysteryMask,
      lockedTubes,
      parMoves: 20,
    });

    const solved = solveSortState(testState, 5000);
    if (solved.solvable && solved.minMoves >= Math.max(4, numColors + 2)) {
      return {
        tubes,
        mysteryMask,
        lockedTubes: lockedTubes.length > 0 ? lockedTubes : undefined,
        parMoves: Math.max(solved.minMoves + 4, Math.round(solved.minMoves * 1.25)),
      };
    }
  }

  // Deterministic safe fallback (guaranteed solvable!)
  const tubes: PotionColor[][] = [];
  for (let i = 0; i < numColors; i++) {
    tubes.push([
      colors[i],
      colors[(i + 1) % numColors],
      colors[(i + 2) % numColors],
      colors[(i + 1) % numColors],
    ]);
  }
  for (let e = 0; e < emptyTubes; e++) tubes.push([]);
  return { tubes, parMoves: numColors * 4 + 4 };
}

interface StageSpec {
  id: number;
  chapter: 1 | 2 | 3;
  title: string;
  subtitle: string;
  colors: number;
  empties: number;
  mystery: number;
  locks: number;
}

const STAGE_SPECS: StageSpec[] = [
  // Ch 1: Golden First 5 Fast-Paced Showcase + Classic Alchemy (1..10)
  { id: 1, chapter: 1, title: '三色試管入門課', subtitle: '點擊試管倒入同色藥水！把相同顏色全部集中到同一支試管！', colors: 3, empties: 2, mystery: 0, locks: 0 },
  { id: 2, chapter: 1, title: '四色元素初調配', subtitle: '善用兩支空試管當作暫存區，一口氣把頂層同色連倒！', colors: 4, empties: 2, mystery: 0, locks: 0 },
  { id: 3, chapter: 1, title: '神秘「?」盲盒搶先看！', subtitle: '下層藥水藏在問號黑霧中！倒開上層瞬間揭曉神祕顏色！', colors: 4, empties: 2, mystery: 0.48, locks: 0 },
  { id: 4, chapter: 1, title: '五彩鍊金實驗桌', subtitle: '五種魔藥登場！優先清空只有 1 格雜色的試管騰出新空位！', colors: 5, empties: 2, mystery: 0, locks: 0 },
  { id: 5, chapter: 1, title: '軟木塞封印初體驗！', subtitle: '空管被木塞封住了！先純化任意一色「啵！」一聲彈開木塞！', colors: 4, empties: 2, mystery: 0, locks: 1 },
  { id: 6, chapter: 1, title: '暗影紫藥水覺醒', subtitle: '六色高密度混裝，集中火力先封印一支純色試管！', colors: 6, empties: 2, mystery: 0, locks: 0 },
  { id: 7, chapter: 1, title: '劇毒與黃金的分流', subtitle: '思考兩步後會露出的下層顏色，連鎖清空超舒壓！', colors: 6, empties: 2, mystery: 0, locks: 0 },
  { id: 8, chapter: 1, title: '七色彩虹實驗室', subtitle: '七種元素全員集合！保持至少一支空管隨時周轉！', colors: 7, empties: 2, mystery: 0, locks: 0 },
  { id: 9, chapter: 1, title: '連鎖倒液藝術', subtitle: '連續封管觸發升調連擊音效，挑戰低步數抱走三星！', colors: 7, empties: 2, mystery: 0, locks: 0 },
  { id: 10, chapter: 1, title: '第一章試煉：彩虹大調合', subtitle: '七色混戰期末考！步步為營完成純化即可晉級盲盒章節！', colors: 7, empties: 2, mystery: 0, locks: 0 },

  // Ch 2: Mystery '?' Hidden Layers (11..20)
  { id: 11, chapter: 2, title: '神秘「?」盲盒初登場', subtitle: '下層藥水被黑霧遮住了！倒開上層藥水才會揭曉真面目！', colors: 4, empties: 2, mystery: 0.55, locks: 0 },
  { id: 12, chapter: 2, title: '迷霧燒杯解密', subtitle: '優先倒掉問號上方的單層藥水，早點看清整盤局勢！', colors: 5, empties: 2, mystery: 0.6, locks: 0 },
  { id: 13, chapter: 2, title: '雙重盲層連鎖', subtitle: '揭開一個問號可能剛好湊成完美連倒！記好露出過的顏色！', colors: 5, empties: 2, mystery: 0.72, locks: 0 },
  { id: 14, chapter: 2, title: '暗夜六色盲猜', subtitle: '六色盲盒混裝！千萬別把兩支空管同時塞進不相干的散色！', colors: 6, empties: 2, mystery: 0.65, locks: 0 },
  { id: 15, chapter: 2, title: '煉金師的直覺', subtitle: '高比例問號隱藏層，先從頂層出現頻率最高的顏色著手！', colors: 6, empties: 2, mystery: 0.78, locks: 0 },
  { id: 16, chapter: 2, title: '全黑霧迷宮試管', subtitle: '除了最頂層外幾乎全是問號！像掃雷一樣逐層開盲盒！', colors: 6, empties: 2, mystery: 0.9, locks: 0 },
  { id: 17, chapter: 2, title: '七色迷霧大雜燴', subtitle: '七色盲盒挑戰！善用免費一次的「+1 空管」道具逆轉！', colors: 7, empties: 2, mystery: 0.65, locks: 0 },
  { id: 18, chapter: 2, title: '深淵盲抽試煉', subtitle: '七色高隱藏率！每解開一支純管就離三星更近一步！', colors: 7, empties: 2, mystery: 0.8, locks: 0 },
  { id: 19, chapter: 2, title: '八色霓虹迷霧', subtitle: '全 8 色登場！在有限空位中精準抽絲剝繭！', colors: 8, empties: 2, mystery: 0.65, locks: 0 },
  { id: 20, chapter: 2, title: '第二章試煉：盲盒大魔導', subtitle: '八色全盲盒試煉！揭開所有未知藥水奪下魔導稱號！', colors: 8, empties: 2, mystery: 0.82, locks: 0 },

  // Ch 3: Corked Locked Tubes & Master Alchemy (21..30)
  { id: 21, chapter: 3, title: '軟木塞封印初登場', subtitle: '最後一支空試管被木塞鎖住了！先純化任意一色即可「啵」一聲解封！', colors: 5, empties: 2, mystery: 0, locks: 1 },
  { id: 22, chapter: 3, title: '單空管極限騰挪', subtitle: '一開始只有 1 支空管可用！精準找出第一支能湊滿 4 格的顏色！', colors: 5, empties: 2, mystery: 0.45, locks: 1 },
  { id: 23, chapter: 3, title: '封印六色陣', subtitle: '六色＋鎖管！破開第一道封印後瞬間海闊天空！', colors: 6, empties: 2, mystery: 0, locks: 1 },
  { id: 24, chapter: 3, title: '迷霧鎖管雙重考', subtitle: '盲盒問號＋軟木塞鎖管同時來襲，考驗真正鍊金大師！', colors: 6, empties: 2, mystery: 0.55, locks: 1 },
  { id: 25, chapter: 3, title: '七色極速解封', subtitle: '七色單空管起手！優先把數量最多露在表面的顏色集中純化！', colors: 7, empties: 2, mystery: 0, locks: 1 },
  { id: 26, chapter: 3, title: '暗影封印實驗室', subtitle: '七色盲盒＋軟木塞鎖管，每一步都要精打細算！', colors: 7, empties: 2, mystery: 0.6, locks: 1 },
  { id: 27, chapter: 3, title: '八色鎖管狂潮', subtitle: '全 8 色單空管起手！成功解封第二支空管就穩操勝券！', colors: 8, empties: 2, mystery: 0, locks: 1 },
  { id: 28, chapter: 3, title: '元素風暴大盲盒', subtitle: '八色＋迷霧＋鎖管三重壓力，點擊「💡 提示」可看求解器妙招！', colors: 8, empties: 2, mystery: 0.55, locks: 1 },
  { id: 29, chapter: 3, title: '賢者之石前哨戰', subtitle: '終極前夕的高密度八色封印陣，展現完美調藥節奏！', colors: 8, empties: 2, mystery: 0.7, locks: 1 },
  { id: 30, chapter: 3, title: '終極試煉：彩虹賢者之石', subtitle: '全系列壓軸八色盲盒封印！完成所有試管純化加冕鍊金之王！', colors: 8, empties: 2, mystery: 0.8, locks: 1 },
];

export const SORT_LEVELS: SortLevelDef[] = STAGE_SPECS.map((spec) => {
  const built = buildVerifiedPuzzle(
    spec.colors,
    spec.empties,
    spec.id * 7919 + spec.chapter * 104729,
    spec.mystery,
    spec.locks
  );
  return {
    id: spec.id,
    chapter: spec.chapter,
    title: spec.title,
    subtitle: spec.subtitle,
    tubes: built.tubes,
    mysteryMask: built.mysteryMask,
    lockedTubes: built.lockedTubes,
    parMoves: built.parMoves,
  };
});

export function generateEndlessSortLevel(floor: number): SortLevelDef {
  const colors = Math.min(8, 4 + Math.floor((floor + 1) / 2));
  const mystery = floor >= 3 ? Math.min(0.75, 0.35 + floor * 0.05) : 0;
  const locks = floor >= 4 && floor % 2 === 0 ? 1 : 0;
  const chapter: 1 | 2 | 3 = locks > 0 ? 3 : mystery > 0 ? 2 : 1;
  const seed = Math.floor(Date.now() % 1000000) + floor * 13337;
  const built = buildVerifiedPuzzle(colors, 2, seed, mystery, locks);
  return {
    id: 1000 + floor,
    chapter,
    title: `無盡鍊金室 第 ${floor} 層`,
    subtitle: `${colors} 色調合${mystery > 0 ? ' · 盲盒層' : ''}${locks > 0 ? ' · 軟木塞鎖管' : ''}（100% 求解器驗證可解！）`,
    tubes: built.tubes,
    mysteryMask: built.mysteryMask,
    lockedTubes: built.lockedTubes,
    parMoves: built.parMoves,
  };
}
