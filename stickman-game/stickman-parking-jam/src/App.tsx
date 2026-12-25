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
  Car,
  Infinity as InfinityIcon,
} from 'lucide-react';
import {
  PARKING_LEVELS,
  PARKING_CHAPTERS,
  ParkingLevelDef,
  generateEndlessParkingLevel,
} from './parkingLevels';
import { EndlessMutatorModal } from './EndlessMutatorModal';
import {
  EndlessMutatorCard,
  pickThreeMutators,
  rollStageLuckyEvent,
  StageLuckyEvent,
} from './arcadeJuice';
import { ParkingGame } from './ParkingGame';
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
  | { view: 'parking'; levelIdx: number }
  | { view: 'endless_parking'; floor: number }
  | { view: 'challenge' }
  | { view: 'challenge_result'; cleared: number; totalSec: number; score: number; iqTitle: string };

const CHALLENGE_LEVEL_INDICES = [0, 3, 7, 13, 21, 29];

function computeDriverTitle(score: number, cleared: number): string {
  if (cleared === 0) return '雞腿駕照廣告三寶';
  if (score >= 4400) return 'SSS 級秋名山傳說車神';
  if (score >= 3400) return 'S 級零擦撞泊車總管';
  if (score >= 2300) return 'A 級尖峰時刻疏導達人';
  if (score >= 1300) return 'B 級安全上路優良駕駛';
  return 'C 級差點被路人吊銷駕照';
}

export function App() {
  const [showTitleSplash, setShowTitleSplash] = useState<boolean>(() => shouldStartOnTitleSplash());
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<ScreenState>({ view: 'hub' });
  const [muted, setMuted] = useState<boolean>(() => sound.isMuted());
  const [showGachaModal, setShowGachaModal] = useState(false);
  const [gachaNotice, setGachaNotice] = useState<string | null>(null);
  const [parkingChapter, setParkingChapter] = useState<1 | 2 | 3>(1);

  const [chalStageIdx, setChalStageIdx] = useState(0);
  const [chalTotalSec, setChalTotalSec] = useState(0);
  const [remixLevel, setRemixLevel] = useState<ParkingLevelDef | null>(null);
  const [remixKey, setRemixKey] = useState(0);
  const [luckyEvent, setLuckyEvent] = useState<StageLuckyEvent | null>(null);
  const [mutatorChoices, setMutatorChoices] = useState<EndlessMutatorCard[] | null>(null);
  const [activeMutator, setActiveMutator] = useState<{ card: EndlessMutatorCard; left: number } | null>(null);

  useEffect(() => {
    setRemixLevel(null);
    if (screen.view === 'parking' || screen.view === 'endless_parking') {
      setLuckyEvent(rollStageLuckyEvent(screen.view === 'endless_parking' ? 0.6 : 0.45));
    } else {
      setLuckyEvent(null);
    }
    if (screen.view === 'endless_parking' && screen.floor >= 2 && screen.floor % 2 === 0) {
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
    () => Object.values(save.parkingStars).reduce((a, b) => a + b, 0),
    [save.parkingStars]
  );
  const maxStars = PARKING_LEVELS.length * 3;
  const nameplateInfo = useMemo(() => formatNameplate(save.nameplate), [save.nameplate]);

  const handleParkingClear = useCallback(
    (levelId: number, stars: number, coinsEarned: number) => {
      const { multiplier } = recordStreakWin('parking');
      const luckyMult = luckyEvent?.coinMult ?? 1;
      const luckyFlat =
        luckyEvent && (luckyEvent.id !== 'star3_jackpot' || stars === 3) ? luckyEvent.bonusCoins : 0;
      const finalCoins = Math.round(coinsEarned * multiplier * luckyMult) + luckyFlat;
      updateSave((prev) => {
        const prevStar = prev.parkingStars[levelId] ?? 0;
        return {
          ...prev,
          coins: prev.coins + finalCoins,
          parkingStars: {
            ...prev.parkingStars,
            [levelId]: Math.max(prevStar, stars),
          },
        };
      });
    },
    [updateSave, luckyEvent]
  );

  const handleEndlessParkingClear = useCallback(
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
        endlessParkingBest: Math.max(prev.endlessParkingBest ?? 0, floor),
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
      const speedBonus = clearedCount > 0 ? Math.max(0, 1100 - totalSec * 12) : 0;
      const score = clearedCount * 800 + speedBonus;
      const iqTitle = computeDriverTitle(score, clearedCount);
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
    (_levelId: number, _stars: number, _coins: number, elapsedSec: number) => {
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
    [chalStageIdx, chalTotalSec, finishChallenge]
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
        lockedPool.push({ kind: 'badge', id: b.id, label: `車隊徽章「${b.emoji} ${b.label}」` });
      }
    });

    if (lockedPool.length === 0) {
      setGachaNotice('🎉 恭喜！所有車神名牌稱號與徽章已 100% 全數收集完畢！');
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

  const curChapterRange =
    PARKING_CHAPTERS.find((c) => c.id === parkingChapter)?.range ?? [1, 8];
  const endlessParkingLevel = useMemo(
    () => (screen.view === 'endless_parking' ? generateEndlessParkingLevel(screen.floor) : null),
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
    const clearedCount = Object.values(save.parkingStars).filter((v) => v > 0).length;
    const nextIdxRaw = PARKING_LEVELS.findIndex((l) => !save.parkingStars[l.id]);
    const nextIdx = nextIdxRaw === -1 ? 0 : nextIdxRaw;
    return (
      <SteamTitleSplash
        episodeNo="02"
        title="移車出庫"
        subtitle="Stickman: Parking Jam"
        tagline="在塞死的高峰車陣裡借位騰空，閃避低頭族路人與地鎖，用最精準的步數殺出重圍。"
        pace="1–3 分鐘"
        scaleLabel="30 關＋無盡"
        accentHex="#fb7185"
        edgeHex="#881337"
        totalStars={totalStars}
        clearedCount={clearedCount}
        nextStageNumber={nextIdx + 1}
        onQuickPlay={() => {
          setShowTitleSplash(false);
          setScreen({ view: 'parking', levelIdx: nextIdx });
        }}
        onOpenHub={() => setShowTitleSplash(false)}
      />
    );
  }

  return (
    <div className="min-h-dvh w-full bg-[radial-gradient(circle_at_50%_0%,#0c2542_0%,#090d16_62%,#020617_100%)] text-slate-100 flex flex-col">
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
              href={siblingHref('stickman-number-tower')}
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900/70 hover:bg-violet-500/20 border border-slate-800 hover:border-violet-400/40 text-xs font-bold text-slate-400 hover:text-violet-300 transition"
            >
              🏰 數字攻塔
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
              className="flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 hover:bg-slate-800 border border-sky-400/40 shadow-sm transition cursor-pointer group"
            >
              <span
                className={`w-6 h-6 rounded-full bg-gradient-to-br ${nameplateInfo.badge.bgClass} flex items-center justify-center text-sm shadow`}
              >
                {nameplateInfo.badge.emoji}
              </span>
              <span className="text-xs sm:text-sm font-black text-sky-200 group-hover:text-sky-300 truncate max-w-[165px] sm:max-w-none">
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
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-400/15 border border-sky-400/40 text-sky-300 text-xs font-black tracking-wider mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                STICKMAN: PARKING JAM · 30 關戰役 + BFS 無限車陣
              </div>
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
                火柴人：<span className="text-sky-400">移車出庫</span>大作戰
              </h1>
              <p className="text-slate-400 text-sm sm:text-base mt-2 leading-relaxed">
                整個停車場被停成死結啦！利用黃黑護欄死角借位讓道、繞開施工三角錐，抓準低頭族滑手機路人走過的空檔，將所有火柴人敞篷車帥氣送上外環公路！
              </p>
            </div>

            {/* Main 25-Stage Campaign & Endless Card */}
            <div className="rounded-3xl bg-slate-900/90 border-2 border-sky-400/45 p-5 sm:p-7 shadow-[0_0_40px_rgba(56,189,248,0.14)] mb-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center text-slate-950 shadow-lg">
                    <Car className="w-7 h-7 stroke-[2.5]" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-white">停車場戰役選關（共 30 關）</h2>
                    <p className="text-xs text-slate-400">
                      支援滑動車身或點擊車頭／車尾出庫 · 內建即時 BFS 最佳下一步提示
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      sound.playClick();
                      const nextIdx = PARKING_LEVELS.findIndex((l) => !save.parkingStars[l.id]);
                      setScreen({ view: 'parking', levelIdx: nextIdx === -1 ? 0 : nextIdx });
                    }}
                    className="py-2.5 px-5 rounded-2xl bg-gradient-to-r from-sky-400 to-blue-500 text-slate-950 font-black text-sm flex items-center gap-1.5 shadow-lg hover:brightness-110 transition cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    繼續移車戰役
                  </button>
                  <button
                    onClick={() => {
                      sound.playClick();
                      setScreen({
                        view: 'endless_parking',
                        floor: (save.endlessParkingBest ?? 0) + 1,
                      });
                    }}
                    className="py-2.5 px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-emerald-400/50 text-emerald-300 font-black text-sm flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <InfinityIcon className="w-4 h-4" />
                    無限隨機停車場（最高 {save.endlessParkingBest ?? 0} 層）
                  </button>
                </div>
              </div>

              {/* BGM, Win Streak Flame, Wearable Skin Wardrobe & 15★-90★ Milestone Star Chests */}
              <div className="mb-4">
                <ArcadeMetaBar
                  gameSlug="parking"
                  totalStars={totalStars}
                  coins={save.coins}
                  onCoinsDelta={(delta) =>
                    updateSave((prev) => ({ ...prev, coins: Math.max(0, prev.coins + delta) }))
                  }
                />
              </div>

              {/* 3 Chapter Tabs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-5">
                {PARKING_CHAPTERS.map((ch) => (
                  <button
                    key={ch.id}
                    onClick={() => {
                      sound.playClick();
                      setParkingChapter(ch.id);
                    }}
                    className={`py-2.5 px-3.5 rounded-2xl text-left border transition cursor-pointer ${
                      parkingChapter === ch.id
                        ? 'bg-sky-400/20 border-sky-400 text-sky-200 shadow'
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
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                {PARKING_LEVELS.filter(
                  (lv) => lv.id >= curChapterRange[0] && lv.id <= curChapterRange[1]
                ).map((lv) => {
                  const idx = lv.id - 1;
                  const st = save.parkingStars[lv.id] ?? 0;
                  return (
                    <button
                      key={lv.id}
                      onClick={() => {
                        sound.playClick();
                        setScreen({ view: 'parking', levelIdx: idx });
                      }}
                      className="flex flex-col items-center justify-between p-3 rounded-2xl bg-slate-800/90 hover:bg-sky-400/20 border border-slate-700 hover:border-sky-400 transition cursor-pointer text-center"
                    >
                      <span className="text-xs font-black text-sky-300">
                        LOT {lv.id} · {lv.cars.length}車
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

            {/* Bottom Row: 5-Stage Rush-Hour Time Attack + Driver Nameplate Gacha */}
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
              <div className="lg:col-span-3 rounded-3xl bg-gradient-to-br from-blue-950/70 via-slate-900 to-slate-900 border border-cyan-400/35 p-5 sm:p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5">
                      <Trophy className="w-6 h-6 text-cyan-400" />
                      <h3 className="text-lg font-black text-white">🏆 尖峰時刻極速出庫賽</h3>
                    </div>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-bold">
                      精選 6 關計時賽
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 mb-4 leading-relaxed">
                    連續突破「新手疏導、護欄借位、低頭族閃避、三角錐迷陣與終極 30 關秋名山車神」6 大關卡，爭奪車神稱號！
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
                          <span className="text-cyan-300 font-bold hidden sm:inline">{rec.iqTitle}</span>
                          <span className="font-mono font-black text-amber-300">{rec.score} pts</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  onClick={startChallenge}
                  className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950 font-black text-sm shadow-lg hover:brightness-110 transition cursor-pointer"
                >
                  ⚡ 啟動 6 關極速出庫排名賽
                </button>
              </div>

              <div className="lg:col-span-2 rounded-3xl bg-slate-900/90 border border-sky-400/30 p-5 sm:p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2.5 mb-2.5">
                    <Gift className="w-6 h-6 text-sky-400" />
                    <h3 className="text-lg font-black text-white">🎰 車神名牌轉蛋機</h3>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-4">
                    用泊車賞金抽取專屬車神前綴、後綴稱號與車隊徽章！
                  </p>
                  <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 mb-4">
                    <div className="text-[11px] text-slate-400 mb-1">目前裝備車牌稱號</div>
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-9 h-9 rounded-xl bg-gradient-to-br ${nameplateInfo.badge.bgClass} flex items-center justify-center text-lg shadow`}
                      >
                        {nameplateInfo.badge.emoji}
                      </span>
                      <span className="text-sm font-black text-sky-200">{nameplateInfo.fullText}</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    sound.playClick();
                    setGachaNotice(null);
                    setShowGachaModal(true);
                  }}
                  className="w-full py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-sky-400/40 text-sky-300 font-black text-sm transition cursor-pointer"
                >
                  🪪 打開轉蛋與車牌工坊（剩 {uncollectedGachaCount} 種）
                </button>
              </div>
            </div>
          </div>
        )}

        {screen.view === 'parking' && (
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
                    ...generateEndlessParkingLevel(seedFloor),
                    title: `🎲 隨機車陣變體 #${seedFloor}`,
                  });
                  setRemixKey((k) => k + 1);
                }}
                className="rounded-xl border border-sky-400/45 bg-sky-500/15 hover:bg-sky-500/25 px-3 py-1 font-black text-sky-200 cursor-pointer"
              >
                🎲 隨機換車陣（BFS 可解）
              </button>
            </div>
            <ParkingGame
              key={remixLevel ? `park_remix_${remixKey}` : `park_${screen.levelIdx}`}
              levelIndex={screen.levelIdx}
              customLevel={remixLevel ?? undefined}
              onSelectLevel={(idx) => setScreen({ view: 'parking', levelIdx: idx })}
              onBack={() => setScreen({ view: 'hub' })}
              onLevelClear={handleParkingClear}
            />
          </div>
        )}

        {screen.view === 'endless_parking' && endlessParkingLevel && (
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
                  setRemixLevel(generateEndlessParkingLevel(screen.floor + Math.floor(Math.random() * 300) + 10));
                  setRemixKey((k) => k + 1);
                }}
                className="rounded-xl border border-sky-400/45 bg-sky-500/15 hover:bg-sky-500/25 px-3 py-1 font-black text-sky-200 cursor-pointer"
              >
                🎲 重骰本層車陣
              </button>
            </div>
            <ParkingGame
              key={remixLevel ? `endless_park_remix_${remixKey}` : `endless_parking_${screen.floor}`}
              customLevel={remixLevel ?? endlessParkingLevel}
              endlessInfo={{
                floor: screen.floor,
                bestFloor: Math.max(save.endlessParkingBest ?? 0, screen.floor - 1),
                onNextFloor: () => setScreen({ view: 'endless_parking', floor: screen.floor + 1 }),
              }}
              onBack={() => setScreen({ view: 'hub' })}
              onLevelClear={(_id, _stars, coins) => handleEndlessParkingClear(screen.floor, coins)}
            />
            {mutatorChoices && (
              <EndlessMutatorModal
                gameSlug="parking"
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
          <ParkingGame
            key={`chal_park_${chalStageIdx}`}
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
            <div className="rounded-3xl bg-slate-900 border-2 border-cyan-400/50 p-7 shadow-2xl">
              <Award className="w-14 h-14 text-amber-400 mx-auto mb-3" />
              <div className="text-xs font-black text-cyan-300 uppercase tracking-wider mb-1">
                RUSH HOUR RANK RESULT
              </div>
              <h2 className="text-2xl font-black text-white mb-2">{screen.iqTitle}</h2>
              <p className="text-4xl font-mono font-black text-amber-400 my-3">{screen.score} PTS</p>
              <p className="text-sm text-slate-300 mb-6">
                成功清空 {screen.cleared}/{CHALLENGE_LEVEL_INDICES.length} 座停車場 · 累計時間 {screen.totalSec} 秒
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
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950 font-black text-sm cursor-pointer"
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
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl bg-slate-900 border-2 border-sky-400/50 p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-black text-white">🎰 車神轉蛋機 × 專屬名牌工坊</h3>
              <button
                onClick={() => setShowGachaModal(false)}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-sky-400/30 mb-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${nameplateInfo.badge.bgClass} flex items-center justify-center text-2xl shadow`}
                >
                  {nameplateInfo.badge.emoji}
                </span>
                <div>
                  <div className="text-[11px] text-slate-400">目前名牌預覽</div>
                  <div className="text-sm sm:text-base font-black text-sky-200">
                    {nameplateInfo.fullText}
                  </div>
                </div>
              </div>

              <button
                onClick={handleSpinGacha}
                disabled={save.coins < 100 || uncollectedGachaCount === 0}
                className="shrink-0 px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-400 to-blue-500 disabled:opacity-40 text-slate-950 font-black text-xs shadow cursor-pointer"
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
              <div className="text-xs font-bold text-slate-400 mb-2">選擇車隊徽章</div>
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
                          ? 'bg-sky-400/20 border-sky-400 text-white'
                          : unlocked
                            ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                            : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      <span>{unlocked ? b.emoji : '🔒'}</span>
                      <span>{unlocked ? b.label : '？？？'}</span>
                      {active && <Check className="w-3.5 h-3.5 text-sky-400" />}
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
                            ? 'bg-sky-400/20 border-sky-400 text-sky-200'
                            : unlocked
                              ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                              : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        <span>{unlocked ? p.text : '🔒 未解鎖稱號'}</span>
                        {active && <Check className="w-3.5 h-3.5 text-sky-400" />}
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
                            ? 'bg-sky-400/20 border-sky-400 text-sky-200'
                            : unlocked
                              ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                              : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        <span>{unlocked ? s.text : '🔒 未解鎖稱號'}</span>
                        {active && <Check className="w-3.5 h-3.5 text-sky-400" />}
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
