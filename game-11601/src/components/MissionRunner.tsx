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
  Gavel,
} from 'lucide-react';
import { MissionDefinition, StudentProfile } from '../types/game';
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
      // ignore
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
      {/* Warm Mahogany Courtroom Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#261c17] border-2 border-[#b8863b]/60 shadow-lg">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.playSfx('click');
              onExitToHub();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#3a2a20] hover:bg-[#4c372a] border border-[#b8863b]/50 text-xs font-bold text-amber-100 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            返回案件佈告欄
          </button>

          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/50 text-xs font-mono font-black">
                {mission.type === 'SIDE' ? `⭐ ${mission.id}` : `卷宗 ${mission.id}`}
              </span>
              <h2 className="text-sm md:text-base font-extrabold text-amber-50">{mission.title}</h2>
            </div>
            <div className="text-[11px] text-amber-200/75">
              📖 對應教材：{mission.bookPages}（單元 {mission.sectionCode}）
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {phase === 'CHALLENGE' && (
            <div className="flex items-center gap-1.5">
              {mission.steps.map((_, idx) => (
                <span
                  key={idx}
                  className={`px-2.5 py-1 rounded-lg text-xs font-black ${
                    idx === stepIdx
                      ? 'bg-amber-400 text-[#26180d]'
                      : idx < stepIdx
                      ? 'bg-emerald-800/70 text-emerald-100 border border-emerald-400/50'
                      : 'bg-[#1a130f] text-amber-200/50 border border-[#6e5025]/40'
                  }`}
                >
                  第 {idx + 1} 審
                </span>
              ))}
            </div>
          )}

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#18120f] border border-[#b8863b]/50 text-xs font-mono font-bold text-amber-300">
            <Clock className="w-3.5 h-3.5" />
            {formatTime(elapsedSec)}
          </div>
        </div>
      </header>

      {/* PHASE 1: ACE ATTORNEY STYLE PARCHMENT BRIEFING */}
      {phase === 'BRIEFING' && currentDialog && (
        <div className="cyber-panel p-6 md:p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-[#8c6732]/40 pb-3">
            <span className="text-xs font-extrabold tracking-wider text-amber-300 flex items-center gap-1.5">
              <Gavel className="w-4 h-4" />
              開庭前案情筆錄（{dialogIdx + 1} / {mission.briefing.length}）
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playSfx('switch');
                setPhase('CHALLENGE');
              }}
              className="text-xs font-bold text-amber-200/75 hover:text-amber-300 underline cursor-pointer"
            >
              略過筆錄直接開庭 ➔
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

            {/* Cream Parchment Dialogue Box */}
            <div className="flex-1 parchment-card p-5 md:p-6 space-y-2.5 w-full">
              <div className="inline-block px-3 py-0.5 rounded-md bg-[#3d2718] text-amber-200 text-xs font-extrabold">
                {currentDialog.speakerName}
                {currentDialog.speakerTitle ? ` ‧ ${currentDialog.speakerTitle}` : ''}
              </div>
              <p className="text-base md:text-lg text-[#26180d] leading-relaxed font-bold">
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
              className="game-btn-primary flex items-center gap-2 px-6 py-3 text-white font-black text-sm md:text-base cursor-pointer"
            >
              {dialogIdx + 1 < mission.briefing.length ? '下一頁筆錄' : '⚖️ 正式開庭調查！'}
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

      {/* PHASE 3: PARCHMENT CASE CLOSED REPORT */}
      {phase === 'DEBRIEF' && (
        <div className="cyber-panel p-6 md:p-8 space-y-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 border-b border-[#8c6732]/40 pb-5">
            <div className="flex items-center gap-4">
              <CharacterPortrait
                characterId="commander_lin"
                expression="happy"
                name="林嵐 審判長"
                size="md"
              />
              <div>
                <div className="text-xs font-extrabold tracking-widest text-amber-300">
                  CASE CLOSED // 結案判決報告書
                </div>
                <h3 className="text-2xl font-black text-amber-50 mt-1">
                  {mission.id}《{mission.title}》圓滿結案！
                </h3>
                <p className="text-xs text-amber-200/75 mt-1">
                  審理耗時：{formatTime(elapsedSec)} ｜ 舉證失誤：{mistakeCount} 次 ｜ 翻閱提示：{hintsUsed} 次
                </p>
              </div>
            </div>

            <div className="text-center px-6 py-4 rounded-2xl bg-[#18120f] border-2 border-amber-400">
              <div className="flex justify-center gap-1 text-amber-400 mb-1">
                {Array.from({ length: 3 }, (_, i) => (
                  <Star
                    key={i}
                    className={`w-7 h-7 ${
                      i < finalStars ? 'fill-amber-400 drop-shadow' : 'text-stone-700'
                    }`}
                  />
                ))}
              </div>
              <div className="text-3xl font-black text-amber-50">{finalScore} 分</div>
            </div>
          </div>

          {/* Warm Cream Parchment Textbook Review Card */}
          <div className="parchment-card p-5 md:p-6 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2 border-b border-[#d5b785] pb-2">
              <h4 className="text-base font-black text-[#2c1d10] flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-amber-800" />
                📖 課本判決要旨復盤：{mission.review.coreTitle}
              </h4>
              <span className="px-2.5 py-0.5 rounded bg-amber-800 text-amber-50 text-xs font-bold">
                {mission.review.bookPages}
              </span>
            </div>

            <ul className="list-disc pl-5 space-y-1.5 text-xs md:text-sm text-[#3b2818] font-medium leading-relaxed">
              {mission.review.bulletPoints.map((pt, idx) => (
                <li key={idx}>{pt}</li>
              ))}
            </ul>

            {mission.review.keyTermHighlight && (
              <div className="p-3 rounded-xl bg-amber-500/20 border border-amber-700/40 text-xs md:text-sm text-[#5c2d0c] font-black">
                🔑 必考關鍵判例：{mission.review.keyTermHighlight}
              </div>
            )}
          </div>

          {wrongTags.length > 0 && (
            <div className="p-4 rounded-2xl bg-rose-950/70 border border-rose-400/50 space-y-2">
              <div className="text-xs font-bold text-rose-200 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" />
                本案曾觸發之易混淆觀念（已記入卷宗供複習）：
              </div>
              <div className="flex flex-wrap gap-2">
                {wrongTags.map((t) => (
                  <span
                    key={t}
                    className="px-3 py-1 rounded-full bg-rose-900/80 border border-rose-300/40 text-xs text-rose-100 font-bold"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Cloud Upload Status */}
          <div className="p-4 rounded-2xl bg-[#1a1411] border border-[#8c6732]/50 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs md:text-sm">
              <CloudUpload className="w-5 h-5 text-amber-400 shrink-0" />
              {uploading ? (
                <span className="text-amber-200">正在歸檔成績至 Google 試算表...</span>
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
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-400 text-stone-950 text-xs font-black cursor-pointer"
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
              className="game-btn-primary px-7 py-3 text-white font-black text-sm md:text-base cursor-pointer"
            >
              返回案件佈告欄繼續辦案 ➔
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
