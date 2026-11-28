import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  RotateCcw,
  HelpCircle,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  Sparkles,
} from 'lucide-react';
import { ScratchCategory, ScratchLabStep } from '../types/game';
import { LabStageWidgets } from './LabStageWidgets';
import { soundEngine } from '../utils/sound';

const CATEGORY_COLORS: Record<ScratchCategory, string> = {
  event: '#FFBF00',
  control: '#FFAB19',
  motion: '#4C97FF',
  looks: '#9966FF',
  sound: '#CF63CF',
  pen: '#0FBD8C',
  sensing: '#5CB1D6',
  operator: '#59C059',
  variable: '#FF8C1A',
  list: '#FF661A',
  appinv: '#7C3AED',
};

interface ScratchLabPanelProps {
  step: ScratchLabStep;
  onStepComplete: () => void;
  onMistake: (wrongTag: string) => void;
  onUseHint: () => void;
}

export const ScratchLabPanel: React.FC<ScratchLabPanelProps> = ({
  step,
  onStepComplete,
  onMistake,
  onUseHint,
}) => {
  const [slotValues, setSlotValues] = useState<Record<string, string>>({});
  const [activeSlotId, setActiveSlotId] = useState<string | null>(null);
  const [blocksVerified, setBlocksVerified] = useState(false);
  const [runCount, setRunCount] = useState(0);
  const [interactiveGoalMet, setInteractiveGoalMet] = useState(!step.requireInteractiveGoal);
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  useEffect(() => {
    setSlotValues({});
    setActiveSlotId(step.slots[0]?.slotId ?? null);
    setBlocksVerified(false);
    setRunCount(0);
    setInteractiveGoalMet(!step.requireInteractiveGoal);
    setShowHint(false);
    setFeedback(null);
  }, [step]);

  const handlePickChip = (word: string) => {
    soundEngine.playSfx('pop');
    const targetSlot =
      activeSlotId ||
      step.slots.find((s) => !slotValues[s.slotId])?.slotId ||
      step.slots[0]?.slotId;
    if (!targetSlot) return;

    const next = { ...slotValues, [targetSlot]: word };
    setSlotValues(next);
    setBlocksVerified(false);

    // Advance focus to next empty slot automatically
    const nextEmpty = step.slots.find((s) => s.slotId !== targetSlot && !next[s.slotId]);
    setActiveSlotId(nextEmpty ? nextEmpty.slotId : targetSlot);
  };

  const handleClearSlots = () => {
    soundEngine.playSfx('click');
    setSlotValues({});
    setActiveSlotId(step.slots[0]?.slotId ?? null);
    setBlocksVerified(false);
    setFeedback(null);
  };

  const handleRunTest = () => {
    // Check if all slots filled
    const missing = step.slots.filter((s) => !slotValues[s.slotId]);
    if (missing.length > 0) {
      soundEngine.playSfx('error');
      setFeedback({
        type: 'error',
        text: `尚有 ${missing.length} 個積木參數空格未填入！請點選右側積木白框並點擊下方積木膠囊填入。`,
      });
      return;
    }

    // Check correctness of every slot
    const wrongSlots = step.slots.filter((s) => {
      const val = (slotValues[s.slotId] || '').trim();
      const validList = [s.correctValue, ...(s.acceptedValues || [])];
      return !validList.includes(val);
    });

    if (wrongSlots.length > 0) {
      soundEngine.playSfx('error');
      onMistake(step.wrongTag);
      setActiveSlotId(wrongSlots[0].slotId);
      setFeedback({
        type: 'error',
        text: `程式邏輯測試發現異常（第「${wrongSlots[0].placeholder}」格數值或積木不符）！提示：${step.hint}`,
      });
      return;
    }

    soundEngine.playSfx('confirm');
    setBlocksVerified(true);
    setRunCount((c) => c + 1);

    if (step.requireInteractiveGoal && !interactiveGoalMet) {
      setFeedback({
        type: 'success',
        text: `積木語法完全正確！請在左側模擬舞台完成互動驗證：「${
          step.interactiveGoalLabel || '點擊左側舞台互動按鈕'
        }」！`,
      });
      return;
    }

    setFeedback({
      type: 'success',
      text: `▶ 執行成功！${step.successRunMessage}`,
    });
  };

  return (
    <div className="space-y-4">
      {/* Lab Header */}
      <div
        data-augmented-ui="tl-clip br-clip border"
        className="cyber-panel p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
      >
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
            <Cpu className="w-4 h-4 text-amber-400" />
            特勤機關證物鑑定室（Scratch 3.0 ＆ 模擬舞台）
          </div>
          <h3 className="text-base md:text-lg font-extrabold text-amber-50 mt-0.5">{step.title}</h3>
          <p className="text-xs md:text-sm text-amber-100/80 mt-0.5">{step.instruction}</p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!showHint) {
              onUseHint();
              soundEngine.playSfx('clue');
            }
            setShowHint(true);
          }}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-xs font-bold transition shrink-0 cursor-pointer"
        >
          <HelpCircle className="w-4 h-4" />
          除錯提示
        </button>
      </div>

      {/* Hint */}
      <AnimatePresence>
        {showHint && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="p-3.5 rounded-xl bg-amber-950/70 border border-amber-400/50 text-amber-100 text-xs md:text-sm flex items-start gap-2"
          >
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-amber-300">【特勤工程師提示】：</span>
              {step.hint}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Feedback */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className={`p-3.5 rounded-xl border text-xs md:text-sm font-medium flex items-start gap-2.5 ${
              feedback.type === 'error'
                ? 'bg-rose-950/80 border-rose-500/60 text-rose-100'
                : 'bg-emerald-950/80 border-emerald-400/60 text-emerald-100'
            }`}
          >
            {feedback.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            )}
            <div>{feedback.text}</div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Split Panel: Left Stage + Right Scratch Block Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Live Visual Stage */}
        <div className="lg:col-span-5 p-4 rounded-2xl bg-[#261c17] border-2 border-[#b8863b]/55 space-y-3 shadow-lg">
          <div className="flex items-center justify-between border-b border-[#78592b]/40 pb-2">
            <span className="text-xs font-extrabold text-amber-200">🎭 即時證物模擬舞台</span>
            <span className="px-2 py-0.5 rounded bg-[#3b2a1e] text-[11px] text-amber-300 font-bold">
              角色：{step.spriteBadge}
            </span>
          </div>

          <LabStageWidgets
            visualType={step.visualType}
            blocksVerified={blocksVerified}
            runCount={runCount}
            interactiveGoalMet={interactiveGoalMet}
            onInteractiveGoalMet={() => {
              setInteractiveGoalMet(true);
              if (blocksVerified) {
                setFeedback({
                  type: 'success',
                  text: `🎉 舞台互動與積木驗證雙重通過！${step.successRunMessage}`,
                });
              }
            }}
          />

          {step.requireInteractiveGoal && (
            <div
              className={`p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                interactiveGoalMet
                  ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                  : 'bg-amber-950/50 border-amber-500/40 text-amber-200'
              }`}
            >
              <span>{interactiveGoalMet ? '✓' : '🎯'}</span>
              <span>舞台實作目標：{step.interactiveGoalLabel}</span>
            </div>
          )}
        </div>

        {/* Right: Scratch 3.0 Block Assembler */}
        <div className="lg:col-span-7 p-4 rounded-2xl bg-[#221915] border-2 border-[#b8863b]/55 space-y-4 shadow-lg">
          <div className="flex items-center justify-between border-b border-[#78592b]/40 pb-2">
            <span className="text-xs font-extrabold text-amber-300">
              🧩 Scratch 3.0 積木組裝台（點選空格填入參數）
            </span>
            <button
              type="button"
              onClick={handleClearSlots}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#38281e] hover:bg-[#4a3528] text-xs text-amber-100 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              重置空格
            </button>
          </div>

          {/* Blocks Stack */}
          <div className="space-y-1.5 p-3.5 rounded-xl bg-[#f7efe0] border-2 border-[#caa468] overflow-x-auto shadow-inner">
            {step.blocks.map((line) => (
              <div
                key={line.id}
                style={{
                  marginLeft: `${line.indent * 22}px`,
                  backgroundColor: CATEGORY_COLORS[line.category],
                }}
                className={`scratch-block ${
                  line.isHat ? 'scratch-hat' : ''
                } flex flex-wrap items-center gap-1.5`}
              >
                {line.segments.map((seg, i) => {
                  if (typeof seg === 'string') {
                    return <span key={i}>{seg}</span>;
                  }
                  const spec = step.slots.find((s) => s.slotId === seg.slotId);
                  const val = slotValues[seg.slotId];
                  const isFocused = activeSlotId === seg.slotId;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        soundEngine.playSfx('select');
                        setActiveSlotId(seg.slotId);
                      }}
                      className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold transition cursor-pointer ${
                        val
                          ? 'bg-white text-slate-950 shadow-inner ring-2 ring-slate-900/20'
                          : 'bg-slate-950/65 text-amber-200 border border-dashed border-white/70'
                      } ${isFocused ? 'ring-2 ring-cyan-300 scale-105' : ''}`}
                    >
                      {val || `［${spec?.placeholder || '？'}］`}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Candidate Word Bank */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-cyan-300">
              🧰 候選積木與參數膠囊庫（點擊即可填入目前選取的空格）：
            </div>
            <div className="flex flex-wrap gap-2">
              {step.wordBank.map((word, idx) => (
                <button
                  key={`${word}_${idx}`}
                  type="button"
                  onClick={() => handlePickChip(word)}
                  className="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-white border border-cyan-500/40 text-xs font-bold transition shadow cursor-pointer"
                >
                  {word}
                </button>
              ))}
            </div>
          </div>

          {/* Run / Advance Bar */}
          <div className="pt-2 flex flex-wrap items-center justify-end gap-3 border-t border-slate-800">
            <button
              type="button"
              onClick={handleRunTest}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm shadow-lg shadow-emerald-500/25 transition cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              ▶ 執行測試
            </button>

            {blocksVerified && interactiveGoalMet && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSfx('confirm');
                  onStepComplete();
                }}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-cyan-400 hover:from-amber-300 hover:to-cyan-300 text-slate-950 font-black text-sm shadow-lg transition cursor-pointer animate-bounce"
              >
                通過驗證，前往下一步 ➔
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
