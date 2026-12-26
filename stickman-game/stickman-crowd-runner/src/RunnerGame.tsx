import React, { useEffect, useRef, useState, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Trophy,
  Flame,
  Users,
  Coins,
  Crown,
  Infinity as InfinityIcon,
  Play,
  Zap,
} from 'lucide-react';
import {
  RunnerLevelDef,
  RunnerSimWorld,
  SimTrackObj,
  createRunnerWorld,
  stepRunnerWorld,
  formatGateText,
  isGatePositive,
  getSquadHalfWidth,
} from './runnerEngine';
import { RUNNER_LEVELS } from './runnerLevels';
import {
  drawChapterBackdrop,
  drawBrandStickman,
  drawComicCallout,
  type ArcadeChapter,
} from './arcadeArt';
import {
  drawRunnerCharacter,
  squadCharacterScale,
  visibleRunnerCount,
  RUNNER_CHAR_HEIGHT,
  type RunnerFace,
} from './runnerCharacter';
import { sound } from './audio';
import { arcadeBgm, drawSharedParticle, getActiveSkinColors, getSharedImage, haptic, playComboChime, playSharedSfx, recordStreakLoss } from './arcadeJuice';
import { useStageFit } from './useStageFit';

const CANVAS_W = 760;
const CANVAS_H = 510;
const HORIZON_Y = 118;
const PLAYER_Y = 436;
const ROAD_HALF_W = 248;
const CAM_FOCAL = 210;
const DRAW_MAX_DZ = 1150;

export interface RunnerGameProps {
  levelIndex: number;
  customLevel?: RunnerLevelDef;
  endlessInfo?: { floor: number; bestFloor: number; onNextEndless: () => void };
  onBack: () => void;
  onLevelClear: (
    levelId: number,
    stars: number,
    coinsEarned: number,
    remainCrowd: number,
    peakCrowd: number
  ) => void;
  onSelectLevel?: (nextIndex: number) => void;
  challengeMode?: {
    stageNum: number;
    totalStages: number;
    onChallengeFail: () => void;
  };
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  r: number;
  life: number;
  maxLife: number;
  shard?: boolean;
  rot?: number;
  vrot?: number;
}

/** 被打飛的火柴人（純畫面效果） */
interface FallenRunner {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  scale: number;
  life: number;
  maxLife: number;
  enemy: boolean;
}

/** 角色演出狀態：只影響畫面，不回寫 RunnerSimWorld */
interface SquadFx {
  lastCrowd: number;
  hurt: number;
  joy: number;
  recoil: number;
  joinFrom: number;
  joinAge: number;
  lastX: number;
  lean: number;
  facing: 1 | -1;
  charScale: number;
  offsets: { x: number; dz: number }[];
  fallen: FallenRunner[];
  bossDrop: number;
}

function createSquadFx(count: number): SquadFx {
  return {
    lastCrowd: count,
    hurt: 0,
    joy: 0,
    recoil: 0,
    joinFrom: 9999,
    joinAge: 1,
    lastX: 0,
    lean: 0,
    facing: 1,
    charScale: squadCharacterScale(count),
    offsets: [],
    fallen: [],
    bossDrop: 0,
  };
}

function project(trackX: number, dz: number): { sx: number; sy: number; scale: number } {
  const depth = Math.max(35, dz + CAM_FOCAL);
  const scale = CAM_FOCAL / depth;
  return {
    sx: CANVAS_W * 0.5 + trackX * ROAD_HALF_W * scale,
    sy: HORIZON_Y + (PLAYER_Y - HORIZON_Y) * scale,
    scale,
  };
}

export const RunnerGame: React.FC<RunnerGameProps> = ({
  levelIndex,
  customLevel,
  endlessInfo,
  onBack,
  onLevelClear,
  onSelectLevel,
  challengeMode,
}) => {
  const level: RunnerLevelDef = customLevel ?? (RUNNER_LEVELS[levelIndex] || RUNNER_LEVELS[0]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stageRef, stageFit] = useStageFit(760 / 510);

  const [phase, setPhase] = useState<'ready' | 'running' | 'boss' | 'won' | 'lost'>('ready');
  const [hudCrowd, setHudCrowd] = useState(level.startCount);
  const [hudFirepower, setHudFirepower] = useState(1);
  const [hudProgress, setHudProgress] = useState(0);
  const [failReason, setFailReason] = useState('');
  const [earnedStars, setEarnedStars] = useState(3);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const [finalPeak, setFinalPeak] = useState(level.startCount);
  const [stairMultiplier, setStairMultiplier] = useState(1);
  const [winOverlayReady, setWinOverlayReady] = useState(false);

  const worldRef = useRef<RunnerSimWorld>(createRunnerWorld(level));
  const readyRef = useRef(true);
  const keysRef = useRef({ left: false, right: false });
  const pointerDownRef = useRef(false);
  const particlesRef = useRef<BurstParticle[]>([]);
  const squadFxRef = useRef<SquadFx>(createSquadFx(level.startCount));
  const shakeRef = useRef(0);
  const hitStopRef = useRef(0);
  const flashAlphaRef = useRef(0);
  const comboRef = useRef(0);
  const feverChargeRef = useRef(0); // 0..100
  const feverTimerRef = useRef(0); // >0 during 3.5s FEVER!
  const winStairRef = useRef<{ active: boolean; timer: number; targetStep: number; lastStepSound: number }>({
    active: false,
    timer: 0,
    targetStep: 1,
    lastStepSound: 0,
  });

  const resetStage = useCallback((lvl: RunnerLevelDef, autoStart = false) => {
    worldRef.current = createRunnerWorld(lvl);
    readyRef.current = !autoStart;
    particlesRef.current = [];
    squadFxRef.current = createSquadFx(lvl.startCount);
    shakeRef.current = 0;
    hitStopRef.current = 0;
    flashAlphaRef.current = 0;
    comboRef.current = 0;
    feverChargeRef.current = 0;
    feverTimerRef.current = 0;
    winStairRef.current = { active: false, timer: 0, targetStep: 1, lastStepSound: 0 };
    arcadeBgm.setIntense(false);
    setPhase(autoStart ? 'running' : 'ready');
    setWinOverlayReady(false);
    setStairMultiplier(1);
    setHudCrowd(lvl.startCount);
    setHudFirepower(1);
    setHudProgress(0);
    setFailReason('');
    setFinalPeak(lvl.startCount);
  }, []);

  useEffect(() => {
    resetStage(level, !!challengeMode);
  }, [level, challengeMode, resetStage]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysRef.current.left = true;
        if (readyRef.current) {
          readyRef.current = false;
          setPhase('running');
        }
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysRef.current.right = true;
        if (readyRef.current) {
          readyRef.current = false;
          setPhase('running');
        }
      } else if (e.key === 'r' || e.key === 'R') {
        sound.playClick();
        resetStage(level, true);
      } else if (e.key === ' ' && readyRef.current) {
        readyRef.current = false;
        setPhase('running');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [level, resetStage]);

  const spawnBurst = (sx: number, sy: number, color: string, count = 12, shard = false) => {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (shard ? 110 : 60) + Math.random() * 210;
      particlesRef.current.push({
        x: sx + (shard ? (Math.random() - 0.5) * 70 : 0),
        y: sy + (shard ? (Math.random() - 0.5) * 40 : 0),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (shard ? 110 : 65),
        color,
        r: (shard ? 6 : 2.5) + Math.random() * (shard ? 7 : 3.5),
        life: 0,
        maxLife: 0.45 + Math.random() * 0.28,
        shard,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
      });
    }
  };

  const steerFromPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const norm = ((e.clientX - rect.left) / rect.width - 0.5) * 2.5;
    worldRef.current.targetX = Math.max(-0.82, Math.min(0.82, norm));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerDownRef.current = true;
    if (readyRef.current) {
      sound.playClick();
      readyRef.current = false;
      setPhase('running');
    }
    steerFromPointer(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointerDownRef.current || (!readyRef.current && e.pointerType === 'mouse')) {
      steerFromPointer(e);
    }
  };

  const handlePointerUp = () => {
    pointerDownRef.current = false;
  };

  // Main 60FPS Pseudo-3D Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;

    const spawnFallen = (sx: number, sy: number, scale: number, count: number, enemy: boolean) => {
      const list = squadFxRef.current.fallen;
      for (let i = 0; i < count && list.length < 26; i++) {
        const dir = Math.random() < 0.5 ? -1 : 1;
        list.push({
          x: sx + (Math.random() - 0.5) * 60 * scale,
          y: sy - Math.random() * 16,
          vx: dir * (90 + Math.random() * 230),
          vy: -(230 + Math.random() * 240),
          rot: 0,
          vrot: dir * (6 + Math.random() * 9),
          scale,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.3,
          enemy,
        });
      }
    };

    const updateSquadFx = (world: RunnerSimWorld, dt: number) => {
      const fx = squadFxRef.current;
      fx.hurt = Math.max(0, fx.hurt - dt);
      fx.joy = Math.max(0, fx.joy - dt);
      fx.recoil = Math.max(0, fx.recoil - dt * 9);
      fx.joinAge += dt;
      fx.bossDrop = Math.max(0, fx.bossDrop - dt);

      const diff = world.crowd - fx.lastCrowd;
      if (diff > 0) {
        fx.joinFrom = visibleRunnerCount(fx.lastCrowd);
        fx.joinAge = 0;
        fx.joy = 0.62;
      } else if (diff < 0) {
        const at = project(world.playerX, 0);
        if (world.phase === 'boss') {
          if (fx.bossDrop <= 0) {
            spawnFallen(at.sx, at.sy - 30, fx.charScale, 1, false);
            fx.bossDrop = 0.07;
          }
        } else {
          fx.hurt = 0.55;
          fx.joy = 0;
          spawnFallen(at.sx, at.sy - 10, fx.charScale, Math.min(8, -diff), false);
        }
      }
      fx.lastCrowd = world.crowd;

      if (dt > 0) {
        const vx = (world.playerX - fx.lastX) / dt;
        fx.lastX = world.playerX;
        const want = Math.max(-0.42, Math.min(0.42, vx * 0.2));
        fx.lean += (want - fx.lean) * Math.min(1, dt * 12);
        if (fx.lean > 0.09) fx.facing = 1;
        else if (fx.lean < -0.09) fx.facing = -1;
      }
      fx.charScale += (squadCharacterScale(world.crowd) - fx.charScale) * Math.min(1, dt * 6);

      for (const f of fx.fallen) {
        f.life += dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vy += 900 * dt;
        f.rot += f.vrot * dt;
      }
      fx.fallen = fx.fallen.filter((f) => f.life < f.maxLife);
    };

    /** 前方 260 單位內，會不會撞上危險物？只用來決定表情 */
    const isInDanger = (world: RunnerSimWorld, x: number): boolean => {
      if (world.phase !== 'running') return false;
      for (const obj of world.objects) {
        const dz = obj.z - world.playerZ;
        if (dz > 260 || dz < (obj.kind === 'pit' ? -obj.zLen : -10)) continue;
        if (obj.kind === 'saw' && Math.abs(x - obj.x) < obj.radius + 0.16) return true;
        if (obj.kind === 'pit' && x > obj.xMin - 0.06 && x < obj.xMax + 0.06) return true;
        if (obj.kind === 'barrel' && !obj.broken && !obj.passed && dz < 170 && Math.abs(x - obj.x) < 0.28) return true;
        if (obj.kind === 'gate_pair' && !obj.triggered && !isGatePositive(world.playerX < obj.divider ? obj.left : obj.right)) {
          return true;
        }
      }
      return false;
    };

    const drawPill = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      text: string,
      bg: string,
      fg: string,
      border: string,
      fontSize = 14
    ) => {
      ctx.save();
      ctx.font = `900 ${fontSize}px system-ui, "Noto Sans TC", sans-serif`;
      const w = Math.max(44, ctx.measureText(text).width + 18);
      const h = fontSize + 10;
      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y + 0.5);
      ctx.restore();
    };

    const SIM_STEP = 1 / 60;
    let stepDebt = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.034, (now - lastTs) / 1000);
      lastTs = now;
      const nowSec = now / 1000;
      const world = worldRef.current;

      if (hitStopRef.current > 0) {
        hitStopRef.current = Math.max(0, hitStopRef.current - dt);
        rafId = requestAnimationFrame(loop);
        return;
      }

      if (!readyRef.current && (world.phase === 'running' || world.phase === 'boss')) {
        // Keyboard horizontal velocity
        const kbDir = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
        if (kbDir !== 0) {
          world.targetX = Math.max(-0.82, Math.min(0.82, world.targetX + kbDir * dt * 2.15));
        }

        // Advance FEVER Overdrive timer (rapid golden bonus shots while active!)
        if (feverTimerRef.current > 0) {
          feverTimerRef.current = Math.max(0, feverTimerRef.current - dt);
          if (feverTimerRef.current === 0 && world.phase !== 'boss') {
            arcadeBgm.setIntense(false);
          }
        }

        const addFever = (amt: number) => {
          if (feverTimerRef.current > 0) return;
          feverChargeRef.current = Math.min(100, feverChargeRef.current + amt);
          if (feverChargeRef.current >= 100) {
            feverChargeRef.current = 0;
            feverTimerRef.current = 3.6;
            world.giantTimer = Math.max(world.giantTimer, 4.4);
            flashAlphaRef.current = 0.38;
            shakeRef.current = Math.max(shakeRef.current, 7);
            haptic('combo');
            playComboChime(8);
            arcadeBgm.setIntense(true);
            world.popups.push({
              x: world.playerX,
              z: world.playerZ + 45,
              text: '👑 巨人隊長降臨 + FEVER!',
              color: '#fde047',
              age: 0,
              maxAge: 1.25,
            });
          }
        };

        const prevPhase = world.phase;
        // 固定以 1/60 秒推進模擬。射擊與紅門洗白的次數會受步長影響，
        // 若直接用畫面更新時間，同一關在 30fps 的電腦會比 60fps 難很多。
        stepDebt += Math.abs(dt - SIM_STEP) < 0.002 ? SIM_STEP : dt;
        const stepEvents: RunnerSimWorld['events'] = [];
        while (stepDebt >= SIM_STEP - 1e-6 && (world.phase === 'running' || world.phase === 'boss')) {
          stepDebt -= SIM_STEP;
          if (feverTimerRef.current > 0) world.shootCooldown = Math.min(world.shootCooldown, 0.032);
          const prevCooldown = world.shootCooldown;
          stepRunnerWorld(world, SIM_STEP);
          if (world.shootCooldown > prevCooldown) squadFxRef.current.recoil = 1;
          stepEvents.push(...world.events);
        }

        // Handle sound & particles from simulation events
        for (const ev of stepEvents) {
          const proj =
            ev.x !== undefined && ev.z !== undefined
              ? project(ev.x, ev.z - world.playerZ)
              : { sx: CANVAS_W / 2, sy: PLAYER_Y - 30, scale: 1 };
          if (ev.type === 'good_gate') {
            sound.playGoodGate(ev.isMul);
            playComboChime(comboRef.current++);
            haptic(ev.isMul ? 'combo' : 'good');
            addFever(ev.isMul ? 45 : 30);
            if (ev.isMul) {
              hitStopRef.current = 0.035;
              flashAlphaRef.current = 0.2;
            }
            spawnBurst(proj.sx, proj.sy - 32, ev.isMul ? '#fde047' : '#38bdf8', ev.isMul ? 20 : 14, true);
          } else if (ev.type === 'bad_gate') {
            sound.playBadGate();
            comboRef.current = 0;
            haptic('hit');
            shakeRef.current = 8;
            spawnBurst(proj.sx, proj.sy - 32, '#fb7185', 16, true);
          } else if (ev.type === 'gate_tick') {
            sound.playGateTickUp();
            addFever(3.5);
            spawnBurst(proj.sx, proj.sy - 26, '#fde047', 4, false);
          } else if (ev.type === 'barrel_break') {
            playSharedSfx('wood', 0.36);
            sound.playBarrelBreak();
            playComboChime(comboRef.current++ + 1);
            haptic('combo');
            addFever(35);
            hitStopRef.current = 0.035;
            shakeRef.current = Math.max(shakeRef.current, 6);
            spawnBurst(proj.sx, proj.sy - 18, '#fbbf24', 20, true);
          } else if (ev.type === 'clash') {
            sound.playClashPop();
            spawnFallen(proj.sx, proj.sy - 12, Math.max(0.35, proj.scale * 1.1), 6, true);
            haptic('hit');
            shakeRef.current = Math.max(shakeRef.current, 9);
            spawnBurst(proj.sx, proj.sy - 20, '#f87171', 18, true);
            spawnBurst(proj.sx, proj.sy - 20, '#fef08a', 8, false);
          } else if (ev.type === 'saw') {
            sound.playSawSlice();
            comboRef.current = 0;
            haptic('hit');
            shakeRef.current = Math.max(shakeRef.current, 9);
            spawnBurst(proj.sx, proj.sy - 14, '#fef08a', 10, false);
            spawnBurst(proj.sx, proj.sy - 14, '#fb7185', 12, true);
          } else if (ev.type === 'boss_hit') {
            sound.playBossHit();
            shakeRef.current = Math.max(shakeRef.current, 5);
            spawnBurst(CANVAS_W / 2 + (Math.random() - 0.5) * 60, PLAYER_Y - 75, '#fb923c', 4);
          }
        }

        const nextPhase = world.phase as RunnerSimWorld['phase'];
        if (prevPhase !== nextPhase) {
          if (nextPhase === 'boss') {
            setPhase('boss');
            arcadeBgm.setIntense(true);
            haptic('boss');
          } else if (nextPhase === 'won') {
            sound.playWin();
            haptic('boss');
            hitStopRef.current = 0.085;
            flashAlphaRef.current = 0.58;
            arcadeBgm.setIntense(false);
            confetti({ particleCount: 90, spread: 80, origin: { y: 0.58 } });
            setPhase('won');
            setHudCrowd(world.crowd);
            setFinalPeak(world.peakCrowd);
            const stars =
              world.crowd >= level.star3Remain ? 3 : world.crowd >= level.star2Remain ? 2 : 1;
            // Count Masters Victory Bonus Staircase Multiplier (×1..×5 based on surviving crowd!)
            const mult =
              world.crowd >= level.star3Remain * 1.75
                ? 5
                : world.crowd >= level.star3Remain * 1.25
                  ? 4
                  : world.crowd >= level.star3Remain
                    ? 3
                    : world.crowd >= level.star2Remain
                      ? 2
                      : 1;
            setStairMultiplier(mult);
            setWinOverlayReady(false);
            winStairRef.current = { active: true, timer: 0, targetStep: mult, lastStepSound: 0 };
            const baseCoins = stars * 35 + Math.min(60, Math.floor(world.crowd * 0.3));
            const coins = Math.round(baseCoins * (1 + (mult - 1) * 0.25));
            setEarnedStars(stars);
            setEarnedCoins(coins);
            onLevelClear(level.id, stars, coins, world.crowd, world.peakCrowd);
          } else if (nextPhase === 'lost') {
            sound.playFail();
            haptic('fail');
            arcadeBgm.setIntense(false);
            recordStreakLoss('runner');
            shakeRef.current = 12;
            setPhase('lost');
            setHudCrowd(0);
            setFailReason(world.failReason);
            challengeMode?.onChallengeFail();
          }
        }

        hudTimer += dt;
        if (hudTimer >= 0.08) {
          hudTimer = 0;
          setHudCrowd(world.crowd);
          setHudFirepower(world.firepower);
          setHudProgress(Math.min(100, Math.round((world.playerZ / level.length) * 100)));
        }
      }

      updateSquadFx(world, dt);
      if (shakeRef.current > 0) shakeRef.current = Math.max(0, shakeRef.current - dt * 28);
      if (flashAlphaRef.current > 0) flashAlphaRef.current = Math.max(0, flashAlphaRef.current - dt * 2.8);
      for (const p of particlesRef.current) {
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt;
        if (p.rot !== undefined && p.vrot !== undefined) p.rot += p.vrot * dt;
      }
      particlesRef.current = particlesRef.current.filter((p) => p.life < p.maxLife);

      // =======================================================================
      // Render Pseudo-3D Perspective Bridge & Crowd
      // =======================================================================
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
          if (shakeRef.current > 0) {
            ctx.translate(
              (Math.random() - 0.5) * shakeRef.current,
              (Math.random() - 0.5) * shakeRef.current
            );
          }

          // 1. Unified 3-Chapter Scenic Horizon Sky & Citadel Backdrop!
          const chapter: ArcadeChapter =
            level.chapter ?? (((Math.floor(((level.id - 1) % 30) / 10) % 3) + 1) as ArcadeChapter);
          drawChapterBackdrop(ctx, CANVAS_W, CANVAS_H, chapter, nowSec, HORIZON_Y + 8);

          // Abyss Ocean / Lava Fog below horizon: fades in so the painted city stays visible
          const sea = ctx.createLinearGradient(0, HORIZON_Y, 0, CANVAS_H);
          if (chapter === 3) {
            sea.addColorStop(0, 'rgba(42, 9, 24, 0)');
            sea.addColorStop(1, 'rgba(9, 4, 13, 0.88)');
          } else if (chapter === 2) {
            sea.addColorStop(0, 'rgba(41, 21, 34, 0)');
            sea.addColorStop(1, 'rgba(11, 10, 20, 0.88)');
          } else {
            sea.addColorStop(0, 'rgba(7, 22, 46, 0)');
            sea.addColorStop(1, 'rgba(2, 6, 23, 0.88)');
          }
          ctx.fillStyle = sea;
          ctx.fillRect(0, HORIZON_Y, CANVAS_W, CANVAS_H - HORIZON_Y);

          // Dynamic High-Speed Anime Edge Speed Lines (intensifies during FEVER / Boss Charge!)
          if (!readyRef.current && (world.phase === 'running' || world.phase === 'boss')) {
            const isFever = feverTimerRef.current > 0;
            const lineCount = isFever ? 18 : 10;
            ctx.save();
            ctx.strokeStyle = isFever
              ? 'rgba(253, 224, 71, 0.34)'
              : chapter === 3
                ? 'rgba(251, 113, 133, 0.24)'
                : chapter === 2
                  ? 'rgba(251, 191, 36, 0.24)'
                  : 'rgba(125, 211, 252, 0.24)';
            ctx.lineWidth = isFever ? 2.6 : 2;
            for (let sl = 0; sl < lineCount; sl++) {
              const side = sl % 2 === 0 ? -1 : 1;
              const prog = (nowSec * (isFever ? 5.2 : 3.6) + sl * 0.23) % 1;
              const spread = 135 + (sl % 6) * 32;
              const x0 = CANVAS_W * 0.5 + side * spread;
              const y0 = HORIZON_Y - 12 + prog * 390;
              ctx.beginPath();
              ctx.moveTo(x0, y0);
              ctx.lineTo(x0 + side * (isFever ? 42 : 28), y0 + (isFever ? 78 : 54));
              ctx.stroke();
            }
            ctx.restore();
          }

          // 2. 3D Perspective Highway Trapezoid
          const farL = project(-1.05, DRAW_MAX_DZ);
          const farR = project(1.05, DRAW_MAX_DZ);
          const nearL = project(-1.05, -90);
          const nearR = project(1.05, -90);

          const roadG = ctx.createLinearGradient(0, HORIZON_Y, 0, CANVAS_H);
          roadG.addColorStop(0, '#1e293b');
          roadG.addColorStop(1, '#0f172a');
          ctx.fillStyle = roadG;
          ctx.beginPath();
          ctx.moveTo(farL.sx, farL.sy);
          ctx.lineTo(farR.sx, farR.sy);
          ctx.lineTo(nearR.sx, nearR.sy);
          ctx.lineTo(nearL.sx, nearL.sy);
          ctx.closePath();
          ctx.fill();

          // Scrolling horizontal bridge deck seams & center lane dashes
          const stripeStep = 140;
          const firstStripe = Math.floor(world.playerZ / stripeStep) * stripeStep;
          for (let sz = firstStripe; sz < world.playerZ + DRAW_MAX_DZ; sz += stripeStep) {
            const dz = sz - world.playerZ;
            if (dz < -60) continue;
            const pL = project(-1.02, dz);
            const pR = project(1.02, dz);
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
            ctx.lineWidth = Math.max(1, 2 * pL.scale);
            ctx.beginPath();
            ctx.moveTo(pL.sx, pL.sy);
            ctx.lineTo(pR.sx, pR.sy);
            ctx.stroke();

            // Center dashed divider
            const pC1 = project(0, dz);
            const pC2 = project(0, dz + 55);
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
            ctx.lineWidth = Math.max(1.2, 3.2 * pC1.scale);
            ctx.beginPath();
            ctx.moveTo(pC1.sx, pC1.sy);
            ctx.lineTo(pC2.sx, pC2.sy);
            ctx.stroke();
          }

          // Glowing Chapter-Themed Neon Bridge Guard Rails + Scrolling 3D Perspective Streetlamp Posts!
          const railCol = chapter === 3 ? '#fb7185' : chapter === 2 ? '#fbbf24' : '#38bdf8';
          ctx.save();
          ctx.strokeStyle = railCol;
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(farL.sx, farL.sy);
          ctx.lineTo(nearL.sx, nearL.sy);
          ctx.moveTo(farR.sx, farR.sy);
          ctx.lineTo(nearR.sx, nearR.sy);
          ctx.stroke();

          // Scrolling 3D perspective neon streetlamp pylons zooming past along bridge edges!
          const postStep = 280;
          const firstPost = Math.floor(world.playerZ / postStep) * postStep;
          for (let pz = firstPost; pz < world.playerZ + DRAW_MAX_DZ; pz += postStep) {
            const dz = pz - world.playerZ;
            if (dz < -40) continue;
            for (const side of [-1, 1] as const) {
              const base = project(side * 1.12, dz);
              const postH = 74 * base.scale;
              if (postH < 5) continue;
              ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
              ctx.lineWidth = Math.max(1.2, 4 * base.scale);
              ctx.beginPath();
              ctx.moveTo(base.sx, base.sy);
              ctx.lineTo(base.sx, base.sy - postH);
              ctx.lineTo(base.sx - side * 14 * base.scale, base.sy - postH + 4 * base.scale);
              ctx.stroke();
              const lx = base.sx - side * 14 * base.scale;
              const ly = base.sy - postH + 4 * base.scale;
              ctx.fillStyle = chapter === 3 ? 'rgba(251, 113, 133, 0.25)' : chapter === 2 ? 'rgba(251, 191, 36, 0.25)' : 'rgba(56, 189, 248, 0.25)';
              ctx.beginPath();
              ctx.arc(lx, ly, Math.max(3, 12 * base.scale), 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#fef9c3';
              ctx.beginPath();
              ctx.arc(lx, ly, Math.max(1.4, 3.6 * base.scale), 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();

          // 3. Draw Pits directly onto bridge deck (back to front)
          for (const obj of world.objects) {
            if (obj.kind !== 'pit') continue;
            const dz1 = obj.z - world.playerZ;
            const dz2 = obj.z + obj.zLen - world.playerZ;
            if (dz2 < -60 || dz1 > DRAW_MAX_DZ) continue;
            const a = project(obj.xMin, Math.max(-80, dz1));
            const b = project(obj.xMax, Math.max(-80, dz1));
            const c = project(obj.xMax, Math.min(DRAW_MAX_DZ, dz2));
            const d = project(obj.xMin, Math.min(DRAW_MAX_DZ, dz2));
            ctx.fillStyle = '#020617';
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = Math.max(1.5, 3 * a.scale);
            ctx.beginPath();
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
            ctx.lineTo(c.sx, c.sy);
            ctx.lineTo(d.sx, d.sy);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }

          // 4. Finish Line & Boss Arena Plaza (if within sight)
          const bossDz = level.length - world.playerZ;
          if (bossDz <= DRAW_MAX_DZ) {
            const flL = project(-1.02, bossDz);
            const flR = project(1.02, bossDz);
            const sq = 10;
            for (let k = 0; k < sq; k++) {
              const x1 = -1.02 + (2.04 * k) / sq;
              const x2 = -1.02 + (2.04 * (k + 1)) / sq;
              const p1 = project(x1, bossDz);
              const p2 = project(x2, bossDz);
              const p3 = project(x2, bossDz + 26);
              const p4 = project(x1, bossDz + 26);
              ctx.fillStyle = k % 2 === 0 ? '#f8fafc' : '#0f172a';
              ctx.beginPath();
              ctx.moveTo(p1.sx, p1.sy);
              ctx.lineTo(p2.sx, p2.sy);
              ctx.lineTo(p3.sx, p3.sy);
              ctx.lineTo(p4.sx, p4.sy);
              ctx.closePath();
              ctx.fill();
            }

            // Draw Giant Boss standing past the finish line!
            if (world.bossHp > 0) {
              const bp = project(0, bossDz + 85);
              const bossPunch = world.phase === 'boss' ? Math.sin(nowSec * 22) * 8 : 0;
              // Chapter 3 Finale Mega Boss Crimson Enrage Shockwave Aura!
              if (chapter === 3 && (world.phase === 'boss' || world.bossHp < world.bossMaxHp * 0.6)) {
                const ep = 1 + Math.sin(nowSec * 12) * 0.14;
                ctx.save();
                ctx.strokeStyle = 'rgba(244, 63, 94, 0.72)';
                ctx.fillStyle = 'rgba(244, 63, 94, 0.18)';
                ctx.lineWidth = 3.5;
                ctx.beginPath();
                ctx.ellipse(bp.sx, bp.sy + 4, 68 * bp.scale * ep, 22 * bp.scale * ep, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.restore();
              }
              // 放大的魔王：蓄力抬高 → 重擊壓扁，血量見底時慌張
              const inFight = world.phase === 'boss';
              const slam = (nowSec * 2.3) % 1;
              const lift = inFight ? (slam < 0.6 ? Math.sin((slam / 0.6) * Math.PI) * 20 : 0) : 0;
              const bossSquash = inFight
                ? slam < 0.6
                  ? 1.08
                  : 0.8 + ((slam - 0.6) / 0.4) * 0.2
                : 1 + Math.sin(nowSec * 4) * 0.03;
              drawBrandStickman(ctx, {
                x: bp.sx + bossPunch * 0.6,
                y: bp.sy - lift * bp.scale,
                scale: bp.scale * 3.3,
                facing: 1,
                role: 'boss',
                limbColor: inFight && Math.sin(nowSec * 40) > 0.4 ? '#fecaca' : '#ef4444',
                mood: inFight && world.bossHp < world.bossMaxHp * 0.3 ? 'panic' : 'fierce',
                timeSec: nowSec,
                squashY: bossSquash,
              });
              // Hovering Hand-Painted Escort Drones flanking the Giant Boss!
              const droneImg = getSharedImage('assets/sprites/audit_drone.png');
              if (droneImg && bp.scale > 0.22) {
                const dSize = 48 * bp.scale;
                for (const sgn of [-1, 1] as const) {
                  const dx = bp.sx + sgn * 104 * bp.scale;
                  const dy = bp.sy - 118 * bp.scale + Math.sin(nowSec * 5 + sgn) * 6 * bp.scale;
                  drawSharedParticle(ctx, 'glow', dx, dy + dSize * 0.25, dSize * 0.9, 0.32, 0, true);
                  ctx.drawImage(droneImg, dx - dSize * 0.5, dy - dSize * 0.5, dSize, dSize);
                }
              }
              drawPill(
                ctx,
                bp.sx,
                bp.sy - 188 * bp.scale,
                `BOSS ${level.bossName} · ${world.bossHp}`,
                'rgba(127, 29, 29, 0.92)',
                '#fef08a',
                '#ef4444',
                Math.max(10, Math.round(14 * bp.scale))
              );
            }
            void flL;
            void flR;
          }

          // 5. Z-Sorted Track Objects (Far to Near!)
          const visibleObjs: { obj: SimTrackObj; dz: number }[] = [];
          for (const obj of world.objects) {
            if (obj.kind === 'pit') continue;
            const dz = obj.z - world.playerZ;
            if (dz < -40 || dz > DRAW_MAX_DZ) continue;
            if (obj.kind === 'barrel' && obj.broken) continue;
            if (obj.kind === 'enemy_squad' && obj.cleared) continue;
            if (obj.kind === 'gate_pair' && obj.triggered && dz < -10) continue;
            visibleObjs.push({ obj, dz });
          }
          visibleObjs.sort((a, b) => b.dz - a.dz);

          for (const { obj, dz } of visibleObjs) {
            if (obj.kind === 'saw') {
              const p = project(obj.x, dz);
              const rPx = obj.radius * ROAD_HALF_W * p.scale;
              ctx.save();
              ctx.translate(p.sx, p.sy - rPx * 0.35);
              ctx.rotate(nowSec * 12);
              // Saw blade teeth
              ctx.fillStyle = '#e2e8f0';
              ctx.strokeStyle = '#be123c';
              ctx.lineWidth = Math.max(1.2, 2.5 * p.scale);
              ctx.beginPath();
              const teeth = 12;
              for (let i = 0; i < teeth * 2; i++) {
                const rad = i % 2 === 0 ? rPx : rPx * 0.72;
                const ang = (i * Math.PI) / teeth;
                const tx = Math.cos(ang) * rad;
                const ty = Math.sin(ang) * rad * 0.65;
                if (i === 0) ctx.moveTo(tx, ty);
                else ctx.lineTo(tx, ty);
              }
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#dc2626';
              ctx.beginPath();
              ctx.arc(0, 0, rPx * 0.25, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            } else if (obj.kind === 'barrel') {
              const p = project(obj.x, dz);
              const bw = 54 * p.scale;
              const bh = 62 * p.scale;
              const spriteImg =
                obj.rewardKind === 'firepower'
                  ? getSharedImage('assets/sprites/barrel_red.png')
                  : getSharedImage('assets/sprites/sealed_crate.png');
              ctx.save();
              if (spriteImg && obj.flash <= 0) {
                // Soft contact shadow + hand-painted barrel/crate sprite!
                ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
                ctx.beginPath();
                ctx.ellipse(p.sx, p.sy, bw * 0.52, Math.max(3, 8 * p.scale), 0, 0, Math.PI * 2);
                ctx.fill();
                const sw = Math.max(bw * 1.18, bh * 1.04);
                ctx.drawImage(spriteImg, p.sx - sw * 0.5, p.sy - sw * 0.96, sw, sw);
                // Crisp pill badge showing reward & HP over sprite
                drawPill(
                  ctx,
                  p.sx,
                  p.sy - sw * 0.98 - 8 * p.scale,
                  obj.rewardKind === 'firepower' ? `火力 · ${obj.hp}` : `+${obj.rewardValue} · ${obj.hp}`,
                  obj.rewardKind === 'firepower' ? 'rgba(146, 64, 14, 0.92)' : 'rgba(6, 78, 59, 0.92)',
                  '#fef08a',
                  obj.rewardKind === 'firepower' ? '#fbbf24' : '#34d399',
                  Math.max(8, Math.round(11 * p.scale))
                );
              } else {
                ctx.fillStyle = obj.flash > 0 ? '#ffffff' : obj.rewardKind === 'firepower' ? '#d97706' : '#059669';
                ctx.strokeStyle = obj.rewardKind === 'firepower' ? '#fde047' : '#6ee7b7';
                ctx.lineWidth = Math.max(1.4, 2.8 * p.scale);
                ctx.beginPath();
                ctx.roundRect(p.sx - bw / 2, p.sy - bh, bw, bh, 8 * p.scale);
                ctx.fill();
                ctx.stroke();

                // Reward + HP label
                ctx.fillStyle = '#ffffff';
                ctx.font = `900 ${Math.max(9, Math.round(13 * p.scale))}px system-ui, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(
                  obj.rewardKind === 'firepower' ? '火力' : `+${obj.rewardValue}`,
                  p.sx,
                  p.sy - bh * 0.62
                );
                ctx.fillStyle = '#fef08a';
                ctx.font = `900 ${Math.max(8, Math.round(12 * p.scale))}px system-ui, sans-serif`;
                ctx.fillText(`HP ${obj.hp}`, p.sx, p.sy - bh * 0.26);
              }
              ctx.restore();
            } else if (obj.kind === 'enemy_squad') {
              const p = project(obj.x, dz);
              const showN = Math.min(28, Math.max(3, Math.ceil(obj.count * 0.45)));
              const spreadX = obj.width * 0.42;
              for (const row of [1, 0, -1]) {
                for (let k = 0; k < showN; k++) {
                  if ((k % 3) - 1 !== row) continue;
                  const frac = showN === 1 ? 0 : (k / (showN - 1)) * 2 - 1;
                  const ex = obj.x + frac * spreadX * (0.65 + (k % 3) * 0.14);
                  const ep = project(ex, dz + row * 18);
                  drawRunnerCharacter(ctx, {
                    x: ep.sx,
                    y: ep.sy,
                    scale: ep.scale * 1.12,
                    facing: -1,
                    color: obj.flash > 0.5 ? '#ffffff' : '#ef4444',
                    headband: '#991b1b',
                    headColor: '#fee2e2',
                    face: obj.flash > 0.35 && k % 2 === 0 ? 'hurt' : k % 3 === 0 ? 'shout' : 'angry',
                    timeSec: nowSec,
                    seed: k * 1.3,
                  });
                }
              }
              drawPill(
                ctx,
                p.sx,
                p.sy - 78 * p.scale,
                `⚔️ ${obj.count}`,
                'rgba(127, 29, 29, 0.92)',
                '#fecaca',
                '#ef4444',
                Math.max(9, Math.round(13 * p.scale))
              );
            } else if (obj.kind === 'gate_pair') {
              const drawHalf = (
                side: typeof obj.left,
                x1: number,
                x2: number,
                isChosen: boolean
              ) => {
                if (obj.triggered && isChosen) return; // shattered!
                const p1 = project(x1, dz);
                const p2 = project(x2, dz);
                const h = 92 * p1.scale;
                const w = Math.max(12, p2.sx - p1.sx - 4 * p1.scale);
                const gx = p1.sx + 2 * p1.scale;
                const gy = p1.sy - h;
                const good = isGatePositive(side);
                const isMul = side.op === 'mul';

                ctx.save();
                ctx.globalAlpha = obj.triggered ? 0.35 : 0.88;
                ctx.fillStyle =
                  side.flash > 0
                    ? 'rgba(255, 255, 255, 0.85)'
                    : good
                      ? isMul
                        ? 'rgba(14, 165, 233, 0.72)'
                        : 'rgba(2, 132, 199, 0.68)'
                      : 'rgba(225, 29, 72, 0.72)';
                ctx.strokeStyle = good ? (isMul ? '#fde047' : '#7dd3fc') : '#fda4af';
                ctx.lineWidth = Math.max(1.5, 3.2 * p1.scale);
                ctx.beginPath();
                ctx.roundRect(gx, gy, w, h, 8 * p1.scale);
                ctx.fill();
                ctx.stroke();

                // Diagonal glossy glass highlight slash!
                ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
                ctx.beginPath();
                ctx.moveTo(gx + w * 0.14, gy + 3);
                ctx.lineTo(gx + w * 0.34, gy + 3);
                ctx.lineTo(gx + w * 0.18, gy + h - 3);
                ctx.lineTo(gx + w * 0.04, gy + h - 3);
                ctx.closePath();
                ctx.fill();

                // Giant crisp operation label
                ctx.globalAlpha = obj.triggered ? 0.45 : 1;
                ctx.fillStyle = '#ffffff';
                ctx.font = `900 ${Math.max(12, Math.round(30 * p1.scale))}px system-ui, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(formatGateText(side), gx + w * 0.5, gy + h * 0.5);

                // Shootable target badge!
                if (side.shootable && !obj.triggered && p1.scale > 0.28) {
                  ctx.fillStyle = '#fef08a';
                  ctx.font = `900 ${Math.max(8, Math.round(11 * p1.scale))}px "Noto Sans TC", sans-serif`;
                  ctx.fillText('可射擊升級', gx + w * 0.5, gy + h * 0.18);
                }
                ctx.restore();
              };

              drawHalf(obj.left, -0.98, obj.divider, obj.chosenSide === 'left');
              drawHalf(obj.right, obj.divider, 0.98, obj.chosenSide === 'right');
            }
          }

          // 6. Flying Volley Bullets + Front-Line Muzzle Flash Bursts!
          for (const b of world.bullets) {
            const dz = b.z - world.playerZ;
            if (dz < -10 || dz > DRAW_MAX_DZ) continue;
            const p = project(b.x, dz);
            const by = p.sy - 30 * p.scale;
            const r = Math.max(2, (b.tier >= 3 ? 5.2 : 4.0) * p.scale);

            // Crisp Muzzle Flash Star right as bullet leaves front shooters!
            if (dz > -6 && dz < 72) {
              const fAlpha = Math.max(0, 1 - Math.abs(dz - 26) / 48);
              const fSize = (b.tier >= 3 ? 13 : b.tier === 2 ? 10.5 : 8.5) * p.scale;
              ctx.save();
              ctx.translate(p.sx, by);
              ctx.globalAlpha = fAlpha * 0.92;
              // Outer neon halo
              ctx.fillStyle = b.tier >= 3 ? '#f0abfc' : b.tier === 2 ? '#fde047' : '#7dd3fc';
              ctx.beginPath();
              ctx.arc(0, 0, fSize * 0.72, 0, Math.PI * 2);
              ctx.fill();
              // 4-point crisp white muzzle spark star
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              for (let k = 0; k < 8; k++) {
                const ang = (k * Math.PI) / 4 + nowSec * 12;
                const rad = k % 2 === 0 ? fSize * 1.15 : fSize * 0.34;
                if (k === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
                else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
              }
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }

            // Bullet glowing trail + core
            ctx.fillStyle = b.tier >= 3 ? '#f0abfc' : b.tier === 2 ? '#fde047' : '#38bdf8';
            ctx.beginPath();
            ctx.arc(p.sx, by, r, 0, Math.PI * 2);
            ctx.fill();
          }

          // 7. Player Cyan Stickman Crowd Swarm!
          if (world.crowd > 0) {
            const visibleCount = visibleRunnerCount(world.crowd);
            const squadSpread = getSquadHalfWidth(world.crowd);
            const fx = squadFxRef.current;
            // 角色變大後把站位往內收，整隊外緣寬度與判定範圍維持原樣
            const bodyGrow = (fx.charScale * 12 - 9) / ROAD_HALF_W;
            const drawSpread = Math.max(squadSpread * 0.68, squadSpread - bodyGrow);
            const goldenAngle = 2.3999632;
            const follow = Math.min(1, dt * 10);
            const list: { x: number; dz: number; idx: number }[] = [];
            for (let i = 0; i < visibleCount; i++) {
              const frac = Math.sqrt((i + 0.5) / visibleCount);
              const ang = i * goldenAngle;
              const wantX = Math.cos(ang) * frac * drawSpread;
              const wantZ = 14 + Math.sin(ang) * frac * 58;
              const off = (fx.offsets[i] ??= { x: wantX, dz: wantZ });
              off.x += (wantX - off.x) * follow;
              off.dz += (wantZ - off.dz) * follow;
              list.push({ x: Math.max(-0.92, Math.min(0.92, world.playerX + off.x)), dz: off.dz, idx: i });
            }
            list.sort((a, b) => b.dz - a.dz);

            // Firepower aura beneath crowd!
            if (world.firepower >= 2) {
              const cp = project(world.playerX, 0);
              ctx.fillStyle =
                world.firepower >= 3 ? 'rgba(217, 70, 239, 0.22)' : 'rgba(250, 204, 21, 0.2)';
              ctx.beginPath();
              ctx.ellipse(cp.sx, cp.sy - 4, squadSpread * ROAD_HALF_W * 1.08, 26, 0, 0, Math.PI * 2);
              ctx.fill();
            }

            const skinInfo = getActiveSkinColors(nowSec);
            const gunColor =
              world.firepower >= 3 ? '#e879f9' : world.firepower === 2 ? '#fbbf24' : '#e2e8f0';
            const fever = feverTimerRef.current > 0;
            let crowdTop = PLAYER_Y;
            // Mob Control Giant Champion Stickman towering at front-center during FEVER!
            if (world.giantTimer > 0) {
              // 王戰時站到側邊，才不會擋住魔王
              const gp = project(world.phase === 'boss' ? world.playerX + 0.5 : world.playerX, 64);
              ctx.save();
              const pulse = 1 + Math.sin(nowSec * 12) * 0.08;
              ctx.fillStyle = 'rgba(250, 204, 21, 0.26)';
              ctx.strokeStyle = '#fde047';
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.ellipse(gp.sx, gp.sy + 2, 34 * pulse, 11 * pulse, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.restore();
              drawRunnerCharacter(ctx, {
                x: gp.sx,
                y: gp.sy + 2,
                scale: 1.75,
                facing: fx.facing,
                color: skinInfo.limbColor,
                headband: skinInfo.headbandColor,
                face: 'fever',
                timeSec: nowSec * 0.8,
                lean: fx.lean,
                sword: true,
                skin: skinInfo.skin,
              });
            }

            for (const m of list) {
              const mp = project(m.x, m.dz);
              const seed = m.idx * 0.7;
              let face: RunnerFace;
              if (world.phase === 'won') face = 'cheer';
              else if (fx.hurt > (m.idx % 5) * 0.05) face = 'hurt';
              else if (isInDanger(world, m.x)) face = 'scared';
              else if (fx.joy > (m.idx % 4) * 0.07) face = 'happy';
              else if (fever) face = 'fever';
              else face = m.idx % 3 === 0 ? 'shout' : m.idx % 3 === 1 ? 'determined' : 'grin';
              // 新加入的隊員彈跳登場
              const join = m.idx >= fx.joinFrom ? Math.min(1, fx.joinAge / 0.34) : 1;
              const popIn = join < 1 ? join * (1 + Math.sin(join * Math.PI) * 0.45) : 1;
              // 王戰時輪流往前撲
              const lunge = world.phase === 'boss' ? Math.max(0, Math.sin(nowSec * 9 + seed * 3)) * 26 : 0;
              const size = mp.scale * fx.charScale;
              crowdTop = Math.min(crowdTop, mp.sy - RUNNER_CHAR_HEIGHT * size);
              drawRunnerCharacter(ctx, {
                x: mp.sx,
                y: mp.sy - lunge,
                scale: Math.max(0.13, size * popIn),
                facing: fx.facing,
                color: skinInfo.limbColor,
                headband: skinInfo.headbandColor,
                face,
                timeSec: nowSec,
                seed,
                lean: fx.lean,
                recoil: m.idx % 3 === 0 ? fx.recoil : undefined,
                gunColor,
                skin: skinInfo.skin,
              });
            }

            // Overhead Bold Squad Count Badge!
            const hp = project(world.playerX, 0);
            drawPill(
              ctx,
              world.phase === 'boss'
                ? hp.sx - 168
                : world.giantTimer > 0
                  ? hp.sx + (world.playerX > 0 ? -92 : 92) // 讓開巨人，也不擋前方閘門數字
                  : hp.sx,
              world.phase === 'boss' ? PLAYER_Y - 70 : Math.max(46, crowdTop - 16),
              `⚡ ${world.crowd}`,
              'rgba(8, 47, 73, 0.92)',
              '#fef08a',
              world.firepower >= 3 ? '#e879f9' : '#38bdf8',
              16
            );
          }

          // 7.5 被打飛的火柴人
          for (const f of squadFxRef.current.fallen) {
            const skinInfo = getActiveSkinColors(nowSec);
            ctx.save();
            ctx.globalAlpha = Math.min(1, (1 - f.life / f.maxLife) * 2.2);
            drawRunnerCharacter(ctx, {
              x: f.x,
              y: f.y,
              scale: f.scale,
              color: f.enemy ? '#ef4444' : skinInfo.limbColor,
              headband: f.enemy ? '#991b1b' : skinInfo.headbandColor,
              headColor: f.enemy ? '#fee2e2' : undefined,
              face: 'hurt',
              timeSec: nowSec,
              rotation: f.rot,
            });
            ctx.restore();
          }

          // 8. Manga-Style Floating Combat Popups
          for (const pop of world.popups) {
            const p = project(pop.x, Math.max(-20, pop.z - world.playerZ));
            const alpha = Math.max(0, 1 - pop.age / pop.maxAge);
            const py = p.sy - 92 - pop.age * 55;
            drawComicCallout(ctx, p.sx, py, pop.text, pop.color, 22, alpha);
          }

          // 9. Glass-Shard Polygons & Particle Bursts
          for (const pt of particlesRef.current) {
            const a = 1 - pt.life / pt.maxLife;
            ctx.save();
            ctx.fillStyle = pt.color;
            ctx.globalAlpha = Math.max(0, a);
            if (pt.shard) {
              ctx.translate(pt.x, pt.y);
              ctx.rotate(pt.rot ?? 0);
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(-pt.r, -pt.r * 0.5);
              ctx.lineTo(pt.r, -pt.r * 0.2);
              ctx.lineTo(pt.r * 0.2, pt.r);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            } else {
              drawSharedParticle(ctx, 'flare', pt.x, pt.y, pt.r * 4.2 * a + 4, Math.max(0, a * 0.8), pt.life * 6, true);
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, pt.r * a, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
          ctx.globalAlpha = 1;

          // 10. Top Canvas FEVER Gauge + Golden FEVER Frame Aura + Impact Flash!
          // Stage 1 Zero-Text Interactive Swipe Hand toward first blue gate!
          if (level.id === 1 && world.phase === 'running' && !readyRef.current && world.playerZ < 480) {
            const swipeX = CANVAS_W * 0.5 - 42 + Math.sin(nowSec * 4.5) * 46;
            const swipeY = PLAYER_Y + 34;
            ctx.save();
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(CANVAS_W * 0.5 - 92, swipeY);
            ctx.lineTo(CANVAS_W * 0.5 + 8, swipeY);
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(swipeX, swipeY, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.arc(swipeX, swipeY, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          const feverActive = feverTimerRef.current > 0;
          const feverPct = feverActive ? feverTimerRef.current / 3.6 : feverChargeRef.current / 100;
          ctx.save();
          ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
          ctx.strokeStyle = feverActive ? '#fde047' : 'rgba(56, 189, 248, 0.45)';
          ctx.lineWidth = feverActive ? 2.4 : 1.5;
          ctx.beginPath();
          ctx.roundRect(16, 12, 168, 18, 999);
          ctx.fill();
          ctx.stroke();
          if (feverPct > 0.01) {
            const fg = ctx.createLinearGradient(18, 0, 182, 0);
            fg.addColorStop(0, feverActive ? '#f97316' : '#38bdf8');
            fg.addColorStop(1, '#fde047');
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.roundRect(18, 14, Math.max(8, 164 * feverPct), 14, 999);
            ctx.fill();
          }
          ctx.fillStyle = feverActive ? '#020617' : '#e2e8f0';
          ctx.font = '900 10px "Noto Sans TC", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(feverActive ? 'FEVER 狂熱連射!' : 'FEVER 能量槽', 100, 21.5);
          if (feverActive) {
            ctx.strokeStyle = `rgba(250, 204, 21, ${(0.45 + Math.sin(nowSec * 18) * 0.25).toFixed(2)})`;
            ctx.lineWidth = 8;
            ctx.strokeRect(4, 4, CANVAS_W - 8, CANVAS_H - 8);
          }
          if (flashAlphaRef.current > 0.01) {
            ctx.fillStyle = `rgba(255, 255, 255, ${flashAlphaRef.current.toFixed(2)})`;
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
          }
          ctx.restore();

          // 10.5 Count Masters Victory Bonus Staircase Climb (×1 → ×5)!
          if (world.phase === 'won' && winStairRef.current.active) {
            const ws = winStairRef.current;
            ws.timer += dt;
            const climbProg = Math.min(1, ws.timer / 0.95);
            const reachedFloat = 1 + (ws.targetStep - 1) * climbProg;
            const reachedInt = Math.floor(reachedFloat);
            if (reachedInt > ws.lastStepSound) {
              ws.lastStepSound = reachedInt;
              playComboChime(reachedInt + 3);
              haptic('good');
              spawnBurst(CANVAS_W * 0.5, CANVAS_H - 95 - (reachedInt - 1) * 52, '#fde047', 16, true);
            }
            if (ws.timer >= 1.15) {
              setWinOverlayReady(true);
            }

            const stairColors = ['#0284c7', '#059669', '#d97706', '#e11d48', '#9333ea'];
            ctx.save();
            ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
            for (let step = 1; step <= 5; step++) {
              const sy = CANVAS_H - 56 - (step - 1) * 56;
              const sw = 420 - (step - 1) * 44;
              const sx = CANVAS_W * 0.5 - sw * 0.5;
              const lit = step <= reachedInt;
              ctx.fillStyle = lit ? stairColors[step - 1] : 'rgba(30, 41, 59, 0.85)';
              ctx.strokeStyle = lit ? '#fef08a' : '#475569';
              ctx.lineWidth = lit ? 3.2 : 2;
              ctx.beginPath();
              ctx.roundRect(sx, sy, sw, 46, 12);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = lit ? '#ffffff' : '#94a3b8';
              ctx.font = '900 20px system-ui, sans-serif';
              ctx.textAlign = 'right';
              ctx.textBaseline = 'middle';
              ctx.fillText(`×${step}`, sx + sw - 20, sy + 23);
            }
            // Climbing Stickman Pyramid on the active stair!
            const pyY = CANVAS_H - 56 - (reachedFloat - 1) * 56;
            const pyramidRows = Math.min(3, Math.max(1, Math.ceil(reachedFloat * 0.65)));
            for (let row = 0; row < pyramidRows; row++) {
              const countInRow = pyramidRows - row;
              for (let c = 0; c < countInRow; c++) {
                const px = CANVAS_W * 0.5 + (c - (countInRow - 1) / 2) * 32;
                const py = pyY - row * 46;
                const skinInfo = getActiveSkinColors(nowSec);
                drawRunnerCharacter(ctx, {
                  x: px,
                  y: py,
                  scale: 1,
                  color: skinInfo.limbColor,
                  headband: skinInfo.headbandColor,
                  face: 'cheer',
                  timeSec: nowSec,
                  seed: row > 0 || pyramidRows > 1 ? 0 : c,
                  skin: skinInfo.skin,
                });
              }
            }
            drawComicCallout(ctx, CANVAS_W * 0.5, 58, `戰利品階梯 ×${reachedInt}!!`, '#fde047', 26, 1);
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

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col items-center px-3 py-3">
      {/* Top Header */}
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
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-400/35">
              {challengeMode ? (
                <>
                  <Trophy className="w-3.5 h-3.5" />
                  極速千人賽 {challengeMode.stageNum}/{challengeMode.totalStages}
                </>
              ) : endlessInfo ? (
                <>
                  <InfinityIcon className="w-3.5 h-3.5" />
                  無盡跑酷 第 {endlessInfo.floor} 關（最高 {endlessInfo.bestFloor} 關）
                </>
              ) : (
                <>
                  <Zap className="w-3 h-3" />
                  STAGE <span className="font-num">{level.id}/{RUNNER_LEVELS.length}</span>
                </>
              )}
            </span>
            <span className="text-xs text-slate-300 font-num font-bold">進度 {hudProgress}%</span>
          </div>
          <h2 className="text-base sm:text-lg font-black text-white mt-0.5 tracking-tight">{level.title}</h2>
        </div>

        <button
          onClick={() => {
            sound.playClick();
            resetStage(level, true);
          }}
          title="重新起跑 (R)"
          className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-100 border border-slate-700/80 transition cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          重跑
        </button>
      </div>

      {/* Subtitle + Live Army & Progress Bar */}
      <div className="steam-glass w-full flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 mb-2.5 rounded-xl text-xs">
        <span className="text-slate-300">{level.subtitle}</span>
        <div className="flex items-center gap-3 shrink-0 font-num">
          <span className="flex items-center gap-1 font-black text-cyan-300 text-sm">
            <Users className="w-4 h-4" /> {hudCrowd} 人
          </span>
          <span className="flex items-center gap-1 font-black text-amber-300">
            <Flame className="w-3.5 h-3.5" /> 火力 Lv.{hudFirepower}
          </span>
          <span className="inline-flex items-center gap-1 text-rose-300 font-extrabold">
            <Crown className="w-3.5 h-3.5" /> 魔王 {level.bossHp}
          </span>
        </div>
      </div>

      {/* Main 3D Perspective Canvas */}
      <div ref={stageRef} style={stageFit} className="relative w-full mx-auto aspect-[760/510] rounded-2xl overflow-hidden border border-amber-400/35 shadow-[0_24px_64px_rgba(2,5,14,0.85)] bg-slate-950">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full block touch-none cursor-ew-resize"
        />

        {/* Ready Start Overlay */}
        {phase === 'ready' && (
          <div
            onClick={() => {
              sound.playClick();
              readyRef.current = false;
              setPhase('running');
            }}
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center cursor-pointer"
          >
            <div className="steam-glass px-7 py-5 rounded-2xl shadow-2xl max-w-md">
              <div className="font-serif-title text-[11px] font-bold text-cyan-300 tracking-[0.2em] uppercase mb-1.5">
                TAP OR PRESS A / D TO LAUNCH
              </div>
              <div className="text-xl font-black text-white mb-2 flex items-center justify-center gap-2">
                <Play className="w-5 h-5 fill-cyan-300 text-cyan-300" />
                拖曳控制小隊左右閃避與倍增
              </div>
              <div className="text-xs text-slate-300 font-num">
                終點目標：擊倒 <span className="text-rose-300 font-bold">{level.bossName}（HP {level.bossHp}）</span>
              </div>
            </div>
          </div>
        )}

        {/* Win Overlay (opens right after 1.15s Count Masters Victory Staircase Climb!) */}
        {phase === 'won' && winOverlayReady && !challengeMode && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
            <div className="steam-glass max-w-md w-full rounded-2xl px-6 py-6 flex flex-col items-center shadow-2xl">
              <div className="font-serif-title text-[11px] tracking-[0.22em] text-cyan-300 uppercase mb-1">
                BOSS CRUSHED · ×{stairMultiplier} BONUS
              </div>
              <h3 className="text-2xl font-black text-white mb-1 flex items-center gap-2">
                <Crown className="w-6 h-6 text-amber-400" />
                斬殺 {level.bossName}
              </h3>
              <p className="text-xs font-num font-bold text-slate-300 mb-1">
                生還 {hudCrowd} 人 · 最高人潮 {finalPeak} 人 · 階梯倍率 ×{stairMultiplier}
              </p>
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
                    resetStage(level, true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-sm cursor-pointer transition"
                >
                  再跑一次
                </button>
                {endlessInfo ? (
                  <button
                    onClick={() => {
                      sound.playClick();
                      endlessInfo.onNextEndless();
                    }}
                    className="steam-key px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 font-black text-sm flex items-center gap-1 cursor-pointer"
                  >
                    前進第 {endlessInfo.floor + 1} 關 <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  onSelectLevel &&
                  levelIndex + 1 < RUNNER_LEVELS.length && (
                    <button
                      onClick={() => {
                        sound.playClick();
                        onSelectLevel(levelIndex + 1);
                      }}
                      className="steam-key px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 font-black text-sm flex items-center gap-1 cursor-pointer"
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
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-sm cursor-pointer transition"
                >
                  返回選關
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Fail Overlay */}
        {phase === 'lost' && !challengeMode && (
          <div className="absolute inset-0 bg-slate-950/82 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
            <div className="steam-glass max-w-md w-full rounded-2xl px-6 py-6 flex flex-col items-center shadow-2xl">
              <div className="font-serif-title text-[11px] tracking-[0.22em] text-rose-400 uppercase mb-1">
                SQUAD WIPED OUT
              </div>
              <h3 className="text-2xl font-black text-white mb-2">軍團在半路陣亡</h3>
              <p className="text-sm text-rose-200 max-w-md mb-5">{failReason}</p>
              <button
                onClick={() => {
                  sound.playClick();
                  resetStage(level, true);
                }}
                className="steam-key px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-sm flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> 立刻重跑 (R)
              </button>
            </div>
          </div>
        )}

        {/* Challenge Banner Overlay */}
        {challengeMode && (phase === 'won' || phase === 'lost') && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6">
            <Trophy className="w-12 h-12 text-amber-400 mb-2 animate-bounce" />
            <h3 className="text-2xl font-black text-white">
              {phase === 'won' ? '巨魔擊破！衝向下一條天橋…' : '軍團全滅！結算極速排名成績中…'}
            </h3>
          </div>
        )}
      </div>
    </div>
  );
};
