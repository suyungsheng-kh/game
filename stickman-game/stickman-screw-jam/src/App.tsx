import React, { useEffect, useMemo, useState } from 'react';
import { Coins, Home, Infinity as InfinityIcon, Sparkles, Star, Timer, Volume2, VolumeX, Wrench } from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  generateEndlessScrewLevel,
  SCREW_CHAPTERS,
  SCREW_LEVELS,
  ScrewLevelDef,
} from './screwEngine';
import { ScrewGame } from './ScrewGame';
import {
  GACHA_BADGES,
  GACHA_BORDERS,
  GACHA_TITLES,
  loadScrewSave,
  persistScrewSave,
  ScrewSaveData,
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
  const dailyInfo = useMemo(() => getDailySeedInfo(), []);
  const dailyStageIndices = useMemo(() => getDailyStageIndices('screw', SCREW_LEVELS.length, 5), []);
  const [save, setSave] = useState<ScrewSaveData>(() => loadScrewSave());
  const [activeLevel, setActiveLevel] = useState<ScrewLevelDef | null>(null);
  const [endlessFloor, setEndlessFloor] = useState<number | null>(null);
  const [challengeIdx, setChallengeIdx] = useState<number | null>(null);
  const [challengeStartMs, setChallengeStartMs] = useState<number>(0);
  const [challengeElapsed, setChallengeElapsed] = useState<number>(0);
  const [challengeBanner, setChallengeBanner] = useState<string>('');
  const [lastSpeedrunSec, setLastSpeedrunSec] = useState<number | null>(null);
  const [mutatorChoices, setMutatorChoices] = useState<EndlessMutatorCard[] | null>(null);
  const [activeMutator, setActiveMutator] = useState<{ card: EndlessMutatorCard; left: number } | null>(null);
  const [muted, setMuted] = useState(false);
  const [showGacha, setShowGacha] = useState(false);
  const [gachaMsg, setGachaMsg] = useState('');

  useEffect(() => {
    if (challengeIdx === null || !activeLevel) return;
    const id = window.setInterval(() => {
      setChallengeElapsed((performance.now() - challengeStartMs) / 1000);
    }, 100);
    return () => window.clearInterval(id);
  }, [challengeIdx, activeLevel, challengeStartMs]);

  const isFileProtocol = typeof window !== 'undefined' && window.location.protocol === 'file:';
  const inLocalDist =
    typeof window !== 'undefined' && window.location.pathname.replace(/\\/g, '/').includes('/dist/');
  const hubHref = inLocalDist ? '../../index.html' : isFileProtocol ? '../index.html' : '../';

  const totalStars = useMemo(
    () => Object.values(save.screwStars).reduce((a, b) => a + b, 0),
    [save.screwStars]
  );

  const updateSave = (fn: (prev: ScrewSaveData) => ScrewSaveData) => {
    setSave((prev) => {
      const next = fn(prev);
      persistScrewSave(next);
      return next;
    });
  };

  const handleLevelClear = (levelId: number, stars: number, coins: number, platesDropped: number) => {
    const { multiplier } = recordStreakWin('screw');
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
          endlessScrewBest: Math.max(prev.endlessScrewBest, endlessFloor),
          totalPlatesDropped: prev.totalPlatesDropped + platesDropped,
        };
      }
      return {
        ...prev,
        coins: prev.coins + boosted,
        screwStars: {
          ...prev.screwStars,
          [levelId]: Math.max(prev.screwStars[levelId] ?? 0, stars),
        },
        totalPlatesDropped: prev.totalPlatesDropped + platesDropped,
      };
    });
  };

  const handleStartEndless = (floor = 1) => {
    sound.playClick();
    setChallengeIdx(null);
    setEndlessFloor(floor);
    setActiveLevel(generateEndlessScrewLevel(floor));
    if (floor >= 2 && floor % 2 === 0) {
      setMutatorChoices(pickThreeMutators());
    }
  };

  const handleRemixCurrent = () => {
    if (!activeLevel) return;
    const tier = Math.max(1, Math.min(8, Math.ceil((endlessFloor ?? activeLevel.id) / 3)));
    const fresh = generateEndlessScrewLevel(tier, Date.now());
    setActiveLevel({ ...fresh, id: activeLevel.id });
  };

  const handleStartChallenge = () => {
    sound.playClick();
    setEndlessFloor(null);
    setChallengeBanner('');
    setLastSpeedrunSec(null);
    setChallengeIdx(0);
    setChallengeStartMs(performance.now());
    setChallengeElapsed(0);
    setActiveLevel(SCREW_LEVELS[dailyStageIndices[0]]);
  };

  const handleNextChallengeStage = () => {
    if (challengeIdx === null) return;
    const nextIdx = challengeIdx + 1;
    if (nextIdx < dailyStageIndices.length) {
      setChallengeIdx(nextIdx);
      setActiveLevel(SCREW_LEVELS[dailyStageIndices[nextIdx]]);
      return;
    }
    const finalSec = Number(((performance.now() - challengeStartMs) / 1000).toFixed(1));
    const { pct, grade } = getGlobalPercentile(totalStars, finalSec);
    confetti({ particleCount: 110, spread: 90, origin: { y: 0.55 } });
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins + 250,
      bestSpeedrunSec:
        prev.bestSpeedrunSec === null ? finalSec : Math.min(prev.bestSpeedrunSec, finalSec),
    }));
    setLastSpeedrunSec(finalSec);
    setChallengeBanner(
      `🏆 ${dailyInfo.label} 每日同題 5 關極速拆栓完賽！耗時 ${finalSec.toFixed(1)} 秒（${grade} · 擊敗全球 ${pct}% 玩家），+250 💰！`
    );
    setChallengeIdx(null);
    setActiveLevel(null);
  };

  const handlePullGacha = () => {
    if (save.coins < 50) {
      sound.playBlocked();
      setGachaMsg('金幣不足 50！去拆鐵板賺工資吧！');
      return;
    }
    const ti = Math.floor(Math.random() * GACHA_TITLES.length);
    const bi = Math.floor(Math.random() * GACHA_BORDERS.length);
    const ei = Math.floor(Math.random() * GACHA_BADGES.length);
    const key = `${ti}-${bi}-${ei}`;
    const isNew = !save.gachaOwned.includes(key);
    sound.playWin();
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

  if (activeLevel) {
    const nextIdx = SCREW_LEVELS.findIndex((l) => l.id === activeLevel.id) + 1;
    const nextLevel = endlessFloor === null && nextIdx > 0 && nextIdx < SCREW_LEVELS.length ? SCREW_LEVELS[nextIdx] : null;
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
        <ScrewGame
          level={activeLevel}
          onBack={() => {
            setActiveLevel(null);
            setEndlessFloor(null);
            setChallengeIdx(null);
          }}
          onLevelClear={handleLevelClear}
          onNextLevel={challengeIdx === null && nextLevel ? () => setActiveLevel(nextLevel) : undefined}
          onRemixLevel={challengeIdx === null ? handleRemixCurrent : undefined}
          activeMutatorBadge={
            activeMutator ? `${activeMutator.card.emoji} ${activeMutator.card.title}（餘 ${activeMutator.left} 層）` : null
          }
          endlessInfo={
            endlessFloor !== null
              ? {
                  floor: endlessFloor,
                  bestFloor: Math.max(save.endlessScrewBest, endlessFloor),
                  onNextEndless: () => handleStartEndless(endlessFloor + 1),
                }
              : undefined
          }
          challengeMode={
            challengeIdx !== null
              ? {
                  stageIdx: challengeIdx,
                  totalStages: dailyStageIndices.length,
                  elapsedSec: challengeElapsed,
                  onNextChallenge: handleNextChallengeStage,
                }
              : undefined
          }
        />
        {mutatorChoices && endlessFloor !== null && (
          <EndlessMutatorModal
            gameSlug="screw"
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
    const clearedCount = Object.values(save.screwStars).filter((v) => v > 0).length;
    const nextIdxRaw = SCREW_LEVELS.findIndex((l) => !save.screwStars[l.id]);
    const nextIdx = nextIdxRaw === -1 ? 0 : nextIdxRaw;
    return (
      <SteamTitleSplash
        episodeNo="09"
        title="拔螺絲拆鐵板"
        subtitle="Stickman: Screw Jam"
        tagline="看穿疊層鋼板的遮孔機關與黃金鎖栓，依序旋下每顆螺絲，享受重鐵片轟然墜落的解壓快感。"
        pace="30–90 秒"
        scaleLabel="30 關＋無盡"
        accentHex="#fb923c"
        edgeHex="#9a3412"
        totalStars={totalStars}
        clearedCount={clearedCount}
        nextStageNumber={nextIdx + 1}
        onQuickPlay={() => {
          setShowTitleSplash(false);
          setActiveLevel(SCREW_LEVELS[nextIdx]);
        }}
        onOpenHub={() => setShowTitleSplash(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 px-3 py-5" style={{ backgroundImage: "linear-gradient(180deg, rgba(7,10,20,0.88) 0%, rgba(7,10,20,0.80) 48%, rgba(7,10,20,0.96) 100%), url('./art/stage-bg.jpg')", backgroundSize: 'cover', backgroundPosition: 'center', backgroundAttachment: 'fixed' }}>
      <div className="max-w-5xl mx-auto space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-amber-400/35 rounded-2xl px-4 py-3 shadow-xl">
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
              <h1 className="text-xl sm:text-2xl font-black bg-gradient-to-r from-amber-300 via-orange-200 to-cyan-300 bg-clip-text text-transparent flex items-center gap-2">
                <Wrench className="w-6 h-6 text-amber-400" />
                火柴人：拔螺絲拆鐵板
              </h1>
              <p className="text-xs text-slate-400">
                30 關 BFS 驗證戰役（交錯鋼板 × 疊層遮孔 × 黃金鎖栓）＋ 無盡蒸汽工坊
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="px-3 py-1.5 rounded-xl bg-slate-950/90 border-2 text-xs font-black text-white flex items-center gap-1.5"
              style={{ borderColor: GACHA_BORDERS[bi] ?? '#f59e0b' }}
            >
              <span>{GACHA_BADGES[ei] ?? '🔩'}</span>
              <span>{GACHA_TITLES[ti] ?? GACHA_TITLES[0]}</span>
            </div>
            <button
              onClick={() => {
                sound.playClick();
                setShowGacha(true);
              }}
              className="flex items-center gap-1 text-xs font-black px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/45 cursor-pointer"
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
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <ArcadeMetaBar
          gameSlug="screw"
          totalStars={totalStars}
          coins={save.coins}
          onCoinsDelta={(d) => updateSave((prev) => ({ ...prev, coins: Math.max(0, prev.coins + d) }))}
        />

        {challengeBanner && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/50 bg-amber-500/15 px-4 py-2.5 text-sm font-black text-amber-200 shadow-lg">
            <span>{challengeBanner}</span>
            {lastSpeedrunSec !== null && (
              <div className="flex items-center gap-2">
                <button
                  onClick={async () => {
                    const txt = buildViralShareText({
                      gameSlug: 'screw',
                      totalStars,
                      speedrunSec: lastSpeedrunSec,
                      dailyLabel: dailyInfo.label,
                    });
                    const ok = await copyViralText(txt);
                    if (ok) setChallengeBanner('✅ 已複製極速拆栓戰績＋好友戰帖網址！直接貼給好友開嗆！');
                  }}
                  className="px-3 py-1 rounded-lg bg-amber-400 text-slate-950 text-xs font-black cursor-pointer hover:brightness-110"
                >
                  📋 複製戰帖
                </button>
                <button
                  onClick={() =>
                    downloadGamePosterPng({
                      gameSlug: 'screw',
                      totalStars,
                      streak: loadStreak('screw').streak,
                      speedrunSec: lastSpeedrunSec,
                    })
                  }
                  className="px-3 py-1 rounded-lg bg-sky-500/25 border border-sky-400/50 text-sky-200 text-xs font-black cursor-pointer hover:bg-sky-500/35"
                >
                  🖼️ 下載海報
                </button>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-gradient-to-r from-amber-950/65 via-slate-900 to-orange-950/50 p-4 shadow-lg">
            <div>
              <div className="text-xs font-black text-amber-300 tracking-wider">ENDLESS STEAM WORKSHOP</div>
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <InfinityIcon className="w-5 h-5 text-amber-400" />
                無盡蒸汽工坊（最高：第 {save.endlessScrewBest} 層）
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                無限輪換異形鋼板與黃金鎖栓，累積拆下 {save.totalPlatesDropped} 塊板！
              </p>
            </div>
            <button
              onClick={() => handleStartEndless(1)}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-sm shadow-lg hover:brightness-110 cursor-pointer"
            >
              🔩 進入無盡工坊 ➔
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/40 bg-gradient-to-r from-rose-950/60 via-slate-900 to-amber-950/45 p-4 shadow-lg">
            <div>
              <div className="text-xs font-black text-rose-300 tracking-wider">5-STAGE SPEEDRUN CHALLENGE</div>
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <Timer className="w-5 h-5 text-rose-400" />
                5 關極速拆栓賽（最佳：{save.bestSpeedrunSec !== null ? `${save.bestSpeedrunSec.toFixed(1)}s` : '尚無紀錄'}）
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                連闖 5 道精選鋼構與金鎖關卡，計時完賽再送 +250 💰 獎金！
              </p>
            </div>
            <button
              onClick={handleStartChallenge}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-400 to-amber-400 text-slate-950 font-black text-sm shadow-lg hover:brightness-110 cursor-pointer"
            >
              ⏱️ 開始極速賽 ➔
            </button>
          </div>
        </div>

        {SCREW_CHAPTERS.map((ch) => {
          const levels = SCREW_LEVELS.filter((l) => l.chapter === ch.id);
          return (
            <section key={ch.id} className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 shadow-lg">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-black text-white">{ch.title}</h2>
                <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/35">
                  {ch.badge}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {levels.map((lvl) => {
                  const st = save.screwStars[lvl.id] ?? 0;
                  return (
                    <button
                      key={lvl.id}
                      onClick={() => {
                        sound.playClick();
                        setEndlessFloor(null);
                        setActiveLevel(lvl);
                      }}
                      className={`flex flex-col items-start justify-between rounded-xl border p-3 text-left transition hover:-translate-y-0.5 cursor-pointer ${
                        st > 0
                          ? 'border-amber-400/50 bg-slate-800/90 hover:border-amber-300'
                          : 'border-slate-700/80 bg-slate-950/75 hover:border-amber-400/60'
                      }`}
                    >
                      <div className="w-full flex items-center justify-between">
                        <span className="text-xs font-black text-amber-300">S{String(lvl.id).padStart(2, '0')}</span>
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
                        {lvl.plates.length} 塊板{lvl.initialScrews.some((x) => x.locked) ? ' · 🔒金鎖' : lvl.plates.some((p) => p.blocksHoleIds?.length) ? ' · ⛔遮孔' : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}

        {showGacha && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl border border-amber-400/45 bg-slate-900 p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black text-white">🎰 工坊名片扭蛋機（320 組合）</h3>
                <button
                  onClick={() => setShowGacha(false)}
                  className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div
                className="rounded-xl border-2 bg-slate-950 p-4 flex items-center justify-between"
                style={{ borderColor: GACHA_BORDERS[bi] ?? '#f59e0b' }}
              >
                <div>
                  <div className="text-[10px] font-bold text-slate-400">目前名片</div>
                  <div className="text-base font-black text-white">{GACHA_TITLES[ti] ?? GACHA_TITLES[0]}</div>
                </div>
                <span className="text-2xl">{GACHA_BADGES[ei] ?? '🔩'}</span>
              </div>
              {gachaMsg && <p className="text-xs font-black text-amber-300 text-center">{gachaMsg}</p>}
              <button
                onClick={handlePullGacha}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-sm hover:brightness-110 cursor-pointer"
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
