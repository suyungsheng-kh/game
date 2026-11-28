import React, { useState, useMemo } from 'react';
import { createAvatar } from '@dicebear/core';
import { adventurer } from '@dicebear/collection';
import {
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
  { id: 'ALL', code: '全卷宗', label: '全案件佈告欄 (26)' },
  { id: 'L01', code: '第一卷', label: '資訊倫理調解庭' },
  { id: 'L02', code: '第二卷', label: 'Scratch 機關證物室' },
  { id: 'L03', code: '第三卷', label: '科技法律審判庭' },
  { id: 'FINAL', code: '終局卷', label: '最高法庭總決戰' },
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
      ? '🦅 資深王牌搜查官'
      : completedMain.length >= 5
      ? '⚖️ 正式法庭搜查官'
      : '🔰 見習特勤搜查官';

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
          reason: `老師目前開放至 M${String(config.maxMainUnlocked).padStart(2, '0')}`,
        };
      }
      if (num === 1) return { unlocked: true };
      const prevId = `M${String(num - 1).padStart(2, '0')}`;
      if (!records[prevId]) {
        return { unlocked: false, reason: `需先結案 ${prevId}` };
      }
      return { unlocked: true };
    }

    if (!config.enableSideQuests) {
      return { unlocked: false, reason: '未開放特別卷' };
    }
    if (m.unlockAfterMainId && !records[m.unlockAfterMainId]) {
      return { unlocked: false, reason: `結案 ${m.unlockAfterMainId} 後解鎖` };
    }
    return { unlocked: true };
  };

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
      actCode: 'CASE FILE I ‧ 資訊倫理與數位包容',
      title: '第一卷：資訊倫理與網路禮儀調解庭（課本 p.136–153）',
      badge: '調解與倫理審查庭',
      accent: 'from-[#3a281c] via-[#2a1f1a] to-[#1f2638] border-[#c89646]',
    },
    L02: {
      actCode: 'CASE FILE II ‧ 陣列清單、角色變數與分身',
      title: '第二卷：Scratch 機關證物鑑定室（課本 p.154–219）',
      badge: '戰車王 × 電子琴機關室',
      accent: 'from-[#3f2c16] via-[#2b2017] to-[#212636] border-[#d97706]',
    },
    L03: {
      actCode: 'CASE FILE III ‧ 電腦犯罪、著作權與個資法',
      title: '第三卷：資訊科技刑事與法規審判庭（課本 p.220–237）',
      badge: '最高法規舉證庭',
      accent: 'from-[#421c22] via-[#2b181d] to-[#1e2334] border-[#dc2626]',
    },
    FINAL: {
      actCode: 'FINAL VERDICT ‧ 跨章節總決戰',
      title: '終局卷：資安全面防衛最高審判（L01 × L02 × L03）',
      badge: '期末總驗收開庭',
      accent: 'from-[#452715] via-[#341919] to-[#1a2824] border-[#fbbf24]',
    },
  };

  return (
    <div className="min-h-screen p-3 sm:p-5 md:p-6 max-w-7xl mx-auto space-y-5">
      {/* 1. Walnut & Brass Detective Status Header */}
      <header className="cyber-panel p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="relative w-14 h-14 rounded-2xl border-2 border-[#d49b3b] bg-[#f5e6c8] overflow-hidden shrink-0 shadow-md">
            <img src={agentAvatarUri} alt={profile.studentName} className="w-full h-full object-cover" />
            <span className="absolute bottom-0 inset-x-0 bg-[#991b1b] text-amber-100 text-[10px] font-black text-center">
              LV.{playerLevel}
            </span>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-base md:text-lg font-black text-amber-50 tracking-wide">
                {profile.studentName}
              </span>
              <span className="px-2 py-0.5 rounded bg-[#18120f] border border-[#b8863b]/50 text-xs font-bold text-amber-200">
                {profile.classId} 班 {String(profile.seatNo).padStart(2, '0')} 號
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-bold">
                {rankTitle}
              </span>
            </div>

            <div className="flex items-center gap-3.5 flex-wrap text-xs">
              <div className="flex items-center gap-2">
                <span className="text-amber-200 font-bold">
                  主線結案 {completedMain.length}/20
                </span>
                <div className="w-28 sm:w-36 h-2.5 rounded-full bg-[#16110e] overflow-hidden border border-[#8c6732]/60">
                  <div
                    style={{ width: `${(completedMain.length / 20) * 100}%` }}
                    className="h-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all"
                  />
                </div>
              </div>
              <span className="text-amber-300 font-bold flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {totalStars} / 78 星
              </span>
              <span className="text-emerald-300 font-bold">平均 {mainAvg} 分</span>
              <span className="text-amber-200 font-bold flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                特別卷加分 +{sideBonus}
              </span>
            </div>
          </div>
        </div>

        {/* Right Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border ${
              syncMode === 'CLOUD'
                ? 'bg-emerald-900/50 text-emerald-200 border-emerald-400/50'
                : 'bg-amber-900/40 text-amber-200 border-amber-400/40'
            }`}
          >
            {syncMode === 'CLOUD' ? '🟢 雲端試算表連線' : '📜 本機展示模式'}
          </span>

          <button
            type="button"
            onClick={() => {
              soundEngine.playSfx('switch');
              onToggleFreePlay();
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
              config.freePlayDemo
                ? 'bg-emerald-800/70 border-emerald-400 text-emerald-100'
                : 'bg-[#221914] border-[#8c6732]/60 text-amber-100/85 hover:border-amber-400'
            }`}
          >
            <Unlock className="w-3.5 h-3.5 text-amber-400" />
            {config.freePlayDemo ? '自由跳關：開啟' : '自由跳關：關閉'}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playSfx('open');
              onOpenHandbook('ethics');
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#3c291b] hover:bg-[#4e3523] border border-[#d49b3b] text-amber-100 text-xs font-bold cursor-pointer shadow"
          >
            <BookOpen className="w-4 h-4 text-amber-400" />
            📘 六法小本本
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="p-2 rounded-xl bg-[#221914] hover:bg-[#33251d] border border-[#8c6732]/60 text-amber-200 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playSfx('click');
              onOpenSettings();
            }}
            className="p-2 rounded-xl bg-[#221914] hover:bg-[#33251d] border border-[#8c6732]/60 text-amber-200 cursor-pointer"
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
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#221914] hover:bg-rose-950 border border-[#8c6732]/60 hover:border-rose-400 text-xs font-bold text-amber-100 hover:text-rose-100 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            返回標題
          </button>
        </div>
      </header>

      {/* 2. Warm Cream Parchment Next Case Launchpad */}
      {nextRecommendedMission && (
        <section className="parchment-card p-5 flex flex-col md:flex-row items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="hidden sm:block">
              <CharacterPortrait
                characterId="commander_lin"
                expression="confident"
                size="md"
              />
            </div>
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-rose-700 text-white text-xs font-black tracking-wide">
                <Flame className="w-3.5 h-3.5" />
                當前待審重點卷宗（NEXT CASE）
              </div>
              <h2 className="text-xl md:text-2xl font-black text-[#26180d]">
                {nextRecommendedMission.id}《{nextRecommendedMission.title}》
              </h2>
              <p className="text-xs md:text-sm text-[#4f3824] font-medium max-w-2xl">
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
            className="game-btn-primary px-7 py-3.5 text-white font-black text-sm md:text-base tracking-wider flex items-center gap-2.5 shrink-0 cursor-pointer"
          >
            <Gavel className="w-5 h-5 text-amber-300" />
            立即開庭審理 ➔
          </button>
        </section>
      )}

      {/* 3. Manila / Brass Case Folder Tabs */}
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
              className={`px-4 py-2 rounded-xl text-xs md:text-sm font-black border-2 transition cursor-pointer flex items-center gap-2 ${
                active
                  ? 'bg-[#f8edd4] text-[#2c1d10] border-[#d97706] shadow-lg'
                  : 'bg-[#261d18] text-amber-100/85 border-[#78592b]/60 hover:border-amber-400'
              }`}
            >
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                  active ? 'bg-amber-700 text-white' : 'bg-[#3b2b20] text-amber-300'
                }`}
              >
                {tab.code}
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* 4. Case Dossier Grid */}
      <div className="space-y-8 pb-8">
        {visibleChapters.map((chId) => {
          const chMains = mainMissions.filter((m) => m.chapter === chId);
          const chSides = sideMissions.filter((m) => m.chapter === chId);
          const meta = chapterMeta[chId];

          return (
            <section key={chId} className="space-y-4">
              <div
                className={`p-4 rounded-2xl bg-gradient-to-r ${meta.accent} border-2 flex flex-col md:flex-row md:items-center justify-between gap-2 shadow-md`}
              >
                <div>
                  <div className="text-[11px] font-bold tracking-wider text-amber-300">
                    {meta.actCode}
                  </div>
                  <h2 className="text-base md:text-lg font-black text-amber-50">{meta.title}</h2>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#1a130f]/90 text-amber-200 text-xs font-bold border border-amber-400/40 self-start md:self-auto">
                  {meta.badge}
                </span>
              </div>

              {/* Main Case Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {chMains.map((m) => {
                  const rec = records[m.id];
                  const status = isMissionUnlocked(m);
                  const isCurrentTarget = nextRecommendedMission?.id === m.id && !rec;

                  return (
                    <div
                      key={m.id}
                      className={`cyber-panel p-4 flex flex-col justify-between relative transition ${
                        status.unlocked
                          ? 'hover:-translate-y-1 hover:border-amber-300'
                          : 'opacity-60 grayscale-[30%]'
                      } ${isCurrentTarget ? 'ring-2 ring-amber-400' : ''}`}
                    >
                      {rec && (
                        <div className="absolute top-3 right-3 px-2.5 py-0.5 rounded border-2 border-rose-400 bg-rose-900/90 text-rose-100 text-[11px] font-black tracking-wider -rotate-6 shadow">
                          【結案】
                        </div>
                      )}
                      {isCurrentTarget && (
                        <div className="absolute top-3 right-3 px-2.5 py-0.5 rounded bg-amber-400 text-[#26180d] text-[11px] font-black animate-pulse">
                          待審中
                        </div>
                      )}

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded bg-[#422e1d] border border-[#c89646]/60 text-amber-200 font-mono text-xs font-black">
                            卷宗 {m.id}
                          </span>
                          <span className="text-[11px] text-amber-200/75 flex items-center gap-1">
                            {m.panelMode === 'SCRATCH_LAB' ? (
                              <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Gavel className="w-3.5 h-3.5 text-amber-400" />
                            )}
                            {m.bookPages}
                          </span>
                        </div>

                        <h3 className="text-base font-black text-amber-50 mt-2.5">{m.title}</h3>
                        <p className="text-xs text-amber-100/75 mt-1 line-clamp-2 leading-relaxed">
                          {m.subtitle}
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-[#78592b]/40 flex items-center justify-between">
                        {rec ? (
                          <div className="flex items-center gap-2">
                            <div className="flex text-amber-400">
                              {Array.from({ length: 3 }, (_, i) => (
                                <Star
                                  key={i}
                                  className={`w-4 h-4 ${
                                    i < rec.stars ? 'fill-amber-400' : 'text-stone-600'
                                  }`}
                                />
                              ))}
                            </div>
                            <span className="text-xs font-black text-emerald-300">
                              {rec.score} 分
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-amber-200/50">預計 10 分鐘</span>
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
                                ? 'bg-[#3d2b1d] hover:bg-amber-500 text-amber-100 hover:text-stone-950 border border-[#c89646]/60'
                                : 'bg-gradient-to-b from-[#dc2626] to-[#991b1b] hover:brightness-110 text-white border border-amber-300'
                            }`}
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            {rec ? '重審卷宗' : '開庭調查'}
                          </button>
                        ) : (
                          <span className="flex items-center gap-1 text-[11px] text-amber-200/60 bg-[#18120f] px-2.5 py-1 rounded-lg border border-[#574124]/60">
                            <Lock className="w-3.5 h-3.5" />
                            {status.reason}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Gold Bonus Dossiers */}
              {chSides.length > 0 && (
                <div className="pl-3 md:pl-6 border-l-4 border-amber-400/80 space-y-2.5 pt-1">
                  <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    ⭐ 特別懸賞卷宗（選修榮譽加分・未完成不阻擋主線推進）
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {chSides.map((s) => {
                      const rec = records[s.id];
                      const status = isMissionUnlocked(s);
                      return (
                        <div
                          key={s.id}
                          className={`cyber-panel-gold p-4 flex flex-col justify-between ${
                            status.unlocked ? 'hover:-translate-y-0.5 transition' : 'opacity-60'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2.5 py-0.5 rounded bg-amber-500/25 border border-amber-300/60 text-amber-100 font-mono text-xs font-black">
                                ⭐ 特別卷 {s.id}
                              </span>
                              <span className="text-[11px] text-amber-200/85">{s.bookPages}</span>
                            </div>
                            <h3 className="text-base font-black text-amber-50 mt-2">{s.title}</h3>
                            <p className="text-xs text-amber-100/80 mt-1">{s.subtitle}</p>
                          </div>

                          <div className="mt-4 pt-3 border-t border-amber-400/25 flex items-center justify-between">
                            {rec ? (
                              <span className="text-xs font-black text-amber-300">
                                ★ {rec.stars} 星 ｜ 最高 {rec.score} 分
                              </span>
                            ) : (
                              <span className="text-[11px] text-amber-200/75">
                                建議於 {s.unlockAfterMainId} 結案後挑戰
                              </span>
                            )}

                            {status.unlocked ? (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playSfx('confirm');
                                  onSelectMission(s);
                                }}
                                className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-xs shadow cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5 fill-current" />
                                {rec ? '再次挑戰' : '挑戰特別卷'}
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
