import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createAvatar } from '@dicebear/core';
import { adventurer } from '@dicebear/collection';
import {
  Shield,
  Play,
  Zap,
  BookOpen,
  Settings,
  Volume2,
  VolumeX,
  Crosshair,
  Gavel,
  Cpu,
  KeyRound,
  X,
  ChevronRight,
  Radio,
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

  // Live dynamic agent portrait on the ID badge!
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
      setLocalErr('請輸入所屬小隊班級（如 801）！');
      return;
    }
    if (isNaN(parsedSeat) || parsedSeat < 1 || parsedSeat > 45) {
      soundEngine.playSfx('error');
      setLocalErr('探員編號（座號）限 1 ～ 45 號！');
      return;
    }
    if (!trimmedName) {
      soundEngine.playSfx('error');
      setLocalErr('請登錄探員姓名以核發識別證！');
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
      studentName: '王小明（特勤演習）',
      passcode: '',
    });
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden flex flex-col justify-between select-none bg-[#030711]">
      {/* 1. Animated 3D Cyber Grid Floor & Tactical Radar Rings */}
      <div className="cyber-grid-floor" />
      <div className="absolute inset-0 hud-scanlines pointer-events-none opacity-65" />

      {/* Giant Rotating Tactical Radar HUD in Background */}
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[680px] h-[680px] md:w-[860px] md:h-[860px] opacity-20">
        <svg viewBox="0 0 400 400" className="w-full h-full animate-radar-slow">
          <circle
            cx="200"
            cy="200"
            r="185"
            fill="none"
            stroke="#22d3ee"
            strokeWidth="1"
            strokeDasharray="12 8 4 8"
          />
          <circle
            cx="200"
            cy="200"
            r="142"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="1"
            strokeDasharray="30 14"
          />
          <line x1="200" y1="8" x2="200" y2="55" stroke="#22d3ee" strokeWidth="1.5" />
          <line x1="200" y1="345" x2="200" y2="392" stroke="#22d3ee" strokeWidth="1.5" />
          <line x1="8" y1="200" x2="55" y2="200" stroke="#22d3ee" strokeWidth="1.5" />
          <line x1="345" y1="200" x2="392" y2="200" stroke="#22d3ee" strokeWidth="1.5" />
        </svg>
      </div>

      {/* 2. Top Tactical Arcade HUD Bar */}
      <header className="relative z-20 w-full px-4 md:px-8 py-3.5 border-b border-cyan-500/25 bg-slate-950/75 backdrop-blur-md flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-rose-500/20 border border-rose-500/50 text-rose-300 text-[11px] font-mono font-black tracking-wider animate-pulse">
            <Radio className="w-3.5 h-3.5" />
            DEFCON 2 // LIVE
          </div>
          <span className="hidden sm:inline text-xs font-mono tracking-widest text-cyan-300/90">
            SECTOR-11601 :: CYBER ORDER &amp; CODE DEFENSE SYSTEM
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1 rounded-md text-[11px] font-mono font-bold border ${
              hasCloudUrl
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                : 'bg-amber-500/20 text-amber-300 border-amber-400/50'
            }`}
          >
            {hasCloudUrl ? 'ONLINE // CLOUD SYNC' : 'OFFLINE // DEMO MODE'}
          </span>

          <button
            type="button"
            onClick={onToggleMute}
            className="p-2 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-cyan-500/35 text-cyan-300 transition cursor-pointer"
            title={muted ? '開啟遊戲音效' : '關閉遊戲音效'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playSfx('click');
              onOpenSettings();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/90 hover:bg-cyan-950 border border-cyan-500/40 text-xs font-bold text-cyan-200 transition cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            教官設定
          </button>
        </div>
      </header>

      {/* 3. Center Widescreen Game Title Stage */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-4 flex flex-col lg:flex-row items-center justify-center gap-8 lg:gap-10">
        {/* LEFT / BACKSTAGE: Dramatic Cast & Kenney Sprite Battle Diorama */}
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.55 }}
          className="relative w-full max-w-md lg:max-w-lg flex items-center justify-center"
        >
          {/* Glowing Tactical Hex / Stage Pedestal */}
          <div className="relative w-full p-5 md:p-6 rounded-3xl bg-gradient-to-b from-cyan-950/50 via-slate-900/80 to-slate-950/95 border border-cyan-400/35 shadow-[0_0_60px_rgba(6,182,212,0.18)] overflow-hidden">
            {/* Floating Kenney Game Sprites Showcase */}
            <div className="absolute top-3 left-3 flex items-center gap-2 px-2.5 py-1 rounded-md bg-slate-950/85 border border-cyan-500/30 text-[10px] font-mono text-cyan-300">
              <Crosshair className="w-3 h-3 text-amber-400" />
              20 MAIN OPS + 6 EX STAGES
            </div>

            <img
              src="./assets/cards/cardSpadesA.png"
              alt="Ace Card"
              className="w-12 h-16 object-contain absolute top-10 right-5 rotate-12 opacity-90 drop-shadow-[0_0_12px_rgba(34,211,238,0.5)] animate-float-slow pointer-events-none"
            />
            <img
              src="./assets/tanks/tank_blue.png"
              alt="Blue Tank"
              className="w-11 h-11 object-contain absolute bottom-16 left-5 -rotate-12 drop-shadow-[0_0_10px_rgba(56,189,248,0.6)] pointer-events-none"
            />
            <img
              src="./assets/tanks/tank_red.png"
              alt="Red Tank"
              className="w-11 h-11 object-contain absolute bottom-16 right-6 rotate-[160deg] drop-shadow-[0_0_10px_rgba(244,63,94,0.6)] pointer-events-none"
            />

            {/* Character Ensemble Trio */}
            <div className="pt-8 pb-3 flex items-end justify-center gap-3 md:gap-5">
              <div className="scale-90 opacity-90 -rotate-3">
                <CharacterPortrait
                  characterId="judge_ai"
                  expression="confident"
                  name="智核 AI"
                  role="法庭審判核心"
                  size="md"
                />
              </div>

              <div className="z-10 scale-105 drop-shadow-[0_0_24px_rgba(34,211,238,0.4)]">
                <CharacterPortrait
                  characterId="commander_lin"
                  expression="confident"
                  name="林嵐 局長"
                  role="資安特勤總指揮"
                  size="lg"
                />
              </div>

              <div className="scale-90 opacity-90 rotate-3">
                <CharacterPortrait
                  characterId="hacker_zero"
                  expression="shocked"
                  name="幽靈 Zero"
                  role="頭號通緝駭客"
                  size="md"
                />
              </div>
            </div>

            {/* Three Gameplay Mode Badges */}
            <div className="mt-3 grid grid-cols-3 gap-2 pt-3 border-t border-cyan-500/25">
              <div className="p-2 rounded-xl bg-slate-950/90 border border-amber-400/35 text-center">
                <Gavel className="w-4 h-4 text-amber-400 mx-auto mb-0.5" />
                <div className="text-[11px] font-black text-amber-200">逆轉搜查庭</div>
                <div className="text-[9px] text-slate-400">矛盾舉證 × 蓋章判決</div>
              </div>
              <div className="p-2 rounded-xl bg-slate-950/90 border border-cyan-400/35 text-center">
                <Cpu className="w-4 h-4 text-cyan-400 mx-auto mb-0.5" />
                <div className="text-[11px] font-black text-cyan-200">Scratch 沙盒</div>
                <div className="text-[9px] text-slate-400">戰車對戰 × 電子琴</div>
              </div>
              <div className="p-2 rounded-xl bg-slate-950/90 border border-emerald-400/35 text-center">
                <Shield className="w-4 h-4 text-emerald-400 mx-auto mb-0.5" />
                <div className="text-[11px] font-black text-emerald-200">終局防衛戰</div>
                <div className="text-[9px] text-slate-400">三階段跨章 Boss</div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* RIGHT: Monumental Game Title Logo + Console-Style Start Menu */}
        <motion.div
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.55, delay: 0.08 }}
          className="w-full max-w-xl flex flex-col items-center lg:items-start text-center lg:text-left space-y-5"
        >
          {/* Crest Ribbon */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-md bg-cyan-500/15 border-l-4 border-cyan-400 text-cyan-300 text-xs font-mono font-bold tracking-widest uppercase">
            CYBER BUREAU : ORDER &amp; CODE // VER 11601
          </div>

          {/* Giant Game Title Typography */}
          <div className="space-y-1">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-wider text-white game-title-glow leading-none">
              資安特勤局
            </h1>
            <div className="inline-block px-4 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 via-amber-300 to-cyan-300 text-slate-950 font-black text-xl sm:text-2xl md:text-3xl tracking-widest shadow-[0_0_30px_rgba(251,191,36,0.4)]">
              ⚡ 數位秩序防衛戰 ⚡
            </div>
          </div>

          <p className="text-xs sm:text-sm text-slate-300 max-w-lg leading-relaxed bg-slate-950/65 px-4 py-2.5 rounded-xl border border-slate-800/90">
            警報響起！校園網路與教育雲正遭受資訊失序與惡意程式入侵——化身<strong>資安特勤探員</strong>，在搜查庭出示法條鐵證駁斥狡辯，並在實驗室組裝程式積木擊潰敵軍！
          </p>

          {/* Console / PC Game Main Menu Buttons */}
          <div className="w-full max-w-md space-y-3 pt-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.playSfx('confirm');
                setIdTerminalOpen(true);
              }}
              data-augmented-ui="tl-clip br-clip border"
              className="game-btn-primary w-full py-4 px-6 flex items-center justify-between text-white font-black text-base sm:text-lg tracking-wider transition transform hover:scale-[1.02] active:scale-[0.99] cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <Play className="w-6 h-6 fill-amber-300 text-amber-300" />
                <span>
                  開始執勤行動 <span className="text-xs font-mono text-cyan-100 ml-1">START GAME</span>
                </span>
              </span>
              <span className="font-mono text-amber-200 animate-pulse">&gt;&gt;&gt;</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={handleQuickDemo}
              data-augmented-ui="tl-clip br-clip border"
              className="game-btn-secondary w-full py-3.5 px-5 flex items-center justify-between text-amber-200 hover:text-white font-extrabold text-sm sm:text-base tracking-wide transition transform hover:translate-x-1 cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Zap className="w-5 h-5 text-amber-400" />
                <span>
                  快速演習體驗 <span className="text-xs font-mono text-amber-300/80 ml-1">QUICK PLAY (免填秒進)</span>
                </span>
              </span>
              <ChevronRight className="w-5 h-5 text-amber-400" />
            </button>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSfx('open');
                  onOpenHandbook('ethics');
                }}
                className="py-2.5 px-4 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-cyan-500/35 text-cyan-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-cyan-400" />
                📘 特勤法典資料庫
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playSfx('click');
                  onOpenSettings();
                }}
                className="py-2.5 px-4 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 hover:border-amber-400/50 text-slate-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Settings className="w-4 h-4 text-amber-400" />
                ⚙️ 戰區與雲端設定
              </button>
            </div>
          </div>

          {initialProfile && (
            <div className="text-xs text-cyan-300/90 font-mono flex items-center gap-2">
              <span>💾 偵測到上次執勤探員：{initialProfile.classId}-{initialProfile.seatNo} {initialProfile.studentName}</span>
            </div>
          )}
        </motion.div>
      </main>

      {/* 4. Bottom Arcade Ticker Bar */}
      <footer className="relative z-20 px-4 py-2.5 bg-slate-950/85 border-t border-cyan-500/20 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
        <span>[PRESS START TO DEPLOY] 116 學年度八年級上學期（11601）《資訊科技》特勤戰術系統</span>
        <span className="text-cyan-400/80">ACT I 倫理 ▸ ACT II 程式陣列與分身 ▸ ACT III 法律審判</span>
      </footer>

      {/* ====================================================================
       * HOLOGRAPHIC AGENT ID CARD SCANNER MODAL (When clicking START GAME)
       * ==================================================================== */}
      <AnimatePresence>
        {idTerminalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 18, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              data-augmented-ui="tl-clip tr-clip br-clip bl-clip border"
              className="cyber-panel w-full max-w-2xl p-6 md:p-7 relative"
            >
              {/* Close */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSfx('click');
                  setIdTerminalOpen(false);
                }}
                className="absolute top-4 right-4 p-2 rounded-lg bg-slate-800 hover:bg-rose-950 text-slate-300 hover:text-rose-200 border border-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-cyan-400 mb-1">
                <Shield className="w-4 h-4" />
                BIOMETRIC &amp; BADGE CLEARANCE TERMINAL
              </div>
              <h2 className="text-xl md:text-2xl font-black text-white">
                🪪 特勤探員晶片識別證登錄艙
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 mb-5">
                輸入小隊班級、編號與代號姓名，立即核發專屬探員證並載入戰役進度
              </p>

              <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                {/* Left: Live Holographic Agent ID Card Preview */}
                <div className="md:col-span-5 p-4 rounded-2xl bg-gradient-to-b from-cyan-950/80 via-slate-900 to-slate-950 border-2 border-cyan-400/50 shadow-[0_0_25px_rgba(34,211,238,0.2)] flex flex-col items-center text-center relative overflow-hidden">
                  <div className="absolute inset-0 hud-scanlines opacity-50 pointer-events-none" />
                  <div className="w-full flex items-center justify-between text-[10px] font-mono text-cyan-300 border-b border-cyan-500/30 pb-1.5 mb-3">
                    <span>CYBER BUREAU</span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                      CLEARANCE L1
                    </span>
                  </div>

                  <div className="w-24 h-24 rounded-2xl border-2 border-cyan-300/70 bg-slate-950 overflow-hidden shadow-lg">
                    <img
                      src={agentAvatarUri}
                      alt="Agent Avatar"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="mt-3 font-black text-base text-white tracking-wide truncate max-w-full">
                    {studentName.trim() || '待登錄探員'}
                  </div>
                  <div className="text-xs font-mono text-cyan-300 mt-0.5">
                    UNIT {classId || '---'} // NO.{String(seatNo || '0').padStart(2, '0')}
                  </div>

                  {/* Fake Barcode Strip */}
                  <div className="mt-3 pt-2 border-t border-slate-800 w-full text-[10px] font-mono tracking-[0.28em] text-slate-500">
                    ||| || |||| | ||| ||||
                  </div>
                </div>

                {/* Right: Tactical Slots */}
                <div className="md:col-span-7 space-y-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-mono font-bold text-cyan-300 mb-1">
                        UNIT // 所屬班級
                      </label>
                      <input
                        type="text"
                        value={classId}
                        onChange={(e) => setClassId(e.target.value)}
                        placeholder="801"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-cyan-500/40 focus:border-amber-400 outline-none text-sm font-black text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono font-bold text-cyan-300 mb-1">
                        AGENT NO // 座號 (1-45)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={45}
                        value={seatNo}
                        onChange={(e) => setSeatNo(e.target.value)}
                        placeholder="12"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-cyan-500/40 focus:border-amber-400 outline-none text-sm font-black text-white font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono font-bold text-cyan-300 mb-1">
                      CODENAME // 探員真實姓名
                    </label>
                    <input
                      type="text"
                      autoFocus
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="請輸入姓名以產生專屬探員頭像"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-cyan-500/40 focus:border-amber-400 outline-none text-sm font-bold text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono font-bold text-slate-400 mb-1 flex items-center gap-1">
                      <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                      PASSCODE // 戰區通行碼（選填，依教官指示）
                    </label>
                    <input
                      type="text"
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      placeholder="未設定請留空"
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-400 outline-none text-xs font-mono text-white"
                    />
                  </div>

                  {(localErr || errorMsg) && (
                    <div className="p-2.5 rounded-xl bg-rose-950/90 border border-rose-500/70 text-xs text-rose-200 font-bold">
                      ⚠️ {localErr || errorMsg}
                    </div>
                  )}

                  <div className="pt-1 flex gap-2.5">
                    <button
                      type="submit"
                      disabled={loading}
                      data-augmented-ui="tl-clip br-clip border"
                      className="game-btn-primary flex-1 py-3 px-4 text-white font-black text-sm tracking-wider cursor-pointer"
                    >
                      {loading ? '正在連線核發識別證...' : '⚡ 刷卡認證・進入戰情大廳'}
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
