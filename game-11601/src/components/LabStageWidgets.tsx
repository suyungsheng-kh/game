import React, { useState, useEffect } from 'react';
import { LabVisualType } from '../types/game';
import { soundEngine } from '../utils/sound';

interface LabStageWidgetsProps {
  visualType: LabVisualType;
  blocksVerified: boolean;
  runCount: number;
  onInteractiveGoalMet: () => void;
  interactiveGoalMet: boolean;
}

const WHITE_NOTES = [
  { idx: 1, name: 'DO', midi: 60, x: -116 },
  { idx: 2, name: 'RE', midi: 62, x: -85 },
  { idx: 3, name: 'MI', midi: 64, x: -54 },
  { idx: 4, name: 'FA', midi: 65, x: -23 },
  { idx: 5, name: 'SOL', midi: 67, x: 8 },
  { idx: 6, name: 'LA', midi: 69, x: 39 },
  { idx: 7, name: 'SI', midi: 71, x: 70 },
  { idx: 8, name: 'DO2', midi: 72, x: 101 },
  { idx: 9, name: 'RE2', midi: 74, x: 132 },
  { idx: 10, name: 'MI2', midi: 76, x: 163 },
];

const BLACK_NOTES = [
  { idx: 1, name: 'DO#', midi: 61, slot: 1, x: -101 },
  { idx: 2, name: 'RE#', midi: 63, slot: 2, x: -70 },
  { idx: 3, name: 'FA#', midi: 66, slot: 4, x: -8 },
  { idx: 4, name: 'SOL#', midi: 68, slot: 5, x: 23 },
  { idx: 5, name: 'LA#', midi: 70, slot: 6, x: 54 },
  { idx: 6, name: 'DO#2', midi: 73, slot: 8, x: 116 },
  { idx: 7, name: 'RE#2', midi: 75, slot: 9, x: 147 },
];

const CARD_IMAGE_BY_RANK: Record<number, string> = {
  1: './assets/cards/cardSpadesA.png',
  2: './assets/cards/cardSpades2.png',
  3: './assets/cards/cardSpades3.png',
  4: './assets/cards/cardSpades4.png',
  5: './assets/cards/cardSpades5.png',
  6: './assets/cards/cardSpades6.png',
  7: './assets/cards/cardSpades7.png',
  8: './assets/cards/cardSpades8.png',
  9: './assets/cards/cardSpades9.png',
  10: './assets/cards/cardSpades10.png',
  11: './assets/cards/cardSpadesJ.png',
  12: './assets/cards/cardSpadesQ.png',
  13: './assets/cards/cardSpadesK.png',
};

export const LabStageWidgets: React.FC<LabStageWidgetsProps> = ({
  visualType,
  blocksVerified,
  runCount,
  onInteractiveGoalMet,
  interactiveGoalMet,
}) => {
  /* ------------------------------------------------------------------------
   * 1. LOCKER ARRAY (M05)
   * ------------------------------------------------------------------------ */
  const [openedLockers, setOpenedLockers] = useState<number[]>([1]);
  const lockers = [
    { index: 1, item: '90 分（小華）' },
    { index: 2, item: '80 分（阿凱）' },
    { index: 3, item: '90 分（曉玲）' },
    { index: 4, item: '85 分（大智）' },
    { index: 5, item: '75 分（麗茹）' },
  ];

  /* ------------------------------------------------------------------------
   * 2. LIST OPS (M06)
   * ------------------------------------------------------------------------ */
  const [listItems, setListItems] = useState<number[]>([90, 80, 75]);
  const [opsStep, setOpsStep] = useState(0);

  /* ------------------------------------------------------------------------
   * 3. TWINKLE MUSIC (M07)
   * ------------------------------------------------------------------------ */
  const [playingNoteIdx, setPlayingNoteIdx] = useState<number | null>(null);
  const twinkleNotes = [60, 60, 67, 67, 69, 69, 67];

  useEffect(() => {
    if (visualType === 'twinkle-music' && blocksVerified && runCount > 0) {
      let stepIdx = 0;
      const timer = setInterval(() => {
        if (stepIdx >= twinkleNotes.length) {
          setPlayingNoteIdx(null);
          clearInterval(timer);
          return;
        }
        setPlayingNoteIdx(stepIdx);
        soundEngine.playMidiNote(twinkleNotes[stepIdx], 0.35);
        stepIdx++;
      }, 380);
      return () => clearInterval(timer);
    }
  }, [visualType, blocksVerified, runCount]);

  /* ------------------------------------------------------------------------
   * 4. GRADE CALC (M08)
   * ------------------------------------------------------------------------ */
  const [gradesImported, setGradesImported] = useState(false);
  const sample25Grades = [
    85, 90, 76, 82, 88, 79, 91, 84, 73, 80, 86, 77, 92, 78, 83, 81, 75, 89, 74, 87, 80, 76, 84, 75,
    80,
  ]; // sum = 2025, avg = 81

  /* ------------------------------------------------------------------------
   * 5. LOTTERY DRAW (M09)
   * ------------------------------------------------------------------------ */
  const [bugTested, setBugTested] = useState(false);
  const [drawnSeats, setDrawnSeats] = useState<number[]>([]);
  const [remainingCount, setRemainingCount] = useState(26);

  useEffect(() => {
    if (visualType === 'lottery-draw' && blocksVerified && runCount > 0) {
      const pool = Array.from({ length: 26 }, (_, i) => i + 1);
      const picked: number[] = [];
      for (let i = 0; i < 4; i++) {
        const r = Math.floor(Math.random() * pool.length);
        picked.push(pool[r]);
        pool.splice(r, 1);
      }
      setDrawnSeats(picked);
      setRemainingCount(pool.length); // 22
    }
  }, [visualType, blocksVerified, runCount]);

  /* ------------------------------------------------------------------------
   * 6. VAR SCOPE (M10)
   * ------------------------------------------------------------------------ */
  const [scopeMode, setScopeMode] = useState<'GLOBAL' | 'LOCAL'>('GLOBAL');
  const [globalClicks, setGlobalClicks] = useState(0);
  const [catClicks, setCatClicks] = useState<[number, number, number]>([0, 0, 0]);

  useEffect(() => {
    if (visualType === 'var-scope' && blocksVerified) {
      setScopeMode('LOCAL');
    }
  }, [visualType, blocksVerified]);

  /* ------------------------------------------------------------------------
   * 7 & 8. TANK PATROL (M11) & TANK BATTLE (M12)
   * ------------------------------------------------------------------------ */
  const [playerTank, setPlayerTank] = useState({ x: 130, y: 150, dir: 0 });
  const [enemyHits, setEnemyHits] = useState<[number, number]>([0, 0]);
  const [bulletAnim, setBulletAnim] = useState<{ x: number; y: number; active: boolean }>({
    x: 130,
    y: 150,
    active: false,
  });

  const moveTank = (dir: number, dx: number, dy: number) => {
    soundEngine.playSfx('click', 0.25);
    setPlayerTank((prev) => ({
      dir,
      x: Math.max(24, Math.min(236, prev.x + dx)),
      y: Math.max(24, Math.min(176, prev.y + dy)),
    }));
  };

  const fireTankShot = (targetEnemyIdx?: 0 | 1) => {
    soundEngine.playCannonShot(false);
    setBulletAnim({ x: playerTank.x, y: playerTank.y - 28, active: true });
    setTimeout(() => setBulletAnim((b) => ({ ...b, active: false })), 240);

    if (visualType === 'tank-battle' && blocksVerified) {
      setEnemyHits((prev) => {
        const next: [number, number] = [...prev];
        const idx =
          targetEnemyIdx !== undefined
            ? targetEnemyIdx
            : next[0] < 3
            ? 0
            : 1;
        if (next[idx] < 3) {
          next[idx] += 1;
          soundEngine.playCannonShot(true);
        }
        if (next[0] >= 3 && next[1] >= 3) {
          onInteractiveGoalMet();
        }
        return next;
      });
    } else if (visualType === 'tank-patrol') {
      onInteractiveGoalMet();
    }
  };

  /* ------------------------------------------------------------------------
   * 11. POKER SHUFFLE (S02)
   * ------------------------------------------------------------------------ */
  const [shuffledDeck, setShuffledDeck] = useState<number[]>([
    8, 5, 3, 11, 13, 12, 7, 1, 9, 4, 6, 2, 10,
  ]);
  const [dealtCard, setDealtCard] = useState<number | null>(null);

  useEffect(() => {
    if (visualType === 'poker-shuffle' && blocksVerified && runCount > 0) {
      const arr = Array.from({ length: 13 }, (_, i) => i + 1);
      const out: number[] = [];
      while (arr.length > 0) {
        const r = Math.floor(Math.random() * arr.length);
        out.push(arr[r]);
        arr.splice(r, 1);
      }
      setShuffledDeck(out);
      setDealtCard(null);
    }
  }, [visualType, blocksVerified, runCount]);

  /* ------------------------------------------------------------------------
   * 12. HURDLES & APP INVENTOR TINYDB (S04)
   * ------------------------------------------------------------------------ */
  const [jumping, setJumping] = useState(false);
  const [hurdleCount, setHurdleCount] = useState(0);
  const [appScores, setAppScores] = useState<string[]>(['92', '85', '88']);
  const [appInputScore, setAppInputScore] = useState('95');
  const [appSeatQuery, setAppSeatQuery] = useState('2');
  const [appQueryResult, setAppQueryResult] = useState('>>');
  const [tinyDbSaved, setTinyDbSaved] = useState<string[]>(['92', '85', '88']);
  const [restartedNotice, setRestartedNotice] = useState('');

  /* ================= RENDER SWITCH ================= */

  if (visualType === 'locker-array') {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-amber-300">
            🗄️ 陣列名稱：【8 年 1 班全班成績（置物櫃）】
          </span>
          <span className="text-[11px] text-cyan-300">點擊櫃門檢視「索引值 ➔ 元素」</span>
        </div>
        <div className="grid grid-cols-5 gap-2">
          {lockers.map((lk) => {
            const open = openedLockers.includes(lk.index);
            return (
              <button
                key={lk.index}
                type="button"
                onClick={() => {
                  soundEngine.playSfx('pop');
                  if (!openedLockers.includes(lk.index)) {
                    const next = [...openedLockers, lk.index];
                    setOpenedLockers(next);
                    if (next.length >= 3) onInteractiveGoalMet();
                  }
                }}
                className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
                  open
                    ? 'bg-cyan-950/90 border-cyan-400 text-white shadow'
                    : 'bg-slate-800 border-slate-600 text-slate-300 hover:border-amber-400'
                }`}
              >
                <div className="text-[10px] font-mono text-amber-300">索引 {lk.index}</div>
                <div className="text-xs font-bold mt-1">{open ? lk.item : '🔒 點擊開啟'}</div>
              </button>
            );
          })}
        </div>
        <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300">
          💡 注意：Scratch 清單的<strong>項目編號（索引值）一律從 1 開始</strong>，而非 0！
        </div>
      </div>
    );
  }

  if (visualType === 'list-ops') {
    const runNextListOp = () => {
      soundEngine.playSfx('pop');
      if (opsStep === 0) {
        setListItems([90, 80, 75, 88]);
        setOpsStep(1);
      } else if (opsStep === 1) {
        setListItems([90, 95, 80, 75, 88]);
        setOpsStep(2);
      } else if (opsStep === 2) {
        setListItems([90, 95, 100, 75, 88]);
        setOpsStep(3);
      } else if (opsStep === 3) {
        setListItems([95, 100, 75, 88]);
        setOpsStep(4);
        onInteractiveGoalMet();
      }
    };

    const opLabels = [
      '① 執行：添加 [88] 到清單尾端',
      '② 執行：插入 [95] 到第 2 項（原 2 項起向後順移）',
      '③ 執行：替換第 3 項為 [100]',
      '④ 執行：刪除第 1 項（後方項目自動往前遞補！）',
      '✓ 已完成四項清單實測！現在請組裝右側讀取迴圈',
    ];

    return (
      <div className="space-y-3">
        <div className="p-3 rounded-xl bg-slate-200 text-slate-900 border-2 border-slate-400 shadow-inner">
          <div className="text-xs font-extrabold text-center pb-1.5 border-b border-slate-300">
            8年1班全班成績
          </div>
          <div className="space-y-1 my-2">
            {listItems.map((val, i) => (
              <div key={i} className="flex items-center gap-2 text-xs">
                <span className="w-6 text-right font-mono font-bold text-slate-600">{i + 1}</span>
                <div className="flex-1 px-2.5 py-1 rounded bg-[#FF661A] text-white font-bold shadow-sm">
                  {val}
                </div>
              </div>
            ))}
          </div>
          <div className="text-[11px] font-bold text-center text-slate-600 border-t border-slate-300 pt-1">
            長度 {listItems.length}
          </div>
        </div>

        <button
          type="button"
          disabled={opsStep >= 4}
          onClick={runNextListOp}
          className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs transition cursor-pointer ${
            opsStep >= 4
              ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200'
              : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow'
          }`}
        >
          {opLabels[opsStep]}
        </button>
      </div>
    );
  }

  if (visualType === 'twinkle-music') {
    const scaleRef = [
      { n: 1, name: 'Do', midi: 60 },
      { n: 2, name: 'Re', midi: 62 },
      { n: 3, name: 'Mi', midi: 64 },
      { n: 4, name: 'Fa', midi: 65 },
      { n: 5, name: 'Sol', midi: 67 },
      { n: 6, name: 'La', midi: 69 },
      { n: 7, name: 'Si', midi: 71 },
    ];
    return (
      <div className="space-y-3">
        <div className="text-xs font-bold text-cyan-300">
          🎵 點擊音階卡試聽（課本 p.162 對照表）：
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {scaleRef.map((s) => (
            <button
              key={s.n}
              type="button"
              onClick={() => soundEngine.playMidiNote(s.midi, 0.35)}
              className="p-2 rounded-lg bg-slate-900 hover:bg-emerald-900/60 border border-emerald-500/40 text-center transition cursor-pointer"
            >
              <div className="text-xs font-black text-amber-300">{s.n}</div>
              <div className="text-[10px] text-slate-300">{s.name}</div>
              <div className="text-[11px] font-mono font-bold text-emerald-300 mt-0.5">
                {s.midi}
              </div>
            </button>
          ))}
        </div>

        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
          <div className="text-xs text-slate-400 mb-2">
            小星星首句簡譜：<strong className="text-white">1 1 5 5 6 6 5</strong>（一閃一閃亮晶晶）
          </div>
          <div className="flex items-center justify-between gap-1.5">
            {twinkleNotes.map((m, idx) => (
              <div
                key={idx}
                className={`flex-1 py-2 rounded-lg text-center font-mono text-xs font-bold border transition ${
                  playingNoteIdx === idx
                    ? 'bg-amber-400 text-slate-950 border-white scale-110 shadow-lg'
                    : 'bg-slate-900 text-cyan-200 border-slate-700'
                }`}
              >
                #{idx + 1}
                <div className="text-sm">{m}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (visualType === 'grade-calc') {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <span className="px-2.5 py-1 rounded bg-[#FF8C1A] text-white text-xs font-bold">
            總分：{blocksVerified && gradesImported ? 2025 : 0}
          </span>
          <span className="px-2.5 py-1 rounded bg-[#FF8C1A] text-white text-xs font-bold">
            第幾項：{blocksVerified && gradesImported ? 25 : 0}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-slate-200 text-slate-900 border-2 border-slate-400">
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-300">
            <span className="text-xs font-extrabold">成績單</span>
            {!gradesImported && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSfx('open');
                  setGradesImported(true);
                  onInteractiveGoalMet();
                }}
                className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold shadow cursor-pointer"
              >
                📂 右鍵匯入 測驗成績.txt
              </button>
            )}
          </div>

          {!gradesImported ? (
            <div className="py-6 text-center text-xs text-slate-500">
              (empty) — 請先點擊上方模擬「按右鍵匯入 測驗成績.txt」
            </div>
          ) : (
            <div className="max-h-32 overflow-y-auto space-y-1 my-1.5 pr-1">
              {sample25Grades.map((g, idx) => (
                <div key={idx} className="flex items-center gap-2 text-xs">
                  <span className="w-6 text-right font-mono text-slate-600">{idx + 1}</span>
                  <div className="flex-1 px-2 py-0.5 rounded bg-[#FF661A] text-white font-bold">
                    {g}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="text-[11px] font-bold text-center text-slate-700 border-t border-slate-300 pt-1">
            長度 {gradesImported ? 25 : 0}
          </div>
        </div>

        {blocksVerified && gradesImported && (
          <div className="p-3 rounded-xl bg-purple-950/80 border border-purple-400/60 text-purple-100 text-sm font-bold text-center">
            🐱 小貓說出：「平均分數是 81 分」（2025 ÷ 25 = 81）
          </div>
        )}
      </div>
    );
  }

  if (visualType === 'lottery-draw') {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="px-2.5 py-1 rounded bg-[#FF661A] text-white text-xs font-bold">
            全班同學 長度：{blocksVerified && drawnSeats.length > 0 ? remainingCount : 26}
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.playSfx('error');
              setBugTested(true);
              onInteractiveGoalMet();
            }}
            className="px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 text-xs font-bold cursor-pointer"
          >
            🐞 先執行有 Bug 的舊程式觀察問題
          </button>
        </div>

        {bugTested && !blocksVerified && (
          <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/60 text-xs text-rose-100">
            ⚠️ <strong>舊程式執行結果</strong>：抽出座號為 <strong>8、14、21、14</strong>！<br />
            發現異常：<strong>14 號被重複抽中兩次</strong>，且清單長度仍停留在 26！請在右側補上「刪除已抽出項目」積木！
          </div>
        )}

        {blocksVerified && drawnSeats.length > 0 && (
          <div className="p-3.5 rounded-xl bg-emerald-950/75 border border-emerald-400/60 space-y-2">
            <div className="text-xs font-bold text-emerald-300">
              🎉 除錯成功！體育課不重複抽出 4 位公差座號：
            </div>
            <div className="flex gap-2">
              {drawnSeats.map((s, i) => (
                <div
                  key={i}
                  className="flex-1 py-2 rounded-lg bg-emerald-500 text-slate-950 font-black text-center text-sm"
                >
                  {s} 號
                </div>
              ))}
            </div>
            <div className="text-[11px] text-emerald-200">
              ✓ 每次說出後立即刪除該項，剩餘《全班同學》清單長度變為 <strong>22</strong>！
            </div>
          </div>
        )}
      </div>
    );
  }

  if (visualType === 'var-scope') {
    return (
      <div className="space-y-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playSfx('switch');
              setScopeMode('GLOBAL');
              setGlobalClicks(0);
            }}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
              scopeMode === 'GLOBAL'
                ? 'bg-amber-500 text-slate-950 border-amber-300'
                : 'bg-slate-900 text-slate-400 border-slate-700'
            }`}
          >
            測試：適用於所有角色（全域）
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playSfx('switch');
              setScopeMode('LOCAL');
              setCatClicks([0, 0, 0]);
              onInteractiveGoalMet();
            }}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
              scopeMode === 'LOCAL'
                ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                : 'bg-slate-900 text-slate-400 border-slate-700'
            }`}
          >
            測試：僅適用當前角色（角色變數）
          </button>
        </div>

        {scopeMode === 'GLOBAL' ? (
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
            <span className="inline-block px-2.5 py-1 rounded bg-[#FF8C1A] text-white text-xs font-bold">
              被點幾下：{globalClicks}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {['🐱 小貓', '🐶 Dog2', '🦇 Bat'].map((label) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    soundEngine.playSfx('pop');
                    setGlobalClicks((c) => c + 1);
                  }}
                  className="p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-center cursor-pointer"
                >
                  <div className="text-lg">{label.split(' ')[0]}</div>
                  <div className="text-xs text-slate-300 font-bold mt-1">{label.split(' ')[1]}</div>
                  <div className="text-[11px] text-amber-300 mt-1">點我累計：{globalClicks}</div>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-400">
              觀察：三個角色<strong>共用同一個全域變數</strong>，點誰都會接著往上加！
            </p>
          </div>
        ) : (
          <div className="p-3 rounded-xl bg-slate-950 border border-cyan-500/40 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {[0, 1, 2].map((idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded bg-[#FF8C1A] text-white text-[11px] font-bold"
                >
                  Sprite{idx + 1}: 被點幾下 = {catClicks[idx]}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    soundEngine.playSfx('pop');
                    setCatClicks((prev) => {
                      const next: [number, number, number] = [...prev];
                      next[idx] += 1;
                      return next;
                    });
                    onInteractiveGoalMet();
                  }}
                  className="p-3 rounded-xl bg-slate-900 hover:bg-cyan-950/60 border border-cyan-500/40 text-center cursor-pointer"
                >
                  <div className="text-xl">🐱</div>
                  <div className="text-xs text-white font-bold mt-1">Sprite{idx + 1}</div>
                  <div className="text-[11px] text-cyan-300 mt-1">獨立計數：{catClicks[idx]}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (visualType === 'tank-patrol' || visualType === 'tank-battle') {
    return (
      <div className="space-y-3">
        {visualType === 'tank-battle' && (
          <div className="flex flex-wrap gap-2">
            <span className="px-2.5 py-1 rounded bg-[#FF8C1A] text-white text-xs font-bold">
              敵方戰車: 打到幾次 = {enemyHits[0]} / 3
            </span>
            <span className="px-2.5 py-1 rounded bg-[#FF8C1A] text-white text-xs font-bold">
              敵方戰車2: 打到幾次 = {enemyHits[1]} / 3
            </span>
          </div>
        )}

        {/* Battlefield Arena with Kenney Tank Sprites */}
        <div className="relative h-52 rounded-2xl bg-gradient-to-b from-emerald-950 to-stone-900 border-2 border-emerald-600/40 overflow-hidden select-none">
          <img
            src="./assets/tanks/treeGreen_large.png"
            alt="tree"
            className="w-10 h-10 absolute top-3 left-3 opacity-80 pointer-events-none"
          />
          <img
            src="./assets/tanks/treeBrown_small.png"
            alt="tree"
            className="w-8 h-8 absolute bottom-4 right-4 opacity-80 pointer-events-none"
          />

          {/* Enemy Tank 1 */}
          {enemyHits[0] < 3 && (
            <button
              type="button"
              onClick={() => fireTankShot(0)}
              style={{ opacity: Math.max(0.25, 1 - enemyHits[0] * 0.25) }}
              className="absolute top-6 left-14 flex flex-col items-center cursor-pointer group"
              title="點擊鎖定射擊敵方戰車1"
            >
              <img
                src="./assets/tanks/tank_red.png"
                alt="敵方戰車"
                className="w-12 h-12 drop-shadow-md group-hover:scale-110 transition"
              />
              <span className="text-[10px] px-1.5 rounded bg-black/70 text-rose-300 font-bold">
                敵車1 (幻影 {enemyHits[0] * 25})
              </span>
            </button>
          )}

          {/* Enemy Tank 2 */}
          {enemyHits[1] < 3 && (
            <button
              type="button"
              onClick={() => fireTankShot(1)}
              style={{ opacity: Math.max(0.25, 1 - enemyHits[1] * 0.25) }}
              className="absolute top-6 right-14 flex flex-col items-center cursor-pointer group"
              title="點擊鎖定射擊敵方戰車2"
            >
              <img
                src="./assets/tanks/tank_red.png"
                alt="敵方戰車2"
                className="w-12 h-12 drop-shadow-md group-hover:scale-110 transition"
              />
              <span className="text-[10px] px-1.5 rounded bg-black/70 text-rose-300 font-bold">
                敵車2 (幻影 {enemyHits[1] * 25})
              </span>
            </button>
          )}

          {enemyHits[0] >= 3 && enemyHits[1] >= 3 && (
            <div className="absolute inset-x-6 top-6 p-2 rounded-xl bg-emerald-950/90 border border-emerald-400 text-center text-xs font-black text-emerald-300">
              💥 兩輛敵方戰車皆累計打到 3 次並成功隱藏消滅！
            </div>
          )}

          {/* Bullet */}
          {bulletAnim.active && (
            <div
              style={{ left: bulletAnim.x - 6, top: bulletAnim.y - 16 }}
              className="absolute w-3 h-5 rounded-full bg-amber-300 shadow-lg shadow-amber-400 animate-ping"
            />
          )}

          {/* Player Tank */}
          <div
            style={{
              left: playerTank.x - 24,
              top: playerTank.y - 24,
              transform: `rotate(${playerTank.dir}deg)`,
            }}
            className="absolute w-12 h-12 transition-all duration-150"
          >
            <img
              src="./assets/tanks/tank_blue.png"
              alt="我方戰車"
              className="w-full h-full drop-shadow-lg"
            />
          </div>
        </div>

        {/* Tactical Controls */}
        <div className="flex items-center justify-between gap-2 bg-slate-950 p-2.5 rounded-xl border border-slate-800">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => moveTank(0, 0, -18)}
              className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
            >
              ▲ 0°
            </button>
            <button
              type="button"
              onClick={() => moveTank(180, 0, 18)}
              className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
            >
              ▼ 180°
            </button>
            <button
              type="button"
              onClick={() => moveTank(-90, -18, 0)}
              className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
            >
              ◀ -90°
            </button>
            <button
              type="button"
              onClick={() => moveTank(90, 18, 0)}
              className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
            >
              ▶ 90°
            </button>
          </div>
          <button
            type="button"
            onClick={() => fireTankShot()}
            className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shadow cursor-pointer"
          >
            🔥 空白鍵發射砲彈
          </button>
        </div>
        {visualType === 'tank-battle' && !blocksVerified && (
          <div className="text-[11px] text-amber-300">
            💡 先完成右側敵車角色變數與碰撞積木組裝並點擊「▶ 執行測試」，即可開火擊破兩輛敵車！
          </div>
        )}
      </div>
    );
  }

  if (visualType === 'cat-clones') {
    return (
      <div className="space-y-3">
        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
          {!blocksVerified ? (
            <>
              <div className="text-xs font-bold text-rose-300 mb-2">
                ⚠️ 未隱藏本尊異常畫面：共出現 11 隻小貓（本尊呆立原地不動！）
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                <div className="p-1.5 rounded-lg bg-rose-950 border border-rose-500 text-center">
                  <div className="text-base">🐱</div>
                  <div className="text-[9px] text-rose-300 font-bold">本尊(不動)</div>
                </div>
                {Array.from({ length: 10 }, (_, i) => (
                  <div
                    key={i}
                    className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-center"
                  >
                    <div className="text-base">🐱</div>
                    <div className="text-[9px] text-slate-400">分身 ?</div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="text-xs font-bold text-emerald-300 mb-2">
                ✓ 本尊已隱藏！10 個分身各自繼承角色變數【編號 1～10】獨立走動：
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {Array.from({ length: 10 }, (_, i) => (
                  <div
                    key={i}
                    className="p-2 rounded-lg bg-emerald-950/60 border border-emerald-500/50 text-center"
                  >
                    <div className="text-base">🐱</div>
                    <div className="text-[10px] font-mono font-bold text-amber-300">
                      編號 {i + 1}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (visualType === 'ants-cheese') {
    return (
      <div className="space-y-3">
        <div className="relative h-48 rounded-2xl bg-amber-950/30 border-2 border-amber-500/30 overflow-hidden p-3">
          <div className="absolute top-3 left-3 w-12 h-12 rounded-full bg-black border-2 border-amber-500/60 flex items-center justify-center text-[10px] font-bold text-amber-200">
            🕳️ 洞口
          </div>

          {blocksVerified && (
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              <line
                x1="190"
                y1="135"
                x2="38"
                y2="38"
                stroke="#22d3ee"
                strokeWidth="3"
                strokeDasharray="6 4"
              />
              <line
                x1="130"
                y1="150"
                x2="38"
                y2="38"
                stroke="#f59e0b"
                strokeWidth="3"
                strokeDasharray="6 4"
              />
            </svg>
          )}

          <div
            className={`absolute ${
              blocksVerified ? 'top-10 left-16' : 'bottom-6 right-10'
            } transition-all duration-700 text-center`}
          >
            <div className="text-2xl">🧀</div>
            <span className="text-[10px] text-amber-200 font-bold">乳酪</span>
          </div>

          {[
            { top: '55%', left: '42%' },
            { top: '35%', left: '68%' },
            { top: '70%', left: '25%' },
            { top: '28%', left: '40%' },
            { top: '62%', left: '60%' },
          ].map((pos, idx) => (
            <div key={idx} style={pos} className="absolute text-base">
              🐜
            </div>
          ))}
        </div>
        <div className="text-xs text-slate-300">
          {blocksVerified
            ? '✨ 螞蟻碰到乳酪後「面朝洞口 ＋ 下筆 ＋ 廣播【找到食物】」，成功留下彩色搬運軌跡！'
            : '📌 牆角左上角為【洞口】，5 隻螞蟻分身隨機搜尋【乳酪】。'}
        </div>
      </div>
    );
  }

  if (visualType === 'piano-white' || visualType === 'piano-black') {
    const showBlack = visualType === 'piano-black';
    return (
      <div className="space-y-3">
        <div className="p-3 rounded-2xl bg-amber-300 border-4 border-amber-500 shadow-inner">
          <div className="flex justify-between text-[10px] font-mono font-bold text-amber-950 mb-1.5">
            <span>白鍵起算點 x=-147 (y=-26)</span>
            <span>每格間距 31 點</span>
            {showBlack && <span>黑鍵起算 x=-132 (y=7)</span>}
          </div>

          <div className="relative h-36 bg-slate-900 rounded-xl p-2 flex items-end justify-center overflow-hidden">
            {/* 10 White Keys */}
            <div className="flex gap-0.5 w-full h-full">
              {WHITE_NOTES.map((wk) => (
                <button
                  key={wk.idx}
                  type="button"
                  onClick={() => {
                    soundEngine.playMidiNote(wk.midi, 0.42);
                    onInteractiveGoalMet();
                  }}
                  className="flex-1 bg-white hover:bg-cyan-100 active:bg-cyan-200 text-slate-900 rounded-b-lg border border-slate-400 flex flex-col justify-end items-center pb-1.5 shadow cursor-pointer transition"
                >
                  <span className="text-[9px] font-bold text-slate-500">({wk.idx})</span>
                  <span className="text-[10px] font-black">{wk.name}</span>
                  <span className="text-[9px] font-mono text-cyan-700">{wk.midi}</span>
                </button>
              ))}
            </div>

            {/* 7 Black Keys (for piano-black or preview) */}
            {showBlack && (
              <div className="absolute top-2 inset-x-2 h-20 pointer-events-none">
                {BLACK_NOTES.map((bk) => {
                  // Position across 10 white keys (slots 1,2,[3 gap],4,5,6,[7 gap],8,9)
                  const leftPct = (bk.slot - 0.32) * 10;
                  return (
                    <button
                      key={bk.idx}
                      type="button"
                      onClick={() => {
                        soundEngine.playMidiNote(bk.midi, 0.42);
                        onInteractiveGoalMet();
                      }}
                      style={{ left: `${leftPct}%` }}
                      className={`pointer-events-auto absolute w-[6.5%] h-full rounded-b-md border flex flex-col justify-end items-center pb-1 text-white shadow-lg cursor-pointer transition ${
                        blocksVerified
                          ? 'bg-slate-950 hover:bg-amber-600 border-amber-400/60'
                          : 'bg-slate-800/80 border-rose-400/50'
                      }`}
                    >
                      <span className="text-[8px] text-amber-300 font-mono">#{bk.idx}</span>
                      <span className="text-[8px] font-bold">{bk.midi}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        <div className="text-xs text-cyan-200 text-center">
          🎹 點擊任一琴鍵即可透過 Web Audio 真實彈奏音階！
        </div>
      </div>
    );
  }

  if (visualType === 'poker-shuffle') {
    const dealOneCard = () => {
      if (shuffledDeck.length === 0) return;
      soundEngine.playSfx('pop');
      const top = shuffledDeck[0];
      setDealtCard(top);
      const rest = shuffledDeck.slice(1);
      setShuffledDeck(rest);
      onInteractiveGoalMet();
    };

    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="px-2.5 py-1 rounded bg-[#FF661A] text-white font-bold">
            牌堆 長度：0
          </span>
          <span className="px-2.5 py-1 rounded bg-[#FF661A] text-white font-bold">
            洗牌 長度：{shuffledDeck.length}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-emerald-950/60 border-2 border-emerald-500/40 flex items-center justify-around min-h-[168px]">
          {/* Deck Back Role (發牌角色 - hides when length = 0!) */}
          <div className="text-center">
            {shuffledDeck.length > 0 ? (
              <button
                type="button"
                onClick={dealOneCard}
                className="group cursor-pointer focus:outline-none"
              >
                <img
                  src="./assets/cards/cardBack_blue2.png"
                  alt="發牌角色"
                  className="w-20 h-28 object-contain rounded-lg shadow-xl group-hover:scale-105 transition"
                />
                <div className="text-[11px] font-bold text-amber-300 mt-1">
                  👆 點擊【發牌】({shuffledDeck.length})
                </div>
              </button>
            ) : (
              <div className="w-20 h-28 rounded-lg border-2 border-dashed border-emerald-500/40 flex items-center justify-center text-[11px] text-emerald-300 p-2">
                發完 13 張自動隱藏！
              </div>
            )}
          </div>

          {/* Dealt Card Role (撲克牌角色) */}
          <div className="text-center">
            {dealtCard ? (
              <div>
                <img
                  src={CARD_IMAGE_BY_RANK[dealtCard]}
                  alt={`點數 ${dealtCard}`}
                  className="w-20 h-28 object-contain rounded-lg shadow-xl"
                />
                <div className="text-[11px] font-bold text-white mt-1">
                  撲克牌點數：{dealtCard}
                </div>
              </div>
            ) : (
              <div className="w-20 h-28 rounded-lg border border-slate-700 bg-slate-900/60 flex items-center justify-center text-[11px] text-slate-400 p-2">
                等待收到【發牌】廣播
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (visualType === 'hurdles-scroll') {
    const triggerJump = () => {
      if (jumping) return;
      soundEngine.playSfx('pop');
      setJumping(true);
      setHurdleCount((c) => c + 1);
      onInteractiveGoalMet();
      setTimeout(() => setJumping(false), 550);
    };

    return (
      <div className="space-y-3">
        <div className="relative h-44 rounded-2xl bg-gradient-to-b from-sky-700 via-emerald-700 to-rose-800 border-2 border-sky-400/40 overflow-hidden p-3">
          <div className="flex gap-2">
            <span className="px-2 py-0.5 rounded bg-orange-500 text-white text-xs font-bold">
              跳躍：{jumping ? '是' : '否'}
            </span>
            <span className="px-2 py-0.5 rounded bg-orange-500 text-white text-xs font-bold">
              跨欄數目：{hurdleCount}
            </span>
          </div>

          <div className="absolute top-12 right-8 text-2xl animate-pulse">🌳 🌲 ← 向左移動</div>

          <div
            className={`absolute left-12 ${
              jumping ? 'bottom-16' : 'bottom-4'
            } transition-all duration-200 text-3xl`}
          >
            🏃
          </div>

          <div className="absolute bottom-4 left-32 text-2xl">🚧 ←</div>
        </div>

        <button
          type="button"
          onClick={triggerJump}
          className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
        >
          ⬆️ 按下空白鍵：選手原地跳躍（背景樹叢與跨欄向左捲動！）
        </button>
      </div>
    );
  }

  if (visualType === 'appinv-tinydb') {
    const addScore = () => {
      if (!appInputScore.trim()) return;
      soundEngine.playSfx('pop');
      const next = [...appScores, appInputScore.trim()];
      setAppScores(next);
      setTinyDbSaved(next);
      setAppInputScore('');
      onInteractiveGoalMet();
    };
    const deleteLast = () => {
      soundEngine.playSfx('click');
      const next = appScores.slice(0, -1);
      setAppScores(next);
      setTinyDbSaved(next);
      onInteractiveGoalMet();
    };
    const clearAll = () => {
      soundEngine.playSfx('click');
      setAppScores([]);
      setTinyDbSaved([]);
    };
    const querySeat = () => {
      soundEngine.playSfx('select');
      const idx = parseInt(appSeatQuery, 10);
      if (idx >= 1 && idx <= appScores.length) {
        setAppQueryResult(`${appScores[idx - 1]} 分`);
      } else {
        setAppQueryResult('查無座號');
      }
    };
    const simulateRestart = () => {
      soundEngine.playSfx('confirm');
      setAppScores([...tinyDbSaved]);
      setRestartedNotice(`✓ Screen1.初始化：已從【微型資料庫1】標籤 "倉庫1" 取回 ${tinyDbSaved.length} 筆資料！`);
      onInteractiveGoalMet();
    };

    return (
      <div className="p-3.5 rounded-2xl bg-slate-100 text-slate-900 border-4 border-slate-700 space-y-2.5 shadow-xl">
        <div className="bg-slate-800 text-white text-xs font-bold px-3 py-1.5 rounded-lg flex justify-between">
          <span>📱 Screen1：班級成績計算</span>
          <span className="text-amber-300">TinyDB: 倉庫1</span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-bold">成績：</span>
          <input
            value={appInputScore}
            onChange={(e) => setAppInputScore(e.target.value)}
            placeholder="輸入分數"
            className="w-24 px-2 py-1 rounded border border-slate-400 bg-white text-slate-900"
          />
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={addScore}
            className="py-1.5 rounded bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
          >
            新增成績
          </button>
          <button
            type="button"
            onClick={deleteLast}
            className="py-1.5 rounded bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
          >
            刪除資料
          </button>
          <button
            type="button"
            onClick={clearAll}
            className="py-1.5 rounded bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
          >
            全部清除
          </button>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="font-bold">座號：</span>
          <input
            value={appSeatQuery}
            onChange={(e) => setAppSeatQuery(e.target.value)}
            className="w-14 px-2 py-1 rounded border border-slate-400 bg-white"
          />
          <button
            type="button"
            onClick={querySeat}
            className="px-2.5 py-1 rounded bg-slate-700 text-white font-bold cursor-pointer"
          >
            查詢
          </button>
          <span className="font-bold text-rose-600 ml-1">{appQueryResult}</span>
        </div>

        <div className="bg-slate-900 text-white rounded-lg p-2 max-h-24 overflow-y-auto text-xs space-y-1">
          {appScores.length === 0 ? (
            <div className="text-slate-400 text-center py-2">（清單顯示器 1 目前無資料）</div>
          ) : (
            appScores.map((s, i) => (
              <div key={i} className="border-b border-slate-800 pb-0.5">
                座號 {i + 1}：{s}
              </div>
            ))
          )}
        </div>

        <button
          type="button"
          onClick={simulateRestart}
          className="w-full py-1.5 rounded-lg bg-purple-700 hover:bg-purple-600 text-white text-[11px] font-bold cursor-pointer"
        >
          🔄 模擬關閉並重啟 App（測試 TinyDB 倉庫1 取回）
        </button>
        {restartedNotice && (
          <div className="text-[11px] text-emerald-700 font-bold">{restartedNotice}</div>
        )}
      </div>
    );
  }

  // Default: cyber-firewall (M20 Phase 2 Boss)
  return (
    <div className="p-4 rounded-2xl bg-slate-950 border border-cyan-500/40 space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="text-cyan-300 font-bold">🛡️ 校務防禦網：分身無人機 × 病毒特徵碼清單</span>
        <span className="px-2 py-0.5 rounded bg-[#FF661A] text-white font-bold">
          殘餘病毒：{blocksVerified ? 0 : 4}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {['Trojan.A', 'Worm.358', 'Spy.359', 'DDoS.360'].map((v, i) => (
          <div
            key={v}
            className={`p-2.5 rounded-xl border text-center text-xs font-mono font-bold transition ${
              blocksVerified
                ? 'bg-emerald-950/70 border-emerald-400 text-emerald-300'
                : 'bg-rose-950/70 border-rose-500 text-rose-200 animate-pulse'
            }`}
          >
            <div>{blocksVerified ? '🛡️ 已清除' : '👾 ' + v}</div>
            <div className="text-[10px] text-slate-400 mt-1">無人機 #{i + 1}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
