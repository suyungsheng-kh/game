import React, { useEffect, useRef, useState, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Crosshair,
  Infinity as InfinityIcon,
  Lightbulb,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  computeAimPreview,
  createRicochetWorld,
  findWinningShotAngle,
  fireRicochetBullet,
  getHeroGunOrigin,
  RICOCHET_LEVELS,
  RicochetLevelDef,
  RicochetSimWorld,
  stepRicochetWorld,
  TNT_BLAST_R,
  WORLD_H,
  WORLD_W,
} from './ricochetEngine';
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
  getSharedImage,
  haptic,
  playComboChime,
  playSharedSfx,
  recordStreakLoss,
} from './arcadeJuice';
import { useStageFit } from './useStageFit';
import { drawCharacter } from './stickmanCharacter';
import { sound } from './audio';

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

interface FlyingRagdoll {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  isBoss: boolean;
  life: number;
}

interface RicochetGameProps {
  level: RicochetLevelDef;
  onBack: () => void;
  onLevelClear: (levelId: number, stars: number, coins: number, shotsUsed: number) => void;
  onNextLevel?: () => void;
  onRemixLevel?: () => void;
  activeMutatorBadge?: string | null;
  endlessInfo?: { floor: number; bestFloor: number; onNextEndless: () => void };
  challengeMode?: {
    stageNum: number;
    totalStages: number;
    elapsedSec: number;
    onStageClear: () => void;
    onChallengeFail: () => void;
  };
}

export const RicochetGame: React.FC<RicochetGameProps> = ({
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
  const [phase, setPhase] = useState<'aiming' | 'flying' | 'won' | 'lost'>('aiming');
  const [ammoLeft, setAmmoLeft] = useState(level.ammo);
  const [failReason, setFailReason] = useState('');
  const [usedHint, setUsedHint] = useState(false);
  const [hintAngle, setHintAngle] = useState<number | null>(null);
  const [earnedStars, setEarnedStars] = useState(3);
  const [earnedCoins, setEarnedCoins] = useState(0);

  const worldRef = useRef<RicochetSimWorld>(createRicochetWorld(level));
  const aimAngleRef = useRef<number>(-0.48);
  const hintAngleRef = useRef<number | null>(null);
  hintAngleRef.current = hintAngle;
  const usedHintRef = useRef(false);
  usedHintRef.current = usedHint;
  const s1DemoAngleRef = useRef<number | null>(null);
  const sparksRef = useRef<Spark[]>([]);
  const calloutsRef = useRef<Callout[]>([]);
  const ragdollsRef = useRef<FlyingRagdoll[]>([]);
  const scorchMarksRef = useRef<{ x: number; y: number; age: number }[]>([]);
  const hitStopRef = useRef(0);
  const flashAlphaRef = useRef(0);
  const shakeRef = useRef(0);
  const killComboRef = useRef(0);
  const droneRef = useRef<{ x: number; y: number; baseY: number; alive: boolean; phase: number } | null>(null);
  const [hasDrone, setHasDrone] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => sound.muted || arcadeBgm.isMuted());

  const handleToggleMute = () => {
    const next = !muted;
    sound.muted = next;
    if (arcadeBgm.isMuted() !== next) arcadeBgm.toggleMute();
    setMuted(next);
  };

  const resetStage = useCallback((lvl: RicochetLevelDef) => {
    const w = createRicochetWorld(lvl);
    worldRef.current = w;
    setPhase('aiming');
    setAmmoLeft(lvl.ammo);
    setFailReason('');
    setHintAngle(null);
    setUsedHint(false);
    sparksRef.current = [];
    calloutsRef.current = [];
    ragdollsRef.current = [];
    scorchMarksRef.current = [];
    hitStopRef.current = 0;
    flashAlphaRef.current = 0;
    shakeRef.current = 0;
    killComboRef.current = 0;
    const spawnDrone = !challengeMode && Math.random() < 0.55;
    droneRef.current = spawnDrone
      ? {
          x: 240 + Math.round(Math.random() * 210),
          y: 78,
          baseY: 74 + Math.round(Math.random() * 38),
          alive: true,
          phase: Math.random() * 6.28,
        }
      : null;
    setHasDrone(spawnDrone);
    s1DemoAngleRef.current = lvl.id === 1 ? findWinningShotAngle(w)?.angle ?? -0.78 : null;
    arcadeBgm.setIntense(false);
  }, [challengeMode]);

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

  const spawnSparks = (x: number, y: number, color: string, count = 10) => {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 75 + Math.random() * 190;
      sparksRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.22,
        r: 2.5 + Math.random() * 3,
      });
    }
  };

  const handleHint = () => {
    if (worldRef.current.phase !== 'aiming') return;
    sound.playClick();
    setUsedHint(true);
    const solved = findWinningShotAngle(worldRef.current);
    if (solved) {
      setHintAngle(solved.angle);
      aimAngleRef.current = solved.angle;
    }
  };

  const toWorld = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * WORLD_W,
      y: ((e.clientY - rect.top) / rect.height) * WORLD_H,
    };
  };

  const updateAimFromPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toWorld(e);
    const origin = getHeroGunOrigin(level);
    aimAngleRef.current = Math.atan2(pt.y - origin.y, pt.x - origin.x);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (worldRef.current.phase !== 'aiming') return;
    updateAimFromPointer(e);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (worldRef.current.phase !== 'aiming') return;
    updateAimFromPointer(e);
    if (fireRicochetBullet(worldRef.current, aimAngleRef.current)) {
      sound.playShoot();
      haptic('tap');
      setAmmoLeft(worldRef.current.ammoLeft);
      setPhase('flying');
      setHintAngle(null);
      shakeRef.current = 4;
      const origin = getHeroGunOrigin(level);
      spawnSparks(
        origin.x + Math.cos(aimAngleRef.current) * 20,
        origin.y + Math.sin(aimAngleRef.current) * 20,
        '#fde047',
        8
      );
    }
  };

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - lastTs) / 1000);
      lastTs = now;
      const nowSec = now / 1000;
      const world = worldRef.current;

      if (hitStopRef.current > 0) {
        hitStopRef.current = Math.max(0, hitStopRef.current - dt);
        rafId = requestAnimationFrame(loop);
        return;
      }

      const prevPhase = world.phase;
      stepRicochetWorld(world, dt);

      // Hovering Golden Lucky Drone Target (pierce-through bonus +80💰, never blocks bullets!)
      const dr = droneRef.current;
      if (dr && dr.alive) {
        dr.y = dr.baseY + Math.sin(nowSec * 3.4 + dr.phase) * 14;
        if (world.bullet && Math.hypot(world.bullet.x - dr.x, world.bullet.y - dr.y) <= 24) {
          dr.alive = false;
          setHasDrone(false);
          addSharedWalletCoins(80);
          playComboChime(7);
          haptic('chest');
          flashAlphaRef.current = 0.25;
          spawnSparks(dr.x, dr.y, '#fde047', 26);
          confetti({ particleCount: 40, spread: 60, origin: { y: 0.4 } });
          calloutsRef.current.push({
            x: dr.x,
            y: dr.y - 16,
            text: '🎯 黃金飛行靶 +80💰!',
            color: '#fef08a',
            life: 0,
            maxLife: 1.25,
          });
        }
      }

      for (const ev of world.events) {
        if (ev.type === 'bounce') {
          sound.playBounce(ev.bounces ?? 1);
          playSharedSfx('metal', 0.32);
          spawnSparks(ev.x, ev.y, '#fde047', 8);
          scorchMarksRef.current.push({ x: ev.x, y: ev.y, age: 0 });
          if (scorchMarksRef.current.length > 28) scorchMarksRef.current.shift();
          if ((ev.bounces ?? 0) >= 2) {
            calloutsRef.current.push({
              x: ev.x,
              y: ev.y - 12,
              text: `PING! ×${ev.bounces}`,
              color: '#38bdf8',
              life: 0,
              maxLife: 0.65,
            });
          }
        } else if (ev.type === 'enemy_hit' || ev.type === 'crate_crush') {
          sound.playEnemyHit();
          playComboChime(killComboRef.current++);
          haptic(ev.isBoss ? 'boss' : 'hit');
          hitStopRef.current = ev.isBoss ? 0.085 : 0.045;
          flashAlphaRef.current = Math.max(flashAlphaRef.current, ev.isBoss ? 0.48 : 0.22);
          shakeRef.current = Math.max(shakeRef.current, ev.isBoss ? 11 : 7);
          ragdollsRef.current.push({
            x: ev.x,
            y: ev.y,
            vx: 150 + Math.random() * 140,
            vy: -240 - Math.random() * 90,
            rot: 0,
            vrot: (Math.random() > 0.5 ? 1 : -1) * 10,
            isBoss: Boolean(ev.isBoss),
            life: 1.1,
          });
          spawnSparks(ev.x, ev.y, '#fb7185', 18);
          calloutsRef.current.push({
            x: ev.x,
            y: ev.y - 18,
            text:
              ev.type === 'crate_crush'
                ? 'BONK!! 鐵箱壓殺！'
                : killComboRef.current >= 2
                  ? `連鎖擊殺 ×${killComboRef.current}!`
                  : 'K.O.!',
            color: '#fde047',
            life: 0,
            maxLife: 0.95,
          });
        } else if (ev.type === 'rope_cut') {
          sound.playBounce(4);
          spawnSparks(ev.x, ev.y, '#fef08a', 10);
          calloutsRef.current.push({
            x: ev.x,
            y: ev.y - 10,
            text: '斷繩墜落!',
            color: '#38bdf8',
            life: 0,
            maxLife: 0.75,
          });
        } else if (ev.type === 'tnt') {
          sound.playExplosion();
          haptic('boss');
          hitStopRef.current = 0.07;
          flashAlphaRef.current = 0.45;
          shakeRef.current = 14;
          spawnSparks(ev.x, ev.y, '#f97316', 26);
          calloutsRef.current.push({
            x: ev.x,
            y: ev.y - 24,
            text: 'BOOM!!',
            color: '#fb923c',
            life: 0,
            maxLife: 1.0,
          });
        } else if (ev.type === 'portal') {
          sound.playPortal();
          haptic('good');
          spawnSparks(ev.x, ev.y, '#22d3ee', 12);
        }
      }

      if (prevPhase !== world.phase) {
        setPhase(world.phase);
        if (world.phase === 'won') {
          sound.playWin();
          haptic('win');
          confetti({ particleCount: 85, spread: 75, origin: { y: 0.6 } });
          let stars = 3;
          if (world.shotsFired > level.star3Ammo || usedHintRef.current) stars = 2;
          if (world.shotsFired >= level.ammo && level.ammo > level.star3Ammo + 1) stars = 1;
          const coins = stars * 40 + world.ammoLeft * 12;
          setEarnedStars(stars);
          setEarnedCoins(coins);
          onLevelClear(level.id, stars, coins, world.shotsFired);
          if (challengeMode) {
            window.setTimeout(() => challengeMode.onStageClear(), 650);
          }
        } else if (world.phase === 'lost') {
          sound.playFail();
          haptic('fail');
          recordStreakLoss('ricochet', world.failReason);
          setFailReason(world.failReason);
          challengeMode?.onChallengeFail();
        }
      }

      if (shakeRef.current > 0) shakeRef.current = Math.max(0, shakeRef.current - dt * 28);
      if (flashAlphaRef.current > 0) flashAlphaRef.current = Math.max(0, flashAlphaRef.current - dt * 2.5);
      for (const sm of scorchMarksRef.current) sm.age += dt;
      for (let i = ragdollsRef.current.length - 1; i >= 0; i--) {
        const rg = ragdollsRef.current[i];
        rg.x += rg.vx * dt;
        rg.y += rg.vy * dt;
        rg.vy += 860 * dt;
        rg.rot += rg.vrot * dt;
        rg.life -= dt;
        if (rg.life <= 0) ragdollsRef.current.splice(i, 1);
      }
      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const sp = sparksRef.current[i];
        sp.life += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 280 * dt;
        if (sp.life >= sp.maxLife) sparksRef.current.splice(i, 1);
      }
      for (let i = calloutsRef.current.length - 1; i >= 0; i--) {
        calloutsRef.current[i].life += dt;
        if (calloutsRef.current[i].life >= calloutsRef.current[i].maxLife) calloutsRef.current.splice(i, 1);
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
          if (shakeRef.current > 0) {
            ctx.translate((Math.random() - 0.5) * shakeRef.current, (Math.random() - 0.5) * shakeRef.current);
          }

          const chapter: ArcadeChapter = level.chapter;
          drawChapterBackdrop(ctx, WORLD_W, WORLD_H, chapter, nowSec, WORLD_H * 0.85, false);

          // Outer Steel Arena Frame
          ctx.strokeStyle = chapter === 3 ? '#22d3ee' : chapter === 2 ? '#f97316' : '#64748b';
          ctx.lineWidth = 16;
          ctx.strokeRect(8, 8, WORLD_W - 16, WORLD_H - 16);
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 3;
          ctx.strokeRect(16, 16, WORLD_W - 32, WORLD_H - 32);

          // Interior Steel Reflective Walls & Angled Mirrors
          for (const w of level.walls) {
            if (w.angled) {
              ctx.save();
              ctx.lineCap = 'round';
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 16;
              ctx.beginPath();
              ctx.moveTo(w.angled.x1, w.angled.y1);
              ctx.lineTo(w.angled.x2, w.angled.y2);
              ctx.stroke();
              ctx.strokeStyle = '#38bdf8';
              ctx.lineWidth = 8;
              ctx.stroke();
              ctx.strokeStyle = '#e0f2fe';
              ctx.lineWidth = 2.5;
              ctx.stroke();
              ctx.restore();
            } else {
              const wg = ctx.createLinearGradient(w.x, w.y, w.x + w.w, w.y + w.h);
              wg.addColorStop(0, '#475569');
              wg.addColorStop(0.5, '#334155');
              wg.addColorStop(1, '#1e293b');
              ctx.fillStyle = wg;
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.roundRect(w.x, w.y, w.w, w.h, 6);
              ctx.fill();
              ctx.stroke();
              // Metallic rivets
              ctx.fillStyle = '#94a3b8';
              ctx.beginPath();
              ctx.arc(w.x + 8, w.y + 8, 2.2, 0, Math.PI * 2);
              ctx.arc(w.x + w.w - 8, w.y + w.h - 8, 2.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Persistent Glowing-Hot -> Cooling Bullet Scorch Marks on Walls!
          for (const sm of scorchMarksRef.current) {
            const heat = Math.max(0, 1 - sm.age / 1.1);
            ctx.save();
            ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
            ctx.beginPath();
            ctx.arc(sm.x, sm.y, 7.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
            ctx.beginPath();
            ctx.arc(sm.x, sm.y, 3.6, 0, Math.PI * 2);
            ctx.fill();
            if (heat > 0.02) {
              ctx.fillStyle = `rgba(249, 115, 22, ${(heat * 0.78).toFixed(2)})`;
              ctx.beginPath();
              ctx.arc(sm.x, sm.y, 5.5 + heat * 3.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = `rgba(254, 240, 138, ${heat.toFixed(2)})`;
              ctx.beginPath();
              ctx.arc(sm.x, sm.y, 2.6 * heat + 1, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          // Chapter 3 Teleport Portals!
          for (const p of level.portals ?? []) {
            for (const [px, py, col, rim] of [
              [p.ax, p.ay, '#06b6d4', '#a5f3fc'],
              [p.bx, p.by, '#d946ef', '#f5d0fe'],
            ] as const) {
              ctx.save();
              ctx.translate(px, py);
              ctx.rotate(nowSec * 3.2);
              const pg = ctx.createRadialGradient(0, 0, 3, 0, 0, p.r + 6);
              pg.addColorStop(0, '#ffffff');
              pg.addColorStop(0.45, col);
              pg.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = pg;
              ctx.beginPath();
              ctx.arc(0, 0, p.r + 6, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = rim;
              ctx.lineWidth = 3;
              ctx.setLineDash([7, 5]);
              ctx.beginPath();
              ctx.arc(0, 0, p.r - 2, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
          }

          // Draw Hovering Golden Lucky Drone Target if active (Hand-Painted Audit Drone Sprite!)
          if (droneRef.current && droneRef.current.alive) {
            const d = droneRef.current;
            ctx.save();
            ctx.translate(d.x, d.y);
            drawSharedParticle(ctx, 'glow', 0, 0, 56 + Math.sin(nowSec * 8) * 6, 0.55, 0, true);
            const droneImg = getSharedImage('assets/sprites/audit_drone.png');
            if (droneImg) {
              ctx.rotate(Math.sin(nowSec * 4) * 0.08);
              ctx.drawImage(droneImg, -22, -22, 44, 44);
              ctx.rotate(-Math.sin(nowSec * 4) * 0.08);
            } else {
              ctx.fillStyle = '#facc15';
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.arc(0, 0, 14, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.strokeStyle = '#b45309';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(0, 0, 7, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.fillStyle = '#fef08a';
            ctx.font = '900 10.5px "Noto Sans TC", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('+80 金幣', 0, -24);
            ctx.restore();
          }

          // Hanging Iron Crates & Ropes (Slice rope to drop heavy crate!)
          for (const cr of world.crates) {
            if (!cr.cut) {
              ctx.save();
              ctx.strokeStyle = '#fde047';
              ctx.lineWidth = 3;
              ctx.setLineDash([5, 4]);
              ctx.beginPath();
              ctx.moveTo(cr.x, cr.anchorY);
              ctx.lineTo(cr.x, cr.y - cr.size);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.restore();
            }
            ctx.save();
            ctx.translate(cr.x, cr.y);
            const crateSprite = getSharedImage('assets/sprites/sealed_crate.png');
            if (crateSprite) {
              ctx.drawImage(crateSprite, -cr.size * 1.12, -cr.size * 1.12, cr.size * 2.24, cr.size * 2.24);
            } else {
              ctx.fillStyle = '#475569';
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.roundRect(-cr.size, -cr.size, cr.size * 2, cr.size * 2, 5);
              ctx.fill();
              ctx.stroke();
              ctx.strokeStyle = '#cbd5e1';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.moveTo(-cr.size + 5, -cr.size + 5);
              ctx.lineTo(cr.size - 5, cr.size - 5);
              ctx.moveTo(cr.size - 5, -cr.size + 5);
              ctx.lineTo(-cr.size + 5, cr.size - 5);
              ctx.stroke();
            }
            ctx.restore();
          }

          // TNT Barrels
          for (const barrel of world.tnts) {
            if (barrel.exploded) {
              if (barrel.explosionAge < 0.45) {
                const p = barrel.explosionAge / 0.45;
                const rad = TNT_BLAST_R * (0.4 + p * 0.7);
                drawSharedParticle(ctx, 'ring', barrel.x, barrel.y, rad * 2.1, (1 - p) * 0.85, p * 2, true);
                drawSharedParticle(ctx, 'flame', barrel.x, barrel.y, rad * 1.65, (1 - p) * 0.9, -p * 2.5, true);
                drawSharedParticle(ctx, 'smoke', barrel.x, barrel.y, rad * 1.5, (1 - p) * 0.55, p);
              }
              continue;
            }
            ctx.save();
            ctx.translate(barrel.x, barrel.y);
            const barrelImg = getSharedImage('assets/sprites/barrel_red.png');
            if (barrelImg) {
              ctx.drawImage(barrelImg, -barrel.r * 1.15, -barrel.r * 1.15, barrel.r * 2.3, barrel.r * 2.3);
            } else {
              ctx.fillStyle = '#dc2626';
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 2.8;
              ctx.beginPath();
              ctx.roundRect(-barrel.r, -barrel.r, barrel.r * 2, barrel.r * 2, 6);
              ctx.fill();
              ctx.stroke();
            }
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(-barrel.r + 3, -6, barrel.r * 2 - 6, 12);
            ctx.fillStyle = '#0f172a';
            ctx.font = '900 10px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('TNT', 0, 0.5);
            ctx.restore();
          }

          // Laser Sightline Preview + Hint Angle Guide
          let activeAimPts: { x: number; y: number }[] = [];
          if (world.phase === 'aiming') {
            const drawLaser = (ang: number, color: string, dashed: boolean) => {
              const pts = computeAimPreview(level, ang);
              if (pts.length < 2) return pts;
              ctx.save();
              ctx.strokeStyle = color;
              ctx.lineWidth = dashed ? 2.4 : 3.2;
              if (dashed) {
                ctx.setLineDash([8, 6]);
                ctx.lineDashOffset = -nowSec * 55;
              }
              ctx.beginPath();
              ctx.moveTo(pts[0].x, pts[0].y);
              for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
              ctx.stroke();
              ctx.restore();
              return pts;
            };

            if (hintAngleRef.current !== null) {
              drawLaser(hintAngleRef.current, '#34d399', false);
            } else if (level.id === 1 && world.shotsFired === 0 && s1DemoAngleRef.current !== null) {
              // Stage 1 Zero-Text Animated Aim Guide!
              drawLaser(s1DemoAngleRef.current, 'rgba(52, 211, 153, 0.65)', true);
            }
            activeAimPts = drawLaser(aimAngleRef.current, 'rgba(250, 204, 21, 0.78)', true) ?? [];
          }

          // Stickman Targets (Villains, Bosses, Hostages) with Living Reactive Drama!
          const crateFalling = world.crates.some((c) => c.cut && !c.landed);
          for (const tg of world.targets) {
            if (!tg.alive) continue;
            const underFallingCrate =
              crateFalling &&
              world.crates.some((c) => c.cut && !c.landed && Math.abs(c.x - tg.x) <= c.size + 26);
            const hostageAimedAt =
              tg.kind === 'hostage' &&
              activeAimPts.some((pt) => Math.hypot(pt.x - tg.x, pt.y - (tg.y - 24)) <= 36);

            // 角色身高對齊原本的命中範圍（寬 34、高 52），看到打中就是打中
            const villainAimedAt =
              tg.kind !== 'hostage' &&
              activeAimPts.some((pt) => Math.hypot(pt.x - tg.x, pt.y - (tg.y - 24)) <= 30);
            const bulletNear =
              Boolean(world.bullet?.alive) &&
              Math.hypot((world.bullet?.x ?? 0) - tg.x, (world.bullet?.y ?? 0) - (tg.y - 24)) < 120;
            const isHostage = tg.kind === 'hostage';
            const scared = underFallingCrate || bulletNear || villainAimedAt || hostageAimedAt;
            const saved = isHostage && world.phase === 'won';
            const villainWin = !isHostage && world.phase === 'lost';
            drawCharacter(ctx, {
              x: tg.x,
              y: tg.y,
              scale: tg.kind === 'boss' ? 1.16 : 1,
              facing: tg.x > level.hero.x ? -1 : 1,
              role: isHostage ? 'hostage' : tg.kind === 'boss' ? 'boss' : 'demon',
              color: isHostage ? '#f472b6' : '#ef4444',
              pose: saved || villainWin ? 'cheer' : scared ? 'panic' : isHostage ? 'plead' : 'guard',
              face: saved || villainWin ? 'happy' : scared ? 'scared' : isHostage ? 'worried' : 'angry',
              item: isHostage || scared ? 'none' : 'club',
              timeSec: nowSec,
              seed: tg.x * 0.07,
              headScale: 1.15,
            });
            if (hostageAimedAt) {
              drawStickmanSpeechBubble(ctx, tg.x, tg.y - 66, '喂！槍口偏一點啦', 'panic');
            } else if (underFallingCrate) {
              drawStickmanSpeechBubble(ctx, tg.x, tg.y - 66, '不要砸我啊啊!!', 'panic');
            } else if (isHostage && !saved) {
              ctx.save();
              ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
              ctx.strokeStyle = '#f43f5e';
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.roundRect(tg.x - 27, tg.y - 87, 54, 19, 999);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#f43f5e';
              ctx.beginPath();
              ctx.arc(tg.x - 16, tg.y - 77.5, 5.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.font = '900 8.5px system-ui, sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('!', tg.x - 16, tg.y - 77);
              ctx.fillStyle = '#ffe4e6';
              ctx.font = '900 10px "Noto Sans TC", sans-serif';
              ctx.fillText('別射!', tg.x + 6, tg.y - 77);
              ctx.restore();
            }
          }

          // Hero Sniper Stickman + Tactical Rifle Barrel
          const gun = getHeroGunOrigin(level);
          const heroDone = world.phase === 'won' || world.phase === 'lost';
          const justFired = world.bullet?.alive ? Math.max(0, 1 - world.bullet.trail.length / 14) : 0;
          drawCharacter(ctx, {
            x: level.hero.x,
            y: level.hero.y,
            scale: 1.12,
            facing: Math.cos(aimAngleRef.current) >= 0 ? 1 : -1,
            role: 'hero',
            pose: world.phase === 'won' ? 'cheer' : world.phase === 'lost' ? 'sit' : 'aim',
            face: world.phase === 'won' ? 'cool' : world.phase === 'lost' ? 'dizzy' : justFired > 0 ? 'shout' : 'focus',
            item: heroDone ? 'none' : 'rifle',
            aimAngle: aimAngleRef.current,
            aimHeight: level.hero.y - gun.y,
            recoil: justFired,
            timeSec: nowSec,
            headScale: 1.15,
          });

          // Flying Ricochet Golden Bullet + Comet Trail
          if (world.bullet && world.bullet.alive) {
            const b = world.bullet;
            ctx.save();
            if (b.trail.length >= 2) {
              ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
              ctx.lineWidth = 5;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(b.trail[0].x, b.trail[0].y);
              for (let i = 1; i < b.trail.length; i++) ctx.lineTo(b.trail[i].x, b.trail[i].y);
              ctx.stroke();
            }
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          // Flying Tumbling Ragdoll Villains on KO!
          for (const rg of ragdollsRef.current) {
            ctx.save();
            ctx.translate(rg.x, rg.y);
            ctx.rotate(rg.rot);
            ctx.globalAlpha = Math.max(0, Math.min(1, rg.life));
            drawCharacter(ctx, {
              x: 0,
              y: 26,
              scale: rg.isBoss ? 1.16 : 1,
              facing: -1,
              role: rg.isBoss ? 'boss' : 'demon',
              color: '#ef4444',
              pose: 'fly',
              face: 'dizzy',
              timeSec: nowSec,
              headScale: 1.15,
            });
            ctx.restore();
          }

          // Sparks & Callouts (Kenney CC0 additive flare glow!)
          for (const sp of sparksRef.current) {
            const a = Math.max(0, 1 - sp.life / sp.maxLife);
            drawSharedParticle(ctx, 'flare', sp.x, sp.y, sp.r * 4.2 * a + 4, a * 0.85, sp.life * 6, true);
            ctx.fillStyle = sp.color;
            ctx.globalAlpha = a;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.r * a, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          for (const c of calloutsRef.current) {
            const p = c.life / c.maxLife;
            drawComicCallout(ctx, c.x, c.y - p * 26, c.text, c.color, 18, Math.max(0, 1 - p));
          }
          if (flashAlphaRef.current > 0.01) {
            ctx.fillStyle = `rgba(255, 255, 255, ${flashAlphaRef.current.toFixed(2)})`;
            ctx.fillRect(0, 0, WORLD_W, WORLD_H);
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [level, onLevelClear, challengeMode]);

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
            <span className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-400/35">
              {challengeMode ? (
                <>
                  <Trophy className="w-3.5 h-3.5" />
                  極速狙擊賽 {challengeMode.stageNum}/{challengeMode.totalStages} ·{' '}
                  <Clock className="w-3 h-3" />
                  <span className="font-num">{challengeMode.elapsedSec.toFixed(1)}s</span>
                </>
              ) : endlessInfo ? (
                <>
                  <InfinityIcon className="w-3.5 h-3.5" />
                  無盡靶場 第 {endlessInfo.floor} 關（最高 {endlessInfo.bestFloor} 關）
                </>
              ) : (
                <>
                  <Crosshair className="w-3 h-3" />
                  STAGE <span className="font-num">{level.id}/{RICOCHET_LEVELS.length}</span>
                </>
              )}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <span>彈藥</span>
              <span className="inline-flex items-center gap-1">
                {Array.from({ length: level.ammo }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`inline-block w-2 h-3.5 rounded-t-full rounded-b-[2px] border transition ${
                      idx < ammoLeft
                        ? 'bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 border-amber-200/80 shadow-[0_0_6px_rgba(251,191,36,0.65)]'
                        : 'bg-slate-800/80 border-slate-700 opacity-45'
                    }`}
                  />
                ))}
              </span>
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-black text-white mt-0.5 tracking-tight">{level.title}</h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={handleHint}
            title="自動計算保證命中的最佳反彈瞄準線"
            className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-emerald-300 border border-emerald-400/35 transition cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            彈道提示
          </button>
          {onRemixLevel && !challengeMode && (
            <button
              onClick={() => {
                sound.playClick();
                onRemixLevel();
              }}
              title="即時隨機生成一關保證可擊破的新靶場！"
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
            title="重來 (R)"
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
          {hasDrone && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-400/45 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 animate-pulse">
              <Sparkles className="w-3 h-3" />
              奇遇：擊中空中黃金靶 +80 金幣
            </span>
          )}
          <span className="font-bold text-amber-300 flex items-center gap-1 font-num">
            <Crosshair className="w-3.5 h-3.5" /> 移動瞄準・點擊開火（{level.star3Ammo} 發內三星）
          </span>
        </div>
      </div>

      <div ref={stageRef} style={stageFit} className="relative w-full mx-auto aspect-[760/510] rounded-2xl overflow-hidden border border-amber-400/35 shadow-[0_24px_64px_rgba(2,5,14,0.85)] bg-slate-950">
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          className="w-full h-full block touch-none cursor-crosshair"
        />

        {phase === 'won' && !challengeMode && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
            <div className="steam-glass max-w-md w-full rounded-2xl px-6 py-6 flex flex-col items-center shadow-2xl">
              <div className="font-serif-title text-[11px] tracking-[0.22em] text-rose-300 uppercase mb-1">
                BULLSEYE CLEAR
              </div>
              <h3 className="text-2xl font-black text-white mb-1">神射反彈任務達成</h3>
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
                  再狙一次
                </button>
                {endlessInfo ? (
                  <button
                    onClick={() => {
                      sound.playClick();
                      endlessInfo.onNextEndless();
                    }}
                    className="steam-key px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-400 text-slate-950 font-black text-sm flex items-center gap-1 cursor-pointer"
                  >
                    前進第 {endlessInfo.floor + 1} 關 <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  onNextLevel && (
                    <button
                      onClick={() => {
                        sound.playClick();
                        onNextLevel();
                      }}
                      className="steam-key px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-400 text-slate-950 font-black text-sm flex items-center gap-1 cursor-pointer"
                    >
                      下一關 <ChevronRight className="w-4 h-4" />
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
        )}

        {phase === 'lost' && (
          <div className="absolute inset-0 bg-slate-950/82 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
            <div className="steam-glass max-w-md w-full rounded-2xl px-6 py-6 flex flex-col items-center shadow-2xl">
              <div className="font-serif-title text-[11px] tracking-[0.22em] text-rose-400 uppercase mb-1">
                MISSION FAILED
              </div>
              <h3 className="text-2xl font-black text-white mb-2">任務失敗</h3>
              <p className="text-sm text-slate-300 max-w-md mb-5">{failReason}</p>
              <button
                onClick={() => {
                  sound.playClick();
                  resetStage(level);
                }}
                className="steam-key px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-400 text-slate-950 font-black text-sm flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> 再試一次 (R)
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
