import React, { useEffect, useRef, useState, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  FlaskConical,
  Infinity as InfinityIcon,
  Lightbulb,
  PlusCircle,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  applyPour,
  canPour,
  countCompletedTubes,
  isSortWon,
  isTubeComplete,
  makeInitialSortState,
  POTION_PALETTES,
  PotionColor,
  solveSortState,
  SORT_LEVELS,
  SortLevelDef,
  SortSimState,
  TUBE_CAPACITY,
} from './sortEngine';
import {
  drawChapterBackdrop,
  drawComicCallout,
  drawStickmanSpeechBubble,
  type ArcadeChapter,
} from './arcadeArt';
import {
  addSharedWalletCoins,
  arcadeBgm,
  drawSharedParticle,
  haptic,
  playComboChime,
  playSharedSfx,
  recordStreakLoss,
} from './arcadeJuice';
import { useStageFit } from './useStageFit';
import { drawCharacter } from './stickmanCharacter';
import { sound } from './audio';

const CANVAS_W = 760;
const CANVAS_H = 510;

interface TubeRect {
  idx: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface PourAnim {
  from: number;
  to: number;
  color: PotionColor;
  count: number;
  progress: number; // 0..1
  nextState: SortSimState;
  unlockedAny: boolean;
  completedDst: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  r: number;
}

interface Callout {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface SortGameProps {
  level: SortLevelDef;
  onBack: () => void;
  onLevelClear: (levelId: number, stars: number, coins: number, moves: number, perfectTubes: number) => void;
  onNextLevel?: () => void;
  onRemixLevel?: () => void;
  activeMutatorBadge?: string | null;
  endlessInfo?: { floor: number; bestFloor: number; onNextEndless: () => void };
  challengeMode?: {
    stageNum: number;
    totalStages: number;
    elapsedSec: number;
    onStageClear: () => void;
  };
}

function computeTubeLayout(count: number): TubeRect[] {
  const rects: TubeRect[] = [];
  const twoRows = count > 6;
  const topCount = twoRows ? Math.ceil(count / 2) : count;
  const botCount = twoRows ? count - topCount : 0;

  const tubeW = twoRows ? 54 : 62;
  const tubeH = twoRows ? 156 : 196;
  const areaLeft = 148; // Leave scenic workbench room on the left for our 2.5D Stickman Chemist!
  const areaW = CANVAS_W - areaLeft - 24;

  const placeRow = (n: number, startIdx: number, rowY: number) => {
    const gap = Math.min(28, Math.max(12, (areaW - n * tubeW) / Math.max(1, n + 1)));
    const totalW = n * tubeW + (n - 1) * gap;
    const startX = areaLeft + (areaW - totalW) * 0.5;
    for (let i = 0; i < n; i++) {
      rects.push({
        idx: startIdx + i,
        x: startX + i * (tubeW + gap),
        y: rowY,
        w: tubeW,
        h: tubeH,
      });
    }
  };

  if (twoRows) {
    placeRow(topCount, 0, 74);
    placeRow(botCount, topCount, 276);
  } else {
    placeRow(topCount, 0, 178);
  }
  return rects;
}

export const SortGame: React.FC<SortGameProps> = ({
  level,
  onBack,
  onLevelClear,
  onNextLevel,
  onRemixLevel,
  activeMutatorBadge,
  endlessInfo,
  challengeMode,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stageRef, stageFit] = useStageFit(760 / 510);
  const [simState, setSimState] = useState<SortSimState>(() => makeInitialSortState(level));
  const [history, setHistory] = useState<SortSimState[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [hintMove, setHintMove] = useState<{ from: number; to: number } | null>(null);
  const [usedHint, setUsedHint] = useState(false);
  const [status, setStatus] = useState<'playing' | 'won'>('playing');
  const [earnedStars, setEarnedStars] = useState(3);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const [luckyColor, setLuckyColor] = useState<PotionColor | null>(null);
  const [luckyClaimed, setLuckyClaimed] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => sound.muted || arcadeBgm.isMuted());
  const luckyColorRef = useRef<PotionColor | null>(null);
  luckyColorRef.current = luckyColor;
  const luckyClaimedRef = useRef(false);
  luckyClaimedRef.current = luckyClaimed;

  const handleToggleMute = () => {
    const next = !muted;
    sound.muted = next;
    if (arcadeBgm.isMuted() !== next) arcadeBgm.toggleMute();
    setMuted(next);
  };

  const stateRef = useRef(simState);
  stateRef.current = simState;
  const selectedRef = useRef<number | null>(selectedIdx);
  selectedRef.current = selectedIdx;
  const hintRef = useRef<{ from: number; to: number } | null>(hintMove);
  hintRef.current = hintMove;
  const statusRef = useRef(status);
  statusRef.current = status;

  const rtRef = useRef<{
    pour: PourAnim | null;
    sparks: Spark[];
    callouts: Callout[];
    shake: number;
    flashAlpha: number;
    combo: number;
    cheerTimer: number;
    s1Guide: { from: number; to: number } | null;
  }>({
    pour: null,
    sparks: [],
    callouts: [],
    shake: 0,
    flashAlpha: 0,
    combo: 0,
    cheerTimer: 0,
    s1Guide: null,
  });

  const resetStage = useCallback((lvl: SortLevelDef) => {
    const fresh = makeInitialSortState(lvl);
    setSimState(fresh);
    stateRef.current = fresh;
    setHistory([]);
    setSelectedIdx(null);
    selectedRef.current = null;
    setHintMove(null);
    hintRef.current = null;
    setUsedHint(false);
    setStatus('playing');
    statusRef.current = 'playing';
    const guide = lvl.id === 1 ? solveSortState(fresh, 1200).firstMove : null;
    const presentColors = Array.from(new Set(lvl.tubes.flat()));
    const rolledLucky =
      !challengeMode && presentColors.length > 0 && Math.random() < 0.55
        ? presentColors[Math.floor(Math.random() * presentColors.length)]
        : null;
    setLuckyColor(rolledLucky);
    setLuckyClaimed(false);
    luckyColorRef.current = rolledLucky;
    luckyClaimedRef.current = false;
    rtRef.current = {
      pour: null,
      sparks: [],
      callouts: [],
      shake: 0,
      flashAlpha: 0,
      combo: 0,
      cheerTimer: 0,
      s1Guide: guide,
    };
    arcadeBgm.setIntense(false);
  }, []);

  useEffect(() => {
    resetStage(level);
  }, [level, resetStage]);

  const spawnSparks = (x: number, y: number, color: string, count = 14) => {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 65 + Math.random() * 145;
      rtRef.current.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 65,
        color,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.25,
        r: 3 + Math.random() * 3.5,
      });
    }
  };

  const handleUndo = useCallback(() => {
    if (statusRef.current !== 'playing' || rtRef.current.pour || history.length === 0) return;
    sound.playClick();
    haptic('tap');
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setSimState(prev);
    stateRef.current = prev;
    setSelectedIdx(null);
    setHintMove(null);
  }, [history]);

  const handleHint = () => {
    if (statusRef.current !== 'playing' || rtRef.current.pour) return;
    sound.playClick();
    setUsedHint(true);
    const res = solveSortState(stateRef.current, 7000);
    if (res.solvable && res.firstMove) {
      setHintMove(res.firstMove);
      setSelectedIdx(res.firstMove.from);
    } else {
      sound.playInvalid();
      rtRef.current.callouts.push({
        x: CANVAS_W * 0.58,
        y: 90,
        text: '卡住了！點 +1 空管 或 Z 悔棋！',
        color: '#fda4af',
        life: 0,
        maxLife: 1.5,
      });
    }
  };

  const handleExtraTube = () => {
    if (statusRef.current !== 'playing' || rtRef.current.pour || stateRef.current.extraTubeUsed) return;
    sound.playTubeComplete();
    haptic('good');
    setHistory((h) => [...h, stateRef.current]);
    const next: SortSimState = {
      tubes: [...stateRef.current.tubes.map((t) => [...t]), []],
      hidden: [...stateRef.current.hidden.map((h) => [...h]), []],
      locked: [...stateRef.current.locked, false],
      moves: stateRef.current.moves,
      extraTubeUsed: true,
    };
    setSimState(next);
    stateRef.current = next;
    setSelectedIdx(null);
    setHintMove(null);
    rtRef.current.callouts.push({
      x: CANVAS_W * 0.58,
      y: 80,
      text: '🧪 召喚救援空試管！',
      color: '#6ee7b7',
      life: 0,
      maxLife: 1.2,
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') {
        sound.playClick();
        recordStreakLoss('sort');
        resetStage(level);
      } else if (e.key === 'z' || e.key === 'Z') {
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [level, resetStage, handleUndo]);

  const handleTubeClick = (idx: number) => {
    if (statusRef.current !== 'playing' || rtRef.current.pour) return;
    const st = stateRef.current;
    if (st.locked[idx]) {
      sound.playInvalid();
      haptic('hit');
      rtRef.current.shake = 5;
      const rects = computeTubeLayout(st.tubes.length);
      const r = rects[idx];
      if (r) {
        rtRef.current.callouts.push({
          x: r.x + r.w * 0.5,
          y: r.y - 12,
          text: '🔒 完成任意純色試管即解封！',
          color: '#fde047',
          life: 0,
          maxLife: 1.2,
        });
      }
      return;
    }

    const sel = selectedRef.current;
    if (sel === null) {
      if (st.tubes[idx].length === 0 || isTubeComplete(st.tubes[idx])) return;
      sound.playGlassSelect();
      playSharedSfx('glass', 0.28);
      haptic('tap');
      setSelectedIdx(idx);
      return;
    }

    if (sel === idx) {
      sound.playClick();
      setSelectedIdx(null);
      return;
    }

    const res = applyPour(st, sel, idx);
    if (!res) {
      // Switch selection cleanly if clicking another non-empty tube, else shake
      if (st.tubes[idx].length > 0 && !isTubeComplete(st.tubes[idx])) {
        sound.playGlassSelect();
      playSharedSfx('glass', 0.28);
        haptic('tap');
        setSelectedIdx(idx);
      } else {
        sound.playInvalid();
        haptic('hit');
        rtRef.current.shake = 4;
        setSelectedIdx(null);
      }
      return;
    }

    const topCol = st.tubes[sel][st.tubes[sel].length - 1];
    setHistory((h) => [...h, st]);
    setSelectedIdx(null);
    setHintMove(null);
    sound.playPour(res.poured);
    haptic('good');
    rtRef.current.pour = {
      from: sel,
      to: idx,
      color: topCol,
      count: res.poured,
      progress: 0,
      nextState: res.next,
      unlockedAny: res.unlockedAny,
      completedDst: res.completedDst,
    };
  };

  // Main 60FPS Render & Pour Animation Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.035, (now - lastTs) / 1000);
      lastTs = now;
      const nowSec = now / 1000;
      const rt = rtRef.current;

      if (rt.shake > 0) rt.shake = Math.max(0, rt.shake - dt * 26);
      if (rt.flashAlpha > 0) rt.flashAlpha = Math.max(0, rt.flashAlpha - dt * 2.4);
      if (rt.cheerTimer > 0) rt.cheerTimer = Math.max(0, rt.cheerTimer - dt);

      // Advance active pouring arc animation (+ continuous splash droplets into dst tube!)
      if (rt.pour) {
        rt.pour.progress += dt * 2.7;
        if (Math.random() < 0.55) {
          const rects = computeTubeLayout(stateRef.current.tubes.length);
          const dstR = rects[rt.pour.to];
          if (dstR) {
            const pal = POTION_PALETTES[rt.pour.color];
            const fillRatio = (stateRef.current.tubes[rt.pour.to].length + rt.pour.count * rt.pour.progress) / TUBE_CAPACITY;
            const splashY = dstR.y + dstR.h - 8 - (dstR.h - 18) * fillRatio;
            rt.sparks.push({
              x: dstR.x + dstR.w * 0.5 + (Math.random() - 0.5) * 14,
              y: splashY,
              vx: (Math.random() - 0.5) * 65,
              vy: -55 - Math.random() * 55,
              color: pal.top,
              life: 0,
              maxLife: 0.28,
              r: 2.6,
            });
          }
        }
        if (rt.pour.progress >= 1) {
          const done = rt.pour;
          rt.pour = null;
          setSimState(done.nextState);
          stateRef.current = done.nextState;

          const rects = computeTubeLayout(done.nextState.tubes.length);
          const dstR = rects[done.to];
          const pal = POTION_PALETTES[done.color];

          if (done.completedDst && dstR) {
            rt.combo += 1;
            rt.cheerTimer = 1.2;
            rt.flashAlpha = 0.26;
            rt.shake = Math.max(rt.shake, 4.5);
            sound.playTubeComplete();
            playComboChime(rt.combo + 1);
            haptic('combo');
            const isLuckyHit =
              luckyColorRef.current !== null &&
              !luckyClaimedRef.current &&
              done.color === luckyColorRef.current;
            if (isLuckyHit) {
              luckyClaimedRef.current = true;
              setLuckyClaimed(true);
              addSharedWalletCoins(70);
              confetti({ particleCount: 45, spread: 65, origin: { y: 0.55 } });
            }
            spawnSparks(dstR.x + dstR.w * 0.5, dstR.y + 12, pal.top, isLuckyHit ? 34 : 24);
            rt.callouts.push({
              x: dstR.x + dstR.w * 0.5,
              y: dstR.y - 12,
              text: isLuckyHit
                ? '✨ 幸運魔藥純化 +70💰!'
                : done.unlockedAny
                  ? '🔓 純化完成！木塞解封！'
                  : rt.combo >= 2
                    ? `🌈 連鎖純化 ×${rt.combo}!!`
                    : '✨ PURE!! 完美純化！',
              color: '#fde047',
              life: 0,
              maxLife: 1.25,
            });
          } else if (dstR) {
            spawnSparks(dstR.x + dstR.w * 0.5, dstR.y + 24, pal.top, 6);
          }

          if (isSortWon(done.nextState.tubes) && statusRef.current === 'playing') {
            statusRef.current = 'won';
            setStatus('won');
            sound.playWin();
            haptic('win');
            confetti({ particleCount: 85, spread: 78, origin: { y: 0.58 } });
            let stars = 3;
            if (done.nextState.moves > level.parMoves * 1.4 || usedHint || done.nextState.extraTubeUsed) stars = 2;
            if (done.nextState.moves > level.parMoves * 2.0) stars = 1;
            const perfectTubes = countCompletedTubes(done.nextState.tubes);
            const coins = stars * 38 + perfectTubes * 6;
            setEarnedStars(stars);
            setEarnedCoins(coins);
            onLevelClear(level.id, stars, coins, done.nextState.moves, perfectTubes);
            if (challengeMode) {
              window.setTimeout(() => challengeMode.onStageClear(), 650);
            }
          }
        }
      }

      for (let i = rt.sparks.length - 1; i >= 0; i--) {
        const sp = rt.sparks[i];
        sp.life += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 320 * dt;
        if (sp.life >= sp.maxLife) rt.sparks.splice(i, 1);
      }
      for (let i = rt.callouts.length - 1; i >= 0; i--) {
        rt.callouts[i].life += dt;
        if (rt.callouts[i].life >= rt.callouts[i].maxLife) rt.callouts.splice(i, 1);
      }

      // Render Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          if (canvas.width !== CANVAS_W * dpr || canvas.height !== CANVAS_H * dpr) {
            canvas.width = CANVAS_W * dpr;
            canvas.height = CANVAS_H * dpr;
          }
          ctx.save();
          ctx.scale(dpr, dpr);
          if (rt.shake > 0) {
            ctx.translate((Math.random() - 0.5) * rt.shake, (Math.random() - 0.5) * rt.shake);
          }

          const chapter: ArcadeChapter = level.chapter;
          drawChapterBackdrop(ctx, CANVAS_W, CANVAS_H, chapter, nowSec, CANVAS_H * 0.84, false, true);

          // Chapter 3 Rotating Golden Alchemy Rune Circle behind tubes!
          if (chapter === 3) {
            ctx.save();
            ctx.translate(CANVAS_W * 0.58, CANVAS_H * 0.52);
            ctx.rotate(nowSec * 0.25);
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.22)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, 175, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(0, 0, 148, 0, Math.PI * 2);
            ctx.stroke();
            for (let k = 0; k < 6; k++) {
              const a = (k * Math.PI) / 3;
              ctx.beginPath();
              ctx.moveTo(Math.cos(a) * 148, Math.sin(a) * 148);
              ctx.lineTo(Math.cos(a + 2.094) * 148, Math.sin(a + 2.094) * 148);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Warm Mahogany Alchemy Workbench Floor
          const deskGrad = ctx.createLinearGradient(0, CANVAS_H - 64, 0, CANVAS_H);
          deskGrad.addColorStop(0, '#451a03');
          deskGrad.addColorStop(0.18, '#2c1208');
          deskGrad.addColorStop(1, '#120806');
          ctx.fillStyle = deskGrad;
          ctx.fillRect(0, CANVAS_H - 64, CANVAS_W, 64);
          ctx.fillStyle = '#f59e0b';
          ctx.globalAlpha = 0.35;
          ctx.fillRect(0, CANVAS_H - 64, CANVAS_W, 3);
          ctx.globalAlpha = 1;

          // 2.5D Volumetric Stickman Alchemist standing on the left workbench!
          const cheering = statusRef.current === 'won' || rt.cheerTimer > 0;
          drawCharacter(ctx, {
            x: 74,
            y: CANVAS_H - 52,
            scale: 2.1,
            role: 'hero',
            pose: cheering ? 'cheer' : rt.pour ? 'pour' : 'hold',
            face: cheering ? 'happy' : rt.pour ? 'focus' : 'calm',
            item: 'flask',
            itemColor: rt.pour ? POTION_PALETTES[rt.pour.color].top : '#a855f7',
            timeSec: nowSec,
            headScale: 1.1,
          });
          // Living Reactive Chemist Speech Bubble!
          if (statusRef.current === 'won') {
            drawStickmanSpeechBubble(ctx, 78, CANVAS_H - 186, '完美調合！', 'cheer');
          } else if (rt.cheerTimer > 0) {
            drawStickmanSpeechBubble(ctx, 78, CANVAS_H - 186, '完美純化!!', 'cheer');
          } else if (rt.pour) {
            drawStickmanSpeechBubble(ctx, 78, CANVAS_H - 172, '這杯特調真香', 'idle');
          }
          // Chemist mini potion nameplate
          ctx.save();
          ctx.fillStyle = 'rgba(12, 16, 28, 0.88)';
          ctx.strokeStyle = 'rgba(245, 185, 66, 0.65)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(24, CANVAS_H - 42, 110, 24, 999);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fde68a';
          ctx.font = '800 11px "Noto Sans TC", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            statusRef.current === 'won' ? '鍊金大成功!' : rt.cheerTimer > 0 ? '完美純化!' : '鍊金術師',
            79,
            CANVAS_H - 30
          );
          ctx.restore();

          // Draw Test Tubes
          const st = stateRef.current;
          const rects = computeTubeLayout(st.tubes.length);
          const sel = selectedRef.current;
          const hint = hintRef.current;

          for (const r of rects) {
            const tube = st.tubes[r.idx];
            const hid = st.hidden[r.idx];
            const isLocked = st.locked[r.idx];
            const isSelected = sel === r.idx;
            const isComplete = isTubeComplete(tube);
            const isHintSrc = hint?.from === r.idx;
            const isHintDst = hint?.to === r.idx;
            const isPourSrc = rt.pour?.from === r.idx;
            const isPourDst = rt.pour?.to === r.idx;

            let liftY = isSelected ? -20 : 0;
            let tiltAngle = 0;
            let shiftX = 0;
            if (isPourSrc && rt.pour) {
              const dstR = rects[rt.pour.to];
              const p = rt.pour.progress;
              const arc = Math.sin(p * Math.PI);
              liftY = -28 - arc * 26;
              shiftX = (dstR.x - r.x) * arc * 0.35;
              tiltAngle = (dstR.x >= r.x ? 1 : -1) * arc * 0.58;
            }

            ctx.save();
            ctx.translate(r.x + r.w * 0.5 + shiftX, r.y + r.h * 0.5 + liftY);
            ctx.rotate(tiltAngle);

            const hw = r.w * 0.5;
            const hh = r.h * 0.5;
            const rad = hw;

            // Shadow underneath rack
            ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
            ctx.beginPath();
            ctx.ellipse(0, hh + 10 - liftY * 0.35, hw * 0.9, 6, 0, 0, Math.PI * 2);
            ctx.fill();

            // Selection / Hint Halo
            if (isSelected || isHintSrc || isHintDst) {
              ctx.strokeStyle = isHintDst ? '#34d399' : '#fde047';
              ctx.lineWidth = 3.5 + Math.sin(nowSec * 10) * 1.2;
              ctx.beginPath();
              ctx.roundRect(-hw - 5, -hh - 5, r.w + 10, r.h + 10, [8, 8, rad + 4, rad + 4]);
              ctx.stroke();
            }

            // Glass tube dark translucent body
            ctx.fillStyle = isComplete ? 'rgba(250, 204, 21, 0.14)' : 'rgba(15, 23, 42, 0.62)';
            ctx.beginPath();
            ctx.roundRect(-hw, -hh, r.w, r.h, [4, 4, rad, rad]);
            ctx.fill();

            // Clip inner liquid area cleanly
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(-hw + 4, -hh + 10, r.w - 8, r.h - 14, [2, 2, rad - 4, rad - 4]);
            ctx.clip();

            const innerH = r.h - 18;
            const slotH = innerH / TUBE_CAPACITY;
            const bottomY = hh - 4;
            // Smooth continuous draining on source tube while pouring!
            const drainLayers = isPourSrc && rt.pour ? rt.pour.count * rt.pour.progress : 0;
            const visibleLevel = Math.max(0, tube.length - drainLayers);

            for (let layer = 0; layer < tube.length; layer++) {
              if (layer >= visibleLevel) continue;
              const layerFrac = Math.min(1, visibleLevel - layer);
              const drawH = slotH * layerFrac;
              const colId = tube[layer];
              const isHidden = hid[layer];
              const pal = POTION_PALETTES[colId];
              const ly = bottomY - (layer + layerFrac) * slotH;
              const isTop = layer + 1 >= visibleLevel;

              if (isHidden) {
                const mg = ctx.createLinearGradient(-hw, ly, hw, ly + drawH);
                mg.addColorStop(0, '#334155');
                mg.addColorStop(1, '#1e293b');
                ctx.fillStyle = mg;
                ctx.fillRect(-hw, ly, r.w, drawH + 1);
                ctx.fillStyle = '#94a3b8';
                ctx.font = '900 18px system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('?', 0, ly + drawH * 0.5);
              } else {
                const lg = ctx.createLinearGradient(-hw, ly, hw, ly);
                lg.addColorStop(0, pal.deep);
                lg.addColorStop(0.35, pal.mid);
                lg.addColorStop(0.75, pal.top);
                lg.addColorStop(1, pal.deep);
                ctx.fillStyle = lg;
                ctx.fillRect(-hw, ly, r.w, drawH + 1.5);

                // Wavy glowing meniscus on top liquid layer
                if (isTop) {
                  const wave = Math.sin(nowSec * 5.5 + r.idx * 1.4) * 2.4;
                  ctx.fillStyle = pal.top;
                  ctx.beginPath();
                  ctx.ellipse(0, ly + 2 + wave * 0.4, hw - 4, 4.5, 0, 0, Math.PI * 2);
                  ctx.fill();
                }

                // Subtle colorblind-friendly symbol + rising bubble
                if (layerFrac > 0.45) {
                  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
                  ctx.font = '900 11px system-ui, sans-serif';
                  ctx.textAlign = 'center';
                  ctx.textBaseline = 'middle';
                  ctx.fillText(pal.symbol, 0, ly + drawH * 0.52);
                }

                const bubY = ly + drawH - (((nowSec * 18 + layer * 13 + r.idx * 7) % Math.max(6, drawH)));
                ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
                ctx.beginPath();
                ctx.arc(-hw * 0.28 + Math.sin(nowSec * 3 + layer) * 3, bubY, 2.2, 0, Math.PI * 2);
                ctx.fill();
              }

              // Subtle horizontal layer separator
              ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(-hw, ly);
              ctx.lineTo(hw, ly);
              ctx.stroke();
            }

            // Extra rising fill preview with live wave crest during pouring!
            if (isPourDst && rt.pour) {
              const pal = POTION_PALETTES[rt.pour.color];
              const fillH = rt.pour.count * slotH * rt.pour.progress;
              const startY = bottomY - tube.length * slotH;
              const lg = ctx.createLinearGradient(-hw, startY - fillH, hw, startY - fillH);
              lg.addColorStop(0, pal.deep);
              lg.addColorStop(0.4, pal.mid);
              lg.addColorStop(0.8, pal.top);
              lg.addColorStop(1, pal.deep);
              ctx.fillStyle = lg;
              ctx.fillRect(-hw, startY - fillH, r.w, fillH + 1);
              ctx.fillStyle = pal.top;
              ctx.beginPath();
              ctx.ellipse(0, startY - fillH + Math.sin(nowSec * 18) * 1.8, hw - 4, 4.5, 0, 0, Math.PI * 2);
              ctx.fill();
            }

            ctx.restore();

            // 3D Glass Rim, Outline & Glossy Specular Strip
            ctx.strokeStyle = isComplete ? '#fde047' : isLocked ? '#f59e0b' : 'rgba(226, 232, 240, 0.72)';
            ctx.lineWidth = isComplete ? 3.2 : 2.6;
            ctx.beginPath();
            ctx.roundRect(-hw, -hh, r.w, r.h, [4, 4, rad, rad]);
            ctx.stroke();

            // Flared glass lip at top
            ctx.fillStyle = 'rgba(241, 245, 249, 0.22)';
            ctx.strokeStyle = isComplete ? '#fde047' : 'rgba(226, 232, 240, 0.85)';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.roundRect(-hw - 4, -hh - 5, r.w + 8, 9, 4);
            ctx.fill();
            ctx.stroke();

            // Dual-edge glass refraction highlights (left primary specular + right cyan rim + curved bottom gleam!)
            ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
            ctx.beginPath();
            ctx.roundRect(-hw + 5.5, -hh + 13, 5.5, r.h - 36, 3);
            ctx.fill();
            ctx.fillStyle = 'rgba(186, 230, 253, 0.16)';
            ctx.beginPath();
            ctx.roundRect(hw - 8.5, -hh + 16, 2.8, r.h - 42, 2);
            ctx.fill();
            // Curved specular reflection near rounded base
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, hh - rad + 1, rad - 6, Math.PI * 0.16, Math.PI * 0.44);
            ctx.stroke();

            // Golden Cork Seal on Complete Pure Tube!
            if (isComplete) {
              ctx.fillStyle = '#f59e0b';
              ctx.strokeStyle = '#78350f';
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.roundRect(-hw * 0.55, -hh - 15, hw * 1.1, 14, [4, 4, 2, 2]);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#fef08a';
              ctx.font = '900 12px system-ui, sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText('★', 0, -hh - 5);
            }

            // Lucky Potion Golden Halo Marker on matching top revealed color!
            if (
              luckyColorRef.current &&
              !luckyClaimedRef.current &&
              !isComplete &&
              tube.length > 0 &&
              tube[tube.length - 1] === luckyColorRef.current &&
              !st.hidden[r.idx][tube.length - 1]
            ) {
              ctx.save();
              ctx.fillStyle = '#fde047';
              ctx.font = '900 10px "Noto Sans TC", sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText('+70 金幣', 0, -hh - 14 - Math.sin(nowSec * 7) * 2.5);
              ctx.restore();
            }

            // Locked Cork Seal (Chapter 3 — crisp hand-drawn vector padlock!)
            if (isLocked) {
              ctx.fillStyle = '#92400e';
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.roundRect(-hw * 0.65, -hh - 14, hw * 1.3, 18, 4);
              ctx.fill();
              ctx.stroke();
              // Vector brass padlock in center of tube
              ctx.strokeStyle = '#e2e8f0';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.arc(0, -3, 5.5, Math.PI, 0);
              ctx.stroke();
              ctx.fillStyle = '#f59e0b';
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.roundRect(-8, -3, 16, 13, 3);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#0f172a';
              ctx.beginPath();
              ctx.arc(0, 3, 2, 0, Math.PI * 2);
              ctx.fill();
            }

            ctx.restore();
          }

          // Parabolic Glowing Pouring Stream Arc!
          if (rt.pour) {
            const srcR = rects[rt.pour.from];
            const dstR = rects[rt.pour.to];
            if (srcR && dstR) {
              const pal = POTION_PALETTES[rt.pour.color];
              const p = rt.pour.progress;
              const sx = srcR.x + srcR.w * 0.5 + (dstR.x - srcR.x) * Math.sin(p * Math.PI) * 0.35;
              const sy = srcR.y - 24;
              const ex = dstR.x + dstR.w * 0.5;
              const ey = dstR.y + dstR.h * 0.35;
              ctx.save();
              ctx.strokeStyle = pal.top;
              ctx.lineWidth = 8;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(sx, sy);
              ctx.quadraticCurveTo((sx + ex) * 0.5, Math.min(sy, ey) - 36, ex, ey);
              ctx.stroke();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2.5;
              ctx.stroke();
              ctx.restore();
            }
          }

          // Stage 1 Zero-Text Interactive Gesture Hand!
          if (level.id === 1 && statusRef.current === 'playing' && st.moves === 0 && !rt.pour && rt.s1Guide) {
            const targetIdx = sel === null ? rt.s1Guide.from : rt.s1Guide.to;
            const tr = rects[targetIdx];
            if (tr) {
              const prog = (nowSec * 1.05) % 1;
              const gx = tr.x + tr.w * 0.5;
              const gy = tr.y + tr.h * 0.5 + Math.sin(nowSec * 8) * 6;
              ctx.save();
              ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - prog).toFixed(2)})`;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(gx, tr.y + tr.h * 0.5, 14 + prog * 28, 0, Math.PI * 2);
              ctx.stroke();
              ctx.fillStyle = '#ffffff';
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.arc(gx, gy, 10, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#fde047';
              ctx.beginPath();
              ctx.arc(gx, gy, 4.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }

          // Sparks & Manga Callouts (Kenney CC0 crystal star glow!)
          for (const sp of rt.sparks) {
            const a = Math.max(0, 1 - sp.life / sp.maxLife);
            drawSharedParticle(ctx, 'star', sp.x, sp.y, sp.r * 4.4 * a + 6, a * 0.82, sp.life * 5, true);
            ctx.fillStyle = sp.color;
            ctx.globalAlpha = a;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.r * a, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          for (const c of rt.callouts) {
            const p = c.life / c.maxLife;
            drawComicCallout(ctx, c.x, c.y - p * 26, c.text, c.color, 18, Math.max(0, 1 - p));
          }

          if (rt.flashAlpha > 0.01) {
            ctx.fillStyle = `rgba(254, 240, 138, ${rt.flashAlpha.toFixed(2)})`;
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [level, usedHint, onLevelClear, challengeMode]);

  const handleCanvasClick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const y = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
    const rects = computeTubeLayout(stateRef.current.tubes.length);
    for (const r of rects) {
      if (x >= r.x - 8 && x <= r.x + r.w + 8 && y >= r.y - 26 && y <= r.y + r.h + 10) {
        handleTubeClick(r.idx);
        return;
      }
    }
    setSelectedIdx(null);
  };

  // Show legal target count badge helper
  const validTargetsCount =
    selectedIdx !== null
      ? simState.tubes.filter((_, i) => canPour(simState, selectedIdx, i).ok).length
      : 0;

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col items-center px-3 py-3">
      {/* Header */}
      <div className="steam-glass w-full flex flex-wrap items-center justify-between gap-2 mb-2.5 rounded-2xl px-3.5 py-2.5 shadow-xl">
        <button
          onClick={() => {
            sound.playClick();
            onBack();
          }}
          className="flex items-center gap-1 text-xs sm:text-sm font-bold text-slate-200 hover:text-amber-300 px-2.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 transition cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          返回選關
        </button>

        <div className="flex flex-col items-center">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/35">
              {challengeMode ? (
                <>
                  <Trophy className="w-3.5 h-3.5" />
                  極速鍊金賽 {challengeMode.stageNum}/{challengeMode.totalStages} ·{' '}
                  <Clock className="w-3 h-3" />
                  <span className="font-num">{challengeMode.elapsedSec.toFixed(1)}s</span>
                </>
              ) : endlessInfo ? (
                <>
                  <InfinityIcon className="w-3.5 h-3.5" />
                  無盡鍊金室 第 {endlessInfo.floor} 層（最高 {endlessInfo.bestFloor} 層）
                </>
              ) : (
                <>
                  <FlaskConical className="w-3 h-3" />
                  STAGE <span className="font-num">{level.id}/{SORT_LEVELS.length}</span>
                </>
              )}
            </span>
            <span className="text-xs text-slate-300 font-num font-bold">
              步數 {simState.moves} / 參考 {level.parMoves}
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-black text-white mt-0.5 tracking-tight">{level.title}</h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={handleUndo}
            disabled={history.length === 0}
            title="悔棋一步 (Z)"
            className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 disabled:opacity-40 text-slate-100 border border-slate-700/80 transition cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            悔棋
          </button>
          <button
            onClick={handleExtraTube}
            disabled={simState.extraTubeUsed}
            title="免費新增 1 支空試管（每關限 1 次，最高 2 星）"
            className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl bg-emerald-950/80 hover:bg-emerald-900/80 disabled:opacity-40 text-emerald-200 border border-emerald-400/35 transition cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            +1 空管
          </button>
          <button
            onClick={handleHint}
            title="求解器提示下一步"
            className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-cyan-300 border border-cyan-400/35 transition cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            提示
          </button>
          {onRemixLevel && !challengeMode && (
            <button
              onClick={() => {
                sound.playClick();
                onRemixLevel();
              }}
              title="即時重新洗牌一盤同難度保證可解的新題！"
              className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/35 transition cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              換題
            </button>
          )}
          <button
            onClick={handleToggleMute}
            title={muted ? '開啟音效與音樂' : '靜音'}
            className="p-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700/80 transition cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
          </button>
          <button
            onClick={() => {
              sound.playClick();
              resetStage(level);
            }}
            title="重新開始 (R)"
            className="p-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-100 border border-slate-700/80 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Subtitle Bar */}
      <div className="steam-glass w-full flex flex-wrap items-center justify-between gap-2 px-3.5 py-1.5 mb-2.5 rounded-xl text-xs">
        <span className="text-slate-300">{level.subtitle}</span>
        <div className="flex flex-wrap items-center gap-2">
          {activeMutatorBadge && (
            <span className="rounded-full bg-amber-500/15 border border-amber-400/40 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
              {activeMutatorBadge}
            </span>
          )}
          {luckyColor && !luckyClaimed && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-400/45 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 animate-pulse">
              <Sparkles className="w-3 h-3" />
              奇遇：純化【{POTION_PALETTES[luckyColor].name}】+70 金幣
            </span>
          )}
          <span className="inline-flex items-center gap-1 font-bold text-amber-300 font-num">
            <FlaskConical className="w-3.5 h-3.5" />
            {selectedIdx !== null
              ? validTargetsCount > 0
                ? `可倒入 ${validTargetsCount} 支試管`
                : '此色暫無空位可倒'
              : `已純化 ${countCompletedTubes(simState.tubes)} 管`}
          </span>
        </div>
      </div>

      {/* Main Canvas */}
      <div ref={stageRef} style={stageFit} className="relative w-full mx-auto aspect-[760/510] rounded-2xl overflow-hidden border border-amber-400/35 shadow-[0_24px_64px_rgba(2,5,14,0.85)] bg-slate-950">
        <canvas
          ref={canvasRef}
          onPointerDown={handleCanvasClick}
          className="w-full h-full block touch-none cursor-pointer"
        />

        {status === 'won' && !challengeMode && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
            <div className="steam-glass max-w-md w-full rounded-2xl px-6 py-6 flex flex-col items-center shadow-2xl">
              <div className="font-serif-title text-[11px] tracking-[0.22em] text-emerald-300 uppercase mb-1">
                ALCHEMY PERFECT
              </div>
              <h3 className="text-2xl font-black text-white mb-1">彩虹試管完美分類</h3>
              <p className="text-xs font-num font-bold text-slate-300 mb-2">總步數：{simState.moves} 步</p>
              <div className="flex items-center gap-2.5 text-4xl my-2">
                {[1, 2, 3].map((s) => (
                  <span
                    key={s}
                    style={s <= earnedStars ? { animationDelay: `${(s - 1) * 190 + 80}ms` } : undefined}
                    className={
                      s <= earnedStars
                        ? 'arcade-star-pop text-amber-400 drop-shadow-[0_0_14px_rgba(251,191,36,0.9)]'
                        : 'text-slate-700'
                    }
                  >
                    ★
                  </span>
                ))}
              </div>
              <p className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-300 mb-5 font-num">
                <Coins className="w-4 h-4" />
                獲得 +{earnedCoins} 金幣
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  onClick={() => {
                    sound.playClick();
                    resetStage(level);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-sm cursor-pointer transition"
                >
                  再玩一次
                </button>
                {endlessInfo ? (
                  <button
                    onClick={() => {
                      sound.playClick();
                      endlessInfo.onNextEndless();
                    }}
                    className="steam-key px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 font-black text-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    挑戰第 {endlessInfo.floor + 1} 層 <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  onNextLevel && (
                    <button
                      onClick={() => {
                        sound.playClick();
                        onNextLevel();
                      }}
                      className="steam-key px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-amber-400 text-slate-950 font-black text-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      下一關 <ChevronRight className="w-4 h-4" />
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
