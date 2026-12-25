import React, { useEffect } from 'react';
import { ArrowLeft, LayoutGrid, Play, Sparkles, Star } from 'lucide-react';
import { loadSkinState, STICKMAN_SKINS } from './arcadeJuice';

export interface SteamTitleSplashProps {
  episodeNo: string;
  title: string;
  subtitle: string;
  tagline: string;
  pace: string;
  scaleLabel: string;
  accentHex: string;
  edgeHex: string;
  totalStars: number;
  clearedCount: number;
  nextStageNumber: number;
  onQuickPlay: () => void;
  onOpenHub: () => void;
}

export function shouldStartOnTitleSplash(): boolean {
  if (typeof window === 'undefined') return false;
  return !new URLSearchParams(window.location.search).has('vs');
}

export const SteamTitleSplash: React.FC<SteamTitleSplashProps> = ({
  episodeNo,
  title,
  subtitle,
  tagline,
  pace,
  scaleLabel,
  accentHex,
  edgeHex,
  totalStars,
  clearedCount,
  nextStageNumber,
  onQuickPlay,
  onOpenHub,
}) => {
  const skinState = loadSkinState();
  const activeSkin = STICKMAN_SKINS.find((s) => s.id === skinState.equipped) ?? STICKMAN_SKINS[0];

  const isFile = typeof window !== 'undefined' && window.location.protocol === 'file:';
  const inDist =
    typeof window !== 'undefined' && window.location.pathname.replace(/\\/g, '/').includes('/dist/');
  const hubHref = inDist ? '../../index.html' : isFile ? '../index.html' : '../';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onQuickPlay();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onOpenHub();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onQuickPlay, onOpenHub]);

  const limb = activeSkin.isRainbow ? '#38bdf8' : activeSkin.limbColor;
  const band = activeSkin.isRainbow ? '#facc15' : activeSkin.headbandColor;

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#070a14] text-[#f4efe6] select-none">
      {/* Full-Bleed Nano Banana Artwork Backdrop */}
      <div
        className="pointer-events-none absolute inset-0 bg-cover bg-center scale-[1.03]"
        style={{ backgroundImage: 'url(./art/stage-bg.jpg)' }}
      />
      {/* Asymmetric Steam Cinema Scrim (leaves right 50% artwork clear & luminous!) */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(100deg, rgba(7,10,20,0.97) 0%, rgba(7,10,20,0.89) 36%, rgba(7,10,20,0.34) 70%, rgba(7,10,20,0.52) 100%), linear-gradient(to top, rgba(7,10,20,0.92) 0%, transparent 34%)',
        }}
      />
      {/* Subtle Forged Gold Framing Hairline */}
      <div className="pointer-events-none absolute inset-3 sm:inset-5 rounded-2xl border border-amber-300/18" />

      {/* Top Row: Series Signature & Live Equipped Skin Crest */}
      <header className="relative z-10 flex items-center justify-between px-6 pt-6 sm:px-12 sm:pt-9">
        <div className="inline-flex items-center gap-2.5 rounded-full border border-amber-300/35 bg-[#070a14]/75 px-3.5 py-1.5 backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          <span className="font-serif-title text-[11px] font-bold tracking-[0.22em] text-amber-200">
            STICKMAN COLLECTOR&apos;S EDITION · NO. {episodeNo}
          </span>
        </div>

        {/* Equipped Hero Skin Crest */}
        <div className="hidden sm:inline-flex items-center gap-2.5 rounded-2xl border border-slate-700/75 bg-[#070a14]/78 px-3.5 py-1.5 backdrop-blur-md">
          <svg viewBox="0 0 44 44" className="h-8 w-8" fill="none" aria-hidden="true">
            <circle cx="22" cy="14" r="6.2" fill="#f4efe6" stroke="#070a14" strokeWidth="2.4" />
            <path d="M16 12.5 Q22 9.5 28 12.5" stroke={band} strokeWidth="2.6" strokeLinecap="round" />
            <path
              d="M22 20 L22 31 M22 23 L14 19 M22 23 L30 19 M22 31 L16 40 M22 31 L28 40"
              stroke="#070a14"
              strokeWidth="4.6"
              strokeLinecap="round"
            />
            <path
              d="M22 20 L22 31 M22 23 L14 19 M22 23 L30 19 M22 31 L16 40 M22 31 L28 40"
              stroke={limb}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </svg>
          <div className="text-left leading-tight">
            <div className="text-[10px] font-bold tracking-wider text-slate-400">目前裝備造型</div>
            <div className="text-xs font-black text-amber-200">{activeSkin.name}</div>
          </div>
        </div>
      </header>

      {/* Center-Left Commanding Steam Title Stage */}
      <main className="steam-rise relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 sm:px-12 py-6">
        <div className="max-w-xl space-y-5">
          <div className="space-y-2">
            <p
              className="font-serif-title text-xs sm:text-sm font-bold uppercase tracking-[0.24em]"
              style={{ color: accentHex }}
            >
              {subtitle}
            </p>
            <h1 className="font-display text-4xl sm:text-6xl font-black leading-[1.06] tracking-tight text-[#f4efe6] drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)]">
              {title}
            </h1>
          </div>

          <p className="max-w-lg text-sm sm:text-base leading-relaxed text-slate-200/95">
            {tagline}
          </p>

          {/* 3 Hairline-Ruled Collector Spec Cells */}
          <dl className="grid grid-cols-3 gap-4 pt-1 max-w-lg">
            <div className="border-t border-amber-300/35 pt-2.5">
              <dt className="text-[11px] font-bold text-slate-400">戰役進度</dt>
              <dd className="mt-0.5 inline-flex items-center gap-1 font-num text-sm sm:text-base font-bold text-amber-200">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {totalStars}/90
              </dd>
            </div>
            <div className="border-t border-amber-300/35 pt-2.5">
              <dt className="text-[11px] font-bold text-slate-400">內容規模</dt>
              <dd className="mt-0.5 text-sm sm:text-base font-bold text-slate-100">{scaleLabel}</dd>
            </div>
            <div className="border-t border-amber-300/35 pt-2.5">
              <dt className="text-[11px] font-bold text-slate-400">單局節奏</dt>
              <dd className="mt-0.5 text-sm sm:text-base font-bold text-slate-100">{pace}</dd>
            </div>
          </dl>

          {/* Primary Forged Key CTA + Secondary Clean Hub Button */}
          <div className="flex flex-wrap items-center gap-3.5 pt-2">
            <button
              onClick={onQuickPlay}
              className="steam-key inline-flex min-w-[230px] items-center justify-center gap-2.5 px-7 py-4 text-base sm:text-lg font-black text-[#070a14] cursor-pointer"
              style={{
                background: `linear-gradient(135deg, ${accentHex}, #fde68a)`,
                ['--edge' as string]: edgeHex,
              }}
            >
              <Play className="h-5 w-5 fill-current" />
              <span>
                {clearedCount > 0 ? `繼續第 ${nextStageNumber} 關` : '立即開始第 1 關'}
              </span>
            </button>

            <button
              onClick={onOpenHub}
              className="steam-glass inline-flex items-center justify-center gap-2 rounded-[14px] px-5 py-4 text-sm sm:text-base font-bold text-slate-100 hover:border-amber-300/65 hover:brightness-110 transition cursor-pointer"
            >
              <LayoutGrid className="h-4 w-4 text-amber-300" />
              <span>關卡與模式總覽</span>
            </button>
          </div>
        </div>
      </main>

      {/* Bottom Footer Strip */}
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-6 pb-6 sm:px-12 sm:pb-8 text-xs text-slate-400">
        <span className="hidden sm:inline font-num">
          ENTER 立即開局 · ESC 瀏覽全部 30 關與無盡模式
        </span>
        <a
          href={hubHref}
          className="steam-glass ml-auto inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-slate-200 hover:border-amber-300/60 hover:text-white transition no-underline"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-amber-300" />
          <span>返回火柴人遊樂場</span>
        </a>
      </footer>
    </div>
  );
};
