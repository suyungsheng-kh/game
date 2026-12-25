import React, { useEffect, useMemo, useState } from 'react';
import { Coins, Crosshair, Home, Infinity as InfinityIcon, Sparkles, Star, Trophy, Volume2, VolumeX } from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  generateEndlessRicochetLevel,
  RICOCHET_CHAPTERS,
  RICOCHET_LEVELS,
  RicochetLevelDef,
} from './ricochetEngine';
import { RicochetGame } from './RicochetGame';
import {
  GACHA_BADGES,
  GACHA_BORDERS,
  GACHA_TITLES,
  loadRicochetSave,
  persistRicochetSave,
  RicochetSaveData,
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
  const [save, setSave] = useState<RicochetSaveData>(() => loadRicochetSave());
  const [activeLevel, setActiveLevel] = useState<RicochetLevelDef | null>(null);
  const [endlessFloor, setEndlessFloor] = useState<number | null>(null);
  const [challengeRun, setChallengeRun] = useState<{ stages: RicochetLevelDef[]; idx: number; startMs: number; elapsedSec: number; finishedSec: number | null } | null>(null);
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
    () => Object.values(save.ricochetStars).reduce((a, b) => a + b, 0),
    [save.ricochetStars]
  );

  const updateSave = (fn: (prev: RicochetSaveData) => RicochetSaveData) => {
    setSave((prev) => {
      const next = fn(prev);
      persistRicochetSave(next);
      return next;
    });
  };

  const handleLevelClear = (levelId: number, stars: number, coins: number) => {
    const { multiplier } = recordStreakWin('ricochet');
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
          endlessRicochetBest: Math.max(prev.endlessRicochetBest, endlessFloor),
        };
      }
      return {
        ...prev,
        coins: prev.coins + boosted,
        ricochetStars: {
          ...prev.ricochetStars,
          [levelId]: Math.max(prev.ricochetStars[levelId] ?? 0, stars),
        },
      };
    });
  };

  const handleStartEndless = (floor = 1) => {
    sound.playClick();
    setChallengeRun(null);
    setEndlessFloor(floor);
    setActiveLevel(generateEndlessRicochetLevel(floor));
    if (floor >= 2 && floor % 2 === 0) {
      setMutatorChoices(pickThreeMutators());
    }
  };

  const handleRemixCurrent = () => {
    if (!activeLevel) return;
    const floorSeed = endlessFloor ?? Math.max(1, activeLevel.id);
    const fresh = generateEndlessRicochetLevel(floorSeed, Date.now());
    setActiveLevel({ ...fresh, id: activeLevel.id });
  };

  const handleStartChallenge = () => {
    sound.playClick();
    setEndlessFloor(null);
    setShareToast('');
    const stages = getDailyStageIndices('ricochet', RICOCHET_LEVELS.length, 5).map((i) => RICOCHET_LEVELS[i]);
    setChallengeRun({ stages, idx: 0, startMs: performance.now(), elapsedSec: 0, finishedSec: null });
    setActiveLevel(stages[0]);
  };

  const handlePullGacha = () => {
    if (save.coins < 50) {
      sound.playFail();
      setGachaMsg('金幣不足 50！去狙擊過關賺取賞金吧！');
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

  if (challengeRun && challengeRun.finishedSec !== null) {
    const finSec = challengeRun.finishedSec;
    const { pct, grade } = getGlobalPercentile(totalStars, finSec);
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-3xl border-2 border-amber-400/60 bg-slate-900 p-6 text-center space-y-4 shadow-2xl">
          <div className="text-xs font-black text-amber-300 tracking-widest">📅 {dailyInfo.label} DAILY SNIPER CLEAR!!</div>
          <h2 className="text-2xl font-black text-white">🏆 每日同題 5 關極速狙擊賽完賽！</h2>
          <div className="text-4xl font-black text-rose-300">{finSec.toFixed(1)} 秒</div>
          <div className="inline-block rounded-full border border-sky-400/50 bg-sky-500/15 px-3 py-1 text-xs font-black text-sky-200">
            {grade} · 擊敗全球 {pct}% 玩家
          </div>
          <p className="text-sm font-bold text-amber-300">💰 獲得賞金大賞 +250 金幣！</p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <button
              onClick={async () => {
                const txt = buildViralShareText({
                  gameSlug: 'ricochet',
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
                  gameSlug: 'ricochet',
                  totalStars,
                  streak: loadStreak('ricochet').streak,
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
            <button onClick={handleStartChallenge} className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-400 text-slate-950 font-black text-sm cursor-pointer">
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
    const nextIdx = RICOCHET_LEVELS.findIndex((l) => l.id === activeLevel.id) + 1;
    const nextLevel = !challengeRun && endlessFloor === null && nextIdx > 0 && nextIdx < RICOCHET_LEVELS.length ? RICOCHET_LEVELS[nextIdx] : null;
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
        <RicochetGame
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
            activeMutator ? `${activeMutator.card.emoji} ${activeMutator.card.title}（餘 ${activeMutator.left} 關）` : null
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
                  onChallengeFail: () => {},
                }
              : undefined
          }
          endlessInfo={
            endlessFloor !== null
              ? {
                  floor: endlessFloor,
                  bestFloor: Math.max(save.endlessRicochetBest, endlessFloor),
                  onNextEndless: () => handleStartEndless(endlessFloor + 1),
                }
              : undefined
          }
        />
        {mutatorChoices && endlessFloor !== null && (
          <EndlessMutatorModal
            gameSlug="ricochet"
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
    const clearedCount = Object.values(save.ricochetStars).filter((v) => v > 0).length;
    const nextIdxRaw = RICOCHET_LEVELS.findIndex((l) => !save.ricochetStars[l.id]);
    const nextIdx = nextIdxRaw === -1 ? 0 : nextIdxRaw;
    return (
      <SteamTitleSplash
        episodeNo="08"
        title="神射反彈狙擊"
        subtitle="Stickman: Ricochet Shot"
        tagline="善用鋼牆、45° 斜鏡、空間傳送門與 TNT 炸桶，算準反彈折線，一發清場全部特務目標。"
        pace="15–45 秒"
        scaleLabel="30 關＋無盡"
        accentHex="#f87171"
        edgeHex="#991b1b"
        totalStars={totalStars}
        clearedCount={clearedCount}
        nextStageNumber={nextIdx + 1}
        onQuickPlay={() => {
          setShowTitleSplash(false);
          setActiveLevel(RICOCHET_LEVELS[nextIdx]);
        }}
        onOpenHub={() => setShowTitleSplash(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 px-3 py-5" style={{ backgroundImage: "linear-gradient(180deg, rgba(7,10,20,0.88) 0%, rgba(7,10,20,0.80) 48%, rgba(7,10,20,0.96) 100%), url('./art/stage-bg.jpg')", backgroundSize: 'cover', backgroundPosition: 'center', backgroundAttachment: 'fixed' }}>
      <div className="max-w-5xl mx-auto space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-rose-400/35 rounded-2xl px-4 py-3 shadow-xl">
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
              <h1 className="text-xl sm:text-2xl font-black bg-gradient-to-r from-rose-300 via-amber-200 to-cyan-300 bg-clip-text text-transparent flex items-center gap-2">
                <Crosshair className="w-6 h-6 text-rose-400" />
                火柴人：神射反彈狙擊
              </h1>
              <p className="text-xs text-slate-400">
                30 關彈道物理實測戰役（鋼牆折射 × TNT 爆破 × 空間傳送門）＋ 無盡特務靶場
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="px-3 py-1.5 rounded-xl bg-slate-950/90 border-2 text-xs font-black text-white flex items-center gap-1.5"
              style={{ borderColor: GACHA_BORDERS[bi] ?? '#f43f5e' }}
            >
              <span>{GACHA_BADGES[ei] ?? '🏹'}</span>
              <span>{GACHA_TITLES[ti] ?? GACHA_TITLES[0]}</span>
            </div>
            <button
              onClick={() => {
                sound.playClick();
                setShowGacha(true);
              }}
              className="flex items-center gap-1 text-xs font-black px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/45 cursor-pointer"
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
          gameSlug="ricochet"
          totalStars={totalStars}
          coins={save.coins}
          onCoinsDelta={(d) => updateSave((prev) => ({ ...prev, coins: Math.max(0, prev.coins + d) }))}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/40 bg-gradient-to-r from-rose-950/70 via-slate-900 to-amber-950/50 p-4 shadow-lg">
            <div>
              <div className="text-xs font-black text-rose-300 tracking-wider">ENDLESS SNIPER RANGE</div>
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <InfinityIcon className="w-5 h-5 text-rose-400" />
                無盡特務靶場（最高 第 {save.endlessRicochetBest} 關）
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">無限輪換鋼牆、TNT 與空間傳送門配置！</p>
            </div>
            <button
              onClick={() => handleStartEndless(1)}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-amber-400 text-slate-950 font-black text-xs shadow-lg hover:brightness-110 cursor-pointer"
            >
              🏹 進入無盡 ➔
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/45 bg-gradient-to-r from-amber-950/65 via-slate-900 to-cyan-950/55 p-4 shadow-lg">
            <div>
              <div className="text-xs font-black text-amber-300 tracking-wider">5-STAGE SPEEDRUN</div>
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                極速 5 關狙擊賽（最佳 {save.bestSpeedrunSec !== null ? `${save.bestSpeedrunSec.toFixed(1)}s` : '尚無'}）
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">連過反彈、吊箱、TNT 與傳送門 5 關送 +250 💰！</p>
            </div>
            <button
              onClick={handleStartChallenge}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-cyan-400 text-slate-950 font-black text-xs shadow-lg hover:brightness-110 cursor-pointer"
            >
              🏆 開始計時 ➔
            </button>
          </div>
        </div>

        {RICOCHET_CHAPTERS.map((ch) => {
          const levels = RICOCHET_LEVELS.filter((l) => l.chapter === ch.id);
          return (
            <section key={ch.id} className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 shadow-lg">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-black text-white">{ch.title}</h2>
                <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-400/35">
                  {ch.badge}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {levels.map((lvl) => {
                  const st = save.ricochetStars[lvl.id] ?? 0;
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
                          ? 'border-rose-400/50 bg-slate-800/90 hover:border-amber-300'
                          : 'border-slate-700/80 bg-slate-950/75 hover:border-rose-400/60'
                      }`}
                    >
                      <div className="w-full flex items-center justify-between">
                        <span className="text-xs font-black text-rose-300">S{String(lvl.id).padStart(2, '0')}</span>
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
                        🔫×{lvl.ammo}{lvl.portals?.length ? ' · 🌀傳送門' : lvl.tnts?.length ? ' · 💥TNT' : ''}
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
            <div className="w-full max-w-md rounded-2xl border border-rose-400/45 bg-slate-900 p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black text-white">🎰 特務名片扭蛋機（320 組合）</h3>
                <button
                  onClick={() => setShowGacha(false)}
                  className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div
                className="rounded-xl border-2 bg-slate-950 p-4 flex items-center justify-between"
                style={{ borderColor: GACHA_BORDERS[bi] ?? '#f43f5e' }}
              >
                <div>
                  <div className="text-[10px] font-bold text-slate-400">目前名片</div>
                  <div className="text-base font-black text-white">{GACHA_TITLES[ti] ?? GACHA_TITLES[0]}</div>
                </div>
                <span className="text-2xl">{GACHA_BADGES[ei] ?? '🏹'}</span>
              </div>
              {gachaMsg && <p className="text-xs font-black text-amber-300 text-center">{gachaMsg}</p>}
              <button
                onClick={handlePullGacha}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-400 text-slate-950 font-black text-sm hover:brightness-110 cursor-pointer"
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
