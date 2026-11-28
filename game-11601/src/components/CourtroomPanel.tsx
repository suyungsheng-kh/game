import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen,
  Gavel,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Send,
  ArrowUp,
  ArrowDown,
  ShieldCheck,
  MessageSquareWarning,
  Calculator,
  Sparkles,
} from 'lucide-react';
import {
  ChatInspectorStep,
  CourtVerdictStep,
  EmailComposerStep,
  ExpressionType,
  LegalCalcStep,
  MatrixSortStep,
  MissionStep,
  SequenceOrderStep,
} from '../types/game';
import { CharacterPortrait } from './CharacterPortrait';
import { soundEngine } from '../utils/sound';

interface CourtroomPanelProps {
  step: Exclude<MissionStep, { kind: 'scratch-lab' }>;
  onStepComplete: () => void;
  onMistake: (wrongTag: string) => void;
  onUseHint: () => void;
  onOpenHandbook: (tab?: string) => void;
}

export const CourtroomPanel: React.FC<CourtroomPanelProps> = ({
  step,
  onStepComplete,
  onMistake,
  onUseHint,
  onOpenHandbook,
}) => {
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  useEffect(() => {
    setShowHint(false);
    setFeedback(null);
  }, [step]);

  const handleToggleHint = () => {
    if (!showHint) {
      onUseHint();
      soundEngine.playSfx('clue');
    }
    setShowHint(true);
  };

  return (
    <div className="space-y-4">
      {/* Step Header Bar */}
      <div
        data-augmented-ui="tl-clip br-clip border"
        className="cyber-panel p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
      >
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <Gavel className="w-4 h-4" />
            特勤搜查庭 ＆ 倫理法規調解室
          </div>
          <h3 className="text-base md:text-lg font-extrabold text-white mt-0.5">{step.title}</h3>
          <p className="text-xs md:text-sm text-slate-300 mt-0.5">{step.instruction}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => {
              soundEngine.playSfx('open');
              onOpenHandbook('handbookTab' in step ? step.handbookTab : 'ethics');
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#3c291b] hover:bg-[#4e3523] border border-[#d49b3b] text-amber-100 text-xs font-bold transition cursor-pointer shadow"
          >
            <BookOpen className="w-4 h-4 text-amber-400" />
            📘 六法小本本
          </button>
          <button
            onClick={handleToggleHint}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-xs font-bold transition cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
            特勤提示
          </button>
        </div>
      </div>

      {/* Hint Banner */}
      <AnimatePresence>
        {showHint && 'hint' in step && step.hint && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="p-3.5 rounded-xl bg-amber-950/70 border border-amber-400/50 text-amber-100 text-xs md:text-sm flex items-start gap-2.5"
          >
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-amber-300">【長官搜查提示】：</span>
              {step.hint}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Feedback Banner */}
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

      {/* Dispatch Sub-Engine */}
      {step.kind === 'court-verdict' && (
        <CourtVerdictSubEngine
          step={step}
          onStepComplete={onStepComplete}
          onMistake={onMistake}
          setFeedback={setFeedback}
        />
      )}
      {step.kind === 'chat-inspector' && (
        <ChatInspectorSubEngine
          step={step}
          onStepComplete={onStepComplete}
          onMistake={onMistake}
          setFeedback={setFeedback}
        />
      )}
      {step.kind === 'email-composer' && (
        <EmailComposerSubEngine
          step={step}
          onStepComplete={onStepComplete}
          onMistake={onMistake}
          setFeedback={setFeedback}
        />
      )}
      {step.kind === 'matrix-sort' && (
        <MatrixSortSubEngine
          step={step}
          onStepComplete={onStepComplete}
          onMistake={onMistake}
          setFeedback={setFeedback}
        />
      )}
      {step.kind === 'sequence-order' && (
        <SequenceOrderSubEngine
          step={step}
          onStepComplete={onStepComplete}
          onMistake={onMistake}
          setFeedback={setFeedback}
        />
      )}
      {step.kind === 'legal-calc' && (
        <LegalCalcSubEngine
          step={step}
          onStepComplete={onStepComplete}
          onMistake={onMistake}
          setFeedback={setFeedback}
        />
      )}
    </div>
  );
};

/* ============================================================================
 * 1. COURT VERDICT SUB-ENGINE (Ace-Attorney / Papers, Please Style)
 * ============================================================================ */
const CourtVerdictSubEngine: React.FC<{
  step: CourtVerdictStep;
  onStepComplete: () => void;
  onMistake: (tag: string) => void;
  setFeedback: (f: { type: 'error' | 'success'; text: string } | null) => void;
}> = ({ step, onStepComplete, onMistake, setFeedback }) => {
  const [caseIdx, setCaseIdx] = useState(0);
  const [pickedStatementId, setPickedStatementId] = useState<string | null>(null);
  const [pickedEvidenceId, setPickedEvidenceId] = useState<string | null>(null);
  const [pickedSecondaryId, setPickedSecondaryId] = useState<string | null>(null);
  const [expression, setExpression] = useState<ExpressionType>('confident');
  const [stamped, setStamped] = useState(false);
  const [flashActive, setFlashActive] = useState(false);

  const currentCase = step.cases[caseIdx];

  useEffect(() => {
    setCaseIdx(0);
  }, [step]);

  useEffect(() => {
    if (!currentCase) return;
    setPickedStatementId(null);
    setPickedEvidenceId(null);
    setPickedSecondaryId(null);
    setExpression(currentCase.initialExpression);
    setStamped(false);
    setFeedback(null);
  }, [caseIdx, currentCase, setFeedback]);

  if (!currentCase) return null;

  const handleVerdict = () => {
    if (stamped) return;

    if (currentCase.requireStatementPick && !pickedStatementId) {
      soundEngine.playSfx('error');
      setFeedback({ type: 'error', text: '請先在上方證言框點選「有問題或違規的關鍵證言」！' });
      return;
    }

    if (!pickedEvidenceId) {
      soundEngine.playSfx('error');
      setFeedback({ type: 'error', text: '請從下方「證物／法條袋」選取對應的規範或法條再點擊舉證！' });
      return;
    }

    if (currentCase.secondaryQuestion && !pickedSecondaryId) {
      soundEngine.playSfx('error');
      setFeedback({ type: 'error', text: `請一併完成「${currentCase.secondaryQuestion.label}」判定！` });
      return;
    }

    const statementOk =
      !currentCase.requireStatementPick ||
      currentCase.statements.find((s) => s.id === pickedStatementId)?.isContradiction;
    const evidenceOk = pickedEvidenceId === currentCase.correctEvidenceId;
    const secondaryOk =
      !currentCase.secondaryQuestion ||
      pickedSecondaryId === currentCase.secondaryQuestion.correctOptionId;

    if (!statementOk || !evidenceOk || !secondaryOk) {
      soundEngine.playSfx('error');
      setExpression('confident');
      onMistake(currentCase.wrongTag);
      setFeedback({
        type: 'error',
        text: `舉證未命中要害！提示：${currentCase.hint}`,
      });
      return;
    }

    // Dramatic Ace-Attorney Objection Flash & Stamp!
    soundEngine.playObjectionSting();
    setFlashActive(true);
    setTimeout(() => setFlashActive(false), 320);
    setExpression(currentCase.stampTone === 'emerald' ? 'happy' : 'shocked');
    setStamped(true);
    setFeedback({
      type: 'success',
      text: `⚡ 舉證成立！${currentCase.rebuttalQuote}`,
    });
  };

  const handleNextCase = () => {
    soundEngine.playSfx('confirm');
    if (caseIdx + 1 < step.cases.length) {
      setCaseIdx((prev) => prev + 1);
    } else {
      onStepComplete();
    }
  };

  return (
    <div className="relative space-y-4">
      {flashActive && (
        <div className="fixed inset-0 z-40 bg-amber-200/40 pointer-events-none transition-opacity" />
      )}

      {/* Case Progress Pills */}
      {step.cases.length > 1 && (
        <div className="flex items-center gap-2 flex-wrap">
          {step.cases.map((c, idx) => (
            <span
              key={c.id}
              className={`px-3 py-1 rounded-full text-xs font-bold border ${
                idx === caseIdx
                  ? 'bg-amber-500 text-slate-950 border-amber-300 shadow'
                  : idx < caseIdx
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-900 text-slate-400 border-slate-700'
              }`}
            >
              {idx < caseIdx ? '✓ ' : ''}卷宗 {idx + 1}：{c.caseTitle}
            </span>
          ))}
        </div>
      )}

      {/* Witness Stand & Testimony Box */}
      <div
        data-augmented-ui="tl-clip br-clip border"
        className="cyber-panel p-5 relative overflow-hidden"
      >
        {/* Verdict Stamp Overlay */}
        {stamped && (
          <div
            className={`animate-stamp absolute top-4 right-5 z-20 px-4 py-2 rounded-lg border-4 font-black text-lg md:text-xl tracking-widest uppercase shadow-2xl ${
              currentCase.stampTone === 'emerald'
                ? 'border-emerald-400 text-emerald-300 bg-emerald-950/90'
                : currentCase.stampTone === 'amber'
                ? 'border-amber-400 text-amber-300 bg-amber-950/90'
                : 'border-rose-500 text-rose-300 bg-rose-950/90'
            }`}
          >
            【{currentCase.stampLabel}】
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-5 items-center md:items-start">
          <CharacterPortrait
            characterId={currentCase.suspectId}
            expression={expression}
            name={currentCase.suspectName}
            role={currentCase.suspectRole}
            size="lg"
          />

          <div className="flex-1 w-full space-y-3">
            <div className="inline-block px-3 py-1 rounded-md bg-[#3d291a] border border-[#c89646]/60 text-xs text-amber-200 font-bold">
              📂 案情摘要：{currentCase.sceneSummary}
            </div>

            <div className="parchment-card p-4 space-y-2">
              <div className="text-xs font-extrabold text-amber-900">
                {currentCase.requireStatementPick
                  ? '👇 請點擊下方證言筆錄中「違反規範或出現矛盾」的那句話：'
                  : '✒️ 當事人出庭證言筆錄：'}
              </div>
              {currentCase.statements.map((st) => {
                const selected = pickedStatementId === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={stamped || !currentCase.requireStatementPick}
                    onClick={() => {
                      soundEngine.playSfx('select');
                      setPickedStatementId(st.id);
                      if (st.isContradiction) setExpression('nervous');
                    }}
                    className={`w-full text-left p-3 rounded-xl border-2 text-sm font-bold transition ${
                      currentCase.requireStatementPick ? 'cursor-pointer' : 'cursor-default'
                    } ${
                      selected
                        ? 'bg-rose-100 border-rose-600 text-rose-950 shadow-md'
                        : 'bg-white/85 border-[#d5b785] text-[#2b1d10] hover:border-amber-600'
                    }`}
                  >
                    「{st.text}」
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Evidence & Statute Bag */}
      <div className="p-5 rounded-2xl bg-[#241b16] border-2 border-[#a87c3c]/50 space-y-4 shadow-lg">
        <div className="text-sm font-bold text-amber-200 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-amber-400" />
          {currentCase.promptQuestion}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {currentCase.evidenceOptions.map((ev) => {
            const active = pickedEvidenceId === ev.id;
            return (
              <button
                key={ev.id}
                type="button"
                disabled={stamped}
                onClick={() => {
                  soundEngine.playSfx('select');
                  setPickedEvidenceId(ev.id);
                  if (ev.id === currentCase.correctEvidenceId && expression === 'confident') {
                    setExpression('nervous');
                  }
                }}
                className={`text-left p-3.5 rounded-xl border-2 transition cursor-pointer ${
                  active
                    ? 'bg-[#3d291a] border-amber-400 text-amber-50 ring-2 ring-amber-400/35'
                    : 'bg-[#18120f] border-[#5c4322]/60 text-amber-100/85 hover:border-amber-500/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded bg-[#35261c] text-amber-300 font-mono text-xs font-bold">
                    {ev.code}
                  </span>
                  {ev.badge && (
                    <span className="text-[11px] text-amber-300 font-semibold">{ev.badge}</span>
                  )}
                </div>
                <div className="font-bold text-sm mt-1.5 text-amber-50">{ev.title}</div>
                <div className="text-xs text-amber-100/65 mt-0.5">{ev.summary}</div>
              </button>
            );
          })}
        </div>

        {/* Optional Secondary Judgment */}
        {currentCase.secondaryQuestion && (
          <div className="pt-3 border-t border-slate-800 space-y-2">
            <div className="text-xs md:text-sm font-bold text-amber-300">
              ⚖️ {currentCase.secondaryQuestion.label}
            </div>
            <div className="flex flex-wrap gap-2.5">
              {currentCase.secondaryQuestion.options.map((opt) => {
                const active = pickedSecondaryId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={stamped}
                    onClick={() => {
                      soundEngine.playSfx('select');
                      setPickedSecondaryId(opt.id);
                    }}
                    className={`px-4 py-2 rounded-xl border text-xs md:text-sm font-bold transition cursor-pointer ${
                      active
                        ? 'bg-amber-500 text-slate-950 border-amber-300 shadow'
                        : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-amber-400/50'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Action Button */}
        <div className="pt-2 flex justify-end">
          {!stamped ? (
            <button
              type="button"
              onClick={handleVerdict}
              className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-slate-950 font-black text-sm md:text-base shadow-lg shadow-rose-500/25 transition transform active:scale-95 cursor-pointer"
            >
              <Gavel className="w-5 h-5" />
              ⚡ 舉證判決！
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNextCase}
              className="flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm md:text-base shadow-lg shadow-emerald-500/25 transition cursor-pointer"
            >
              {caseIdx + 1 < step.cases.length ? '審理下一宗卷宗 ➔' : '完成搜查庭裁決 ➔'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. CHAT INSPECTOR SUB-ENGINE (Group Chat Netiquette & Phishing Audit)
 * ============================================================================ */
const ChatInspectorSubEngine: React.FC<{
  step: ChatInspectorStep;
  onStepComplete: () => void;
  onMistake: (tag: string) => void;
  setFeedback: (f: { type: 'error' | 'success'; text: string } | null) => void;
}> = ({ step, onStepComplete, onMistake, setFeedback }) => {
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [selectedFixes, setSelectedFixes] = useState<Record<string, string>>({});

  useEffect(() => {
    setFlaggedIds({});
    setSelectedFixes({});
  }, [step]);

  const toggleFlag = (msgId: string) => {
    soundEngine.playSfx('select');
    setFlaggedIds((prev) => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  const handleVerifyChat = () => {
    const violations = step.messages.filter((m) => m.isViolation);
    const nonViolationsFlagged = step.messages.filter((m) => !m.isViolation && flaggedIds[m.id]);
    const missedViolations = violations.filter((m) => !flaggedIds[m.id]);

    if (nonViolationsFlagged.length > 0 || missedViolations.length > 0) {
      soundEngine.playSfx('error');
      onMistake(step.wrongTag);
      setFeedback({
        type: 'error',
        text: `群組違規標記尚未精確（共有 ${violations.length} 則不當訊息需圈選，請勿誤標正常訊息）！`,
      });
      return;
    }

    for (const v of violations) {
      if (v.fixOptions && v.correctFixId && selectedFixes[v.id] !== v.correctFixId) {
        soundEngine.playSfx('error');
        onMistake(step.wrongTag);
        setFeedback({
          type: 'error',
          text: `請為「${v.sender}」的違規發言選出符合網路禮儀的正確修正方式！`,
        });
        return;
      }
    }

    soundEngine.playObjectionSting();
    setFeedback({
      type: 'success',
      text: '調解成功！你已精準攔截所有違反網路禮儀與資安原則的群組訊息！',
    });
    setTimeout(onStepComplete, 700);
  };

  return (
    <div className="p-5 rounded-2xl bg-slate-900/95 border border-slate-700 space-y-4">
      <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-slate-950 border border-cyan-500/30">
        <div className="flex items-center gap-2 text-sm font-bold text-cyan-300">
          <MessageSquareWarning className="w-4 h-4" />
          💬 {step.roomTitle}
        </div>
        <span className="text-xs text-slate-400">點擊可疑／無禮對話泡泡進行標記並選擇修正作法</span>
      </div>

      <div className="space-y-3">
        {step.messages.map((msg) => {
          const isFlagged = !!flaggedIds[msg.id];
          return (
            <div
              key={msg.id}
              className={`p-3.5 rounded-2xl border transition ${
                isFlagged
                  ? 'bg-rose-950/45 border-rose-500/70'
                  : 'bg-slate-950/75 border-slate-800 hover:border-slate-600'
              }`}
            >
              <div className="flex items-start gap-3">
                <CharacterPortrait characterId={msg.avatarId} expression={isFlagged ? 'nervous' : 'confident'} size="sm" />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-300">
                      {msg.sender} <span className="text-slate-500 font-normal ml-1">{msg.time}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleFlag(msg.id)}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                        isFlagged
                          ? 'bg-rose-500 text-white shadow'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {isFlagged ? '🚩 已標記違規' : '圈選違規'}
                    </button>
                  </div>
                  <p className="text-sm text-white mt-1.5 bg-slate-900/90 p-2.5 rounded-xl border border-slate-800">
                    {msg.content}
                  </p>

                  {isFlagged && msg.fixOptions && (
                    <div className="mt-3 pl-2 border-l-2 border-amber-400 space-y-1.5">
                      <div className="text-xs font-bold text-amber-300">
                        🔧 選擇正確的網路禮儀修正作法：
                      </div>
                      <div className="grid grid-cols-1 gap-1.5">
                        {msg.fixOptions.map((fo) => (
                          <button
                            key={fo.id}
                            type="button"
                            onClick={() => {
                              soundEngine.playSfx('click');
                              setSelectedFixes((prev) => ({ ...prev, [msg.id]: fo.id }));
                            }}
                            className={`text-left px-3 py-2 rounded-lg text-xs border transition cursor-pointer ${
                              selectedFixes[msg.id] === fo.id
                                ? 'bg-amber-500/25 border-amber-400 text-amber-100 font-bold'
                                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                            }`}
                          >
                            {fo.text}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={handleVerifyChat}
          className="px-6 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-sm shadow-lg shadow-cyan-500/25 transition cursor-pointer"
        >
          送出群組調解報告 ➔
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. EMAIL COMPOSER SUB-ENGINE (Formal Netiquette Email Builder)
 * ============================================================================ */
const EmailComposerSubEngine: React.FC<{
  step: EmailComposerStep;
  onStepComplete: () => void;
  onMistake: (tag: string) => void;
  setFeedback: (f: { type: 'error' | 'success'; text: string } | null) => void;
}> = ({ step, onStepComplete, onMistake, setFeedback }) => {
  const [subjectId, setSubjectId] = useState('');
  const [bodyId, setBodyId] = useState('');
  const [sigId, setSigId] = useState('');
  const [checkedBeforeSend, setCheckedBeforeSend] = useState(false);

  useEffect(() => {
    setSubjectId('');
    setBodyId('');
    setSigId('');
    setCheckedBeforeSend(false);
  }, [step]);

  const handleSend = () => {
    const subOk = step.subjectOptions.find((o) => o.id === subjectId)?.isCorrect;
    const bodyOk = step.bodyOptions.find((o) => o.id === bodyId)?.isCorrect;
    const sigOk = step.signatureOptions.find((o) => o.id === sigId)?.isCorrect;
    const checkOk = !step.requirePreSendCheck || checkedBeforeSend;

    if (!subOk || !bodyOk || !sigOk || !checkOk) {
      soundEngine.playSfx('error');
      onMistake(step.wrongTag);
      const missing: string[] = [];
      if (!subOk) missing.push('明確的郵件主旨');
      if (!bodyOk) missing.push('清楚簡潔且有禮貌的內文');
      if (!sigOk) missing.push('結尾務必署名');
      if (!checkOk) missing.push('寄出前勾選檢查確認');
      setFeedback({
        type: 'error',
        text: `正式書信格式尚有缺失：請確認【${missing.join('、')}】！`,
      });
      return;
    }

    soundEngine.playSfx('confirm');
    setFeedback({
      type: 'success',
      text: '✉️ 正式郵件格式完全正確！主旨明確、用詞得體且完整署名！',
    });
    setTimeout(onStepComplete, 700);
  };

  return (
    <div className="p-5 rounded-2xl bg-slate-900/95 border border-cyan-500/30 space-y-4">
      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-cyan-200">
        📌 情境任務：{step.scenarioContext}
      </div>

      <div className="space-y-3 bg-slate-950/90 p-4 rounded-xl border border-slate-800">
        <div className="text-xs text-slate-400 border-b border-slate-800 pb-2">
          <strong>收件者：</strong> <span className="text-slate-200 font-mono">{step.recipientDisplay}</span>
        </div>

        {/* Subject */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-amber-300">① 選擇郵件「主旨（Subject）」：</label>
          <div className="grid grid-cols-1 gap-1.5">
            {step.subjectOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  soundEngine.playSfx('select');
                  setSubjectId(opt.id);
                }}
                className={`text-left px-3 py-2 rounded-lg border text-xs md:text-sm transition cursor-pointer ${
                  subjectId === opt.id
                    ? 'bg-cyan-500/20 border-cyan-400 text-white font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                {opt.text}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="space-y-1.5 pt-2">
          <label className="text-xs font-bold text-amber-300">② 選擇郵件「正文內容」：</label>
          <div className="grid grid-cols-1 gap-1.5">
            {step.bodyOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  soundEngine.playSfx('select');
                  setBodyId(opt.id);
                }}
                className={`text-left px-3 py-2 rounded-lg border text-xs md:text-sm transition cursor-pointer ${
                  bodyId === opt.id
                    ? 'bg-cyan-500/20 border-cyan-400 text-white font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                {opt.text}
              </button>
            ))}
          </div>
        </div>

        {/* Signature */}
        <div className="space-y-1.5 pt-2">
          <label className="text-xs font-bold text-amber-300">③ 選擇郵件「結尾署名」：</label>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {step.signatureOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  soundEngine.playSfx('select');
                  setSigId(opt.id);
                }}
                className={`text-left px-3 py-2 rounded-lg border text-xs transition cursor-pointer ${
                  sigId === opt.id
                    ? 'bg-cyan-500/20 border-cyan-400 text-white font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                {opt.text}
              </button>
            ))}
          </div>
        </div>

        {step.requirePreSendCheck && (
          <label className="flex items-center gap-2.5 pt-3 text-xs md:text-sm text-emerald-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={checkedBeforeSend}
              onChange={(e) => {
                soundEngine.playSfx('click');
                setCheckedBeforeSend(e.target.checked);
              }}
              className="w-4 h-4 accent-emerald-400 rounded"
            />
            按下「傳送」鍵前，我已再次檢查主旨、用字遣詞與署名確認無誤！
          </label>
        )}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSend}
          className="flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm shadow-lg shadow-emerald-500/25 transition cursor-pointer"
        >
          <Send className="w-4 h-4" />
          正式傳送信件
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. MATRIX SORT SUB-ENGINE (Tactical Classification Chambers)
 * ============================================================================ */
const MatrixSortSubEngine: React.FC<{
  step: MatrixSortStep;
  onStepComplete: () => void;
  onMistake: (tag: string) => void;
  setFeedback: (f: { type: 'error' | 'success'; text: string } | null) => void;
}> = ({ step, onStepComplete, onMistake, setFeedback }) => {
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [wrongCardIds, setWrongCardIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setAssignments({});
    setWrongCardIds({});
    setSelectedCardId(step.cards[0]?.id ?? null);
  }, [step]);

  const unassignedCards = step.cards.filter((c) => !assignments[c.id]);

  const assignToCategory = (categoryId: string) => {
    const targetCardId = selectedCardId || unassignedCards[0]?.id;
    if (!targetCardId) return;
    soundEngine.playSfx('pop');
    const next = { ...assignments, [targetCardId]: categoryId };
    setAssignments(next);
    setWrongCardIds((prev) => ({ ...prev, [targetCardId]: false }));

    const nextUnassigned = step.cards.find((c) => c.id !== targetCardId && !next[c.id]);
    setSelectedCardId(nextUnassigned ? nextUnassigned.id : null);
  };

  const unassignCard = (cardId: string) => {
    soundEngine.playSfx('click');
    const copy = { ...assignments };
    delete copy[cardId];
    setAssignments(copy);
    setSelectedCardId(cardId);
  };

  const handleVerify = () => {
    if (Object.keys(assignments).length < step.cards.length) {
      soundEngine.playSfx('error');
      setFeedback({ type: 'error', text: '還有未分類的案件卡！請先將所有卡片放入下方對應閘門。' });
      return;
    }

    const wrongs: Record<string, boolean> = {};
    let wrongCount = 0;
    step.cards.forEach((c) => {
      if (assignments[c.id] !== c.correctCategoryId) {
        wrongs[c.id] = true;
        wrongCount++;
      }
    });

    if (wrongCount > 0) {
      soundEngine.playSfx('error');
      setWrongCardIds(wrongs);
      onMistake(step.wrongTag);
      setFeedback({
        type: 'error',
        text: `有 ${wrongCount} 張卡片分類有誤（已標紅框），點擊該卡片即可取回重新歸類！提示：${step.hint}`,
      });
      return;
    }

    soundEngine.playObjectionSting();
    setFeedback({ type: 'success', text: '⚡ 全數精準歸類！特勤分流閘門驗證通過！' });
    setTimeout(onStepComplete, 700);
  };

  return (
    <div className="space-y-4">
      {/* Card Pool */}
      <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-700 space-y-2.5">
        <div className="text-xs font-bold text-cyan-300">
          📦 待分流案件／技術卡（先點選卡片，再點擊下方對應分類艙）：
        </div>
        {unassignedCards.length === 0 ? (
          <div className="text-xs text-emerald-300 py-2">
            ✓ 所有卡片皆已放入分類艙，請點擊右下角「啟動分流驗證」！
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {unassignedCards.map((card) => {
              const active = selectedCardId === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playSfx('select');
                    setSelectedCardId(card.id);
                  }}
                  className={`text-left px-3.5 py-2.5 rounded-xl border text-xs md:text-sm transition cursor-pointer ${
                    active
                      ? 'bg-amber-500/25 border-amber-400 text-white ring-2 ring-amber-400/40 font-bold'
                      : 'bg-slate-950 border-slate-700 text-slate-200 hover:border-cyan-400/50'
                  }`}
                >
                  <div>{card.label}</div>
                  {card.detail && <div className="text-[11px] text-slate-400 mt-0.5">{card.detail}</div>}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Category Chambers */}
      <div
        className={`grid grid-cols-1 ${
          step.categories.length === 2
            ? 'md:grid-cols-2'
            : step.categories.length === 3
            ? 'md:grid-cols-3'
            : 'md:grid-cols-2 lg:grid-cols-4'
        } gap-3`}
      >
        {step.categories.map((cat) => {
          const assignedHere = step.cards.filter((c) => assignments[c.id] === cat.id);
          return (
            <div
              key={cat.id}
              onClick={() => assignToCategory(cat.id)}
              className="p-4 rounded-2xl bg-slate-950/90 border-2 border-dashed border-cyan-500/35 hover:border-amber-400/70 transition flex flex-col justify-between min-h-[165px] cursor-pointer"
            >
              <div>
                <div className="text-sm font-extrabold text-white">{cat.title}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{cat.subtitle}</div>

                <div className="mt-3 space-y-1.5">
                  {assignedHere.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        unassignCard(c.id);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs border transition cursor-pointer ${
                        wrongCardIds[c.id]
                          ? 'bg-rose-950 border-rose-500 text-rose-200 font-bold animate-pulse'
                          : 'bg-slate-800/90 border-cyan-500/30 text-cyan-100 hover:bg-slate-700'
                      }`}
                    >
                      {wrongCardIds[c.id] ? '❌ ' : '• '}
                      {c.label}
                      <span className="float-right text-[10px] text-slate-400">點擊取回</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 pt-2 border-t border-slate-800/80 text-[11px] text-cyan-300/80 text-center">
                {selectedCardId ? '👇 點此艙門放入選取卡片' : `已放入 ${assignedHere.length} 項`}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleVerify}
          className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-slate-950 font-black text-sm shadow-lg shadow-cyan-500/25 transition cursor-pointer"
        >
          ⚡ 啟動分流閘門驗證
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * 5. SEQUENCE ORDER SUB-ENGINE (Step Ordering + Follow-up Quiz)
 * ============================================================================ */
const SequenceOrderSubEngine: React.FC<{
  step: SequenceOrderStep;
  onStepComplete: () => void;
  onMistake: (tag: string) => void;
  setFeedback: (f: { type: 'error' | 'success'; text: string } | null) => void;
}> = ({ step, onStepComplete, onMistake, setFeedback }) => {
  const [ordered, setOrdered] = useState(step.items);
  const [quizPick, setQuizPick] = useState<string>('');

  useEffect(() => {
    setOrdered([...step.items]);
    setQuizPick('');
  }, [step]);

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= ordered.length) return;
    soundEngine.playSfx('switch');
    const next = [...ordered];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    setOrdered(next);
  };

  const handleVerify = () => {
    const orderOk = ordered.every((item, idx) => item.correctOrder === idx + 1);
    const quizOk = !step.followUpQuiz || quizPick === step.followUpQuiz.correctId;

    if (!orderOk || !quizOk) {
      soundEngine.playSfx('error');
      onMistake(step.wrongTag);
      setFeedback({
        type: 'error',
        text: !orderOk
          ? `步驟順序尚未正確！提示：${step.hint}`
          : '上方順序正確，請一併選對下方延伸確認題！',
      });
      return;
    }

    soundEngine.playObjectionSting();
    setFeedback({ type: 'success', text: '✨ 演算與程序鏈路完全正確！' });
    setTimeout(onStepComplete, 700);
  };

  return (
    <div className="p-5 rounded-2xl bg-slate-900/95 border border-slate-700 space-y-4">
      <div className="p-3 rounded-xl bg-slate-950 border border-cyan-500/30 text-xs text-cyan-200">
        🔬 {step.contextBanner}
      </div>

      <div className="space-y-2">
        {ordered.map((item, idx) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800"
          >
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-cyan-300 font-mono text-xs font-bold flex items-center justify-center">
                {idx + 1}
              </span>
              <div>
                <div className="text-sm font-bold text-white">{item.label}</div>
                {item.sublabel && <div className="text-xs text-slate-400">{item.sublabel}</div>}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => moveItem(idx, -1)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-slate-200 cursor-pointer"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={idx === ordered.length - 1}
                onClick={() => moveItem(idx, 1)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-slate-200 cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {step.followUpQuiz && (
        <div className="pt-3 border-t border-slate-800 space-y-2">
          <div className="text-xs md:text-sm font-bold text-amber-300">
            🎯 {step.followUpQuiz.question}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {step.followUpQuiz.options.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  soundEngine.playSfx('select');
                  setQuizPick(o.id);
                }}
                className={`text-left p-3 rounded-xl border text-xs md:text-sm transition cursor-pointer ${
                  quizPick === o.id
                    ? 'bg-amber-500/25 border-amber-400 text-white font-bold'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                {o.text}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleVerify}
          className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm shadow-lg transition cursor-pointer"
        >
          確認程序排序 ➔
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * 6. LEGAL CALCULATOR SUB-ENGINE (S05 Fines, Imprisonment & Class Action)
 * ============================================================================ */
const LegalCalcSubEngine: React.FC<{
  step: LegalCalcStep;
  onStepComplete: () => void;
  onMistake: (tag: string) => void;
  setFeedback: (f: { type: 'error' | 'success'; text: string } | null) => void;
}> = ({ step, onStepComplete, onMistake, setFeedback }) => {
  const [picks, setPicks] = useState<Record<string, string>>({});

  useEffect(() => {
    setPicks({});
  }, [step]);

  const handleVerify = () => {
    if (Object.keys(picks).length < step.problems.length) {
      soundEngine.playSfx('error');
      setFeedback({ type: 'error', text: '請完成所有法學精算題的選擇後再送出審核！' });
      return;
    }

    const wrongProb = step.problems.find((p) => picks[p.id] !== p.correctOptionId);
    if (wrongProb) {
      soundEngine.playSfx('error');
      onMistake(step.wrongTag);
      setFeedback({
        type: 'error',
        text: `「${wrongProb.badge}」計算有誤！解析提示：${wrongProb.explanation}`,
      });
      return;
    }

    soundEngine.playObjectionSting();
    setFeedback({ type: 'success', text: '⚖️ 法學精算全數正確！你已完全掌握易科／併科與團訟上限！' });
    setTimeout(onStepComplete, 700);
  };

  return (
    <div className="space-y-4">
      {step.problems.map((prob) => (
        <div
          key={prob.id}
          className="p-4 rounded-2xl bg-slate-900/95 border border-slate-700 space-y-3"
        >
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-bold flex items-center gap-1.5">
              <Calculator className="w-3.5 h-3.5" />
              {prob.badge}
            </span>
            <span className="text-xs font-mono text-cyan-300">{prob.formulaHint}</span>
          </div>
          <p className="text-sm text-white font-medium">{prob.scenario}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {prob.options.map((opt) => {
              const active = picks[prob.id] === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playSfx('select');
                    setPicks((prev) => ({ ...prev, [prob.id]: opt.id }));
                  }}
                  className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                    active
                      ? 'bg-cyan-500/25 border-cyan-400 text-white ring-2 ring-cyan-400/30'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="text-sm font-bold">{opt.label}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{opt.detail}</div>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleVerify}
          className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm shadow-lg transition cursor-pointer"
        >
          ⚖️ 送出法學精算判決
        </button>
      </div>
    </div>
  );
};
