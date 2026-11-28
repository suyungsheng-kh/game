import React, { useState, useMemo } from 'react';
import { createAvatar } from '@dicebear/core';
import { adventurer } from '@dicebear/collection';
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
  Crosshair,
  Gavel,
  Cpu,
  Flame,
} from 'lucide-react';
import {
  ChapterId,
  MissionDefinition,
  MissionRecord,
  StudentProfile,
  TeacherConfig,
} from '../types/game';
import { CharacterPortrait } from './CharacterPortrait';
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

const CHAPTER_TABS: { id: ChapterId | 'ALL'; code: string; label: string }[] = [
  { id: 'ALL', code: 'ALL SECTORS', label: '全戰區星圖 (26)' },
  { id: 'L01', code: 'ACT I', label: '資訊倫理搜查線' },
  { id: 'L02', code: 'ACT II', label: 'Scratch 除錯實驗室' },
  { id: 'L03', code: 'ACT III', label: '科技法律審判庭' },
  { id: 'FINAL', code: 'FINAL BOSS', label: '終局全面防衛戰' },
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
      completedSide.reduce((acc, m) => acc + (records[m.id]?.score || 0) / 50, 0) * 10
    ) / 10;

  const totalStars = missions.reduce((acc, m) => acc + (records[m.id]?.stars || 0), 0);
  const playerLevel = 1 + completedMain.length + completedSide.length;

  const rankTitle =
    completedMain.length >= 20
      ? '👑 特勤首席審判長'
      : completedMain.length >= 14
      ? '🦅 資安高階搜查官'
      : completedMain.length >= 5
      ? '🛡️ 正式行動探員'
      : '🔰 見習特勤探員';

  const agentAvatarUri = useMemo(() => {
    const seed = `Agent_${profile.classId}_${profile.seatNo}_${profile.studentName}`;
    return createAvatar(adventurer, {
      seed,
      size: 96,
      skinColor: ['f2d3b1', 'ecad80'],
    }).toDataUri();
  }, [profile]);

  const isMissionUnlocked = (m: MissionDefinition): { unlocked: boolean; reason?: string } => {
    if (config.freePlayDemo) return { unlocked: true };

    if (m.type === 'MAIN') {
      const num = parseInt(m.id.replace('M', ''), 10);
      if (num > config.maxMainUnlocked) {
        return {
          unlocked: false,
          reason: `教官目前開放至 M${String(config.maxMainUnlocked).padStart(2, '0')}`,
        };
      }
      if (num === 1) return { unlocked: true };
      const prevId = `M${String(num - 1).padStart(2, '0')}`;
      if (!records[prevId]) {
        return { unlocked: false, reason: `需先突破 ${prevId}` };
      }
      return { unlocked: true };
    }

    if (!config.enableSideQuests) {
      return { unlocked: false, reason: '教官未開放支線' };
    }
    if (m.unlockAfterMainId && !records[m.unlockAfterMainId]) {
      return { unlocked: false, reason: `突破 ${m.unlockAfterMainId} 後解鎖` };
    }
    return { unlocked: true };
  };

  // Find current recommended next mission for the Hero Launchpad!
  const nextRecommendedMission =
    mainMissions.find((m) => !records[m.id] && isMissionUnlocked(m).unlocked) ||
    sideMissions.find((s) => !records[s.id] && isMissionUnlocked(s).unlocked) ||
    mainMissions[mainMissions.length - 1];

  const visibleChapters: ChapterId[] =
    chapterFilter === 'ALL' ? ['L01', 'L02', 'L03', 'FINAL'] : [chapterFilter];

  const chapterMeta: Record<
    ChapterId,
    { actCode: string; title: string; badge: string; accent: string }
  > = {
    L01: {
      actCode: 'SECTOR 01 // ETHICS & INCLUSION',
      title: '第 1 戰區：資訊倫理與數位包容（課本 p.136–153）',
      badge: '逆轉搜查調解庭',
      accent: 'from-cyan-500/25 via-slate-900/90 to-blue-950/40 border-cyan-400/50',
    },
    L02: {
      actCode: 'SECTOR 02 // ARRAYS, SCOPE & CLONES',
      title: '第 2 戰區：進階程式設計 — 陣列、戰車王與分身電子琴（課本 p.154–219）',
      badge: 'Scratch 戰術實驗室',
      accent: 'from-amber-500/25 via-slate-900/90 to-orange-950/40 border-amber-400/50',
    },
    L03: {
      actCode: 'SECTOR 03 // CYBERCRIMES & AI LAW',
      title: '第 3 戰區：資訊科技與相關法律（課本 p.220–237）',
      badge: '最高刑事審判庭',
      accent: 'from-rose-500/25 via-slate-900/90 to-purple-950/40 border-rose-400/50',
    },
    FINAL: {
      actCode: 'FINAL OPERATION // BOSS RAID',
      title: '終局戰區：資安全面防衛總驗收（L01 × L02 × L03 三連戰）',
      badge: '特勤最高防衛指令',
      accent: 'from-emerald-500/30 via-slate-900/90 to-cyan-950/50 border-emerald-400/60',
    },
  };

  return (
    <div className="min-h-screen p-3 sm:p-5 md:p-6 max-w-7xl mx-auto space-y-5">
      {/* 1. RPG / Tactical Game Player Profile Top HUD */}
      <header
        data-augmented-ui="tl-clip br-clip border"
        className="cyber-panel p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4"
      >
        {/* Left: Agent Avatar + LV + EXP Bar */}
        <div className="flex items-center gap-3.5">
          <div className="relative w-14 h-14 rounded-2xl border-2 border-cyan-400 bg-slate-950 overflow-hidden shrink-0 shadow-[0_0_16px_rgba(34,211,238,0.35)]">
            <img src={agentAvatarUri} alt={profile.studentName} className="w-full h-full object-cover" />
            <span className="absolute bottom-0 inset-x-0 bg-cyan-500 text-slate-950 text-[10px] font-mono font-black text-center">
              LV.{playerLevel}
            </span>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-base md:text-lg font-black text-white tracking-wide">
                {profile.studentName}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 border border-cyan-500/30 text-[11px] font-mono text-cyan-300">
                {profile.classId}-{String(profile.seatNo).padStart(2, '0')}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-bold">
                {rankTitle}
              </span>
            </div>

            {/* EXP Progress Bar + Star / Score Counters */}
            <div className="flex items-center gap-3 flex-wrap text-xs">
              <div className="flex items-center gap-2">
                <span className="font-mono text-cyan-300 font-bold">
                  主線 {completedMain.length}/20
                </span>
                <div className="w-28 sm:w-36 h-2 rounded-full bg-slate-800 overflow-hidden border border-slate-700">
                  <div
                    style={{ width: `${(completedMain.length / 20) * 100}%` }}
                    className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all"
                  />
                </div>
              </div>
              <span className="text-amber-300 font-bold flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {totalStars} / 78
              </span>
              <span className="text-emerald-300 font-bold">平均 {mainAvg} PT</span>
              <span className="text-purple-300 font-bold flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5" />
                榮譽 +{sideBonus}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Game System Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-bold border ${
              syncMode === 'CLOUD'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
                : 'bg-amber-500/15 text-amber-300 border-amber-400/40'
            }`}
          >
            {syncMode === 'CLOUD' ? '🟢 CLOUD ONLINE' : '🟡 LOCAL DEMO'}
          </span>

          <button
            type="button"
            onClick={() => {
              soundEngine.playSfx('switch');
              onToggleFreePlay();
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
              config.freePlayDemo
                ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-cyan-400/50'
            }`}
          >
            <Unlock className="w-3.5 h-3.5" />
            {config.freePlayDemo ? '全關卡解鎖：ON' : '全關卡解鎖：OFF'}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playSfx('open');
              onOpenHandbook('ethics');
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 text-xs font-bold cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            📘 法典圖鑑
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
            title="教官設定"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playSfx('click');
              onLogout();
            }}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-rose-950/80 border border-slate-700 hover:border-rose-500/50 text-xs font-bold text-slate-300 hover:text-rose-200 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            標題畫面
          </button>
        </div>
      </header>

      {/* 2. NEXT OPERATION HERO LAUNCHPAD (Tactical Briefing Deck) */}
      {nextRecommendedMission && (
        <section
          data-augmented-ui="tl-clip tr-clip br-clip bl-clip border"
          className="cyber-panel p-5 relative overflow-hidden bg-gradient-to-r from-cyan-950/60 via-slate-900/95 to-indigo-950/60"
        >
          <div className="flex flex-col md:flex-row items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <div className="hidden sm:block">
                <CharacterPortrait
                  characterId="commander_lin"
                  expression="confident"
                  size="md"
                />
              </div>
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[11px] font-mono font-black tracking-wider">
                  <Flame className="w-3.5 h-3.5" />
                  PRIORITY OPERATION // 當前優先出擊指令
                </div>
                <h2 className="text-xl md:text-2xl font-black text-white">
                  {nextRecommendedMission.id}《{nextRecommendedMission.title}》
                </h2>
                <p className="text-xs md:text-sm text-cyan-100/85 max-w-2xl">
                  {nextRecommendedMission.subtitle}（{nextRecommendedMission.bookPages}）
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playObjectionSting();
                onSelectMission(nextRecommendedMission);
              }}
              data-augmented-ui="tl-clip br-clip border"
              className="game-btn-primary px-7 py-3.5 text-white font-black text-sm md:text-base tracking-wider flex items-center gap-2.5 shrink-0 cursor-pointer transform hover:scale-105 transition"
            >
              <Crosshair className="w-5 h-5 text-amber-300" />
              立即出擊 DEPLOY ➔
            </button>
          </div>
        </section>
      )}

      {/* 3. Sector Selector Tabs */}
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
              className={`px-4 py-2 rounded-xl text-xs md:text-sm font-black border transition cursor-pointer flex items-center gap-2 ${
                active
                  ? 'bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 border-white shadow-[0_0_20px_rgba(34,211,238,0.35)]'
                  : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:border-cyan-500/50'
              }`}
            >
              <span className={`font-mono text-[10px] ${active ? 'text-slate-900' : 'text-cyan-400'}`}>
                [{tab.code}]
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* 4. Tactical Sector Stage Cards */}
      <div className="space-y-8 pb-8">
        {visibleChapters.map((chId) => {
          const chMains = mainMissions.filter((m) => m.chapter === chId);
          const chSides = sideMissions.filter((m) => m.chapter === chId);
          const meta = chapterMeta[chId];

          return (
            <section key={chId} className="space-y-4">
              <div
                className={`p-4 rounded-2xl bg-gradient-to-r ${meta.accent} border flex flex-col md:flex-row md:items-center justify-between gap-2`}
              >
                <div>
                  <div className="text-[11px] font-mono font-bold tracking-widest text-cyan-300">
                    {meta.actCode}
                  </div>
                  <h2 className="text-base md:text-lg font-black text-white">{meta.title}</h2>
                </div>
                <span className="px-3 py-1 rounded-lg bg-slate-950/85 text-amber-300 text-xs font-mono font-bold border border-amber-400/40 self-start md:self-auto">
                  {meta.badge}
                </span>
              </div>

              {/* Main Mission Stage Nodes */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {chMains.map((m) => {
                  const rec = records[m.id];
                  const status = isMissionUnlocked(m);
                  const isCurrentTarget = nextRecommendedMission?.id === m.id && !rec;

                  return (
                    <div
                      key={m.id}
                      data-augmented-ui="tl-clip br-clip border"
                      className={`cyber-panel p-4 flex flex-col justify-between relative transition ${
                        status.unlocked
                          ? 'hover:-translate-y-1 hover:shadow-[0_12px_30px_rgba(34,211,238,0.18)]'
                          : 'opacity-60 grayscale-[35%]'
                      } ${isCurrentTarget ? 'ring-2 ring-amber-400/80' : ''}`}
                    >
                      {rec && (
                        <div className="absolute top-3 right-3 px-2 py-0.5 rounded border border-emerald-400/70 bg-emerald-950/90 text-emerald-300 font-mono text-[10px] font-black tracking-wider rotate-3">
                          ✓ CLEAR
                        </div>
                      )}
                      {isCurrentTarget && (
                        <div className="absolute top-3 right-3 px-2 py-0.5 rounded border border-amber-400 bg-amber-500 text-slate-950 font-mono text-[10px] font-black animate-pulse">
                          TARGET
                        </div>
                      )}

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-300 font-mono text-xs font-black">
                            STAGE {m.id}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                            {m.panelMode === 'SCRATCH_LAB' ? (
                              <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                            ) : (
                              <Gavel className="w-3.5 h-3.5 text-amber-400" />
                            )}
                            {m.bookPages}
                          </span>
                        </div>

                        <h3 className="text-base font-black text-white mt-2.5">{m.title}</h3>
                        <p className="text-xs text-slate-300 mt-1 line-clamp-2 leading-relaxed">
                          {m.subtitle}
                        </p>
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
                            <span className="text-xs font-mono font-black text-emerald-300">
                              {rec.score} PT
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] font-mono text-slate-500">
                            EST. 10 MIN
                          </span>
                        )}

                        {status.unlocked ? (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playSfx('confirm');
                              onSelectMission(m);
                            }}
                            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg font-black text-xs shadow cursor-pointer transition ${
                              rec
                                ? 'bg-slate-800 hover:bg-cyan-500 text-cyan-200 hover:text-slate-950 border border-cyan-500/40'
                                : 'bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950'
                            }`}
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            {rec ? 'REPLAY' : 'DEPLOY'}
                          </button>
                        ) : (
                          <span className="flex items-center gap-1 text-[11px] text-slate-400 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
                            <Lock className="w-3.5 h-3.5 text-slate-500" />
                            {status.reason}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Gold EX-STAGE Side Quests */}
              {chSides.length > 0 && (
                <div className="pl-3 md:pl-6 border-l-4 border-amber-400/70 space-y-2.5 pt-1">
                  <div className="text-xs font-black text-amber-300 flex items-center gap-1.5 font-mono">
                    <Sparkles className="w-4 h-4" />
                    ★ EX-STAGE BONUS OPERATIONS // 進階榮譽支線（選修加分・不阻擋主線）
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
                            status.unlocked ? 'hover:-translate-y-0.5 transition' : 'opacity-60'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2.5 py-0.5 rounded bg-amber-500/25 border border-amber-400/60 text-amber-200 font-mono text-xs font-black">
                                ★ EX-{s.id}
                              </span>
                              <span className="text-[11px] font-mono text-amber-200/80">
                                {s.bookPages}
                              </span>
                            </div>
                            <h3 className="text-base font-black text-white mt-2">{s.title}</h3>
                            <p className="text-xs text-amber-100/80 mt-1">{s.subtitle}</p>
                          </div>

                          <div className="mt-4 pt-3 border-t border-amber-500/25 flex items-center justify-between">
                            {rec ? (
                              <span className="text-xs font-mono font-black text-amber-300">
                                ★ {rec.stars}/3 ｜ BEST {rec.score} PT
                              </span>
                            ) : (
                              <span className="text-[11px] font-mono text-amber-200/70">
                                UNLOCKS AFTER {s.unlockAfterMainId}
                              </span>
                            )}

                            {status.unlocked ? (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playSfx('confirm');
                                  onSelectMission(s);
                                }}
                                className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5 fill-current" />
                                {rec ? 'REPLAY' : 'CHALLENGE'}
                              </button>
                            ) : (
                              <span className="flex items-center gap-1 text-[11px] text-amber-200/70 bg-black/45 px-2.5 py-1 rounded-lg border border-amber-500/30">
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
