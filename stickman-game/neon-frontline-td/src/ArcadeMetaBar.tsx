import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import {
  BookOpen,
  Check,
  Coins,
  Flame,
  Gift,
  Image as ImageIcon,
  Lock,
  Music,
  Share2,
  Shirt,
  SlidersHorizontal,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  addSharedWalletCoins,
  arcadeBgm,
  BgmMode,
  buildViralShareText,
  claimMilestoneChest,
  copyViralText,
  downloadGamePosterPng,
  equipSkin,
  GAG_FAIL_CATALOG,
  getCombinedCoins,
  getIncomingVsTarget,
  getSharedWalletCoins,
  getStreakMultiplier,
  haptic,
  loadClaimedChests,
  loadSkinState,
  loadSoundPack,
  loadStreak,
  loadUnlockedGags,
  MILESTONE_CHESTS,
  setSoundPack,
  SkinId,
  SkinSaveState,
  SOUND_PACKS,
  SoundPackId,
  STICKMAN_SKINS,
  StickmanSkinDef,
  unlockAndEquipSkin,
} from './arcadeJuice';

interface ArcadeMetaBarProps {
  gameSlug: string;
  totalStars: number;
  coins: number;
  onCoinsDelta: (delta: number) => void;
  showMilestoneBar?: boolean;
}

type StudioTab = 'chests' | 'wardrobe' | 'audio' | 'gags';

/** Crisp 2.5D Cel-Shaded Vector Stickman Avatar (replaces raw emoji in Wardrobe cards) */
const StickmanSkinAvatar: React.FC<{ skin: StickmanSkinDef }> = ({ skin }) => {
  const limb = skin.isRainbow ? '#38bdf8' : skin.limbColor;
  const band = skin.isRainbow ? '#facc15' : skin.headbandColor;
  const gradId = `sk-${skin.id}`;
  return (
    <svg viewBox="0 0 56 56" className="h-12 w-12 shrink-0" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={`${gradId}-h`} cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="62%" stopColor="#e5ddd0" />
          <stop offset="100%" stopColor="#969bb5" />
        </radialGradient>
        {skin.isRainbow && (
          <linearGradient id={`${gradId}-rb`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f43f5e" />
            <stop offset="35%" stopColor="#facc15" />
            <stop offset="70%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#c084fc" />
          </linearGradient>
        )}
      </defs>
      <rect
        x="2"
        y="2"
        width="52"
        height="52"
        rx="12"
        fill="#0b1020"
        stroke={skin.isRainbow ? `url(#${gradId}-rb)` : band}
        strokeOpacity="0.55"
        strokeWidth="1.6"
      />
      <ellipse cx="28" cy="48" rx="14" ry="3.2" fill="rgba(0,0,0,0.48)" />
      {skin.hasCape && (
        <path
          d="M27 25 Q15 30 12 43 L22 44 Q24 34 28 28 Z"
          fill={skin.id === 'emperor' ? '#f5b942' : '#dc2626'}
          stroke="#070a14"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
      <path
        d="M28 24 L28 37 M28 28 L18 22 M28 28 L38 22 M28 37 L21 47 M28 37 L35 47"
        stroke="#070a14"
        strokeWidth="5.4"
        strokeLinecap="round"
      />
      <path
        d="M28 24 L28 37 M28 28 L18 22 M28 28 L38 22 M28 37 L21 47 M28 37 L35 47"
        stroke={skin.isRainbow ? `url(#${gradId}-rb)` : limb}
        strokeWidth="3.1"
        strokeLinecap="round"
      />
      <path d="M20 15 L12 13 M20 17 L13 20" stroke={band} strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="28" cy="17" r="7.4" fill={`url(#${gradId}-h)`} stroke="#070a14" strokeWidth="2.6" />
      <path d="M21 15 Q28 11.8 35 15" stroke={band} strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="25.6" cy="17.5" r="1.2" fill="#070a14" />
      <circle cx="30.4" cy="17.5" r="1.2" fill="#070a14" />
    </svg>
  );
};

export const ArcadeMetaBar: React.FC<ArcadeMetaBarProps> = ({
  gameSlug,
  totalStars,
  coins,
  onCoinsDelta,
  showMilestoneBar = true,
}) => {
  const [bgmMuted, setBgmMuted] = useState(() => arcadeBgm.isMuted());
  const [bgmVol, setBgmVol] = useState(() => Math.round(arcadeBgm.getVolume() * 100));
  const [bgmMode, setBgmModeState] = useState<BgmMode>(() => arcadeBgm.getMode());
  const [sharedCoins, setSharedCoins] = useState(() => getSharedWalletCoins());
  const [skinState, setSkinState] = useState<SkinSaveState>(() => loadSkinState());
  const [studioTab, setStudioTab] = useState<StudioTab | null>(null);
  const [soundPack, setSoundPackState] = useState<SoundPackId>(() => loadSoundPack());
  const [unlockedGags, setUnlockedGags] = useState<string[]>(() => loadUnlockedGags());
  const [claimedChests, setClaimedChests] = useState<number[]>(() => loadClaimedChests(gameSlug));
  const [toast, setToast] = useState<string | null>(null);
  const [vsTarget, setVsTarget] = useState<string | null>(() => getIncomingVsTarget());

  const combinedCoins = getCombinedCoins(coins);
  const streakInfo = loadStreak(gameSlug);
  const streakMult = getStreakMultiplier(streakInfo.streak);
  const activeSkin = STICKMAN_SKINS.find((s) => s.id === skinState.equipped) ?? STICKMAN_SKINS[0];
  const claimableChests = MILESTONE_CHESTS.filter(
    (c) => totalStars >= c.stars && !claimedChests.includes(c.stars)
  );
  const nextClaimable = claimableChests[0] ?? null;

  const flashToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  const openStudio = (tab: StudioTab) => {
    haptic('tap');
    setSkinState(loadSkinState());
    setUnlockedGags(loadUnlockedGags());
    setSharedCoins(getSharedWalletCoins());
    setStudioTab(tab);
  };

  const handleToggleBgm = () => {
    haptic('tap');
    setBgmMuted(arcadeBgm.toggleMute());
  };

  const handleSelectSoundPack = (id: SoundPackId) => {
    haptic('tap');
    setSoundPack(id);
    setSoundPackState(id);
    const def = SOUND_PACKS.find((p) => p.id === id);
    if (def) flashToast(`已切換音效風格：【${def.name}】— 全 9 款遊戲同步生效`);
  };

  const handleClaimChest = (chestStars: number) => {
    if (totalStars < chestStars || claimedChests.includes(chestStars)) return;
    const res = claimMilestoneChest(gameSlug, chestStars);
    if (!res.ok) return;
    setClaimedChests(res.claimed);
    setSkinState(loadSkinState());
    onCoinsDelta(res.coins);
    confetti({ particleCount: 75, spread: 75, origin: { y: 0.55 } });
    flashToast(
      res.unlockedSkin
        ? `開啟 ${chestStars}★ 寶箱：+${res.coins} 金幣，解鎖全系列造型【${res.unlockedSkin.name}】`
        : `開啟 ${chestStars}★ 寶箱：獲得 +${res.coins} 金幣`
    );
  };

  const handleSelectOrBuySkin = (skinId: SkinId, price: number) => {
    haptic('tap');
    if (skinState.unlocked.includes(skinId)) {
      const next = equipSkin(skinId);
      setSkinState({ ...next });
      flashToast(`已裝備【${STICKMAN_SKINS.find((s) => s.id === skinId)?.name}】（全 9 作同步生效）`);
      return;
    }
    if (combinedCoins < price) {
      haptic('fail');
      flashToast(`金幣不足，需 ${price} 金幣（目前共有 ${combinedCoins}，亦可開星數寶箱免費解鎖）`);
      return;
    }
    const useLocal = Math.min(coins, price);
    const useShared = price - useLocal;
    if (useLocal > 0) onCoinsDelta(-useLocal);
    if (useShared > 0) setSharedCoins(addSharedWalletCoins(-useShared));
    const next = unlockAndEquipSkin(skinId);
    setSkinState({ ...next });
    haptic('chest');
    confetti({ particleCount: 55, spread: 65, origin: { y: 0.55 } });
    flashToast(`已解鎖並裝備【${STICKMAN_SKINS.find((s) => s.id === skinId)?.name}】`);
  };

  const handleCopyBattleCard = async () => {
    haptic('good');
    const txt = buildViralShareText({
      gameSlug,
      totalStars,
      streak: streakInfo.streak,
    });
    const ok = await copyViralText(txt);
    flashToast(ok ? '已複製戰績戰帖與好友挑戰連結，可直接貼上分享' : '複製失敗，請直接複製瀏覽器網址');
  };

  const handleDownloadPoster = () => {
    haptic('good');
    downloadGamePosterPng({
      gameSlug,
      totalStars,
      streak: streakInfo.streak,
    });
    flashToast('已輸出 1080×1080 本作戰績海報 PNG');
  };

  const vsNum = vsTarget ? parseFloat(vsTarget.replace(/[^0-9.]/g, '')) : NaN;
  const vsIsTime = Boolean(vsTarget && /s$/i.test(vsTarget));
  const vsBeaten = Boolean(vsTarget && !vsIsTime && !Number.isNaN(vsNum) && totalStars > vsNum);
  const progressPct = Math.min(100, Math.round((totalStars / 90) * 100));

  return (
    <div className="w-full space-y-2">
      {/* Incoming Zero-Backend ?vs= Friend Challenge Banner */}
      {vsTarget && (
        <div
          className={`steam-glass flex flex-wrap items-center justify-between gap-2.5 rounded-2xl px-4 py-2.5 text-xs font-bold ${
            vsBeaten
              ? 'border-emerald-400/55 text-emerald-100'
              : 'border-amber-400/55 text-amber-100'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {vsBeaten ? (
              <Trophy className="h-4 w-4 shrink-0 text-emerald-300" />
            ) : (
              <Swords className="h-4 w-4 shrink-0 text-amber-300" />
            )}
            <span>
              {vsBeaten
                ? `踢館成功！你的 ${totalStars}★ 已超越好友的 ${vsTarget} 紀錄，立即回傳戰帖！`
                : vsIsTime
                  ? `好友戰帖：在 ${vsTarget} 內完成本作極速賽，挑戰刷新紀錄`
                  : `好友戰帖：對手在本作取得 ${vsTarget} 顆星，打破紀錄即可回傳戰帖`}
            </span>
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyBattleCard}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1 text-[11px] font-black text-slate-950 hover:brightness-110 cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>回傳戰帖</span>
            </button>
            <button
              onClick={() => setVsTarget(null)}
              aria-label="關閉戰帖"
              className="rounded-lg border border-slate-600/70 p-1 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Steam-Grade Minimal Obsidian & Antique-Gold Utility Strip */}
      <div className="steam-glass flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2 text-xs">
        {/* Left Metrics: Stars + Wallet + Win Streak */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => openStudio('chests')}
            title="開啟星數里程碑寶箱進度"
            className={`group inline-flex items-center gap-2 rounded-xl border px-2.5 py-1.5 font-bold transition cursor-pointer ${
              nextClaimable
                ? 'border-amber-300/80 bg-amber-400/18 text-amber-100 shadow-[0_0_16px_rgba(245,185,66,0.28)]'
                : 'border-slate-700/80 bg-slate-950/60 text-slate-100 hover:border-amber-400/45'
            }`}
          >
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span className="font-num text-[12px] tracking-tight">
              {totalStars}
              <span className="text-slate-400">/90</span>
            </span>
            <span className="hidden sm:inline-block h-1.5 w-12 overflow-hidden rounded-full bg-slate-800">
              <span
                className="block h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-200 transition-all duration-500"
                style={{ width: `${Math.max(4, progressPct)}%` }}
              />
            </span>
            {nextClaimable && (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                <Gift className="h-3 w-3" />
                可領寶箱
              </span>
            )}
          </button>

          <div
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/75 bg-slate-950/55 px-2.5 py-1.5 font-num text-[12px] font-bold text-amber-200"
            title={`總金幣 ${combinedCoins}（本作 ${coins} ＋ 跨作金庫 ${sharedCoins}）`}
          >
            <Coins className="h-3.5 w-3.5 text-amber-400" />
            <span>{combinedCoins.toLocaleString('zh-TW')}</span>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-bold ${
              streakInfo.streak >= 2
                ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                : 'border-slate-700/70 bg-slate-950/45 text-slate-300'
            }`}
            title={`歷史最高連勝：${streakInfo.bestStreak}（2/3/5 連勝享 ×1.2/×1.5/×2.0 金幣）`}
          >
            <Flame className={`h-3.5 w-3.5 ${streakInfo.streak >= 2 ? 'text-amber-400' : 'text-slate-400'}`} />
            <span className="font-num text-[12px]">連勝 {streakInfo.streak}</span>
            {streakMult > 1 && (
              <span className="rounded bg-amber-400/90 px-1.5 py-0.2 font-num text-[10px] font-black text-slate-950">
                ×{streakMult.toFixed(1)}
              </span>
            )}
          </div>
        </div>

        {/* Right Controls: Clean Icon Actions + Unified Collector's Studio Drawer */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleToggleBgm}
            title={bgmMuted ? '開啟背景音樂' : '靜音背景音樂'}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-bold transition cursor-pointer ${
              bgmMuted
                ? 'border-slate-700/75 bg-slate-950/55 text-slate-400 hover:text-slate-100'
                : 'border-sky-400/45 bg-sky-500/12 text-sky-200 hover:bg-sky-500/20'
            }`}
          >
            {bgmMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span className="hidden md:inline text-[11px]">{bgmMuted ? '靜音' : '音樂'}</span>
          </button>

          <button
            onClick={() => openStudio('wardrobe')}
            title={`造型衣櫃：目前裝備【${activeSkin.name}】`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/60 px-2.5 py-1.5 font-bold text-slate-100 hover:border-amber-400/50 transition cursor-pointer"
          >
            <span
              className="h-2.5 w-2.5 rounded-full ring-1 ring-white/40"
              style={{
                background: activeSkin.isRainbow
                  ? 'linear-gradient(135deg,#f43f5e,#facc15,#38bdf8,#c084fc)'
                  : activeSkin.headbandColor,
              }}
            />
            <Shirt className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden sm:inline text-[11px]">{activeSkin.name}</span>
          </button>

          <button
            onClick={() => openStudio(nextClaimable ? 'chests' : 'gags')}
            title="開啟精裝工坊（星數寶箱、造型衣櫃、音效包、翻車圖鑑與海報分享）"
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-400/14 px-3 py-1.5 font-bold text-amber-100 hover:bg-amber-400/24 transition cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-amber-300" />
            <span className="text-[11px] font-black tracking-wide">工坊</span>
            {claimableChests.length > 0 && (
              <span className="h-2 w-2 rounded-full bg-amber-300 shadow-[0_0_8px_#fde047]" />
            )}
          </button>
        </div>
      </div>

      {/* Slim Claimable Milestone Banner (only appears when a reward is actually ready!) */}
      {showMilestoneBar && nextClaimable && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/55 bg-gradient-to-r from-amber-500/18 via-amber-400/10 to-transparent px-3.5 py-2 text-xs">
          <span className="inline-flex items-center gap-2 font-bold text-amber-100">
            <Gift className="h-4 w-4 text-amber-300 shrink-0" />
            <span>
              已達成 <span className="font-num text-amber-300">{nextClaimable.stars}★</span> 里程碑！可開啟寶箱領取{' '}
              <span className="font-num text-amber-300">+{nextClaimable.coins}</span> 金幣
              {nextClaimable.skinReward ? ' 與限定火柴人造型' : ''}
            </span>
          </span>
          <button
            onClick={() => handleClaimChest(nextClaimable.stars)}
            className="steam-key shrink-0 bg-amber-400 px-3 py-1 text-[11px] font-black text-slate-950 cursor-pointer"
            style={{ ['--edge' as string]: '#92400e' }}
          >
            立即領取
          </button>
        </div>
      )}

      {/* Refined Toast Notification */}
      {toast && (
        <div className="steam-glass rounded-xl border-amber-400/50 px-3.5 py-2 text-center text-xs font-bold text-amber-100">
          {toast}
        </div>
      )}

      {/* Unified Steam Collector's Workshop Modal (4 Clean Tabs) */}
      {studioTab && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md"
          onClick={(e) => {
            if (e.target === e.currentTarget) setStudioTab(null);
          }}
        >
          <div className="steam-glass steam-rise flex max-h-[88dvh] w-full max-w-2xl flex-col rounded-2xl p-4 sm:p-5">
            {/* Modal Header */}
            <div className="mb-3 flex items-center justify-between gap-3 border-b border-slate-700/70 pb-3">
              <div>
                <p className="font-serif-title text-[10px] font-bold uppercase tracking-[0.22em] text-amber-300/90">
                  Stickman Collector&apos;s Workshop
                </p>
                <h3 className="text-lg font-black text-slate-100">火柴人精裝工坊</h3>
              </div>
              <button
                onClick={() => setStudioTab(null)}
                aria-label="關閉工坊"
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-xs font-bold text-slate-300 hover:border-amber-400/50 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>關閉</span>
              </button>
            </div>

            {/* 4 Clean Tabs */}
            <div className="mb-4 grid grid-cols-4 gap-1.5 rounded-xl border border-slate-800 bg-slate-950/75 p-1 text-xs font-bold">
              {(
                [
                  ['chests', '星數寶箱', Gift, claimableChests.length > 0],
                  ['wardrobe', '造型衣櫃', Shirt, false],
                  ['audio', '音效配樂', Music, false],
                  ['gags', '圖鑑分享', BookOpen, false],
                ] as const
              ).map(([id, label, Icon, hasDot]) => (
                <button
                  key={id}
                  onClick={() => {
                    haptic('tap');
                    setStudioTab(id);
                  }}
                  className={`relative inline-flex items-center justify-center gap-1.5 rounded-lg py-2 px-2 transition cursor-pointer ${
                    studioTab === id
                      ? 'bg-amber-400 text-slate-950 font-black shadow'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{label}</span>
                  {hasDot && studioTab !== id && (
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                  )}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="overflow-y-auto pr-1">
              {studioTab === 'chests' && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5">
                    <div className="mb-2 flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-200">本作星數里程碑（每 15★ 領取金幣與限定造型）</span>
                      <span className="font-num text-amber-300">★ {totalStars} / 90</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-400 via-amber-300 to-sky-400 transition-all duration-500"
                        style={{ width: `${Math.max(3, progressPct)}%` }}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {MILESTONE_CHESTS.map((c) => {
                      const claimed = claimedChests.includes(c.stars);
                      const ready = totalStars >= c.stars && !claimed;
                      const skinDef = c.skinReward
                        ? STICKMAN_SKINS.find((s) => s.id === c.skinReward)
                        : null;
                      return (
                        <button
                          key={c.stars}
                          disabled={!ready}
                          onClick={() => handleClaimChest(c.stars)}
                          className={`flex flex-col items-start justify-between rounded-xl border p-3 text-left transition ${
                            claimed
                              ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-200'
                              : ready
                                ? 'border-amber-300 bg-amber-400/18 text-amber-100 shadow-[0_0_20px_rgba(245,185,66,0.28)] cursor-pointer hover:brightness-110'
                                : 'border-slate-800 bg-slate-950/60 text-slate-400'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between">
                            <span className="font-num text-sm font-black text-amber-300">{c.stars} ★</span>
                            {claimed ? (
                              <Check className="h-4 w-4 text-emerald-400" />
                            ) : ready ? (
                              <Gift className="h-4 w-4 text-amber-300" />
                            ) : (
                              <Lock className="h-3.5 w-3.5 text-slate-500" />
                            )}
                          </div>
                          <div className="mt-2 text-xs font-bold text-slate-100">{c.label}</div>
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            +{c.coins} 金幣{skinDef ? ` · ${skinDef.name}` : ''}
                          </div>
                          {ready && (
                            <span className="mt-2.5 w-full rounded-lg bg-amber-400 py-1 text-center text-[11px] font-black text-slate-950">
                              開啟寶箱
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {studioTab === 'wardrobe' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/65 px-3.5 py-2.5 text-xs">
                    <span className="text-slate-300">全 9 款火柴人遊戲同步換裝</span>
                    <span className="inline-flex items-center gap-1.5 font-num font-bold text-amber-300">
                      <Coins className="h-3.5 w-3.5" />
                      {combinedCoins.toLocaleString('zh-TW')}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {STICKMAN_SKINS.map((sk) => {
                      const owned = skinState.unlocked.includes(sk.id);
                      const equipped = skinState.equipped === sk.id;
                      return (
                        <div
                          key={sk.id}
                          className={`flex flex-col justify-between rounded-xl border p-3 transition ${
                            equipped
                              ? 'border-amber-300/80 bg-amber-400/12'
                              : owned
                                ? 'border-slate-700/80 bg-slate-900/80'
                                : 'border-slate-800 bg-slate-950/65'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <StickmanSkinAvatar skin={sk} />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-black text-slate-100">{sk.name}</span>
                                {equipped && (
                                  <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                                    裝備中
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{sk.desc}</p>
                            </div>
                          </div>
                          <button
                            onClick={() => handleSelectOrBuySkin(sk.id, sk.price)}
                            className={`mt-3 w-full rounded-lg py-1.5 text-xs font-black transition cursor-pointer ${
                              equipped
                                ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                                : owned
                                  ? 'bg-slate-800 text-slate-100 hover:bg-amber-400 hover:text-slate-950'
                                  : 'steam-key bg-amber-400 text-slate-950'
                            }`}
                            style={owned ? undefined : { ['--edge' as string]: '#92400e' }}
                          >
                            {equipped ? '目前使用中' : owned ? '裝備此造型' : `解鎖造型 · ${sk.price} 金幣`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {studioTab === 'audio' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/65 p-3.5">
                    <div className="flex items-center gap-2.5">
                      {bgmMuted ? (
                        <VolumeX className="h-5 w-5 text-slate-400" />
                      ) : (
                        <Volume2 className="h-5 w-5 text-sky-300" />
                      )}
                      <div>
                        <div className="text-sm font-black text-slate-100">背景配樂</div>
                        <div className="text-[11px] text-slate-400">預設實錄管弦／氛圍原聲帶，可隨時切換復古合成器</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={10}
                        max={100}
                        step={5}
                        value={bgmVol}
                        disabled={bgmMuted}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setBgmVol(v);
                          arcadeBgm.setVolume(v / 100);
                        }}
                        className="w-28 accent-amber-400 cursor-pointer disabled:opacity-40"
                      />
                      <span className="font-num w-9 text-right text-xs font-bold text-slate-300">{bgmVol}%</span>
                      <button
                        onClick={handleToggleBgm}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-black cursor-pointer ${
                          bgmMuted
                            ? 'border-slate-700 bg-slate-800 text-slate-300'
                            : 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                        }`}
                      >
                        {bgmMuted ? '已靜音' : '播放中'}
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 text-xs font-bold text-slate-300">背景配樂音源（全 9 作同步生效）</div>
                    <div className="grid grid-cols-2 gap-2.5">
                      {(
                        [
                          ['orchestral', '實錄精裝原聲帶 (MP3)', '依各遊戲調性自動配搭母帶級管弦與氛圍樂曲'],
                          ['synth', '經典街機合成器', '四軌動態電子樂，連勝／Boss 戰自動升調加速'],
                        ] as const
                      ).map(([id, title, desc]) => {
                        const active = bgmMode === id;
                        return (
                          <button
                            key={id}
                            onClick={() => {
                              haptic('tap');
                              setBgmModeState(arcadeBgm.setMode(id));
                              flashToast(`已切換背景配樂：【${title}】`);
                            }}
                            className={`flex flex-col items-start rounded-xl border p-3 text-left transition cursor-pointer ${
                              active
                                ? 'border-amber-300 bg-amber-400/14 text-amber-100'
                                : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between">
                              <span className="text-xs font-black">{title}</span>
                              {active && <Check className="h-3.5 w-3.5 text-amber-300" />}
                            </div>
                            <p className="mt-1 text-[11px] leading-snug text-slate-400">{desc}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 text-xs font-bold text-slate-300">全系列互動音效包（搭配 CC0 真實物理打擊音）</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {SOUND_PACKS.map((p) => {
                        const active = p.id === soundPack;
                        return (
                          <button
                            key={p.id}
                            onClick={() => handleSelectSoundPack(p.id)}
                            className={`flex flex-col items-start rounded-xl border p-3 text-left transition cursor-pointer ${
                              active
                                ? 'border-amber-300 bg-amber-400/14 text-amber-100'
                                : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between">
                              <span className="text-sm font-black">{p.name}</span>
                              {active && <Check className="h-4 w-4 text-amber-300" />}
                            </div>
                            <p className="mt-1 text-[11px] leading-snug text-slate-400">{p.desc}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {studioTab === 'gags' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      onClick={handleCopyBattleCard}
                      className="steam-key flex items-center justify-center gap-2 bg-amber-400 px-4 py-3 text-xs font-black text-slate-950 cursor-pointer"
                      style={{ ['--edge' as string]: '#92400e' }}
                    >
                      <Share2 className="h-4 w-4" />
                      <span>複製戰績戰帖與好友挑戰連結</span>
                    </button>
                    <button
                      onClick={handleDownloadPoster}
                      className="steam-key flex items-center justify-center gap-2 bg-sky-400 px-4 py-3 text-xs font-black text-slate-950 cursor-pointer"
                      style={{ ['--edge' as string]: '#075985' }}
                    >
                      <ImageIcon className="h-4 w-4" />
                      <span>下載 1080×1080 精裝戰績海報 PNG</span>
                    </button>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between text-xs font-bold">
                      <span className="inline-flex items-center gap-1.5 text-slate-200">
                        <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                        全系列搞笑翻車圖鑑（每次觸發送 +15 金幣安慰獎）
                      </span>
                      <span className="font-num text-amber-300">
                        {unlockedGags.length} / {GAG_FAIL_CATALOG.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {GAG_FAIL_CATALOG.map((g) => {
                        const owned = unlockedGags.includes(g.id);
                        return (
                          <div
                            key={g.id}
                            className={`rounded-xl border p-2.5 transition ${
                              owned
                                ? 'border-amber-400/40 bg-slate-900/90'
                                : 'border-slate-800/80 bg-slate-950/65 opacity-60'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-black text-slate-100">
                                {owned ? g.title : '未解鎖翻車事件'}
                              </span>
                              {owned ? (
                                <Check className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                              ) : (
                                <Lock className="h-3 w-3 shrink-0 text-slate-500" />
                              )}
                            </div>
                            <p className="mt-1 text-[11px] leading-snug text-slate-400">
                              {owned ? `「${g.roast}」` : '在對應遊戲中觸發趣味失敗即可收藏'}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
