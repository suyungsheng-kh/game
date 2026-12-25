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
  Zap,
  Infinity as InfinityIcon,
} from 'lucide-react';
import { RUNNER_CHAPTERS, RunnerLevelDef } from './runnerEngine';
import { RUNNER_LEVELS, generateEndlessRunnerLevel } from './runnerLevels';
import { EndlessMutatorModal } from './EndlessMutatorModal';
import {
  EndlessMutatorCard,
  pickThreeMutators,
  rollStageLuckyEvent,
  StageLuckyEvent,
} from './arcadeJuice';
import { RunnerGame } from './RunnerGame';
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
  | { view: 'run'; levelIdx: number }
  | { view: 'endless_run'; floor: number }
  | { view: 'challenge' }
  | {
      view: 'challenge_result';
      cleared: number;
      peakCrowd: number;
      score: number;
      iqTitle: string;
    };

// 6-Stage Speed Crowd Gauntlet: Stage 2, 8, 11, 13, 18, 26
const CHALLENGE_LEVEL_INDICES = [1, 7, 10, 12, 17, 25];

function computeIqTitle(score: number, cleared: number): string {
  if (cleared === 0) return 'IQ 12 專挑紅門撞的廣告演員';
  if (score >= 7000) return 'IQ 250 千人海嘯算術軍神';
  if (score >= 5200) return 'IQ 190 射擊洗門神指揮官';
  if (score >= 3600) return 'IQ 145 鬼步閃鋸倍增達人';
  if (score >= 2000) return 'IQ 105 穩健擴編小隊長';
  return 'IQ 50 差點被電鋸剃成光頭';
}

export function App() {
  const [showTitleSplash, setShowTitleSplash] = useState<boolean>(() => shouldStartOnTitleSplash());
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<ScreenState>({ view: 'hub' });
  const [muted, setMuted] = useState<boolean>(() => sound.isMuted());
  const [showGachaModal, setShowGachaModal] = useState(false);
  const [gachaNotice, setGachaNotice] = useState<string | null>(null);
  const [chapter, setChapter] = useState<1 | 2 | 3>(1);

  const [chalStageIdx, setChalStageIdx] = useState(0);
  const [chalPeak, setChalPeak] = useState(0);
  const [chalRemainSum, setChalRemainSum] = useState(0);
  const [remixLevel, setRemixLevel] = useState<RunnerLevelDef | null>(null);
  const [remixKey, setRemixKey] = useState(0);
  const [luckyEvent, setLuckyEvent] = useState<StageLuckyEvent | null>(null);
  const [mutatorChoices, setMutatorChoices] = useState<EndlessMutatorCard[] | null>(null);
  const [activeMutator, setActiveMutator] = useState<{ card: EndlessMutatorCard; left: number } | null>(null);

  useEffect(() => {
    setRemixLevel(null);
    if (screen.view === 'run' || screen.view === 'endless_run') {
      setLuckyEvent(rollStageLuckyEvent(screen.view === 'endless_run' ? 0.6 : 0.45));
    } else {
      setLuckyEvent(null);
    }
    if (screen.view === 'endless_run' && screen.floor >= 2 && screen.floor % 2 === 0) {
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
    () => Object.values(save.runnerStars).reduce((a, b) => a + b, 0),
    [save.runnerStars]
  );
  const maxStars = RUNNER_LEVELS.length * 3;
  const nameplateInfo = useMemo(() => formatNameplate(save.nameplate), [save.nameplate]);

  const handleRunClear = useCallback(
    (levelId: number, stars: number, coinsEarned: number, _remain: number, peakCrowd: number) => {
      const { multiplier } = recordStreakWin('runner');
      const luckyMult = luckyEvent?.coinMult ?? 1;
      const luckyFlat =
        luckyEvent && (luckyEvent.id !== 'star3_jackpot' || stars === 3) ? luckyEvent.bonusCoins : 0;
      const finalCoins = Math.round(coinsEarned * multiplier * luckyMult) + luckyFlat;
      updateSave((prev) => ({
        ...prev,
        coins: prev.coins + finalCoins,
        peakCrowdEver: Math.max(prev.peakCrowdEver ?? 10, peakCrowd),
        runnerStars: {
          ...prev.runnerStars,
          [levelId]: Math.max(prev.runnerStars[levelId] ?? 0, stars),
        },
      }));
    },
    [updateSave, luckyEvent]
  );

  const handleEndlessClear = useCallback(
    (floor: number, coinsEarned: number, peakCrowd: number) => {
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
        endlessRunnerBest: Math.max(prev.endlessRunnerBest ?? 0, floor),
        peakCrowdEver: Math.max(prev.peakCrowdEver ?? 10, peakCrowd),
      }));
    },
    [updateSave, activeMutator, luckyEvent]
  );

  const startChallenge = () => {
    sound.playClick();
    setChalStageIdx(0);
    setChalPeak(0);
    setChalRemainSum(0);
    setScreen({ view: 'challenge' });
  };

  const finishChallenge = useCallback(
    (clearedCount: number, peakCrowd: number, remainSum: number) => {
      const score = Math.round(clearedCount * 900 + remainSum * 4 + peakCrowd * 2);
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
          peakCrowd,
          iqTitle,
          nameplateText: `${np.badge.emoji} ${np.fullText}`,
        };
        const updated = [newRec, ...prev.rankRecords]
          .sort((a, b) => b.score - a.score)
          .slice(0, 8);
        return {
          ...prev,
          coins: prev.coins + clearedCount * 65 + 40,
          peakCrowdEver: Math.max(prev.peakCrowdEver ?? 10, peakCrowd),
          rankRecords: updated,
        };
      });

      setScreen({
        view: 'challenge_result',
        cleared: clearedCount,
        peakCrowd,
        score,
        iqTitle,
      });
    },
    [save.nameplate, updateSave]
  );

  const handleChallengeStageClear = useCallback(
    (_id: number, _stars: number, _coins: number, remainCrowd: number, peakCrowd: number) => {
      const nextPeak = Math.max(chalPeak, peakCrowd);
      const nextRemain = chalRemainSum + remainCrowd;
      if (chalStageIdx + 1 >= CHALLENGE_LEVEL_INDICES.length) {
        finishChallenge(CHALLENGE_LEVEL_INDICES.length, nextPeak, nextRemain);
      } else {
        setTimeout(() => {
          setChalPeak(nextPeak);
          setChalRemainSum(nextRemain);
          setChalStageIdx((i) => i + 1);
        }, 700);
      }
    },
    [chalStageIdx, chalPeak, chalRemainSum, finishChallenge]
  );

  const handleChallengeFail = useCallback(() => {
    setTimeout(() => {
      finishChallenge(chalStageIdx, chalPeak, chalRemainSum);
    }, 900);
  }, [chalStageIdx, chalPeak, chalRemainSum, finishChallenge]);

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
      setGachaNotice('🎉 恭喜！所有軍團名牌稱號與徽章已 100% 全數收集完畢！');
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

  const curChapterRange = RUNNER_CHAPTERS.find((c) => c.id === chapter)?.range ?? [1, 10];
  const endlessLevel = useMemo(
    () => (screen.view === 'endless_run' ? generateEndlessRunnerLevel(screen.floor) : null),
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
    const clearedCount = Object.values(save.runnerStars).filter((v) => v > 0).length;
    const nextIdxRaw = RUNNER_LEVELS.findIndex((l) => !save.runnerStars[l.id]);
    const nextIdx = nextIdxRaw === -1 ? 0 : nextIdxRaw;
    return (
      <SteamTitleSplash
        episodeNo="06"
        title="倍增跑酷"
        subtitle="Stickman: Math Gate Runner"
        tagline="邊衝刺邊開火洗白紅門、踩中 ×3 倍增門壯大千人火柴人軍團，正面碾碎終點巨魔。"
        pace="15–30 秒"
        scaleLabel="30 關＋無盡"
        accentHex="#22d3ee"
        edgeHex="#155e75"
        totalStars={totalStars}
        clearedCount={clearedCount}
        nextStageNumber={nextIdx + 1}
        onQuickPlay={() => {
          setShowTitleSplash(false);
          setScreen({ view: 'run', levelIdx: nextIdx });
        }}
        onOpenHub={() => setShowTitleSplash(false)}
      />
    );
  }

  return (
    <div className="min-h-dvh w-full bg-[radial-gradient(circle_at_50%_0%,#0a2a4a_0%,#090d16_62%,#020617_100%)] text-slate-100 flex flex-col">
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
              className="hidden md:inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-900/70 hover:bg-amber-500/20 border border-slate-800 hover:border-amber-400/40 text-xs font-bold text-slate-400 hover:text-amber-300 transition"
            >
              📍 拔插銷
            </a>
            <a
              href={siblingHref('stickman-parking-jam')}
              className="hidden md:inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-900/70 hover:bg-sky-500/20 border border-slate-800 hover:border-sky-400/40 text-xs font-bold text-slate-400 hover:text-sky-300 transition"
            >
              🏎️ 移車
            </a>
            <a
              href={siblingHref('stickman-number-tower')}
              className="hidden md:inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-900/70 hover:bg-violet-500/20 border border-slate-800 hover:border-violet-400/40 text-xs font-bold text-slate-400 hover:text-violet-300 transition"
            >
              🏰 攻塔
            </a>
            <a
              href={siblingHref('stickman-draw-rescue')}
              className="hidden lg:inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-900/70 hover:bg-emerald-500/20 border border-slate-800 hover:border-emerald-400/40 text-xs font-bold text-slate-400 hover:text-emerald-300 transition"
            >
              ✏️ 一筆畫
            </a>
            <a
              href={siblingHref('neon-frontline-td')}
              className="hidden xl:inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-900/70 hover:bg-fuchsia-500/20 border border-slate-800 hover:border-fuchsia-400/40 text-xs font-bold text-slate-400 hover:text-fuchsia-300 transition"
            >
              💥 彈幕
            </a>

            <button
              onClick={() => {
                sound.playClick();
                setGachaNotice(null);
                setShowGachaModal(true);
              }}
              className="flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 hover:bg-slate-800 border border-cyan-400/40 shadow-sm transition cursor-pointer group"
            >
              <span
                className={`w-6 h-6 rounded-full bg-gradient-to-br ${nameplateInfo.badge.bgClass} flex items-center justify-center text-sm shadow`}
              >
                {nameplateInfo.badge.emoji}
              </span>
              <span className="text-xs sm:text-sm font-black text-cyan-200 group-hover:text-cyan-300 truncate max-w-[130px] sm:max-w-none">
                {nameplateInfo.fullText}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div
              className="hidden sm:block px-2.5 py-1 rounded-xl bg-slate-900 border border-cyan-500/30 text-xs font-extrabold text-cyan-300"
              title="歷史最高同時人潮"
            >
              👥 最高 {save.peakCrowdEver} 人
            </div>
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
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 text-xs font-black tracking-wider mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                STICKMAN: MATH GATE RUNNER · 30 關倍增跑酷 + 無限千人模式
              </div>
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
                火柴人：<span className="text-cyan-400">倍增跑酷</span>大軍團
              </h1>
              <p className="text-slate-400 text-sm sm:text-base mt-2 leading-relaxed">
                別再像手遊廣告一樣故意撞進 <strong>-15 紅門</strong> 啦！左右疾馳秒算「先加還是先乘」、<strong>開火把紅門洗白成超大藍門</strong>、打爆火力鐵桶升級三管雷射，率領千人大軍推翻紅魔巨神！
              </p>
            </div>

            {/* Main 30-Stage Campaign & Endless Card */}
            <div className="rounded-3xl bg-slate-900/90 border-2 border-cyan-400/45 p-5 sm:p-7 shadow-[0_0_40px_rgba(14,165,233,0.16)] mb-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-slate-950 shadow-lg">
                    <Zap className="w-7 h-7 stroke-[2.5]" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-white">倍增跑酷戰役（共 30 關）</h2>
                    <p className="text-xs text-slate-400">
                      支援滑鼠／觸控左右拖曳或 A/D・方向鍵操控 · 自動向前開火洗門拆桶
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      sound.playClick();
                      const nextIdx = RUNNER_LEVELS.findIndex((l) => !save.runnerStars[l.id]);
                      setScreen({ view: 'run', levelIdx: nextIdx === -1 ? 0 : nextIdx });
                    }}
                    className="py-2.5 px-5 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 font-black text-sm flex items-center gap-1.5 shadow-lg hover:brightness-110 transition cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    繼續跑酷戰役
                  </button>
                  <button
                    onClick={() => {
                      sound.playClick();
                      setScreen({ view: 'endless_run', floor: 1 });
                    }}
                    className="py-2.5 px-4 rounded-2xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-black text-sm flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <InfinityIcon className="w-4 h-4" />
                    無限千人跑酷
                    {save.endlessRunnerBest > 0 && (
                      <span className="text-[11px] text-amber-300">
                        (最高 {save.endlessRunnerBest} 關)
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* BGM, Win Streak Flame, Wearable Skin Wardrobe & 15★-90★ Milestone Star Chests */}
              <div className="mb-4">
                <ArcadeMetaBar
                  gameSlug="runner"
                  totalStars={totalStars}
                  coins={save.coins}
                  onCoinsDelta={(delta) =>
                    updateSave((prev) => ({ ...prev, coins: Math.max(0, prev.coins + delta) }))
                  }
                />
              </div>

              {/* 3 Chapter Tabs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
                {RUNNER_CHAPTERS.map((ch) => {
                  const active = chapter === ch.id;
                  const chStars = RUNNER_LEVELS.filter(
                    (l) => l.id >= ch.range[0] && l.id <= ch.range[1]
                  ).reduce((acc, l) => acc + (save.runnerStars[l.id] ?? 0), 0);
                  const chMax = (ch.range[1] - ch.range[0] + 1) * 3;
                  return (
                    <button
                      key={ch.id}
                      onClick={() => {
                        sound.playClick();
                        setChapter(ch.id);
                      }}
                      className={`text-left px-3 py-2.5 rounded-2xl border transition cursor-pointer ${
                        active
                          ? 'bg-cyan-500/15 border-cyan-400 text-white shadow'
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
                {RUNNER_LEVELS.map((lv, idx) => {
                  if (lv.id < curChapterRange[0] || lv.id > curChapterRange[1]) return null;
                  const st = save.runnerStars[lv.id] ?? 0;
                  return (
                    <button
                      key={lv.id}
                      onClick={() => {
                        sound.playClick();
                        setScreen({ view: 'run', levelIdx: idx });
                      }}
                      className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                        st > 0
                          ? 'bg-cyan-500/10 border-cyan-400/45 hover:border-cyan-300'
                          : 'bg-slate-950/70 border-slate-800 hover:border-cyan-400/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-cyan-300">STAGE {lv.id}</span>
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

            {/* Bottom Row: 6-Stage Speed Crowd Rank Challenge + Nameplate Gacha */}
            <div className="grid md:grid-cols-2 gap-5">
              <div className="rounded-3xl bg-slate-900/90 border border-amber-400/35 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
                      <Trophy className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-white">6 關極速千人排名賽</h3>
                      <p className="text-xs text-slate-400">
                        一命連衝 6 大經典天橋關，依總生還人潮與峰值頒發軍神稱號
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
                            {r.score} 分 (峰值 {r.peakCrowd})
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-3 text-xs text-slate-500 bg-slate-950/50 rounded-xl p-3 border border-slate-800/80">
                      尚未有排名紀錄。快挑戰一命突破心算門、火力桶、洗白紅門與移動滑門！
                    </div>
                  )}
                </div>

                <button
                  onClick={startChallenge}
                  className="mt-4 w-full py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-sm hover:brightness-110 transition cursor-pointer"
                >
                  🏆 開始 6 關極速千人賽
                </button>
              </div>

              <div className="rounded-3xl bg-slate-900/90 border border-sky-400/35 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
                      <Gift className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-white">軍團名牌轉蛋工坊</h3>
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
                      <div className="text-sm font-black text-cyan-200">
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
                  className="mt-4 w-full py-2.5 rounded-2xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 font-black text-sm transition cursor-pointer"
                >
                  🎰 進入名牌轉蛋機（💰 100 / 抽）
                </button>
              </div>
            </div>
          </div>
        )}

        {screen.view === 'run' && (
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
                    ...generateEndlessRunnerLevel(seedFloor),
                    title: `🎲 隨機賽道變體 #${seedFloor}`,
                  });
                  setRemixKey((k) => k + 1);
                }}
                className="rounded-xl border border-cyan-400/45 bg-cyan-500/15 hover:bg-cyan-500/25 px-3 py-1 font-black text-cyan-200 cursor-pointer"
              >
                🎲 隨機換賽道（自動校準）
              </button>
            </div>
            <RunnerGame
              key={remixLevel ? `run_remix_${remixKey}` : `run_${screen.levelIdx}`}
              levelIndex={screen.levelIdx}
              customLevel={remixLevel ?? undefined}
              onBack={() => setScreen({ view: 'hub' })}
              onLevelClear={handleRunClear}
              onSelectLevel={(nextIdx) => setScreen({ view: 'run', levelIdx: nextIdx })}
            />
          </div>
        )}

        {screen.view === 'endless_run' && endlessLevel && (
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
                  setRemixLevel(generateEndlessRunnerLevel(screen.floor + Math.floor(Math.random() * 300) + 10));
                  setRemixKey((k) => k + 1);
                }}
                className="rounded-xl border border-cyan-400/45 bg-cyan-500/15 hover:bg-cyan-500/25 px-3 py-1 font-black text-cyan-200 cursor-pointer"
              >
                🎲 重骰本層賽道
              </button>
            </div>
            <RunnerGame
              key={remixLevel ? `endless_run_remix_${remixKey}` : `endless_run_${screen.floor}`}
              levelIndex={0}
              customLevel={remixLevel ?? endlessLevel}
              endlessInfo={{
                floor: screen.floor,
                bestFloor: save.endlessRunnerBest,
                onNextEndless: () =>
                  setScreen({ view: 'endless_run', floor: screen.floor + 1 }),
              }}
              onBack={() => setScreen({ view: 'hub' })}
              onLevelClear={(_id, _stars, coins, _rem, peak) =>
                handleEndlessClear(screen.floor, coins, peak)
              }
            />
            {mutatorChoices && (
              <EndlessMutatorModal
                gameSlug="runner"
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
          <RunnerGame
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
                極速千人排名賽結算
              </div>
              <h2 className="text-2xl font-black text-white mb-2">{screen.iqTitle}</h2>
              <p className="text-sm text-slate-300 mb-5">
                連續擊破 {screen.cleared}/{CHALLENGE_LEVEL_INDICES.length} 座巨魔堡壘 · 最高軍團規模{' '}
                {screen.peakCrowd} 人
              </p>
              <div className="text-4xl font-black text-cyan-300 mb-6">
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
          <div className="w-full max-w-xl rounded-3xl bg-slate-900 border-2 border-cyan-400/45 p-5 sm:p-6 shadow-2xl max-h-[88dvh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <Gift className="w-5 h-5 text-cyan-400" />
                軍團名牌轉蛋與裝備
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
                  <div className="text-sm font-black text-cyan-200">{nameplateInfo.fullText}</div>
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
              <div className="mb-4 px-3.5 py-2 rounded-xl bg-cyan-500/15 border border-cyan-400/50 text-cyan-200 text-xs font-bold">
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
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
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
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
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
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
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
