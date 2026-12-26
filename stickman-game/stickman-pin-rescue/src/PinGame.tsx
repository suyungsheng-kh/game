import React, { useEffect, useRef, useState, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  RotateCcw,
  Lightbulb,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Trophy,
  Heart,
  Flame,
  Clock,
  Coins,
  Infinity as InfinityIcon,
} from 'lucide-react';
import { PIN_LEVELS, PIN_STAGE_W, PIN_STAGE_H, PinLevelDef } from './pinLevels';
import { drawStickman, StickmanPose } from './stickmanDraw';

// Cached Nano Banana Hand-Painted Volcanic Treasure Dungeon Backdrop
let pinStageBgImg: HTMLImageElement | null = null;
function getPinStageBg(): HTMLImageElement | null {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  if (!pinStageBgImg) {
    pinStageBgImg = new Image();
    pinStageBgImg.src = './art/stage-bg.jpg';
  }
  return pinStageBgImg.complete && pinStageBgImg.naturalWidth > 0 ? pinStageBgImg : null;
}
import { sound } from './audio';
import { drawSharedParticle, getSharedImage, haptic, playComboChime, playSharedSfx, recordStreakLoss } from './arcadeJuice';
import { useStageFit } from './useStageFit';

interface PinRuntime {
  id: string;
  hx: number;
  hy: number;
  tx: number;
  ty: number;
  color: 'gold' | 'crimson' | 'cyan';
  pulled: boolean;
  pullAnim: number;
}

interface Bead {
  id: number;
  kind: 'gold' | 'lava' | 'water' | 'acid' | 'stone' | 'sword' | 'bomb' | 'boulder' | 'crate';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alive: boolean;
  variant: number;
  wetTimer?: number;
  angle?: number;
  springCd?: number;
}

interface Actor {
  id: string;
  role: 'hero' | 'hostage' | 'goblin';
  x: number;
  y: number; // foot Y
  vx: number;
  vy: number;
  facing: 1 | -1;
  alive: boolean;
  rescued?: boolean;
  onGround?: boolean;
  pose: StickmanPose;
  hasSword: boolean;
  springCd?: number;
  squashTimer?: number;
}

interface NeutralSteamZone {
  x: number;
  y: number;
  life: number;
}

interface ParticleFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  text?: string;
}

export interface PinGameProps {
  levelIndex?: number;
  customLevel?: PinLevelDef;
  endlessInfo?: {
    floor: number;
    bestFloor: number;
    onNextFloor: () => void;
  };
  onSelectLevel?: (idx: number) => void;
  onBack: () => void;
  onLevelClear: (levelId: number, stars: number, coinsEarned: number, elapsedSec: number) => void;
  challengeMode?: {
    stageNum: number;
    totalStages: number;
    onChallengeFail: () => void;
  };
}

function closestPointOnSeg(px: number, py: number, x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) return { cx: x1, cy: y1, t: 0 };
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return { cx: x1 + t * dx, cy: y1 + t * dy, t };
}

function segmentsIntersect(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number
): boolean {
  const ccw = (p1x: number, p1y: number, p2x: number, p2y: number, p3x: number, p3y: number) =>
    (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
  return ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
         ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy);
}

export const PinGame: React.FC<PinGameProps> = ({
  levelIndex = 0,
  customLevel,
  endlessInfo,
  onSelectLevel,
  onBack,
  onLevelClear,
  challengeMode,
}) => {
  const level: PinLevelDef = customLevel ?? (PIN_LEVELS[levelIndex] || PIN_LEVELS[0]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stageRef, stageFit] = useStageFit(480 / 580);

  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [failReason, setFailReason] = useState<string>('');
  const [showHint, setShowHint] = useState(false);
  const [collectedPct, setCollectedPct] = useState(0);
  const [rescuedCountUi, setRescuedCountUi] = useState(0);
  const [totalHostagesUi, setTotalHostagesUi] = useState(0);
  const [volcanoFuseUi, setVolcanoFuseUi] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [earnedStars, setEarnedStars] = useState(3);
  const [earnedCoins, setEarnedCoins] = useState(0);
  const [retryCount, setRetryCount] = useState(0);

  const simRef = useRef<{
    pins: PinRuntime[];
    beads: Bead[];
    hero: Actor;
    hostages: Actor[];
    goblins: Actor[];
    neutralZones: NeutralSteamZone[];
    springStretch: Record<string, number>;
    fx: ParticleFx[];
    totalGold: number;
    collectedGold: number;
    meltedGold: number;
    hoveredPinId: string | null;
    draggingPin: { id: string; startX: number; startY: number; movedDist: number } | null;
    startTime: number;
    lastBeepSec: number;
    volcanoErupted: boolean;
    winTimer: number;
    status: 'playing' | 'won' | 'lost';
    shake: number;
  } | null>(null);

  const initLevel = useCallback((lvl: PinLevelDef) => {
    let nextBeadId = 1;
    const beads: Bead[] = [];
    let totalGold = 0;

    lvl.clusters.forEach((cl) => {
      const sp = cl.spacing ?? 17;
      const startX = cl.x - ((cl.cols - 1) * sp) / 2;
      const startY = cl.y - ((cl.rows - 1) * sp) / 2;
      for (let r = 0; r < cl.rows; r++) {
        for (let c = 0; c < cl.cols; c++) {
          const jitterX = (r % 2 === 0 ? -1.8 : 1.8) + ((c * 7 + r * 13) % 3 - 1) * 0.8;
          beads.push({
            id: nextBeadId++,
            kind: cl.kind,
            x: startX + c * sp + jitterX,
            y: startY + r * (sp * 0.92),
            vx: 0,
            vy: 0,
            r: 7.4,
            alive: true,
            variant: (r + c) % 4,
          });
          if (cl.kind === 'gold') totalGold++;
        }
      }
    });

    lvl.items.forEach((it) => {
      beads.push({
        id: nextBeadId++,
        kind: it.kind,
        x: it.x,
        y: it.y,
        vx: 0,
        vy: 0,
        r: it.kind === 'boulder' ? 18 : it.kind === 'crate' ? 16.5 : it.kind === 'bomb' ? 14 : 13,
        alive: true,
        variant: 0,
        angle: 0,
      });
    });

    const pins: PinRuntime[] = lvl.pins.map((p) => ({
      id: p.id,
      hx: p.hx,
      hy: p.hy,
      tx: p.tx,
      ty: p.ty,
      color: p.color ?? 'gold',
      pulled: false,
      pullAnim: 0,
    }));

    const rawHostages = lvl.hostages ?? (lvl.hostage ? [lvl.hostage] : []);

    simRef.current = {
      pins,
      beads,
      hero: {
        id: 'hero',
        role: 'hero',
        x: lvl.hero.x,
        y: lvl.hero.y,
        vx: 0,
        vy: 0,
        facing: 1,
        alive: true,
        pose: 'idle',
        hasSword: false,
      },
      hostages: rawHostages.map((h, i) => ({
        id: `hostage_${i}`,
        role: 'hostage',
        x: h.x,
        y: h.y,
        vx: 0,
        vy: 0,
        facing: h.x > lvl.hero.x ? -1 : 1,
        alive: true,
        rescued: false,
        pose: 'hostage',
        hasSword: false,
      })),
      goblins: lvl.goblins.map((g) => ({
        id: g.id,
        role: 'goblin',
        x: g.x,
        y: g.y,
        vx: 0,
        vy: 0,
        facing: g.x > lvl.hero.x ? -1 : 1,
        alive: true,
        pose: 'goblin',
        hasSword: false,
      })),
      neutralZones: [],
      springStretch: {},
      fx: [],
      totalGold,
      collectedGold: 0,
      meltedGold: 0,
      hoveredPinId: null,
      draggingPin: null,
      startTime: performance.now(),
      lastBeepSec: -1,
      volcanoErupted: false,
      winTimer: 0,
      status: 'playing',
      shake: 0,
    };

    setStatus('playing');
    setFailReason('');
    setCollectedPct(0);
    setRescuedCountUi(0);
    setTotalHostagesUi(rawHostages.length);
    setVolcanoFuseUi(lvl.timedPin ? lvl.timedPin.fuseSec : null);
    setElapsedSec(0);
  }, []);

  useEffect(() => {
    setShowHint(false);
    setRetryCount(0);
    initLevel(level);
  }, [level, initLevel]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') {
        sound.playClick();
        setRetryCount((c) => c + 1);
        initLevel(level);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [level, initLevel]);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const triggerLose = (reason: string) => {
      const sim = simRef.current;
      if (!sim || sim.status !== 'playing') return;
      sim.status = 'lost';
      setStatus('lost');
      setFailReason(reason);
      sound.playFail();
      haptic('fail');
      recordStreakLoss('pin');
      if (challengeMode) {
        challengeMode.onChallengeFail();
      }
    };

    const triggerWin = () => {
      const sim = simRef.current;
      if (!sim || sim.status !== 'playing') return;
      sim.status = 'won';
      sim.hero.pose = 'cheer';
      sim.hostages.forEach((h) => {
        h.pose = 'cheer';
      });

      const sec = Math.max(1, Math.round((performance.now() - sim.startTime) / 1000));
      setElapsedSec(sec);

      let stars = 3;
      if (sec > level.parTimeSec * 1.8 || retryCount >= 2 || showHint) stars = 2;
      if (sec > level.parTimeSec * 2.8 || retryCount >= 4) stars = 1;
      const goldBonus = sim.totalGold > 0 ? Math.round((sim.collectedGold / sim.totalGold) * 30) : 25;
      const hostageBonus = sim.hostages.length * 15;
      const bonusCoins = stars * 35 + goldBonus + hostageBonus;

      setEarnedStars(stars);
      setEarnedCoins(bonusCoins);
      setStatus('won');
      sound.playWin();
      haptic('win');
      confetti({
        particleCount: 70,
        spread: 72,
        origin: { y: 0.62 },
      });
      onLevelClear(level.id, stars, bonusCoins, sec);
    };

    const explodeBomb = (bx: number, by: number) => {
      const sim = simRef.current;
      if (!sim) return;
      sound.playExplosion();
      haptic('boss');
      sim.shake = 10;

      for (let i = 0; i < 26; i++) {
        const ang = (Math.PI * 2 * i) / 26 + Math.random() * 0.2;
        const spd = 80 + Math.random() * 190;
        sim.fx.push({
          x: bx,
          y: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.2,
          color: i % 2 === 0 ? '#f97316' : '#facc15',
          size: 5 + Math.random() * 5,
        });
      }

      const blastR = 88;
      const isBlockedByBarrier = (x1: number, y1: number, x2: number, y2: number) => {
        for (const w of level.walls) {
          if (segmentsIntersect(x1, y1, x2, y2, w.x1, w.y1, w.x2, w.y2)) return true;
        }
        for (const p of sim.pins) {
          if (!p.pulled && segmentsIntersect(x1, y1, x2, y2, p.hx, p.hy, p.tx, p.ty)) return true;
        }
        return false;
      };

      sim.goblins.forEach((g) => {
        if (!g.alive) return;
        const dist = Math.hypot(g.x - bx, g.y - 24 - by);
        if (dist < blastR && !isBlockedByBarrier(bx, by, g.x, g.y - 24)) {
          g.alive = false;
          g.pose = 'bonked';
          sim.fx.push({
            x: g.x,
            y: g.y - 42,
            vx: 0,
            vy: -45,
            life: 0,
            maxLife: 0.85,
            color: '#facc15',
            size: 14,
            text: '💥 KO!',
          });
        }
      });

      if (
        Math.hypot(sim.hero.x - bx, sim.hero.y - 24 - by) < blastR &&
        !isBlockedByBarrier(bx, by, sim.hero.x, sim.hero.y - 24)
      ) {
        sim.hero.alive = false;
        sim.hero.pose = 'burnt';
        triggerLose('防爆門沒關好！主角火柴人被炸彈波及炸飛啦！');
      }

      for (const h of sim.hostages) {
        if (
          h.alive &&
          Math.hypot(h.x - bx, h.y - 24 - by) < blastR &&
          !isBlockedByBarrier(bx, by, h.x, h.y - 24)
        ) {
          h.alive = false;
          h.pose = 'burnt';
          triggerLose('轟！！防爆門沒關，受困夥伴被炸彈波及啦！');
        }
      }

      sim.beads.forEach((b) => {
        if (!b.alive) return;
        if (b.kind === 'gold' && Math.hypot(b.x - bx, b.y - by) < blastR - 10 && !isBlockedByBarrier(bx, by, b.x, b.y)) {
          b.alive = false;
          sim.meltedGold++;
        } else if (b.kind === 'crate' && Math.hypot(b.x - bx, b.y - by) < blastR) {
          b.alive = false;
        }
      });
    };

    const stepPhysics = (dt: number, nowMs: number) => {
      const sim = simRef.current;
      if (!sim) return;

      // Timed Volcano Fuse Logic!
      if (level.timedPin && sim.status === 'playing') {
        const tp = sim.pins.find((p) => p.id === level.timedPin!.pinId);
        if (tp && !tp.pulled) {
          const elapsed = (nowMs - sim.startTime) / 1000;
          const rem = Math.max(0, Math.ceil(level.timedPin.fuseSec - elapsed));
          setVolcanoFuseUi(rem);
          if (rem <= 4 && rem >= 1 && rem !== sim.lastBeepSec) {
            sim.lastBeepSec = rem;
            sound.playTimerBeep();
          }
          if (elapsed >= level.timedPin.fuseSec && !sim.volcanoErupted) {
            sim.volcanoErupted = true;
            tp.pulled = true;
            sound.playExplosion();
        playSharedSfx('punch', 0.45);
      haptic('boss');
            sim.shake = 8;
            sim.fx.push({
              x: (tp.hx + tp.tx) * 0.5,
              y: (tp.hy + tp.ty) * 0.5 - 16,
              vx: 0,
              vy: -38,
              life: 0,
              maxLife: 1.0,
              color: '#f97316',
              size: 15,
              text: '🌋 熔岩噴發！！',
            });
          }
        } else {
          setVolcanoFuseUi(null);
        }
      }

      sim.pins.forEach((p) => {
        if (p.pulled && p.pullAnim < 1) {
          p.pullAnim = Math.min(1, p.pullAnim + dt * 5.8);
        } else if (!p.pulled && (!sim.draggingPin || sim.draggingPin.id !== p.id) && p.pullAnim > 0) {
          p.pullAnim = Math.max(0, p.pullAnim - dt * 6);
        }
      });

      if (sim.shake > 0) sim.shake = Math.max(0, sim.shake - dt * 28);

      Object.keys(sim.springStretch).forEach((k) => {
        sim.springStretch[k] = Math.max(0, sim.springStretch[k] - dt * 3.8);
      });

      for (let i = sim.neutralZones.length - 1; i >= 0; i--) {
        sim.neutralZones[i].life -= dt;
        if (sim.neutralZones[i].life <= 0) sim.neutralZones.splice(i, 1);
      }

      for (let i = sim.fx.length - 1; i >= 0; i--) {
        const f = sim.fx[i];
        f.life += dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (f.life >= f.maxLife) sim.fx.splice(i, 1);
      }

      const activeSegs: { x1: number; y1: number; x2: number; y2: number; r: number }[] = [];
      for (const w of level.walls) {
        activeSegs.push({ ...w, r: 6.2 });
      }
      for (const p of sim.pins) {
        if (p.pullAnim < 0.85) {
          const curTx = p.tx + (p.hx - p.tx) * p.pullAnim;
          const curTy = p.ty + (p.hy - p.ty) * p.pullAnim;
          activeSegs.push({ x1: p.hx, y1: p.hy, x2: curTx, y2: curTy, r: 5.8 });
        }
      }

      const subSteps = 6;
      const subDt = dt / subSteps;
      const gravity = 690;

      for (let s = 0; s < subSteps; s++) {
        for (let i = 0; i < sim.beads.length; i++) {
          const b = sim.beads[i];
          if (!b.alive) continue;
          if (b.wetTimer && b.wetTimer > 0) b.wetTimer = Math.max(0, b.wetTimer - subDt);
          if (b.springCd && b.springCd > 0) b.springCd = Math.max(0, b.springCd - subDt);

          // Acid-Lava neutralization steam cloud cleans up remaining mixed acid/lava droplets in reaction zone!
          if (b.kind === 'acid' || b.kind === 'lava') {
            for (let z = 0; z < sim.neutralZones.length; z++) {
              const nz = sim.neutralZones[z];
              if (Math.hypot(b.x - nz.x, b.y - nz.y) < 98) {
                b.alive = false;
                break;
              }
            }
            if (!b.alive) continue;
          }

          b.vy += gravity * subDt;
          b.vx *= b.kind === 'crate' ? 0.96 : 0.996;
          b.vy *= 0.998;
          const spd = Math.hypot(b.vx, b.vy);
          if (spd > 520) {
            b.vx = (b.vx / spd) * 520;
            b.vy = (b.vy / spd) * 520;
          }

          b.x += b.vx * subDt;
          b.y += b.vy * subDt;
          if (b.kind === 'boulder') {
            b.angle = (b.angle ?? 0) + (b.vx * subDt) / b.r;
          }

          // Spring launch check for dynamic items (bombs, boulders, swords)!
          if (
            level.springs &&
            (b.springCd ?? 0) <= 0 &&
            (b.kind === 'bomb' || b.kind === 'boulder' || b.kind === 'sword')
          ) {
            for (const sp of level.springs) {
              if (Math.abs(b.x - sp.x) < 24 && Math.abs(b.y - (sp.y - 10)) < 22) {
                b.vx = sp.vx;
                b.vy = sp.vy;
                b.springCd = 0.35;
                sim.springStretch[sp.id] = 1;
                sound.playSpring();
              }
            }
          }

          for (let k = 0; k < activeSegs.length; k++) {
            const seg = activeSegs[k];
            const minR = b.r + seg.r;
            if (
              b.x + minR < Math.min(seg.x1, seg.x2) ||
              b.x - minR > Math.max(seg.x1, seg.x2) ||
              b.y + minR < Math.min(seg.y1, seg.y2) ||
              b.y - minR > Math.max(seg.y1, seg.y2)
            ) {
              continue;
            }
            const { cx, cy } = closestPointOnSeg(b.x, b.y, seg.x1, seg.y1, seg.x2, seg.y2);
            const dx = b.x - cx;
            const dy = b.y - cy;
            const dSq = dx * dx + dy * dy;
            if (dSq < minR * minR && dSq > 0.00001) {
              const d = Math.sqrt(dSq);
              const nx = dx / d;
              const ny = dy / d;
              const overlap = minR - d;
              b.x += nx * overlap;
              b.y += ny * overlap;

              const vn = b.vx * nx + b.vy * ny;
              if (vn < 0) {
                if ((b.kind === 'boulder' || b.kind === 'crate') && vn < -150) {
                  sim.shake = Math.max(sim.shake, b.kind === 'boulder' ? 3.5 : 2.2);
                  for (let sp = 0; sp < 4; sp++) {
                    sim.fx.push({
                      x: cx,
                      y: cy,
                      vx: nx * (35 + Math.random() * 55) + (Math.random() - 0.5) * 60,
                      vy: ny * (35 + Math.random() * 55) - Math.random() * 35,
                      life: 0,
                      maxLife: 0.28 + Math.random() * 0.14,
                      color: b.kind === 'boulder' ? '#cbd5e1' : '#fcd34d',
                      size: 3.2,
                    });
                  }
                }
                const bounce = b.kind === 'gold' || b.kind === 'boulder' ? 0.16 : 0.03;
                b.vx -= (1 + bounce) * vn * nx;
                b.vy -= (1 + bounce) * vn * ny;
                if (b.kind === 'crate') {
                  const tx = -ny;
                  const ty = nx;
                  const vt = b.vx * tx + b.vy * ty;
                  b.vx -= vt * 0.25 * tx;
                  b.vy -= vt * 0.25 * ty;
                } else if (b.kind !== 'lava' && b.kind !== 'water' && b.kind !== 'acid' && b.kind !== 'boulder') {
                  const tx = -ny;
                  const ty = nx;
                  const vt = b.vx * tx + b.vy * ty;
                  b.vx -= vt * 0.015 * tx;
                  b.vy -= vt * 0.015 * ty;
                }
              }
            }
          }

          if (b.y > PIN_STAGE_H + 50) {
            b.alive = false;
            if (b.kind === 'gold') sim.meltedGold++;
          }
        }

        // Bead-to-bead reactions
        for (let i = 0; i < sim.beads.length; i++) {
          const a = sim.beads[i];
          if (!a.alive) continue;
          for (let j = i + 1; j < sim.beads.length; j++) {
            const b = sim.beads[j];
            if (!b.alive) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const minR = a.r + b.r;
            if (Math.abs(dx) > minR + 7 || Math.abs(dy) > minR + 7) continue;
            const dSq = dx * dx + dy * dy;

            const reactR = minR + 6;
            if (dSq < reactR * reactR) {
              // 1. Acid + Lava -> Mutual Vaporization + Neutralizing Steam Zone!
              if (
                (a.kind === 'acid' && b.kind === 'lava') ||
                (a.kind === 'lava' && b.kind === 'acid')
              ) {
                const mx = (a.x + b.x) * 0.5;
                const my = (a.y + b.y) * 0.5;
                a.alive = false;
                b.alive = false;
                sim.neutralZones.push({ x: mx, y: my, life: 2.2 });
                sound.playSteam();
                sim.fx.push({
                  x: mx,
                  y: my,
                  vx: (Math.random() - 0.5) * 45,
                  vy: -45 - Math.random() * 35,
                  life: 0,
                  maxLife: 0.55,
                  color: '#bef264',
                  size: 8,
                });
                continue;
              }
              // 2. Water + Acid -> Contaminated into Acid!
              if (
                (a.kind === 'water' && b.kind === 'acid') ||
                (a.kind === 'acid' && b.kind === 'water')
              ) {
                a.kind = 'acid';
                b.kind = 'acid';
                sound.playSteam();
              }
              // 3. Water (or wet stone) + Lava -> Obsidian Stone!
              const aCools = a.kind === 'water' || (a.kind === 'stone' && (a.wetTimer ?? 0) > 0);
              const bCools = b.kind === 'water' || (b.kind === 'stone' && (b.wetTimer ?? 0) > 0);
              if ((aCools && b.kind === 'lava') || (bCools && a.kind === 'lava')) {
                a.kind = 'stone';
                b.kind = 'stone';
                a.wetTimer = 2.0;
                b.wetTimer = 2.0;
                sound.playSteam();
                sim.fx.push({
                  x: (a.x + b.x) * 0.5,
                  y: (a.y + b.y) * 0.5,
                  vx: (Math.random() - 0.5) * 35,
                  vy: -35 - Math.random() * 35,
                  life: 0,
                  maxLife: 0.45,
                  color: 'rgba(226, 232, 240, 0.85)',
                  size: 7,
                });
              }
              // 4. Lava/Acid + Gold -> Melted!
              else if (
                ((a.kind === 'lava' || a.kind === 'acid') && b.kind === 'gold') ||
                ((b.kind === 'lava' || b.kind === 'acid') && a.kind === 'gold')
              ) {
                const goldBead = a.kind === 'gold' ? a : b;
                goldBead.alive = false;
                sim.meltedGold++;
                sound.playSteam();
                continue;
              }
              // 5. Lava/Acid + Sword -> Melted Sword!
              else if (
                ((a.kind === 'lava' || a.kind === 'acid') && b.kind === 'sword') ||
                ((b.kind === 'lava' || b.kind === 'acid') && a.kind === 'sword')
              ) {
                const swordBead = a.kind === 'sword' ? a : b;
                swordBead.alive = false;
                sound.playSteam();
                triggerLose('勇者聖劍掉進危險液體融化了！沒有武器救不了人質啊！');
                continue;
              }
              // 6. Lava/Boulder + Bomb -> Explosion!
              else if (
                ((a.kind === 'lava' || a.kind === 'boulder') && b.kind === 'bomb') ||
                ((b.kind === 'lava' || b.kind === 'boulder') && a.kind === 'bomb')
              ) {
                const bombBead = a.kind === 'bomb' ? a : b;
                bombBead.alive = false;
                explodeBomb(bombBead.x, bombBead.y);
                continue;
              }
              // 7. Boulder + Crate -> Crate cushions & stops Boulder!
              else if (
                (a.kind === 'boulder' && b.kind === 'crate') ||
                (a.kind === 'crate' && b.kind === 'boulder')
              ) {
                a.vx *= 0.08;
                b.vx *= 0.08;
              }
            }

            if (dSq < minR * minR && dSq > 0.0001) {
              const d = Math.sqrt(dSq);
              const nx = dx / d;
              const ny = dy / d;
              const massA = a.kind === 'crate' ? 12 : a.kind === 'boulder' ? 6 : 1;
              const massB = b.kind === 'crate' ? 12 : b.kind === 'boulder' ? 6 : 1;
              const totalM = massA + massB;
              const overlap = minR - d;
              a.x -= nx * overlap * (massB / totalM);
              a.y -= ny * overlap * (massB / totalM);
              b.x += nx * overlap * (massA / totalM);
              b.y += ny * overlap * (massA / totalM);

              const rvx = b.vx - a.vx;
              const rvy = b.vy - a.vy;
              const vn = rvx * nx + rvy * ny;
              if (vn < 0) {
                const bounce = a.kind === 'crate' || b.kind === 'crate' ? 0.1 : 0.95;
                const imp = vn * bounce;
                a.vx += imp * (massB / totalM) * nx;
                a.vy += imp * (massB / totalM) * ny;
                b.vx -= imp * (massA / totalM) * nx;
                b.vy -= imp * (massA / totalM) * ny;
              }
            }
          }
        }

        // Post-separation wall & pin containment pass: prevents piled beads from being squeezed into walls or through thin pins!
        for (let i = 0; i < sim.beads.length; i++) {
          const b = sim.beads[i];
          if (!b.alive) continue;
          for (let k = 0; k < activeSegs.length; k++) {
            const seg = activeSegs[k];
            const minR = b.r + seg.r;
            if (
              b.x + minR < Math.min(seg.x1, seg.x2) ||
              b.x - minR > Math.max(seg.x1, seg.x2) ||
              b.y + minR < Math.min(seg.y1, seg.y2) ||
              b.y - minR > Math.max(seg.y1, seg.y2)
            ) {
              continue;
            }
            const { cx, cy } = closestPointOnSeg(b.x, b.y, seg.x1, seg.y1, seg.x2, seg.y2);
            const dx = b.x - cx;
            const dy = b.y - cy;
            const dSq = dx * dx + dy * dy;
            if (dSq < minR * minR && dSq > 0.00001) {
              const d = Math.sqrt(dSq);
              const nx = dx / d;
              const ny = dy / d;
              b.x += nx * (minR - d);
              b.y += ny * (minR - d);
              const vn = b.vx * nx + b.vy * ny;
              if (vn < 0) {
                b.vx -= vn * nx;
                b.vy -= vn * ny;
              }
            }
          }
        }

        // Actors physics (including Spring Pad launches & Crate blocking Goblins!)
        const allActors: Actor[] = [sim.hero, ...sim.goblins, ...sim.hostages];
        if (s === 0) {
          for (const act of allActors) act.onGround = false;
        }
        for (const act of allActors) {
          if (!act.alive) continue;
          if (act.springCd && act.springCd > 0) act.springCd = Math.max(0, act.springCd - subDt);
          if (act.squashTimer && act.squashTimer > 0) act.squashTimer = Math.max(0, act.squashTimer - subDt);

          act.vy += gravity * subDt;
          act.x += act.vx * subDt;
          act.y += act.vy * subDt;

          // Spring Pad Launch for Actors!
          if (level.springs && (act.springCd ?? 0) <= 0) {
            for (const sp of level.springs) {
              if (Math.abs(act.x - sp.x) < 24 && Math.abs(act.y - sp.y) < 24) {
                act.vx = sp.vx;
                act.vy = sp.vy;
                act.springCd = 0.4;
                sim.springStretch[sp.id] = 1;
                sound.playSpring();
                sim.fx.push({
                  x: sp.x,
                  y: sp.y - 20,
                  vx: 0,
                  vy: -30,
                  life: 0,
                  maxLife: 0.55,
                  color: '#38bdf8',
                  size: 12,
                  text: '⏫ BOING!',
                });
              }
            }
          }

          // Wooden Crate acts as solid physical wall blocking Goblins!
          if (act.role === 'goblin') {
            for (const b of sim.beads) {
              if (b.alive && b.kind === 'crate') {
                const dx = act.x - b.x;
                const dy = (act.y - 16) - b.y;
                if (Math.abs(dx) < 31 && Math.abs(dy) < 30) {
                  act.x = b.x + (dx >= 0 ? 31 : -31);
                  act.vx = 0;
                }
              }
            }
          }

          const ar = 15.5;
          const cyBody = act.y - ar;
          for (let k = 0; k < activeSegs.length; k++) {
            const seg = activeSegs[k];
            const minR = ar + seg.r;
            const { cx, cy } = closestPointOnSeg(act.x, cyBody, seg.x1, seg.y1, seg.x2, seg.y2);
            const dx = act.x - cx;
            const dy = cyBody - cy;
            const dSq = dx * dx + dy * dy;
            if (dSq < minR * minR && dSq > 0.0001) {
              const d = Math.sqrt(dSq);
              const nx = dx / d;
              const ny = dy / d;
              const overlap = minR - d;
              act.x += nx * overlap;
              act.y += ny * overlap;
              if (ny < -0.45) act.onGround = true;
              const vn = act.vx * nx + act.vy * ny;
              if (ny < -0.45 && vn < -110) {
                act.squashTimer = 0.22;
              }
              if (vn < 0) {
                act.vx -= vn * nx;
                act.vy -= vn * ny;
              }
            }
          }
        }
      }

      if (sim.status !== 'playing') return;

      const hasClearPath = (x1: number, y1: number, x2: number, y2: number, checkCrates = false) => {
        for (const seg of activeSegs) {
          if (segmentsIntersect(x1, y1, x2, y2, seg.x1, seg.y1, seg.x2, seg.y2)) return false;
        }
        if (checkCrates) {
          for (const b of sim.beads) {
            if (b.alive && b.kind === 'crate') {
              const { cx, cy } = closestPointOnSeg(b.x, b.y, x1, y1, x2, y2);
              if (Math.hypot(b.x - cx, b.y - cy) < 22) return false;
            }
          }
        }
        return true;
      };

      let heroDanger = false;
      const hostageDangers = new Set<string>();

      // Goblin AI & hazards
      for (const g of sim.goblins) {
        if (!g.alive) continue;
        for (const b of sim.beads) {
          if (!b.alive) continue;
          const dist = Math.hypot(b.x - g.x, b.y - (g.y - 24));
          if ((b.kind === 'lava' || b.kind === 'acid') && dist < 25) {
            g.alive = false;
            g.pose = 'burnt';
            sound.playSteam();
            sim.fx.push({
              x: g.x,
              y: g.y - 44,
              vx: 0,
              vy: -40,
              life: 0,
              maxLife: 0.85,
              color: b.kind === 'acid' ? '#a3e635' : '#fb923c',
              size: 14,
              text: b.kind === 'acid' ? '🧪 強酸溶解！' : '🔥 敵人消滅！',
            });
            break;
          } else if (b.kind === 'bomb' && dist < 36) {
            b.alive = false;
            explodeBomb(b.x, b.y);
            break;
          } else if (b.kind === 'boulder' && dist < 34 && Math.hypot(b.vx, b.vy) > 45) {
            g.alive = false;
            g.pose = 'bonked';
            sound.playExplosion();
        playSharedSfx('punch', 0.45);
      haptic('boss');
            sim.shake = 7;
            sim.fx.push({
              x: g.x,
              y: g.y - 46,
              vx: 0,
              vy: -48,
              life: 0,
              maxLife: 0.9,
              color: '#facc15',
              size: 15,
              text: '🪨 巨石壓殺！',
            });
            break;
          }
        }
        if (!g.alive) continue;

        let chaseTarget: Actor | null = null;
        if (
          Math.abs(g.y - sim.hero.y) < 38 &&
          hasClearPath(g.x, g.y - 22, sim.hero.x, sim.hero.y - 22, true)
        ) {
          chaseTarget = sim.hero;
          if (!sim.hero.hasSword) heroDanger = true;
        }
        for (const h of sim.hostages) {
          if (
            h.alive &&
            Math.abs(g.y - h.y) < 38 &&
            hasClearPath(g.x, g.y - 22, h.x, h.y - 22, true)
          ) {
            hostageDangers.add(h.id);
            if (!chaseTarget || Math.abs(h.x - g.x) < Math.abs(chaseTarget.x - g.x)) {
              chaseTarget = h;
            }
          }
        }

        if (chaseTarget && g.onGround && (g.springCd ?? 0) <= 0.05) {
          const dir = chaseTarget.x > g.x ? 1 : -1;
          g.facing = dir;
          g.vx = dir * 105;
        } else if (g.onGround && (g.springCd ?? 0) <= 0) {
          g.vx *= 0.8;
        }

        if (Math.abs(g.x - sim.hero.x) < 28 && Math.abs(g.y - sim.hero.y) < 34) {
          if (sim.hero.hasSword) {
            g.alive = false;
            g.pose = 'bonked';
            sound.playSwordSlash();
            sim.shake = 6;
            sim.fx.push({
              x: g.x,
              y: g.y - 45,
              vx: 0,
              vy: -50,
              life: 0,
              maxLife: 0.8,
              color: '#38bdf8',
              size: 15,
              text: '⚔️ 一閃擊破！',
            });
          } else {
            sim.hero.alive = false;
            sim.hero.pose = 'bonked';
            triggerLose('手無寸鐵衝過去被紅火柴人一棒敲暈啦！');
            return;
          }
        }

        for (const h of sim.hostages) {
          if (g.alive && h.alive && Math.abs(g.x - h.x) < 26 && Math.abs(g.y - h.y) < 34) {
            h.alive = false;
            h.pose = 'bonked';
            triggerLose('糟糕！紅火柴人衝進牢房把人質敲暈抓走啦！');
            return;
          }
        }
      }

      // Check beads touching Hostages
      for (const h of sim.hostages) {
        if (!h.alive) continue;
        for (const b of sim.beads) {
          if (!b.alive) continue;
          const dist = Math.hypot(b.x - h.x, b.y - (h.y - 24));
          if (b.kind === 'lava' || b.kind === 'acid') {
            if (dist < 85 && hasClearPath(b.x, b.y, h.x, h.y - 24)) {
              hostageDangers.add(h.id);
            }
            if (dist < 22) {
              h.alive = false;
              h.pose = 'burnt';
              triggerLose(
                b.kind === 'acid'
                  ? '滋滋滋！！受困夥伴掉進劇毒強酸池融化啦！'
                  : '慘劇重現！！滾燙岩漿直接吞沒受困人質啦！'
              );
              return;
            }
          } else if (b.kind === 'boulder' && dist < 27 && (b.vy > 115 || Math.hypot(b.vx, b.vy) > 155)) {
            h.alive = false;
            h.pose = 'bonked';
            sound.playExplosion();
        playSharedSfx('punch', 0.45);
      haptic('boss');
            triggerLose('痛痛痛！！滾動巨石直接砸中受困的夥伴啦！');
            return;
          }
        }
      }

      // Check beads touching Hero
      for (const b of sim.beads) {
        if (!b.alive) continue;
        const dist = Math.hypot(b.x - sim.hero.x, b.y - (sim.hero.y - 24));
        if (b.kind === 'lava' || b.kind === 'acid') {
          if (dist < 85 && hasClearPath(b.x, b.y, sim.hero.x, sim.hero.y - 24)) {
            heroDanger = true;
          }
          if (dist < 22) {
            sim.hero.alive = false;
            sim.hero.pose = 'burnt';
            triggerLose(
              b.kind === 'acid'
                ? '滋滋滋！！主角掉進劇毒強酸池啦！'
                : '燙燙燙！！主角火柴人被岩漿烤成木炭啦！'
            );
            return;
          }
        } else if (b.kind === 'boulder' && dist < 27 && (b.vy > 115 || Math.hypot(b.vx, b.vy) > 155)) {
          sim.hero.alive = false;
          sim.hero.pose = 'bonked';
          sound.playExplosion();
        playSharedSfx('punch', 0.45);
      haptic('boss');
          triggerLose('哎呀！主角被天降巨石砸扁啦！');
          return;
        } else if (b.kind === 'sword' && dist < 36) {
          b.alive = false;
          sim.hero.hasSword = true;
          sound.playSwordSlash();
          sim.fx.push({
            x: sim.hero.x,
            y: sim.hero.y - 55,
            vx: 0,
            vy: -45,
            life: 0,
            maxLife: 0.9,
            color: '#facc15',
            size: 14,
            text: '⚔️ 聖劍裝備！',
          });
        } else if (b.kind === 'gold' && dist < 28) {
          b.alive = false;
          sim.collectedGold++;
          sound.playCoin(sim.collectedGold);
          if (sim.collectedGold % 4 === 1) {
            sim.fx.push({
              x: sim.hero.x + (Math.random() - 0.5) * 20,
              y: sim.hero.y - 52,
              vx: 0,
              vy: -42,
              life: 0,
              maxLife: 0.65,
              color: '#fde047',
              size: 12,
              text: '+💰',
            });
          }
        } else if (b.kind === 'bomb' && b.vy > 180 && dist < 26) {
          b.alive = false;
          explodeBomb(b.x, b.y);
          return;
        }
      }

      const isFloorHazardFree = (xA: number, xB: number, floorY: number) =>
        !sim.beads.some(
          (lv) =>
            lv.alive &&
            (lv.kind === 'lava' || lv.kind === 'acid') &&
            Math.abs(lv.y - floorY) < 22 &&
            lv.x >= Math.min(xA, xB) - 12 &&
            lv.x <= Math.max(xA, xB) + 12
        );

      // Hero Auto-Walk AI (preserve ballistic horizontal velocity while airborne!)
      if (sim.hero.onGround && (sim.hero.springCd ?? 0) <= 0.05) {
        let targetX: number | null = null;

        // 1. Sword on same floor (even if resting on cooled stone pile!)
        for (const b of sim.beads) {
          if (b.alive && b.kind === 'sword' && Math.abs(b.y - (sim.hero.y - 20)) < 58) {
            if (hasClearPath(sim.hero.x, sim.hero.y - 24, b.x, b.y)) {
              targetX = b.x;
              break;
            }
          }
        }
        // 2. Armed Hero charges Goblin on same floor
        if (targetX === null && sim.hero.hasSword) {
          for (const g of sim.goblins) {
            if (g.alive && Math.abs(g.y - sim.hero.y) < 38 && hasClearPath(sim.hero.x, sim.hero.y - 22, g.x, g.y - 22)) {
              targetX = g.x;
              break;
            }
          }
        }
        // 3. Gold on same floor
        if (targetX === null) {
          let bestDist = Infinity;
          for (const b of sim.beads) {
            if (b.alive && b.kind === 'gold' && Math.abs(b.y - (sim.hero.y - 10)) < 42) {
              if (
                hasClearPath(sim.hero.x, sim.hero.y - 18, b.x, b.y - 4) &&
                isFloorHazardFree(sim.hero.x, b.x, sim.hero.y)
              ) {
                const d = Math.abs(b.x - sim.hero.x);
                if (d < bestDist) {
                  bestDist = d;
                  targetX = b.x;
                }
              }
            }
          }
        }
        // 4. Unrescued Hostage on same floor
        if (targetX === null) {
          for (const h of sim.hostages) {
            if (
              h.alive &&
              !h.rescued &&
              Math.abs(h.y - sim.hero.y) < 38 &&
              hasClearPath(sim.hero.x, sim.hero.y - 22, h.x, h.y - 22) &&
              isFloorHazardFree(sim.hero.x, h.x, sim.hero.y)
            ) {
              targetX = h.x;
              break;
            }
          }
        }
        // 5. Reachable Spring Pad to vault across a pit toward elevated Hostage / Goblin!
        if (targetX === null && level.springs) {
          const needsVault = sim.hostages.some((h) => h.alive && !h.rescued && Math.abs(h.y - sim.hero.y) >= 38);
          if (needsVault) {
            for (const sp of level.springs) {
              if (
                Math.abs(sp.y - sim.hero.y) < 32 &&
                hasClearPath(sim.hero.x, sim.hero.y - 20, sp.x, sp.y - 20) &&
                isFloorHazardFree(sim.hero.x, sp.x, sim.hero.y)
              ) {
                targetX = sp.x;
                break;
              }
            }
          }
        }

        if (targetX !== null && Math.abs(targetX - sim.hero.x) > 8) {
          const dir = targetX > sim.hero.x ? 1 : -1;
          sim.hero.facing = dir;
          sim.hero.vx = dir * 130;
          sim.hero.pose = 'walk';
        } else {
          sim.hero.vx *= 0.75;
          const allSaved = sim.hostages.every((h) => h.rescued);
          sim.hero.pose =
            allSaved && sim.totalGold === 0
              ? 'cheer'
              : heroDanger
                ? 'panic'
                : sim.hero.hasSword
                  ? 'knight'
                  : 'idle';
        }
      }

      // Hostages AI & Reunion Check!
      let curRescuedCount = 0;
      for (const h of sim.hostages) {
        if (!h.alive) continue;
        if (!h.rescued) {
          const canRunToHero =
            Math.abs(h.y - sim.hero.y) < 38 &&
            hasClearPath(h.x, h.y - 22, sim.hero.x, sim.hero.y - 22) &&
            isFloorHazardFree(h.x, sim.hero.x, h.y) &&
            !sim.goblins.some(
              (g) =>
                g.alive &&
                Math.abs(g.y - h.y) < 38 &&
                g.x >= Math.min(h.x, sim.hero.x) - 10 &&
                g.x <= Math.max(h.x, sim.hero.x) + 10
            );

          if (canRunToHero && Math.abs(sim.hero.x - h.x) > 26) {
            const dir = sim.hero.x > h.x ? 1 : -1;
            h.facing = dir;
            h.vx = dir * 105;
            h.pose = 'walk';
          } else {
            h.vx *= 0.75;
            h.pose = hostageDangers.has(h.id) ? 'panic' : 'hostage';
          }

          if (
            Math.abs(sim.hero.x - h.x) < 38 &&
            Math.abs(sim.hero.y - h.y) < 36 &&
            hasClearPath(sim.hero.x, sim.hero.y - 20, h.x, h.y - 20)
          ) {
            h.rescued = true;
            h.vx = 0;
            h.pose = 'cheer';
            sound.playCoin(8);
            playComboChime(6);
            haptic('combo');
            sim.fx.push({
              x: (sim.hero.x + h.x) * 0.5,
              y: h.y - 56,
              vx: 0,
              vy: -38,
              life: 0,
              maxLife: 1.1,
              color: '#f472b6',
              size: 15,
              text: '💖 獲救！',
            });
          }
        } else {
          h.vx *= 0.75;
          h.pose = 'cheer';
        }
        if (h.rescued) curRescuedCount++;
      }
      setRescuedCountUi(curRescuedCount);

      if (sim.totalGold > 0) {
        setCollectedPct(Math.min(100, Math.round((sim.collectedGold / sim.totalGold) * 100)));
        if (sim.meltedGold > sim.totalGold * 0.4) {
          triggerLose('慘啦！超過一半的黃金寶藏都被融成灰燼了！');
          return;
        }
      }
      setElapsedSec(Math.floor((nowMs - sim.startTime) / 1000));

      const allRescued = sim.hostages.every((h) => h.rescued);
      const goldOk = sim.totalGold === 0 || sim.collectedGold >= Math.ceil(sim.totalGold * 0.7);
      if (allRescued && goldOk && sim.hero.alive) {
        // Hero Rescue signature Victory Gold Magnet: vacuum remaining coins right into the hero!
        let anyGoldLeft = false;
        for (const b of sim.beads) {
          if (!b.alive || b.kind !== 'gold') continue;
          anyGoldLeft = true;
          const dx = sim.hero.x - b.x;
          const dy = sim.hero.y - 26 - b.y;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist < 26) {
            b.alive = false;
            sim.collectedGold += 1;
            sound.playCoin(Math.min(14, sim.collectedGold));
            playComboChime(Math.min(12, sim.collectedGold));
            sim.fx.push({
              x: sim.hero.x + (Math.random() - 0.5) * 18,
              y: sim.hero.y - 44,
              vx: (Math.random() - 0.5) * 28,
              vy: -55,
              life: 0,
              maxLife: 0.45,
              color: '#fde047',
              size: 11,
              text: '+✨',
            });
          } else {
            const pullSpeed = 360 + sim.winTimer * 420;
            b.x += (dx / dist) * pullSpeed * dt;
            b.y += (dy / dist) * pullSpeed * dt;
            b.vx = 0;
            b.vy = 0;
            if (Math.random() < 0.35) {
              sim.fx.push({
                x: b.x,
                y: b.y,
                vx: (Math.random() - 0.5) * 20,
                vy: (Math.random() - 0.5) * 20,
                life: 0,
                maxLife: 0.22,
                color: '#fef08a',
                size: 3.2,
              });
            }
          }
        }
        sim.winTimer += dt;
        if ((!anyGoldLeft && sim.winTimer > 0.38) || sim.winTimer > 1.05) {
          triggerWin();
        }
      }
    };

    const renderStage = (now: number) => {
      const canvas = canvasRef.current;
      const sim = simRef.current;
      if (!canvas || !sim) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const targetW = PIN_STAGE_W * dpr;
      const targetH = PIN_STAGE_H * dpr;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      if (sim.shake > 0) {
        ctx.translate((Math.random() - 0.5) * sim.shake, (Math.random() - 0.5) * sim.shake);
      }

      const ch = level.chapter ?? (level.id <= 12 ? 1 : level.id <= 22 ? 2 : 3);
      const bgGrad = ctx.createLinearGradient(0, 0, 0, PIN_STAGE_H);
      if (ch === 1) {
        bgGrad.addColorStop(0, '#111827');
        bgGrad.addColorStop(1, '#1e293b');
      } else if (ch === 2) {
        bgGrad.addColorStop(0, '#1f1210');
        bgGrad.addColorStop(1, '#2c1814');
      } else {
        bgGrad.addColorStop(0, '#1c0c16');
        bgGrad.addColorStop(1, '#2d0f1d');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, PIN_STAGE_W, PIN_STAGE_H);

      // Nano Banana 2.5D Hand-Painted Volcanic Cavern Backdrop!
      const pinBg = getPinStageBg();
      if (pinBg) {
        const sc = Math.max(PIN_STAGE_W / pinBg.naturalWidth, PIN_STAGE_H / pinBg.naturalHeight);
        const dw = pinBg.naturalWidth * sc;
        const dh = pinBg.naturalHeight * sc;
        ctx.save();
        ctx.globalAlpha = 0.86;
        ctx.drawImage(pinBg, (PIN_STAGE_W - dw) * 0.5, (PIN_STAGE_H - dh) * 0.5, dw, dh);
        ctx.fillStyle =
          ch === 3
            ? 'rgba(38, 8, 22, 0.44)'
            : ch === 2
              ? 'rgba(34, 18, 12, 0.38)'
              : 'rgba(15, 23, 42, 0.34)';
        ctx.fillRect(0, 0, PIN_STAGE_W, PIN_STAGE_H);
        // Volumetric diagonal torchlight shafts + cinematic dungeon vignette
        ctx.fillStyle = ch === 3 ? 'rgba(251, 146, 60, 0.06)' : 'rgba(253, 224, 71, 0.055)';
        for (let s = 0; s < 2; s++) {
          const sx = PIN_STAGE_W * (0.24 + s * 0.44);
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx + 68, 0);
          ctx.lineTo(sx - 44, PIN_STAGE_H);
          ctx.lineTo(sx - 112, PIN_STAGE_H);
          ctx.closePath();
          ctx.fill();
        }
        const pinVig = ctx.createRadialGradient(
          PIN_STAGE_W * 0.5,
          PIN_STAGE_H * 0.45,
          PIN_STAGE_W * 0.22,
          PIN_STAGE_W * 0.5,
          PIN_STAGE_H * 0.5,
          PIN_STAGE_H * 0.72
        );
        pinVig.addColorStop(0, 'rgba(0,0,0,0)');
        pinVig.addColorStop(1, 'rgba(5,7,15,0.52)');
        ctx.fillStyle = pinVig;
        ctx.fillRect(0, 0, PIN_STAGE_W, PIN_STAGE_H);
        ctx.restore();
      }

      // Subtle atmospheric embers / dust motes per chapter (+ Ch.3 Volcanic Finale Rim Glow!)
      const tSec = now / 1000;
      if (ch === 3) {
        const magmaGlow = ctx.createLinearGradient(0, PIN_STAGE_H - 95, 0, PIN_STAGE_H);
        magmaGlow.addColorStop(0, 'rgba(244, 63, 94, 0)');
        magmaGlow.addColorStop(1, `rgba(249, 115, 22, ${(0.22 + Math.sin(tSec * 4.5) * 0.08).toFixed(2)})`);
        ctx.fillStyle = magmaGlow;
        ctx.fillRect(0, PIN_STAGE_H - 95, PIN_STAGE_W, 95);
      }
      for (let i = 0; i < 14; i++) {
        const mx = (i * 83 + 25) % PIN_STAGE_W;
        const my = PIN_STAGE_H - (((tSec * (18 + (i % 3) * 8) + i * 47) % PIN_STAGE_H));
        ctx.fillStyle =
          ch === 3
            ? 'rgba(225, 29, 72, 0.16)'
            : ch === 2
              ? 'rgba(234, 88, 12, 0.14)'
              : 'rgba(14, 165, 233, 0.1)';
        ctx.beginPath();
        ctx.arc(mx + Math.sin(tSec * 2 + i) * 6, my, 2 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle glowing cavern crystals & ambient waterfall mist (replaces old engineering grid!)
      ctx.save();
      const mistGrad = ctx.createLinearGradient(0, PIN_STAGE_H * 0.45, 0, PIN_STAGE_H);
      mistGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
      mistGrad.addColorStop(1, ch === 3 ? 'rgba(69, 10, 26, 0.28)' : 'rgba(7, 16, 34, 0.28)');
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, PIN_STAGE_H * 0.45, PIN_STAGE_W, PIN_STAGE_H * 0.55);
      ctx.restore();

      // Clean vector-badged cavern labels (strips raw system emoji prefixes!)
      level.decorLabels?.forEach((dl) => {
        const cleanText = dl.text.replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\s]+/u, '').trim() || dl.text;
        const isLavaLbl = dl.text.includes('🔥') || dl.text.includes('熔') || dl.text.includes('排廢');
        const isWaterLbl = dl.text.includes('💧') || dl.text.includes('泉') || dl.text.includes('水');
        const isAcidLbl = dl.text.includes('☠') || dl.text.includes('酸') || dl.text.includes('毒');
        const accent = isLavaLbl ? '#fb923c' : isWaterLbl ? '#38bdf8' : isAcidLbl ? '#a3e635' : (dl.color ?? '#94a3b8');
        ctx.save();
        ctx.font = '800 11px "Noto Sans TC", sans-serif';
        const tw = ctx.measureText(cleanText).width;
        const padX = 11;
        const dotGap = 8;
        const totalW = tw + padX * 2 + dotGap;
        ctx.fillStyle = 'rgba(7, 10, 20, 0.72)';
        ctx.strokeStyle = 'rgba(245, 185, 66, 0.28)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(dl.x - totalW * 0.5, dl.y - 10, totalW, 19, 999);
        ctx.fill();
        ctx.stroke();
        // Crisp glowing indicator dot
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(dl.x - totalW * 0.5 + 9, dl.y - 0.5, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e2e8f0';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(cleanText, dl.x - totalW * 0.5 + 16, dl.y);
        ctx.restore();
      });

      const timeSec = now / 1000;

      // Dynamic Ambient Lava Glow illuminating the cavern background!
      const lavaBeads = sim.beads.filter((b) => b.alive && b.kind === 'lava');
      if (lavaBeads.length > 0) {
        const pulse = 0.88 + Math.sin(timeSec * 5.2) * 0.12;
        const step = Math.max(1, Math.floor(lavaBeads.length / 10));
        ctx.save();
        for (let i = 0; i < lavaBeads.length; i += step) {
          const lb = lavaBeads[i];
          const rad = 64 * pulse;
          const g = ctx.createRadialGradient(lb.x, lb.y, 4, lb.x, lb.y, rad);
          g.addColorStop(0, 'rgba(249, 115, 22, 0.24)');
          g.addColorStop(0.55, 'rgba(239, 68, 68, 0.1)');
          g.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(lb.x, lb.y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      const actorSquash = (act: Actor) => {
        if (act.squashTimer && act.squashTimer > 0) {
          return 1 - Math.sin((act.squashTimer / 0.22) * Math.PI) * 0.24;
        }
        if (!act.onGround && Math.abs(act.vy) > 150) {
          return 1 + Math.min(0.14, (Math.abs(act.vy) - 150) / 1400);
        }
        return 1;
      };

      // Draw Spring Launch Pads!
      if (level.springs) {
        for (const sp of level.springs) {
          const stretch = (sim.springStretch[sp.id] ?? 0) * 14;
          ctx.save();
          ctx.translate(sp.x, sp.y);
          // Base plate
          ctx.fillStyle = '#334155';
          ctx.fillRect(-16, -4, 32, 5);
          // Zigzag coil
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-10, -4);
          ctx.lineTo(10, -8 - stretch * 0.4);
          ctx.lineTo(-10, -12 - stretch * 0.7);
          ctx.lineTo(10, -16 - stretch);
          ctx.stroke();
          // Bouncy red-yellow top pad
          ctx.fillStyle = '#ef4444';
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.roundRect(-18, -22 - stretch, 36, 7, 4);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Draw Goblins
      sim.goblins.forEach((g) => {
        drawStickman(ctx, {
          x: g.x,
          y: g.y,
          pose: g.alive ? 'goblin' : g.pose,
          isGoblin: true,
          moving: g.alive && Math.abs(g.vx) > 30,
          facing: g.facing,
          squashY: actorSquash(g),
          time: timeSec,
        });
      });

      // Draw Hostages + SOS Callout Bubbles!
      sim.hostages.forEach((h, idx) => {
        drawStickman(ctx, {
          x: h.x,
          y: h.y,
          pose: h.pose,
          facing: h.facing,
          isHostage: true,
          squashY: actorSquash(h),
          time: timeSec + idx * 0.5,
        });

        if (h.alive && !h.rescued) {
          const bob = Math.sin(timeSec * 6 + idx) * 3;
          const bx = h.x;
          const by = h.y - 86 + bob;
          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.roundRect(bx - 30, by - 11, 60, 21, 999);
          ctx.fill();
          ctx.stroke();
          // Crisp vector crimson exclamation badge
          ctx.fillStyle = '#f43f5e';
          ctx.beginPath();
          ctx.arc(bx - 19, by - 0.5, 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 9px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('!', bx - 19, by);
          ctx.fillStyle = '#ffe4e6';
          ctx.font = '900 10.5px "Noto Sans TC", sans-serif';
          ctx.fillText('救命!', bx + 7, by);
          ctx.restore();
        }
      });

      // Hero Rescue Signature Anticipation: inspect hovered/dragged pin payload!
      const activePinId = sim.draggingPin?.id ?? sim.hoveredPinId;
      const activePin =
        sim.status === 'playing' && activePinId
          ? sim.pins.find((p) => p.id === activePinId && !p.pulled) ?? null
          : null;
      let hoverReaction: 'none' | 'danger' | 'treasure' | 'water' = 'none';
      let hoverMidX = 0;
      let hoverMidY = 0;
      if (activePin) {
        hoverMidX = (activePin.hx + activePin.tx) * 0.5;
        hoverMidY = (activePin.hy + activePin.ty) * 0.5;
        let hasDanger = false;
        let hasTreasure = false;
        let hasWater = false;
        for (const b of sim.beads) {
          if (!b.alive) continue;
          const { cx, cy } = closestPointOnSeg(b.x, b.y, activePin.hx, activePin.hy, activePin.tx, activePin.ty);
          const dist = Math.hypot(b.x - cx, b.y - cy);
          if (dist < b.r + 28 && b.y <= cy + 12) {
            if (b.kind === 'lava' || b.kind === 'acid' || b.kind === 'bomb' || b.kind === 'boulder') {
              hasDanger = true;
            } else if (b.kind === 'gold' || b.kind === 'sword') {
              hasTreasure = true;
            } else if (b.kind === 'water') {
              hasWater = true;
            }
          }
        }
        if (hasDanger) hoverReaction = 'danger';
        else if (hasTreasure) hoverReaction = 'treasure';
        else if (hasWater) hoverReaction = 'water';
      }

      // Draw Hero (reacts dynamically when hovering a pin!)
      const heroHoverPose =
        activePin && sim.hero.alive && sim.hero.pose !== 'walk' && sim.hero.pose !== 'cheer'
          ? hoverReaction === 'danger'
            ? 'panic'
            : hoverReaction === 'treasure'
              ? 'cheer'
              : sim.hero.pose
          : sim.hero.pose;
      const heroHoverFacing: 1 | -1 =
        activePin && sim.hero.alive && Math.abs(hoverMidX - sim.hero.x) > 10
          ? hoverMidX >= sim.hero.x
            ? 1
            : -1
          : sim.hero.facing;

      drawStickman(ctx, {
        x: sim.hero.x,
        y: sim.hero.y,
        pose: heroHoverPose,
        facing: heroHoverFacing,
        hasSword: sim.hero.hasSword,
        squashY: actorSquash(sim.hero),
        time: timeSec,
      });

      // Hero Hover Anticipation Speech Bubble (Hero Rescue style!)
      if (activePin && sim.hero.alive && (hoverReaction === 'danger' || hoverReaction === 'treasure')) {
        const isDanger = hoverReaction === 'danger';
        const bob = Math.sin(timeSec * 11) * 2.5;
        const bx = sim.hero.x;
        const by = sim.hero.y - 80 + bob;
        ctx.save();
        ctx.fillStyle = isDanger ? 'rgba(127, 29, 29, 0.94)' : 'rgba(120, 53, 15, 0.94)';
        ctx.strokeStyle = isDanger ? '#f87171' : '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx - 30, by - 11, 60, 21, 999);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isDanger ? '#fecaca' : '#fef08a';
        ctx.font = '900 10.5px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isDanger ? '危險!' : '寶藏!', bx, by - 0.5);
        ctx.restore();
      }

      // Pseudo-Metaball Merged Fluid Rendering (turns discrete physics beads into cohesive flowing lava / water / acid!)
      const renderFluidLayer = (
        kind: 'lava' | 'water' | 'acid',
        outerCol: string,
        bodyCol: string,
        coreCol: string,
        bubbleCol: string
      ) => {
        const list = sim.beads.filter((b) => b.alive && b.kind === kind);
        if (list.length === 0) return;
        ctx.save();
        // Pass 1: Soft outer rim / glow envelope so adjacent droplets fuse cleanly!
        ctx.fillStyle = outerCol;
        ctx.beginPath();
        for (const b of list) {
          const r = b.r * 1.62;
          ctx.moveTo(b.x + r, b.y);
          ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
        }
        ctx.fill();
        // Pass 2: Cohesive liquid body (overlapping 1.28x fills bead gaps completely!)
        ctx.fillStyle = bodyCol;
        ctx.beginPath();
        for (const b of list) {
          const r = b.r * 1.28;
          ctx.moveTo(b.x + r, b.y);
          ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
        }
        ctx.fill();
        // Pass 3: Bright flowing inner sheen
        ctx.fillStyle = coreCol;
        ctx.beginPath();
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          const shimmer = Math.sin(timeSec * 5.2 + i * 1.1) * 0.9;
          const r = b.r * 0.72;
          ctx.moveTo(b.x - 1 + shimmer + r, b.y - 1.2);
          ctx.arc(b.x - 1 + shimmer, b.y - 1.2, r, 0, Math.PI * 2);
        }
        ctx.fill();
        // Pass 4: Specular bubbles / incandescent hot spots
        ctx.fillStyle = bubbleCol;
        ctx.beginPath();
        for (let i = 0; i < list.length; i += 2) {
          const b = list[i];
          const bob = Math.sin(timeSec * 6.5 + i * 1.7) * 1.5;
          const r = Math.max(1.6, b.r * 0.34);
          ctx.moveTo(b.x - 1.8 + r, b.y - 2 + bob);
          ctx.arc(b.x - 1.8, b.y - 2 + bob, r, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
      };

      renderFluidLayer('water', 'rgba(14, 165, 233, 0.32)', '#0284c7', '#38bdf8', 'rgba(224, 242, 254, 0.85)');
      renderFluidLayer('acid', 'rgba(132, 204, 22, 0.34)', '#4d7c0f', '#84cc16', 'rgba(236, 252, 203, 0.88)');
      renderFluidLayer('lava', 'rgba(239, 68, 68, 0.36)', '#dc2626', '#f97316', 'rgba(254, 240, 138, 0.92)');

      // Draw Solid Beads & Special Items
      for (const b of sim.beads) {
        if (!b.alive) continue;
        if (b.kind === 'lava' || b.kind === 'acid' || b.kind === 'water') {
          continue;
        } else if (b.kind === 'stone') {
          ctx.fillStyle = '#475569';
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (b.kind === 'crate') {
          ctx.save();
          ctx.translate(b.x, b.y);
          const crateImg = getSharedImage('assets/sprites/sealed_crate.png');
          if (crateImg) {
            ctx.drawImage(crateImg, -19, -19, 38, 38);
          } else {
            ctx.fillStyle = '#d97706';
            ctx.strokeStyle = '#78350f';
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.roundRect(-15, -15, 30, 30, 5);
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = '#92400e';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(-12, -12);
            ctx.lineTo(12, 12);
            ctx.moveTo(12, -12);
            ctx.lineTo(-12, 12);
            ctx.stroke();
          }
          ctx.restore();
        } else if (b.kind === 'boulder') {
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(b.angle ?? 0);
          ctx.fillStyle = '#57534e';
          ctx.strokeStyle = '#1c1917';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, b.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#78716c';
          ctx.beginPath();
          ctx.arc(-5, -5, b.r * 0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#292524';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-6, 4);
          ctx.lineTo(2, 1);
          ctx.lineTo(8, 7);
          ctx.stroke();
          ctx.restore();
        } else if (b.kind === 'gold') {
          if (b.variant === 3) {
            ctx.fillStyle = '#10b981';
            ctx.strokeStyle = '#065f46';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(b.x, b.y - b.r);
            ctx.lineTo(b.x + b.r, b.y);
            ctx.lineTo(b.x, b.y + b.r);
            ctx.lineTo(b.x - b.r, b.y);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.fillStyle = '#fbbf24';
            ctx.strokeStyle = '#b45309';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(b.x - 2, b.y - 2, b.r * 0.35, 0, Math.PI * 2);
            ctx.fill();
            drawSharedParticle(ctx, 'star', b.x, b.y, b.r * 2.4, 0.32 + 0.16 * Math.sin(timeSec * 6 + b.x), timeSec, true);
          }
        } else if (b.kind === 'sword') {
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(Math.sin(timeSec * 3) * 0.15 + 0.35);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
          ctx.beginPath();
          ctx.arc(0, 0, 20, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e0f2fe';
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-3.5, 8);
          ctx.lineTo(-3.5, -13);
          ctx.lineTo(0, -20);
          ctx.lineTo(3.5, -13);
          ctx.lineTo(3.5, 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#d97706';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(-8, 8);
          ctx.lineTo(8, 8);
          ctx.moveTo(0, 8);
          ctx.lineTo(0, 16);
          ctx.stroke();
          ctx.restore();
        } else if (b.kind === 'bomb') {
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.fillStyle = '#18181b';
          ctx.strokeStyle = '#52525b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 2, b.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#71717a';
          ctx.beginPath();
          ctx.arc(-4, -3, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#d97706';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(0, -b.r + 2);
          ctx.quadraticCurveTo(6, -b.r - 6, 10, -b.r - 3);
          ctx.stroke();
          ctx.fillStyle = Math.sin(timeSec * 25) > 0 ? '#facc15' : '#ef4444';
          ctx.beginPath();
          ctx.arc(10, -b.r - 3, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Draw Carved Dungeon Stone Walls (layered mortar shadow + chiseled highlight + brick seams!)
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Deep drop shadow behind masonry
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.65)';
      ctx.lineWidth = 15.5;
      for (const w of level.walls) {
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1 + 2.5);
        ctx.lineTo(w.x2, w.y2 + 2.5);
        ctx.stroke();
      }
      // Dark slate masonry border
      ctx.strokeStyle = ch === 3 ? '#29151c' : '#1b2434';
      ctx.lineWidth = 13;
      for (const w of level.walls) {
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1);
        ctx.lineTo(w.x2, w.y2);
        ctx.stroke();
      }
      // Chiseled stone core
      ctx.strokeStyle = ch === 3 ? '#573642' : ch === 2 ? '#5c4b43' : '#4a5c73';
      ctx.lineWidth = 7.2;
      for (const w of level.walls) {
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1);
        ctx.lineTo(w.x2, w.y2);
        ctx.stroke();
      }
      // Top-left stone bevel highlight + mortar seam ticks
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.24)';
      ctx.lineWidth = 1.8;
      for (const w of level.walls) {
        ctx.beginPath();
        ctx.moveTo(w.x1 - 1, w.y1 - 1.6);
        ctx.lineTo(w.x2 - 1, w.y2 - 1.6);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.lineWidth = 1.6;
      for (const w of level.walls) {
        const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
        const bricks = Math.floor(len / 28);
        if (bricks < 2) continue;
        const nx = -(w.y2 - w.y1) / len;
        const ny = (w.x2 - w.x1) / len;
        for (let bi = 1; bi < bricks; bi++) {
          const t = bi / bricks;
          const bx = w.x1 + (w.x2 - w.x1) * t;
          const by = w.y1 + (w.y2 - w.y1) * t;
          ctx.beginPath();
          ctx.moveTo(bx - nx * 4, by - ny * 4);
          ctx.lineTo(bx + nx * 4, by + ny * 4);
          ctx.stroke();
        }
      }

      // Warm Lava Rim Reflection onto Nearby Rock Walls!
      if (lavaBeads.length > 0) {
        const flicker = 0.42 + Math.sin(timeSec * 7.5) * 0.14;
        const sampleStep = Math.max(1, Math.floor(lavaBeads.length / 12));
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(251, 146, 60, ${flicker.toFixed(2)})`;
        ctx.lineWidth = 3.2;
        for (const w of level.walls) {
          let nearLava = false;
          for (let i = 0; i < lavaBeads.length; i += sampleStep) {
            const lb = lavaBeads[i];
            const { cx, cy } = closestPointOnSeg(lb.x, lb.y, w.x1, w.y1, w.x2, w.y2);
            const ddx = lb.x - cx;
            const ddy = lb.y - cy;
            if (ddx * ddx + ddy * ddy < 52 * 52) {
              nearLava = true;
              break;
            }
          }
          if (nearLava) {
            ctx.beginPath();
            ctx.moveTo(w.x1, w.y1);
            ctx.lineTo(w.x2, w.y2);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Draw Pins
      for (const p of sim.pins) {
        if (p.pullAnim >= 1) continue;
        const dx = p.hx - p.tx;
        const dy = p.hy - p.ty;
        const isTimed = level.timedPin?.pinId === p.id && !p.pulled;
        const tremor = isTimed ? Math.sin(timeSec * 36) * 1.8 : 0;

        const curHx = p.hx + dx * p.pullAnim + tremor;
        const curHy = p.hy + dy * p.pullAnim;
        const curTx = p.tx + dx * p.pullAnim + tremor;
        const curTy = p.ty + dy * p.pullAnim;
        const isHovered = (sim.hoveredPinId === p.id || sim.draggingPin?.id === p.id) && !p.pulled;

        const palette =
          p.color === 'crimson'
            ? { main: '#ef4444', border: '#7f1d1d', glow: 'rgba(239,68,68,0.35)' }
            : p.color === 'cyan'
              ? { main: '#06b6d4', border: '#164e63', glow: 'rgba(6,182,212,0.35)' }
              : { main: '#f59e0b', border: '#78350f', glow: 'rgba(245,158,11,0.38)' };

        ctx.save();
        if (p.pulled) ctx.globalAlpha = 1 - p.pullAnim;

        if (isHovered || isTimed) {
          ctx.fillStyle = palette.glow;
          ctx.beginPath();
          ctx.arc(curHx, curHy, 21 + Math.sin(timeSec * 9) * 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        if (isHovered) {
          const len = Math.hypot(dx, dy) || 1;
          const ux = dx / len;
          const uy = dy / len;
          const arrowDist = 25 + ((timeSec * 28) % 8);
          ctx.strokeStyle = palette.border;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(curHx + ux * 15, curHy + uy * 15);
          ctx.lineTo(curHx + ux * arrowDist, curHy + uy * arrowDist);
          ctx.stroke();

          // Gravity Flow Dotted Preview underneath hovered pin (Hero Rescue / Pull Him Out cue!)
          if (hoverReaction !== 'none') {
            const flowColor =
              hoverReaction === 'danger'
                ? 'rgba(249, 115, 22, 0.78)'
                : hoverReaction === 'treasure'
                  ? 'rgba(250, 204, 21, 0.82)'
                  : 'rgba(56, 189, 248, 0.78)';
            const pxMid = (curHx + curTx) * 0.5;
            const pyMid = (curHy + curTy) * 0.5;
            const dashOffset = (timeSec * 42) % 14;
            ctx.save();
            ctx.strokeStyle = flowColor;
            ctx.lineWidth = 2.6;
            ctx.setLineDash([5, 6]);
            ctx.lineDashOffset = -dashOffset;
            for (const ox of [-14, 0, 14]) {
              ctx.beginPath();
              ctx.moveTo(pxMid + ox, pyMid + 6);
              ctx.lineTo(pxMid + ox, pyMid + 48);
              ctx.stroke();
            }
            ctx.setLineDash([]);
            ctx.fillStyle = flowColor;
            for (const ox of [-14, 0, 14]) {
              const tipY = pyMid + 51;
              ctx.beginPath();
              ctx.moveTo(pxMid + ox, tipY + 5);
              ctx.lineTo(pxMid + ox - 4, tipY - 2);
              ctx.lineTo(pxMid + ox + 4, tipY - 2);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();
          }
        }

        // Soft 2.5D pin drop shadow
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.45)';
        ctx.lineWidth = 11.5;
        ctx.beginPath();
        ctx.moveTo(curHx, curHy + 3);
        ctx.lineTo(curTx, curTy + 3);
        ctx.stroke();

        ctx.strokeStyle = palette.border;
        ctx.lineWidth = 10.5;
        ctx.beginPath();
        ctx.moveTo(curHx, curHy);
        ctx.lineTo(curTx, curTy);
        ctx.stroke();

        ctx.strokeStyle = palette.main;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(curHx, curHy);
        ctx.lineTo(curTx, curTy);
        ctx.stroke();

        // Brushed metallic specular ridge along pin shaft
        ctx.strokeStyle = 'rgba(255, 251, 235, 0.52)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(curHx - 0.8, curHy - 1.2);
        ctx.lineTo(curTx - 0.8, curTy - 1.2);
        ctx.stroke();

        // 3D sculpted ring handle
        const ringR = isHovered ? 12.5 : 11;
        const ringGrad = ctx.createRadialGradient(curHx - 3, curHy - 3, 2, curHx, curHy, ringR);
        ringGrad.addColorStop(0, '#fffbeb');
        ringGrad.addColorStop(0.6, '#fef3c7');
        ringGrad.addColorStop(1, '#d97706');
        ctx.fillStyle = ringGrad;
        ctx.strokeStyle = palette.border;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(curHx, curHy, ringR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = palette.main;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(curHx, curHy, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Inner keyhole bore on handle ring
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(curHx, curHy, 4.2, 0, Math.PI * 2);
        ctx.fill();

        // Volcano timer tag on the timed pin (clean vector flame dot + countdown!)
        if (isTimed) {
          const rem = Math.max(
            0,
            Math.ceil(level.timedPin!.fuseSec - (now - sim.startTime) / 1000)
          );
          ctx.fillStyle = '#7f1d1d';
          ctx.strokeStyle = '#fca5a5';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.roundRect(curHx - 22, curHy - 31, 44, 17, 999);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fb923c';
          ctx.beginPath();
          ctx.arc(curHx - 12, curHy - 22.5, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.font = '900 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${rem}s`, curHx + 4, curHy - 22);
        }

        // Stage 1 Zero-Text Interactive Gesture Hand on first drain pin!
        if (
          level.id === 1 &&
          sim.status === 'playing' &&
          p.id === 'p_drain' &&
          !sim.pins.some((x) => x.pulled)
        ) {
          const len = Math.hypot(dx, dy) || 1;
          const ux = dx / len;
          const uy = dy / len;
          const prog = (timeSec * 0.95) % 1;
          const gx = curHx + ux * (6 + prog * 44);
          const gy = curHy + uy * (6 + prog * 44);
          ctx.save();
          ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - prog).toFixed(2)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(curHx, curHy, 14 + prog * 24, 0, Math.PI * 2);
          ctx.stroke();
          // Crisp cartoon pointing hand cursor (no text needed!)
          ctx.translate(gx, gy);
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.restore();
      }

      // Draw FX
      for (const f of sim.fx) {
        const alpha = Math.max(0, 1 - f.life / f.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        if (f.text) {
          ctx.font = `900 ${f.size}px "Noto Sans TC", sans-serif`;
          ctx.textAlign = 'center';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 3.5;
          ctx.strokeText(f.text, f.x, f.y);
          ctx.fillStyle = f.color;
          ctx.fillText(f.text, f.x, f.y);
        } else {
          ctx.fillStyle = f.color;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();
    };

    const loop = (now: number) => {
      const dt = Math.min(0.035, (now - lastTs) / 1000);
      lastTs = now;
      stepPhysics(dt, now);
      renderStage(now);
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [level, retryCount, showHint, challengeMode, onLevelClear]);

  const getStageCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * PIN_STAGE_W,
      y: ((e.clientY - rect.top) / rect.height) * PIN_STAGE_H,
    };
  };

  const findPinAt = (x: number, y: number): PinRuntime | null => {
    const sim = simRef.current;
    if (!sim) return null;
    let best: PinRuntime | null = null;
    let bestDist = 26;
    for (const p of sim.pins) {
      if (p.pulled) continue;
      const dh = Math.hypot(x - p.hx, y - p.hy);
      if (dh < bestDist) {
        bestDist = dh;
        best = p;
      }
    }
    if (best) return best;
    bestDist = 15;
    for (const p of sim.pins) {
      if (p.pulled) continue;
      const { cx, cy } = closestPointOnSeg(x, y, p.hx, p.hy, p.tx, p.ty);
      const ds = Math.hypot(x - cx, y - cy);
      if (ds < bestDist) {
        bestDist = ds;
        best = p;
      }
    }
    return best;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const sim = simRef.current;
    if (!sim || sim.status !== 'playing') return;
    const { x, y } = getStageCoords(e);
    const hit = findPinAt(x, y);
    if (hit && !hit.pulled) {
      sim.draggingPin = { id: hit.id, startX: x, startY: y, movedDist: 0 };
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const sim = simRef.current;
    if (!sim || sim.status !== 'playing') return;
    const { x, y } = getStageCoords(e);

    if (sim.draggingPin) {
      const p = sim.pins.find((item) => item.id === sim.draggingPin!.id);
      if (p && !p.pulled) {
        const moveX = x - sim.draggingPin.startX;
        const moveY = y - sim.draggingPin.startY;
        sim.draggingPin.movedDist = Math.max(sim.draggingPin.movedDist, Math.hypot(moveX, moveY));

        const vx = p.hx - p.tx;
        const vy = p.hy - p.ty;
        const len = Math.hypot(vx, vy) || 1;
        const proj = (moveX * vx + moveY * vy) / len;
        p.pullAnim = Math.max(0, Math.min(0.45, proj / 65));

        if (proj >= 22) {
          p.pulled = true;
          sim.draggingPin = null;
          sim.hoveredPinId = null;
          sound.playPinPull();
        }
      }
      return;
    }

    const hit = findPinAt(x, y);
    sim.hoveredPinId = hit ? hit.id : null;
  };

  const handlePointerUp = () => {
    const sim = simRef.current;
    if (!sim || !sim.draggingPin) return;
    const drag = sim.draggingPin;
    sim.draggingPin = null;
    const p = sim.pins.find((item) => item.id === drag.id);
    if (p && !p.pulled) {
      if (drag.movedDist < 16 || p.pullAnim > 0.1) {
        p.pulled = true;
        sim.hoveredPinId = null;
        sound.playPinPull();
      } else {
        p.pullAnim = 0;
      }
    }
  };

  const hasGoldGoal = level.clusters.some((c) => c.kind === 'gold');
  const curChapter = level.chapter ?? (level.id <= 12 ? 1 : level.id <= 22 ? 2 : 3);
  const chapterLevels = PIN_LEVELS.map((lv, idx) => ({ lv, idx })).filter(
    ({ lv }) => (lv.chapter ?? (lv.id <= 12 ? 1 : lv.id <= 22 ? 2 : 3)) === curChapter
  );

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col items-center px-3 py-3">
      {/* Top Stage Header */}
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
            <span className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/35">
              {challengeMode ? (
                <>
                  <Trophy className="w-3.5 h-3.5" />
                  排名連戰 {challengeMode.stageNum}/{challengeMode.totalStages}
                </>
              ) : endlessInfo ? (
                <>
                  <InfinityIcon className="w-3.5 h-3.5" />
                  無盡救援 第 {endlessInfo.floor} 層（最高 {endlessInfo.bestFloor} 層）
                </>
              ) : (
                <>
                  <Flame className="w-3 h-3" />
                  STAGE <span className="font-num">{level.id}/{PIN_LEVELS.length}</span>
                </>
              )}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-slate-300 font-num font-bold">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {elapsedSec}s
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-black text-white mt-0.5 tracking-tight">{level.title}</h2>
        </div>

        <div className="flex items-center gap-1.5">
          {!challengeMode && (
            <button
              onClick={() => {
                sound.playClick();
                setShowHint((v) => !v);
              }}
              title="查看救援攻略"
              className={`flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl border transition cursor-pointer ${
                showHint
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-slate-900/90 text-amber-300 border-amber-400/35 hover:bg-slate-800'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              提示
            </button>
          )}
          <button
            onClick={() => {
              sound.playClick();
              setRetryCount((c) => c + 1);
              initLevel(level);
            }}
            title="重新開始 (R)"
            className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-100 border border-slate-700/80 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            重試
          </button>
        </div>
      </div>

      {/* Subtitle & Rescue Objective Status */}
      <div className="steam-glass w-full flex flex-wrap items-center justify-between gap-2 px-3.5 py-1.5 mb-2 rounded-xl text-xs">
        <span className="text-slate-300 truncate">{level.subtitle}</span>
        <div className="flex items-center gap-3 shrink-0">
          {volcanoFuseUi !== null && (
            <span className="flex items-center gap-1 font-black text-orange-400 animate-pulse font-num">
              <Flame className="w-3.5 h-3.5" />
              熔岩倒數 {volcanoFuseUi}s
            </span>
          )}
          {totalHostagesUi > 0 && (
            <span
              className={`flex items-center gap-1 font-extrabold font-num ${
                rescuedCountUi >= totalHostagesUi ? 'text-emerald-400' : 'text-pink-400'
              }`}
            >
              <Heart className="w-3.5 h-3.5 fill-current" />
              救援 {rescuedCountUi}/{totalHostagesUi}
            </span>
          )}
          {hasGoldGoal && (
            <span className="inline-flex items-center gap-1 font-extrabold text-amber-300 font-num">
              <Coins className="w-3.5 h-3.5" />
              {collectedPct}%
            </span>
          )}
        </div>
      </div>

      {showHint && !challengeMode && (
        <div className="steam-glass w-full mb-2.5 px-3.5 py-2 rounded-xl border-amber-400/45 text-amber-200 text-xs leading-relaxed flex items-start gap-2">
          <Lightbulb className="w-4 h-4 shrink-0 text-amber-300 mt-0.5" />
          <span>
            <strong>救援攻略：</strong>{level.hint}
          </span>
        </div>
      )}

      {/* Main Stage Canvas */}
      <div ref={stageRef} style={{ maxWidth: Math.min(460, Number(stageFit.maxWidth ?? 460)) }} className="relative w-full aspect-[480/580] rounded-2xl overflow-hidden border border-amber-400/35 shadow-[0_24px_64px_rgba(2,5,14,0.85)] bg-slate-950">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="w-full h-full block touch-none cursor-pointer"
        />

        {/* Win Overlay */}
        {status === 'won' && !challengeMode && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
            <div className="steam-glass max-w-sm w-full rounded-2xl px-6 py-6 flex flex-col items-center shadow-2xl">
              <div className="font-serif-title text-[11px] tracking-[0.22em] text-emerald-300 uppercase mb-1">
                RESCUE COMPLETE
              </div>
              <h3 className="text-2xl font-black text-white mb-2">火柴人平安獲救</h3>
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
              <p className="inline-flex items-center gap-1.5 text-sm text-amber-300 font-bold mb-5 font-num">
                <Coins className="w-4 h-4" />
                救援賞金 +{earnedCoins} 金幣 · 耗時 {elapsedSec} 秒
              </p>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    sound.playClick();
                    initLevel(level);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-sm cursor-pointer transition"
                >
                  再玩一次
                </button>
                {endlessInfo ? (
                  <button
                    onClick={() => {
                      sound.playClick();
                      endlessInfo.onNextFloor();
                    }}
                    className="steam-key flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-500 text-slate-950 font-black text-sm cursor-pointer"
                  >
                    邁向第 {endlessInfo.floor + 1} 層 <ChevronRight className="w-4 h-4" />
                  </button>
                ) : levelIndex < PIN_LEVELS.length - 1 && onSelectLevel ? (
                  <button
                    onClick={() => {
                      sound.playClick();
                      onSelectLevel(levelIndex + 1);
                    }}
                    className="steam-key flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-sm cursor-pointer"
                  >
                    下一關救援 <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      sound.playClick();
                      onBack();
                    }}
                    className="steam-key flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-sm cursor-pointer"
                  >
                    <Trophy className="w-4 h-4" /> 全破返回選關
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Lose Overlay */}
        {status === 'lost' && !challengeMode && (
          <div className="absolute inset-0 bg-slate-950/82 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
            <div className="steam-glass max-w-sm w-full rounded-2xl px-6 py-6 flex flex-col items-center shadow-2xl">
              <div className="font-serif-title text-[11px] tracking-[0.22em] text-rose-400 uppercase mb-1">
                MISSION FAILED
              </div>
              <h3 className="text-2xl font-black text-white mb-2">救援失敗</h3>
              <p className="text-sm text-slate-300 max-w-xs leading-relaxed mb-5">{failReason}</p>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    sound.playClick();
                    setShowHint(true);
                    setRetryCount((c) => c + 1);
                    initLevel(level);
                  }}
                  className="flex items-center gap-1 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-400/40 font-bold text-sm cursor-pointer transition"
                >
                  <Sparkles className="w-4 h-4" /> 看攻略重試
                </button>
                <button
                  onClick={() => {
                    sound.playClick();
                    setRetryCount((c) => c + 1);
                    initLevel(level);
                  }}
                  className="steam-key flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 text-white font-black text-sm cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" /> 立即重試 (R)
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Single-Row Current Chapter Quick-Select Strip (zero orphan rows, zero overflow!) */}
      {!challengeMode && !endlessInfo && onSelectLevel && (
        <div className="steam-glass w-full max-w-[460px] flex items-center gap-1.5 mt-3 px-2 py-1.5 rounded-xl">
          <button
            disabled={levelIndex <= 0}
            onClick={() => {
              sound.playClick();
              onSelectLevel(Math.max(0, levelIndex - 1));
            }}
            className="p-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 disabled:opacity-30 text-slate-300 border border-slate-700/80 cursor-pointer transition shrink-0"
            title="上一關"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="text-[10px] font-bold text-amber-300/85 px-1 font-serif-title tracking-wider shrink-0">
            CH.{curChapter}
          </span>
          <div className="flex-1 min-w-0 grid gap-1" style={{ gridTemplateColumns: `repeat(${chapterLevels.length}, minmax(0, 1fr))` }}>
            {chapterLevels.map(({ lv, idx }) => (
              <button
                key={lv.id}
                onClick={() => {
                  sound.playClick();
                  onSelectLevel(idx);
                }}
                className={`h-6 sm:h-7 rounded-md text-[11px] font-num font-black transition cursor-pointer ${
                  idx === levelIndex
                    ? 'bg-amber-400 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.55)]'
                    : 'bg-slate-900/90 text-slate-300 hover:bg-slate-800 border border-slate-700/80'
                }`}
              >
                {lv.id}
              </button>
            ))}
          </div>
          <button
            disabled={levelIndex >= PIN_LEVELS.length - 1}
            onClick={() => {
              sound.playClick();
              onSelectLevel(Math.min(PIN_LEVELS.length - 1, levelIndex + 1));
            }}
            className="p-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 disabled:opacity-30 text-slate-300 border border-slate-700/80 cursor-pointer transition shrink-0"
            title="下一關"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
