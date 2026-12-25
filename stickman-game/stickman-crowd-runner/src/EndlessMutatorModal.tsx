import React from 'react';
import confetti from 'canvas-confetti';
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
      <div className="w-full max-w-2xl rounded-3xl border-2 border-amber-400/55 bg-slate-900 p-5 shadow-2xl space-y-4">
        <div className="text-center space-y-1">
          <div className="inline-block rounded-full border border-amber-400/50 bg-amber-500/15 px-3 py-0.5 text-xs font-black text-amber-300 tracking-widest">
            🃏 ROGUELITE MUTATOR · 無盡第 {floor} 層前哨補給
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-white">
            隨機肉鴿詞綴三選一！挑一張強化本輪無盡！
          </h3>
          <p className="text-xs text-slate-400">
            每闖 2 層無盡即可抽取一次隨機增益，讓每一輪無盡都有全新爽感與高倍率紅利！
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
              className={`group flex flex-col items-center text-center justify-between rounded-2xl border-2 bg-gradient-to-b ${card.accent} p-4 transition hover:-translate-y-1 hover:brightness-110 cursor-pointer shadow-lg`}
            >
              <div className="space-y-2">
                <div className="text-4xl group-hover:scale-110 transition">{card.emoji}</div>
                <div className="inline-block rounded-full bg-slate-950/75 px-2.5 py-0.5 text-[11px] font-black text-amber-300 border border-amber-400/35">
                  {card.tag}
                </div>
                <div className="text-base font-black text-white">{card.title}</div>
                <p className="text-xs text-slate-200 leading-relaxed">{card.desc}</p>
              </div>
              <div className="mt-4 w-full rounded-xl bg-amber-400 py-1.5 text-xs font-black text-slate-950">
                ⚡ 選擇此詞綴
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
