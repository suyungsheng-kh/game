import React from 'react';
import confetti from 'canvas-confetti';
import { Sparkles, Zap } from 'lucide-react';
import {
  applyMutatorImmediateEffect,
  EndlessMutatorCard,
} from './arcadeJuice';

interface EndlessMutatorModalProps {
  gameSlug: string;
  floor: number;
  choices: EndlessMutatorCard[];
  onPick: (card: EndlessMutatorCard, toast: string) => void;
}

export const EndlessMutatorModal: React.FC<EndlessMutatorModalProps> = ({
  gameSlug,
  floor,
  choices,
  onPick,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-4 backdrop-blur-md">
      <div className="steam-glass steam-rise w-full max-w-2xl rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="text-center space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-400/12 px-3 py-1 font-serif-title text-[11px] font-bold tracking-[0.18em] text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            ROGUELITE MUTATOR · FLOOR {floor}
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-slate-100">
            前哨詞綴三選一
          </h3>
          <p className="text-xs text-slate-400">
            每闖 2 層無盡模式可挑選一項專屬增益，打造本輪高倍率流派
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {choices.map((card) => (
            <button
              key={card.id}
              onClick={() => {
                const res = applyMutatorImmediateEffect(gameSlug, card);
                confetti({ particleCount: 55, spread: 70, origin: { y: 0.55 } });
                onPick(card, res.toast);
              }}
              className="group flex flex-col items-center justify-between rounded-2xl border border-amber-400/35 bg-gradient-to-b from-slate-900/95 to-slate-950/95 p-4 text-center transition hover:-translate-y-1 hover:border-amber-300/80 hover:shadow-[0_14px_32px_rgba(245,185,66,0.18)] cursor-pointer"
            >
              <div className="space-y-2.5">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-400/12 text-amber-300 group-hover:scale-105 transition">
                  <Zap className="h-6 w-6" />
                </div>
                <div className="inline-block rounded-md border border-amber-400/30 bg-slate-950/80 px-2 py-0.5 font-num text-[10px] font-bold tracking-wider text-amber-300">
                  {card.tag}
                </div>
                <div className="text-base font-black text-slate-100">{card.title}</div>
                <p className="text-xs leading-relaxed text-slate-300">{card.desc}</p>
              </div>
              <div
                className="steam-key mt-4 w-full bg-amber-400 py-2 text-xs font-black text-slate-950"
                style={{ ['--edge' as string]: '#92400e' }}
              >
                選擇此詞綴
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
