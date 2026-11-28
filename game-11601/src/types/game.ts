export type MissionType = 'MAIN' | 'SIDE';

export type ChapterId = 'L01' | 'L02' | 'L03' | 'FINAL';

export type ExpressionType = 'serious' | 'confident' | 'nervous' | 'shocked' | 'happy';

export type CharacterId =
  | 'commander_lin'
  | 'admin_chen'
  | 'student_boy'
  | 'liru'
  | 'dazhi'
  | 'xiaobo'
  | 'aqiang'
  | 'xiaomei'
  | 'xiaohua'
  | 'lingling'
  | 'toby'
  | 'hacker_zero'
  | 'judge_ai'
  | 'coach_wu';

export interface StudentProfile {
  classId: string;
  seatNo: number;
  studentName: string;
  passcode?: string;
}

export interface TeacherConfig {
  maxMainUnlocked: number;
  enableSideQuests: boolean;
  freePlayDemo?: boolean;
}

export interface MissionRecord {
  score: number;
  stars: number;
  completedAt: string;
}

export interface ScoreSubmissionPayload {
  action: 'submitScore';
  semester: '11501';
  classId: string;
  seatNo: number;
  studentName: string;
  missionId: string;
  missionType: MissionType;
  score: number;
  stars: number;
  durationSec: number;
  wrongTags: string[];
}

export interface DialogLine {
  speakerId: CharacterId;
  speakerName: string;
  speakerTitle?: string;
  expression: ExpressionType;
  text: string;
}

/* ==================== COURTROOM & INVESTIGATION STEP TYPES ==================== */

export interface EvidenceOption {
  id: string;
  code: string;
  title: string;
  summary: string;
  badge?: string;
}

export interface CourtCaseItem {
  id: string;
  caseTitle: string;
  suspectId: CharacterId;
  suspectName: string;
  suspectRole: string;
  initialExpression: ExpressionType;
  sceneSummary: string;
  statements: {
    id: string;
    text: string;
    isContradiction?: boolean;
  }[];
  requireStatementPick?: boolean;
  promptQuestion: string;
  evidenceOptions: EvidenceOption[];
  correctEvidenceId: string;
  secondaryQuestion?: {
    label: string;
    options: { id: string; label: string }[];
    correctOptionId: string;
  };
  stampLabel: string;
  stampTone: 'crimson' | 'emerald' | 'amber';
  wrongTag: string;
  hint: string;
  rebuttalQuote: string;
}

export interface CourtVerdictStep {
  kind: 'court-verdict';
  title: string;
  instruction: string;
  handbookTab?: string;
  cases: CourtCaseItem[];
}

export interface ChatMessageItem {
  id: string;
  sender: string;
  avatarId: CharacterId;
  time: string;
  content: string;
  isViolation: boolean;
  violationType?: string;
  fixOptions?: { id: string; text: string }[];
  correctFixId?: string;
}

export interface ChatInspectorStep {
  kind: 'chat-inspector';
  title: string;
  instruction: string;
  roomTitle: string;
  messages: ChatMessageItem[];
  wrongTag: string;
  hint: string;
}

export interface EmailComposerStep {
  kind: 'email-composer';
  title: string;
  instruction: string;
  scenarioContext: string;
  recipientDisplay: string;
  subjectOptions: { id: string; text: string; isCorrect: boolean }[];
  bodyOptions: { id: string; text: string; isCorrect: boolean }[];
  signatureOptions: { id: string; text: string; isCorrect: boolean }[];
  requirePreSendCheck: boolean;
  wrongTag: string;
  hint: string;
}

export interface MatrixCategory {
  id: string;
  title: string;
  subtitle: string;
  accent: 'cyan' | 'amber' | 'emerald' | 'rose' | 'violet';
}

export interface MatrixCard {
  id: string;
  label: string;
  detail?: string;
  correctCategoryId: string;
}

export interface MatrixSortStep {
  kind: 'matrix-sort';
  title: string;
  instruction: string;
  handbookTab?: string;
  categories: MatrixCategory[];
  cards: MatrixCard[];
  wrongTag: string;
  hint: string;
}

export interface SequenceOrderStep {
  kind: 'sequence-order';
  title: string;
  instruction: string;
  contextBanner: string;
  items: {
    id: string;
    correctOrder: number;
    label: string;
    sublabel?: string;
  }[];
  followUpQuiz?: {
    question: string;
    options: { id: string; text: string }[];
    correctId: string;
  };
  wrongTag: string;
  hint: string;
}

export interface LegalCalcProblem {
  id: string;
  badge: string;
  scenario: string;
  formulaHint: string;
  options: { id: string; label: string; detail: string }[];
  correctOptionId: string;
  explanation: string;
}

export interface LegalCalcStep {
  kind: 'legal-calc';
  title: string;
  instruction: string;
  handbookTab?: string;
  problems: LegalCalcProblem[];
  wrongTag: string;
  hint: string;
}

/* ==================== SCRATCH 3.0 & LAB STEP TYPES ==================== */

export type ScratchCategory =
  | 'event'
  | 'control'
  | 'motion'
  | 'looks'
  | 'sound'
  | 'pen'
  | 'sensing'
  | 'operator'
  | 'variable'
  | 'list'
  | 'appinv';

export interface ScratchBlockLine {
  id: string;
  category: ScratchCategory;
  indent: number;
  isHat?: boolean;
  /** Segments: plain string or `{ slotId: string }` placeholder */
  segments: (string | { slotId: string })[];
}

export interface ScratchSlotSpec {
  slotId: string;
  placeholder: string;
  correctValue: string;
  /** Optional alternate valid answers (e.g. equivalent expressions) */
  acceptedValues?: string[];
}

export type LabVisualType =
  | 'locker-array'
  | 'list-ops'
  | 'twinkle-music'
  | 'grade-calc'
  | 'lottery-draw'
  | 'var-scope'
  | 'tank-patrol'
  | 'tank-battle'
  | 'cat-clones'
  | 'ants-cheese'
  | 'piano-white'
  | 'piano-black'
  | 'poker-shuffle'
  | 'hurdles-scroll'
  | 'appinv-tinydb'
  | 'cyber-firewall';

export interface ScratchLabStep {
  kind: 'scratch-lab';
  title: string;
  instruction: string;
  visualType: LabVisualType;
  spriteBadge: string;
  /** Optional interactive stage pre-task before or alongside block assembly */
  requireInteractiveGoal?: boolean;
  interactiveGoalLabel?: string;
  blocks: ScratchBlockLine[];
  slots: ScratchSlotSpec[];
  wordBank: string[];
  wrongTag: string;
  hint: string;
  successRunMessage: string;
}

export type MissionStep =
  | CourtVerdictStep
  | ChatInspectorStep
  | EmailComposerStep
  | MatrixSortStep
  | SequenceOrderStep
  | LegalCalcStep
  | ScratchLabStep;

export interface TextbookReviewCard {
  bookPages: string;
  coreTitle: string;
  bulletPoints: string[];
  keyTermHighlight?: string;
}

export interface MissionDefinition {
  id: string;
  type: MissionType;
  chapter: ChapterId;
  sectionCode: string;
  title: string;
  subtitle: string;
  bookPages: string;
  estimatedMinutes: number;
  /** For side quests: unlocked after completing this main mission ID (never blocks main!) */
  unlockAfterMainId?: string;
  panelMode: 'COURTROOM' | 'SCRATCH_LAB' | 'HYBRID_BOSS';
  briefing: DialogLine[];
  steps: MissionStep[];
  review: TextbookReviewCard;
}
