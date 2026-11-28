import React, { useState } from 'react';
import { Shield, KeyRound, UserCheck, Sparkles, Settings, Volume2, VolumeX } from 'lucide-react';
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
  muted: boolean;
  onToggleMute: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  initialProfile,
  onLogin,
  loading,
  errorMsg,
  onOpenSettings,
  muted,
  onToggleMute,
}) => {
  const [classId, setClassId] = useState(initialProfile?.classId || '801');
  const [seatNo, setSeatNo] = useState(String(initialProfile?.seatNo || 12));
  const [studentName, setStudentName] = useState(initialProfile?.studentName || '');
  const [passcode, setPasscode] = useState(initialProfile?.passcode || '');
  const [localErr, setLocalErr] = useState('');

  const hasCloudUrl = !!getConfiguredGasUrl();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalErr('');
    const trimmedClass = classId.trim();
    const trimmedName = studentName.trim();
    const parsedSeat = parseInt(seatNo, 10);

    if (!trimmedClass) {
      setLocalErr('請輸入班級代號（例如 801）！');
      return;
    }
    if (isNaN(parsedSeat) || parsedSeat < 1 || parsedSeat > 45) {
      setLocalErr('座號請輸入 1 ～ 45 之間的數字！');
      return;
    }
    if (!trimmedName) {
      setLocalErr('請輸入探員真實姓名！');
      return;
    }

    soundEngine.playSfx('confirm');
    await onLogin({
      classId: trimmedClass,
      seatNo: parsedSeat,
      studentName: trimmedName,
      passcode: passcode.trim(),
    });
  };

  const handleQuickDemo = async () => {
    soundEngine.playSfx('confirm');
    await onLogin({
      classId: '801',
      seatNo: 12,
      studentName: '王小明（展示探員）',
      passcode: '',
    });
  };

  return (
    <div className="min-h-screen flex flex-col justify-between p-4 md:p-8 relative overflow-hidden">
      {/* Top Bar */}
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-300">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-mono uppercase tracking-widest text-cyan-400">
              CYBER BUREAU // SEMESTER 11601
            </div>
            <div className="text-sm font-bold text-slate-200">八年級上學期《資訊科技》隨堂闖關系統</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            className="p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer"
            title={muted ? '開啟音效' : '靜音'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playSfx('click');
              onOpenSettings();
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-cyan-500/40 text-xs font-bold text-cyan-200 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            ⚙️ 教師設定
          </button>
        </div>
      </header>

      {/* Main Card */}
      <main className="max-w-4xl w-full mx-auto my-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left Lore & Commander */}
        <div className="lg:col-span-6 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            特勤任務系統 × 法庭推理舉證 × Scratch 除錯實驗室
          </div>

          <h1 className="text-3xl md:text-4xl font-black tracking-tight text-white leading-tight">
            資安特勤局：
            <span className="block text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-sky-400 to-amber-300">
              數位秩序防衛戰
            </span>
          </h1>

          <p className="text-sm text-slate-300 leading-relaxed">
            歡迎報到，見習特勤探員！本學期你將橫跨<strong>「資訊倫理（L01）」</strong>、<strong>「進階程式設計：陣列／角色變數／分身（L02）」</strong>與<strong>「資訊科技與相關法律（L03）」</strong>三大戰區，破解 20 宗核心主線案件與 6 項榮譽支線挑戰！
          </p>

          <div className="p-4 rounded-2xl bg-slate-900/85 border border-cyan-500/30 flex items-center gap-4">
            <CharacterPortrait
              characterId="commander_lin"
              expression="confident"
              name="林嵐 總指揮官"
              role="資安特勤局局長"
              size="md"
            />
            <div className="text-xs md:text-sm text-cyan-100 leading-relaxed">
              「每堂課 10 分鐘精準執勤！無論在搜查庭出示法條蓋章判決，還是在實驗室組裝 Scratch 積木擊破敵方戰車，證據與邏輯就是你的最強武器！」
            </div>
          </div>
        </div>

        {/* Right Login Form */}
        <div
          data-augmented-ui="tl-clip br-clip border"
          className="lg:col-span-6 cyber-panel p-6 md:p-7 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-cyan-400" />
                特勤探員身分驗證
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                請輸入班級、座號與姓名以同步闖關紀錄
              </p>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                hasCloudUrl
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                  : 'bg-amber-500/20 text-amber-300 border-amber-400/50'
              }`}
            >
              {hasCloudUrl ? '🟢 雲端試算表連線' : '🟡 本機展示模式'}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">班級（如 801）</label>
                <input
                  type="text"
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  placeholder="801"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-cyan-400 outline-none text-sm font-bold text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">座號（1～45）</label>
                <input
                  type="number"
                  min={1}
                  max={45}
                  value={seatNo}
                  onChange={(e) => setSeatNo(e.target.value)}
                  placeholder="12"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-cyan-400 outline-none text-sm font-bold text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">探員姓名</label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="請輸入真實姓名（如：王小明）"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-cyan-400 outline-none text-sm font-bold text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1 flex items-center gap-1">
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                班級通行碼（選填，依任課老師指示輸入）
              </label>
              <input
                type="text"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="若老師未設定請留空"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-400 outline-none text-sm text-white"
              />
            </div>

            {(localErr || errorMsg) && (
              <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-500/60 text-xs text-rose-200 font-bold">
                ⚠️ {localErr || errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-slate-950 font-black text-sm md:text-base shadow-lg shadow-cyan-500/25 transition cursor-pointer"
            >
              {loading ? '正在驗證特勤身分...' : '⚡ 登入特勤案件大廳'}
            </button>
          </form>

          <div className="pt-2 border-t border-slate-800/80">
            <button
              type="button"
              onClick={handleQuickDemo}
              className="w-full py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-xs font-bold transition cursor-pointer"
            >
              🚀 一鍵快速啟動「本機離線展示模式」（帶入測試探員 801-12 王小明）
            </button>
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-xs text-slate-500">
        116 學年度八年級上學期（11601）《資訊科技》互動評量系統 ｜ 課本對齊範圍 p.136–237
      </footer>
    </div>
  );
};
