import React, { useEffect, useRef, useState, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  RotateCcw,
  Undo2,
  Lightbulb,
  ChevronLeft,
  ChevronRight,
  Trophy,
  Shield,
  KeyRound,
  AlertTriangle,
  Clock,
  Coins,
  Zap,
  Swords,
  Infinity as InfinityIcon,
} from 'lucide-react';
import {
  TOWER_LEVELS,
  TowerLevelDef,
  TowerSimState,
  RoomDef,
  makeInitialTowerState,
  isTowerUnlocked,
  isRoomAccessible,
  getRoomBlockReason,
  getBarrelTargets,
  applyTowerRoomAction,
  isTowerStageWon,
  findNextWinningTowerMove,
} from './towerLevels';
import {
  drawChapterBackdrop,
  drawVectorSword,
  drawVectorShield,
  drawVectorCurse,
  drawVectorBarrel,
  drawVectorFlag,
  drawComicCallout,
  type ArcadeChapter,
} from './arcadeArt';
import { sound } from './audio';
import { arcadeBgm, drawSharedParticle, getSharedImage, haptic, playComboChime, recordStreakLoss } from './arcadeJuice';
import { useStageFit } from './useStageFit';
import { drawCharacter } from './stickmanCharacter';
import type { CharacterFace, CharacterPose } from './stickmanCharacter';

const CANVAS_W = 760;
const CANVAS_H = 510;

interface RoomBox {
  roomId: string;
  tIdx: number;
  rIdx: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface FloatingTextFx {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

interface FlyingEnemyFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  color: string;
  scale: number;
  life: number;
}

interface ImpactRingFx {
  x: number;
  y: number;
  color: string;
  maxR: number;
  life: number;
  maxLife: number;
  slashArc?: boolean;
}

interface HeroAnimState {
  // Current resting perch coordinates (center foot)
  perchX: number;
  perchY: number;
  // Active leap/clash animation
  jumping: boolean;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  progress: number; // 0..1
  slashing: number; // 0..1 countdown
  squashTimer: number; // >0 landing squash-and-stretch spring
  bonkedFly: { x: number; y: number; vx: number; vy: number; rot: number } | null;
}

export interface TowerGameProps {
  levelIndex?: number;
  customLevel?: TowerLevelDef;
  endlessInfo?: {
    floor: number;
    bestFloor: number;
    onNextFloor: () => void;
  };
  onSelectLevel?: (idx: number) => void;
  onBack: () => void;
  onLevelClear: (
    levelId: number,
    stars: number,
    coinsEarned: number,
    elapsedSec: number,
    finalPower: number
  ) => void;
  challengeMode?: {
    stageNum: number;
    totalStages: number;
    onChallengeFail: () => void;
  };
}

function formatPower(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 100000) return `${Math.floor(n / 1000)}K`;
  return n.toLocaleString();
}

export const TowerGame: React.FC<TowerGameProps> = ({
  levelIndex = 0,
  customLevel,
  endlessInfo,
  onSelectLevel,
  onBack,
  onLevelClear,
  challengeMode,
}) => {
  const level: TowerLevelDef = customLevel ?? (TOWER_LEVELS[levelIndex] || TOWER_LEVELS[0]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stageRef, stageFit] = useStageFit(760 / 510);

  const [simState, setSimState] = useState<TowerSimState>(() => makeInitialTowerState(level));
  const [history, setHistory] = useState<{ state: TowerSimState; perchX: number; perchY: number }[]>([]);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [failReason, setFailReason] = useState('');
  const [hintRoomId, setHintRoomId] = useState<string | null>(null);
  const [deadlockWarning, setDeadlockWarning] = useState<string | null>(null);
  const [usedHint, setUsedHint] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [earnedStars, setEarnedStars] = useState(3);
  const [earnedCoins, setEarnedCoins] = useState(0);

  const stateRef = useRef(simState);
  stateRef.current = simState;
  const statusRef = useRef(status);
  statusRef.current = status;

  const runtimeRef = useRef<{
    boxes: RoomBox[];
    hoveredRoomId: string | null;
    heroAnim: HeroAnimState;
    texts: FloatingTextFx[];
    flyingEnemies: FlyingEnemyFx[];
    rings: ImpactRingFx[];
    shake: number;
    hitStop: number;
    flashAlpha: number;
    comboCount: number;
    startTime: number;
    pendingCommit: (() => void) | null;
  }>({
    boxes: [],
    hoveredRoomId: null,
    heroAnim: {
      perchX: 72,
      perchY: 430,
      jumping: false,
      fromX: 72,
      fromY: 430,
      toX: 72,
      toY: 430,
      progress: 0,
      slashing: 0,
      squashTimer: 0,
      bonkedFly: null,
    },
    texts: [],
    flyingEnemies: [],
    rings: [],
    shake: 0,
    hitStop: 0,
    flashAlpha: 0,
    comboCount: 0,
    startTime: performance.now(),
    pendingCommit: null,
  });

  // Compute tower & room geometry for current level
  const computeLayout = useCallback((lvl: TowerLevelDef) => {
    const numTowers = lvl.towers.length;
    const heroColW = 104;
    const leftPad = 24;
    const rightPad = 24;
    const gap = numTowers >= 4 ? 14 : 20;
    const availW = CANVAS_W - leftPad - rightPad - heroColW - gap * numTowers;
    const towerW = Math.min(168, Math.floor(availW / numTowers));
    const totalUsedW = heroColW + numTowers * towerW + numTowers * gap;
    const startX = Math.floor((CANVAS_W - totalUsedW) / 2);

    const groundY = 456;
    const heroTowerX = startX;
    const heroPerchX = heroTowerX + heroColW / 2;
    const heroPerchY = groundY - 12;

    const boxes: RoomBox[] = [];
    const towerFrames: { tIdx: number; x: number; y: number; w: number; h: number; name: string }[] = [];

    lvl.towers.forEach((t, tIdx) => {
      const tx = startX + heroColW + gap + tIdx * (towerW + gap);
      const roomCount = t.rooms.length;
      const roomH = roomCount >= 5 ? 78 : roomCount === 4 ? 86 : 94;
      const th = roomCount * roomH;
      const ty = groundY - th;

      towerFrames.push({ tIdx, x: tx, y: ty, w: towerW, h: th, name: t.name });

      t.rooms.forEach((r, rIdx) => {
        // rIdx 0 is bottom floor, rIdx = roomCount-1 is top floor!
        const ry = groundY - (rIdx + 1) * roomH;
        boxes.push({
          roomId: r.id,
          tIdx,
          rIdx,
          x: tx + 6,
          y: ry + 5,
          w: towerW - 12,
          h: roomH - 8,
        });
      });
    });

    return { heroTowerX, heroColW, heroPerchX, heroPerchY, groundY, boxes, towerFrames };
  }, []);

  const resetStage = useCallback(
    (lvl: TowerLevelDef) => {
      const fresh = makeInitialTowerState(lvl);
      const layout = computeLayout(lvl);
      setSimState(fresh);
      stateRef.current = fresh;
      setHistory([]);
      setStatus('playing');
      statusRef.current = 'playing';
      setFailReason('');
      setHintRoomId(null);
      setDeadlockWarning(null);
      setUsedHint(false);
      setElapsedSec(0);
      runtimeRef.current = {
        boxes: layout.boxes,
        hoveredRoomId: null,
        heroAnim: {
          perchX: layout.heroPerchX,
          perchY: layout.heroPerchY,
          jumping: false,
          fromX: layout.heroPerchX,
          fromY: layout.heroPerchY,
          toX: layout.heroPerchX,
          toY: layout.heroPerchY,
          progress: 0,
          slashing: 0,
          squashTimer: 0,
          bonkedFly: null,
        },
        texts: [],
        flyingEnemies: [],
        rings: [],
        shake: 0,
        hitStop: 0,
        flashAlpha: 0,
        comboCount: 0,
        startTime: performance.now(),
        pendingCommit: null,
      };
      arcadeBgm.setIntense(false);
    },
    [computeLayout]
  );

  useEffect(() => {
    resetStage(level);
  }, [level, resetStage]);

  const handleUndoRef = useRef<() => void>(() => {});

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') {
        sound.playClick();
        resetStage(level);
      } else if (e.key === 'z' || e.key === 'Z') {
        handleUndoRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [level, resetStage]);

  // Undo last move (even recovers from a fatal bonk!)
  const handleUndo = () => {
    const rt = runtimeRef.current;
    if (rt.heroAnim.jumping) return;

    if (status === 'lost') {
      // Recover directly to pre-bonk state!
      sound.playClick();
      rt.heroAnim.bonkedFly = null;
      setStatus('playing');
      statusRef.current = 'playing';
      setFailReason('');
      return;
    }

    if (history.length === 0 || status !== 'playing') return;
    sound.playClick();
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setSimState(prev.state);
    stateRef.current = prev.state;
    rt.heroAnim.perchX = prev.perchX;
    rt.heroAnim.perchY = prev.perchY;
    setHintRoomId(null);
    setDeadlockWarning(null);
  };
  handleUndoRef.current = handleUndo;

  // Optimal DFS Hint & Deadlock Check
  const handleHint = () => {
    if (status !== 'playing' || runtimeRef.current.heroAnim.jumping) return;
    sound.playClick();
    setUsedHint(true);
    const res = findNextWinningTowerMove(level, stateRef.current);
    if (res.solvable && res.nextRoomId) {
      setHintRoomId(res.nextRoomId);
      setDeadlockWarning(null);
    } else {
      setHintRoomId(null);
      setDeadlockWarning(
        '算術死鎖警告：先前的攻略順序已導致戰力不足以擊敗魔王！請點「退回」悔棋或「重試」整關！'
      );
    }
  };

  // Click a Room to leap & act!
  const handleRoomClick = (box: RoomBox) => {
    const rt = runtimeRef.current;
    if (statusRef.current !== 'playing' || rt.heroAnim.jumping) return;

    const curState = stateRef.current;
    const tower = level.towers[box.tIdx];
    const room = tower.rooms[box.rIdx];

    const blockReason = getRoomBlockReason(level, curState, box.tIdx, box.rIdx);
    if (blockReason !== null) {
      if (blockReason === 'cleared') return;
      // Shake locked room feedback
      sound.playCurse();
      rt.shake = 5;
      const msg =
        blockReason === 'key_red'
          ? '🔒 需先取得紅鑰匙！'
          : blockReason === 'key_cyan'
            ? '🔒 需先取得藍鑰匙！'
            : blockReason === 'below'
              ? '⬆️ 必須由下往上逐層突破！'
              : '⛓️ 需先肅清前塔敵人！';
      rt.texts.push({
        x: box.x + box.w / 2,
        y: box.y + box.h / 2,
        vy: -35,
        text: msg,
        color: '#fca5a5',
        life: 0,
        maxLife: 0.85,
        size: 13,
      });
      return;
    }

    const outcome = applyTowerRoomAction(level, curState, box.tIdx, box.rIdx);
    if (!outcome) return;

    setHintRoomId(null);
    setDeadlockWarning(null);
    sound.playLeap();

    const destX = box.x + box.w * 0.36;
    const destY = box.y + box.h - 10;
    const prevPerchX = rt.heroAnim.perchX;
    const prevPerchY = rt.heroAnim.perchY;

    rt.heroAnim.jumping = true;
    rt.heroAnim.fromX = prevPerchX;
    rt.heroAnim.fromY = prevPerchY;
    rt.heroAnim.toX = destX;
    rt.heroAnim.toY = destY;
    rt.heroAnim.progress = 0;

    rt.pendingCommit = () => {
      rt.heroAnim.slashing = 0.28;

      if (!outcome.success) {
        // Comedic Ad-Actor Bonk!
        sound.playFail();
        haptic('fail');
        recordStreakLoss('tower');
        rt.hitStop = 0.06;
        rt.shake = 12;
        rt.heroAnim.bonkedFly = {
          x: destX,
          y: destY - 20,
          vx: -240,
          vy: -310,
          rot: 0,
        };
        rt.texts.push({
          x: box.x + box.w / 2,
          y: box.y + 18,
          vy: -40,
          text: '💥 戰力不足被反殺！',
          color: '#fb7185',
          life: 0,
          maxLife: 1.1,
          size: 15,
        });
        statusRef.current = 'lost';
        setStatus('lost');
        setFailReason(outcome.failReason || '戰力不足！');
        challengeMode?.onChallengeFail();
        return;
      }

      // Successful Room Clear!
      setHistory((h) => [...h, { state: curState, perchX: prevPerchX, perchY: prevPerchY }]);
      setSimState(outcome.nextState);
      stateRef.current = outcome.nextState;
      rt.heroAnim.perchX = destX;
      rt.heroAnim.perchY = destY;

      const cx = box.x + box.w / 2;
      const cy = box.y + box.h / 2;
      const val = curState.roomValues[room.id];

      if (room.kind === 'enemy' || room.kind === 'boss') {
        sound.playSlashWin(room.kind === 'boss');
        playComboChime(rt.comboCount++);
        haptic(room.kind === 'boss' ? 'boss' : 'hit');
        rt.hitStop = room.kind === 'boss' ? 0.135 : 0.042;
        rt.flashAlpha = room.kind === 'boss' ? 0.62 : 0.22;
        rt.shake = room.kind === 'boss' ? 14 : 6;
        rt.flyingEnemies.push({
          x: box.x + box.w * 0.68,
          y: destY - 18,
          vx: 190 + Math.random() * 80,
          vy: -260 - Math.random() * 60,
          rot: 0,
          vrot: 9,
          color: room.kind === 'boss' ? '#dc2626' : '#ef4444',
          scale: room.kind === 'boss' ? 1.15 : 0.9,
          life: 1.0,
        });
        rt.rings.push({
          x: cx,
          y: cy,
          color: room.kind === 'boss' ? '#facc15' : '#fde047',
          maxR: room.kind === 'boss' ? 76 : 42,
          life: 0,
          maxLife: room.kind === 'boss' ? 0.48 : 0.36,
          slashArc: true,
        });
        if (room.kind === 'boss') {
          rt.rings.push({
            x: cx,
            y: cy,
            color: '#f43f5e',
            maxR: 98,
            life: 0,
            maxLife: 0.56,
            slashArc: false,
          });
          rt.texts.push({
            x: CANVAS_W * 0.5,
            y: CANVAS_H * 0.36,
            vy: -26,
            text: '⚔️ EXECUTION!! 魔王斬首！',
            color: '#fde047',
            life: 0,
            maxLife: 1.25,
            size: 24,
          });
        }
        rt.texts.push({
          x: cx,
          y: cy - 8,
          vy: -48,
          text: room.kind === 'boss' ? `K.O.! +${formatPower(val)}` : `SLASH! +${formatPower(val)}`,
          color: '#fde047',
          life: 0,
          maxLife: 0.95,
          size: 16,
        });
      } else if (room.kind === 'add') {
        sound.playBuff(false);
        playComboChime(rt.comboCount++);
        haptic('good');
        rt.rings.push({ x: cx, y: cy, color: '#34d399', maxR: 36, life: 0, maxLife: 0.32 });
        rt.texts.push({
          x: cx,
          y: cy - 8,
          vy: -45,
          text: `+${formatPower(val)} UP!`,
          color: '#34d399',
          life: 0,
          maxLife: 0.9,
          size: 15,
        });
      } else if (room.kind === 'mul') {
        sound.playBuff(true);
        playComboChime(rt.comboCount++ + 2);
        haptic('combo');
        rt.hitStop = 0.05;
        rt.flashAlpha = 0.28;
        rt.shake = 7;
        rt.rings.push({ x: cx, y: cy, color: '#facc15', maxR: 54, life: 0, maxLife: 0.4 });
        rt.texts.push({
          x: cx,
          y: cy - 10,
          vy: -52,
          text: `×${val} POWER!!`,
          color: '#facc15',
          life: 0,
          maxLife: 1.05,
          size: 18,
        });
      } else if (room.kind === 'shield') {
        sound.playShield(false);
        rt.rings.push({ x: cx, y: cy, color: '#38bdf8', maxR: 40, life: 0, maxLife: 0.35 });
        rt.texts.push({
          x: cx,
          y: cy - 8,
          vy: -45,
          text: 'SHIELD UP!',
          color: '#38bdf8',
          life: 0,
          maxLife: 0.95,
          size: 15,
        });
      } else if (room.kind === 'curse_sub' || room.kind === 'curse_div') {
        if (outcome.shieldBlocked) {
          sound.playShield(true);
          rt.rings.push({ x: cx, y: cy, color: '#22d3ee', maxR: 50, life: 0, maxLife: 0.38 });
          rt.texts.push({
            x: cx,
            y: cy - 10,
            vy: -48,
            text: 'BLOCK! 聖盾破咒',
            color: '#22d3ee',
            life: 0,
            maxLife: 1.0,
            size: 15,
          });
        } else {
          sound.playCurse();
          rt.shake = 5;
          rt.rings.push({ x: cx, y: cy, color: '#a855f7', maxR: 42, life: 0, maxLife: 0.35 });
          rt.texts.push({
            x: cx,
            y: cy - 8,
            vy: -42,
            text: room.kind === 'curse_div' ? `CURSE ÷${val}` : `-${formatPower(val)}`,
            color: '#c084fc',
            life: 0,
            maxLife: 0.9,
            size: 15,
          });
        }
      } else if (room.kind === 'barrel') {
        sound.playExplosion();
        rt.shake = 10;
        rt.rings.push({ x: cx, y: cy, color: '#fb923c', maxR: 62, life: 0, maxLife: 0.42 });
        for (const bid of outcome.blastedRoomIds ?? []) {
          const bBox = rt.boxes.find((b) => b.roomId === bid);
          if (bBox) {
            rt.rings.push({
              x: bBox.x + bBox.w / 2,
              y: bBox.y + bBox.h / 2,
              color: '#f97316',
              maxR: 48,
              life: 0,
              maxLife: 0.4,
            });
          }
        }
        rt.texts.push({
          x: cx,
          y: cy - 10,
          vy: -48,
          text:
            outcome.blastedRoomIds && outcome.blastedRoomIds.length > 0
              ? 'BOOM!! 十字破甲 ÷2'
              : 'BOOM!!',
          color: '#fb923c',
          life: 0,
          maxLife: 1.05,
          size: 16,
        });
      }

      if (room.grantsKey) {
        rt.texts.push({
          x: cx,
          y: cy - 28,
          vy: -55,
          text: room.grantsKey === 'red' ? '🔑 取得紅鑰匙！' : '🔑 取得藍鑰匙！',
          color: room.grantsKey === 'red' ? '#f87171' : '#38bdf8',
          life: 0,
          maxLife: 1.1,
          size: 14,
        });
      }

      // Check Stage Clear!
      if (isTowerStageWon(level, outcome.nextState)) {
        statusRef.current = 'won';
        setStatus('won');
        const sec = Math.max(1, Math.round((performance.now() - rt.startTime) / 1000));
        setElapsedSec(sec);
        let stars = 3;
        if (usedHint) stars = 2;
        const coins = stars * 40 + level.towers.length * 15;
        setEarnedStars(stars);
        setEarnedCoins(coins);
        sound.playWin();
        confetti({ particleCount: 75, spread: 72, origin: { y: 0.6 } });
        onLevelClear(level.id, stars, coins, sec, outcome.nextState.power);
      }
    };
  };

  // Main 60FPS Canvas Render & Animation Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const drawMiniStickman = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      opts: {
        color: string;
        scale?: number;
        facing?: 1 | -1;
        isHero?: boolean;
        heroPower?: number;
        hasShield?: boolean;
        isBoss?: boolean;
        isHostage?: boolean;
        enemyRole?: 'goblin' | 'knight' | 'demon';
        squashY?: number;
        slashing?: number;
        timeSec: number;
        seed?: number;
        airborne?: boolean;
        leaping?: boolean;
        afraid?: boolean;
      }
    ) => {
      const {
        color,
        scale = 1,
        facing = 1,
        isHero = false,
        heroPower = 10,
        hasShield = false,
        isBoss = false,
        isHostage = false,
        enemyRole = 'demon',
        squashY = 1,
        slashing = 0,
        timeSec,
      } = opts;

      // Holy Shield Bubble behind unified brand stickman!
      if (hasShield) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(x, y - 26 * scale, 30 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      const weaponTier = isHero
        ? heroPower >= 10000
          ? 4
          : heroPower >= 1000
            ? 3
            : heroPower >= 100
              ? 2
              : 1
        : 0;
      const role = isHero ? 'hero' : isHostage ? 'hostage' : isBoss ? 'boss' : enemyRole;
      const lost = statusRef.current === 'lost';
      const won = statusRef.current === 'won';
      let pose: CharacterPose;
      let face: CharacterFace;
      if (opts.airborne) {
        pose = 'fly';
        face = isHero ? 'dizzy' : 'hurt';
      } else if (isHero) {
        pose = won ? 'cheer' : slashing > 0 ? 'slash' : 'guard';
        face = won ? 'cool' : slashing > 0 ? 'shout' : opts.leaping ? 'shout' : 'determined';
      } else if (isHostage) {
        pose = won ? 'cheer' : 'plead';
        face = won ? 'happy' : 'worried';
      } else {
        // 主角打不贏時敵人囂張；打得贏時敵人會怕
        pose = lost ? 'cheer' : opts.afraid ? 'panic' : 'guard';
        face = lost ? 'happy' : opts.afraid ? 'scared' : 'angry';
      }
      drawCharacter(ctx, {
        x,
        y,
        scale,
        facing,
        role,
        color,
        pose,
        face,
        timeSec,
        seed: opts.seed ?? 0,
        item: isHero ? 'sword' : isHostage || opts.afraid ? 'none' : enemyRole === 'knight' && !isBoss ? 'sword' : 'club',
        swordTier: isHero ? weaponTier : 1,
        swing: 1 - Math.max(0, slashing) / 0.28,
        headScale: 1.15,
        squashY,
      });
    };

    const drawPowerPill = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      text: string,
      bg: string,
      fg: string,
      border: string
    ) => {
      ctx.save();
      ctx.font = '900 12px "Segoe UI", "Noto Sans TC", sans-serif';
      const w = Math.max(34, ctx.measureText(text).width + 14);
      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - 10, w, 19, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y);
      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - lastTs) / 1000);
      lastTs = now;
      const rt = runtimeRef.current;
      const layout = computeLayout(level);
      rt.boxes = layout.boxes;

      if (statusRef.current === 'playing') {
        setElapsedSec(Math.floor((now - rt.startTime) / 1000));
      }

      if (rt.shake > 0) rt.shake = Math.max(0, rt.shake - dt * 28);
      if (rt.flashAlpha > 0) rt.flashAlpha = Math.max(0, rt.flashAlpha - dt * 2.8);
      if (rt.hitStop > 0) {
        rt.hitStop = Math.max(0, rt.hitStop - dt);
        rafId = requestAnimationFrame(tick);
        return;
      }
      if (rt.heroAnim.slashing > 0) rt.heroAnim.slashing = Math.max(0, rt.heroAnim.slashing - dt);
      if (rt.heroAnim.squashTimer > 0) rt.heroAnim.squashTimer = Math.max(0, rt.heroAnim.squashTimer - dt);

      // Advance Hero parabolic leap
      if (rt.heroAnim.jumping) {
        rt.heroAnim.progress += dt * 4.8;
        if (rt.heroAnim.progress >= 1) {
          rt.heroAnim.jumping = false;
          rt.heroAnim.progress = 1;
          rt.heroAnim.squashTimer = 0.24;
          const cb = rt.pendingCommit;
          rt.pendingCommit = null;
          cb?.();
        }
      }

      // Advance bonked hero fly-out
      if (rt.heroAnim.bonkedFly) {
        const bf = rt.heroAnim.bonkedFly;
        bf.vy += 760 * dt;
        bf.x += bf.vx * dt;
        bf.y += bf.vy * dt;
        bf.rot += -8 * dt;
      }

      // Advance flying defeated enemies
      for (let i = rt.flyingEnemies.length - 1; i >= 0; i--) {
        const fe = rt.flyingEnemies[i];
        fe.life -= dt;
        fe.vy += 740 * dt;
        fe.x += fe.vx * dt;
        fe.y += fe.vy * dt;
        fe.rot += fe.vrot * dt;
        if (fe.life <= 0) rt.flyingEnemies.splice(i, 1);
      }

      // Advance floating texts & shockwave rings
      for (let i = rt.texts.length - 1; i >= 0; i--) {
        const ft = rt.texts[i];
        ft.life += dt;
        ft.y += ft.vy * dt;
        if (ft.life >= ft.maxLife) rt.texts.splice(i, 1);
      }
      for (let i = rt.rings.length - 1; i >= 0; i--) {
        rt.rings[i].life += dt;
        if (rt.rings[i].life >= rt.rings[i].maxLife) rt.rings.splice(i, 1);
      }

      // Render Stage
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = window.devicePixelRatio || 1;
          if (canvas.width !== CANVAS_W * dpr || canvas.height !== CANVAS_H * dpr) {
            canvas.width = CANVAS_W * dpr;
            canvas.height = CANVAS_H * dpr;
          }

          ctx.save();
          ctx.scale(dpr, dpr);
          if (rt.shake > 0) {
            ctx.translate((Math.random() - 0.5) * rt.shake, (Math.random() - 0.5) * rt.shake);
          }

          const nowSec = now / 1000;
          const st = stateRef.current;

          // 1. Unified 3-Chapter Atmospheric Sky & Distant Citadel!
          const chapter: ArcadeChapter =
            level.chapter ?? (((Math.floor(((level.id - 1) % 30) / 10) % 3) + 1) as ArcadeChapter);
          drawChapterBackdrop(ctx, CANVAS_W, CANVAS_H, chapter, nowSec, layout.groundY);

          // Ground Stone Courtyard
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, layout.groundY, CANVAS_W, CANVAS_H - layout.groundY);
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(0, layout.groundY);
          ctx.lineTo(CANVAS_W, layout.groundY);
          ctx.stroke();

          // 2. Hero Starting Bastion (Left)
          const hbx = layout.heroTowerX;
          const hbw = layout.heroColW;
          const hbh = 108;
          const hby = layout.groundY - hbh;
          ctx.fillStyle = '#1e293b';
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(hbx, hby, hbw, hbh, [8, 8, 0, 0]);
          ctx.fill();
          ctx.stroke();

          // Battlements on Hero Bastion
          for (let k = 0; k < 3; k++) {
            ctx.fillStyle = '#334155';
            ctx.fillRect(hbx + 6 + k * 34, hby - 10, 22, 10);
          }
          ctx.fillStyle = '#94a3b8';
          ctx.font = 'bold 11px "Noto Sans TC", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('勇者起點', hbx + hbw / 2, layout.groundY + 22);

          // 3. Enemy Castle Towers & Rooms (Stone Masonry Texture, Beveled Battlements & Flickering Roof Braziers!)
          for (const tf of layout.towerFrames) {
            const unlocked = isTowerUnlocked(level, st, tf.tIdx);

            // Outer Stone Tower Frame with subtle 3D stone depth gradient
            const towerGrad = ctx.createLinearGradient(tf.x, tf.y, tf.x + tf.w, tf.y);
            if (unlocked) {
              towerGrad.addColorStop(0, '#273549');
              towerGrad.addColorStop(0.5, '#1e293b');
              towerGrad.addColorStop(1, '#111827');
            } else {
              towerGrad.addColorStop(0, '#161f30');
              towerGrad.addColorStop(1, '#0c111d');
            }
            ctx.fillStyle = towerGrad;
            ctx.strokeStyle = unlocked ? '#64748b' : '#334155';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.roundRect(tf.x, tf.y - 6, tf.w, tf.h + 6, [8, 8, 0, 0]);
            ctx.fill();
            ctx.stroke();

            // Subtle stone brick course seams on tower rim
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
            ctx.lineWidth = 1;
            for (let by = tf.y + 12; by < tf.y + tf.h; by += 18) {
              ctx.beginPath();
              ctx.moveTo(tf.x + 2, by);
              ctx.lineTo(tf.x + tf.w - 2, by);
              ctx.stroke();
            }
            ctx.restore();

            // Chiseled Castle Battlements (Crenellations) with top bevel highlight
            const merlons = Math.max(3, Math.floor(tf.w / 34));
            const stepM = tf.w / merlons;
            for (let m = 0; m < merlons; m++) {
              const mx = tf.x + m * stepM + 5;
              const mw = stepM - 10;
              ctx.fillStyle = unlocked ? '#475569' : '#1f2937';
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.roundRect(mx, tf.y - 18, mw, 13, [3, 3, 0, 0]);
              ctx.fill();
              ctx.stroke();
              if (unlocked) {
                ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
                ctx.fillRect(mx + 2, tf.y - 16, mw - 4, 2.5);
              }
            }

            // Flickering Castle Roof Braziers on unlocked towers!
            if (unlocked) {
              const flick = 0.78 + Math.sin(nowSec * 14 + tf.tIdx * 2.1) * 0.22;
              for (const tx of [tf.x + 8, tf.x + tf.w - 8]) {
                const ty = tf.y - 19;
                const tg = ctx.createRadialGradient(tx, ty, 1, tx, ty, 16 * flick);
                tg.addColorStop(0, 'rgba(254, 240, 138, 0.75)');
                tg.addColorStop(0.5, 'rgba(249, 115, 22, 0.35)');
                tg.addColorStop(1, 'rgba(249, 115, 22, 0)');
                ctx.fillStyle = tg;
                ctx.beginPath();
                ctx.arc(tx, ty, 16 * flick, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#fde047';
                ctx.beginPath();
                ctx.arc(tx, ty, 2.6 * flick, 0, Math.PI * 2);
                ctx.fill();
              }
            }

            // Tower Name Footer
            ctx.fillStyle = unlocked ? '#e2e8f0' : '#64748b';
            ctx.font = '900 12px "Noto Sans TC", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(tf.name, tf.x + tf.w / 2, layout.groundY + 22);
          }

          // Compute hovered barrel's cross-blast target IDs for live preview highlight
          const barrelPreviewIds = new Set<string>();
          if (rt.hoveredRoomId) {
            const hBox = layout.boxes.find((b) => b.roomId === rt.hoveredRoomId);
            if (hBox) {
              const hRoom = level.towers[hBox.tIdx].rooms[hBox.rIdx];
              if (hRoom.kind === 'barrel' && !st.cleared[hRoom.id]) {
                for (const tg of getBarrelTargets(level, hBox.tIdx, hBox.rIdx)) {
                  const adj = level.towers[tg.tIdx].rooms[tg.rIdx];
                  if (!st.cleared[adj.id] && (adj.kind === 'enemy' || adj.kind === 'boss')) {
                    barrelPreviewIds.add(adj.id);
                  }
                }
              }
            }
          }

          // Draw Individual Rooms
          for (const box of layout.boxes) {
            const tower = level.towers[box.tIdx];
            const room: RoomDef = tower.rooms[box.rIdx];
            const isCleared = !!st.cleared[room.id];
            const towerOpen = isTowerUnlocked(level, st, box.tIdx);
            const blockReason = getRoomBlockReason(level, st, box.tIdx, box.rIdx);
            const accessible = blockReason === null;
            const isHovered = rt.hoveredRoomId === box.roomId && accessible;
            const isHinted = hintRoomId === room.id && !isCleared;
            const isBarrelTarget = barrelPreviewIds.has(room.id);
            const curVal = st.roomValues[room.id];

            // Room Interior Background
            ctx.save();
            if (isCleared) {
              ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
              ctx.strokeStyle = 'rgba(250, 204, 21, 0.28)';
            } else if (room.kind === 'boss') {
              ctx.fillStyle = isHovered ? '#450a0a' : '#2c0b14';
              ctx.strokeStyle = isHovered ? '#f87171' : accessible ? '#dc2626' : '#7f1d1d';
            } else if (room.kind === 'add' || room.kind === 'mul' || room.kind === 'shield') {
              ctx.fillStyle = isHovered ? '#172554' : '#0f172a';
              ctx.strokeStyle = isHovered ? '#38bdf8' : accessible ? '#3b82f6' : '#1e3a8a';
            } else if (room.kind === 'curse_sub' || room.kind === 'curse_div') {
              ctx.fillStyle = isHovered ? '#2e1065' : '#1b0b36';
              ctx.strokeStyle = accessible ? '#a855f7' : '#6b21a8';
            } else {
              ctx.fillStyle = isHovered ? '#1e293b' : '#0f172a';
              ctx.strokeStyle = isHovered ? '#fbbf24' : accessible ? '#64748b' : '#334155';
            }

            ctx.lineWidth = isHovered ? 2.8 : accessible ? 2.2 : 1.5;
            ctx.beginPath();
            ctx.roundRect(box.x, box.y, box.w, box.h, 8);
            ctx.fill();
            ctx.stroke();

            // Subtle Gothic Arched Castle Window Silhouette inside active stone chambers
            if (!isCleared) {
              ctx.fillStyle = room.kind === 'boss' ? 'rgba(239, 68, 68, 0.14)' : 'rgba(148, 163, 184, 0.08)';
              ctx.beginPath();
              ctx.arc(box.x + box.w * 0.5, box.y + box.h * 0.42, 12, Math.PI, 0);
              ctx.lineTo(box.x + box.w * 0.5 + 12, box.y + box.h * 0.72);
              ctx.lineTo(box.x + box.w * 0.5 - 12, box.y + box.h * 0.72);
              ctx.closePath();
              ctx.fill();
            }

            // Barrel Hover Cross-Blast Preview Outline!
            if (isBarrelTarget) {
              ctx.save();
              ctx.strokeStyle = '#fb923c';
              ctx.lineWidth = 3;
              ctx.setLineDash([5, 4]);
              ctx.lineDashOffset = -nowSec * 28;
              ctx.beginPath();
              ctx.roundRect(box.x - 1, box.y - 1, box.w + 2, box.h + 2, 9);
              ctx.stroke();
              ctx.restore();
            }

            // Hint Pulsing Cyan Frame!
            if (isHinted) {
              ctx.strokeStyle = '#22d3ee';
              ctx.lineWidth = 3.5 + Math.sin(nowSec * 10) * 1.2;
              ctx.beginPath();
              ctx.roundRect(box.x - 2, box.y - 2, box.w + 4, box.h + 4, 10);
              ctx.stroke();
            }

            const midX = box.x + box.w / 2;
            const floorY = box.y + box.h - 10;
            const compact = box.h < 74;

            if (isCleared) {
              // Conquered Flowing Golden Pennant Flag (Zero Emoji!)
              drawVectorFlag(ctx, midX - 4, box.y + box.h * 0.54, 0.88, nowSec);
              ctx.fillStyle = 'rgba(253, 224, 71, 0.65)';
              ctx.font = '900 12px "Noto Sans TC", sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText('已突破', midX + 32, box.y + box.h / 2 + 4);
            } else {
              // Active Room Content!
              if (room.kind === 'enemy' || room.kind === 'boss') {
                const isBoss = room.kind === 'boss';
                if (room.rescuesHostage) {
                  drawMiniStickman(ctx, box.x + 26, floorY, {
                    color: '#ec4899',
                    scale: (box.h - 40) / 54,
                    facing: 1,
                    isHostage: true,
                    timeSec: nowSec,
                  });
                }
                // 敵人站右側用滿整層高度，戰力數字移到左側，互不遮擋
                const enemyX = box.x + box.w - 28;
                const ratio = curVal / Math.max(1, level.heroStartPower);
                const enemyRole: 'goblin' | 'knight' | 'demon' =
                  ratio <= 2.8 ? 'goblin' : ratio <= 14 ? 'knight' : 'demon';
                const enemyColor = isBoss
                  ? '#ef4444'
                  : enemyRole === 'demon'
                    ? '#f97316'
                    : enemyRole === 'knight'
                      ? '#94a3b8'
                      : '#4ade80';

                // Chapter 3 Finale Demon Boss Blazing Aura & Orbiting Runes!
                if (isBoss && chapter === 3) {
                  const bp = 1 + Math.sin(nowSec * 8) * 0.12;
                  ctx.save();
                  const bg = ctx.createRadialGradient(enemyX, floorY - 22, 4, enemyX, floorY - 22, 32 * bp);
                  bg.addColorStop(0, 'rgba(244, 63, 94, 0.48)');
                  bg.addColorStop(0.6, 'rgba(168, 85, 247, 0.24)');
                  bg.addColorStop(1, 'rgba(168, 85, 247, 0)');
                  ctx.fillStyle = bg;
                  ctx.beginPath();
                  ctx.arc(enemyX, floorY - 22, 32 * bp, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.fillStyle = '#facc15';
                  for (let k = 0; k < 3; k++) {
                    const ang = nowSec * 3.5 + (k * Math.PI * 2) / 3;
                    ctx.beginPath();
                    ctx.arc(enemyX + Math.cos(ang) * 24, floorY - 22 + Math.sin(ang) * 14, 2.4, 0, Math.PI * 2);
                    ctx.fill();
                  }
                  ctx.restore();
                }

                const canBeat = st.power > curVal;
                drawMiniStickman(ctx, enemyX, floorY, {
                  color: enemyColor,
                  scale: (box.h - (isBoss ? 16 : 14)) / 56,
                  facing: -1,
                  isBoss,
                  enemyRole,
                  timeSec: nowSec,
                  seed: box.rIdx * 1.7 + box.tIdx * 2.9,
                  afraid: canBeat && !blockReason && !isBoss,
                });

                drawPowerPill(
                  ctx,
                  box.x + (box.w - 38) / 2,
                  box.y + 15,
                  `${isBoss ? 'BOSS ' : ''}${formatPower(curVal)}`,
                  canBeat ? 'rgba(6, 78, 59, 0.92)' : 'rgba(127, 29, 29, 0.92)',
                  canBeat ? '#6ee7b7' : '#fecaca',
                  canBeat ? '#10b981' : '#ef4444'
                );
              } else if (room.kind === 'add' || room.kind === 'mul') {
                const isMul = room.kind === 'mul';
                drawVectorSword(
                  ctx,
                  midX,
                  box.y + box.h * 0.62,
                  compact ? 0.82 : 0.98,
                  isMul,
                  nowSec + box.rIdx
                );

                drawPowerPill(
                  ctx,
                  midX,
                  box.y + 15,
                  isMul ? `×${curVal} 神兵` : `+${formatPower(curVal)}`,
                  isMul ? '#713f12' : '#064e3b',
                  isMul ? '#fde047' : '#6ee7b7',
                  isMul ? '#facc15' : '#10b981'
                );
              } else if (room.kind === 'shield') {
                drawVectorShield(ctx, midX, box.y + box.h * 0.64, compact ? 0.82 : 0.96, nowSec);
                drawPowerPill(ctx, midX, box.y + 15, '神聖護盾', '#0c4a6e', '#7dd3fc', '#38bdf8');
              } else if (room.kind === 'curse_sub' || room.kind === 'curse_div') {
                drawVectorCurse(ctx, midX, box.y + box.h * 0.64, compact ? 0.8 : 0.95, nowSec);
                const label = room.kind === 'curse_div' ? `詛咒 ÷${curVal}` : `陷阱 -${formatPower(curVal)}`;
                drawPowerPill(ctx, midX, box.y + 15, label, '#3b0764', '#e9d5ff', '#a855f7');
              } else if (room.kind === 'barrel') {
                const barrelSprite = getSharedImage('assets/sprites/barrel_red.png');
                if (barrelSprite) {
                  const sz = compact ? 36 : 42;
                  ctx.drawImage(barrelSprite, midX - sz * 0.5, box.y + box.h * 0.64 - sz * 0.5, sz, sz);
                } else {
                  drawVectorBarrel(ctx, midX, box.y + box.h * 0.64, compact ? 0.8 : 0.95, nowSec);
                }
                drawPowerPill(ctx, midX, box.y + 15, '十字敵÷2', '#7c2d12', '#fed7aa', '#f97316');
              }

              // Key Drop Badge inside room (clean vector label!)
              if (room.grantsKey) {
                ctx.fillStyle = room.grantsKey === 'red' ? '#ef4444' : '#06b6d4';
                ctx.strokeStyle = '#0f172a';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.roundRect(box.x + 6, box.y + box.h - 23, 38, 17, 6);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#ffffff';
                ctx.font = '900 10px "Noto Sans TC", sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(room.grantsKey === 'red' ? '紅鑰' : '藍鑰', box.x + 25, box.y + box.h - 14);
              }

              // Locked / Upper-Floor Dim Overlay!
              if (room.lockColor && !st.keys[room.lockColor]) {
                ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
                ctx.beginPath();
                ctx.roundRect(box.x, box.y, box.w, box.h, 8);
                ctx.fill();

                const isRed = room.lockColor === 'red';
                drawPowerPill(
                  ctx,
                  midX,
                  box.y + box.h - 15,
                  isRed ? '需紅鑰' : '需藍鑰',
                  isRed ? '#7f1d1d' : '#164e63',
                  isRed ? '#fecaca' : '#cffafe',
                  isRed ? '#ef4444' : '#06b6d4'
                );
              } else if (!towerOpen) {
                ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
                ctx.beginPath();
                ctx.roundRect(box.x, box.y, box.w, box.h, 8);
                ctx.fill();
              } else if (blockReason === 'below') {
                // Dimmed upper floor (numbers remain legible for planning ahead!)
                ctx.fillStyle = 'rgba(2, 6, 23, 0.34)';
                ctx.beginPath();
                ctx.roundRect(box.x, box.y, box.w, box.h, 8);
                ctx.fill();
              }
            }

            ctx.restore();
          }

          // 3.8 Hero Wars Live Outcome Preview Tooltip on Hovered Accessible Room!
          if (statusRef.current === 'playing' && rt.hoveredRoomId) {
            const hBox = layout.boxes.find((b) => b.roomId === rt.hoveredRoomId);
            if (hBox) {
              const hRoom = level.towers[hBox.tIdx].rooms[hBox.rIdx];
              const isCleared = !!st.cleared[hRoom.id];
              const blockReason = getRoomBlockReason(level, st, hBox.tIdx, hBox.rIdx);
              if (!isCleared && blockReason === null) {
                const curVal = st.roomValues[hRoom.id];
                let previewText = '';
                let bg = '#064e3b';
                let fg = '#a7f3d0';
                let bd = '#34d399';
                if (hRoom.kind === 'enemy' || hRoom.kind === 'boss') {
                  if (st.power > curVal) {
                    previewText = `✓ WIN! → ${formatPower(st.power + curVal)}`;
                  } else {
                    previewText = `✗ 危！差 ${formatPower(curVal - st.power + 1)} 戰力`;
                    bg = '#7f1d1d';
                    fg = '#fecaca';
                    bd = '#f87171';
                  }
                } else if (hRoom.kind === 'add') {
                  previewText = `▲ 戰力 → ${formatPower(st.power + curVal)}`;
                } else if (hRoom.kind === 'mul') {
                  previewText = `⚡ 翻倍 → ${formatPower(st.power * curVal)}`;
                  bg = '#713f12';
                  fg = '#fef08a';
                  bd = '#facc15';
                } else if (hRoom.kind === 'shield') {
                  previewText = `🛡️ 獲得免疫護盾`;
                  bg = '#0c4a6e';
                  fg = '#bae6fd';
                  bd = '#38bdf8';
                } else if (hRoom.kind === 'curse_sub' || hRoom.kind === 'curse_div') {
                  if (st.shields > 0) {
                    previewText = `🛡️ 護盾完全抵銷！`;
                    bg = '#0c4a6e';
                    fg = '#bae6fd';
                    bd = '#38bdf8';
                  } else {
                    const after =
                      hRoom.kind === 'curse_div'
                        ? Math.max(1, Math.floor(st.power / curVal))
                        : Math.max(1, st.power - curVal);
                    previewText = `☠️ 中咒 → ${formatPower(after)}`;
                    bg = '#4c1d95';
                    fg = '#e9d5ff';
                    bd = '#c084fc';
                  }
                } else if (hRoom.kind === 'barrel') {
                  previewText = `💥 十字敵軍戰力 ÷2`;
                  bg = '#7c2d12';
                  fg = '#fed7aa';
                  bd = '#fb923c';
                }
                if (previewText) {
                  const px = Math.max(82, Math.min(CANVAS_W - 82, hBox.x + hBox.w / 2));
                  const py = Math.max(22, hBox.y - 14);
                  ctx.save();
                  ctx.font = '900 11.5px "Segoe UI", "Noto Sans TC", sans-serif';
                  const tw = Math.max(84, ctx.measureText(previewText).width + 18);
                  ctx.fillStyle = bg;
                  ctx.strokeStyle = bd;
                  ctx.lineWidth = 2.2;
                  ctx.beginPath();
                  ctx.roundRect(px - tw / 2, py - 12, tw, 23, 999);
                  ctx.fill();
                  ctx.stroke();
                  // Small downward arrow tip
                  ctx.beginPath();
                  ctx.moveTo(px - 5, py + 10);
                  ctx.lineTo(px + 5, py + 10);
                  ctx.lineTo(px, py + 16);
                  ctx.closePath();
                  ctx.fill();
                  ctx.fillStyle = fg;
                  ctx.textAlign = 'center';
                  ctx.textBaseline = 'middle';
                  ctx.fillText(previewText, px, py - 0.5);
                  ctx.restore();
                }
              }
            }
          }

          // 4. Draw Flying Defeated Enemies
          // Stage 1 Zero-Text Animated Tap Pulse on First Winnable Room!
          if (level.id === 1 && statusRef.current === 'playing' && Object.keys(st.cleared).length === 0) {
            const firstWin = layout.boxes.find((b) => {
              const rm = level.towers[b.tIdx].rooms[b.rIdx];
              if (st.cleared[rm.id]) return false;
              if (getRoomBlockReason(level, st, b.tIdx, b.rIdx) !== null) return false;
              return rm.kind === 'add' || ((rm.kind === 'enemy' || rm.kind === 'boss') && st.power > st.roomValues[rm.id]);
            });
            if (firstWin) {
              const prog = (nowSec * 1.05) % 1;
              const cx = firstWin.x + firstWin.w * 0.5;
              const cy = firstWin.y + firstWin.h * 0.55;
              ctx.save();
              ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - prog).toFixed(2)})`;
              ctx.lineWidth = 3.2;
              ctx.beginPath();
              ctx.arc(cx, cy, 12 + prog * 28, 0, Math.PI * 2);
              ctx.stroke();
              const bounceY = Math.sin(nowSec * 9) * 5;
              ctx.fillStyle = '#ffffff';
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.arc(cx, cy + bounceY, 9.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#facc15';
              ctx.beginPath();
              ctx.arc(cx, cy + bounceY, 4.2, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }
          for (const fe of rt.flyingEnemies) {
            ctx.save();
            ctx.translate(fe.x, fe.y);
            ctx.rotate(fe.rot);
            drawMiniStickman(ctx, 0, 18, {
              color: fe.color,
              scale: fe.scale * 1.15,
              isBoss: fe.scale > 1,
              airborne: true,
              timeSec: nowSec,
            });
            ctx.restore();
          }

          // 5. Draw Hero Stickman (perched, mid-leap, or bonked flying!)
          // 主角大小以最矮的樓層為上限，站進任何房間都不會頂到上一層
          const heroMaxScale = (Math.min(...layout.boxes.map((b) => b.h)) - 10) / 54;
          if (rt.heroAnim.bonkedFly) {
            const bf = rt.heroAnim.bonkedFly;
            ctx.save();
            ctx.translate(bf.x, bf.y);
            ctx.rotate(bf.rot);
            drawMiniStickman(ctx, 0, 18, {
              color: '#38bdf8',
              isHero: true,
              heroPower: st.power,
              scale: heroMaxScale * 0.9,
              airborne: true,
              timeSec: nowSec,
            });
            ctx.restore();
          } else {
            let hx = rt.heroAnim.perchX;
            let hy = rt.heroAnim.perchY;
            let heroSquashY = 1;
            if (rt.heroAnim.jumping) {
              const p = rt.heroAnim.progress;
              hx = rt.heroAnim.fromX + (rt.heroAnim.toX - rt.heroAnim.fromX) * p;
              const linearY = rt.heroAnim.fromY + (rt.heroAnim.toY - rt.heroAnim.fromY) * p;
              const arc = Math.sin(p * Math.PI) * -52;
              hy = linearY + arc;
              // Mid-air stretch!
              heroSquashY = 1 + Math.sin(p * Math.PI) * 0.16;
            } else if (rt.heroAnim.squashTimer > 0) {
              // Crisp landing squash-and-rebound spring!
              const sp = rt.heroAnim.squashTimer / 0.24; // 1 -> 0
              heroSquashY = 1 - Math.sin(sp * Math.PI) * 0.26;
            }

            // Hero Wars Power Snowball Growth & Battle Aura!
            const growthRatio = st.power / Math.max(1, level.heroStartPower);
            const heroScale = heroMaxScale * (0.88 + Math.min(0.12, Math.log10(Math.max(1, growthRatio)) * 0.05));
            if (growthRatio >= 3) {
              const highAura = growthRatio >= 15;
              const pulse = 1 + Math.sin(nowSec * 9) * 0.1;
              ctx.save();
              const auraGrad = ctx.createRadialGradient(hx, hy - 24 * heroScale, 4, hx, hy - 24 * heroScale, 34 * heroScale * pulse);
              auraGrad.addColorStop(0, highAura ? 'rgba(250, 204, 21, 0.45)' : 'rgba(56, 189, 248, 0.36)');
              auraGrad.addColorStop(0.65, highAura ? 'rgba(245, 158, 11, 0.18)' : 'rgba(56, 189, 248, 0.12)');
              auraGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
              ctx.fillStyle = auraGrad;
              ctx.beginPath();
              ctx.arc(hx, hy - 24 * heroScale, 34 * heroScale * pulse, 0, Math.PI * 2);
              ctx.fill();
              // Rising energy flames
              ctx.strokeStyle = highAura ? 'rgba(253, 224, 71, 0.72)' : 'rgba(125, 211, 252, 0.65)';
              ctx.lineWidth = 2;
              for (let i = 0; i < 3; i++) {
                const phase = (nowSec * 2.4 + i * 0.33) % 1;
                const fx = hx + Math.sin(i * 2.3 + nowSec * 5) * 14 * heroScale;
                const fy = hy - 4 - phase * 42 * heroScale;
                ctx.globalAlpha = 1 - phase;
                ctx.beginPath();
                ctx.moveTo(fx, fy);
                ctx.lineTo(fx, fy - 9);
                ctx.stroke();
              }
              ctx.restore();
            }

            drawMiniStickman(ctx, hx, hy, {
              color: st.power >= 1000 ? '#fde047' : '#38bdf8',
              scale: heroScale,
              facing: 1,
              isHero: true,
              heroPower: st.power,
              hasShield: st.shields > 0,
              slashing: rt.heroAnim.slashing,
              leaping: rt.heroAnim.jumping,
              squashY: heroSquashY,
              timeSec: nowSec,
            });

            // Hero Power Badge：起點塔與跳躍時在頭上，站進房間後移到右側空位
            const inRoom = !rt.heroAnim.jumping && Math.abs(hx - layout.heroPerchX) > 1;
            drawPowerPill(
              ctx,
              inRoom ? hx + 54 : hx,
              inRoom ? hy - 54 * heroMaxScale + 6 : hy - 54 * heroScale - 14,
              `⚡ ${formatPower(st.power)}`,
              '#f59e0b',
              '#020617',
              '#fef08a'
            );
          }

          // 5.5 Expanding Shockwave Rings & Golden Slash Arcs!
          for (const rg of rt.rings) {
            const p = rg.life / rg.maxLife;
            const alpha = Math.max(0, 1 - p);
            drawSharedParticle(ctx, 'ring', rg.x, rg.y, (8 + rg.maxR * p) * 2.2, alpha * 0.82, p * 2, true);
            if (rg.slashArc) {
              drawSharedParticle(ctx, 'flare', rg.x, rg.y, rg.maxR * 1.6, alpha * 0.78, -p * 3, true);
            }
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = rg.color;
            ctx.lineWidth = Math.max(1.5, (1 - p) * 6);
            ctx.beginPath();
            ctx.arc(rg.x, rg.y, 8 + rg.maxR * p, 0, Math.PI * 2);
            ctx.stroke();
            if (rg.slashArc) {
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = Math.max(2, (1 - p) * 7);
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.arc(rg.x - 10, rg.y + 6, rg.maxR * 0.85, -Math.PI * 0.85, -Math.PI * 0.05);
              ctx.stroke();
            }
            ctx.restore();
          }

          // 6. Manga-Style Floating Combat Callouts
          for (const ft of rt.texts) {
            const alpha = Math.max(0, 1 - ft.life / ft.maxLife);
            drawComicCallout(ctx, ft.x, ft.y, ft.text, ft.color, ft.size, alpha);
          }

          // Impact White Flash Overlay (Hit-Stop Slash Finisher!)
          if (rt.flashAlpha > 0.01) {
            ctx.fillStyle = `rgba(255, 255, 255, ${rt.flashAlpha.toFixed(2)})`;
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [level, hintRoomId, usedHint, computeLayout, onLevelClear]);

  // Pointer Mapping
  const getCanvasPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const findRoomBoxAt = (x: number, y: number): RoomBox | null => {
    for (const b of runtimeRef.current.boxes) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
    }
    return null;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getCanvasPos(e);
    const hit = findRoomBoxAt(x, y);
    runtimeRef.current.hoveredRoomId = hit ? hit.roomId : null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getCanvasPos(e);
    const hit = findRoomBoxAt(x, y);
    if (hit) handleRoomClick(hit);
  };

  const curChapter = level.chapter ?? (level.id <= 10 ? 1 : level.id <= 20 ? 2 : 3);
  const chapterLevels = TOWER_LEVELS.map((lv, idx) => ({ lv, idx })).filter(
    ({ lv }) => (lv.chapter ?? (lv.id <= 10 ? 1 : lv.id <= 20 ? 2 : 3)) === curChapter
  );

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
            <span className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-400/35">
              {challengeMode ? (
                <>
                  <Trophy className="w-3.5 h-3.5" />
                  極速連戰 {challengeMode.stageNum}/{challengeMode.totalStages}
                </>
              ) : endlessInfo ? (
                <>
                  <InfinityIcon className="w-3.5 h-3.5" />
                  無盡摩天塔 第 {endlessInfo.floor} 層（最高 {endlessInfo.bestFloor} 層）
                </>
              ) : (
                <>
                  <Swords className="w-3 h-3" />
                  STAGE <span className="font-num">{level.id}/{TOWER_LEVELS.length}</span>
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
              onClick={handleHint}
              title="精確演算最佳下一步（並自動檢測算術死鎖）"
              className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-cyan-300 border border-cyan-400/35 transition cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              提示
            </button>
          )}
          <button
            onClick={handleUndo}
            disabled={history.length === 0 && status !== 'lost'}
            title="退回上一步"
            className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 disabled:opacity-40 text-slate-100 border border-slate-700/80 transition cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            退回
          </button>
          <button
            onClick={() => {
              sound.playClick();
              resetStage(level);
            }}
            title="整關重試 (R)"
            className="p-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-100 border border-slate-700/80 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Subtitle & Hero Inventory Status Bar */}
      <div className="steam-glass w-full flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 mb-2.5 rounded-xl text-xs">
        <span className="text-slate-300">{level.subtitle}</span>
        <div className="flex items-center gap-3 shrink-0">
          <span className="inline-flex items-center gap-1 font-black text-amber-300 text-sm font-num">
            <Zap className="w-4 h-4" />
            戰力 {simState.power.toLocaleString()}
          </span>
          {simState.shields > 0 && (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/40 text-sky-300 font-bold">
              <Shield className="w-3.5 h-3.5" /> 聖盾 ×{simState.shields}
            </span>
          )}
          {simState.keys.red && (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-400/40 text-rose-300 font-bold">
              <KeyRound className="w-3.5 h-3.5" /> 紅鑰
            </span>
          )}
          {simState.keys.cyan && (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 font-bold">
              <KeyRound className="w-3.5 h-3.5" /> 藍鑰
            </span>
          )}
        </div>
      </div>

      {/* Deadlock Warning Banner */}
      {deadlockWarning && (
        <div className="steam-glass w-full mb-2.5 px-3.5 py-2 rounded-xl border-rose-400/50 text-rose-200 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{deadlockWarning}</span>
        </div>
      )}

      {/* Main Castle Panorama Canvas */}
      <div ref={stageRef} style={stageFit} className="relative w-full mx-auto aspect-[760/510] rounded-2xl overflow-hidden border border-amber-400/35 shadow-[0_24px_64px_rgba(2,5,14,0.85)] bg-slate-950">
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          className="w-full h-full block touch-none cursor-pointer"
        />

        {/* Win Overlay */}
        {status === 'won' && !challengeMode && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
            <div className="steam-glass max-w-md w-full rounded-2xl px-6 py-6 flex flex-col items-center shadow-2xl">
              <div className="font-serif-title text-[11px] tracking-[0.22em] text-violet-300 uppercase mb-1">
                TOWER CONQUERED
              </div>
              <h3 className="text-2xl font-black text-white mb-1">魔王擊破・完美通關</h3>
              <p className="inline-flex items-center gap-1 text-sm font-black text-violet-300 mb-1 font-num">
                <Zap className="w-4 h-4" />
                最終突破戰力：{simState.power.toLocaleString()}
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
              <p className="inline-flex items-center gap-1.5 text-sm text-amber-300 font-bold mb-5 font-num">
                <Coins className="w-4 h-4" />
                攻塔賞金 +{earnedCoins} 金幣 · 耗時 {elapsedSec} 秒
              </p>
              <div className="flex items-center gap-3">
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
                      endlessInfo.onNextFloor();
                    }}
                    className="steam-key flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-500 text-slate-950 font-black text-sm cursor-pointer"
                  >
                    邁向第 {endlessInfo.floor + 1} 層 <ChevronRight className="w-4 h-4" />
                  </button>
                ) : levelIndex < TOWER_LEVELS.length - 1 && onSelectLevel ? (
                  <button
                    onClick={() => {
                      sound.playClick();
                      onSelectLevel(levelIndex + 1);
                    }}
                    className="steam-key flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-400 to-amber-400 text-slate-950 font-black text-sm cursor-pointer"
                  >
                    下一座魔塔 <ChevronRight className="w-4 h-4" />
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

        {/* Lose Overlay (with 1-click Undo OR Full Reset!) */}
        {status === 'lost' && !challengeMode && (
          <div className="absolute inset-0 bg-slate-950/82 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
            <div className="steam-glass max-w-md w-full rounded-2xl px-6 py-6 flex flex-col items-center shadow-2xl">
              <div className="font-serif-title text-[11px] tracking-[0.22em] text-rose-400 uppercase mb-1">
                OUTMATCHED
              </div>
              <h3 className="text-2xl font-black text-white mb-2">戰力不足・遭轟出塔外</h3>
              <p className="text-sm text-slate-300 max-w-md leading-relaxed mb-5">{failReason}</p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={handleUndo}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-cyan-400/40 font-bold text-sm cursor-pointer transition"
                >
                  <Undo2 className="w-4 h-4" /> 悔棋退回這一步
                </button>
                <button
                  onClick={() => {
                    sound.playClick();
                    resetStage(level);
                  }}
                  className="steam-key flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 text-white font-black text-sm cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" /> 整關重試 (R)
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Single-Row Current Chapter Quick Stage Strip */}
      {!challengeMode && !endlessInfo && onSelectLevel && (
        <div className="steam-glass w-full flex items-center justify-between gap-2 mt-3 px-3 py-1.5 rounded-xl">
          <button
            disabled={levelIndex <= 0}
            onClick={() => {
              sound.playClick();
              onSelectLevel(Math.max(0, levelIndex - 1));
            }}
            className="p-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 disabled:opacity-30 text-slate-300 border border-slate-700/80 cursor-pointer transition"
            title="上一關"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <div className="flex items-center justify-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[10px] font-bold text-violet-300/85 px-1.5 font-serif-title tracking-wider shrink-0">
              CH.{curChapter}
            </span>
            {chapterLevels.map(({ lv, idx }) => (
              <button
                key={lv.id}
                onClick={() => {
                  sound.playClick();
                  onSelectLevel(idx);
                }}
                className={`w-7 h-7 rounded-lg text-[11px] font-num font-black transition cursor-pointer shrink-0 ${
                  idx === levelIndex
                    ? 'bg-violet-500 text-white shadow-[0_0_12px_rgba(139,92,246,0.6)]'
                    : 'bg-slate-900/90 text-slate-300 hover:bg-slate-800 border border-slate-700/80'
                }`}
              >
                {lv.id}
              </button>
            ))}
          </div>
          <button
            disabled={levelIndex >= TOWER_LEVELS.length - 1}
            onClick={() => {
              sound.playClick();
              onSelectLevel(Math.min(TOWER_LEVELS.length - 1, levelIndex + 1));
            }}
            className="p-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 disabled:opacity-30 text-slate-300 border border-slate-700/80 cursor-pointer transition"
            title="下一關"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
