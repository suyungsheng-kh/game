import React, { useState } from 'react';
import {
  Shield,
  Star,
  Lock,
  Play,
  BookOpen,
  Settings,
  LogOut,
  Volume2,
  VolumeX,
  Trophy,
  Sparkles,
  Unlock,
} from 'lucide-react';
import {
  ChapterId,
  MissionDefinition,
  MissionRecord,
  StudentProfile,
  TeacherConfig,
} from '../types/game';
import { soundEngine } from '../utils/sound';

interface MissionHubProps {
  profile: StudentProfile;
  missions: MissionDefinition[];
  records: Record<string, MissionRecord>;
  config: TeacherConfig;
  syncMode: 'CLOUD' | 'LOCAL_DEMO' | 'OFFLINE_FALLBACK';
  onSelectMission: (mission: MissionDefinition) => void;
  onOpenSettings: () => void;
  onOpenHandbook: (tab?: string) => void;
  onToggleFreePlay: () => void;
  onLogout: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

const CHAPTER_TABS: { id: ChapterId | 'ALL'; label: string; desc: string }[] = [
  { id: 'ALL', label: '全戰區總覽 (26關)', desc: '主線 M01～M20 ＋ 選修進階支線 S01～S06' },
  { id: 'L01', label: '第 1 部曲：資訊倫理 (L01)', desc: '倫理規範、網路禮儀、PAPA 理論、數位包容與 AI 素養' },
  { id: 'L02', label: '第 2 部曲：進階程式設計 (L02)', desc: 'Scratch 陣列清單、角色變數《戰車王》、分身《螞蟻與電子琴》' },
  { id: 'L03', label: '第 3 部曲：資訊科技法律 (L03)', desc: '妨害電腦使用罪、藥事與詐欺、著作權與個資法、歐盟 AI 法案' },
  { id: 'FINAL', label: '終局章：資安全面防衛', desc: 'M20 期末跨章節三階段 Boss 驗收戰' },
];

export const MissionHub: React.FC<MissionHubProps> = ({
  profile,
  missions,
  records,
  config,
  syncMode,
  onSelectMission,
  onOpenSettings,
  onOpenHandbook,
  onToggleFreePlay,
  onLogout,
  muted,
  onToggleMute,
}) => {
  const [chapterFilter, setChapterFilter] = useState<ChapterId | 'ALL'>('ALL');

  const mainMissions = missions.filter((m) => m.type === 'MAIN');
  const sideMissions = missions.filter((m) => m.type === 'SIDE');

  const completedMain = mainMissions.filter((m) => !!records[m.id]);
  const mainAvg =
    completedMain.length > 0
      ? Math.round(
          (completedMain.reduce((acc, m) => acc + (records[m.id]?.score || 0), 0) /
            completedMain.length) *
            10
        ) / 10
      : 0;

  const completedSide = sideMissions.filter((m) => !!records[m.id]);
  const sideBonus =
    Math.round(
      completedSide.reduce((acc, m) => acc + ((records[m.id]?.score || 0) / 50), 0) * 10
    ) / 10;

  const rankTitle =
    completedMain.length >= 20
      ? '👑 特勤首席審判長'
      : completedMain.length >= 14
      ? '🦅 資安高階搜查官'
      : completedMain.length >= 5
      ? '🛡️ 正式行動探員'
      : '🔰 見習特勤探員';

  const isMissionUnlocked = (m: MissionDefinition): { unlocked: boolean; reason?: string } => {
    if (config.freePlayDemo) return { unlocked: true };

    if (m.type === 'MAIN') {
      const num = parseInt(m.id.replace('M', ''), 10);
      if (num > config.maxMainUnlocked) {
        return { unlocked: false, reason: `教師目前開放至 M${String(config.maxMainUnlocked).padStart(2, '0')}` };
      }
      if (num === 1) return { unlocked: true };
      const prevId = `M${String(num - 1).padStart(2, '0')}`;
      if (!records[prevId]) {
        return { unlocked: false, reason: `需先完成主線 ${prevId}` };
      }
      return { unlocked: true };
    }

    // Side Quest (never blocks main quests!)
    if (!config.enableSideQuests) {
      return { unlocked: false, reason: '教師目前未開放選修支線' };
    }
    if (m.unlockAfterMainId && !records[m.unlockAfterMainId]) {
      return { unlocked: false, reason: `完成 ${m.unlockAfterMainId} 後解鎖` };
    }
    return { unlocked: true };
  };

  const visibleChapters: ChapterId[] =
    chapterFilter === 'ALL' ? ['L01', 'L02', 'L03', 'FINAL'] : [chapterFilter];

  const chapterMeta: Record<ChapterId, { title: string; badge: string; accent: string }> = {
    L01: {
      title: '第 1 部曲：資訊倫理與數位包容（課本第 1 章 p.136–153）',
      badge: '搜查調解庭',
      accent: 'from-cyan-500/20 to-blue-900/20 border-cyan-500/40',
    },
    L02: {
      title: '第 2 部曲：進階程式設計 (1) — 陣列、角色變數與分身（課本第 2 章 p.154–219）',
      badge: 'Scratch 除錯實驗室',
      accent: 'from-amber-500/20 to-orange-900/20 border-amber-500/40',
    },
    L03: {
      title: '第 3 部曲：資訊科技與相關法律（課本第 3 章 p.220–237）',
      badge: '刑事與法規審判庭',
      accent: 'from-rose-500/20 to-purple-900/20 border-rose-500/40',
    },
    FINAL: {
      title: '終局章：期末跨章節總驗收 Boss 戰（L01 × L02 × L03）',
      badge: '最高防衛指令',
      accent: 'from-emerald-500/25 to-cyan-900/25 border-emerald-400/50',
    },
  };

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      {/* Top Command HUD */}
      <header
        data-augmented-ui="tl-clip br-clip border"
        className="cyber-panel p-4 md:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3.5">
          <div className="p-3 rounded-2xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-300">
            <Shield className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-lg md:text-xl font-black text-white">
                《資安特勤局：數位秩序防衛戰》
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  syncMode === 'CLOUD'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                    : 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                }`}
              >
                {syncMode === 'CLOUD' ? '🟢 雲端試算表同步中' : '🟡 本機展示／離線快取'}
              </span>
            </div>
            <div className="text-xs md:text-sm text-slate-300 mt-0.5">
              探員：<strong className="text-cyan-300">{profile.classId} 班 {profile.seatNo} 號 {profile.studentName}</strong> ｜ 官階：<span className="text-amber-300 font-bold">{rankTitle}</span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playSfx('switch');
              onToggleFreePlay();
            }}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
              config.freePlayDemo
                ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-cyan-400/50'
            }`}
            title="切換是否免依序解鎖直接體驗任一關卡"
          >
            <Unlock className="w-3.5 h-3.5" />
            {config.freePlayDemo ? '自由跳關預覽：開啟' : '自由跳關預覽：關閉'}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playSfx('open');
              onOpenHandbook('ethics');
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 text-xs font-bold cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            📘 特勤法規小本本
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playSfx('click');
              onOpenSettings();
            }}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer"
            title="教師設定"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playSfx('click');
              onLogout();
            }}
            className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-900 hover:bg-rose-950/70 border border-slate-700 hover:border-rose-500/50 text-xs font-bold text-slate-300 hover:text-rose-200 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            切換帳號
          </button>
        </div>
      </header>

      {/* Score & Progress Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-slate-900/90 border border-cyan-500/30">
          <div className="text-xs text-slate-400">必學主線完成進度</div>
          <div className="text-2xl font-black text-white mt-1">
            {completedMain.length} <span className="text-sm font-normal text-slate-400">/ 20 關</span>
          </div>
          <div className="w-full h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden">
            <div
              style={{ width: `${(completedMain.length / 20) * 100}%` }}
              className="h-full bg-cyan-400 transition-all"
            />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/90 border border-emerald-500/30">
          <div className="text-xs text-slate-400">主線總平均（滿分 100）</div>
          <div className="text-2xl font-black text-emerald-300 mt-1">
            {mainAvg} <span className="text-sm font-normal text-slate-400">分</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1.5">重複闖關自動保留最高分</div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/90 border border-amber-500/35">
          <div className="text-xs text-amber-300/90 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" />
            選修進階支線完成數
          </div>
          <div className="text-2xl font-black text-amber-300 mt-1">
            {completedSide.length} <span className="text-sm font-normal text-slate-400">/ 6 關</span>
          </div>
          <div className="text-[11px] text-amber-200/70 mt-1.5">未完成支線絕不阻擋主線推進</div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/90 border border-purple-500/35">
          <div className="text-xs text-purple-300 flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5" />
            支線榮譽加分累計
          </div>
          <div className="text-2xl font-black text-purple-300 mt-1">
            +{sideBonus} <span className="text-sm font-normal text-slate-400">榮譽分</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1.5">獨立寫入成績總表支線加分欄</div>
        </div>
      </section>

      {/* Chapter Filter Tabs */}
      <nav className="flex flex-wrap gap-2">
        {CHAPTER_TABS.map((tab) => {
          const active = chapterFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundEngine.playSfx('switch');
                setChapterFilter(tab.id);
              }}
              className={`px-4 py-2 rounded-xl text-xs md:text-sm font-bold border transition cursor-pointer ${
                active
                  ? 'bg-cyan-500 text-slate-950 border-cyan-300 shadow-lg shadow-cyan-500/20'
                  : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:border-slate-600'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Mission Timeline Sections */}
      <div className="space-y-8">
        {visibleChapters.map((chId) => {
          const chMains = mainMissions.filter((m) => m.chapter === chId);
          const chSides = sideMissions.filter((m) => m.chapter === chId);
          const meta = chapterMeta[chId];

          return (
            <section key={chId} className="space-y-4">
              <div
                className={`p-4 rounded-2xl bg-gradient-to-r ${meta.accent} border flex flex-col md:flex-row md:items-center justify-between gap-2`}
              >
                <h2 className="text-base md:text-lg font-extrabold text-white">{meta.title}</h2>
                <span className="px-3 py-1 rounded-full bg-slate-950/80 text-cyan-300 text-xs font-bold border border-cyan-500/30 self-start md:self-auto">
                  {meta.badge}
                </span>
              </div>

              {/* Main Quests Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {chMains.map((m) => {
                  const rec = records[m.id];
                  const status = isMissionUnlocked(m);
                  return (
                    <div
                      key={m.id}
                      data-augmented-ui="tl-clip br-clip border"
                      className={`cyber-panel p-4 flex flex-col justify-between transition ${
                        status.unlocked ? 'hover:translate-y-[-2px]' : 'opacity-65'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 font-mono text-xs font-black">
                            {m.id} ｜ {m.sectionCode}
                          </span>
                          <span className="text-[11px] text-slate-400">{m.bookPages}</span>
                        </div>

                        <h3 className="text-base font-extrabold text-white mt-2">{m.title}</h3>
                        <p className="text-xs text-slate-300 mt-1 line-clamp-2">{m.subtitle}</p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-800/90 flex items-center justify-between">
                        {rec ? (
                          <div className="flex items-center gap-2">
                            <div className="flex text-amber-400">
                              {Array.from({ length: 3 }, (_, i) => (
                                <Star
                                  key={i}
                                  className={`w-4 h-4 ${
                                    i < rec.stars ? 'fill-amber-400' : 'text-slate-700'
                                  }`}
                                />
                              ))}
                            </div>
                            <span className="text-xs font-extrabold text-emerald-300">
                              {rec.score} 分
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500">尚未執勤</span>
                        )}

                        {status.unlocked ? (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playSfx('confirm');
                              onSelectMission(m);
                            }}
                            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs shadow cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            {rec ? '再次挑戰' : '啟動任務'}
                          </button>
                        ) : (
                          <span className="flex items-center gap-1 text-[11px] text-slate-400 bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-800">
                            <Lock className="w-3.5 h-3.5 text-slate-500" />
                            {status.reason}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Gold Side Quests Branch */}
              {chSides.length > 0 && (
                <div className="pl-3 md:pl-6 border-l-4 border-amber-400/60 space-y-2.5 pt-1">
                  <div className="text-xs font-extrabold text-amber-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    ⭐ 本章進階支線分支（選修榮譽加分・未完成絕不影響主線推進）
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {chSides.map((s) => {
                      const rec = records[s.id];
                      const status = isMissionUnlocked(s);
                      return (
                        <div
                          key={s.id}
                          data-augmented-ui="tl-clip br-clip border"
                          className={`cyber-panel-gold p-4 flex flex-col justify-between ${
                            status.unlocked ? '' : 'opacity-65'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2.5 py-0.5 rounded bg-amber-500/25 border border-amber-400/60 text-amber-200 font-mono text-xs font-black">
                                ⭐ {s.id} 進階支線
                              </span>
                              <span className="text-[11px] text-amber-200/80">{s.bookPages}</span>
                            </div>
                            <h3 className="text-base font-extrabold text-white mt-2">{s.title}</h3>
                            <p className="text-xs text-amber-100/80 mt-1">{s.subtitle}</p>
                          </div>

                          <div className="mt-4 pt-3 border-t border-amber-500/20 flex items-center justify-between">
                            {rec ? (
                              <span className="text-xs font-extrabold text-amber-300">
                                ★ {rec.stars} 星 ｜ 最高 {rec.score} 分
                              </span>
                            ) : (
                              <span className="text-xs text-amber-200/60">
                                建議解鎖點：{s.unlockAfterMainId} 後
                              </span>
                            )}

                            {status.unlocked ? (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playSfx('confirm');
                                  onSelectMission(s);
                                }}
                                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5 fill-current" />
                                {rec ? '刷新紀錄' : '榮譽挑戰'}
                              </button>
                            ) : (
                              <span className="flex items-center gap-1 text-[11px] text-amber-200/70 bg-black/40 px-2.5 py-1 rounded-lg border border-amber-500/30">
                                <Lock className="w-3.5 h-3.5" />
                                {status.reason}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};
