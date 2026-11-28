import React, { useState } from 'react';
import { Settings, X, Cloud, HardDrive, RefreshCw, CheckCircle2 } from 'lucide-react';
import {
  flushPendingQueue,
  getConfiguredGasUrl,
  getPendingQueue,
  saveDemoConfig,
  setConfiguredGasUrl,
} from '../services/gasApi';
import { TeacherConfig } from '../types/game';
import { soundEngine } from '../utils/sound';

interface TeacherSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: TeacherConfig;
  onUpdateConfig: (cfg: TeacherConfig) => void;
}

export const TeacherSettingsModal: React.FC<TeacherSettingsModalProps> = ({
  isOpen,
  onClose,
  config,
  onUpdateConfig,
}) => {
  const [gasUrl, setGasUrl] = useState(getConfiguredGasUrl());
  const [maxMain, setMaxMain] = useState(config.maxMainUnlocked);
  const [enableSide, setEnableSide] = useState(config.enableSideQuests);
  const [freePlay, setFreePlay] = useState(!!config.freePlayDemo);
  const [syncMsg, setSyncMsg] = useState('');
  const [syncing, setSyncing] = useState(false);

  if (!isOpen) return null;

  const pendingCount = getPendingQueue().length;

  const handleSave = () => {
    soundEngine.playSfx('confirm');
    setConfiguredGasUrl(gasUrl);
    const nextCfg: TeacherConfig = {
      maxMainUnlocked: Math.min(20, Math.max(1, Number(maxMain) || 20)),
      enableSideQuests: enableSide,
      freePlayDemo: freePlay,
    };
    saveDemoConfig(nextCfg);
    onUpdateConfig(nextCfg);
    setSyncMsg('✓ 設定已儲存！');
    setTimeout(() => {
      setSyncMsg('');
      onClose();
    }, 600);
  };

  const handleFlushQueue = async () => {
    if (!gasUrl.trim()) {
      setSyncMsg('請先填入有效的 Google Apps Script 網頁應用程式網址後儲存！');
      return;
    }
    setConfiguredGasUrl(gasUrl);
    setSyncing(true);
    const res = await flushPendingQueue();
    setSyncing(false);
    setSyncMsg(`已補傳 ${res.sent} 筆紀錄，剩餘待傳 ${res.remaining} 筆。`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div
        data-augmented-ui="tl-clip br-clip border"
        className="cyber-panel w-full max-w-xl p-6 space-y-5 text-slate-200"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-cyan-400" />
            <h3 className="text-lg font-extrabold text-white">⚙️ 教師控管與雲端試算表設定</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* GAS Web App URL */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
            <Cloud className="w-4 h-4" />
            Google Apps Script 網頁應用程式網址（GAS_WEB_APP_URL）：
          </label>
          <input
            type="url"
            value={gasUrl}
            onChange={(e) => setGasUrl(e.target.value)}
            placeholder="https://script.google.com/macros/s/.../exec（留空則啟用本機展示模式）"
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-cyan-400 outline-none text-xs md:text-sm font-mono text-white"
          />
          <p className="text-[11px] text-slate-400">
            支援上下學期共用同一份雲端試算表（使用 <code className="text-cyan-300">text/plain;charset=utf-8</code> 免除 CORS 阻擋）。
          </p>
        </div>

        {/* Local Demo / Preview Controls */}
        <div className="p-4 rounded-xl bg-slate-950/90 border border-slate-800 space-y-3">
          <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
            <HardDrive className="w-4 h-4" />
            本機展示／課堂進度預覽設定：
          </div>

          <div className="flex items-center justify-between gap-4 text-xs md:text-sm">
            <span>開放主線關卡上限（M01～M{String(maxMain).padStart(2, '0')}）：</span>
            <input
              type="number"
              min={1}
              max={20}
              value={maxMain}
              onChange={(e) => setMaxMain(Number(e.target.value))}
              className="w-20 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-center font-bold text-white"
            />
          </div>

          <label className="flex items-center justify-between text-xs md:text-sm cursor-pointer">
            <span>開放選修進階支線（⭐ S01～S06）：</span>
            <input
              type="checkbox"
              checked={enableSide}
              onChange={(e) => setEnableSide(e.target.checked)}
              className="w-4 h-4 accent-amber-400"
            />
          </label>

          <label className="flex items-center justify-between text-xs md:text-sm cursor-pointer text-cyan-200">
            <span>🔓 教師全關卡自由跳關預覽（免依序解鎖直接測試全部 26 關）：</span>
            <input
              type="checkbox"
              checked={freePlay}
              onChange={(e) => setFreePlay(e.target.checked)}
              className="w-4 h-4 accent-cyan-400"
            />
          </label>
        </div>

        {/* Pending Offline Queue */}
        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs">
          <span>本機待補傳離線成績佇列：<strong className="text-amber-300">{pendingCount}</strong> 筆</span>
          <button
            type="button"
            disabled={syncing || pendingCount === 0}
            onClick={handleFlushQueue}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-cyan-300 font-bold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            立即補傳
          </button>
        </div>

        {syncMsg && (
          <div className="text-xs text-emerald-300 font-bold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            {syncMsg}
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 cursor-pointer"
          >
            取消
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-6 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs md:text-sm font-black shadow-lg cursor-pointer"
          >
            儲存設定
          </button>
        </div>
      </div>
    </div>
  );
};
