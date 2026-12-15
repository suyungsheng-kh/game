import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import {
  addSharedWalletCoins,
  arcadeBgm,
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
  unlockAndEquipSkin,
} from './arcadeJuice';

interface ArcadeMetaBarProps {
  gameSlug: string;
  totalStars: number;
  coins: number;
  onCoinsDelta: (delta: number) => void;
  showMilestoneBar?: boolean;
}

export const ArcadeMetaBar: React.FC<ArcadeMetaBarProps> = ({
  gameSlug,
  totalStars,
  coins,
  onCoinsDelta,
  showMilestoneBar = true,
}) => {
  const [bgmMuted, setBgmMuted] = useState(() => arcadeBgm.isMuted());
  const [bgmVol, setBgmVol] = useState(() => Math.round(arcadeBgm.getVolume() * 100));
  const [sharedCoins, setSharedCoins] = useState(() => getSharedWalletCoins());
  const [skinState, setSkinState] = useState<SkinSaveState>(() => loadSkinState());
  const [showWardrobe, setShowWardrobe] = useState(false);
  const [showGagMuseum, setShowGagMuseum] = useState(false);
  const [soundPack, setSoundPackState] = useState<SoundPackId>(() => loadSoundPack());
  const [unlockedGags, setUnlockedGags] = useState<string[]>(() => loadUnlockedGags());
  const [claimedChests, setClaimedChests] = useState<number[]>(() => loadClaimedChests(gameSlug));
  const [toast, setToast] = useState<string | null>(null);
  const [vsTarget, setVsTarget] = useState<string | null>(() => getIncomingVsTarget());

  const combinedCoins = getCombinedCoins(coins);

  const streakInfo = loadStreak(gameSlug);
  const streakMult = getStreakMultiplier(streakInfo.streak);
  const activeSkin = STICKMAN_SKINS.find((s) => s.id === skinState.equipped) ?? STICKMAN_SKINS[0];

  const flashToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  const handleToggleBgm = () => {
    haptic('tap');
    setBgmMuted(arcadeBgm.toggleMute());
  };

  const handleCycleSoundPack = () => {
    haptic('tap');
    const idx = SOUND_PACKS.findIndex((p) => p.id === soundPack);
    const next = SOUND_PACKS[(idx + 1) % SOUND_PACKS.length];
    setSoundPack(next.id);
    setSoundPackState(next.id);
    flashToast(`${next.emoji} 已切換音效包：【${next.name}】— ${next.desc}（全 9 作同步生效）`);
  };

  const activePackDef = SOUND_PACKS.find((p) => p.id === soundPack) ?? SOUND_PACKS[0];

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
        ? `🎁 開啟 ${chestStars}★ 寶箱！+${res.coins} 金幣 ＋ 解鎖全系列造型【${res.unlockedSkin.previewEmoji} ${res.unlockedSkin.name}】！`
        : `🎁 開啟 ${chestStars}★ 寶箱！獲得 +${res.coins} 金幣！`
    );
  };

  const handleSelectOrBuySkin = (skinId: SkinId, price: number) => {
    haptic('tap');
    if (skinState.unlocked.includes(skinId)) {
      const next = equipSkin(skinId);
      setSkinState({ ...next });
      flashToast(`✨ 已換裝【${STICKMAN_SKINS.find((s) => s.id === skinId)?.name}】（全 9 款遊戲同步生效）`);
      return;
    }
    if (combinedCoins < price) {
      haptic('fail');
      flashToast(`金幣不足！需要 ${price} 金幣（本作 ${coins} ＋ 跨作金庫 ${sharedCoins}，或開寶箱免費領！）`);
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
    flashToast(`🎉 解鎖並裝備全系列造型【${STICKMAN_SKINS.find((s) => s.id === skinId)?.name}】！`);
  };

  const handleCopyBattleCard = async () => {
    haptic('good');
    const txt = buildViralShareText({
      gameSlug,
      totalStars,
      streak: streakInfo.streak,
    });
    const ok = await copyViralText(txt);
    flashToast(
      ok
        ? '📋 已複製 Wordle 式 Emoji 戰績＋好友下戰帖網址！直接貼到 LINE／Threads 開嗆！'
        : '📋 複製失敗，請直接分享瀏覽器網址！'
    );
  };

  const handleDownloadPoster = () => {
    haptic('good');
    downloadGamePosterPng({
      gameSlug,
      totalStars,
      streak: streakInfo.streak,
    });
    flashToast('🖼️ 已下載 1080×1080 本作成績炫耀海報 PNG！直接發限動／Threads！');
  };

  const vsNum = vsTarget ? parseFloat(vsTarget.replace(/[^0-9.]/g, '')) : NaN;
  const vsIsTime = Boolean(vsTarget && /s$/i.test(vsTarget));
  const vsBeaten = Boolean(vsTarget && !vsIsTime && !Number.isNaN(vsNum) && totalStars > vsNum);

  const progressPct = Math.min(100, Math.round((totalStars / 90) * 100));

  return (
    <div className="w-full space-y-2.5">
      {/* Incoming Zero-Backend ?vs= Friend Challenge Banner */}
      {vsTarget && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 px-3.5 py-2 text-xs font-black shadow-lg ${
            vsBeaten
              ? 'border-emerald-400 bg-emerald-950/75 text-emerald-100'
              : 'border-amber-300/80 bg-gradient-to-r from-rose-900/90 to-amber-900/85 text-amber-100'
          }`}
        >
          <span>
            {vsBeaten
              ? `🎉 踢館成功！你的 ★ ${totalStars} 已打爆好友的 ${vsTarget} 紀錄！快按右側回傳打臉戰帖！`
              : vsIsTime
                ? `⚔️ 好友下戰帖：在 ⏱️ ${vsTarget} 內打通本作 5 關極速賽！敢不敢刷新他的紀錄？`
                : `⚔️ 好友下戰帖：他在本作拿到 ⭐ ${vsTarget} 顆星！打贏後一鍵回傳戰帖！`}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleCopyBattleCard}
              className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-black text-slate-950 hover:brightness-110 cursor-pointer"
            >
              📋 回傳戰帖
            </button>
            <button
              onClick={() => setVsTarget(null)}
              className="rounded-lg border border-white/25 px-2 py-1 text-[11px] text-white/80 hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Compact Arcade Retention Control Strip: BGM + Win Streak Flame + Skin Wardrobe + Viral Share */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-700/70 bg-slate-900/85 px-3 py-2 text-xs shadow-lg">
        <div className="flex flex-wrap items-center gap-2">
          {/* Win Streak Flame Pill */}
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-black ${
              streakInfo.streak >= 2
                ? 'border-orange-400/70 bg-gradient-to-r from-orange-500/25 to-amber-500/25 text-amber-200 shadow-[0_0_12px_rgba(251,146,60,0.35)]'
                : 'border-slate-700 bg-slate-800/80 text-slate-300'
            }`}
            title={`歷史最高連勝：${streakInfo.bestStreak} 連勝（2連勝×1.2、3連勝×1.5、5連勝×2.0 金幣）`}
          >
            <span className={streakInfo.streak >= 2 ? 'animate-bounce inline-block' : ''}>🔥</span>
            <span>連勝 {streakInfo.streak}</span>
            {streakMult > 1 && (
              <span className="rounded-full bg-amber-400 px-1.5 py-0.2 text-[10px] text-slate-950">
                ×{streakMult.toFixed(1)} 金幣
              </span>
            )}
          </div>

          {/* Active Wearable Skin Button */}
          <button
            onClick={() => {
              haptic('tap');
              setSkinState(loadSkinState());
              setShowWardrobe(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/50 bg-fuchsia-500/15 px-2.5 py-1 font-black text-fuchsia-200 hover:bg-fuchsia-500/25 transition cursor-pointer"
          >
            <span>{activeSkin.previewEmoji}</span>
            <span>造型：{activeSkin.name}</span>
            <span className="text-[10px] text-fuchsia-300/80">
              ({skinState.unlocked.length}/{STICKMAN_SKINS.length})
            </span>
          </button>

          {/* 3-Pack Toy Sound Switcher */}
          <button
            onClick={handleCycleSoundPack}
            title="一鍵切換：經典街機 / 爆笑卡通 / 療癒鋼琴音效包"
            className="inline-flex items-center gap-1 rounded-full border border-cyan-400/50 bg-cyan-500/15 px-2.5 py-1 font-black text-cyan-200 hover:bg-cyan-500/25 transition cursor-pointer"
          >
            <span>{activePackDef.emoji}</span>
            <span>{activePackDef.name}</span>
          </button>

          {/* 18-Entry Gag Fail Museum Button */}
          <button
            onClick={() => {
              haptic('tap');
              setUnlockedGags(loadUnlockedGags());
              setShowGagMuseum(true);
            }}
            title="查看全 9 作搞笑翻車收藏圖鑑（每次翻車還有 +15💰 安慰獎！）"
            className="inline-flex items-center gap-1 rounded-full border border-rose-400/45 bg-rose-500/15 px-2.5 py-1 font-black text-rose-200 hover:bg-rose-500/25 transition cursor-pointer"
          >
            <span>🤡</span>
            <span>翻車圖鑑 {unlockedGags.length}/{GAG_FAIL_CATALOG.length}</span>
          </button>
        </div>

        {/* Viral Share + Independent BGM Toggle + Volume Slider */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={handleCopyBattleCard}
            className="inline-flex items-center gap-1 rounded-full border border-amber-400/55 bg-amber-500/15 px-2.5 py-1 font-black text-amber-200 hover:bg-amber-500/25 transition cursor-pointer"
            title="一鍵複製 Emoji 戰績與好友下戰帖連結"
          >
            <span>📋</span>
            <span>分享戰帖</span>
          </button>
          <button
            onClick={handleDownloadPoster}
            className="inline-flex items-center gap-1 rounded-full border border-sky-400/50 bg-sky-500/15 px-2.5 py-1 font-black text-sky-200 hover:bg-sky-500/25 transition cursor-pointer"
            title="下載 1080×1080 本作成績炫耀海報 PNG"
          >
            <span>🖼️</span>
            <span className="hidden sm:inline">炫耀海報</span>
          </button>
          <button
            onClick={handleToggleBgm}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-extrabold transition cursor-pointer ${
              bgmMuted
                ? 'border-slate-700 bg-slate-800 text-slate-400 hover:text-white'
                : 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
            }`}
            title="切換多層次街機合成配樂"
          >
            <span>{bgmMuted ? '🔇' : '🎵'}</span>
            <span>{bgmMuted ? 'BGM 關' : 'BGM 開'}</span>
          </button>
          {!bgmMuted && (
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={bgmVol}
              onChange={(e) => {
                const v = Number(e.target.value);
                setBgmVol(v);
                arcadeBgm.setVolume(v / 100);
              }}
              title={`音樂音量 ${bgmVol}%`}
              className="hidden sm:block w-16 accent-emerald-400 cursor-pointer"
            />
          )}
        </div>
      </div>

      {/* Milestone Star Chest Bar (15★ / 30★ / 45★ / 60★ / 75★ / 90★) */}
      {showMilestoneBar && (
        <div className="rounded-2xl border border-amber-400/35 bg-slate-900/90 px-3.5 py-2.5 shadow-lg">
          <div className="mb-1.5 flex items-center justify-between text-xs font-black">
            <span className="text-amber-200">🎁 星數里程碑寶箱（每 15 ★ 開大獎＋解鎖限定火柴人造型）</span>
            <span className="text-amber-400">★ {totalStars} / 90</span>
          </div>
          <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-800 mb-2">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-fuchsia-500 transition-all duration-500"
              style={{ width: `${Math.max(2, progressPct)}%` }}
            />
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {MILESTONE_CHESTS.map((c) => {
              const claimed = claimedChests.includes(c.stars);
              const ready = totalStars >= c.stars && !claimed;
              const skinDef = c.skinReward ? STICKMAN_SKINS.find((s) => s.id === c.skinReward) : null;
              return (
                <button
                  key={c.stars}
                  disabled={!ready}
                  onClick={() => handleClaimChest(c.stars)}
                  title={`${c.label}：+${c.coins} 金幣${skinDef ? ` ＋ ${skinDef.name}造型` : ''}`}
                  className={`flex flex-col items-center justify-center rounded-xl border py-1.5 px-1 text-[10px] font-black transition ${
                    claimed
                      ? 'border-emerald-500/35 bg-emerald-950/40 text-emerald-300/80'
                      : ready
                        ? 'border-amber-300 bg-gradient-to-b from-amber-400/30 to-orange-500/30 text-amber-100 animate-pulse shadow-[0_0_14px_rgba(251,191,36,0.5)] cursor-pointer hover:scale-105'
                        : 'border-slate-800 bg-slate-950/60 text-slate-500'
                  }`}
                >
                  <span className="text-base leading-none">
                    {claimed ? '✅' : ready ? '🎁' : skinDef ? skinDef.previewEmoji : '🔒'}
                  </span>
                  <span className="mt-0.5">{c.stars}★</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="rounded-xl border border-amber-400/55 bg-amber-500/20 px-3 py-2 text-center text-xs font-black text-amber-100 shadow-lg">
          {toast}
        </div>
      )}

      {/* 18-Entry Gag Fail Museum Modal */}
      {showGagMuseum && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md">
          <div className="flex max-h-[88dvh] w-full max-w-2xl flex-col rounded-2xl border border-rose-400/45 bg-slate-900 p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div>
                <h3 className="text-base font-black text-white">
                  🤡 全系列搞笑翻車圖鑑（已收集 {unlockedGags.length} / {GAG_FAIL_CATALOG.length}）
                </h3>
                <p className="text-xs text-slate-400">
                  假廣告式奇葩翻車會觸發觀眾吐槽彈幕，並送你 <span className="font-black text-amber-300">+15 💰 安慰獎</span>！連輸都超好玩！
                </p>
              </div>
              <button
                onClick={() => setShowGagMuseum(false)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
              >
                ✕ 關閉
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 overflow-y-auto pr-1">
              {GAG_FAIL_CATALOG.map((g) => {
                const owned = unlockedGags.includes(g.id);
                return (
                  <div
                    key={g.id}
                    className={`rounded-xl border p-2.5 transition ${
                      owned
                        ? 'border-rose-400/50 bg-rose-950/35'
                        : 'border-slate-800 bg-slate-950/70 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{owned ? g.emoji : '❓'}</span>
                      <span className="text-xs font-black text-white">
                        {owned ? g.title : '？？？尚未翻車'}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-300">
                      {owned ? `「${g.roast}」` : `前往對應遊戲觸發奇葩翻車即可解鎖！`}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Cross-Game Stickman Skin Wardrobe Modal */}
      {showWardrobe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md">
          <div className="flex max-h-[88dvh] w-full max-w-xl flex-col rounded-2xl border border-fuchsia-400/45 bg-slate-900 p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div>
                <h3 className="text-base font-black text-white">🎭 全系列火柴人造型衣櫃（9 款遊戲同步換裝）</h3>
                <p className="text-xs text-slate-400">
                  可用金幣：<span className="font-black text-amber-300">{combinedCoins} 💰</span>（本作 {coins} ＋ 跨作金庫 {sharedCoins}）· 或開星數寶箱免費領！
                </p>
              </div>
              <button
                onClick={() => setShowWardrobe(false)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
              >
                ✕ 關閉
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
              {STICKMAN_SKINS.map((sk) => {
                const owned = skinState.unlocked.includes(sk.id);
                const equipped = skinState.equipped === sk.id;
                return (
                  <div
                    key={sk.id}
                    className={`flex flex-col justify-between rounded-xl border p-3 transition ${
                      equipped
                        ? 'border-amber-300 bg-amber-500/15 shadow-[0_0_16px_rgba(251,191,36,0.25)]'
                        : owned
                          ? 'border-slate-700 bg-slate-800/80'
                          : 'border-slate-800 bg-slate-950/75'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-slate-950 text-xl shadow-inner"
                        style={{
                          background: sk.isRainbow
                            ? 'linear-gradient(135deg, #f43f5e, #facc15, #34d399, #38bdf8, #a855f7)'
                            : `linear-gradient(135deg, ${sk.limbColor}, ${sk.headbandColor})`,
                        }}
                      >
                        {sk.previewEmoji}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-black text-white">{sk.name}</span>
                          {equipped && (
                            <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                              裝備中
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{sk.desc}</p>
                      </div>
                    </div>

                    <button
                      onClick={() => handleSelectOrBuySkin(sk.id, sk.price)}
                      className={`mt-2.5 w-full rounded-lg py-1.5 text-xs font-black transition cursor-pointer ${
                        equipped
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                          : owned
                            ? 'bg-slate-700 text-white hover:bg-amber-400 hover:text-slate-950'
                            : 'bg-gradient-to-r from-amber-400 to-fuchsia-500 text-slate-950 hover:brightness-110'
                      }`}
                    >
                      {equipped ? '✓ 目前使用中' : owned ? '點擊換裝' : `解鎖造型（${sk.price} 💰）`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
