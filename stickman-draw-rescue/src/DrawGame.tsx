import React, { useEffect, useRef, useState, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  RotateCcw,
  Lightbulb,
  ChevronLeft,
  ChevronRight,
  Trophy,
  Pencil,
  ShieldCheck,
} from 'lucide-react';
import {
  WORLD_W,
  WORLD_H,
  INK_RADIUS,
  STROKE_STEP,
  DrawLevelDef,
  DrawSimWorld,
  Vec2,
  createDrawWorld,
  commitStrokeAndStart,
  stepDrawWorld,
  isPointDrawable,
  isSegmentDrawable,
  measureStrokeLength,
} from './drawEngine';
import { DRAW_LEVELS } from './drawLevels';
import { sound } from './audio';

export interface DrawGameProps {
  levelIndex: number;
  customLevel?: DrawLevelDef;
  endlessInfo?: { floor: number; bestFloor: number; onNextEndless: () => void };
  onBack: () => void;
  onLevelClear: (
    levelId: number,
    stars: number,
    coinsEarned: number,
    elapsedSec: number,
    inkLeftPct: number
  ) => void;
  onSelectLevel?: (nextIndex: number) => void;
  challengeMode?: {
    stageNum: number;
    totalStages: number;
    onChallengeFail: () => void;
  };
}

interface SparkFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  r: number;
}

export const DrawGame: React.FC<DrawGameProps> = ({
  levelIndex,
  customLevel,
  endlessInfo,
  onBack,
  onLevelClear,
  onSelectLevel,
  challengeMode,
}) => {
  const level: DrawLevelDef = customLevel ?? (DRAW_LEVELS[levelIndex] || DRAW_LEVELS[0]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [phase, setPhase] = useState<'drawing' | 'running' | 'won' | 'lost'>('drawing');
  const [inkUsed, setInkUsed] = useState(0);
  const [timeLeft, setTimeLeft] = useState(level.surviveSec ?? 5.0);
  const [failReason, setFailReason] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [usedHint, setUsedHint] = useState(false);
  const [earnedStars, setEarnedStars] = useState(3);
  const [earnedCoins, setEarnedCoins] = useState(0);

  const worldRef = useRef<DrawSimWorld>(createDrawWorld(level));
  const draftPtsRef = useRef<Vec2[]>([]);
  const drawingActiveRef = useRef(false);
  const pointerPosRef = useRef<Vec2 | null>(null);
  const sparksRef = useRef<SparkFx[]>([]);
  const shakeRef = useRef(0);
  const startWallMsRef = useRef(performance.now());
  const lastSecondTickRef = useRef<number>(5);
  const usedHintRef = useRef(false);
  const showHintRef = useRef(false);

  useEffect(() => {
    showHintRef.current = showHint;
  }, [showHint]);

  const resetStage = useCallback((lvl: DrawLevelDef) => {
    worldRef.current = createDrawWorld(lvl);
    draftPtsRef.current = [];
    drawingActiveRef.current = false;
    sparksRef.current = [];
    shakeRef.current = 0;
    startWallMsRef.current = performance.now();
    lastSecondTickRef.current = Math.ceil(lvl.surviveSec ?? 5);
    usedHintRef.current = false;
    setPhase('drawing');
    setInkUsed(0);
    setTimeLeft(lvl.surviveSec ?? 5.0);
    setFailReason('');
    setShowHint(false);
    setUsedHint(false);
  }, []);

  useEffect(() => {
    resetStage(level);
  }, [level, resetStage]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') {
        sound.playClick();
        resetStage(level);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [level, resetStage]);

  const spawnSparks = (x: number, y: number, color: string, count = 6) => {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 110;
      sparksRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        color,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.25,
        r: 2.5 + Math.random() * 2.5,
      });
    }
  };

  const finishDrawingStroke = useCallback(() => {
    if (!drawingActiveRef.current) return;
    drawingActiveRef.current = false;
    const pts = draftPtsRef.current;
    if (pts.length < 2 || measureStrokeLength(pts) < 14) {
      // Tiny accidental tap: clear cleanly so player can draw again
      draftPtsRef.current = [];
      setInkUsed(0);
      return;
    }
    sound.playRelease();
    commitStrokeAndStart(worldRef.current, pts);
    setPhase('running');
  }, []);

  const toWorldPos = (e: React.PointerEvent<HTMLCanvasElement>): Vec2 => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * WORLD_W,
      y: ((e.clientY - rect.top) / rect.height) * WORLD_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (worldRef.current.phase !== 'drawing') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toWorldPos(e);
    pointerPosRef.current = pt;
    if (!isPointDrawable(level, pt.x, pt.y)) {
      sound.playBlockedDraw();
      spawnSparks(pt.x, pt.y, '#fb7185', 7);
      return;
    }
    drawingActiveRef.current = true;
    draftPtsRef.current = [pt];
    setInkUsed(0);
    sound.playDrawTick(0);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toWorldPos(e);
    pointerPosRef.current = pt;
    if (!drawingActiveRef.current || worldRef.current.phase !== 'drawing') return;

    const pts = draftPtsRef.current;
    let last = pts[pts.length - 1];
    let curLen = measureStrokeLength(pts);
    const totalDist = Math.hypot(pt.x - last.x, pt.y - last.y);
    if (totalDist < STROKE_STEP * 0.85) return;

    const steps = Math.min(28, Math.floor(totalDist / STROKE_STEP));
    const ux = (pt.x - last.x) / totalDist;
    const uy = (pt.y - last.y) / totalDist;

    let added = false;
    for (let s = 1; s <= steps; s++) {
      if (curLen + STROKE_STEP > level.maxInk) {
        finishDrawingStroke();
        return;
      }
      const nx = last.x + ux * STROKE_STEP;
      const ny = last.y + uy * STROKE_STEP;
      if (isPointDrawable(level, nx, ny) && isSegmentDrawable(level, last.x, last.y, nx, ny)) {
        const nextPt = { x: nx, y: ny };
        pts.push(nextPt);
        last = nextPt;
        curLen += STROKE_STEP;
        added = true;
      } else {
        // Slide smoothly along obstacle border instead of cutting through it!
        const tangents: [number, number][] = [
          [-uy, ux],
          [uy, -ux],
        ];
        let slid = false;
        for (const [tx, ty] of tangents) {
          const sx = last.x + (ux * 0.5 + tx * 0.86) * STROKE_STEP;
          const sy = last.y + (uy * 0.5 + ty * 0.86) * STROKE_STEP;
          if (isPointDrawable(level, sx, sy) && isSegmentDrawable(level, last.x, last.y, sx, sy)) {
            const nextPt = { x: sx, y: sy };
            pts.push(nextPt);
            last = nextPt;
            curLen += STROKE_STEP;
            added = true;
            slid = true;
            break;
          }
        }
        if (!slid) {
          spawnSparks(nx, ny, '#fb7185', 3);
          break;
        }
      }
    }

    if (added) {
      setInkUsed(curLen);
      sound.playDrawTick(curLen / level.maxInk);
    }
  };

  const handlePointerUp = () => {
    finishDrawingStroke();
  };

  // Main 60FPS Physics + Canvas Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const drawStickman = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      r: number,
      isHostage: boolean,
      curPhase: DrawSimWorld['phase'],
      stung: boolean,
      hurtKind: string | undefined,
      t: number
    ) => {
      ctx.save();
      ctx.translate(x, y);
      const limbColor = isHostage ? '#f472b6' : '#38bdf8';
      const panic = curPhase === 'running' ? Math.sin(t * 18) * 3.5 : 0;
      const cheer = curPhase === 'won' ? -Math.abs(Math.sin(t * 8)) * 5 : 0;
      ctx.translate(0, cheer);

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Body & Limbs (Dark outline + Bright core)
      for (const pass of [
        { w: 5.5, col: '#0f172a' },
        { w: 3.0, col: limbColor },
      ]) {
        ctx.strokeStyle = pass.col;
        ctx.lineWidth = pass.w;
        ctx.beginPath();
        // Torso
        ctx.moveTo(0, -2);
        ctx.lineTo(0, 8);
        // Legs
        ctx.moveTo(0, 8);
        ctx.lineTo(-6, 15);
        ctx.moveTo(0, 8);
        ctx.lineTo(6, 15);
        // Arms
        if (curPhase === 'won') {
          ctx.moveTo(0, 1);
          ctx.lineTo(-10, -8);
          ctx.moveTo(0, 1);
          ctx.lineTo(10, -8);
        } else {
          ctx.moveTo(0, 1);
          ctx.lineTo(-9, -3 + panic);
          ctx.moveTo(0, 1);
          ctx.lineTo(9, -3 - panic);
        }
        ctx.stroke();
      }

      // Head (swollen pink bump when stung!)
      const headR = stung ? 10.5 : 8.5;
      ctx.fillStyle = stung ? '#fecdd3' : '#ffffff';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, -8, headR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Swollen bee-sting lump!
      if (stung && hurtKind === 'bee') {
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(7, -14, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Headband or Pink Bow
      if (isHostage) {
        ctx.fillStyle = '#ec4899';
        ctx.beginPath();
        ctx.arc(-4.5, -16, 3.3, 0, Math.PI * 2);
        ctx.arc(1, -16, 3.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(0, -8, headR - 1, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      }

      // Facial Expression
      ctx.strokeStyle = '#0f172a';
      ctx.fillStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      if (stung) {
        // X_X eyes
        ctx.beginPath();
        ctx.moveTo(-4.5, -10);
        ctx.lineTo(-1.5, -7);
        ctx.moveTo(-1.5, -10);
        ctx.lineTo(-4.5, -7);
        ctx.moveTo(1.5, -10);
        ctx.lineTo(4.5, -7);
        ctx.moveTo(4.5, -10);
        ctx.lineTo(1.5, -7);
        ctx.stroke();
        // Dizzy stars orbiting head!
        for (let k = 0; k < 3; k++) {
          const sa = t * 5 + (k * Math.PI * 2) / 3;
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(Math.cos(sa) * 14, -21 + Math.sin(sa) * 3.5, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (curPhase === 'won') {
        // Cool Sunglasses!
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-6.5, -11, 5.5, 3.6);
        ctx.fillRect(1, -11, 5.5, 3.6);
        ctx.beginPath();
        ctx.moveTo(-1, -9.2);
        ctx.lineTo(1, -9.2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -5.5, 3, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      } else if (curPhase === 'running') {
        // Wide nervous eyes + sweat drop!
        ctx.beginPath();
        ctx.arc(-3, -8.5, 1.5, 0, Math.PI * 2);
        ctx.arc(3, -8.5, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -4.2, 2.2, 0, Math.PI * 2);
        ctx.stroke();
        // Sweat drop
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(10, -12 + ((t * 18) % 6), 2.1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(-2.8, -8.5, 1.4, 0, Math.PI * 2);
        ctx.arc(2.8, -8.5, 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -5.5, 2.4, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }

      // Subtle safe-zone halo during drawing phase
      if (curPhase === 'drawing') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, r + INK_RADIUS + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawInkPolyline = (ctx: CanvasRenderingContext2D, pts: Vec2[], isSettled: boolean) => {
      if (pts.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const trace = () => {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
      };

      // Outer dark casing
      trace();
      ctx.strokeStyle = '#064e3b';
      ctx.lineWidth = INK_RADIUS * 2 + 2.4;
      ctx.stroke();

      // Core vibrant emerald ink
      trace();
      ctx.strokeStyle = isSettled ? '#10b981' : '#34d399';
      ctx.lineWidth = INK_RADIUS * 2 - 1.5;
      ctx.stroke();

      // Glossy top highlight
      trace();
      ctx.strokeStyle = 'rgba(209, 250, 229, 0.72)';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.restore();
    };

    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - lastTs) / 1000);
      lastTs = now;
      const nowSec = now / 1000;

      const world = worldRef.current;
      const prevPhase = world.phase;

      if (world.phase === 'running') {
        stepDrawWorld(world, dt);

        const rem = Math.max(0, world.surviveSec - world.elapsed);
        setTimeLeft(rem);
        const ceilSec = Math.ceil(rem);
        if (ceilSec < lastSecondTickRef.current && ceilSec > 0) {
          lastSecondTickRef.current = ceilSec;
          sound.playTick(ceilSec <= 2);
        }

        for (const ev of world.events) {
          if (ev.type === 'bee_bonk') {
            sound.playBeeBonk();
            if (ev.x !== undefined && ev.y !== undefined) spawnSparks(ev.x, ev.y, '#fde047', 2);
          } else if (ev.type === 'boulder_hit') {
            sound.playBoulderHit();
            shakeRef.current = Math.max(shakeRef.current, 6);
            if (ev.x !== undefined && ev.y !== undefined) spawnSparks(ev.x, ev.y, '#cbd5e1', 6);
          } else if (ev.type === 'explosion') {
            sound.playExplosion();
            shakeRef.current = 14;
            if (ev.x !== undefined && ev.y !== undefined) spawnSparks(ev.x, ev.y, '#fb923c', 18);
          }
        }

        const nextPhase = world.phase as DrawSimWorld['phase'];
        if (prevPhase === 'running' && nextPhase === 'lost') {
          sound.playStingFail();
          shakeRef.current = 11;
          setPhase('lost');
          setFailReason(world.failReason);
          challengeMode?.onChallengeFail();
        } else if (prevPhase === 'running' && nextPhase === 'won') {
          sound.playWin();
          confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
          setPhase('won');
          const usedLen = world.stroke?.length ?? 0;
          let stars = usedLen <= level.star3Ink ? 3 : usedLen <= level.star2Ink ? 2 : 1;
          if (usedHintRef.current) stars = Math.min(stars, 2);
          const coins = stars * 35 + 25;
          const wallSec = Math.max(1, Math.round((performance.now() - startWallMsRef.current) / 1000));
          const inkLeftPct = Math.max(0, Math.round((1 - usedLen / level.maxInk) * 100));
          setEarnedStars(stars);
          setEarnedCoins(coins);
          onLevelClear(level.id, stars, coins, wallSec, inkLeftPct);
        }
      } else {
        // Keep explosion visual decaying after win/loss
        for (const bm of world.bombs) {
          if (bm.exploded) bm.explosionAge += dt;
        }
      }

      if (shakeRef.current > 0) shakeRef.current = Math.max(0, shakeRef.current - dt * 28);
      for (const sp of sparksRef.current) {
        sp.life += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 260 * dt;
      }
      sparksRef.current = sparksRef.current.filter((sp) => sp.life < sp.maxLife);

      // Render Canvas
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
          if (shakeRef.current > 0) {
            ctx.translate(
              (Math.random() - 0.5) * shakeRef.current,
              (Math.random() - 0.5) * shakeRef.current
            );
          }

          // 1. Scenic Blueprint Sky Background
          const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
          sky.addColorStop(0, '#071b24');
          sky.addColorStop(0.55, '#0d2631');
          sky.addColorStop(1, '#10212b');
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, WORLD_W, WORLD_H);

          // Subtle Drafting Grid
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
          ctx.lineWidth = 1;
          for (let gx = 0; gx <= WORLD_W; gx += 38) {
            ctx.beginPath();
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, WORLD_H);
            ctx.stroke();
          }
          for (let gy = 0; gy <= WORLD_H; gy += 38) {
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.lineTo(WORLD_W, gy);
            ctx.stroke();
          }

          // 2. Wind Fan Zones
          for (const fan of level.fans ?? []) {
            ctx.save();
            ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(fan.x, fan.y, fan.w, fan.h, 10);
            ctx.fill();
            ctx.stroke();

            // Animated wind streamlines
            const dirX = fan.fx >= 0 ? 1 : -1;
            ctx.strokeStyle = 'rgba(125, 211, 252, 0.42)';
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            for (let k = 0; k < 6; k++) {
              const py = fan.y + 18 + (k * (fan.h - 36)) / 5;
              const prog = ((nowSec * 1.4 + k * 0.23) % 1);
              const px = dirX > 0 ? fan.x + prog * (fan.w - 40) : fan.x + fan.w - prog * (fan.w - 40);
              ctx.beginPath();
              ctx.moveTo(px, py);
              ctx.lineTo(px + dirX * 36, py + (fan.fy < 0 ? -7 : 0));
              ctx.stroke();
            }

            // Fan emitter badge
            const ex = dirX > 0 ? fan.x + 16 : fan.x + fan.w - 16;
            const ey = fan.y + fan.h * 0.5;
            ctx.fillStyle = '#0c4a6e';
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(ex, ey, 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#e0f2fe';
            ctx.font = 'bold 14px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(dirX > 0 ? '💨' : '🌬️', ex, ey);
            ctx.restore();
          }

          // 3. Lava Pools
          for (const lv of level.lava ?? []) {
            const lg = ctx.createLinearGradient(0, lv.y, 0, lv.y + lv.h);
            lg.addColorStop(0, '#fb923c');
            lg.addColorStop(0.35, '#ef4444');
            lg.addColorStop(1, '#7f1d1d');
            ctx.fillStyle = lg;
            ctx.fillRect(lv.x, lv.y, lv.w, lv.h);

            // Animated molten wave crest
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 3;
            ctx.beginPath();
            for (let lx = lv.x; lx <= lv.x + lv.w; lx += 14) {
              const wy = lv.y + Math.sin(nowSec * 5 + lx * 0.08) * 2.5;
              if (lx === lv.x) ctx.moveTo(lx, wy);
              else ctx.lineTo(lx, wy);
            }
            ctx.stroke();

            // Lava bubbles
            for (let b = 0; b < Math.max(2, Math.floor(lv.w / 65)); b++) {
              const bx = lv.x + 24 + b * 60 + Math.sin(nowSec * 2 + b) * 8;
              const by = lv.y + 26 - ((nowSec * 24 + b * 17) % 24);
              ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
              ctx.beginPath();
              ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // 4. Static Terrain Blocks
          for (const b of level.blocks) {
            ctx.save();
            ctx.translate(b.x, b.y);
            ctx.rotate(b.angle ?? 0);
            const hw = b.w * 0.5;
            const hh = b.h * 0.5;

            if (b.kind === 'ice') {
              const ig = ctx.createLinearGradient(0, -hh, 0, hh);
              ig.addColorStop(0, '#bae6fd');
              ig.addColorStop(1, '#0284c7');
              ctx.fillStyle = ig;
              ctx.strokeStyle = '#e0f2fe';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.roundRect(-hw, -hh, b.w, b.h, 6);
              ctx.fill();
              ctx.stroke();
            } else if (b.kind === 'wood') {
              ctx.fillStyle = '#92400e';
              ctx.strokeStyle = '#451a03';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.roundRect(-hw, -hh, b.w, b.h, 5);
              ctx.fill();
              ctx.stroke();
            } else {
              // Stone block + grassy cap if flat
              ctx.fillStyle = '#1e293b';
              ctx.strokeStyle = '#475569';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.roundRect(-hw, -hh, b.w, b.h, 7);
              ctx.fill();
              ctx.stroke();

              if (!b.angle && b.h >= 40) {
                ctx.fillStyle = '#10b981';
                ctx.beginPath();
                ctx.roundRect(-hw + 1, -hh + 1, b.w - 2, 10, [6, 6, 2, 2]);
                ctx.fill();
              }
            }
            ctx.restore();
          }

          // 5. Spikes
          for (const sp of level.spikes ?? []) {
            ctx.save();
            ctx.fillStyle = '#e2e8f0';
            ctx.strokeStyle = '#be123c';
            ctx.lineWidth = 1.8;
            const teeth = Math.max(3, Math.floor((sp.dir === 'left' || sp.dir === 'right' ? sp.h : sp.w) / 14));
            for (let i = 0; i < teeth; i++) {
              ctx.beginPath();
              if (sp.dir === 'right') {
                const th = sp.h / teeth;
                const ty = sp.y + i * th;
                ctx.moveTo(sp.x, ty);
                ctx.lineTo(sp.x + sp.w, ty + th * 0.5);
                ctx.lineTo(sp.x, ty + th);
              } else if (sp.dir === 'left') {
                const th = sp.h / teeth;
                const ty = sp.y + i * th;
                ctx.moveTo(sp.x + sp.w, ty);
                ctx.lineTo(sp.x, ty + th * 0.5);
                ctx.lineTo(sp.x + sp.w, ty + th);
              } else if (sp.dir === 'up') {
                const tw = sp.w / teeth;
                const tx = sp.x + i * tw;
                ctx.moveTo(tx, sp.y + sp.h);
                ctx.lineTo(tx + tw * 0.5, sp.y);
                ctx.lineTo(tx + tw, sp.y + sp.h);
              } else {
                const tw = sp.w / teeth;
                const tx = sp.x + i * tw;
                ctx.moveTo(tx, sp.y);
                ctx.lineTo(tx + tw * 0.5, sp.y + sp.h);
                ctx.lineTo(tx + tw, sp.y);
              }
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }
            ctx.restore();
          }

          // 6. Anchor Pegs
          for (const peg of level.pegs ?? []) {
            const pr = peg.r ?? 9;
            ctx.save();
            if (world.phase === 'drawing') {
              ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
              ctx.lineWidth = 1.6;
              ctx.setLineDash([4, 3]);
              ctx.beginPath();
              ctx.arc(peg.x, peg.y, pr + 9 + Math.sin(nowSec * 4) * 2, 0, Math.PI * 2);
              ctx.stroke();
              ctx.setLineDash([]);
            }
            ctx.fillStyle = '#94a3b8';
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.arc(peg.x, peg.y, pr, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(peg.x, peg.y, pr * 0.42, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 7. Hint Blueprint Ghost Stroke (if enabled)
          if (showHintRef.current && level.hintStroke.length >= 2) {
            ctx.save();
            ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.setLineDash([10, 8]);
            ctx.lineDashOffset = -nowSec * 36;
            ctx.beginPath();
            ctx.moveTo(level.hintStroke[0][0], level.hintStroke[0][1]);
            for (let i = 1; i < level.hintStroke.length; i++) {
              ctx.lineTo(level.hintStroke[i][0], level.hintStroke[i][1]);
            }
            ctx.stroke();
            ctx.setLineDash([]);

            // Pulsing start dot
            const [sx, sy] = level.hintStroke[0];
            ctx.fillStyle = '#22d3ee';
            ctx.beginPath();
            ctx.arc(sx, sy, 6 + Math.sin(nowSec * 7) * 1.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 8. Bee Hives
          for (const h of level.hives ?? []) {
            const vib = world.phase === 'running' ? Math.sin(nowSec * 42) * 2.5 : Math.sin(nowSec * 3) * 1;
            ctx.save();
            ctx.translate(h.x + vib, h.y);
            // Stem
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(0, -28);
            ctx.lineTo(0, -18);
            ctx.stroke();
            // Honeycomb tiers
            ctx.fillStyle = '#f59e0b';
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 2.4;
            for (const [ry, rw] of [
              [-11, 14],
              [-2, 20],
              [7, 18],
              [15, 11],
            ]) {
              ctx.beginPath();
              ctx.ellipse(0, ry, rw, 6.5, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
            // Dark entrance
            ctx.fillStyle = '#1c1917';
            ctx.beginPath();
            ctx.arc(0, 5, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 9. Boulders
          for (const bd of world.boulders) {
            ctx.save();
            ctx.translate(bd.x, bd.y);
            ctx.rotate(bd.angle);
            const bg = ctx.createRadialGradient(-bd.r * 0.3, -bd.r * 0.3, 4, 0, 0, bd.r);
            bg.addColorStop(0, '#94a3b8');
            bg.addColorStop(1, '#334155');
            ctx.fillStyle = bg;
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.arc(0, 0, bd.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            // Cracks
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-bd.r * 0.5, -bd.r * 0.2);
            ctx.lineTo(0, 2);
            ctx.lineTo(bd.r * 0.45, -bd.r * 0.35);
            ctx.moveTo(0, 2);
            ctx.lineTo(bd.r * 0.2, bd.r * 0.55);
            ctx.stroke();
            ctx.restore();
          }

          // 10. Bombs & Explosions
          for (const bm of world.bombs) {
            if (bm.exploded) {
              if (bm.explosionAge < 0.55) {
                const p = bm.explosionAge / 0.55;
                ctx.save();
                ctx.globalAlpha = 1 - p;
                const rad = bm.blastRadius * (0.35 + p * 0.75);
                const eg = ctx.createRadialGradient(bm.x, bm.y, 4, bm.x, bm.y, rad);
                eg.addColorStop(0, '#fef08a');
                eg.addColorStop(0.5, '#f97316');
                eg.addColorStop(1, 'rgba(220, 38, 38, 0)');
                ctx.fillStyle = eg;
                ctx.beginPath();
                ctx.arc(bm.x, bm.y, rad, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }
              continue;
            }
            ctx.save();
            ctx.translate(bm.x, bm.y);
            ctx.rotate(bm.angle);
            ctx.fillStyle = '#18181b';
            ctx.strokeStyle = bm.fuse < 0.7 && Math.floor(nowSec * 16) % 2 === 0 ? '#ef4444' : '#52525b';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.arc(0, 0, bm.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            // Sparking fuse
            ctx.strokeStyle = '#d4d4d8';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(0, -bm.r);
            ctx.quadraticCurveTo(6, -bm.r - 8, 12, -bm.r - 5);
            ctx.stroke();
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(12, -bm.r - 5, 3.5 + Math.sin(nowSec * 28) * 1.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 11. Stickmen
          for (const sm of world.stickmen) {
            drawStickman(ctx, sm.x, sm.y, sm.r, sm.isHostage, world.phase, sm.stung, sm.hurtKind, nowSec);
          }

          // 12. Drawn Ink Shield (Draft or Rigid-Body Simulated)
          if (world.phase === 'drawing') {
            drawInkPolyline(ctx, draftPtsRef.current, false);
          } else if (world.stroke) {
            drawInkPolyline(ctx, world.stroke.worldPts, true);
          }

          // 13. Angry Buzzing Bees
          for (const bee of world.bees) {
            ctx.save();
            ctx.translate(bee.x, bee.y);
            const ang = Math.atan2(bee.vy, bee.vx);
            ctx.rotate(ang);
            // Flapping wings
            const wingY = Math.sin(nowSec * 65 + bee.id) * 4;
            ctx.fillStyle = 'rgba(224, 242, 254, 0.78)';
            ctx.beginPath();
            ctx.ellipse(-1, -7 + wingY * 0.4, 5.5, 3, -0.4, 0, Math.PI * 2);
            ctx.fill();
            // Yellow-black striped body
            ctx.fillStyle = '#facc15';
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(0, 0, 8.5, 6, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(-2, -5.5);
            ctx.lineTo(-2, 5.5);
            ctx.moveTo(2.5, -5);
            ctx.lineTo(2.5, 5);
            ctx.stroke();
            // Angry eye + stinger
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.arc(5, -1.5, 1.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 14. Sparks FX
          for (const sp of sparksRef.current) {
            const a = 1 - sp.life / sp.maxLife;
            ctx.fillStyle = sp.color;
            ctx.globalAlpha = Math.max(0, a);
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.r * a, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          // 15. Big Dramatic Countdown Pill on Canvas while Running!
          if (world.phase === 'running') {
            const rem = Math.max(0, world.surviveSec - world.elapsed);
            ctx.save();
            ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
            ctx.strokeStyle = rem <= 1.5 ? '#34d399' : '#fbbf24';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(WORLD_W / 2 - 54, 12, 108, 36, 18);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = rem <= 1.5 ? '#6ee7b7' : '#fef08a';
            ctx.font = '900 18px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`🛡️ ${rem.toFixed(1)}s`, WORLD_W / 2, 31);
            ctx.restore();
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [level, challengeMode, onLevelClear]);

  const inkPct = Math.max(0, Math.min(100, Math.round((1 - inkUsed / level.maxInk) * 100)));
  const star3PosPct = Math.round((1 - level.star3Ink / level.maxInk) * 100);
  const star2PosPct = Math.round((1 - level.star2Ink / level.maxInk) * 100);
  const projectedStars = inkUsed <= level.star3Ink ? 3 : inkUsed <= level.star2Ink ? 2 : 1;

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col items-center px-3 py-3">
      {/* Top Header */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-2.5 bg-slate-900/90 border border-emerald-400/35 rounded-2xl px-3.5 py-2.5 shadow-lg">
        <button
          onClick={() => {
            sound.playClick();
            onBack();
          }}
          className="flex items-center gap-1 text-sm font-bold text-slate-200 hover:text-emerald-300 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 transition cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          返回選關
        </button>

        <div className="flex flex-col items-center">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
              {challengeMode
                ? `🏆 極速神筆 ${challengeMode.stageNum}/${challengeMode.totalStages}`
                : endlessInfo
                  ? `♾️ 無盡救援 第 ${endlessInfo.floor} 關（最高 ${endlessInfo.bestFloor} 關）`
                  : `一筆畫救援 STAGE ${level.id}/${DRAW_LEVELS.length}`}
            </span>
            <span className="text-xs text-slate-400 font-mono">
              {phase === 'drawing' ? '✏️ 畫線中' : `⏳ ${timeLeft.toFixed(1)}s`}
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-black text-white mt-0.5">{level.title}</h2>
        </div>

        <div className="flex items-center gap-1.5">
          {!challengeMode && (
            <button
              onClick={() => {
                sound.playClick();
                setShowHint((h) => !h);
                setUsedHint(true);
                usedHintRef.current = true;
              }}
              title="顯示物理實測參考線（使用提示上限 2 顆星）"
              className={`flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl border transition cursor-pointer ${
                showHint
                  ? 'bg-cyan-500/25 text-cyan-200 border-cyan-400'
                  : 'bg-slate-800 hover:bg-slate-700 text-cyan-300 border-cyan-400/35'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              提示
            </button>
          )}
          <button
            onClick={() => {
              sound.playClick();
              resetStage(level);
            }}
            title="重畫整關 (R)"
            className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            重畫
          </button>
        </div>
      </div>

      {/* Subtitle + Live Ink Meter with 3-Star Thresholds */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 mb-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-xs">
        <span className="text-slate-300">{level.subtitle}</span>
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="flex items-center gap-1 font-black text-emerald-300">
            <Pencil className="w-3.5 h-3.5" /> 剩餘墨水 {inkPct}%
          </span>
          <div className="relative w-32 h-3 rounded-full bg-slate-800 overflow-hidden border border-slate-700">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-teal-300 transition-all duration-75"
              style={{ width: `${inkPct}%` }}
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-white/80"
              style={{ left: `${star3PosPct}%` }}
              title="3 星省墨門檻"
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-amber-300/70"
              style={{ left: `${star2PosPct}%` }}
              title="2 星省墨門檻"
            />
          </div>
          <span className="text-amber-300 font-black tracking-tighter">
            {'★'.repeat(projectedStars)}
            <span className="text-slate-600">{'★'.repeat(3 - projectedStars)}</span>
          </span>
        </div>
      </div>

      {/* Main Interactive Drawing + Physics Canvas */}
      <div className="relative w-full aspect-[760/510] rounded-3xl overflow-hidden border-4 border-slate-800 shadow-[0_0_45px_rgba(6,78,59,0.55)] bg-slate-950">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full block touch-none cursor-crosshair"
        />

        {/* Subtle Drawing Hint Pill on Bottom */}
        {phase === 'drawing' && inkUsed === 0 && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-slate-950/80 border border-emerald-400/45 text-emerald-200 text-xs font-black tracking-wide animate-pulse">
            ✏️ 按住拖曳畫出「一筆防護罩」，放開即啟動 5 秒物理考驗！
          </div>
        )}

        {/* Win Overlay */}
        {phase === 'won' && !challengeMode && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <div className="px-3.5 py-1 rounded-full bg-emerald-400/20 border-2 border-emerald-400 text-emerald-300 text-xs font-black tracking-widest mb-2 rotate-[-2deg]">
              【RESCUE COMPLETE!! 完美守護 5 秒！】
            </div>
            <h3 className="text-2xl font-black text-white mb-1 flex items-center gap-2">
              <ShieldCheck className="w-7 h-7 text-emerald-400" />
              一筆畫救援成功！
            </h3>
            <p className="text-sm font-black text-emerald-300 mb-1">
              剩餘墨水：{inkPct}% {usedHint ? '（使用提示上限 2 星）' : ''}
            </p>
            <div className="flex items-center gap-2 text-3xl my-2">
              {[1, 2, 3].map((s) => (
                <span
                  key={s}
                  className={
                    s <= earnedStars
                      ? 'text-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.8)]'
                      : 'text-slate-700'
                  }
                >
                  ★
                </span>
              ))}
            </div>
            <p className="text-sm font-bold text-amber-300 mb-5">💰 獲得 +{earnedCoins} 金幣</p>

            <div className="flex flex-wrap justify-center gap-3">
              <button
                onClick={() => {
                  sound.playClick();
                  resetStage(level);
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm cursor-pointer"
              >
                挑戰更省墨
              </button>
              {endlessInfo ? (
                <button
                  onClick={() => {
                    sound.playClick();
                    endlessInfo.onNextEndless();
                  }}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 font-black text-sm flex items-center gap-1 shadow-lg hover:brightness-110 cursor-pointer"
                >
                  前進第 {endlessInfo.floor + 1} 關 <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                onSelectLevel &&
                levelIndex + 1 < DRAW_LEVELS.length && (
                  <button
                    onClick={() => {
                      sound.playClick();
                      onSelectLevel(levelIndex + 1);
                    }}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 font-black text-sm flex items-center gap-1 shadow-lg hover:brightness-110 cursor-pointer"
                  >
                    下一關 <ChevronRight className="w-4 h-4" />
                  </button>
                )
              )}
              <button
                onClick={() => {
                  sound.playClick();
                  onBack();
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm cursor-pointer"
              >
                返回大廳
              </button>
            </div>
          </div>
        )}

        {/* Fail Overlay */}
        {phase === 'lost' && !challengeMode && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <div className="px-3.5 py-1 rounded-full bg-rose-500/20 border-2 border-rose-500 text-rose-300 text-xs font-black tracking-widest mb-2 rotate-[2deg]">
              【RESCUE FAILED!! 救援失敗】
            </div>
            <h3 className="text-2xl font-black text-white mb-2">😱 差一點就撐住了！</h3>
            <p className="text-sm text-rose-200 max-w-md mb-5">{failReason}</p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                onClick={() => {
                  sound.playClick();
                  resetStage(level);
                }}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-sm flex items-center gap-1.5 shadow-lg hover:brightness-110 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> 立刻重畫 (R)
              </button>
              <button
                onClick={() => {
                  sound.playClick();
                  resetStage(level);
                  setShowHint(true);
                  setUsedHint(true);
                  usedHintRef.current = true;
                }}
                className="px-4 py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 font-bold text-sm flex items-center gap-1 cursor-pointer"
              >
                <Lightbulb className="w-4 h-4" /> 看參考線重畫
              </button>
            </div>
          </div>
        )}

        {/* Challenge Banner Overlay */}
        {challengeMode && (phase === 'won' || phase === 'lost') && (
          <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center text-center p-6">
            <Trophy className="w-12 h-12 text-amber-400 mb-2 animate-bounce" />
            <h3 className="text-2xl font-black text-white">
              {phase === 'won' ? '✨ 完美撐過 5 秒！準備進入下一關…' : '💥 護罩失守！結算排名成績中…'}
            </h3>
          </div>
        )}
      </div>
    </div>
  );
};
