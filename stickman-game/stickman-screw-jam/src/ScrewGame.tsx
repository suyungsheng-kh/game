import React, { useEffect, useRef, useState, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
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
  Wrench,
} from 'lucide-react';
import {
  applyScrewMove,
  canMoveScrew,
  getAllHoles,
  getPlateAttachedScrews,
  isHoleBlocked,
  isScrewWon,
  makeInitialScrewState,
  PLATE_STYLES,
  PlateDef,
  SCREW_LEVELS,
  ScrewLevelDef,
  ScrewSimState,
  solveScrewLevel,
  WORLD_H,
  WORLD_W,
} from './screwEngine';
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

interface FallingPlateFx {
  plate: PlateDef;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  offsetY: number;
  vy: number;
  rot: number;
  vrot: number;
  alpha: number;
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

interface FlyingScrewFx {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  toHoleId: number;
  progress: number;
  duration: number;
}

interface ScrewGameProps {
  level: ScrewLevelDef;
  onBack: () => void;
  onLevelClear: (levelId: number, stars: number, coins: number, platesDropped: number) => void;
  onNextLevel?: () => void;
  onRemixLevel?: () => void;
  activeMutatorBadge?: string | null;
  endlessInfo?: { floor: number; bestFloor: number; onNextEndless: () => void };
  challengeMode?: {
    stageIdx: number;
    totalStages: number;
    elapsedSec: number;
    onNextChallenge: () => void;
  };
}

export const ScrewGame: React.FC<ScrewGameProps> = ({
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
  const [simState, setSimState] = useState<ScrewSimState>(() => makeInitialScrewState(level));
  const [history, setHistory] = useState<ScrewSimState[]>([]);
  const [selectedHole, setSelectedHole] = useState<number | null>(null);
  const [hintMove, setHintMove] = useState<{ from: number; to: number } | null>(null);
  const [usedHint, setUsedHint] = useState(false);
  const [status, setStatus] = useState<'playing' | 'won'>('playing');
  const [earnedStars, setEarnedStars] = useState(3);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const [goldenBoltId, setGoldenBoltId] = useState<number | null>(null);
  const [muted, setMuted] = useState<boolean>(() => sound.muted || arcadeBgm.isMuted());
  const goldenBoltRef = useRef<number | null>(null);
  goldenBoltRef.current = goldenBoltId;

  const handleToggleMute = () => {
    const next = !muted;
    sound.muted = next;
    if (arcadeBgm.isMuted() !== next) arcadeBgm.toggleMute();
    setMuted(next);
  };

  const stateRef = useRef(simState);
  stateRef.current = simState;
  const selRef = useRef<number | null>(selectedHole);
  selRef.current = selectedHole;
  const hintRef = useRef<{ from: number; to: number } | null>(hintMove);
  hintRef.current = hintMove;
  const statusRef = useRef(status);
  statusRef.current = status;

  const fxRef = useRef<{
    falling: FallingPlateFx[];
    flyingScrews: FlyingScrewFx[];
    plateSwings: Record<string, { angle: number; vel: number }>;
    sparks: Spark[];
    callouts: Callout[];
    shake: number;
    flashAlpha: number;
    combo: number;
    cheerTimer: number;
    s1Guide: { from: number; to: number } | null;
  }>({
    falling: [],
    flyingScrews: [],
    plateSwings: {},
    sparks: [],
    callouts: [],
    shake: 0,
    flashAlpha: 0,
    combo: 0,
    cheerTimer: 0,
    s1Guide: null,
  });

  const resetStage = useCallback((lvl: ScrewLevelDef) => {
    const fresh = makeInitialScrewState(lvl);
    setSimState(fresh);
    stateRef.current = fresh;
    setHistory([]);
    setSelectedHole(null);
    setHintMove(null);
    setUsedHint(false);
    setStatus('playing');
    statusRef.current = 'playing';
    const guide = lvl.id === 1 ? solveScrewLevel(lvl, fresh, 1500).firstMove : null;
    const unlockedIds = lvl.initialScrews.filter((s) => !s.locked).map((s) => s.holeId);
    const rolledGolden =
      !challengeMode && unlockedIds.length > 0 && Math.random() < 0.55
        ? unlockedIds[Math.floor(Math.random() * unlockedIds.length)]
        : null;
    setGoldenBoltId(rolledGolden);
    goldenBoltRef.current = rolledGolden;
    fxRef.current = {
      falling: [],
      flyingScrews: [],
      plateSwings: {},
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

  const spawnSparks = (x: number, y: number, color: string, count = 12) => {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 165;
      fxRef.current.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        color,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.2,
        r: 2.8 + Math.random() * 3,
      });
    }
  };

  const handleUndo = useCallback(() => {
    if (statusRef.current !== 'playing' || history.length === 0) return;
    sound.playClick();
    haptic('tap');
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setSimState(prev);
    stateRef.current = prev;
    setSelectedHole(null);
    setHintMove(null);
  }, [history]);

  const handleHint = () => {
    if (statusRef.current !== 'playing') return;
    sound.playClick();
    setUsedHint(true);
    const res = solveScrewLevel(level, stateRef.current, 8000);
    if (res.solvable && res.firstMove) {
      setHintMove(res.firstMove);
      setSelectedHole(res.firstMove.from);
    } else {
      sound.playBlocked();
      fxRef.current.callouts.push({
        x: WORLD_W * 0.56,
        y: 80,
        text: '卡孔啦！點 +1 螺絲孔 或 Z 悔棋！',
        color: '#fda4af',
        life: 0,
        maxLife: 1.4,
      });
    }
  };

  const handleExtraHole = () => {
    if (statusRef.current !== 'playing' || stateRef.current.extraHoles.length > 0) return;
    sound.playBoltIn();
    haptic('good');
    const newId = 999;
    const next: ScrewSimState = {
      ...stateRef.current,
      extraHoles: [{ id: newId, x: 435, y: 454 }],
    };
    setSimState(next);
    stateRef.current = next;
    fxRef.current.callouts.push({
      x: 435,
      y: 432,
      text: '🔧 鑽出緊急備用螺絲孔！',
      color: '#6ee7b7',
      life: 0,
      maxLife: 1.2,
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') {
        sound.playClick();
        recordStreakLoss('screw');
        resetStage(level);
      } else if (e.key === 'z' || e.key === 'Z') {
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [level, resetStage, handleUndo]);

  const handleHoleClick = (holeId: number) => {
    if (statusRef.current !== 'playing') return;
    const st = stateRef.current;
    const allHoles = getAllHoles(level, st);
    const hole = allHoles.find((h) => h.id === holeId);
    if (!hole) return;

    const existing = st.screws[holeId];
    if (existing) {
      if (existing.locked) {
        sound.playBlocked();
        haptic('hit');
        fxRef.current.shake = 5;
        fxRef.current.callouts.push({
          x: hole.x,
          y: hole.y - 18,
          text: '🔒 先拆掉 1 塊板解鎖金栓！',
          color: '#fde047',
          life: 0,
          maxLife: 1.15,
        });
        return;
      }
      if (isHoleBlocked(level, st, holeId)) {
        sound.playBlocked();
        haptic('hit');
        fxRef.current.shake = 4;
        return;
      }
      if (selRef.current === holeId) {
        sound.playClick();
        setSelectedHole(null);
      } else {
        sound.playUnscrew();
        playSharedSfx('metal', 0.34);
        haptic('tap');
        setSelectedHole(holeId);
      }
      return;
    }

    // Clicked an empty hole -> try moving selected screw into it!
    const sel = selRef.current;
    if (sel === null) return;
    if (!canMoveScrew(level, st, sel, holeId)) {
      sound.playBlocked();
      haptic('hit');
      fxRef.current.shake = 5;
      fxRef.current.callouts.push({
        x: hole.x,
        y: hole.y - 18,
        text: '⛔ 被上層鐵板蓋住了！',
        color: '#fda4af',
        life: 0,
        maxLife: 1.0,
      });
      return;
    }

    const res = applyScrewMove(level, st, sel, holeId);
    if (!res) return;

    const fromHole = allHoles.find((h) => h.id === sel);
    if (goldenBoltRef.current === sel) {
      goldenBoltRef.current = null;
      setGoldenBoltId(null);
      addSharedWalletCoins(60);
      playComboChime(7);
      haptic('chest');
      confetti({ particleCount: 38, spread: 60, origin: { y: 0.5 } });
      if (fromHole) {
        spawnSparks(fromHole.x, fromHole.y, '#fde047', 24);
        fxRef.current.callouts.push({
          x: fromHole.x,
          y: fromHole.y - 20,
          text: '✨ 黃金紅利螺絲 +60💰!',
          color: '#fef08a',
          life: 0,
          maxLife: 1.25,
        });
      }
    }
    if (fromHole) {
      fxRef.current.flyingScrews.push({
        fromX: fromHole.x,
        fromY: fromHole.y - 11,
        toX: hole.x,
        toY: hole.y,
        toHoleId: holeId,
        progress: 0,
        duration: 0.21,
      });
    }

    setHistory((h) => [...h, st]);
    setSimState(res.next);
    stateRef.current = res.next;
    setSelectedHole(null);
    setHintMove(null);
    sound.playBoltIn();
    haptic('good');
    spawnSparks(hole.x, hole.y, '#fde047', 10);

    if (res.newlyDropped.length > 0) {
      sound.playPlateDrop();
      playSharedSfx('plate', 0.45);
      playComboChime(fxRef.current.combo++);
      haptic('combo');
      fxRef.current.shake = Math.max(fxRef.current.shake, 8.5);
      fxRef.current.flashAlpha = Math.max(fxRef.current.flashAlpha, res.unlockedBolts > 0 ? 0.34 : 0.2);
      fxRef.current.cheerTimer = 1.15;

      for (const p of res.newlyDropped) {
        const pHoles = p.holeIds.map((id) => allHoles.find((h) => h.id === id)!).filter(Boolean);
        const p1 = pHoles[0];
        const p2 = pHoles[pHoles.length - 1] ?? p1;
        if (p1 && p2) {
          const prevSwing = fxRef.current.plateSwings[p.id]?.angle ?? 0;
          fxRef.current.falling.push({
            plate: p,
            x1: p1.x,
            y1: p1.y,
            x2: p2.x,
            y2: p2.y,
            offsetY: 0,
            vy: -55,
            rot: prevSwing,
            vrot: (prevSwing >= 0 ? 1 : -1) * (2.1 + Math.random() * 0.9),
            alpha: 1,
          });
          const mx = (p1.x + p2.x) * 0.5;
          const my = (p1.y + p2.y) * 0.5;
          spawnSparks(mx, my, PLATE_STYLES[p.theme].hi, 22);
          fxRef.current.callouts.push({
            x: mx,
            y: my - 12,
            text: res.unlockedBolts > 0 ? '🔓 CLANG! 金鎖解封！' : '🔩 CLANG! 拆板成功！',
            color: '#fde047',
            life: 0,
            maxLife: 1.05,
          });
        }
      }
    }

    if (isScrewWon(level, res.next)) {
      statusRef.current = 'won';
      setStatus('won');
      sound.playWin();
      haptic('win');
      confetti({ particleCount: 85, spread: 78, origin: { y: 0.58 } });
      let stars = 3;
      if (res.next.moves > level.parMoves * 1.35 || usedHint || res.next.extraHoles.length > 0) stars = 2;
      if (res.next.moves > level.parMoves * 1.9) stars = 1;
      const coins = stars * 40 + level.plates.length * 8;
      setEarnedStars(stars);
      setEarnedCoins(coins);
      onLevelClear(level.id, stars, coins, level.plates.length);
    }
  };

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const drawPlateBar = (
      ctx: CanvasRenderingContext2D,
      p: PlateDef,
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      alpha = 1,
      swingAngle = 0,
      pivotX = x1,
      pivotY = y1
    ) => {
      const style = PLATE_STYLES[p.theme];
      const thickness = 38;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      const baseAng = Math.atan2(dy, dx);
      const shape = p.shape ?? 'bar';

      ctx.save();
      ctx.globalAlpha = alpha;
      if (swingAngle !== 0) {
        ctx.translate(pivotX, pivotY);
        ctx.rotate(swingAngle);
        ctx.translate(-pivotX, -pivotY);
      }
      ctx.translate(x1, y1);
      ctx.rotate(baseAng);

      const grad = ctx.createLinearGradient(0, -thickness / 2 - 14, 0, thickness / 2 + 24);
      grad.addColorStop(0, style.hi);
      grad.addColorStop(0.32, style.fill);
      grad.addColorStop(1, style.border);

      if (shape === 'gear') {
        // Steampunk Toothed Gear Disc Plate centered on the bar!
        const cx = len * 0.5;
        const outerR = Math.max(36, Math.min(48, len * 0.42));
        const teeth = 10;

        // Drop shadow
        ctx.save();
        ctx.translate(cx, 6);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
        ctx.beginPath();
        ctx.arc(0, 0, outerR + 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Draw toothed gear body
        ctx.save();
        ctx.translate(cx, 0);
        ctx.beginPath();
        for (let i = 0; i < teeth * 2; i++) {
          const r = i % 2 === 0 ? outerR + 7 : outerR - 2;
          const a = (i * Math.PI) / teeth;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.fill();
        ctx.stroke();

        // Inner machined brass ring
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, outerR * 0.56, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (shape === 'l_bracket') {
        // 90-degree reinforced L-bracket flange wing sticking out from end!
        const wingDir = p.layer % 2 === 0 ? 1 : -1;
        const wingH = 38;
        const wingW = 36;
        const wx = len - 14;
        const wy = wingDir > 0 ? 0 : -wingH - 12;

        ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
        ctx.beginPath();
        ctx.roundRect(wx, wy + 5, wingW, wingH + 12, 12);
        ctx.fill();

        ctx.fillStyle = grad;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(wx, wy, wingW, wingH + 12, 12);
        ctx.fill();
        ctx.stroke();

        // Rivet detail on the L-wing
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.beginPath();
        ctx.arc(wx + wingW * 0.5, wingDir > 0 ? wingH - 2 : -wingH + 2, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2.5D Layered Drop Shadow for main structural beam
      ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
      ctx.beginPath();
      ctx.roundRect(-24, -thickness / 2 + 6, len + 48, thickness, 16);
      ctx.fill();

      // Main beveled metallic/wood bar with brushed specular finish
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-24, -thickness / 2, len + 48, thickness, 15);
      ctx.fill();
      ctx.stroke();

      // Clipped brushed-metal diagonal sheen + crisp top/bottom bevel rims
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-22, -thickness / 2 + 1.5, len + 44, thickness - 3, 13);
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      for (let bx = -12; bx < len + 30; bx += 34) {
        ctx.beginPath();
        ctx.moveTo(bx, -thickness / 2);
        ctx.lineTo(bx + 12, -thickness / 2);
        ctx.lineTo(bx - 4, thickness / 2);
        ctx.lineTo(bx - 16, thickness / 2);
        ctx.closePath();
        ctx.fill();
      }
      // Top glossy specular bevel highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(-20, -thickness / 2 + 3, len + 40, 5.5);
      // Bottom deep metallic shadow lip
      ctx.fillStyle = 'rgba(2, 6, 23, 0.32)';
      ctx.fillRect(-20, thickness / 2 - 5.5, len + 40, 5.5);
      ctx.restore();

      // Subtle machined washers & industrial rivet studs along beams
      for (const rx of [0, len]) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(rx, 0, 15.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (len > 90) {
        for (const ry of [-10, 10]) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
          ctx.beginPath();
          ctx.arc(len * 0.5, ry + 1, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
          ctx.beginPath();
          ctx.arc(len * 0.5 - 0.8, ry - 0.6, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.035, (now - lastTs) / 1000);
      lastTs = now;
      const nowSec = now / 1000;
      const fx = fxRef.current;

      if (fx.shake > 0) fx.shake = Math.max(0, fx.shake - dt * 26);
      if (fx.flashAlpha > 0) fx.flashAlpha = Math.max(0, fx.flashAlpha - dt * 1.45);
      if (fx.cheerTimer > 0) fx.cheerTimer = Math.max(0, fx.cheerTimer - dt);

      for (let i = fx.flyingScrews.length - 1; i >= 0; i--) {
        const fs = fx.flyingScrews[i];
        fs.progress += dt / fs.duration;
        if (fs.progress >= 1) fx.flyingScrews.splice(i, 1);
      }

      for (let i = fx.falling.length - 1; i >= 0; i--) {
        const f = fx.falling[i];
        f.vy += 980 * dt;
        f.offsetY += f.vy * dt;
        f.rot += f.vrot * dt;
        f.alpha = Math.max(0, f.alpha - dt * 0.9);
        if (f.offsetY > WORLD_H + 100 || f.alpha <= 0.02) fx.falling.splice(i, 1);
      }
      for (let i = fx.sparks.length - 1; i >= 0; i--) {
        const sp = fx.sparks[i];
        sp.life += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 320 * dt;
        if (sp.life >= sp.maxLife) fx.sparks.splice(i, 1);
      }
      for (let i = fx.callouts.length - 1; i >= 0; i--) {
        fx.callouts[i].life += dt;
        if (fx.callouts[i].life >= fx.callouts[i].maxLife) fx.callouts.splice(i, 1);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          if (canvas.width !== WORLD_W * dpr || canvas.height !== WORLD_H * dpr) {
            canvas.width = WORLD_W * dpr;
            canvas.height = WORLD_H * dpr;
          }
          ctx.save();
          ctx.scale(dpr, dpr);
          if (fx.shake > 0) {
            ctx.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake);
          }

          const chapter: ArcadeChapter = level.chapter;
          drawChapterBackdrop(ctx, WORLD_W, WORLD_H, chapter, nowSec, WORLD_H * 0.85, false, true);

          // Crafted Semi-Translucent Dark-Walnut & Forged-Brass Steampunk Pegboard!
          // Lets the hand-painted workshop wall breathe around its beveled brass frame.
          ctx.save();
          const bx = 160;
          const by = 38;
          const bw = 566;
          const bh = 438;
          // Deep recessed drop shadow on workshop wall
          ctx.fillStyle = 'rgba(2, 6, 23, 0.58)';
          ctx.beginPath();
          ctx.roundRect(bx + 4, by + 8, bw, bh, 22);
          ctx.fill();

          const boardGrad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
          boardGrad.addColorStop(0, 'rgba(32, 24, 20, 0.72)');
          boardGrad.addColorStop(0.5, 'rgba(19, 17, 22, 0.78)');
          boardGrad.addColorStop(1, 'rgba(12, 13, 21, 0.84)');
          ctx.fillStyle = boardGrad;
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 22);
          ctx.fill();

          // Subtle horizontal brushed-walnut & iron grain lines inside pegboard
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(bx + 2, by + 2, bw - 4, bh - 4, 20);
          ctx.clip();
          ctx.strokeStyle = 'rgba(254, 243, 199, 0.038)';
          ctx.lineWidth = 1;
          for (let gy = by + 16; gy < by + bh; gy += 18) {
            ctx.beginPath();
            ctx.moveTo(bx, gy);
            ctx.lineTo(bx + bw, gy);
            ctx.stroke();
          }
          // Subtle inner depth shadow along top & sides
          const innerSh = ctx.createLinearGradient(bx, by, bx, by + 28);
          innerSh.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
          innerSh.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = innerSh;
          ctx.fillRect(bx, by, bw, 28);
          ctx.restore();

          // Double-bevel forged brass outer frame
          ctx.strokeStyle = '#0c0a09';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 22);
          ctx.stroke();

          const brassRim = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
          brassRim.addColorStop(0, chapter === 3 ? '#fef08a' : '#f5b942');
          brassRim.addColorStop(0.5, chapter === 3 ? '#d97706' : '#92400e');
          brassRim.addColorStop(1, chapter === 3 ? '#fde047' : '#d97706');
          ctx.strokeStyle = brassRim;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 22);
          ctx.stroke();

          // Fine inner antique-gold hairline
          ctx.strokeStyle = 'rgba(254, 243, 199, 0.2)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(bx + 7, by + 7, bw - 14, bh - 14, 16);
          ctx.stroke();

          // 4 Riveted Forged-Brass Corner Studs
          for (const [rx, ry] of [
            [bx + 18, by + 18],
            [bx + bw - 18, by + 18],
            [bx + 18, by + bh - 18],
            [bx + bw - 18, by + bh - 18],
          ] as const) {
            ctx.fillStyle = '#78350f';
            ctx.strokeStyle = '#f5b942';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(rx, ry, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fef9c3';
            ctx.beginPath();
            ctx.arc(rx - 1.5, ry - 1.5, 1.6, 0, Math.PI * 2);
            ctx.fill();
          }

          // Chapter 3 Rotating Brass Steampunk Gears in Workshop Corners!
          if (chapter === 3) {
            for (const [gx, gy, dir] of [
              [194, 76, 1],
              [692, 440, -1],
            ] as const) {
              ctx.save();
              ctx.translate(gx, gy);
              ctx.rotate(nowSec * 0.8 * dir);
              ctx.strokeStyle = 'rgba(250, 204, 21, 0.28)';
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.arc(0, 0, 22, 0, Math.PI * 2);
              ctx.stroke();
              for (let k = 0; k < 8; k++) {
                const a = (k * Math.PI) / 4;
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
                ctx.lineTo(Math.cos(a) * 28, Math.sin(a) * 28);
                ctx.stroke();
              }
              ctx.restore();
            }
          }
          ctx.restore();

          // 2.5D Volumetric Stickman Mechanic on left workbench!
          const anyDangling = level.plates.some(
            (p) => !stateRef.current.droppedPlates[p.id] && getPlateAttachedScrews(p, stateRef.current).length === 1
          );
          const mechanicCheer = statusRef.current === 'won' || fx.cheerTimer > 0;
          const holdingScrew = selRef.current !== null;
          drawCharacter(ctx, {
            x: 70,
            y: WORLD_H - 56,
            scale: 2,
            role: 'hero',
            pose: mechanicCheer ? 'cheer' : holdingScrew ? 'work' : 'guard',
            face: mechanicCheer ? 'happy' : anyDangling ? 'worried' : holdingScrew ? 'focus' : 'calm',
            item: 'wrench',
            timeSec: nowSec,
            headScale: 1.1,
          });
          if (statusRef.current === 'won') {
            drawStickmanSpeechBubble(ctx, 80, WORLD_H - 186, '全拆空啦!!', 'cheer');
          } else if (fx.cheerTimer > 0) {
            drawStickmanSpeechBubble(ctx, 80, WORLD_H - 186, '哐噹！超解壓!!', 'cheer');
          } else if (anyDangling) {
            drawStickmanSpeechBubble(ctx, 80, WORLD_H - 172, '搖晃中！快掉啦', 'idle');
          }
          ctx.save();
          ctx.fillStyle = 'rgba(12, 16, 28, 0.88)';
          ctx.strokeStyle = 'rgba(245, 185, 66, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(24, WORLD_H - 44, 112, 24, 999);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fde68a';
          ctx.font = '800 11px "Noto Sans TC", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            statusRef.current === 'won' ? '全部拆空!' : fx.cheerTimer > 0 ? '哐噹掉板!' : '工坊技師',
            80,
            WORLD_H - 32
          );
          ctx.restore();

          const st = stateRef.current;
          const allHoles = getAllHoles(level, st);
          const holeMap = new Map(allHoles.map((h) => [h.id, h]));

          // 1. Draw Empty Pegboard Socket Holes underneath plates
          for (const h of allHoles) {
            const blocked = isHoleBlocked(level, st, h.id);
            const isHintDst = hintRef.current?.to === h.id;
            const isValidTarget = selRef.current !== null && canMoveScrew(level, st, selRef.current, h.id);
            ctx.save();
            ctx.fillStyle = '#020617';
            ctx.strokeStyle = isHintDst
              ? '#34d399'
              : isValidTarget
                ? '#38bdf8'
                : blocked
                  ? '#ef4444'
                  : '#475569';
            ctx.lineWidth = isHintDst || isValidTarget ? 3.5 : 2.4;
            ctx.beginPath();
            ctx.arc(h.x, h.y, 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            if (isValidTarget && !st.screws[h.id]) {
              ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
              ctx.beginPath();
              ctx.arc(h.x, h.y, 17 + Math.sin(nowSec * 9) * 2.5, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          // 2. Draw Active Bolted Plates (sorted by layer!)
          const sortedPlates = [...level.plates].sort((a, b) => a.layer - b.layer);
          for (const p of sortedPlates) {
            if (st.droppedPlates[p.id]) continue;
            const pts = p.holeIds.map((id) => holeMap.get(id)!).filter(Boolean);
            if (pts.length === 0) continue;
            const p1 = pts[0];
            const p2 = pts[pts.length - 1] ?? p1;
            const attached = getPlateAttachedScrews(p, st);
            // Dramatic 1-screw damped gravity pendulum swing!
            let swing = 0;
            let pivX = p1.x;
            let pivY = p1.y;
            const sw = fx.plateSwings[p.id] ?? { angle: 0, vel: 0 };
            if (attached.length === 1) {
              const piv = holeMap.get(attached[0]);
              if (piv) {
                pivX = piv.x;
                pivY = piv.y;
                const mx = (p1.x + p2.x) * 0.5;
                const my = (p1.y + p2.y) * 0.5;
                const vecX = mx - piv.x;
                const vecY = my - piv.y;
                // Gravity torque pulls the free end downward (+Y) around pivot!
                let target = 0.28;
                if (Math.hypot(vecX, vecY) > 4) {
                  const curAng = Math.atan2(vecY, vecX);
                  let diff = Math.PI * 0.5 - curAng;
                  while (diff > Math.PI) diff -= Math.PI * 2;
                  while (diff < -Math.PI) diff += Math.PI * 2;
                  target = Math.max(-0.42, Math.min(0.42, diff * 0.52));
                  if (Math.abs(target) < 0.16) target = (p.layer % 2 === 0 ? 1 : -1) * 0.22;
                }
                const microOsc = Math.sin(nowSec * 4.4 + p.layer) * 0.035;
                sw.vel += (target + microOsc - sw.angle) * 58 * dt;
                sw.vel *= Math.exp(-4.8 * dt);
                sw.angle += sw.vel * dt;
                fx.plateSwings[p.id] = sw;
                swing = sw.angle;
              }
            } else {
              sw.angle *= Math.exp(-12 * dt);
              sw.vel = 0;
              fx.plateSwings[p.id] = sw;
              swing = sw.angle;
            }
            drawPlateBar(ctx, p, p1.x, p1.y, p2.x, p2.y, 1, swing, pivX, pivY);

            // Show subtle blocked-hole cover plate indicator if this plate blocks an empty hole!
            for (const bhId of p.blocksHoleIds ?? []) {
              const bh = holeMap.get(bhId);
              if (bh) {
                ctx.save();
                ctx.fillStyle = PLATE_STYLES[p.theme].fill;
                ctx.strokeStyle = '#0f172a';
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                ctx.roundRect(bh.x - 19, bh.y - 19, 38, 38, 9);
                ctx.fill();
                ctx.stroke();
                // Dashed link to parent plate + prohibition slash
                ctx.strokeStyle = 'rgba(255,255,255,0.45)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(bh.x - 10, bh.y - 10);
                ctx.lineTo(bh.x + 10, bh.y + 10);
                ctx.moveTo(bh.x + 10, bh.y - 10);
                ctx.lineTo(bh.x - 10, bh.y + 10);
                ctx.stroke();
                ctx.restore();
              }
            }
          }

          // 3. Draw Falling Clattering Dropped Plates!
          for (const f of fx.falling) {
            ctx.save();
            const mx = (f.x1 + f.x2) * 0.5;
            const my = (f.y1 + f.y2) * 0.5 + f.offsetY;
            ctx.translate(mx, my);
            ctx.rotate(f.rot);
            ctx.translate(-mx, -(f.y1 + f.y2) * 0.5);
            drawPlateBar(ctx, f.plate, f.x1, f.y1, f.x2, f.y2, f.alpha);
            ctx.restore();
          }

          // 4. Draw 2.5D Metallic Screws (with Unscrew Lift & Spinning Cross-Head!)
          const flyingTargetIds = new Set(fx.flyingScrews.map((fs) => fs.toHoleId));
          for (const h of allHoles) {
            const sc = st.screws[h.id];
            if (!sc || flyingTargetIds.has(h.id)) continue;
            const isSel = selRef.current === h.id;
            const isHintSrc = hintRef.current?.from === h.id;
            const lift = isSel ? -11 : 0;

            ctx.save();
            ctx.translate(h.x, h.y + lift);

            if (isSel || isHintSrc) {
              ctx.strokeStyle = '#fde047';
              ctx.lineWidth = 3 + Math.sin(nowSec * 12) * 1.2;
              ctx.beginPath();
              ctx.arc(0, 0, 18, 0, Math.PI * 2);
              ctx.stroke();
            }

            // 3D radial metallic screw head (or shimmering Golden Bonus Bolt!)
            const isGoldenBonus = goldenBoltRef.current === h.id && !sc.locked;
            const sg = ctx.createRadialGradient(-4, -5, 1.5, 2, 2, 14);
            if (sc.locked || isGoldenBonus) {
              sg.addColorStop(0, '#fef9c3');
              sg.addColorStop(0.55, '#facc15');
              sg.addColorStop(1, '#92400e');
            } else {
              sg.addColorStop(0, '#ffffff');
              sg.addColorStop(0.55, '#cbd5e1');
              sg.addColorStop(1, '#475569');
            }
            if (isGoldenBonus) {
              ctx.save();
              ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.arc(0, 0, 17 + Math.sin(nowSec * 9) * 2.5, 0, Math.PI * 2);
              ctx.stroke();
              ctx.fillStyle = '#fef08a';
              ctx.font = '900 10px "Noto Sans TC", sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText('+60 金幣', 0, -19);
              ctx.restore();
            }
            ctx.fillStyle = sg;
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            if (sc.locked) {
              // Crisp vector forged padlock icon directly on golden bolt!
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(0, -1.8, 3.6, Math.PI, 0);
              ctx.stroke();
              ctx.fillStyle = '#0f172a';
              ctx.beginPath();
              ctx.roundRect(-5, -1.6, 10, 7.6, 1.8);
              ctx.fill();
              ctx.fillStyle = '#fde047';
              ctx.beginPath();
              ctx.arc(0, 2.2, 1.4, 0, Math.PI * 2);
              ctx.fill();
            } else {
              // Spinning Phillips cross slot when selected!
              ctx.rotate(isSel ? nowSec * 9 : 0.4);
              ctx.strokeStyle = '#1e293b';
              ctx.lineWidth = 2.8;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(-6.5, 0);
              ctx.lineTo(6.5, 0);
              ctx.moveTo(0, -6.5);
              ctx.lineTo(0, 6.5);
              ctx.stroke();
            }
            ctx.restore();
          }

          // 4b. Draw Flying Spinning Screws in Mid-Air Arc!
          for (const fs of fx.flyingScrews) {
            const t = Math.min(1, fs.progress);
            const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
            const x = fs.fromX + (fs.toX - fs.fromX) * ease;
            const y = fs.fromY + (fs.toY - fs.fromY) * ease - Math.sin(t * Math.PI) * 52;
            const sc = 1 + Math.sin(t * Math.PI) * 0.25;

            ctx.save();
            // Golden motion trail
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            ctx.beginPath();
            const pt = Math.max(0, t - 0.18);
            const pe = pt < 0.5 ? 2 * pt * pt : 1 - Math.pow(-2 * pt + 2, 2) / 2;
            ctx.moveTo(
              fs.fromX + (fs.toX - fs.fromX) * pe,
              fs.fromY + (fs.toY - fs.fromY) * pe - Math.sin(pt * Math.PI) * 52
            );
            ctx.lineTo(x, y);
            ctx.stroke();

            ctx.translate(x, y);
            ctx.scale(sc, sc);
            const sg = ctx.createRadialGradient(-4, -5, 1.5, 2, 2, 14);
            sg.addColorStop(0, '#ffffff');
            sg.addColorStop(0.55, '#e2e8f0');
            sg.addColorStop(1, '#475569');
            ctx.fillStyle = sg;
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.rotate(t * Math.PI * 6);
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 2.8;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-6.5, 0);
            ctx.lineTo(6.5, 0);
            ctx.moveTo(0, -6.5);
            ctx.lineTo(0, 6.5);
            ctx.stroke();
            ctx.restore();
          }

          // 5. Stage 1 Zero-Text Interactive Gesture Hand!
          if (level.id === 1 && statusRef.current === 'playing' && st.moves === 0 && fx.s1Guide) {
            const targetId = selRef.current === null ? fx.s1Guide.from : fx.s1Guide.to;
            const th = holeMap.get(targetId);
            if (th) {
              const prog = (nowSec * 1.1) % 1;
              ctx.save();
              ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - prog).toFixed(2)})`;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(th.x, th.y, 16 + prog * 26, 0, Math.PI * 2);
              ctx.stroke();
              ctx.fillStyle = '#ffffff';
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.arc(th.x, th.y + Math.sin(nowSec * 9) * 5, 9.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#f59e0b';
              ctx.beginPath();
              ctx.arc(th.x, th.y + Math.sin(nowSec * 9) * 5, 4.2, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }

          // 6. Sparks & Callouts (Kenney CC0 metallic spark flare!)
          for (const sp of fx.sparks) {
            const a = Math.max(0, 1 - sp.life / sp.maxLife);
            drawSharedParticle(ctx, 'spark', sp.x, sp.y, sp.r * 4.5 * a + 5, a * 0.8, sp.life * 7, true);
            ctx.fillStyle = sp.color;
            ctx.globalAlpha = a;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.r * a, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          for (const c of fx.callouts) {
            const p = c.life / c.maxLife;
            drawComicCallout(ctx, c.x, c.y - p * 26, c.text, c.color, 18, Math.max(0, 1 - p));
          }

          // Golden workshop impact flash on plate clatter-drop / padlock unlock!
          if (fx.flashAlpha > 0.01) {
            ctx.fillStyle = `rgba(254, 240, 138, ${fx.flashAlpha.toFixed(3)})`;
            ctx.fillRect(0, 0, WORLD_W, WORLD_H);
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [level]);

  const handleCanvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * WORLD_W;
    const y = ((e.clientY - rect.top) / rect.height) * WORLD_H;
    const allHoles = getAllHoles(level, stateRef.current);
    let closest: { id: number; d: number } | null = null;
    for (const h of allHoles) {
      const d = Math.hypot(x - h.x, y - h.y);
      if (d <= 28 && (!closest || d < closest.d)) closest = { id: h.id, d };
    }
    if (closest) handleHoleClick(closest.id);
    else setSelectedHole(null);
  };

  const remPlates = level.plates.length - simState.platesDroppedCount;

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col items-center px-3 py-3">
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
            <span className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/35">
              {challengeMode ? (
                <>
                  <Trophy className="w-3.5 h-3.5" />
                  極速拆栓賽 {challengeMode.stageIdx + 1}/{challengeMode.totalStages} ·{' '}
                  <Clock className="w-3 h-3" />
                  <span className="font-num">{challengeMode.elapsedSec.toFixed(1)}s</span>
                </>
              ) : endlessInfo ? (
                <>
                  <InfinityIcon className="w-3.5 h-3.5" />
                  無盡工坊 第 {endlessInfo.floor} 層（最高 {endlessInfo.bestFloor} 層）
                </>
              ) : (
                <>
                  <Wrench className="w-3 h-3" />
                  STAGE <span className="font-num">{level.id}/{SCREW_LEVELS.length}</span>
                </>
              )}
            </span>
            <span className="text-xs text-slate-300 font-num font-bold">
              步數 {simState.moves} · 剩餘板塊 {remPlates}/{level.plates.length}
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-black text-white mt-0.5 tracking-tight">{level.title}</h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={handleUndo}
            disabled={history.length === 0}
            title="悔棋 (Z)"
            className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 disabled:opacity-40 text-slate-100 border border-slate-700/80 transition cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            悔棋
          </button>
          <button
            onClick={handleExtraHole}
            disabled={simState.extraHoles.length > 0}
            title="鑽出 1 個額外備用螺絲孔（每關限 1 次）"
            className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl bg-emerald-950/80 hover:bg-emerald-900/80 disabled:opacity-40 text-emerald-200 border border-emerald-400/35 transition cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            +1 孔位
          </button>
          <button
            onClick={handleHint}
            title="BFS 求解器提示下一步"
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
              title="即時隨機生成一盤 BFS 驗證保證可解的新板構！"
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

      <div className="steam-glass w-full flex flex-wrap items-center justify-between gap-2 px-3.5 py-1.5 mb-2.5 rounded-xl text-xs">
        <span className="text-slate-300">{level.subtitle}</span>
        <div className="flex flex-wrap items-center gap-2">
          {activeMutatorBadge && (
            <span className="rounded-full bg-amber-500/15 border border-amber-400/40 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
              {activeMutatorBadge}
            </span>
          )}
          {goldenBoltId !== null && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-400/45 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 animate-pulse">
              <Sparkles className="w-3 h-3" />
              奇遇：拆下閃光金螺絲 +60 金幣
            </span>
          )}
          <span className="inline-flex items-center gap-1 font-bold text-amber-300">
            <Wrench className="w-3.5 h-3.5" />
            {selectedHole !== null ? '點擊亮藍色空洞旋入螺絲' : '點擊任一顆銀色螺絲卸下'}
          </span>
        </div>
      </div>

      <div ref={stageRef} style={stageFit} className="relative w-full mx-auto aspect-[760/510] rounded-2xl overflow-hidden border border-amber-400/35 shadow-[0_24px_64px_rgba(2,5,14,0.85)] bg-slate-950">
        <canvas
          ref={canvasRef}
          onPointerDown={handleCanvasDown}
          className="w-full h-full block touch-none cursor-pointer"
        />

        {status === 'won' && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
            <div className="steam-glass max-w-md w-full rounded-2xl px-6 py-6 flex flex-col items-center shadow-2xl">
              <div className="font-serif-title text-[11px] tracking-[0.22em] text-amber-300 uppercase mb-1">
                WORKSHOP UNBOLTED
              </div>
              <h3 className="text-2xl font-black text-white mb-1">工坊拆栓大成功</h3>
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
                  再拆一次
                </button>
                {challengeMode ? (
                  <button
                    onClick={() => {
                      sound.playClick();
                      challengeMode.onNextChallenge();
                    }}
                    className="steam-key px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    {challengeMode.stageIdx + 1 < challengeMode.totalStages
                      ? `極速下一關 (${challengeMode.stageIdx + 2}/${challengeMode.totalStages})`
                      : '完成極速拆栓領 +250 金幣'}
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : endlessInfo ? (
                  <button
                    onClick={() => {
                      sound.playClick();
                      endlessInfo.onNextEndless();
                    }}
                    className="steam-key px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-sm flex items-center gap-1.5 cursor-pointer"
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
                      className="steam-key px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-sm flex items-center gap-1.5 cursor-pointer"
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
