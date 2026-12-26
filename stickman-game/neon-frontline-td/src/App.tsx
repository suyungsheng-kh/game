import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Coins,
  Crosshair,
  Flame,
  Gift,
  Home,
  Map,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { sound } from './audio';
import { ArcadeMetaBar } from './ArcadeMetaBar';
import { shouldStartOnTitleSplash, SteamTitleSplash } from './SteamTitleSplash';
import { haptic, recordStreakLoss, recordStreakWin } from './arcadeJuice';
import { BARRAGE_CAMPAIGN_LEVELS, BARRAGE_CHAPTERS } from './campaignLevels';
import { CANVAS_H, CANVAS_W, NeonTerritoryEngine } from './engine';
import {
  BADGE_OPTIONS,
  BarrageSaveData,
  countBarrageStars,
  formatBarrageTitle,
  GACHA_COST,
  loadBarrageSave,
  rollBarrageGacha,
  saveBarrageData,
  TITLE_PREFIXES,
  TITLE_SUFFIXES,
} from './storage';
import { GameMode, GameSnapshot, UpgradeCard } from './types';
import { pickThreeCards, UPGRADE_POOL } from './upgrades';

const BOX_PRESETS: Array<{ label: string; kind: 'add' | 'multiply'; value: number }> = [
  { label: '+1', kind: 'add', value: 1 },
  { label: '+5', kind: 'add', value: 5 },
  { label: '+15', kind: 'add', value: 15 },
  { label: '+50', kind: 'add', value: 50 },
  { label: '+99', kind: 'add', value: 99 },
  { label: '+199', kind: 'add', value: 199 },
  { label: '×2', kind: 'multiply', value: 2 },
];

function computeCommanderRank(wave: number, captures: number, victory: boolean): string {
  if (!victory && wave <= 1 && captures < 120) return '見習擦砲火柴人新兵';
  if (wave >= 6 || captures >= 4500) return 'SSS 級假廣告終結大元帥';
  if (wave >= 4 || captures >= 2600) return 'S 級紫晶刷牆火柴人戰神';
  if (wave >= 2 || captures >= 1200) return 'A 級沙漏陣地火柴人砲長';
  return victory ? 'B 級神準反彈火柴人射手' : 'C 級奮戰到底火柴人衛兵';
}

export default function App() {
  const [showTitleSplash, setShowTitleSplash] = useState<boolean>(() => shouldStartOnTitleSplash());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<NeonTerritoryEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new NeonTerritoryEngine();
  }
  const engine = engineRef.current;

  const [snap, setSnap] = useState<GameSnapshot>(() => engine.getSnapshot());
  const [saveRecord, setSaveRecord] = useState<BarrageSaveData>(() => loadBarrageSave());
  const [campaignIdx, setCampaignIdx] = useState(0);
  const [showStageModal, setShowStageModal] = useState(false);
  const [selectedChapter, setSelectedChapter] = useState<1 | 2 | 3>(1);
  const [showGachaModal, setShowGachaModal] = useState(false);
  const [gachaNotice, setGachaNotice] = useState<string | null>(null);
  const [lastEarnedStars, setLastEarnedStars] = useState(3);
  const [lastEarnedCoins, setLastEarnedCoins] = useState(0);
  const [draftCards, setDraftCards] = useState<UpgradeCard[]>([]);
  const [autoPickCards, setAutoPickCards] = useState(false);
  const [showSandboxDrawer, setShowSandboxDrawer] = useState(false);
  const [sandboxState, setSandboxState] = useState(() => ({ ...engine.sandbox }));
  const victoryCelebratedRef = useRef(false);
  const outcomeRecordedRef = useRef(false);

  // Main 60/120fps requestAnimationFrame loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = CANVAS_W * dpr;
    canvas.height = CANVAS_H * dpr;

    let rafId = 0;
    let lastTime = performance.now();
    let uiSyncTimer = 0;

    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      engine.step(dt);

      ctx.save();
      ctx.scale(dpr, dpr);
      engine.render(ctx);
      ctx.restore();

      uiSyncTimer += dt;
      if (uiSyncTimer >= 0.08) {
        uiSyncTimer = 0;
        setSnap(engine.getSnapshot());
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [engine, showTitleSplash]);

  // Spacebar triggers Active EMP Nova Ultimate!
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        if (engine.triggerEmpNova()) {
          e.preventDefault();
          setSnap(engine.getSnapshot());
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [engine]);

  // Roll 3 Roguelike upgrade cards whenever pendingLevelUps > 0
  useEffect(() => {
    if (
      (snap.mode === 'roguelike' || snap.mode === 'campaign') &&
      snap.pendingLevelUps > 0 &&
      draftCards.length === 0
    ) {
      const rolled = pickThreeCards(snap.acquiredCards);
      if (autoPickCards && rolled.length > 0) {
        engine.selectUpgrade(rolled[0].id);
        setSnap(engine.getSnapshot());
      } else {
        setDraftCards(rolled);
      }
    } else if (snap.pendingLevelUps === 0 && draftCards.length > 0) {
      setDraftCards([]);
    }
  }, [snap.mode, snap.pendingLevelUps, snap.acquiredCards, draftCards.length, autoPickCards, engine]);

  // Fire victory confetti & persist best wave / 30-stage campaign stars + coins once per outcome
  useEffect(() => {
    if (snap.outcome !== 'playing' && !outcomeRecordedRef.current) {
      outcomeRecordedRef.current = true;
      const clearedWave =
        snap.mode === 'roguelike'
          ? snap.outcome === 'victory'
            ? snap.wave + 1
            : snap.wave
          : 1;

      const stars =
        snap.outcome === 'victory'
          ? snap.yellowCoreHp >= 75
            ? 3
            : snap.yellowCoreHp >= 40
              ? 2
              : 1
          : 0;
      let coinsEarned =
        snap.outcome === 'victory'
          ? snap.mode === 'campaign'
            ? stars * 45 + 30
            : 45 + snap.wave * 15
          : 10;

      if (snap.outcome === 'victory') {
        haptic('win');
        const { multiplier } = recordStreakWin('barrage');
        coinsEarned = Math.round(coinsEarned * multiplier);
        setLastEarnedStars(stars);
        setLastEarnedCoins(coinsEarned);
      } else {
        haptic('fail');
        recordStreakLoss('barrage');
      }

      setSaveRecord((prev) => {
        const next: BarrageSaveData = {
          ...prev,
          bestWave: Math.max(prev.bestWave, clearedWave),
          bestCaptures: Math.max(prev.bestCaptures, snap.totalCaptures),
          coins: prev.coins + coinsEarned,
          campaignStars:
            snap.mode === 'campaign' && snap.outcome === 'victory'
              ? {
                  ...prev.campaignStars,
                  [snap.campaignLevelId]: Math.max(prev.campaignStars[snap.campaignLevelId] ?? 0, stars),
                }
              : prev.campaignStars,
        };
        saveBarrageData(next);
        return next;
      });
    } else if (snap.outcome === 'playing') {
      outcomeRecordedRef.current = false;
    }

    if (snap.outcome === 'victory' && !victoryCelebratedRef.current) {
      victoryCelebratedRef.current = true;
      confetti({
        particleCount: 85,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#fde047', '#f59e0b', '#e879f9', '#38bdf8'],
      });
    } else if (snap.outcome === 'playing') {
      victoryCelebratedRef.current = false;
    }
  }, [snap.outcome, snap.mode, snap.wave, snap.totalCaptures, snap.campaignLevelId, snap.yellowCoreHp]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 288, y: 432 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    sound.unlock();
    const pt = toCanvasCoords(e.clientX, e.clientY);

    // 1. Check canvas bottom-right mute button
    if (engine.hitTestMuteButton(pt.x, pt.y)) {
      sound.muted = !sound.muted;
      setSnap(engine.getSnapshot());
      return;
    }

    // 2. In Sandbox mode, clicking any side box selects it for instant customization
    if (engine.mode === 'sandbox') {
      const hitBox = engine.hitTestBox(pt.x, pt.y);
      if (hitBox) {
        engine.selectedBoxId = engine.selectedBoxId === hitBox.id ? null : hitBox.id;
        setSnap(engine.getSnapshot());
        return;
      }
      engine.selectedBoxId = null;
    }

    // 3. Aim cannon toward pointer
    e.currentTarget.setPointerCapture(e.pointerId);
    engine.pointerActive = true;
    engine.pointerX = pt.x;
    engine.pointerY = pt.y;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!engine.pointerActive && engine.autoSweep) return;
    const pt = toCanvasCoords(e.clientX, e.clientY);
    engine.pointerX = pt.x;
    engine.pointerY = pt.y;
  };

  const handlePointerUp = () => {
    engine.pointerActive = false;
  };

  const launchCampaignStage = (idx: number) => {
    sound.unlock();
    const safeIdx = Math.max(0, Math.min(BARRAGE_CAMPAIGN_LEVELS.length - 1, idx));
    const lvl = BARRAGE_CAMPAIGN_LEVELS[safeIdx];
    setCampaignIdx(safeIdx);
    setSelectedChapter(lvl.chapter);
    setShowStageModal(false);
    setDraftCards([]);
    setShowSandboxDrawer(false);
    engine.startCampaignLevel(lvl);
    setSnap(engine.getSnapshot());
  };

  const switchMode = (newMode: GameMode) => {
    sound.unlock();
    setDraftCards([]);
    if (newMode === 'campaign') {
      setShowStageModal(true);
      setShowSandboxDrawer(false);
      return;
    }
    engine.startGame(newMode, 1, true);
    setShowSandboxDrawer(newMode === 'sandbox');
    setSnap(engine.getSnapshot());
  };

  const handlePickCard = (cardId: string) => {
    sound.unlock();
    engine.selectUpgrade(cardId);
    setDraftCards([]);
    setSnap(engine.getSnapshot());
  };

  const handleNextWave = () => {
    sound.unlock();
    // Grant 1 bonus Roguelike upgrade card on wave clear!
    engine.pendingLevelUps += 1;
    engine.startGame('roguelike', engine.wave + 1, false);
    setSnap(engine.getSnapshot());
  };

  const handleRestart = () => {
    sound.unlock();
    setDraftCards([]);
    if (engine.mode === 'campaign') {
      engine.startCampaignLevel(BARRAGE_CAMPAIGN_LEVELS[campaignIdx] || BARRAGE_CAMPAIGN_LEVELS[0]);
    } else {
      engine.startGame(engine.mode, 1, true);
    }
    setSnap(engine.getSnapshot());
  };

  const totalCampaignStars = useMemo(() => countBarrageStars(saveRecord), [saveRecord]);
  const titleInfo = useMemo(() => formatBarrageTitle(saveRecord), [saveRecord]);
  const activeCampaignLvl = BARRAGE_CAMPAIGN_LEVELS[campaignIdx] ?? BARRAGE_CAMPAIGN_LEVELS[0];

  const updateSandbox = (patch: Partial<typeof sandboxState>) => {
    const next = { ...sandboxState, ...patch };
    setSandboxState(next);
    engine.sandbox = next;
    engine.syncSandboxStats();
    setSnap(engine.getSnapshot());
  };

  const acquiredList = useMemo(() => {
    return Object.entries(snap.acquiredCards)
      .map(([id, count]) => {
        const meta = UPGRADE_POOL.find((c) => c.id === id);
        return meta ? { ...meta, count } : null;
      })
      .filter(Boolean) as Array<UpgradeCard & { count: number }>;
  }, [snap.acquiredCards]);

  const selectedBox =
    snap.selectedBoxId !== null
      ? engine.boxes.find((b) => b.id === snap.selectedBoxId) ?? null
      : null;

  const isFileProtocol = typeof window !== 'undefined' && window.location.protocol === 'file:';
  const inLocalDist =
    typeof window !== 'undefined' && window.location.pathname.replace(/\\/g, '/').includes('/dist/');
  const lobbyHref = inLocalDist ? '../../index.html' : isFileProtocol ? '../index.html' : '../';

  if (showTitleSplash) {
    const clearedCount = Object.values(saveRecord.campaignStars).filter((v) => v > 0).length;
    const nextIdxRaw = BARRAGE_CAMPAIGN_LEVELS.findIndex((l) => !saveRecord.campaignStars[l.id]);
    const nextIdx = nextIdxRaw === -1 ? 0 : nextIdxRaw;
    const splashStars = Object.values(saveRecord.campaignStars).reduce((a, b) => a + b, 0);
    return (
      <SteamTitleSplash
        episodeNo="03"
        title="極限彈幕"
        subtitle="Stickman: Hyper Barrage"
        tagline="奪取倍率光牆、疊爆 +99 連鎖彈幕，在霓虹領土拉鋸戰中壓垮敵方陣線與頭目砲艦。"
        pace="45–90 秒"
        scaleLabel="30 關＋無盡"
        accentHex="#38bdf8"
        edgeHex="#075985"
        totalStars={splashStars}
        clearedCount={clearedCount}
        nextStageNumber={nextIdx + 1}
        onQuickPlay={() => {
          setShowTitleSplash(false);
          launchCampaignStage(nextIdx);
        }}
        onOpenHub={() => {
          setShowTitleSplash(false);
          setShowStageModal(true);
        }}
      />
    );
  }

  return (
    <div
      className="relative flex h-dvh w-screen flex-col items-center justify-between overflow-hidden bg-slate-950 text-slate-100"
      style={{
        backgroundImage:
          "radial-gradient(ellipse at 50% 20%, rgba(16,12,34,0.84) 0%, rgba(7,10,20,0.96) 100%), url('./art/stage-bg.jpg')",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {/* Subtle ambient neon glow backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-28 left-1/2 h-64 w-96 -translate-x-1/2 rounded-full bg-fuchsia-500/10 blur-3xl" />
        <div className="absolute -bottom-28 left-1/2 h-64 w-96 -translate-x-1/2 rounded-full bg-amber-500/10 blur-3xl" />
      </div>

      {/* Unified Stickman Arcade Top Header & Territory Tug-of-War HUD */}
      <header className="z-10 flex w-full max-w-4xl flex-col gap-1.5 px-3 pt-2 pb-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <a
              href={lobbyHref}
              title="返回遊戲大廳"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5 text-xs font-bold text-slate-300 transition hover:border-amber-400/50 hover:bg-slate-800 hover:text-white"
            >
              <Home className="h-3.5 w-3.5" />
              <span>典藏廳</span>
            </a>
            <button
              type="button"
              onClick={() => setShowTitleSplash(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-400/35 bg-slate-900/90 px-2.5 py-1.5 text-xs font-bold text-amber-200 transition hover:border-amber-300/70 hover:bg-slate-800 cursor-pointer"
              title="回到滿版開場封面頁"
            >
              封面頁
            </button>

            <div className="flex items-center gap-2 pl-0.5">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-amber-300 via-amber-400 to-fuchsia-500 text-slate-950 shadow-[0_0_12px_rgba(217,70,239,0.45)]">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
                  <circle cx="12" cy="11" r="4.5" fill="#ffffff" stroke="#0f172a" strokeWidth="2.2" />
                  <path d="M8 9.5 Q12 8 16 9.5" stroke="#d97706" strokeWidth="2" strokeLinecap="round" />
                  <path d="M12 15.5 L12 21 M12 17 L7 13 M12 17 L17 13" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
                </svg>
              </span>
              <h1 className="text-sm font-black tracking-wide text-white sm:text-base">
                火柴人：<span className="text-amber-300">極限彈幕</span>
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Nameplate & Gacha Pill (Unified 320-combo Workshop!) */}
            <button
              onClick={() => {
                setGachaNotice(null);
                setShowGachaModal(true);
              }}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-slate-900/90 px-2.5 py-1 text-xs font-extrabold text-amber-200 transition hover:border-amber-300 hover:bg-slate-800 cursor-pointer"
              title="點擊開啟名牌轉蛋工坊（320 種組合）"
            >
              <span>{titleInfo.badge.icon}</span>
              <span className="max-w-[120px] truncate">{titleInfo.text}</span>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[10px] text-amber-300 font-num">
                <Coins className="h-3 w-3" />
                {saveRecord.coins}
              </span>
            </button>

            <span
              className="hidden md:inline-flex items-center gap-1 rounded-xl border border-amber-400/35 bg-slate-900/90 px-2 py-1 text-xs font-extrabold text-amber-300 font-num"
              title="30 關戰役星數 / 肉鴿最高波次"
            >
              <Trophy className="h-3.5 w-3.5" />
              ★{totalCampaignStars}/90 · W{saveRecord.bestWave}
            </span>

            {/* 4-Mode Switcher */}
            <div className="flex items-center rounded-xl border border-slate-800 bg-slate-900/90 p-0.5 text-xs font-bold">
              <button
                onClick={() => switchMode('campaign')}
                className={`flex items-center gap-1 rounded-lg px-2 py-1 transition ${
                  snap.mode === 'campaign'
                    ? 'bg-emerald-400 text-slate-950 shadow-[0_0_10px_rgba(52,211,153,0.5)]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Map className="h-3.5 w-3.5" />
                30 關戰役
              </button>
              <button
                onClick={() => switchMode('roguelike')}
                className={`flex items-center gap-1 rounded-lg px-2 py-1 transition ${
                  snap.mode === 'roguelike'
                    ? 'bg-amber-400 text-slate-950 shadow-[0_0_10px_rgba(251,191,36,0.45)]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                無盡肉鴿
              </button>
              <button
                onClick={() => switchMode('classic')}
                className={`flex items-center gap-1 rounded-lg px-2 py-1 transition ${
                  snap.mode === 'classic'
                    ? 'bg-fuchsia-500 text-white shadow-[0_0_10px_rgba(217,70,239,0.5)]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                經典
              </button>
              <button
                onClick={() => switchMode('sandbox')}
                className={`flex items-center gap-1 rounded-lg px-2 py-1 transition ${
                  snap.mode === 'sandbox'
                    ? 'bg-cyan-400 text-slate-950 shadow-[0_0_10px_rgba(34,211,238,0.5)]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                沙盒
              </button>
            </div>
          </div>
        </div>

        {/* Territory Tug-of-War Progress Bar + Wave/XP */}
        <div className="flex items-center gap-2 text-[11px] font-bold">
          {snap.mode === 'campaign' && (
            <button
              onClick={() => setShowStageModal(true)}
              className="shrink-0 rounded border border-emerald-400/50 bg-emerald-500/15 px-2 py-0.5 text-emerald-200 hover:bg-emerald-500/25 transition cursor-pointer"
              title={activeCampaignLvl.tip}
            >
              S{String(snap.campaignLevelId).padStart(2, '0')} {snap.ruleBadge}
            </button>
          )}
          {snap.mode === 'roguelike' && (
            <span
              className="shrink-0 rounded border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-amber-300"
              title={`當前敵方型態：${snap.enemyTitle}（核心護盾 ${snap.blueCoreHp}/${snap.blueMaxCoreHp}）`}
            >
              W{snap.wave} {snap.enemyTitle} · Lv.{snap.level}
            </span>
          )}

          {snap.lastStandActive && (
            <span className="shrink-0 animate-pulse inline-flex items-center gap-1 rounded border border-rose-400/70 bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-black text-rose-200">
              <Flame className="h-3 w-3" /> 背水超載 +45%
            </span>
          )}

          <div className="relative h-4 flex-1 overflow-hidden rounded-full border border-slate-700/80 bg-slate-900">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 transition-all duration-100"
              style={{ width: `${snap.yellowRatio.toFixed(1)}%` }}
            />
            <div
              className="absolute inset-y-0 right-0 bg-gradient-to-l from-sky-600 via-cyan-500 to-sky-400 transition-all duration-100"
              style={{ width: `${snap.blueRatio.toFixed(1)}%` }}
            />
            <div className="absolute inset-0 flex items-center justify-between px-2.5 text-[10px] font-black tracking-wider drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              <span className="text-slate-950">
                黃方 {snap.yellowRatio.toFixed(1)}%
              </span>
              <span className="text-white">
                藍方 {snap.blueRatio.toFixed(1)}%
              </span>
            </div>
          </div>

          {snap.mode === 'roguelike' && (
            <div
              className="hidden items-center gap-1.5 sm:flex"
              title="佔領敵方網格累積肉鴿強化經驗"
            >
              <span className="text-fuchsia-300">晶片充能</span>
              <div className="h-2.5 w-20 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-fuchsia-500 to-purple-400 transition-all duration-150"
                  style={{
                    width: `${Math.min(100, (snap.xp / Math.max(1, snap.xpToNext)) * 100)}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Main Arena Stage */}
      <main className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-2 py-0.5">
        <div
          style={{ height: 'min(100%, calc(100dvh - 124px), calc((100vw - 16px) * 1.5))' }}
          className="relative flex aspect-[2/3] items-center justify-center rounded-2xl border border-amber-400/35 bg-black shadow-[0_24px_64px_rgba(2,5,14,0.88)] overflow-hidden">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="h-full w-full touch-none cursor-crosshair block"
          />

          {/* Active EMP Nova Ultimate Button (Bottom-Left of Arena — Space or Tap!) */}
          {snap.outcome === 'playing' && (
            <button
              onClick={() => {
                if (engine.triggerEmpNova()) setSnap(engine.getSnapshot());
              }}
              disabled={snap.empCharge < 100}
              title="電磁脈衝清屏大絕：蒸發全屏敵彈並反制充能（空白鍵 Space 釋放）"
              className={`absolute bottom-3 left-3 z-20 flex items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-[11px] font-black transition-all font-num ${
                snap.empCharge >= 100
                  ? 'animate-bounce cursor-pointer border-cyan-300 bg-gradient-to-r from-cyan-500 via-sky-400 to-amber-300 text-slate-950 shadow-[0_0_20px_rgba(56,189,248,0.85)]'
                  : 'cursor-not-allowed border-slate-700 bg-slate-950/80 text-slate-400'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              <span>
                {snap.empCharge >= 100 ? 'EMP 清屏 (Space)' : `EMP ${snap.empCharge}%`}
              </span>
            </button>
          )}

          {/* Active Dual-Chip Synergy Evolution Badges (Top-Left of Arena!) */}
          {snap.activeSynergies.length > 0 && snap.outcome === 'playing' && (
            <div className="pointer-events-none absolute left-2.5 top-2.5 z-20 flex flex-col gap-1">
              {snap.activeSynergies.map((syn) => (
                <span
                  key={syn}
                  className="inline-flex items-center gap-1 rounded-full border border-amber-300/75 bg-amber-950/85 px-2.5 py-0.5 text-[10px] font-black text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.4)]"
                >
                  <Sparkles className="h-3 w-3 text-amber-300" />
                  {syn === 'supernova'
                    ? '超新星稜鏡砲'
                    : syn === 'plasma_storm'
                      ? '電漿共振風暴'
                      : '量子幻影極速'}
                </span>
              ))}
            </div>
          )}

          {/* Sandbox Inline Box Editor Popover */}
          {snap.mode === 'sandbox' && selectedBox && (
            <div className="absolute top-3 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-1.5 rounded-xl border border-cyan-400/50 bg-slate-950/95 px-3 py-2 shadow-2xl backdrop-blur-md">
              <div className="text-[11px] font-bold text-cyan-300">
                調整{selectedBox.side === 'left' ? '左側' : '右側'}第 {selectedBox.slotIndex + 1} 格倍率槽：
              </div>
              <div className="flex flex-wrap justify-center gap-1">
                {BOX_PRESETS.map((preset) => {
                  const active =
                    selectedBox.kind === preset.kind && selectedBox.value === preset.value;
                  return (
                    <button
                      key={preset.label}
                      onClick={() => {
                        engine.setBoxPreset(selectedBox.id, preset.kind, preset.value);
                        setSnap(engine.getSnapshot());
                      }}
                      className={`rounded-md px-2 py-0.5 text-xs font-extrabold transition ${
                        active
                          ? 'bg-fuchsia-500 text-white shadow-[0_0_8px_rgba(217,70,239,0.7)]'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Roguelike 3-Card Draft Modal */}
          {(snap.mode === 'roguelike' || snap.mode === 'campaign') && draftCards.length > 0 && snap.outcome === 'playing' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/82 p-4 backdrop-blur-sm animate-fadeIn">
              <div className="mb-3 flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/15 px-3.5 py-1 text-xs font-extrabold text-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.25)]">
                <Sparkles className="h-3.5 w-3.5" />
                戰術升級！選擇一張肉鴿強化晶片
              </div>

              <div className="flex w-full flex-col gap-2.5">
                {draftCards.map((card) => {
                  const currentLv = snap.acquiredCards[card.id] || 0;
                  const synergyHint =
                    (card.id === 'fan_volley' && (snap.acquiredCards['pierce_round'] || 0) > 0) ||
                    (card.id === 'pierce_round' && (snap.acquiredCards['fan_volley'] || 0) > 0)
                      ? '🌟 觸發進化：超新星稜鏡砲'
                      : (card.id === 'splash_warhead' && (snap.acquiredCards['wall_overcharge'] || 0) > 0) ||
                          (card.id === 'wall_overcharge' && (snap.acquiredCards['splash_warhead'] || 0) > 0)
                        ? '🌟 觸發進化：電漿共振風暴'
                        : (card.id === 'rapid_barrel' && (snap.acquiredCards['ricochet_coat'] || 0) > 0) ||
                            (card.id === 'ricochet_coat' && (snap.acquiredCards['rapid_barrel'] || 0) > 0)
                          ? '🌟 觸發進化：量子幻影極速'
                          : null;
                  const rarityStyles =
                    card.rarity === 'legendary'
                      ? 'border-amber-400/80 bg-gradient-to-r from-amber-950/90 via-slate-900/95 to-amber-950/70 hover:border-yellow-300 shadow-[0_0_20px_rgba(251,191,36,0.22)]'
                      : card.rarity === 'epic'
                      ? 'border-fuchsia-500/75 bg-gradient-to-r from-fuchsia-950/90 via-slate-900/95 to-purple-950/70 hover:border-fuchsia-300 shadow-[0_0_18px_rgba(217,70,239,0.22)]'
                      : 'border-sky-500/70 bg-gradient-to-r from-sky-950/90 via-slate-900/95 to-slate-900/90 hover:border-sky-300';

                  const badgeStyles =
                    card.rarity === 'legendary'
                      ? 'bg-amber-400 text-slate-950'
                      : card.rarity === 'epic'
                      ? 'bg-fuchsia-500 text-white'
                      : 'bg-sky-500 text-slate-950';

                  return (
                    <button
                      key={card.id}
                      onClick={() => handlePickCard(card.id)}
                      className={`group flex w-full items-center gap-3 rounded-xl border-2 p-3 text-left transition-all duration-150 hover:scale-[1.02] active:scale-[0.99] ${rarityStyles}`}
                    >
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-black/50 text-2xl shadow-inner">
                        {card.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-white text-sm">
                            {card.name}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-black ${badgeStyles}`}
                          >
                            {card.rarity === 'legendary'
                              ? '傳說'
                              : card.rarity === 'epic'
                              ? '史詩'
                              : '稀有'}
                          </span>
                          {currentLv > 0 && (
                            <span className="text-[10px] font-bold text-slate-400">
                              Lv.{currentLv} → {currentLv + 1}
                            </span>
                          )}
                          {synergyHint && (
                            <span className="animate-pulse rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                              {synergyHint}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs font-bold text-amber-300">
                          {card.subtitle}
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                          {card.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-slate-400 hover:text-slate-200">
                <input
                  type="checkbox"
                  checked={autoPickCards}
                  onChange={(e) => {
                    setAutoPickCards(e.target.checked);
                    // 勾選當下就替玩家選掉目前這組，否則畫面會停在選卡視窗
                    if (e.target.checked) handlePickCard(draftCards[0].id);
                  }}
                  className="accent-amber-400"
                />
                自動選擇強化晶片（沉浸觀戰彈幕爽感）
              </label>
            </div>
          )}

          {/* Victory / Defeat Modal with Expressive Stickman Illustration & Rank */}
          {snap.outcome !== 'playing' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/84 p-5 text-center backdrop-blur-md">
              <div className="steam-glass w-full max-w-sm rounded-2xl px-5 py-6 flex flex-col items-center shadow-2xl">
                <div className="font-serif-title text-[11px] tracking-[0.22em] uppercase mb-2 text-amber-300">
                  {snap.outcome === 'victory' ? 'FRONTLINE VICTORY' : 'BASE BREACHED'}
                </div>
                <div
                  className={`mb-2.5 flex h-20 w-20 items-center justify-center rounded-2xl border-2 ${
                    snap.outcome === 'victory'
                      ? 'border-amber-400 bg-amber-500/15 shadow-[0_0_30px_rgba(251,191,36,0.35)]'
                      : 'border-rose-500 bg-rose-500/15 shadow-[0_0_30px_rgba(244,63,94,0.35)]'
                  }`}
                >
                  {snap.outcome === 'victory' ? (
                    <svg viewBox="0 0 64 64" className="h-16 w-16" fill="none">
                      <path d="M19 23 L9 20 M19 25 L10 28" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
                      <circle cx="32" cy="24" r="10.5" fill="#ffffff" stroke="#0f172a" strokeWidth="3.5" />
                      <path d="M22.5 21 Q32 17.5 41.5 21" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
                      <path d="M26.5 23.5 Q28.5 21 30.5 23.5 M33.5 23.5 Q35.5 21 37.5 23.5" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
                      <path d="M28 27.5 Q32 31.5 36 27.5" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
                      <path d="M32 34.5 L32 48 M32 38 L19 27 M32 38 L45 27 M32 48 L24 58 M32 48 L40 58" stroke="#fde047" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 64 64" className="h-16 w-16" fill="none">
                      <circle cx="24" cy="11" r="2.5" fill="#facc15" />
                      <circle cx="40" cy="11" r="2.5" fill="#facc15" />
                      <circle cx="32" cy="26" r="10.5" fill="#ffffff" stroke="#0f172a" strokeWidth="3.5" />
                      <path d="M26.5 23.5 L30 27 M30 23.5 L26.5 27 M34 23.5 L37.5 27 M37.5 23.5 L34 27" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
                      <path d="M28.5 31 Q32 28 35.5 31" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
                      <path d="M32 36.5 L32 49 M32 40 L21 47 M32 40 L43 47 M32 49 L23 57 M32 49 L41 57" stroke="#fb7185" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>

                <span className="mb-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-0.5 text-[11px] font-black text-amber-200">
                  軍階評定：{computeCommanderRank(snap.wave, snap.totalCaptures, snap.outcome === 'victory')}
                </span>

                <h2 className="text-2xl font-black tracking-wide text-white">
                  {snap.outcome === 'victory' ? '藍軍防線全面瓦解' : '主砲陣地失守'}
                </h2>
                {snap.outcome === 'victory' && snap.mode === 'campaign' && (
                  <div className="flex items-center justify-center gap-2.5 text-4xl my-2">
                    {[1, 2, 3].map((s) => (
                      <span
                        key={s}
                        style={s <= lastEarnedStars ? { animationDelay: `${(s - 1) * 190 + 80}ms` } : undefined}
                        className={
                          s <= lastEarnedStars
                            ? 'arcade-star-pop text-amber-400 drop-shadow-[0_0_14px_rgba(251,191,36,0.9)]'
                            : 'text-slate-700'
                        }
                      >
                        ★
                      </span>
                    ))}
                  </div>
                )}
                <p className="mt-1 text-xs text-slate-300 font-num">
                  吞噬領地：<span className="font-bold text-amber-300">{snap.totalCaptures}</span> 格
                  {snap.outcome === 'victory' && (
                    <> · 賞金 <span className="font-bold text-amber-300">+{lastEarnedCoins} 金幣</span></>
                  )}
                  {snap.mode === 'campaign' && ` · 第 ${snap.campaignLevelId} 關（${snap.ruleBadge}）`}
                  {snap.mode === 'roguelike' && ` · Wave ${snap.wave}（${snap.enemyTitle}）`}
                </p>

                {snap.outcome === 'defeat' && snap.mode === 'campaign' && (
                  <p className="mt-3 rounded-xl border border-sky-400/30 bg-sky-500/10 px-3 py-2 text-left text-xs leading-relaxed text-sky-100">
                    💡 {activeCampaignLvl.tip}
                    {snap.autoSweepPower < 1 && ' 按住畫面瞄準數字大的側牆，火力才是 100%。'}
                  </p>
                )}

                <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                  {snap.outcome === 'victory' && snap.mode === 'campaign' && campaignIdx + 1 < BARRAGE_CAMPAIGN_LEVELS.length && (
                    <button
                      onClick={() => launchCampaignStage(campaignIdx + 1)}
                      className="steam-key flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-2.5 text-sm font-black text-slate-950 cursor-pointer"
                    >
                      <Zap className="h-4 w-4" />
                      挑戰第 {campaignIdx + 2} 關
                    </button>
                  )}
                  {snap.outcome === 'victory' && snap.mode === 'roguelike' && (
                    <button
                      onClick={handleNextWave}
                      className="steam-key flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-2.5 text-sm font-black text-slate-950 cursor-pointer"
                    >
                      <Zap className="h-4 w-4" />
                      挑戰 Wave {snap.wave + 1}
                    </button>
                  )}
                  {snap.mode === 'campaign' && (
                    <button
                      onClick={() => setShowStageModal(true)}
                      className="flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-slate-900 px-4 py-2.5 text-sm font-bold text-emerald-200 transition hover:bg-slate-800 cursor-pointer"
                    >
                      <Map className="h-4 w-4" />
                      選關
                    </button>
                  )}
                  <button
                    onClick={handleRestart}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800 cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    重新開局
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Desktop & Overlay Sandbox Drawer */}
        {snap.mode === 'sandbox' && showSandboxDrawer && (
          <aside className="absolute right-2 top-2 z-20 flex w-64 flex-col gap-3 rounded-2xl border border-cyan-500/40 bg-slate-950/95 p-3.5 text-xs shadow-2xl backdrop-blur-md lg:static lg:ml-3 lg:bg-slate-900/95">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-extrabold text-cyan-300 flex items-center gap-1.5">
                <Sliders className="h-4 w-4" />
                爽感沙盒控制台
              </span>
              <button
                onClick={() => setShowSandboxDrawer(false)}
                className="rounded px-1.5 py-0.5 text-[11px] font-bold text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => {
                  for (const b of engine.boxes) {
                    engine.setBoxPreset(b.id, 'add', 99);
                  }
                  setSnap(engine.getSnapshot());
                }}
                className="rounded-lg bg-fuchsia-600/80 px-2 py-1.5 font-bold text-white hover:bg-fuchsia-500"
              >
                全場 8 格 +99
              </button>
              <button
                onClick={() => {
                  engine.initBoxesDefault();
                  setSnap(engine.getSnapshot());
                }}
                className="rounded-lg bg-slate-800 px-2 py-1.5 font-bold text-slate-200 hover:bg-slate-700"
              >
                還原左+1 右+99
              </button>
              <button
                onClick={() => {
                  engine.player.bonusAmmoQueue += 200;
                  setSnap(engine.getSnapshot());
                }}
                className="rounded-lg bg-amber-500/90 px-2 py-1.5 font-black text-slate-950 hover:bg-amber-400"
              >
                黃砲注入 +200 發
              </button>
              <button
                onClick={() => {
                  engine.resetTerritory('even');
                  setSnap(engine.getSnapshot());
                }}
                className="rounded-lg bg-slate-800 px-2 py-1.5 font-bold text-slate-200 hover:bg-slate-700"
              >
                重置 50/50 領地
              </button>
            </div>

            <div className="space-y-2.5 pt-1">
              <div>
                <div className="flex justify-between text-amber-300 font-bold">
                  <span>黃方射速</span>
                  <span>{sandboxState.yellowFireRate.toFixed(1)} /s</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={14}
                  step={0.5}
                  value={sandboxState.yellowFireRate}
                  onChange={(e) => updateSandbox({ yellowFireRate: Number(e.target.value) })}
                  className="w-full accent-amber-400"
                />
              </div>

              <div>
                <div className="flex justify-between text-amber-300 font-bold">
                  <span>黃方齊射數</span>
                  <span>{sandboxState.yellowMultishot} 發</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={11}
                  step={1}
                  value={sandboxState.yellowMultishot}
                  onChange={(e) => updateSandbox({ yellowMultishot: Number(e.target.value) })}
                  className="w-full accent-amber-400"
                />
              </div>

              <div>
                <div className="flex justify-between text-sky-300 font-bold">
                  <span>藍方射速</span>
                  <span>{sandboxState.blueFireRate.toFixed(1)} /s</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={14}
                  step={0.5}
                  value={sandboxState.blueFireRate}
                  onChange={(e) => updateSandbox({ blueFireRate: Number(e.target.value) })}
                  className="w-full accent-sky-400"
                />
              </div>

              <div>
                <div className="flex justify-between text-fuchsia-300 font-bold">
                  <span>牆面充能倍率</span>
                  <span>{sandboxState.chargeSensitivity.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={5}
                  step={0.5}
                  value={sandboxState.chargeSensitivity}
                  onChange={(e) => updateSandbox({ chargeSensitivity: Number(e.target.value) })}
                  className="w-full accent-fuchsia-400"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 pt-1 text-[11px] font-bold text-slate-300 hover:text-white">
                <input
                  type="checkbox"
                  checked={sandboxState.allowBonusChain}
                  onChange={(e) => updateSandbox({ allowBonusChain: e.target.checked })}
                  className="accent-fuchsia-500"
                />
                允許獎勵彈連鎖充能（無限爽感）
              </label>
            </div>
          </aside>
        )}
      </main>

      {/* Bottom Compact Control Bar */}
      <footer className="z-10 flex w-full max-w-2xl flex-wrap items-center justify-between gap-1.5 px-3 pt-1 pb-2 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              sound.unlock();
              engine.autoSweep = !engine.autoSweep;
              setSnap(engine.getSnapshot());
            }}
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-bold transition ${
              snap.autoSweep
                ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                : 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
            }`}
            title="開啟自動擺頭時，按住畫面拖曳仍可隨時手動瞄準刷 +99 牆！"
          >
            <Crosshair className="h-3.5 w-3.5" />
            {!snap.autoSweep
              ? '滑鼠／觸控手動瞄準'
              : snap.autoSweepPower < 1
                ? `自動擺頭火力 ${Math.round(snap.autoSweepPower * 100)}%（按住瞄準 100%）`
                : '自動擺頭（按住可瞄準）'}
          </button>

          <button
            onClick={() => {
              const next =
                engine.speedMultiplier === 1 ? 2 : engine.speedMultiplier === 2 ? 3 : 1;
              engine.speedMultiplier = next;
              setSnap(engine.getSnapshot());
            }}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-extrabold text-slate-200 hover:border-slate-500"
          >
            {snap.speedMultiplier}x 速度
          </button>
        </div>

        {/* Acquired Roguelike Chips Mini-Bar */}
        {snap.mode === 'roguelike' && acquiredList.length > 0 && (
          <div className="hidden items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/80 px-2 py-1 sm:flex">
            {acquiredList.slice(0, 6).map((item) => (
              <span
                key={item.id}
                title={`${item.name} Lv.${item.count}`}
                className="inline-flex items-center gap-0.5 rounded bg-slate-800 px-1.5 py-0.5 text-[11px]"
              >
                {item.icon}
                <span className="font-bold text-amber-300">{item.count}</span>
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center gap-1.5">
          {snap.mode === 'sandbox' && (
            <>
              <button
                onClick={() => setShowSandboxDrawer((v) => !v)}
                className="rounded-lg border border-cyan-400/50 bg-cyan-500/15 px-2.5 py-1.5 font-extrabold text-cyan-300 lg:hidden"
              >
                參數面板
              </button>
              <button
                onClick={() => {
                  engine.player.bonusAmmoQueue += 99;
                  setSnap(engine.getSnapshot());
                }}
                className="rounded-lg bg-fuchsia-600 px-2.5 py-1.5 font-extrabold text-white lg:hidden"
              >
                +99 彈幕
              </button>
            </>
          )}

          <button
            onClick={() => {
              engine.paused = !engine.paused;
              setSnap(engine.getSnapshot());
            }}
            className="flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:bg-slate-800"
            title={snap.paused ? '繼續' : '暫停'}
          >
            {snap.paused ? <Play className="h-4 w-4 text-emerald-400" /> : <Pause className="h-4 w-4" />}
          </button>

          <button
            onClick={handleRestart}
            className="flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:bg-slate-800"
            title="重新開局"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            onClick={() => {
              sound.muted = !sound.muted;
              if (!sound.muted) sound.unlock();
              setSnap(engine.getSnapshot());
            }}
            className="flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:bg-slate-800"
            title={snap.muted ? '開啟音效' : '靜音'}
          >
            {snap.muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-amber-300" />}
          </button>
        </div>
      </footer>

      {/* 30-Stage Tactical Campaign Selector Modal */}
      {showStageModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md">
          <div className="flex max-h-[88dvh] w-full max-w-2xl flex-col rounded-2xl border border-emerald-400/40 bg-slate-900 p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
              <div>
                <h2 className="text-lg font-black text-white">🎯 極限彈幕・30 關戰術戰役（6 種規則輪換）</h2>
                <p className="text-xs text-slate-400">
                  已收集 <span className="font-bold text-amber-300">★ {totalCampaignStars} / 90</span> · 連續兩關絕不重複陣地規則！
                </p>
              </div>
              <button
                onClick={() => setShowStageModal(false)}
                className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-3">
              <ArcadeMetaBar
                gameSlug="barrage"
                totalStars={totalCampaignStars}
                coins={saveRecord.coins}
                onCoinsDelta={(delta) =>
                  setSaveRecord((prev) => {
                    const next = { ...prev, coins: Math.max(0, prev.coins + delta) };
                    saveBarrageData(next);
                    return next;
                  })
                }
              />
            </div>

            <div className="mb-3 grid grid-cols-3 gap-2">
              {BARRAGE_CHAPTERS.map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => setSelectedChapter(ch.id)}
                  className={`rounded-xl border px-2.5 py-2 text-left transition ${
                    selectedChapter === ch.id
                      ? 'border-emerald-400 bg-emerald-500/20 text-white'
                      : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-600'
                  }`}
                >
                  <div className="text-xs font-black">{ch.title}</div>
                  <div className="mt-0.5 text-[10px] text-slate-300/80">{ch.badge}</div>
                </button>
              ))}
            </div>

            <div className="grid flex-1 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {BARRAGE_CAMPAIGN_LEVELS.filter((l) => l.chapter === selectedChapter).map((lvl) => {
                const st = saveRecord.campaignStars[lvl.id] ?? 0;
                return (
                  <button
                    key={lvl.id}
                    onClick={() => launchCampaignStage(lvl.id - 1)}
                    className={`flex flex-col justify-between rounded-xl border p-3 text-left transition hover:-translate-y-0.5 ${
                      st > 0
                        ? 'border-amber-400/45 bg-slate-800/90 hover:border-amber-300'
                        : 'border-slate-700/80 bg-slate-950/75 hover:border-emerald-400/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-black text-emerald-300">
                        STAGE {String(lvl.id).padStart(2, '0')}
                      </span>
                      <span className="text-xs text-amber-400">
                        {[1, 2, 3].map((k) => (k <= st ? '★' : '☆')).join('')}
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-black text-white">{lvl.title}</div>
                    <div className="mt-1 inline-flex w-fit rounded-md border border-fuchsia-400/35 bg-fuchsia-500/15 px-1.5 py-0.5 text-[10px] font-bold text-fuchsia-200">
                      {lvl.ruleBadge}
                    </div>
                    <p className="mt-1.5 text-[11px] leading-snug text-slate-400">{lvl.tip}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 320-Combo Gacha Nameplate Workshop Modal */}
      {showGachaModal && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md">
          <div className="flex max-h-[88dvh] w-full max-w-lg flex-col rounded-2xl border border-fuchsia-400/45 bg-slate-900 p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Gift className="h-5 w-5 text-amber-300" />
                <h2 className="text-base font-black text-white">🎰 極限彈幕・名牌轉蛋工坊（320 組合）</h2>
              </div>
              <button
                onClick={() => setShowGachaModal(false)}
                className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-3 flex items-center justify-between rounded-xl border border-amber-400/35 bg-slate-950/80 px-3.5 py-2.5">
              <div>
                <div className="text-[11px] font-bold text-slate-400">目前裝備名牌</div>
                <div className="mt-0.5 text-base font-black text-amber-200">
                  {titleInfo.badge.icon} {titleInfo.text}
                </div>
              </div>
              <button
                onClick={() => {
                  const res = rollBarrageGacha(saveRecord);
                  if (!res.ok) {
                    setGachaNotice(res.reason);
                  } else {
                    setSaveRecord(res.next);
                    setGachaNotice(res.isNew ? `🎉 抽中新品：${res.itemLabel}` : `✨ ${res.itemLabel}`);
                    confetti({ particleCount: 40, spread: 55, origin: { y: 0.55 } });
                  }
                }}
                className="rounded-xl bg-gradient-to-r from-amber-400 to-fuchsia-500 px-3.5 py-2 text-xs font-black text-slate-950 shadow-lg hover:brightness-110"
              >
                抽轉蛋（{GACHA_COST} 💰）
              </button>
            </div>

            {gachaNotice && (
              <div className="mb-2.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200">
                {gachaNotice}
              </div>
            )}

            <div className="space-y-3 overflow-y-auto pr-1 text-xs">
              <div>
                <div className="mb-1.5 font-bold text-slate-300">
                  稱號前綴（{saveRecord.ownedPrefixes.length}/{TITLE_PREFIXES.length}）
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {TITLE_PREFIXES.map((p) => {
                    const owned = saveRecord.ownedPrefixes.includes(p.id);
                    const active = saveRecord.equippedTitle.prefixId === p.id;
                    return (
                      <button
                        key={p.id}
                        disabled={!owned}
                        onClick={() => {
                          const next = {
                            ...saveRecord,
                            equippedTitle: { ...saveRecord.equippedTitle, prefixId: p.id },
                          };
                          setSaveRecord(next);
                          saveBarrageData(next);
                        }}
                        className={`rounded-lg border px-2 py-1 font-bold ${
                          active
                            ? 'border-amber-300 bg-amber-400 text-slate-950'
                            : owned
                              ? 'border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-400/60'
                              : 'border-slate-800 bg-slate-950/60 text-slate-600'
                        }`}
                      >
                        {owned ? p.label : '🔒 ???'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1.5 font-bold text-slate-300">
                  稱號後綴（{saveRecord.ownedSuffixes.length}/{TITLE_SUFFIXES.length}）
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {TITLE_SUFFIXES.map((s) => {
                    const owned = saveRecord.ownedSuffixes.includes(s.id);
                    const active = saveRecord.equippedTitle.suffixId === s.id;
                    return (
                      <button
                        key={s.id}
                        disabled={!owned}
                        onClick={() => {
                          const next = {
                            ...saveRecord,
                            equippedTitle: { ...saveRecord.equippedTitle, suffixId: s.id },
                          };
                          setSaveRecord(next);
                          saveBarrageData(next);
                        }}
                        className={`rounded-lg border px-2 py-1 font-bold ${
                          active
                            ? 'border-amber-300 bg-amber-400 text-slate-950'
                            : owned
                              ? 'border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-400/60'
                              : 'border-slate-800 bg-slate-950/60 text-slate-600'
                        }`}
                      >
                        {owned ? s.label : '🔒 ???'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1.5 font-bold text-slate-300">
                  指揮徽章（{saveRecord.ownedBadges.length}/{BADGE_OPTIONS.length}）
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {BADGE_OPTIONS.map((b) => {
                    const owned = saveRecord.ownedBadges.includes(b.id);
                    const active = saveRecord.equippedTitle.badgeId === b.id;
                    return (
                      <button
                        key={b.id}
                        disabled={!owned}
                        onClick={() => {
                          const next = {
                            ...saveRecord,
                            equippedTitle: { ...saveRecord.equippedTitle, badgeId: b.id },
                          };
                          setSaveRecord(next);
                          saveBarrageData(next);
                        }}
                        className={`rounded-lg border px-2.5 py-1 font-bold ${
                          active
                            ? 'border-amber-300 bg-amber-400 text-slate-950'
                            : owned
                              ? 'border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-400/60'
                              : 'border-slate-800 bg-slate-950/60 text-slate-600'
                        }`}
                      >
                        {owned ? `${b.icon} ${b.label}` : '🔒 ???'}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
