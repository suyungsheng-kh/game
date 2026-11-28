import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createAvatar } from '@dicebear/core';
import { adventurer } from '@dicebear/collection';
import {
  Scale,
  Play,
  Zap,
  BookOpen,
  Settings,
  Volume2,
  VolumeX,
  Gavel,
  Cpu,
  Shield,
  KeyRound,
  X,
  ChevronRight,
  Stamp,
} from 'lucide-react';
import { StudentProfile } from '../types/game';
import { CharacterPortrait } from './CharacterPortrait';
import { getConfiguredGasUrl } from '../services/gasApi';
import { soundEngine } from '../utils/sound';

interface LoginScreenProps {
  initialProfile: StudentProfile | null;
  onLogin: (profile: StudentProfile) => Promise<void>;
  loading: boolean;
  errorMsg: string;
  onOpenSettings: () => void;
  onOpenHandbook: (tab?: string) => void;
  muted: boolean;
  onToggleMute: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  initialProfile,
  onLogin,
  loading,
  errorMsg,
  onOpenSettings,
  onOpenHandbook,
  muted,
  onToggleMute,
}) => {
  const [idTerminalOpen, setIdTerminalOpen] = useState(Boolean(errorMsg));
  const [classId, setClassId] = useState(initialProfile?.classId || '801');
  const [seatNo, setSeatNo] = useState(String(initialProfile?.seatNo || 12));
  const [studentName, setStudentName] = useState(initialProfile?.studentName || '');
  const [passcode, setPasscode] = useState(initialProfile?.passcode || '');
  const [localErr, setLocalErr] = useState('');

  const hasCloudUrl = !!getConfiguredGasUrl();

  const agentAvatarUri = useMemo(() => {
    const seed = `Agent_${classId}_${seatNo}_${studentName || 'Recruit'}`;
    return createAvatar(adventurer, {
      seed,
      size: 140,
      skinColor: ['f2d3b1', 'ecad80'],
    }).toDataUri();
  }, [classId, seatNo, studentName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalErr('');
    const trimmedClass = classId.trim();
    const trimmedName = studentName.trim();
    const parsedSeat = parseInt(seatNo, 10);

    if (!trimmedClass) {
      soundEngine.playSfx('error');
      setLocalErr('請填寫班級代號（例如 801）！');
      return;
    }
    if (isNaN(parsedSeat) || parsedSeat < 1 || parsedSeat > 45) {
      soundEngine.playSfx('error');
      setLocalErr('座號請填寫 1 ～ 45 之間的數字！');
      return;
    }
    if (!trimmedName) {
      soundEngine.playSfx('error');
      setLocalErr('請簽署搜查官真實姓名！');
      return;
    }

    soundEngine.playObjectionSting();
    await onLogin({
      classId: trimmedClass,
      seatNo: parsedSeat,
      studentName: trimmedName,
      passcode: passcode.trim(),
    });
  };

  const handleQuickDemo = async () => {
    soundEngine.playObjectionSting();
    await onLogin({
      classId: '801',
      seatNo: 12,
      studentName: '王小明（見習搜查官）',
      passcode: '',
    });
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden flex flex-col justify-between select-none bg-gradient-to-b from-[#1e2538] via-[#231d24] to-[#1a1412]">
      {/* Warm Courtroom Checkered Marble Floor & Golden Spotlight */}
      <div className="courtroom-marble-floor" />
      <div className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[520px] rounded-full bg-amber-500/15 blur-3xl" />

      {/* Decorative Watermark Scales of Justice */}
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.05] text-amber-300">
        <Scale className="w-[460px] h-[460px]" />
      </div>

      {/* 1. Top Mahogany & Brass Courtroom Header */}
      <header className="relative z-20 w-full px-4 md:px-8 py-3 border-b-2 border-[#b8863b]/60 bg-[#241a15]/90 backdrop-blur-md flex items-center justify-between shadow-lg">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-extrabold tracking-wide">
            <Gavel className="w-3.5 h-3.5 text-amber-400" />
            特別搜查庭開庭準備中
          </div>
          <span className="hidden sm:inline text-xs font-semibold tracking-wider text-amber-100/80">
            11601 號卷宗 ‧ 資訊倫理 × 程式機關 × 法規審判
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
              hasCloudUrl
                ? 'bg-emerald-900/60 text-emerald-200 border-emerald-400/50'
                : 'bg-amber-900/50 text-amber-200 border-amber-400/50'
            }`}
          >
            {hasCloudUrl ? '🟢 雲端卷宗室已連線' : '📜 本機展示卷宗模式'}
          </span>

          <button
            type="button"
            onClick={onToggleMute}
            className="p-2 rounded-lg bg-[#35261e] hover:bg-[#463228] border border-[#b8863b]/50 text-amber-200 transition cursor-pointer"
            title={muted ? '開啟音效' : '關閉音效'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playSfx('click');
              onOpenSettings();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#35261e] hover:bg-[#463228] border border-[#b8863b]/60 text-xs font-bold text-amber-100 transition cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-amber-400" />
            教師書記設定
          </button>
        </div>
      </header>

      {/* 2. Center Widescreen Courtroom & Detective Dossier Stage */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-5 flex flex-col lg:flex-row items-center justify-center gap-8 lg:gap-12">
        {/* LEFT: Walnut Witness Stand & Case Evidence Diorama */}
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          className="relative w-full max-w-md lg:max-w-lg"
        >
          <div className="cyber-panel p-5 md:p-6 relative overflow-hidden">
            {/* Brass Plaque */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-[11px] font-bold text-amber-200">
              <Stamp className="w-3.5 h-3.5 text-amber-400" />
              全學期 20 宗主線懸案 ＋ 6 宗榮譽特別卷
            </div>

            {/* Floating Case Evidence Props (Playing Card & Tanks) */}
            <img
              src="./assets/cards/cardSpadesA.png"
              alt="撲克證物"
              className="w-12 h-16 object-contain absolute top-8 right-5 rotate-12 drop-shadow-xl animate-float-slow pointer-events-none"
            />
            <img
              src="./assets/tanks/tank_blue.png"
              alt="藍方戰車"
              className="w-11 h-11 object-contain absolute bottom-20 left-5 -rotate-12 drop-shadow-lg pointer-events-none"
            />
            <img
              src="./assets/tanks/tank_red.png"
              alt="紅方戰車"
              className="w-11 h-11 object-contain absolute bottom-20 right-6 rotate-[160deg] drop-shadow-lg pointer-events-none"
            />

            {/* Courtroom Cast Ensemble on Warm Cream Portrait Frames */}
            <div className="pt-6 pb-4 flex items-end justify-center gap-3 md:gap-5">
              <div className="scale-90 -rotate-2">
                <CharacterPortrait
                  characterId="admin_chen"
                  expression="happy"
                  name="陳老師"
                  role="機關鑑定顧問"
                  size="md"
                />
              </div>

              <div className="z-10 scale-105">
                <CharacterPortrait
                  characterId="commander_lin"
                  expression="confident"
                  name="林嵐 審判長"
                  role="特勤搜查局總指揮"
                  size="lg"
                />
              </div>

              <div className="scale-90 rotate-2">
                <CharacterPortrait
                  characterId="aqiang"
                  expression="shocked"
                  name="出庭嫌疑人"
                  role="矛盾證言當事人"
                  size="md"
                />
              </div>
            </div>

            {/* Warm Walnut Witness Rail & Three Pillars */}
            <div className="mt-2 grid grid-cols-3 gap-2.5 pt-3.5 border-t-2 border-[#b8863b]/40">
              <div className="p-2.5 rounded-xl bg-[#1f1713] border border-[#c89646]/45 text-center">
                <Gavel className="w-4 h-4 text-amber-400 mx-auto mb-1" />
                <div className="text-xs font-extrabold text-amber-100">逆轉搜查庭</div>
                <div className="text-[10px] text-amber-200/70">抓出矛盾・蓋章判決</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#1f1713] border border-[#c89646]/45 text-center">
                <Cpu className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
                <div className="text-xs font-extrabold text-amber-100">機關證物室</div>
                <div className="text-[10px] text-amber-200/70">Scratch 戰車與鋼琴</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#1f1713] border border-[#c89646]/45 text-center">
                <Shield className="w-4 h-4 text-rose-400 mx-auto mb-1" />
                <div className="text-xs font-extrabold text-amber-100">最高總審判</div>
                <div className="text-[10px] text-amber-200/70">跨章三連戰大對決</div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* RIGHT: Classic Ace Attorney Title Emblem + Parchment Brief + Game Menu */}
        <motion.div
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.06 }}
          className="w-full max-w-xl flex flex-col items-center lg:items-start text-center lg:text-left space-y-5"
        >
          {/* Brass Emblem Ribbon */}
          <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-[#3a2819] border-2 border-[#d49b3b] text-amber-200 text-xs font-extrabold tracking-widest shadow">
            ⚖️ COURTROOM &amp; CODE DETECTIVE // 11601
          </div>

          {/* Monumental Title Lockup */}
          <div className="space-y-2">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-wider text-[#fff8eb] game-title-glow leading-none">
              資安特勤局
            </h1>
            <div className="inline-block px-5 py-1.5 rounded-xl bg-gradient-to-r from-[#b91c1c] via-[#dc2626] to-[#b45309] border-2 border-amber-300 text-amber-50 font-black text-xl sm:text-2xl md:text-3xl tracking-widest shadow-[0_6px_24px_rgba(185,28,28,0.45)]">
              ⚖️ 數位秩序防衛戰 ⚖️
            </div>
          </div>

          {/* Warm Cream Parchment Case Brief Note */}
          <div className="parchment-card px-5 py-3.5 max-w-lg text-left">
            <div className="text-[11px] font-black text-amber-800 tracking-wider uppercase mb-1">
              📋 案件委託書（Case Dossier）
            </div>
            <p className="text-xs sm:text-sm text-[#3b2818] font-medium leading-relaxed">
              校園接連發生群組爭執、成績外洩疑雲與網路詐騙案件！請化身<strong>特別搜查官</strong>，翻閱法典找出證言矛盾喊出<strong>「舉證判決！」</strong>，並親手修復 Scratch 程式機關破解真相！
            </p>
          </div>

          {/* Classic Game Start Menu Buttons */}
          <div className="w-full max-w-md space-y-3.5 pt-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.playSfx('confirm');
                setIdTerminalOpen(true);
              }}
              className="game-btn-primary w-full py-4 px-6 flex items-center justify-between text-white font-black text-base sm:text-lg tracking-wider transition cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <Play className="w-6 h-6 fill-amber-300 text-amber-300" />
                <span>開庭執勤（登錄搜查官證）</span>
              </span>
              <span className="text-amber-200 font-extrabold">開庭 ▸</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={handleQuickDemo}
              className="game-btn-secondary w-full py-3.5 px-5 flex items-center justify-between text-amber-100 hover:text-white font-extrabold text-sm sm:text-base tracking-wide transition cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Zap className="w-5 h-5 text-amber-400" />
                <span>快速見習體驗（免填資料直接開玩）</span>
              </span>
              <ChevronRight className="w-5 h-5 text-amber-400" />
            </button>

            <div className="grid grid-cols-2 gap-3 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSfx('open');
                  onOpenHandbook('ethics');
                }}
                className="py-2.5 px-4 rounded-xl bg-[#2f221b] hover:bg-[#3f2e24] border-2 border-[#b8863b]/60 text-amber-100 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow"
              >
                <BookOpen className="w-4 h-4 text-amber-400" />
                📘 翻閱六法小本本
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playSfx('click');
                  onOpenSettings();
                }}
                className="py-2.5 px-4 rounded-xl bg-[#2f221b] hover:bg-[#3f2e24] border-2 border-[#b8863b]/60 text-amber-100 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow"
              >
                <Settings className="w-4 h-4 text-amber-400" />
                ⚙️ 教師雲端設定
              </button>
            </div>
          </div>

          {initialProfile && (
            <div className="text-xs text-amber-200/90 font-bold">
              ✒️ 上次執勤紀錄：{initialProfile.classId} 班 {initialProfile.seatNo} 號 {initialProfile.studentName}
            </div>
          )}
        </motion.div>
      </main>

      {/* 3. Warm Wood Footer Strip */}
      <footer className="relative z-20 px-5 py-2.5 bg-[#1c1410]/95 border-t border-[#b8863b]/40 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100/70">
        <span>116 學年度八年級上學期（11601）《資訊科技》互動推理闖關遊戲</span>
        <span className="text-amber-300/90 font-semibold">第一卷：資訊倫理 ‧ 第二卷：Scratch 進階程式 ‧ 第三卷：資訊法律</span>
      </footer>

      {/* ====================================================================
       * DETECTIVE APPOINTMENT PARCHMENT CREDENTIAL MODAL
       * ==================================================================== */}
      <AnimatePresence>
        {idTerminalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.92, y: 16, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="cyber-panel w-full max-w-2xl p-6 md:p-7 relative"
            >
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSfx('click');
                  setIdTerminalOpen(false);
                }}
                className="absolute top-4 right-4 p-2 rounded-lg bg-[#3a2a21] hover:bg-rose-900 text-amber-100 border border-[#b8863b]/50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-amber-400 mb-1">
                <Gavel className="w-4 h-4" />
                COURTROOM CREDENTIAL OFFICE
              </div>
              <h2 className="text-xl md:text-2xl font-black text-amber-50">
                🪪 特勤搜查官委任狀登錄處
              </h2>
              <p className="text-xs text-amber-200/75 mt-0.5 mb-5">
                請填寫班級、座號與姓名以領取搜查官識別證，系統將自動載入您的辦案進度
              </p>

              <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                {/* Left: Warm Cream Parchment Detective Badge Card */}
                <div className="md:col-span-5 parchment-card p-4 flex flex-col items-center text-center relative">
                  <div className="w-full flex items-center justify-between text-[10px] font-black text-amber-900 border-b border-[#caa468] pb-1.5 mb-3">
                    <span>特別搜查官證</span>
                    <span className="px-2 py-0.5 rounded bg-rose-700 text-white">公認執照</span>
                  </div>

                  <div className="w-24 h-24 rounded-2xl border-[3px] border-[#b47b2b] bg-[#f5e6c8] overflow-hidden shadow-md">
                    <img
                      src={agentAvatarUri}
                      alt="搜查官頭像"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="mt-3 font-black text-base text-[#2c1e12] truncate max-w-full">
                    {studentName.trim() || '待簽署姓名'}
                  </div>
                  <div className="text-xs font-bold text-amber-900 mt-0.5">
                    {classId || '---'} 班 ‧ 第 {String(seatNo || '0').padStart(2, '0')} 號搜查官
                  </div>

                  <div className="mt-3 pt-2 border-t border-[#d5b785] w-full text-[10px] font-bold tracking-widest text-amber-800/80">
                    ⚖️ 資安特勤局核發
                  </div>
                </div>

                {/* Right: Input Fields */}
                <div className="md:col-span-7 space-y-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-amber-200 mb-1">
                        所屬班級（如 801）
                      </label>
                      <input
                        type="text"
                        value={classId}
                        onChange={(e) => setClassId(e.target.value)}
                        placeholder="801"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#18120f] border-2 border-[#b8863b]/60 focus:border-amber-400 outline-none text-sm font-black text-amber-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-amber-200 mb-1">
                        座號（1～45）
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={45}
                        value={seatNo}
                        onChange={(e) => setSeatNo(e.target.value)}
                        placeholder="12"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#18120f] border-2 border-[#b8863b]/60 focus:border-amber-400 outline-none text-sm font-black text-amber-50"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-amber-200 mb-1">
                      搜查官姓名
                    </label>
                    <input
                      type="text"
                      autoFocus
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="請輸入真實姓名"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#18120f] border-2 border-[#b8863b]/60 focus:border-amber-400 outline-none text-sm font-bold text-amber-50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-amber-200/75 mb-1 flex items-center gap-1">
                      <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                      班級通行碼（選填，依任課老師指示）
                    </label>
                    <input
                      type="text"
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      placeholder="未設定請留空"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#18120f] border border-[#8c6732]/50 focus:border-amber-400 outline-none text-xs text-amber-50"
                    />
                  </div>

                  {(localErr || errorMsg) && (
                    <div className="p-2.5 rounded-xl bg-rose-950 border border-rose-400 text-xs text-rose-100 font-bold">
                      ⚠️ {localErr || errorMsg}
                    </div>
                  )}

                  <div className="pt-1">
                    <button
                      type="submit"
                      disabled={loading}
                      className="game-btn-primary w-full py-3.5 px-4 text-white font-black text-sm md:text-base tracking-wider cursor-pointer"
                    >
                      {loading ? '正在核對卷宗紀錄...' : '⚖️ 領取委任狀・進入案件大廳'}
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
