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
  Castle,
  Infinity as InfinityIcon,
} from 'lucide-react';
import {
  TOWER_LEVELS,
  TOWER_CHAPTERS,
  TowerLevelDef,
  generateEndlessTowerLevel,
} from './towerLevels';
import { EndlessMutatorModal } from './EndlessMutatorModal';
import {
  EndlessMutatorCard,
  pickThreeMutators,
  rollStageLuckyEvent,
  StageLuckyEvent,
} from './arcadeJuice';
import { TowerGame } from './TowerGame';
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
  | { view: 'tower'; levelIdx: number }
  | { view: 'endless_tower'; floor: number }
  | { view: 'challenge' }
  | { view: 'challenge_result'; cleared: number; totalSec: number; score: number; iqTitle: string };

// 6-Stage Speed Tower Gauntlet: double mul, boss tower, shield+curse, cross barrel, key+curse, 4-tower double-key!
const CHALLENGE_LEVEL_INDICES = [2, 5, 10, 12, 17, 23];

function computeIqTitle(score: number, cleared: number): string {
  if (cleared === 0) return 'IQ 12 體育老師算術門徒';
  if (score >= 5100) return 'IQ 260 一刀 99999 精算神';
  if (score >= 3900) return 'IQ 195 摩天塔破陣宗師';
  if (score >= 2700) return 'IQ 145 先加後乘戰術家';
  if (score >= 1500) return 'IQ 105 冷靜心算冒險者';
  return 'IQ 40 差點開局亂撿乘二劍';
}

export function App() {
  const [showTitleSplash, setShowTitleSplash] = useState<boolean>(() => shouldStartOnTitleSplash());
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<ScreenState>({ view: 'hub' });
  const [muted, setMuted] = useState<boolean>(() => sound.isMuted());
  const [showGachaModal, setShowGachaModal] = useState(false);
  const [gachaNotice, setGachaNotice] = useState<string | null>(null);
  const [towerChapter, setTowerChapter] = useState<1 | 2 | 3>(1);

  const [chalStageIdx, setChalStageIdx] = useState(0);
  const [chalTotalSec, setChalTotalSec] = useState(0);
  const [remixLevel, setRemixLevel] = useState<TowerLevelDef | null>(null);
  const [remixKey, setRemixKey] = useState(0);
  const [luckyEvent, setLuckyEvent] = useState<StageLuckyEvent | null>(null);
  const [mutatorChoices, setMutatorChoices] = useState<EndlessMutatorCard[] | null>(null);
  const [activeMutator, setActiveMutator] = useState<{ card: EndlessMutatorCard; left: number } | null>(null);

  useEffect(() => {
    setRemixLevel(null);
    if (screen.view === 'tower' || screen.view === 'endless_tower') {
      setLuckyEvent(rollStageLuckyEvent(screen.view === 'endless_tower' ? 0.6 : 0.45));
    } else {
      setLuckyEvent(null);
    }
    if (screen.view === 'endless_tower' && screen.floor >= 2 && screen.floor % 2 === 0) {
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
    () => Object.values(save.towerStars).reduce((a, b) => a + b, 0),
    [save.towerStars]
  );
  const maxStars = TOWER_LEVELS.length * 3;
  const nameplateInfo = useMemo(() => formatNameplate(save.nameplate), [save.nameplate]);

  const handleTowerClear = useCallback(
    (levelId: number, stars: number, coinsEarned: number, _sec: number, finalPower: number) => {
      const { multiplier } = recordStreakWin('tower');
      const luckyMult = luckyEvent?.coinMult ?? 1;
      const luckyFlat =
        luckyEvent && (luckyEvent.id !== 'star3_jackpot' || stars === 3) ? luckyEvent.bonusCoins : 0;
      const finalCoins = Math.round(coinsEarned * multiplier * luckyMult) + luckyFlat;
      updateSave((prev) => {
        const prevStar = prev.towerStars[levelId] ?? 0;
        return {
          ...prev,
          coins: prev.coins + finalCoins,
          highestPowerReached: Math.max(prev.highestPowerReached ?? 15, finalPower),
          towerStars: {
            ...prev.towerStars,
            [levelId]: Math.max(prevStar, stars),
          },
        };
      });
    },
    [updateSave, luckyEvent]
  );

  const handleEndlessTowerClear = useCallback(
    (floor: number, coinsEarned: number, finalPower: number) => {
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
        highestPowerReached: Math.max(prev.highestPowerReached ?? 15, finalPower),
        endlessTowerBest: Math.max(prev.endlessTowerBest ?? 0, floor),
      }));
    },
    [updateSave, activeMutator, luckyEvent]
  );

  const startChallenge = () => {
    sound.playClick();
    setChalStageIdx(0);
    setChalTotalSec(0);
    setScreen({ view: 'challenge' });
  };

  const finishChallenge = useCallback(
    (clearedCount: number, totalSec: number) => {
      const speedBonus = clearedCount > 0 ? Math.max(0, 1200 - totalSec * 12) : 0;
      const score = clearedCount * 750 + speedBonus;
      const iqTitle = computeIqTitle(score, clearedCount);
      const npText = formatNameplate(save.nameplate).fullText;

      updateSave((prev) => {
        const nextRecords = [
          {
            id: `rec_${Date.now()}`,
            date: '剛剛',
            score,
            iqTitle,
            clearedCount,
            totalTimeSec: totalSec,
            nameplateText: npText,
          },
          ...prev.rankRecords,
        ]
          .sort((a, b) => b.score - a.score)
          .slice(0, 8);

        return {
          ...prev,
          coins: prev.coins + clearedCount * 35,
          rankRecords: nextRecords,
        };
      });

      setScreen({
        view: 'challenge_result',
        cleared: clearedCount,
        totalSec,
        score,
        iqTitle,
      });
    },
    [save.nameplate, updateSave]
  );

  const handleChallengeStageClear = useCallback(
    (_levelId: number, _stars: number, _coins: number, elapsedSec: number, finalPower: number) => {
      updateSave((prev) => ({
        ...prev,
        highestPowerReached: Math.max(prev.highestPowerReached ?? 15, finalPower),
      }));
      const nextTotalSec = chalTotalSec + elapsedSec;
      if (chalStageIdx + 1 >= CHALLENGE_LEVEL_INDICES.length) {
        finishChallenge(CHALLENGE_LEVEL_INDICES.length, nextTotalSec);
      } else {
        setTimeout(() => {
          setChalTotalSec(nextTotalSec);
          setChalStageIdx((i) => i + 1);
        }, 650);
      }
    },
    [chalStageIdx, chalTotalSec, finishChallenge, updateSave]
  );

  const handleChallengeFail = useCallback(() => {
    setTimeout(() => {
      finishChallenge(chalStageIdx, chalTotalSec + 15);
    }, 950);
  }, [chalStageIdx, chalTotalSec, finishChallenge]);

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
        lockedPool.push({ kind: 'badge', id: b.id, label: `攻塔徽章「${b.emoji} ${b.label}」` });
      }
    });

    if (lockedPool.length === 0) {
      setGachaNotice('🎉 恭喜！所有攻塔名牌稱號與徽章已 100% 全數收集完畢！');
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

  const curChapterRange = TOWER_CHAPTERS.find((c) => c.id === towerChapter)?.range ?? [1, 10];
  const endlessTowerLevel = useMemo(
    () => (screen.view === 'endless_tower' ? generateEndlessTowerLevel(screen.floor) : null),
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
    const clearedCount = Object.values(save.towerStars).filter((v) => v > 0).length;
    const nextIdxRaw = TOWER_LEVELS.findIndex((l) => !save.towerStars[l.id]);
    const nextIdx = nextIdxRaw === -1 ? 0 : nextIdxRaw;
    return (
      <SteamTitleSplash
        episodeNo="04"
        title="數字攻塔"
        subtitle="Stickman: Number Tower"
        tagline="先加還是先乘？算準每一層的戰力滾雪球、引爆十字火藥桶，一路推翻整座敵方摩天塔。"
        pace="30–90 秒"
        scaleLabel="30 關＋無盡"
        accentHex="#c084fc"
        edgeHex="#581c87"
        totalStars={totalStars}
        clearedCount={clearedCount}
        nextStageNumber={nextIdx + 1}
        onQuickPlay={() => {
          setShowTitleSplash(false);
          setScreen({ view: 'tower', levelIdx: nextIdx });
        }}
        onOpenHub={() => setShowTitleSplash(false)}
      />
    );
  }

  return (
    <div className="min-h-dvh w-full bg-[radial-gradient(circle_at_50%_0%,#24124d_0%,#090d16_62%,#020617_100%)] text-slate-100 flex flex-col">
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
              📍 拔插銷救人
            </a>
            <a
              href={siblingHref('stickman-parking-jam')}
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900/70 hover:bg-sky-500/20 border border-slate-800 hover:border-sky-400/40 text-xs font-bold text-slate-400 hover:text-sky-300 transition"
            >
              🏎️ 移車出庫
            </a>
            <a
              href={siblingHref('stickman-draw-rescue')}
              className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900/70 hover:bg-emerald-500/20 border border-slate-800 hover:border-emerald-400/40 text-xs font-bold text-slate-400 hover:text-emerald-300 transition"
            >
              ✏️ 一筆畫
            </a>
            <a
              href={siblingHref('stickman-crowd-runner')}
              className="hidden xl:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900/70 hover:bg-cyan-500/20 border border-slate-800 hover:border-cyan-400/40 text-xs font-bold text-slate-400 hover:text-cyan-300 transition"
            >
              🏃 倍增跑酷
            </a>
            <a
              href={siblingHref('neon-frontline-td')}
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900/70 hover:bg-fuchsia-500/20 border border-slate-800 hover:border-fuchsia-400/40 text-xs font-bold text-slate-400 hover:text-fuchsia-300 transition"
            >
              💥 極限彈幕
            </a>

            <button
              onClick={() => {
                sound.playClick();
                setGachaNotice(null);
                setShowGachaModal(true);
              }}
              className="flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 hover:bg-slate-800 border border-violet-400/40 shadow-sm transition cursor-pointer group"
            >
              <span
                className={`w-6 h-6 rounded-full bg-gradient-to-br ${nameplateInfo.badge.bgClass} flex items-center justify-center text-sm shadow`}
              >
                {nameplateInfo.badge.emoji}
              </span>
              <span className="text-xs sm:text-sm font-black text-violet-200 group-hover:text-violet-300 truncate max-w-[165px] sm:max-w-none">
                {nameplateInfo.fullText}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div
              className="hidden sm:block px-2.5 py-1 rounded-xl bg-slate-900 border border-violet-500/30 text-xs font-extrabold text-violet-300"
              title="歷史最高突破戰力"
            >
              ⚡ 最高 {(save.highestPowerReached ?? 15).toLocaleString()}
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
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/15 border border-violet-400/40 text-violet-300 text-xs font-black tracking-wider mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                STICKMAN: NUMBER TOWER · 30 關戰役 + 無限摩天塔
              </div>
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
                火柴人：<span className="text-violet-400">數字攻塔</span>傳奇
              </h1>
              <p className="text-slate-400 text-sm sm:text-base mt-2 leading-relaxed">
                每座塔都必須<strong>由下往上逐層突破</strong>！抓準提早翻倍與先加後乘的時機、用聖盾抵銷擋路詛咒、靠十字火藥桶炸碎相鄰塔高牆，一路滾雪球斬殺魔王！
              </p>
            </div>

            {/* Main 30-Stage Campaign & Endless Card */}
            <div className="rounded-3xl bg-slate-900/90 border-2 border-violet-400/45 p-5 sm:p-7 shadow-[0_0_40px_rgba(139,92,246,0.16)] mb-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-400 to-purple-700 flex items-center justify-center text-white shadow-lg">
                    <Castle className="w-7 h-7 stroke-[2.2]" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-white">魔塔戰役選關（共 30 關）</h2>
                    <p className="text-xs text-slate-400">
                      由下往上逐層點擊攻塔 · Z 鍵一鍵悔棋 · 內建精確求解與算術死鎖檢測提示
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      sound.playClick();
                      const nextIdx = TOWER_LEVELS.findIndex((l) => !save.towerStars[l.id]);
                      setScreen({ view: 'tower', levelIdx: nextIdx === -1 ? 0 : nextIdx });
                    }}
                    className="py-2.5 px-5 rounded-2xl bg-gradient-to-r from-violet-500 to-amber-500 text-white font-black text-sm flex items-center gap-1.5 shadow-lg hover:brightness-110 transition cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    繼續攻塔戰役
                  </button>
                  <button
                    onClick={() => {
                      sound.playClick();
                      setScreen({
                        view: 'endless_tower',
                        floor: (save.endlessTowerBest ?? 0) + 1,
                      });
                    }}
                    className="py-2.5 px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-emerald-400/50 text-emerald-300 font-black text-sm flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <InfinityIcon className="w-4 h-4" />
                    無限隨機摩天塔（最高 {save.endlessTowerBest ?? 0} 層）
                  </button>
                </div>
              </div>

              {/* BGM, Win Streak Flame, Wearable Skin Wardrobe & 15★-90★ Milestone Star Chests */}
              <div className="mb-4">
                <ArcadeMetaBar
                  gameSlug="tower"
                  totalStars={totalStars}
                  coins={save.coins}
                  onCoinsDelta={(delta) =>
                    updateSave((prev) => ({ ...prev, coins: Math.max(0, prev.coins + delta) }))
                  }
                />
              </div>

              {/* 3 Chapter Tabs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-5">
                {TOWER_CHAPTERS.map((ch) => (
                  <button
                    key={ch.id}
                    onClick={() => {
                      sound.playClick();
                      setTowerChapter(ch.id);
                    }}
                    className={`py-2.5 px-3.5 rounded-2xl text-left border transition cursor-pointer ${
                      towerChapter === ch.id
                        ? 'bg-violet-500/20 border-violet-400 text-violet-200 shadow'
                        : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    <div className="text-xs sm:text-sm font-black">{ch.title}</div>
                    <div className="text-[11px] opacity-80 mt-0.5">
                      第 {ch.range[0]}–{ch.range[1]} 關 · {ch.badge}
                    </div>
                  </button>
                ))}
              </div>

              {/* Chapter Stages Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {TOWER_LEVELS.filter(
                  (lv) => lv.id >= curChapterRange[0] && lv.id <= curChapterRange[1]
                ).map((lv) => {
                  const idx = lv.id - 1;
                  const st = save.towerStars[lv.id] ?? 0;
                  return (
                    <button
                      key={lv.id}
                      onClick={() => {
                        sound.playClick();
                        setScreen({ view: 'tower', levelIdx: idx });
                      }}
                      className="flex flex-col items-center justify-between p-3 rounded-2xl bg-slate-800/90 hover:bg-violet-500/20 border border-slate-700 hover:border-violet-400 transition cursor-pointer text-center"
                    >
                      <span className="text-xs font-black text-violet-300">
                        STAGE {lv.id} · {lv.towers.length}塔
                      </span>
                      <span className="text-xs font-bold text-white line-clamp-1 my-1">
                        {lv.title}
                      </span>
                      <span className="text-xs tracking-wider text-amber-400">
                        {st > 0 ? '★'.repeat(st) + '☆'.repeat(3 - st) : '☆☆☆'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Row: 6-Stage Speed Tower Rank Challenge + Nameplate Gacha */}
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
              <div className="lg:col-span-3 rounded-3xl bg-gradient-to-br from-violet-950/70 via-slate-900 to-slate-900 border border-fuchsia-400/35 p-5 sm:p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5">
                      <Trophy className="w-6 h-6 text-amber-400" />
                      <h3 className="text-lg font-black text-white">🏆 摩天塔極速心算排名賽</h3>
                    </div>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-fuchsia-500/20 text-fuchsia-300 font-bold">
                      精選 6 關計時賽
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 mb-4 leading-relaxed">
                    零失誤連續突破「先加後乘、聖盾破咒、火藥拆彈與四塔迷陣」6 大精選關卡，將你的專屬勇者名牌刻上排行榜！
                  </p>

                  <div className="space-y-1.5 mb-4">
                    {save.rankRecords.slice(0, 4).map((rec, i) => (
                      <div
                        key={rec.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950/65 border border-slate-800 text-xs"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center font-black text-[11px] ${
                              i === 0
                                ? 'bg-amber-400 text-slate-950'
                                : i === 1
                                  ? 'bg-slate-300 text-slate-950'
                                  : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {i + 1}
                          </span>
                          <span className="font-bold text-slate-200 truncate">{rec.nameplateText}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-violet-300 font-bold hidden sm:inline">{rec.iqTitle}</span>
                          <span className="font-mono font-black text-amber-300">{rec.score} pts</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  onClick={startChallenge}
                  className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-600 text-white font-black text-sm shadow-lg hover:brightness-110 transition cursor-pointer"
                >
                  ⚡ 啟動 6 關極速心算排名賽
                </button>
              </div>

              <div className="lg:col-span-2 rounded-3xl bg-slate-900/90 border border-violet-400/30 p-5 sm:p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2.5 mb-2.5">
                    <Gift className="w-6 h-6 text-violet-400" />
                    <h3 className="text-lg font-black text-white">🎰 弒神名牌轉蛋機</h3>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-4">
                    用攻塔賞金抽取專屬算術爆笑前綴、後綴稱號與戰紋徽章！
                  </p>
                  <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 mb-4">
                    <div className="text-[11px] text-slate-400 mb-1">目前裝備名牌</div>
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-9 h-9 rounded-xl bg-gradient-to-br ${nameplateInfo.badge.bgClass} flex items-center justify-center text-lg shadow`}
                      >
                        {nameplateInfo.badge.emoji}
                      </span>
                      <span className="text-sm font-black text-violet-200">{nameplateInfo.fullText}</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    sound.playClick();
                    setGachaNotice(null);
                    setShowGachaModal(true);
                  }}
                  className="w-full py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-violet-400/40 text-violet-300 font-black text-sm transition cursor-pointer"
                >
                  🪪 打開轉蛋與名牌工坊（剩 {uncollectedGachaCount} 種）
                </button>
              </div>
            </div>
          </div>
        )}

        {screen.view === 'tower' && (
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
                    ...generateEndlessTowerLevel(seedFloor),
                    title: `🎲 隨機魔塔變體 #${seedFloor}`,
                  });
                  setRemixKey((k) => k + 1);
                }}
                className="rounded-xl border border-violet-400/45 bg-violet-500/15 hover:bg-violet-500/25 px-3 py-1 font-black text-violet-200 cursor-pointer"
              >
                🎲 隨機換魔塔（求解可解）
              </button>
            </div>
            <TowerGame
              key={remixLevel ? `tower_remix_${remixKey}` : `tower_${screen.levelIdx}`}
              levelIndex={screen.levelIdx}
              customLevel={remixLevel ?? undefined}
              onSelectLevel={(idx) => setScreen({ view: 'tower', levelIdx: idx })}
              onBack={() => setScreen({ view: 'hub' })}
              onLevelClear={handleTowerClear}
            />
          </div>
        )}

        {screen.view === 'endless_tower' && endlessTowerLevel && (
          <div className="space-y-1">
            <div className="max-w-4xl mx-auto px-3 pt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {activeMutator && (
                  <span className="rounded-full border border-amber-400/60 bg-amber-500/20 px-2.5 py-1 font-black text-amber-200">
                    {activeMutator.card.emoji} {activeMutator.card.title}（餘 {activeMutator.left} 層）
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
                  setRemixLevel(generateEndlessTowerLevel(screen.floor + Math.floor(Math.random() * 300) + 10));
                  setRemixKey((k) => k + 1);
                }}
                className="rounded-xl border border-violet-400/45 bg-violet-500/15 hover:bg-violet-500/25 px-3 py-1 font-black text-violet-200 cursor-pointer"
              >
                🎲 重骰本層魔塔
              </button>
            </div>
            <TowerGame
              key={remixLevel ? `endless_tower_remix_${remixKey}` : `endless_tower_${screen.floor}`}
              customLevel={remixLevel ?? endlessTowerLevel}
              endlessInfo={{
                floor: screen.floor,
                bestFloor: Math.max(save.endlessTowerBest ?? 0, screen.floor - 1),
                onNextFloor: () => setScreen({ view: 'endless_tower', floor: screen.floor + 1 }),
              }}
              onBack={() => setScreen({ view: 'hub' })}
              onLevelClear={(_id, _stars, coins, _sec, fp) =>
                handleEndlessTowerClear(screen.floor, coins, fp)
              }
            />
            {mutatorChoices && (
              <EndlessMutatorModal
                gameSlug="tower"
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
          <TowerGame
            key={`chal_tower_${chalStageIdx}`}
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
          <div className="max-w-md mx-auto px-4 py-12 text-center">
            <div className="rounded-3xl bg-slate-900 border-2 border-violet-400/50 p-7 shadow-2xl">
              <Award className="w-14 h-14 text-amber-400 mx-auto mb-3" />
              <div className="text-xs font-black text-violet-300 uppercase tracking-wider mb-1">
                NUMBER TOWER RANK RESULT
              </div>
              <h2 className="text-2xl font-black text-white mb-2">{screen.iqTitle}</h2>
              <p className="text-4xl font-mono font-black text-amber-400 my-3">{screen.score} PTS</p>
              <p className="text-sm text-slate-300 mb-6">
                成功制霸 {screen.cleared}/{CHALLENGE_LEVEL_INDICES.length} 座魔塔 · 累計時間 {screen.totalSec} 秒
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={() => {
                    sound.playClick();
                    setScreen({ view: 'hub' });
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm cursor-pointer"
                >
                  返回選關大廳
                </button>
                <button
                  onClick={startChallenge}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-600 text-white font-black text-sm cursor-pointer"
                >
                  再次挑戰刷新紀錄
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {showGachaModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl bg-slate-900 border-2 border-violet-400/50 p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-black text-white">🎰 數字攻塔轉蛋機 × 勇者名牌工坊</h3>
              <button
                onClick={() => setShowGachaModal(false)}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-violet-400/30 mb-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${nameplateInfo.badge.bgClass} flex items-center justify-center text-2xl shadow`}
                >
                  {nameplateInfo.badge.emoji}
                </span>
                <div>
                  <div className="text-[11px] text-slate-400">目前名牌預覽</div>
                  <div className="text-sm sm:text-base font-black text-violet-200">
                    {nameplateInfo.fullText}
                  </div>
                </div>
              </div>

              <button
                onClick={handleSpinGacha}
                disabled={save.coins < 100 || uncollectedGachaCount === 0}
                className="shrink-0 px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-500 to-amber-500 disabled:opacity-40 text-white font-black text-xs shadow cursor-pointer"
              >
                {uncollectedGachaCount === 0 ? '已全數收集！' : `轉蛋抽獎 (100 💰)`}
              </button>
            </div>

            {gachaNotice && (
              <div className="mb-4 px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold">
                {gachaNotice}
              </div>
            )}

            <div className="mb-4">
              <div className="text-xs font-bold text-slate-400 mb-2">選擇攻塔徽章</div>
              <div className="flex flex-wrap gap-2">
                {BADGE_OPTIONS.map((b) => {
                  const unlocked = save.unlockedBadges.includes(b.id);
                  const active = save.nameplate.badgeId === b.id;
                  return (
                    <button
                      key={b.id}
                      disabled={!unlocked}
                      onClick={() => {
                        sound.playClick();
                        updateSave((prev) => ({
                          ...prev,
                          nameplate: { ...prev.nameplate, badgeId: b.id },
                        }));
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition cursor-pointer ${
                        active
                          ? 'bg-violet-500/20 border-violet-400 text-white'
                          : unlocked
                            ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                            : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      <span>{unlocked ? b.emoji : '🔒'}</span>
                      <span>{unlocked ? b.label : '？？？'}</span>
                      {active && <Check className="w-3.5 h-3.5 text-violet-400" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="text-xs font-bold text-slate-400 mb-2">前綴稱號</div>
                <div className="space-y-1.5">
                  {TITLE_PREFIXES.map((p) => {
                    const unlocked = save.unlockedPrefixes.includes(p.id);
                    const active = save.nameplate.prefixId === p.id;
                    return (
                      <button
                        key={p.id}
                        disabled={!unlocked}
                        onClick={() => {
                          sound.playClick();
                          updateSave((prev) => ({
                            ...prev,
                            nameplate: { ...prev.nameplate, prefixId: p.id },
                          }));
                        }}
                        className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold border flex items-center justify-between transition cursor-pointer ${
                          active
                            ? 'bg-violet-500/20 border-violet-400 text-violet-200'
                            : unlocked
                              ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                              : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        <span>{unlocked ? p.text : '🔒 未解鎖稱號'}</span>
                        {active && <Check className="w-3.5 h-3.5 text-violet-400" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-400 mb-2">後綴稱號</div>
                <div className="space-y-1.5">
                  {TITLE_SUFFIXES.map((s) => {
                    const unlocked = save.unlockedSuffixes.includes(s.id);
                    const active = save.nameplate.suffixId === s.id;
                    return (
                      <button
                        key={s.id}
                        disabled={!unlocked}
                        onClick={() => {
                          sound.playClick();
                          updateSave((prev) => ({
                            ...prev,
                            nameplate: { ...prev.nameplate, suffixId: s.id },
                          }));
                        }}
                        className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold border flex items-center justify-between transition cursor-pointer ${
                          active
                            ? 'bg-violet-500/20 border-violet-400 text-violet-200'
                            : unlocked
                              ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                              : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        <span>{unlocked ? s.text : '🔒 未解鎖稱號'}</span>
                        {active && <Check className="w-3.5 h-3.5 text-violet-400" />}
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
