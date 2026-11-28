import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Clock,
  Star,
  BookOpen,
  CloudUpload,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
} from 'lucide-react';
import {
  MissionDefinition,
  StudentProfile,
} from '../types/game';
import { CharacterPortrait } from './CharacterPortrait';
import { CourtroomPanel } from './CourtroomPanel';
import { ScratchLabPanel } from './ScratchLabPanel';
import { submitMissionScore, SubmitScoreResult } from '../services/gasApi';
import { soundEngine } from '../utils/sound';

interface MissionRunnerProps {
  mission: MissionDefinition;
  profile: StudentProfile;
  onExitToHub: () => void;
  onMissionFinished: (missionId: string, score: number, stars: number) => void;
  onOpenHandbook: (tab?: string) => void;
}

type RunnerPhase = 'BRIEFING' | 'CHALLENGE' | 'DEBRIEF';

export const MissionRunner: React.FC<MissionRunnerProps> = ({
  mission,
  profile,
  onExitToHub,
  onMissionFinished,
  onOpenHandbook,
}) => {
  const [phase, setPhase] = useState<RunnerPhase>('BRIEFING');
  const [dialogIdx, setDialogIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [mistakeCount, setMistakeCount] = useState(0);
  const [wrongTags, setWrongTags] = useState<string[]>([]);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [finalScore, setFinalScore] = useState(100);
  const [finalStars, setFinalStars] = useState(3);
  const [uploadStatus, setUploadStatus] = useState<SubmitScoreResult | null>(null);
  const [uploading, setUploading] = useState(false);

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    timerRef.current = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const handleRecordMistake = (tag: string) => {
    setMistakeCount((c) => c + 1);
    setWrongTags((prev) => (prev.includes(tag) ? prev : [...prev, tag]));
  };

  const handleUseHint = () => {
    setHintsUsed((h) => h + 1);
  };

  const finishAllSteps = async () => {
    if (timerRef.current) clearInterval(timerRef.current);

    const rawScore = 100 - mistakeCount * 6 - hintsUsed * 3;
    const computedScore = Math.max(60, Math.min(100, rawScore));
    const computedStars = computedScore >= 90 ? 3 : computedScore >= 75 ? 2 : 1;

    setFinalScore(computedScore);
    setFinalStars(computedStars);
    setPhase('DEBRIEF');
    soundEngine.playSfx('victory', 0.65);

    try {
      confetti({
        particleCount: 90,
        spread: 70,
        origin: { y: 0.6 },
      });
    } catch {
      // ignore confetti error in headless environments
    }

    onMissionFinished(mission.id, computedScore, computedStars);
    await triggerScoreUpload(computedScore, computedStars, elapsedSec, wrongTags);
  };

  const triggerScoreUpload = async (
    sc: number,
    st: number,
    dur: number,
    tags: string[]
  ) => {
    setUploading(true);
    const result = await submitMissionScore(profile, {
      missionId: mission.id,
      missionType: mission.type,
      score: sc,
      stars: st,
      durationSec: dur,
      wrongTags: tags,
    });
    setUploadStatus(result);
    setUploading(false);
  };

  const handleStepComplete = () => {
    if (stepIdx + 1 < mission.steps.length) {
      setStepIdx((i) => i + 1);
    } else {
      finishAllSteps();
    }
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const currentDialog = mission.briefing[dialogIdx];
  const currentStep = mission.steps[stepIdx];

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-6xl mx-auto space-y-5">
      {/* Mission Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-900/95 border border-slate-800">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.playSfx('click');
              onExitToHub();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            返回案件大廳
          </button>

          <div>
            <div className="flex items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded text-xs font-mono font-black ${
                  mission.type === 'SIDE'
                    ? 'bg-amber-500/25 text-amber-300 border border-amber-400/50'
                    : 'bg-cyan-500/25 text-cyan-300 border border-cyan-400/50'
                }`}
              >
                {mission.type === 'SIDE' ? `⭐ ${mission.id}` : mission.id}
              </span>
              <h2 className="text-sm md:text-base font-extrabold text-white">{mission.title}</h2>
            </div>
            <div className="text-[11px] text-slate-400">
              📖 對應教材：{mission.bookPages}（章節 {mission.sectionCode}）
            </div>
          </div>
        </div>

        {/* Stepper & Timer */}
        <div className="flex items-center gap-3">
          {phase === 'CHALLENGE' && (
            <div className="flex items-center gap-1.5">
              {mission.steps.map((_, idx) => (
                <span
                  key={idx}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                    idx === stepIdx
                      ? 'bg-cyan-500 text-slate-950'
                      : idx < stepIdx
                      ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  Step {idx + 1}
                </span>
              ))}
            </div>
          )}

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-cyan-300">
            <Clock className="w-3.5 h-3.5" />
            {formatTime(elapsedSec)}
          </div>
        </div>
      </header>

      {/* PHASE 1: BRIEFING */}
      {phase === 'BRIEFING' && currentDialog && (
        <div
          data-augmented-ui="tl-clip br-clip border"
          className="cyber-panel p-6 md:p-8 space-y-6"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <span className="text-xs font-bold uppercase tracking-widest text-cyan-400">
              📡 特勤局戰前案情簡報（{dialogIdx + 1} / {mission.briefing.length}）
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playSfx('switch');
                setPhase('CHALLENGE');
              }}
              className="text-xs font-bold text-slate-400 hover:text-cyan-300 underline cursor-pointer"
            >
              略過簡報直接進入挑戰 ➔
            </button>
          </div>

          <div className="flex flex-col md:flex-row items-center gap-6 py-2">
            <CharacterPortrait
              characterId={currentDialog.speakerId}
              expression={currentDialog.expression}
              name={currentDialog.speakerName}
              role={currentDialog.speakerTitle}
              size="lg"
            />

            <div className="flex-1 p-5 rounded-2xl bg-slate-950/90 border border-cyan-500/30 space-y-3 w-full">
              <div className="text-xs font-bold text-amber-300">
                {currentDialog.speakerName}
                {currentDialog.speakerTitle ? `（${currentDialog.speakerTitle}）` : ''}：
              </div>
              <p className="text-base md:text-lg text-white leading-relaxed font-medium">
                「{currentDialog.text}」
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                soundEngine.playSfx('select');
                if (dialogIdx + 1 < mission.briefing.length) {
                  setDialogIdx((d) => d + 1);
                } else {
                  setPhase('CHALLENGE');
                }
              }}
              className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-slate-950 font-black text-sm md:text-base shadow-lg cursor-pointer"
            >
              {dialogIdx + 1 < mission.briefing.length ? '下一句簡報' : '⚡ 開始執行任務！'}
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* PHASE 2: INTERACTIVE CHALLENGE */}
      {phase === 'CHALLENGE' && currentStep && (
        <div>
          {currentStep.kind === 'scratch-lab' ? (
            <ScratchLabPanel
              step={currentStep}
              onStepComplete={handleStepComplete}
              onMistake={handleRecordMistake}
              onUseHint={handleUseHint}
            />
          ) : (
            <CourtroomPanel
              step={currentStep}
              onStepComplete={handleStepComplete}
              onMistake={handleRecordMistake}
              onUseHint={handleUseHint}
              onOpenHandbook={onOpenHandbook}
            />
          )}
        </div>
      )}

      {/* PHASE 3: DEBRIEF & CLOUD UPLOAD */}
      {phase === 'DEBRIEF' && (
        <div
          data-augmented-ui="tl-clip br-clip border"
          className="cyber-panel p-6 md:p-8 space-y-6"
        >
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 border-b border-slate-800 pb-5">
            <div className="flex items-center gap-4">
              <CharacterPortrait
                characterId="commander_lin"
                expression="happy"
                name="林嵐 總指揮官"
                size="md"
              />
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                  MISSION ACCOMPLISHED // 任務結算報告
                </div>
                <h3 className="text-2xl font-black text-white mt-1">
                  {mission.id}《{mission.title}》執勤完成！
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  耗時：{formatTime(elapsedSec)} ｜ 失誤次數：{mistakeCount} 次 ｜ 使用提示：{hintsUsed} 次
                </p>
              </div>
            </div>

            <div className="text-center px-6 py-4 rounded-2xl bg-slate-950 border border-amber-400/50">
              <div className="flex justify-center gap-1 text-amber-400 mb-1">
                {Array.from({ length: 3 }, (_, i) => (
                  <Star
                    key={i}
                    className={`w-7 h-7 ${
                      i < finalStars ? 'fill-amber-400 drop-shadow' : 'text-slate-700'
                    }`}
                  />
                ))}
              </div>
              <div className="text-3xl font-black text-white">{finalScore} 分</div>
            </div>
          </div>

          {/* Textbook Key Review Card */}
          <div className="p-5 rounded-2xl bg-slate-950/90 border border-cyan-500/40 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h4 className="text-base font-extrabold text-cyan-300 flex items-center gap-2">
                <BookOpen className="w-5 h-5" />
                📖 課本重點復盤卡：{mission.review.coreTitle}
              </h4>
              <span className="px-2.5 py-0.5 rounded bg-cyan-500/20 text-cyan-200 text-xs font-bold">
                {mission.review.bookPages}
              </span>
            </div>

            <ul className="list-disc pl-5 space-y-1.5 text-xs md:text-sm text-slate-200 leading-relaxed">
              {mission.review.bulletPoints.map((pt, idx) => (
                <li key={idx}>{pt}</li>
              ))}
            </ul>

            {mission.review.keyTermHighlight && (
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs md:text-sm text-amber-200 font-bold">
                🔑 必考關鍵句：{mission.review.keyTermHighlight}
              </div>
            )}
          </div>

          {/* Wrong Tags Review */}
          {wrongTags.length > 0 && (
            <div className="p-4 rounded-2xl bg-rose-950/50 border border-rose-500/40 space-y-2">
              <div className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" />
                本關曾觸發之易錯觀念標籤（已同步記錄供複習參考）：
              </div>
              <div className="flex flex-wrap gap-2">
                {wrongTags.map((t) => (
                  <span
                    key={t}
                    className="px-3 py-1 rounded-full bg-rose-900/70 border border-rose-400/40 text-xs text-rose-100 font-bold"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Cloud Upload Status */}
          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs md:text-sm">
              <CloudUpload className="w-5 h-5 text-cyan-400 shrink-0" />
              {uploading ? (
                <span className="text-cyan-200">正在同步成績至 Google 試算表...</span>
              ) : uploadStatus ? (
                <span
                  className={
                    uploadStatus.synced ? 'text-emerald-300 font-bold' : 'text-amber-200'
                  }
                >
                  {uploadStatus.synced && <CheckCircle2 className="w-4 h-4 inline mr-1" />}
                  {uploadStatus.message}
                </span>
              ) : null}
            </div>

            {uploadStatus && uploadStatus.mode === 'QUEUED_OFFLINE' && (
              <button
                type="button"
                onClick={() =>
                  triggerScoreUpload(finalScore, finalStars, elapsedSec, wrongTags)
                }
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-black cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                重試上傳
              </button>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playSfx('confirm');
                onExitToHub();
              }}
              className="px-7 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 font-black text-sm md:text-base shadow-lg cursor-pointer"
            >
              返回特勤案件大廳繼續推進 ➔
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
