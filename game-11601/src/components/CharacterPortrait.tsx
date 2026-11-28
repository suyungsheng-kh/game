import React, { useMemo } from 'react';
import { createAvatar } from '@dicebear/core';
import { adventurer, bottts } from '@dicebear/collection';
import { motion } from 'framer-motion';
import { CharacterId, ExpressionType } from '../types/game';

interface CharacterVisualSpec {
  seed: string;
  isBot?: boolean;
  hair?: (
    | 'short01'
    | 'short02'
    | 'short04'
    | 'short07'
    | 'short12'
    | 'short16'
    | 'long01'
    | 'long04'
    | 'long08'
    | 'long14'
    | 'long19'
  )[];
  hairColor?: string[];
  skinColor?: string[];
  glasses?: ('variant01' | 'variant02' | 'variant03' | 'variant04')[];
  glassesProbability?: number;
  bgGradient: string;
  accentBorder: string;
}

const CHARACTER_SPECS: Record<CharacterId, CharacterVisualSpec> = {
  commander_lin: {
    seed: 'CommanderLin11501',
    hair: ['long14'],
    hairColor: ['1e293b'],
    skinColor: ['f2d3b1'],
    glasses: ['variant02'],
    glassesProbability: 100,
    bgGradient: 'from-cyan-950 via-slate-900 to-blue-950',
    accentBorder: 'border-cyan-400/70',
  },
  admin_chen: {
    seed: 'SysAdminChen',
    hair: ['short04'],
    hairColor: ['334155'],
    skinColor: ['ecad80'],
    glasses: ['variant01'],
    glassesProbability: 100,
    bgGradient: 'from-emerald-950 via-slate-900 to-teal-950',
    accentBorder: 'border-emerald-400/70',
  },
  student_boy: {
    seed: 'CuriousBoy801',
    hair: ['short02'],
    hairColor: ['3f2a1d'],
    skinColor: ['f2d3b1'],
    bgGradient: 'from-amber-950 via-slate-900 to-slate-950',
    accentBorder: 'border-amber-400/70',
  },
  liru: {
    seed: 'LiruNetiquette',
    hair: ['long08'],
    hairColor: ['581c87'],
    skinColor: ['f2d3b1'],
    bgGradient: 'from-fuchsia-950 via-slate-900 to-purple-950',
    accentBorder: 'border-fuchsia-400/70',
  },
  dazhi: {
    seed: 'DazhiGamer',
    hair: ['short07'],
    hairColor: ['78350f'],
    skinColor: ['ecad80'],
    bgGradient: 'from-orange-950 via-slate-900 to-amber-950',
    accentBorder: 'border-orange-400/70',
  },
  xiaobo: {
    seed: 'XiaoboCreator',
    hair: ['long19'],
    hairColor: ['9a3412'],
    skinColor: ['f2d3b1'],
    glasses: ['variant04'],
    glassesProbability: 100,
    bgGradient: 'from-rose-950 via-slate-900 to-amber-950',
    accentBorder: 'border-rose-400/70',
  },
  aqiang: {
    seed: 'AqiangSkinBuyer',
    hair: ['short16'],
    hairColor: ['451a03'],
    skinColor: ['ecad80'],
    bgGradient: 'from-red-950 via-slate-900 to-slate-950',
    accentBorder: 'border-rose-500/70',
  },
  xiaomei: {
    seed: 'XiaomeiCopycat',
    hair: ['long01'],
    hairColor: ['1e1b4b'],
    skinColor: ['f2d3b1'],
    bgGradient: 'from-pink-950 via-slate-900 to-slate-950',
    accentBorder: 'border-pink-400/70',
  },
  xiaohua: {
    seed: 'XiaohuaMonitor',
    hair: ['long04'],
    hairColor: ['3b0764'],
    skinColor: ['f2d3b1'],
    bgGradient: 'from-sky-950 via-slate-900 to-indigo-950',
    accentBorder: 'border-sky-400/70',
  },
  lingling: {
    seed: 'LinglingSeller',
    hair: ['long08'],
    hairColor: ['7c2d12'],
    skinColor: ['f2d3b1'],
    bgGradient: 'from-amber-950 via-slate-900 to-rose-950',
    accentBorder: 'border-amber-400/70',
  },
  toby: {
    seed: 'TobyTelecomStaff',
    hair: ['short12'],
    hairColor: ['1f2937'],
    skinColor: ['ecad80'],
    glasses: ['variant03'],
    glassesProbability: 100,
    bgGradient: 'from-violet-950 via-slate-900 to-slate-950',
    accentBorder: 'border-violet-400/70',
  },
  coach_wu: {
    seed: 'CoachWuPE',
    hair: ['short01'],
    hairColor: ['111827'],
    skinColor: ['d08b5b'],
    bgGradient: 'from-emerald-950 via-slate-900 to-cyan-950',
    accentBorder: 'border-emerald-400/70',
  },
  hacker_zero: {
    seed: 'PhantomZeroHacker11501',
    isBot: true,
    bgGradient: 'from-rose-950 via-purple-950 to-slate-950',
    accentBorder: 'border-rose-500/80',
  },
  judge_ai: {
    seed: 'CyberJudgeCoreAI',
    isBot: true,
    bgGradient: 'from-cyan-950 via-indigo-950 to-slate-950',
    accentBorder: 'border-cyan-300/80',
  },
};

const EXPRESSION_MAP: Record<
  ExpressionType,
  {
    eyes: ('variant01' | 'variant02' | 'variant09' | 'variant14' | 'variant19' | 'variant23')[];
    eyebrows: ('variant01' | 'variant03' | 'variant06' | 'variant09' | 'variant12')[];
    mouth: ('variant01' | 'variant05' | 'variant11' | 'variant16' | 'variant24' | 'variant28')[];
    badgeText: string;
    badgeClass: string;
  }
> = {
  serious: {
    eyes: ['variant02'],
    eyebrows: ['variant03'],
    mouth: ['variant11'],
    badgeText: '嚴肅審理',
    badgeClass: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40',
  },
  confident: {
    eyes: ['variant01'],
    eyebrows: ['variant01'],
    mouth: ['variant01'],
    badgeText: '自信陳述',
    badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
  },
  nervous: {
    eyes: ['variant14'],
    eyebrows: ['variant09'],
    mouth: ['variant16'],
    badgeText: '💧 心虛流汗',
    badgeClass: 'bg-sky-500/25 text-sky-200 border-sky-400/50',
  },
  shocked: {
    eyes: ['variant23'],
    eyebrows: ['variant12'],
    mouth: ['variant28'],
    badgeText: '⚡ 驚慌破防',
    badgeClass: 'bg-rose-500/30 text-rose-200 border-rose-400/60',
  },
  happy: {
    eyes: ['variant09'],
    eyebrows: ['variant06'],
    mouth: ['variant05'],
    badgeText: '✨ 任務嘉許',
    badgeClass: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50',
  },
};

interface CharacterPortraitProps {
  characterId: CharacterId;
  expression?: ExpressionType;
  name?: string;
  role?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const CharacterPortrait: React.FC<CharacterPortraitProps> = ({
  characterId,
  expression = 'serious',
  name,
  role,
  size = 'md',
}) => {
  const spec = CHARACTER_SPECS[characterId] || CHARACTER_SPECS.commander_lin;
  const exp = EXPRESSION_MAP[expression] || EXPRESSION_MAP.serious;

  const svgDataUri = useMemo(() => {
    if (spec.isBot) {
      const botAvatar = createAvatar(bottts, {
        seed: `${spec.seed}_${expression}`,
        size: 160,
      });
      return botAvatar.toDataUri();
    }
    const humanAvatar = createAvatar(adventurer, {
      seed: spec.seed,
      size: 160,
      hair: spec.hair,
      hairColor: spec.hairColor,
      skinColor: spec.skinColor,
      glasses: spec.glasses,
      glassesProbability: spec.glassesProbability ?? 0,
      eyes: exp.eyes,
      eyebrows: exp.eyebrows,
      mouth: exp.mouth,
    });
    return humanAvatar.toDataUri();
  }, [spec, exp, expression]);

  const dimClass =
    size === 'sm'
      ? 'w-12 h-12'
      : size === 'lg'
      ? 'w-32 h-32 md:w-36 md:h-36'
      : 'w-20 h-20 md:w-24 md:h-24';

  return (
    <div className="flex flex-col items-center shrink-0">
      <motion.div
        key={`${characterId}_${expression}`}
        initial={
          expression === 'shocked'
            ? { x: -10, scale: 1.08 }
            : expression === 'nervous'
            ? { y: -3 }
            : { scale: 0.96, opacity: 0.85 }
        }
        animate={
          expression === 'shocked'
            ? { x: [0, -8, 8, -5, 5, 0], scale: 1 }
            : expression === 'nervous'
            ? { y: [0, 2, 0] }
            : { scale: 1, opacity: 1 }
        }
        transition={{ duration: 0.35 }}
        className={`relative ${dimClass} rounded-2xl border-2 ${spec.accentBorder} bg-gradient-to-b ${spec.bgGradient} overflow-hidden shadow-lg shadow-black/50`}
      >
        <div className="absolute inset-0 hud-scanlines pointer-events-none opacity-60" />
        <img
          src={svgDataUri}
          alt={name || characterId}
          className="w-full h-full object-cover select-none"
        />
        {expression === 'nervous' && size !== 'sm' && (
          <span className="absolute top-1.5 right-1.5 text-base animate-bounce drop-shadow">💧</span>
        )}
        {expression === 'shocked' && size !== 'sm' && (
          <span className="absolute top-1 right-1 text-lg animate-ping">⚡</span>
        )}
        {expression === 'happy' && size !== 'sm' && (
          <span className="absolute top-1 right-1.5 text-base">✨</span>
        )}
      </motion.div>

      {size !== 'sm' && (name || role) && (
        <div className="mt-2 text-center">
          {name && <div className="text-xs md:text-sm font-bold text-white tracking-wide">{name}</div>}
          {role && <div className="text-[11px] text-slate-400">{role}</div>}
          <span
            className={`inline-block mt-1 px-2 py-0.5 text-[10px] font-semibold rounded-full border ${exp.badgeClass}`}
          >
            {exp.badgeText}
          </span>
        </div>
      )}
    </div>
  );
};
