import React, { useEffect, useMemo, useState } from 'react';
import { Coins, FlaskConical, Home, Infinity as InfinityIcon, Sparkles, Star, Trophy, Volume2, VolumeX } from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  generateEndlessSortLevel,
  SORT_CHAPTERS,
  SORT_LEVELS,
  SortLevelDef,
} from './sortEngine';
import { SortGame } from './SortGame';
import {
  GACHA_BADGES,
  GACHA_BORDERS,
  GACHA_TITLES,
  loadSortSave,
  persistSortSave,
  SortSaveData,
} from './storage';
import { ArcadeMetaBar } from './ArcadeMetaBar';
import { shouldStartOnTitleSplash, SteamTitleSplash } from './SteamTitleSplash';
import { EndlessMutatorModal } from './EndlessMutatorModal';
import {
  buildViralShareText,
  copyViralText,
  downloadGamePosterPng,
  EndlessMutatorCard,
  getDailySeedInfo,
  getDailyStageIndices,
  getGlobalPercentile,
  loadStreak,
  pickThreeMutators,
  recordStreakWin,
} from './arcadeJuice';
import { sound } from './audio';

export function App() {
  const [showTitleSplash, setShowTitleSplash] = useState<boolean>(() => shouldStartOnTitleSplash());
  const [save, setSave] = useState<SortSaveData>(() => loadSortSave());
  const [activeLevel, setActiveLevel] = useState<SortLevelDef | null>(null);
  const [endlessFloor, setEndlessFloor] = useState<number | null>(null);
  const [challengeRun, setChallengeRun] = useState<{ stages: SortLevelDef[]; idx: number; startMs: number; elapsedSec: number; finishedSec: number | null } | null>(null);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    if (!challengeRun || challengeRun.finishedSec !== null) return;
    const id = window.setInterval(() => {
      setChallengeRun((cur) => (cur && cur.finishedSec === null ? { ...cur, elapsedSec: (performance.now() - cur.startMs) / 1000 } : cur));
    }, 100);
    return () => window.clearInterval(id);
  }, [challengeRun?.startMs, challengeRun?.finishedSec]);
  const [showGacha, setShowGacha] = useState(false);
  const [gachaMsg, setGachaMsg] = useState('');
  const [shareToast, setShareToast] = useState('');
  const [mutatorChoices, setMutatorChoices] = useState<EndlessMutatorCard[] | null>(null);
  const [activeMutator, setActiveMutator] = useState<{ card: EndlessMutatorCard; left: number } | null>(null);
  const dailyInfo = useMemo(() => getDailySeedInfo(), []);

  const isFileProtocol = typeof window !== 'undefined' && window.location.protocol === 'file:';
  const inLocalDist =
    typeof window !== 'undefined' && window.location.pathname.replace(/\\/g, '/').includes('/dist/');
  const hubHref = inLocalDist ? '../../index.html' : isFileProtocol ? '../index.html' : '../';

  const totalStars = useMemo(
    () => Object.values(save.sortStars).reduce((a, b) => a + b, 0),
    [save.sortStars]
  );

  const updateSave = (fn: (prev: SortSaveData) => SortSaveData) => {
    setSave((prev) => {
      const next = fn(prev);
      persistSortSave(next);
      return next;
    });
  };

  const handleLevelClear = (levelId: number, stars: number, coins: number, _moves: number, perfectTubes: number) => {
    const { multiplier } = recordStreakWin('sort');
    const mutMult = activeMutator?.card.coinMult ?? 1;
    const mutFlat = activeMutator?.card.flatBonus ?? 0;
    const boosted = Math.round(coins * multiplier * mutMult) + mutFlat;
    if (activeMutator) {
      setActiveMutator((cur) => (cur && cur.left > 1 ? { ...cur, left: cur.left - 1 } : null));
    }
    updateSave((prev) => {
      if (endlessFloor !== null) {
        return {
          ...prev,
          coins: prev.coins + boosted,
          endlessSortBest: Math.max(prev.endlessSortBest, endlessFloor),
          bestPerfectTubes: Math.max(prev.bestPerfectTubes, perfectTubes),
        };
      }
      return {
        ...prev,
        coins: prev.coins + boosted,
        sortStars: {
          ...prev.sortStars,
          [levelId]: Math.max(prev.sortStars[levelId] ?? 0, stars),
        },
        bestPerfectTubes: Math.max(prev.bestPerfectTubes, perfectTubes),
      };
    });
  };

  const handleStartEndless = (floor = 1) => {
    sound.playClick();
    setChallengeRun(null);
    setEndlessFloor(floor);
    setActiveLevel(generateEndlessSortLevel(floor));
    if (floor >= 2 && floor % 2 === 0) {
      setMutatorChoices(pickThreeMutators());
    }
  };

  const handleRemixCurrent = () => {
    if (!activeLevel) return;
    const tier = Math.max(1, Math.min(8, Math.ceil((activeLevel.id > 999 ? (endlessFloor ?? 3) : activeLevel.id) / 3)));
    const fresh = generateEndlessSortLevel(tier);
    setActiveLevel({
      ...fresh,
      id: activeLevel.id,
      title: `🎲 隨機試管變體 · ${fresh.tubes.length - 2} 色`,
    });
  };

  const handleStartChallenge = () => {
    sound.playClick();
    setEndlessFloor(null);
    setShareToast('');
    const stages = getDailyStageIndices('sort', SORT_LEVELS.length, 5).map((i) => SORT_LEVELS[i]);
    setChallengeRun({ stages, idx: 0, startMs: performance.now(), elapsedSec: 0, finishedSec: null });
    setActiveLevel(stages[0]);
  };

  const handlePullGacha = () => {
    if (save.coins < 50) {
      sound.playInvalid();
      setGachaMsg('金幣不足 50！去通關試管分類或開啟星數寶箱吧！');
      return;
    }
    const ti = Math.floor(Math.random() * GACHA_TITLES.length);
    const bi = Math.floor(Math.random() * GACHA_BORDERS.length);
    const ei = Math.floor(Math.random() * GACHA_BADGES.length);
    const key = `${ti}-${bi}-${ei}`;
    const isNew = !save.gachaOwned.includes(key);
    sound.playTubeComplete();
    confetti({ particleCount: 45, spread: 60, origin: { y: 0.6 } });
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins - 50,
      gachaOwned: isNew ? [...prev.gachaOwned, key] : prev.gachaOwned,
      activeNameplate: key,
    }));
    setGachaMsg(`${isNew ? '🌟 新名片解鎖！' : '✨ 抽中經典名片：'}【${GACHA_BADGES[ei]} ${GACHA_TITLES[ti]}】`);
  };

  const [ti, bi, ei] = save.activeNameplate.split('-').map(Number);

  if (challengeRun && challengeRun.finishedSec !== null) {
    const finSec = challengeRun.finishedSec;
    const { pct, grade } = getGlobalPercentile(totalStars, finSec);
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-3xl border-2 border-amber-400/60 bg-slate-900 p-6 text-center space-y-4 shadow-2xl">
          <div className="text-xs font-black text-amber-300 tracking-widest">📅 {dailyInfo.label} DAILY SPEEDRUN CLEAR!!</div>
          <h2 className="text-2xl font-black text-white">🏆 每日同題 5 關極速鍊金賽完賽！</h2>
          <div className="text-4xl font-black text-fuchsia-300">{finSec.toFixed(1)} 秒</div>
          <div className="inline-block rounded-full border border-sky-400/50 bg-sky-500/15 px-3 py-1 text-xs font-black text-sky-200">
            {grade} · 擊敗全球 {pct}% 玩家
          </div>
          <p className="text-sm font-bold text-amber-300">💰 獲得完賽大賞 +250 金幣！</p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <button
              onClick={async () => {
                const txt = buildViralShareText({
                  gameSlug: 'sort',
                  totalStars,
                  speedrunSec: finSec,
                  dailyLabel: dailyInfo.label,
                });
                const ok = await copyViralText(txt);
                setShareToast(ok ? '✅ 已複製極速戰績＋好友下戰帖連結！快去 LINE／Threads 嗆聲！' : '📋 複製失敗');
              }}
              className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-xs cursor-pointer hover:brightness-110"
            >
              📋 複製戰績下戰帖
            </button>
            <button
              onClick={() => {
                downloadGamePosterPng({
                  gameSlug: 'sort',
                  totalStars,
                  streak: loadStreak('sort').streak,
                  speedrunSec: finSec,
                });
                setShareToast('🖼️ 已下載 1080×1080 極速海報 PNG！');
              }}
              className="px-4 py-2 rounded-xl bg-sky-500/20 border border-sky-400/50 text-sky-200 font-black text-xs cursor-pointer hover:bg-sky-500/30"
            >
              🖼️ 下載極速海報
            </button>
          </div>
          {shareToast && <p className="text-xs font-black text-emerald-300">{shareToast}</p>}
          <div className="flex justify-center gap-3 pt-2">
            <button onClick={handleStartChallenge} className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-400 to-amber-400 text-slate-950 font-black text-sm cursor-pointer">
              再拚更快紀錄
            </button>
            <button onClick={() => { setChallengeRun(null); setActiveLevel(null); }} className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-sm cursor-pointer">
              返回選關
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (activeLevel) {
    const nextIdx = SORT_LEVELS.findIndex((l) => l.id === activeLevel.id) + 1;
    const nextLevel = !challengeRun && endlessFloor === null && nextIdx > 0 && nextIdx < SORT_LEVELS.length ? SORT_LEVELS[nextIdx] : null;
    return (
      <div
        className="min-h-screen bg-slate-950 text-slate-100"
        style={{
          backgroundImage:
            "radial-gradient(ellipse at 50% 25%, rgba(7,10,20,0.84) 0%, rgba(7,10,20,0.96) 100%), url('./art/stage-bg.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundAttachment: 'fixed',
        }}
      >
        <SortGame
          level={activeLevel}
          onBack={() => {
            setActiveLevel(null);
            setEndlessFloor(null);
            setChallengeRun(null);
          }}
          onLevelClear={handleLevelClear}
          onNextLevel={nextLevel ? () => setActiveLevel(nextLevel) : undefined}
          onRemixLevel={!challengeRun ? handleRemixCurrent : undefined}
          activeMutatorBadge={
            activeMutator ? `${activeMutator.card.emoji} ${activeMutator.card.title}（餘 ${activeMutator.left} 層）` : null
          }
          challengeMode={
            challengeRun
              ? {
                  stageNum: challengeRun.idx + 1,
                  totalStages: challengeRun.stages.length,
                  elapsedSec: challengeRun.elapsedSec,
                  onStageClear: () => {
                    if (challengeRun.idx + 1 < challengeRun.stages.length) {
                      const nextI = challengeRun.idx + 1;
                      setChallengeRun((c) => (c ? { ...c, idx: nextI } : null));
                      setActiveLevel(challengeRun.stages[nextI]);
                    } else {
                      const totalSec = (performance.now() - challengeRun.startMs) / 1000;
                      updateSave((prev) => ({
                        ...prev,
                        coins: prev.coins + 250,
                        bestSpeedrunSec: prev.bestSpeedrunSec === null ? totalSec : Math.min(prev.bestSpeedrunSec, totalSec),
                      }));
                      setChallengeRun((c) => (c ? { ...c, finishedSec: totalSec } : null));
                      setActiveLevel(null);
                    }
                  },
                }
              : undefined
          }
          endlessInfo={
            endlessFloor !== null
              ? {
                  floor: endlessFloor,
                  bestFloor: Math.max(save.endlessSortBest, endlessFloor),
                  onNextEndless: () => handleStartEndless(endlessFloor + 1),
                }
              : undefined
          }
        />
        {mutatorChoices && endlessFloor !== null && (
          <EndlessMutatorModal
            gameSlug="sort"
            floor={endlessFloor}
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
    );
  }

  if (showTitleSplash) {
    const clearedCount = Object.values(save.sortStars).filter((v) => v > 0).length;
    const nextIdxRaw = SORT_LEVELS.findIndex((l) => !save.sortStars[l.id]);
    const nextIdx = nextIdxRaw === -1 ? 0 : nextIdxRaw;
    return (
      <SteamTitleSplash
        episodeNo="07"
        title="彩虹試管分類"
        subtitle="Stickman: Color Sort"
        tagline="揭開神祕盲盒「？」、破除軟木塞封印，把鍊金室裡混雜的魔藥分色還原成純淨結晶。"
        pace="30–90 秒"
        scaleLabel="30 關＋無盡"
        accentHex="#4ade80"
        edgeHex="#166534"
        totalStars={totalStars}
        clearedCount={clearedCount}
        nextStageNumber={nextIdx + 1}
        onQuickPlay={() => {
          setShowTitleSplash(false);
          setActiveLevel(SORT_LEVELS[nextIdx]);
        }}
        onOpenHub={() => setShowTitleSplash(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 px-3 py-5" style={{ backgroundImage: "linear-gradient(180deg, rgba(7,10,20,0.88) 0%, rgba(7,10,20,0.80) 48%, rgba(7,10,20,0.96) 100%), url('./art/stage-bg.jpg')", backgroundSize: 'cover', backgroundPosition: 'center', backgroundAttachment: 'fixed' }}>
      <div className="max-w-5xl mx-auto space-y-4">
        {/* Top Arcade Nav */}
        <header className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-fuchsia-400/35 rounded-2xl px-4 py-3 shadow-xl">
          <div className="flex items-center gap-3">
            <a
              href={hubHref}
              title="返回遊戲大廳"
              className="flex items-center gap-1.5 text-xs font-black px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
            >
              <Home className="w-4 h-4 text-amber-400" />
              典藏廳
            </a>
            <button
              type="button"
              onClick={() => setShowTitleSplash(true)}
              className="flex items-center gap-1 text-xs font-bold px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-200 border border-amber-400/35 transition cursor-pointer"
              title="回到滿版開場封面頁"
            >
              封面頁
            </button>
            <div>
              <h1 className="text-xl sm:text-2xl font-black bg-gradient-to-r from-fuchsia-300 via-amber-200 to-cyan-300 bg-clip-text text-transparent flex items-center gap-2">
                <FlaskConical className="w-6 h-6 text-fuchsia-400" />
                火柴人：彩虹試管分類
              </h1>
              <p className="text-xs text-slate-400">
                30 關求解器驗證戰役（彩虹純化 × 盲盒「?」× 軟木塞封印）＋ 無盡鍊金實驗室
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="px-3 py-1.5 rounded-xl bg-slate-950/90 border-2 text-xs font-black text-white flex items-center gap-1.5"
              style={{ borderColor: GACHA_BORDERS[bi] ?? '#a855f7' }}
            >
              <span>{GACHA_BADGES[ei] ?? '🧪'}</span>
              <span>{GACHA_TITLES[ti] ?? GACHA_TITLES[0]}</span>
            </div>
            <button
              onClick={() => {
                sound.playClick();
                setShowGacha(true);
              }}
              className="flex items-center gap-1 text-xs font-black px-3 py-1.5 rounded-xl bg-fuchsia-500/20 hover:bg-fuchsia-500/30 text-fuchsia-200 border border-fuchsia-400/45 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              名片扭蛋 ({save.gachaOwned.length}/320)
            </button>
            <div className="flex items-center gap-1.5 text-xs font-black px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-300">
              <Coins className="w-3.5 h-3.5" />
              {save.coins}
            </div>
            <div className="flex items-center gap-1 text-xs font-black px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-amber-300">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              {totalStars}/90
            </div>
            <button
              onClick={() => {
                sound.muted = !muted;
                setMuted(!muted);
              }}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer"
              title="靜音音效"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <ArcadeMetaBar
          gameSlug="sort"
          totalStars={totalStars}
          coins={save.coins}
          onCoinsDelta={(d) => updateSave((prev) => ({ ...prev, coins: Math.max(0, prev.coins + d) }))}
        />

        {/* Endless Mode + 5-Stage Speedrun Challenge Banners */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-fuchsia-400/40 bg-gradient-to-r from-fuchsia-950/70 via-slate-900 to-purple-950/70 p-4 shadow-lg">
            <div>
              <div className="text-xs font-black text-fuchsia-300 tracking-wider">ENDLESS ALCHEMY LAB</div>
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <InfinityIcon className="w-5 h-5 text-fuchsia-400" />
                無盡鍊金室（最高 第 {save.endlessSortBest} 層）
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">每層 100% 求解器驗證，疊加盲盒與鎖管！</p>
            </div>
            <button
              onClick={() => handleStartEndless(1)}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-fuchsia-400 to-amber-400 text-slate-950 font-black text-xs shadow-lg hover:brightness-110 cursor-pointer"
            >
              🧪 啟動無盡 ➔
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/45 bg-gradient-to-r from-amber-950/65 via-slate-900 to-rose-950/55 p-4 shadow-lg">
            <div>
              <div className="text-xs font-black text-amber-300 tracking-wider">5-STAGE SPEEDRUN</div>
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                極速 5 關鍊金賽（最佳 {save.bestSpeedrunSec !== null ? `${save.bestSpeedrunSec.toFixed(1)}s` : '尚無'}）
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">連闖 5 道精選關卡比秒數，完賽送 +250 金幣！</p>
            </div>
            <button
              onClick={handleStartChallenge}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950 font-black text-xs shadow-lg hover:brightness-110 cursor-pointer"
            >
              🏆 開始計時 ➔
            </button>
          </div>
        </div>

        {/* 3-Chapter 30-Stage Grid */}
        {SORT_CHAPTERS.map((ch) => {
          const levels = SORT_LEVELS.filter((l) => l.chapter === ch.id);
          return (
            <section
              key={ch.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 shadow-lg"
            >
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-black text-white">{ch.title}</h2>
                <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-400/35">
                  {ch.badge}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {levels.map((lvl) => {
                  const st = save.sortStars[lvl.id] ?? 0;
                  return (
                    <button
                      key={lvl.id}
                      onClick={() => {
                        sound.playClick();
                        setEndlessFloor(null);
                        setActiveLevel(lvl);
                      }}
                      className={`group flex flex-col items-start justify-between rounded-xl border p-3 text-left transition hover:-translate-y-0.5 cursor-pointer ${
                        st > 0
                          ? 'border-fuchsia-400/50 bg-slate-800/90 hover:border-amber-300'
                          : 'border-slate-700/80 bg-slate-950/75 hover:border-fuchsia-400/60'
                      }`}
                    >
                      <div className="w-full flex items-center justify-between">
                        <span className="text-xs font-black text-fuchsia-300">S{String(lvl.id).padStart(2, '0')}</span>
                        <span className="text-xs tracking-tighter">
                          {[1, 2, 3].map((k) => (
                            <span key={k} className={k <= st ? 'text-amber-400' : 'text-slate-700'}>
                              ★
                            </span>
                          ))}
                        </span>
                      </div>
                      <div className="mt-1.5 text-xs font-extrabold text-white line-clamp-1">{lvl.title}</div>
                      <div className="mt-1 text-[10px] text-slate-400">
                        {lvl.tubes.length - 2} 色{lvl.lockedTubes?.length ? ' · 🔒鎖管' : lvl.mysteryMask ? ' · ❓盲盒' : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}

        {/* 320-Combo Gacha Modal */}
        {showGacha && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl border border-fuchsia-400/45 bg-slate-900 p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black text-white">🎰 鍊金名片扭蛋機（320 組合）</h3>
                <button
                  onClick={() => setShowGacha(false)}
                  className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div
                className="rounded-xl border-2 bg-slate-950 p-4 flex items-center justify-between"
                style={{ borderColor: GACHA_BORDERS[bi] ?? '#a855f7' }}
              >
                <div>
                  <div className="text-[10px] font-bold text-slate-400">目前名片</div>
                  <div className="text-base font-black text-white">{GACHA_TITLES[ti] ?? GACHA_TITLES[0]}</div>
                </div>
                <span className="text-2xl">{GACHA_BADGES[ei] ?? '🧪'}</span>
              </div>
              {gachaMsg && <p className="text-xs font-black text-amber-300 text-center">{gachaMsg}</p>}
              <button
                onClick={handlePullGacha}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-400 to-amber-400 text-slate-950 font-black text-sm hover:brightness-110 cursor-pointer"
              >
                🎰 抽一次（50 💰 · 持有 {save.coins}）
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
