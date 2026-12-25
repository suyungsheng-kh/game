import React, { useState, useMemo, useCallback, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  Volume2,
  VolumeX,
  Trophy,
  Sparkles,
  Award,
  Play,
  Home,
  Gift,
  Check,
  X,
  Pencil,
  Infinity as InfinityIcon,
} from 'lucide-react';
import { DRAW_CHAPTERS, DrawLevelDef } from './drawEngine';
import { DRAW_LEVELS, generateEndlessDrawLevel } from './drawLevels';
import { EndlessMutatorModal } from './EndlessMutatorModal';
import {
  EndlessMutatorCard,
  pickThreeMutators,
  rollStageLuckyEvent,
  StageLuckyEvent,
} from './arcadeJuice';
import { DrawGame } from './DrawGame';
import {
  SaveData,
  loadSave,
  persistSave,
  formatNameplate,
  TITLE_PREFIXES,
  TITLE_SUFFIXES,
  BADGE_OPTIONS,
} from './storage';
import { sound } from './audio';
import { ArcadeMetaBar } from './ArcadeMetaBar';
import { shouldStartOnTitleSplash, SteamTitleSplash } from './SteamTitleSplash';
import { recordStreakWin } from './arcadeJuice';

type ScreenState =
  | { view: 'hub' }
  | { view: 'draw'; levelIdx: number }
  | { view: 'endless_draw'; floor: number }
  | { view: 'challenge' }
  | {
      view: 'challenge_result';
      cleared: number;
      totalSec: number;
      avgInkLeftPct: number;
      score: number;
      iqTitle: string;
    };

// 6-Stage Speed Draw Gauntlet showcasing every hazard archetype:
// Stage 3 (Cliff Bees), 6 (Peg Hang), 12 (Twin Boulders), 14 (Wind + Peg), 17 (Dual Hostage River), 25 (Twin Bombs + Hive)
const CHALLENGE_LEVEL_INDICES = [2, 5, 11, 13, 16, 24];

function computeIqTitle(score: number, cleared: number): string {
  if (cleared === 0) return 'IQ 15 畫個圈把蜜蜂一起關進來了';
  if (score >= 6200) return 'IQ 250 達文西神筆火柴人';
  if (score >= 4800) return 'IQ 190 鋼鐵穹頂建築大師';
  if (score >= 3400) return 'IQ 145 蜂群剋星一筆封神';
  if (score >= 2000) return 'IQ 105 穩健護罩好畫師';
  return 'IQ 55 差點讓火柴人變蜂窩頭';
}

export function App() {
  const [showTitleSplash, setShowTitleSplash] = useState<boolean>(() => shouldStartOnTitleSplash());
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<ScreenState>({ view: 'hub' });
  const [muted, setMuted] = useState<boolean>(() => sound.isMuted());
  const [showGachaModal, setShowGachaModal] = useState(false);
  const [gachaNotice, setGachaNotice] = useState<string | null>(null);
  const [drawChapter, setDrawChapter] = useState<1 | 2 | 3>(1);

  const [chalStageIdx, setChalStageIdx] = useState(0);
  const [chalTotalSec, setChalTotalSec] = useState(0);
  const [chalInkSum, setChalInkSum] = useState(0);
  const [remixLevel, setRemixLevel] = useState<DrawLevelDef | null>(null);
  const [remixKey, setRemixKey] = useState(0);
  const [luckyEvent, setLuckyEvent] = useState<StageLuckyEvent | null>(null);
  const [mutatorChoices, setMutatorChoices] = useState<EndlessMutatorCard[] | null>(null);
  const [activeMutator, setActiveMutator] = useState<{ card: EndlessMutatorCard; left: number } | null>(null);

  useEffect(() => {
    setRemixLevel(null);
    if (screen.view === 'draw' || screen.view === 'endless_draw') {
      setLuckyEvent(rollStageLuckyEvent(screen.view === 'endless_draw' ? 0.6 : 0.45));
    } else {
      setLuckyEvent(null);
    }
    if (screen.view === 'endless_draw' && screen.floor >= 2 && screen.floor % 2 === 0) {
      setMutatorChoices(pickThreeMutators());
    }
  }, [screen]);

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSave(next);
      return next;
    });
  }, []);

  const totalStars = useMemo(
    () => Object.values(save.drawStars).reduce((a, b) => a + b, 0),
    [save.drawStars]
  );
  const maxStars = DRAW_LEVELS.length * 3;
  const nameplateInfo = useMemo(() => formatNameplate(save.nameplate), [save.nameplate]);

  const handleDrawClear = useCallback(
    (levelId: number, stars: number, coinsEarned: number) => {
      const { multiplier } = recordStreakWin('draw');
      const luckyMult = luckyEvent?.coinMult ?? 1;
      const luckyFlat =
        luckyEvent && (luckyEvent.id !== 'star3_jackpot' || stars === 3) ? luckyEvent.bonusCoins : 0;
      const finalCoins = Math.round(coinsEarned * multiplier * luckyMult) + luckyFlat;
      updateSave((prev) => {
        const prevStar = prev.drawStars[levelId] ?? 0;
        return {
          ...prev,
          coins: prev.coins + finalCoins,
          drawStars: {
            ...prev.drawStars,
            [levelId]: Math.max(prevStar, stars),
          },
        };
      });
    },
    [updateSave, luckyEvent]
  );

  const handleEndlessClear = useCallback(
    (floor: number, coinsEarned: number) => {
      const mutMult = activeMutator?.card.coinMult ?? 1;
      const mutFlat = activeMutator?.card.flatBonus ?? 0;
      const luckyMult = luckyEvent?.coinMult ?? 1;
      const luckyFlat = luckyEvent?.bonusCoins ?? 0;
      const boosted = Math.round(coinsEarned * mutMult * luckyMult) + mutFlat + luckyFlat;
      if (activeMutator) {
        setActiveMutator((cur) => (cur && cur.left > 1 ? { ...cur, left: cur.left - 1 } : null));
      }
      updateSave((prev) => ({
        ...prev,
        coins: prev.coins + boosted,
        endlessDrawBest: Math.max(prev.endlessDrawBest ?? 0, floor),
      }));
    },
    [updateSave, activeMutator, luckyEvent]
  );

  const startChallenge = () => {
    sound.playClick();
    setChalStageIdx(0);
    setChalTotalSec(0);
    setChalInkSum(0);
    setScreen({ view: 'challenge' });
  };

  const finishChallenge = useCallback(
    (clearedCount: number, totalSec: number, inkSum: number) => {
      const avgInkLeftPct = clearedCount > 0 ? Math.round(inkSum / clearedCount) : 0;
      const baseScore = clearedCount * 850 + avgInkLeftPct * 18;
      const speedBonus = clearedCount > 0 ? Math.max(0, 1200 - totalSec * 12) : 0;
      const score = Math.round(baseScore + speedBonus);
      const iqTitle = computeIqTitle(score, clearedCount);
      const np = formatNameplate(save.nameplate);

      if (clearedCount === CHALLENGE_LEVEL_INDICES.length) {
        sound.playWin();
        confetti({ particleCount: 95, spread: 80, origin: { y: 0.55 } });
      }

      updateSave((prev) => {
        const newRec = {
          id: `${Date.now()}`,
          date: new Date().toLocaleDateString('zh-TW', { month: '2-digit', day: '2-digit' }),
          score,
          stagesCleared: clearedCount,
          avgInkLeftPct,
          totalSec,
          iqTitle,
          nameplateText: `${np.badge.emoji} ${np.fullText}`,
        };
        const updated = [newRec, ...prev.rankRecords]
          .sort((a, b) => b.score - a.score)
          .slice(0, 8);
        return {
          ...prev,
          coins: prev.coins + clearedCount * 60 + 40,
          rankRecords: updated,
        };
      });

      setScreen({
        view: 'challenge_result',
        cleared: clearedCount,
        totalSec,
        avgInkLeftPct,
        score,
        iqTitle,
      });
    },
    [save.nameplate, updateSave]
  );

  const handleChallengeStageClear = useCallback(
    (_levelId: number, _stars: number, _coins: number, elapsedSec: number, inkLeftPct: number) => {
      const nextTotalSec = chalTotalSec + elapsedSec;
      const nextInkSum = chalInkSum + inkLeftPct;
      if (chalStageIdx + 1 >= CHALLENGE_LEVEL_INDICES.length) {
        finishChallenge(CHALLENGE_LEVEL_INDICES.length, nextTotalSec, nextInkSum);
      } else {
        setTimeout(() => {
          setChalTotalSec(nextTotalSec);
          setChalInkSum(nextInkSum);
          setChalStageIdx((i) => i + 1);
        }, 700);
      }
    },
    [chalStageIdx, chalTotalSec, chalInkSum, finishChallenge]
  );

  const handleChallengeFail = useCallback(() => {
    setTimeout(() => {
      finishChallenge(chalStageIdx, chalTotalSec + 10, chalInkSum);
    }, 950);
  }, [chalStageIdx, chalTotalSec, chalInkSum, finishChallenge]);

  const handleSpinGacha = () => {
    if (save.coins < 100) return;

    const lockedPool: { kind: 'prefix' | 'suffix' | 'badge'; id: string; label: string }[] = [];
    TITLE_PREFIXES.forEach((p) => {
      if (!save.unlockedPrefixes.includes(p.id)) {
        lockedPool.push({ kind: 'prefix', id: p.id, label: `前綴稱號「${p.text}」` });
      }
    });
    TITLE_SUFFIXES.forEach((s) => {
      if (!save.unlockedSuffixes.includes(s.id)) {
        lockedPool.push({ kind: 'suffix', id: s.id, label: `後綴稱號「${s.text}」` });
      }
    });
    BADGE_OPTIONS.forEach((b) => {
      if (!save.unlockedBadges.includes(b.id)) {
        lockedPool.push({ kind: 'badge', id: b.id, label: `名牌徽章「${b.emoji} ${b.label}」` });
      }
    });

    if (lockedPool.length === 0) {
      setGachaNotice('🎉 恭喜！所有神筆名牌稱號與徽章已 100% 全數收集完畢！');
      return;
    }

    sound.playGacha();
    confetti({ particleCount: 45, spread: 60, origin: { y: 0.55 } });
    const prize = lockedPool[Math.floor(Math.random() * lockedPool.length)];

    updateSave((prev) => ({
      ...prev,
      coins: prev.coins - 100,
      unlockedPrefixes:
        prize.kind === 'prefix' ? [...prev.unlockedPrefixes, prize.id] : prev.unlockedPrefixes,
      unlockedSuffixes:
        prize.kind === 'suffix' ? [...prev.unlockedSuffixes, prize.id] : prev.unlockedSuffixes,
      unlockedBadges:
        prize.kind === 'badge' ? [...prev.unlockedBadges, prize.id] : prev.unlockedBadges,
      nameplate: {
        prefixId: prize.kind === 'prefix' ? prize.id : prev.nameplate.prefixId,
        suffixId: prize.kind === 'suffix' ? prize.id : prev.nameplate.suffixId,
        badgeId: prize.kind === 'badge' ? prize.id : prev.nameplate.badgeId,
      },
    }));
    setGachaNotice(`✨ 轉蛋中獎！獲得並自動裝備：${prize.label}`);
  };

  const uncollectedGachaCount =
    TITLE_PREFIXES.length -
    save.unlockedPrefixes.length +
    (TITLE_SUFFIXES.length - save.unlockedSuffixes.length) +
    (BADGE_OPTIONS.length - save.unlockedBadges.length);

  const curChapterRange = DRAW_CHAPTERS.find((c) => c.id === drawChapter)?.range ?? [1, 10];
  const endlessDrawLevel = useMemo(
    () => (screen.view === 'endless_draw' ? generateEndlessDrawLevel(screen.floor) : null),
    [screen]
  );

  const isFileProtocol = typeof window !== 'undefined' && window.location.protocol === 'file:';
  const inLocalDist =
    typeof window !== 'undefined' && window.location.pathname.replace(/\\/g, '/').includes('/dist/');
  const lobbyHref = inLocalDist
    ? '../../../index.html#stickman-game'
    : isFileProtocol
      ? '../../index.html#stickman-game'
      : '../../#stickman-game';
  const siblingHref = (slug: string) =>
    inLocalDist ? `../../${slug}/dist/index.html` : isFileProtocol ? `../${slug}/index.html` : `../${slug}/`;

  if (showTitleSplash && screen.view === 'hub') {
    const clearedCount = Object.values(save.drawStars).filter((v) => v > 0).length;
    const nextIdxRaw = DRAW_LEVELS.findIndex((l) => !save.drawStars[l.id]);
    const nextIdx = nextIdxRaw === -1 ? 0 : nextIdxRaw;
    return (
      <SteamTitleSplash
        episodeNo="05"
        title="一筆畫救援"
        subtitle="Stickman: Draw to Save"
        tagline="只畫一筆剛體護盾，在真實物理引擎下穩穩擋住殺人蜂群、滾石、岩漿與定時炸彈。"
        pace="10–30 秒"
        scaleLabel="30 關＋無盡"
        accentHex="#facc15"
        edgeHex="#854d0e"
        totalStars={totalStars}
        clearedCount={clearedCount}
        nextStageNumber={nextIdx + 1}
        onQuickPlay={() => {
          setShowTitleSplash(false);
          setScreen({ view: 'draw', levelIdx: nextIdx });
        }}
        onOpenHub={() => setShowTitleSplash(false)}
      />
    );
  }

  return (
    <div className="min-h-dvh w-full bg-[radial-gradient(circle_at_50%_0%,#07302a_0%,#090d16_62%,#020617_100%)] text-slate-100 flex flex-col">
      {/* Unified Arcade Top Bar */}
      <header className="w-full border-b border-slate-800/90 bg-slate-950/85 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <a
              href={lobbyHref}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-xs font-bold text-slate-300 hover:text-white transition"
              title="返回遊戲大廳"
            >
              <Home className="w-3.5 h-3.5" />
              <span>遊戲大廳</span>
            </a>
            <a
              href={siblingHref('stickman-pin-rescue')}
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900/70 hover:bg-amber-500/20 border border-slate-800 hover:border-amber-400/40 text-xs font-bold text-slate-400 hover:text-amber-300 transition"
            >
              📍 拔插銷
            </a>
            <a
              href={siblingHref('stickman-parking-jam')}
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900/70 hover:bg-sky-500/20 border border-slate-800 hover:border-sky-400/40 text-xs font-bold text-slate-400 hover:text-sky-300 transition"
            >
              🏎️ 移車
            </a>
            <a
              href={siblingHref('stickman-number-tower')}
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900/70 hover:bg-violet-500/20 border border-slate-800 hover:border-violet-400/40 text-xs font-bold text-slate-400 hover:text-violet-300 transition"
            >
              🏰 數字攻塔
            </a>
            <a
              href={siblingHref('stickman-crowd-runner')}
              className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900/70 hover:bg-cyan-500/20 border border-slate-800 hover:border-cyan-400/40 text-xs font-bold text-slate-400 hover:text-cyan-300 transition"
            >
              🏃 倍增跑酷
            </a>
            <a
              href={siblingHref('neon-frontline-td')}
              className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900/70 hover:bg-fuchsia-500/20 border border-slate-800 hover:border-fuchsia-400/40 text-xs font-bold text-slate-400 hover:text-fuchsia-300 transition"
            >
              💥 極限彈幕
            </a>

            <button
              onClick={() => {
                sound.playClick();
                setGachaNotice(null);
                setShowGachaModal(true);
              }}
              className="flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 hover:bg-slate-800 border border-emerald-400/40 shadow-sm transition cursor-pointer group"
            >
              <span
                className={`w-6 h-6 rounded-full bg-gradient-to-br ${nameplateInfo.badge.bgClass} flex items-center justify-center text-sm shadow`}
              >
                {nameplateInfo.badge.emoji}
              </span>
              <span className="text-xs sm:text-sm font-black text-emerald-200 group-hover:text-emerald-300 truncate max-w-[140px] sm:max-w-none">
                {nameplateInfo.fullText}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-800 text-xs font-extrabold text-amber-300">
              ★ {totalStars}/{maxStars}
            </div>
            <button
              onClick={() => {
                sound.playClick();
                setGachaNotice(null);
                setShowGachaModal(true);
              }}
              className="px-3 py-1 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-xs font-black text-amber-300 transition cursor-pointer"
            >
              💰 {save.coins}
            </button>
            <button
              onClick={() => setMuted(sound.toggleMute())}
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer"
              title={muted ? '開啟音效' : '靜音'}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full">
        {screen.view === 'hub' && (
          <div className="max-w-4xl mx-auto px-4 py-6 sm:py-8">
            <div className="text-center max-w-2xl mx-auto mb-7">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs font-black tracking-wider mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                STICKMAN: DRAW TO SAVE · 30 關物理實測戰役 + 無限救援
              </div>
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
                火柴人：<span className="text-emerald-400">一筆畫救援</span>大作戰
              </h1>
              <p className="text-slate-400 text-sm sm:text-base mt-2 leading-relaxed">
                別再把護罩畫成會被蜜蜂掀翻的紙帽子啦！善用<strong>剛體平衡、鐵釘吊掛、斜坡導流滾石與炸彈</strong>，只畫一筆撐過 5 秒，用最省的墨水拿下 3 星！
              </p>
            </div>

            {/* Main 30-Stage Campaign & Endless Card */}
            <div className="rounded-3xl bg-slate-900/90 border-2 border-emerald-400/45 p-5 sm:p-7 shadow-[0_0_40px_rgba(16,185,129,0.14)] mb-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-slate-950 shadow-lg">
                    <Pencil className="w-6 h-6 stroke-[2.5]" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-white">一筆畫救援戰役（共 30 關）</h2>
                    <p className="text-xs text-slate-400">
                      按住拖曳畫出一筆防護罩，放開啟動 5 秒物理考驗 · 30 關皆經離線物理引擎實測
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      sound.playClick();
                      const nextIdx = DRAW_LEVELS.findIndex((l) => !save.drawStars[l.id]);
                      setScreen({ view: 'draw', levelIdx: nextIdx === -1 ? 0 : nextIdx });
                    }}
                    className="py-2.5 px-5 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 font-black text-sm flex items-center gap-1.5 shadow-lg hover:brightness-110 transition cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    繼續救援戰役
                  </button>
                  <button
                    onClick={() => {
                      sound.playClick();
                      setScreen({ view: 'endless_draw', floor: 1 });
                    }}
                    className="py-2.5 px-4 rounded-2xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-black text-sm flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <InfinityIcon className="w-4 h-4" />
                    無限隨機救援
                    {save.endlessDrawBest > 0 && (
                      <span className="text-[11px] text-amber-300">
                        (最高 {save.endlessDrawBest} 關)
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* BGM, Win Streak Flame, Wearable Skin Wardrobe & 15★-90★ Milestone Star Chests */}
              <div className="mb-4">
                <ArcadeMetaBar
                  gameSlug="draw"
                  totalStars={totalStars}
                  coins={save.coins}
                  onCoinsDelta={(delta) =>
                    updateSave((prev) => ({ ...prev, coins: Math.max(0, prev.coins + delta) }))
                  }
                />
              </div>

              {/* 3 Chapter Tabs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
                {DRAW_CHAPTERS.map((ch) => {
                  const active = drawChapter === ch.id;
                  const chStars = DRAW_LEVELS.filter(
                    (l) => l.id >= ch.range[0] && l.id <= ch.range[1]
                  ).reduce((acc, l) => acc + (save.drawStars[l.id] ?? 0), 0);
                  const chMax = (ch.range[1] - ch.range[0] + 1) * 3;
                  return (
                    <button
                      key={ch.id}
                      onClick={() => {
                        sound.playClick();
                        setDrawChapter(ch.id);
                      }}
                      className={`text-left px-3 py-2.5 rounded-2xl border transition cursor-pointer ${
                        active
                          ? 'bg-emerald-500/15 border-emerald-400 text-white shadow'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-black">
                        <span>{ch.title}</span>
                        <span className="text-amber-300">
                          ★ {chStars}/{chMax}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{ch.badge}</div>
                    </button>
                  );
                })}
              </div>

              {/* Stage Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {DRAW_LEVELS.map((lv, idx) => {
                  if (lv.id < curChapterRange[0] || lv.id > curChapterRange[1]) return null;
                  const st = save.drawStars[lv.id] ?? 0;
                  return (
                    <button
                      key={lv.id}
                      onClick={() => {
                        sound.playClick();
                        setScreen({ view: 'draw', levelIdx: idx });
                      }}
                      className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                        st > 0
                          ? 'bg-emerald-500/10 border-emerald-400/45 hover:border-emerald-300'
                          : 'bg-slate-950/70 border-slate-800 hover:border-emerald-400/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-emerald-300">STAGE {lv.id}</span>
                        <span className="text-xs text-amber-400">
                          {'★'.repeat(st)}
                          <span className="text-slate-700">{'★'.repeat(3 - st)}</span>
                        </span>
                      </div>
                      <div className="text-xs font-bold text-slate-200 mt-1 truncate">
                        {lv.title}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Row: 6-Stage Speed Draw Challenge + Gacha Workshop */}
            <div className="grid md:grid-cols-2 gap-5">
              {/* Rank Challenge Card */}
              <div className="rounded-3xl bg-slate-900/90 border border-amber-400/35 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
                      <Trophy className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-white">6 關極速神筆排名賽</h3>
                      <p className="text-xs text-slate-400">
                        無提示連闖 6 大代表機關關，依省墨率與速度頒發 IQ 稱號
                      </p>
                    </div>
                  </div>

                  {save.rankRecords.length > 0 ? (
                    <div className="mt-3 space-y-1.5">
                      {save.rankRecords.slice(0, 3).map((r, i) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between text-xs px-3 py-1.5 rounded-xl bg-slate-950/70 border border-slate-800"
                        >
                          <span className="font-bold text-slate-200 truncate">
                            #{i + 1} {r.nameplateText}
                          </span>
                          <span className="font-mono font-black text-amber-300 shrink-0 ml-2">
                            {r.score} 分 ({r.stagesCleared}/6)
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-3 text-xs text-slate-500 bg-slate-950/50 rounded-xl p-3 border border-slate-800/80">
                      尚未有排名紀錄。快挑戰連續突破蜂群、釘子、巨岩、強風與雙彈關卡！
                    </div>
                  )}
                </div>

                <button
                  onClick={startChallenge}
                  className="mt-4 w-full py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-sm hover:brightness-110 transition cursor-pointer"
                >
                  🏆 開始 6 關極速排名賽
                </button>
              </div>

              {/* Gacha Nameplate Workshop */}
              <div className="rounded-3xl bg-slate-900/90 border border-teal-400/35 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-teal-300">
                      <Gift className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-white">神筆名牌轉蛋工坊</h3>
                      <p className="text-xs text-slate-400">
                        用過關金幣抽取稀有稱號與徽章（剩餘 {uncollectedGachaCount} 種未收集）
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 p-3 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center gap-3">
                    <span
                      className={`w-10 h-10 rounded-full bg-gradient-to-br ${nameplateInfo.badge.bgClass} flex items-center justify-center text-xl shadow`}
                    >
                      {nameplateInfo.badge.emoji}
                    </span>
                    <div>
                      <div className="text-[11px] text-slate-400">目前裝備名牌</div>
                      <div className="text-sm font-black text-emerald-200">
                        {nameplateInfo.fullText}
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    sound.playClick();
                    setGachaNotice(null);
                    setShowGachaModal(true);
                  }}
                  className="mt-4 w-full py-2.5 rounded-2xl bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/50 text-teal-200 font-black text-sm transition cursor-pointer"
                >
                  🎰 進入名牌轉蛋機（💰 100 / 抽）
                </button>
              </div>
            </div>
          </div>
        )}

        {screen.view === 'draw' && (
          <div className="space-y-1">
            <div className="max-w-4xl mx-auto px-3 pt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {luckyEvent && (
                  <span className="rounded-full border border-yellow-400/50 bg-yellow-500/15 px-2.5 py-1 font-black text-yellow-200 animate-pulse">
                    {luckyEvent.badge}：{luckyEvent.desc}
                  </span>
                )}
              </div>
              <button
                onClick={() => {
                  sound.playClick();
                  const seedFloor = Math.floor(Math.random() * 500) + 1;
                  setRemixLevel({
                    ...generateEndlessDrawLevel(seedFloor),
                    title: `🎲 隨機救援變體 #${seedFloor}`,
                  });
                  setRemixKey((k) => k + 1);
                }}
                className="rounded-xl border border-emerald-400/45 bg-emerald-500/15 hover:bg-emerald-500/25 px-3 py-1 font-black text-emerald-200 cursor-pointer"
              >
                🎲 隨機換地形（物理可解）
              </button>
            </div>
            <DrawGame
              key={remixLevel ? `draw_remix_${remixKey}` : `draw_${screen.levelIdx}`}
              levelIndex={screen.levelIdx}
              customLevel={remixLevel ?? undefined}
              onBack={() => setScreen({ view: 'hub' })}
              onLevelClear={(id, stars, coins) => handleDrawClear(id, stars, coins)}
              onSelectLevel={(nextIdx) => setScreen({ view: 'draw', levelIdx: nextIdx })}
            />
          </div>
        )}

        {screen.view === 'endless_draw' && endlessDrawLevel && (
          <div className="space-y-1">
            <div className="max-w-4xl mx-auto px-3 pt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {activeMutator && (
                  <span className="rounded-full border border-amber-400/60 bg-amber-500/20 px-2.5 py-1 font-black text-amber-200">
                    {activeMutator.card.emoji} {activeMutator.card.title}（餘 {activeMutator.left} 關）
                  </span>
                )}
                {luckyEvent && (
                  <span className="rounded-full border border-yellow-400/50 bg-yellow-500/15 px-2.5 py-1 font-black text-yellow-200">
                    {luckyEvent.badge}
                  </span>
                )}
              </div>
              <button
                onClick={() => {
                  sound.playClick();
                  setRemixLevel(generateEndlessDrawLevel(screen.floor + Math.floor(Math.random() * 300) + 10));
                  setRemixKey((k) => k + 1);
                }}
                className="rounded-xl border border-emerald-400/45 bg-emerald-500/15 hover:bg-emerald-500/25 px-3 py-1 font-black text-emerald-200 cursor-pointer"
              >
                🎲 重骰本層地形
              </button>
            </div>
            <DrawGame
              key={remixLevel ? `endless_draw_remix_${remixKey}` : `endless_draw_${screen.floor}`}
              levelIndex={0}
              customLevel={remixLevel ?? endlessDrawLevel}
              endlessInfo={{
                floor: screen.floor,
                bestFloor: save.endlessDrawBest,
                onNextEndless: () =>
                  setScreen({ view: 'endless_draw', floor: screen.floor + 1 }),
              }}
              onBack={() => setScreen({ view: 'hub' })}
              onLevelClear={(_id, _stars, coins) => handleEndlessClear(screen.floor, coins)}
            />
            {mutatorChoices && (
              <EndlessMutatorModal
                gameSlug="draw"
                floor={screen.floor}
                choices={mutatorChoices}
                onPick={(card) => {
                  if (card.coinMult || card.flatBonus) {
                    setActiveMutator({ card, left: card.floorsDuration });
                  }
                  setMutatorChoices(null);
                }}
              />
            )}
          </div>
        )}

        {screen.view === 'challenge' && (
          <DrawGame
            key={`chal-${chalStageIdx}`}
            levelIndex={CHALLENGE_LEVEL_INDICES[chalStageIdx]}
            onBack={() => setScreen({ view: 'hub' })}
            onLevelClear={handleChallengeStageClear}
            challengeMode={{
              stageNum: chalStageIdx + 1,
              totalStages: CHALLENGE_LEVEL_INDICES.length,
              onChallengeFail: handleChallengeFail,
            }}
          />
        )}

        {screen.view === 'challenge_result' && (
          <div className="max-w-lg mx-auto px-4 py-12 text-center">
            <div className="rounded-3xl bg-slate-900 border-2 border-amber-400/50 p-7 shadow-2xl">
              <Award className="w-14 h-14 text-amber-400 mx-auto mb-3" />
              <div className="text-xs font-black text-amber-300 tracking-widest mb-1">
                極速神筆排名賽結算
              </div>
              <h2 className="text-2xl font-black text-white mb-2">{screen.iqTitle}</h2>
              <p className="text-sm text-slate-300 mb-5">
                連續成功救援 {screen.cleared}/{CHALLENGE_LEVEL_INDICES.length} 關 · 平均剩餘墨水{' '}
                {screen.avgInkLeftPct}% · 累計 {screen.totalSec} 秒
              </p>
              <div className="text-4xl font-black text-emerald-300 mb-6">
                {screen.score} <span className="text-base text-slate-400">分</span>
              </div>
              <div className="flex justify-center gap-3">
                <button
                  onClick={startChallenge}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-sm cursor-pointer"
                >
                  再戰一輪
                </button>
                <button
                  onClick={() => {
                    sound.playClick();
                    setScreen({ view: 'hub' });
                  }}
                  className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm cursor-pointer"
                >
                  返回大廳
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Gacha & Nameplate Modal */}
      {showGachaModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-3xl bg-slate-900 border-2 border-emerald-400/45 p-5 sm:p-6 shadow-2xl max-h-[88dvh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <Gift className="w-5 h-5 text-emerald-400" />
                神筆名牌轉蛋與裝備
              </h3>
              <button
                onClick={() => setShowGachaModal(false)}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 mb-4">
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-10 h-10 rounded-full bg-gradient-to-br ${nameplateInfo.badge.bgClass} flex items-center justify-center text-xl`}
                >
                  {nameplateInfo.badge.emoji}
                </span>
                <div>
                  <div className="text-xs text-slate-400">持有金幣：💰 {save.coins}</div>
                  <div className="text-sm font-black text-emerald-200">{nameplateInfo.fullText}</div>
                </div>
              </div>

              <button
                onClick={handleSpinGacha}
                disabled={save.coins < 100 || uncollectedGachaCount === 0}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 disabled:opacity-40 text-slate-950 font-black text-xs cursor-pointer"
              >
                {uncollectedGachaCount === 0 ? '已全數收集' : '🎰 抽一發 (💰100)'}
              </button>
            </div>

            {gachaNotice && (
              <div className="mb-4 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-200 text-xs font-bold">
                {gachaNotice}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <div className="text-xs font-bold text-slate-400 mb-2">前綴稱號</div>
                <div className="flex flex-wrap gap-2">
                  {TITLE_PREFIXES.map((p) => {
                    const unlocked = save.unlockedPrefixes.includes(p.id);
                    const equipped = save.nameplate.prefixId === p.id;
                    return (
                      <button
                        key={p.id}
                        disabled={!unlocked}
                        onClick={() =>
                          updateSave((prev) => ({
                            ...prev,
                            nameplate: { ...prev.nameplate, prefixId: p.id },
                          }))
                        }
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 cursor-pointer ${
                          equipped
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                            : unlocked
                              ? 'bg-slate-800 border-slate-700 text-slate-200'
                              : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        {equipped && <Check className="w-3 h-3" />}
                        {unlocked ? p.text : '🔒 ???'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-400 mb-2">後綴稱號</div>
                <div className="flex flex-wrap gap-2">
                  {TITLE_SUFFIXES.map((s) => {
                    const unlocked = save.unlockedSuffixes.includes(s.id);
                    const equipped = save.nameplate.suffixId === s.id;
                    return (
                      <button
                        key={s.id}
                        disabled={!unlocked}
                        onClick={() =>
                          updateSave((prev) => ({
                            ...prev,
                            nameplate: { ...prev.nameplate, suffixId: s.id },
                          }))
                        }
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 cursor-pointer ${
                          equipped
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                            : unlocked
                              ? 'bg-slate-800 border-slate-700 text-slate-200'
                              : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        {equipped && <Check className="w-3 h-3" />}
                        {unlocked ? s.text : '🔒 ???'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-400 mb-2">專屬徽章</div>
                <div className="flex flex-wrap gap-2">
                  {BADGE_OPTIONS.map((b) => {
                    const unlocked = save.unlockedBadges.includes(b.id);
                    const equipped = save.nameplate.badgeId === b.id;
                    return (
                      <button
                        key={b.id}
                        disabled={!unlocked}
                        onClick={() =>
                          updateSave((prev) => ({
                            ...prev,
                            nameplate: { ...prev.nameplate, badgeId: b.id },
                          }))
                        }
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer ${
                          equipped
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                            : unlocked
                              ? 'bg-slate-800 border-slate-700 text-slate-200'
                              : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        <span>{unlocked ? b.emoji : '🔒'}</span>
                        <span>{unlocked ? b.label : '???'}</span>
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

export default App;
