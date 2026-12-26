import React, { useEffect, useRef, useState, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  RotateCcw,
  Undo2,
  Lightbulb,
  ChevronLeft,
  ChevronRight,
  Trophy,
  Heart,
  Car,
  Clock,
  Coins,
  Infinity as InfinityIcon,
} from 'lucide-react';
import {
  PARKING_LEVELS,
  ParkingLevelDef,
  CarDef,
  CarColor,
  computeSlideMove,
  findNextWinningMove,
} from './parkingLevels';
import { sound } from './audio';
import { drawSharedParticle, getActiveSkinColors, getSharedImage, haptic, playComboChime, playSharedSfx, recordStreakLoss } from './arcadeJuice';
import { useStageFit } from './useStageFit';
import { drawCharacter, drawCharacterHead } from './stickmanCharacter';

// Cached Nano Banana Top-Down Neon Twilight City Frame
let parkingStageBgImg: HTMLImageElement | null = null;
function getParkingStageBg(): HTMLImageElement | null {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  if (!parkingStageBgImg) {
    parkingStageBgImg = new Image();
    parkingStageBgImg.src = './art/stage-bg.jpg';
  }
  return parkingStageBgImg.complete && parkingStageBgImg.naturalWidth > 0 ? parkingStageBgImg : null;
}

const STAGE_SIZE = 520;
const LOT_ORIGIN = 83;
const CELL_SIZE = 59; // 6 * 59 = 354 -> 83..437

const CAR_PALETTES: Record<CarColor, { body: string; roof: string; border: string }> = {
  red: { body: '#ef4444', roof: '#fca5a5', border: '#7f1d1d' },
  amber: { body: '#f59e0b', roof: '#fde68a', border: '#78350f' },
  sky: { body: '#0ea5e9', roof: '#bae6fd', border: '#0c4a6e' },
  emerald: { body: '#10b981', roof: '#a7f3d0', border: '#064e3b' },
  purple: { body: '#a855f7', roof: '#e9d5ff', border: '#581c87' },
  orange: { body: '#f97316', roof: '#fed7aa', border: '#7c2d12' },
  gold: { body: '#eab308', roof: '#fef08a', border: '#713f12' },
};

interface MovingCarAnim {
  car: CarDef;
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  dir: -1 | 1;
  exits: boolean;
  progress: number; // 0..1 for internal or phase-1 exit, 1..2 for highway zoom
  bouncedByPed?: boolean;
}

interface BumpBubble {
  x: number;
  y: number;
  text: string;
  life: number;
}

interface TireSmoke {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

export interface ParkingGameProps {
  levelIndex?: number;
  customLevel?: ParkingLevelDef;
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

export const ParkingGame: React.FC<ParkingGameProps> = ({
  levelIndex = 0,
  customLevel,
  endlessInfo,
  onSelectLevel,
  onBack,
  onLevelClear,
  challengeMode,
}) => {
  const level: ParkingLevelDef = customLevel ?? (PARKING_LEVELS[levelIndex] || PARKING_LEVELS[0]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stageRef, stageFit] = useStageFit(1);

  const [cars, setCars] = useState<CarDef[]>(() => structuredClone(level.cars));
  const [history, setHistory] = useState<CarDef[][]>([]);
  const [moves, setMoves] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [failReason, setFailReason] = useState('');
  const [hintMove, setHintMove] = useState<{ carId: string; dir: -1 | 1 } | null>(null);
  const [usedHint, setUsedHint] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [earnedStars, setEarnedStars] = useState(3);
  const [earnedCoins, setEarnedCoins] = useState(0);

  const animRef = useRef<{
    activeSlide: MovingCarAnim | null;
    exitingCars: MovingCarAnim[];
    recoil: { carId: string; dx: number; dy: number; t: number } | null;
    bubbles: BumpBubble[];
    smokes: TireSmoke[];
    pedAngryId: string | null;
    pedAngryTimer: number;
    shake: number;
    startTime: number;
    hoveredCarId: string | null;
    exitComboCount: number;
    exitComboTimer: number;
    maxExitCombo: number;
    pointerStart: { carId: string; x: number; y: number; halfDir: -1 | 1; triggered: boolean } | null;
  }>({
    activeSlide: null,
    exitingCars: [],
    recoil: null,
    bubbles: [],
    smokes: [],
    pedAngryId: null,
    pedAngryTimer: 0,
    shake: 0,
    startTime: performance.now(),
    hoveredCarId: null,
    exitComboCount: 0,
    exitComboTimer: 0,
    maxExitCombo: 0,
    pointerStart: null,
  });

  const carsRef = useRef<CarDef[]>(cars);
  carsRef.current = cars;
  const movesRef = useRef(moves);
  movesRef.current = moves;
  const heartsRef = useRef(hearts);
  heartsRef.current = hearts;
  const statusRef = useRef(status);
  statusRef.current = status;

  const resetLevel = useCallback((lvl: ParkingLevelDef) => {
    const fresh = structuredClone(lvl.cars);
    setCars(fresh);
    carsRef.current = fresh;
    setHistory([]);
    setMoves(0);
    movesRef.current = 0;
    setHearts(3);
    heartsRef.current = 3;
    setStatus('playing');
    statusRef.current = 'playing';
    setFailReason('');
    setHintMove(null);
    setUsedHint(false);
    setElapsedSec(0);
    animRef.current = {
      activeSlide: null,
      exitingCars: [],
      recoil: null,
      bubbles: [],
      smokes: [],
      pedAngryId: null,
      pedAngryTimer: 0,
      shake: 0,
      startTime: performance.now(),
      hoveredCarId: null,
      exitComboCount: 0,
      exitComboTimer: 0,
      maxExitCombo: 0,
      pointerStart: null,
    };
  }, []);

  useEffect(() => {
    resetLevel(level);
  }, [level, resetLevel]);

  // Compute pedestrian current cell coordinate (0..gridSize) along its side
  const getPedCellPos = useCallback((ped: ParkingLevelDef['pedestrians'][number], nowMs: number) => {
    const t = nowMs / 1000;
    const raw = (ped.phase * 2 + t * ped.speed * 0.32) % 2;
    const pingPong = raw <= 1 ? raw : 2 - raw; // 0..1
    const dir = raw <= 1 ? 1 : -1;
    return {
      cellPos: 0.35 + pingPong * (level.gridSize - 0.7),
      dir,
    };
  }, [level.gridSize]);

  // Execute a car slide attempt!
  const attemptSlide = useCallback(
    (carId: string, dir: -1 | 1) => {
      if (statusRef.current !== 'playing') return;
      if (animRef.current.activeSlide) return;

      const curCars = carsRef.current;
      const car = curCars.find((c) => c.id === carId);
      if (!car) return;

      // Key-Lock Rule: lockedCar cannot move until keyCar has exited the lot!
      if (
        level.lockPair &&
        car.id === level.lockPair.lockedCarId &&
        curCars.some((c) => c.id === level.lockPair!.keyCarId)
      ) {
        sound.playCarHonk();
        animRef.current.recoil = { carId, dx: car.axis === 'h' ? dir * 5 : 0, dy: car.axis === 'v' ? dir * 5 : 0, t: 0 };
        animRef.current.shake = 5;
        const cx = LOT_ORIGIN + (car.col + (car.axis === 'h' ? car.len / 2 : 0.5)) * CELL_SIZE;
        const cy = LOT_ORIGIN + (car.row + (car.axis === 'v' ? car.len / 2 : 0.5)) * CELL_SIZE;
        animRef.current.bubbles.push({
          x: cx,
          y: cy - 18,
          text: '🔒 請先讓 🔑 鑰匙車出庫！',
          life: 0.95,
        });
        return;
      }

      const res = computeSlideMove(level.gridSize, level.curbs, level.cones, curCars, carId, dir);
      setHintMove(null);

      if (!res.valid) {
        // Blocked immediately! Recoil & honk!
        sound.playCarHonk();
        haptic('hit');
        const dx = car.axis === 'h' ? dir * 8 : 0;
        const dy = car.axis === 'v' ? dir * 8 : 0;
        animRef.current.recoil = { carId, dx, dy, t: 0 };
        animRef.current.shake = 5;
        const cx = LOT_ORIGIN + (car.col + (car.axis === 'h' ? car.len / 2 : 0.5)) * CELL_SIZE;
        const cy = LOT_ORIGIN + (car.row + (car.axis === 'v' ? car.len / 2 : 0.5)) * CELL_SIZE;
        // Spawn tire-screech smoke puffs on sudden brake/bump!
        for (let i = 0; i < 7; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 20 + Math.random() * 44;
          animRef.current.smokes.push({
            x: cx + (Math.random() - 0.5) * 26,
            y: cy + (Math.random() - 0.5) * 26,
            vx: Math.cos(ang) * spd - dx * 2.2,
            vy: Math.sin(ang) * spd - dy * 2.2,
            r: 5 + Math.random() * 5,
            life: 0.45 + Math.random() * 0.25,
            maxLife: 0.7,
          });
        }
        animRef.current.bubbles.push({
          x: cx,
          y: cy - 18,
          text: res.blockerType === 'curb' ? '🧱 撞護欄啦！' : res.blockerType === 'cone' ? '🚧 有三角錐！' : '💢 叭叭！擋路！',
          life: 0.75,
        });
        return;
      }

      // Check if exiting right into a patrolling Smartphone Stickman Pedestrian!
      if (res.exits && level.pedestrians.length > 0) {
        const exitSide: 'left' | 'right' | 'top' | 'bottom' =
          car.axis === 'h' ? (dir === -1 ? 'left' : 'right') : dir === -1 ? 'top' : 'bottom';
        const exitLane = car.axis === 'h' ? car.row + 0.5 : car.col + 0.5;
        const nowMs = performance.now();

        for (const ped of level.pedestrians) {
          if (ped.side === exitSide) {
            const { cellPos } = getPedCellPos(ped, nowMs + 140); // slight lookahead for travel time to curb
            if (Math.abs(cellPos - exitLane) < 0.75) {
              // Pedestrian collision!!
              sound.playCarHonk();
            playSharedSfx('wood', 0.3);
              animRef.current.pedAngryId = ped.id;
              animRef.current.pedAngryTimer = 1.1;
              animRef.current.shake = 11;
              const edgeX =
                exitSide === 'left'
                  ? LOT_ORIGIN - 18
                  : exitSide === 'right'
                    ? LOT_ORIGIN + level.gridSize * CELL_SIZE + 18
                    : LOT_ORIGIN + exitLane * CELL_SIZE;
              const edgeY =
                exitSide === 'top'
                  ? LOT_ORIGIN - 18
                  : exitSide === 'bottom'
                    ? LOT_ORIGIN + level.gridSize * CELL_SIZE + 18
                    : LOT_ORIGIN + exitLane * CELL_SIZE;

              animRef.current.bubbles.push({
                x: Math.max(70, Math.min(STAGE_SIZE - 70, edgeX)),
                y: Math.max(40, Math.min(STAGE_SIZE - 40, edgeY)),
                text: '💢 喂！沒看我在滑手機嗎！',
                life: 1.15,
              });

              const nextHearts = heartsRef.current - 1;
              setHearts(nextHearts);
              heartsRef.current = nextHearts;
              setMoves((m) => m + 1);

              if (nextHearts <= 0) {
                setStatus('lost');
                statusRef.current = 'lost';
                setFailReason('連續撞到滑手機的路人火柴人 3 次，駕照當場吊銷啦！');
                sound.playFail();
                challengeMode?.onChallengeFail();
              }
              return;
            }
          }
        }
      }

      // Valid slide! Save undo snapshot & start smooth slide animation
      setHistory((prev) => [...prev, structuredClone(curCars)]);
      const nextMoves = movesRef.current + 1;
      movesRef.current = nextMoves;
      setMoves(nextMoves);
      sound.playCarZoom(res.exits);

      animRef.current.activeSlide = {
        car: structuredClone(car),
        fromR: car.row,
        fromC: car.col,
        toR: res.targetRow,
        toC: res.targetCol,
        dir,
        exits: res.exits,
        progress: 0,
      };
    },
    [level, getPedCellPos, challengeMode]
  );

  // Undo handler
  const handleUndo = () => {
    if (status !== 'playing' || history.length === 0 || animRef.current.activeSlide) return;
    sound.playClick();
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    const prevMoves = Math.max(0, movesRef.current - 1);
    movesRef.current = prevMoves;
    setMoves(prevMoves);
    setCars(prev);
    carsRef.current = prev;
    setHintMove(null);
  };

  // Real-time BFS Hint handler (respects Key-Lock & VIP Priority rules!)
  const handleHint = () => {
    if (status !== 'playing' || animRef.current.activeSlide) return;
    sound.playClick();
    setUsedHint(true);
    const { firstMove } = findNextWinningMove(
      level.gridSize,
      level.curbs,
      level.cones,
      carsRef.current,
      15000,
      {
        lockPair: level.lockPair,
        vipMaxExitRank: level.vipMaxExitRank,
        totalInitialCars: level.cars.length,
      }
    );
    if (firstMove) {
      setHintMove(firstMove);
    }
  };

  // Keyboard R retry
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') {
        sound.playClick();
        resetLevel(level);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [level, resetLevel]);

  // 60FPS Animation & Canvas Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const drawVehicle = (
      ctx: CanvasRenderingContext2D,
      car: CarDef,
      px: number,
      py: number,
      angleRad: number,
      isHinted: boolean,
      hintDir: -1 | 1 | null,
      nowSec: number,
      isRecoiling = false,
      chapter = 1
    ) => {
      const w = (car.axis === 'h' ? car.len : 1) * CELL_SIZE - 8;
      const h = (car.axis === 'v' ? car.len : 1) * CELL_SIZE - 8;
      const pal = CAR_PALETTES[car.color];

      ctx.save();
      ctx.translate(px + w / 2 + 4, py + h / 2 + 4);
      ctx.rotate(angleRad);

      // Drop shadow
      ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
      ctx.beginPath();
      ctx.roundRect(-w / 2 + 2, -h / 2 + 5, w, h, 13);
      ctx.fill();

      // Hint pulsing halo
      if (isHinted) {
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 4 + Math.sin(nowSec * 10) * 1.5;
        ctx.beginPath();
        ctx.roundRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 16);
        ctx.stroke();
      }

      // Volumetric Headlight Beams & Red Taillights (especially atmospheric in Ch.2 Dusk & Ch.3 Neon Night!)
      const beamAlpha = chapter === 3 ? 0.26 : chapter === 2 ? 0.18 : 0.11;
      const beamLen = chapter === 3 ? 52 : chapter === 2 ? 40 : 28;
      ctx.save();
      if (car.axis === 'h') {
        // Dual forward headlight cones (+X) + subtle rear brake glow (-X)
        const hlGrad = ctx.createLinearGradient(w / 2, 0, w / 2 + beamLen, 0);
        hlGrad.addColorStop(0, `rgba(254, 249, 195, ${beamAlpha})`);
        hlGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
        ctx.fillStyle = hlGrad;
        for (const ly of [-h * 0.24, h * 0.24]) {
          ctx.beginPath();
          ctx.moveTo(w / 2 - 2, ly - 4);
          ctx.lineTo(w / 2 + beamLen, ly - 15);
          ctx.lineTo(w / 2 + beamLen, ly + 15);
          ctx.lineTo(w / 2 - 2, ly + 4);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
        ctx.fillRect(-w / 2 - 1, -h * 0.3, 2.5, h * 0.18);
        ctx.fillRect(-w / 2 - 1, h * 0.12, 2.5, h * 0.18);
      } else {
        // Dual upward headlight cones (-Y) + subtle rear brake glow (+Y)
        const hlGrad = ctx.createLinearGradient(0, -h / 2, 0, -h / 2 - beamLen);
        hlGrad.addColorStop(0, `rgba(254, 249, 195, ${beamAlpha})`);
        hlGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
        ctx.fillStyle = hlGrad;
        for (const lx of [-w * 0.24, w * 0.24]) {
          ctx.beginPath();
          ctx.moveTo(lx - 4, -h / 2 + 2);
          ctx.lineTo(lx - 15, -h / 2 - beamLen);
          ctx.lineTo(lx + 15, -h / 2 - beamLen);
          ctx.lineTo(lx + 4, -h / 2 + 2);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
        ctx.fillRect(-w * 0.3, h / 2 - 1.5, w * 0.18, 2.5);
        ctx.fillRect(w * 0.12, h / 2 - 1.5, w * 0.18, 2.5);
      }
      ctx.restore();

      // Tires
      ctx.fillStyle = '#0f172a';
      if (car.axis === 'h') {
        const tireX = w / 2 - 14;
        [-tireX, tireX - 10].forEach((tx) => {
          ctx.fillRect(tx, -h / 2 - 2.5, 12, 5);
          ctx.fillRect(tx, h / 2 - 2.5, 12, 5);
        });
      } else {
        const tireY = h / 2 - 14;
        [-tireY, tireY - 10].forEach((ty) => {
          ctx.fillRect(-w / 2 - 2.5, ty, 5, 12);
          ctx.fillRect(w / 2 - 2.5, ty, 5, 12);
        });
      }

      // Main chassis: render crisp Kenney CC0 2.5D top-down vehicle sprite (with procedural fallback!)
      const isLong = car.len >= 3;
      const spriteMap: Record<string, string> = {
        red: isLong ? 'assets/vehicles/car_red_3.png' : 'assets/vehicles/car_red_1.png',
        amber: isLong ? 'assets/vehicles/car_yellow_3.png' : 'assets/vehicles/car_yellow_2.png',
        yellow: isLong ? 'assets/vehicles/car_yellow_3.png' : 'assets/vehicles/car_yellow_2.png',
        blue: isLong ? 'assets/vehicles/car_blue_3.png' : 'assets/vehicles/car_blue_1.png',
        cyan: isLong ? 'assets/vehicles/car_blue_3.png' : 'assets/vehicles/car_blue_1.png',
        green: isLong ? 'assets/vehicles/car_green_3.png' : 'assets/vehicles/car_green_1.png',
        emerald: isLong ? 'assets/vehicles/car_green_3.png' : 'assets/vehicles/car_green_1.png',
        purple: isLong ? 'assets/vehicles/car_black_3.png' : 'assets/vehicles/car_black_2.png',
        pink: isLong ? 'assets/vehicles/car_red_3.png' : 'assets/vehicles/car_red_1.png',
      };
      const carSprite = getSharedImage(spriteMap[car.color] ?? (isLong ? 'assets/vehicles/car_blue_3.png' : 'assets/vehicles/car_blue_1.png'));
      if (carSprite) {
        ctx.save();
        if (car.axis === 'h') {
          ctx.rotate(Math.PI / 2);
          ctx.drawImage(carSprite, -h / 2 - 1, -w / 2 - 1, h + 2, w + 2);
        } else {
          ctx.drawImage(carSprite, -w / 2 - 1, -h / 2 - 1, w + 2, h + 2);
        }
        ctx.restore();
      } else {
        ctx.fillStyle = pal.body;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, 12);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = pal.border;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 10);
        ctx.stroke();

        const cw = car.axis === 'h' ? w * 0.56 : w - 12;
        const ch = car.axis === 'v' ? h * 0.56 : h - 12;
        ctx.fillStyle = pal.roof;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 8);
        ctx.fill();
        ctx.stroke();
      }

      // Recoil brake-light crimson flash!
      if (isRecoiling) {
        ctx.save();
        ctx.fillStyle = '#ef4444';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 12;
        if (car.axis === 'h') {
          ctx.fillRect(-w / 2 - 1, -h * 0.34, 4, h * 0.22);
          ctx.fillRect(-w / 2 - 1, h * 0.12, 4, h * 0.22);
          ctx.fillRect(w / 2 - 3, -h * 0.34, 4, h * 0.22);
          ctx.fillRect(w / 2 - 3, h * 0.12, 4, h * 0.22);
        } else {
          ctx.fillRect(-w * 0.34, -h / 2 - 1, w * 0.22, 4);
          ctx.fillRect(w * 0.12, -h / 2 - 1, w * 0.22, 4);
          ctx.fillRect(-w * 0.34, h / 2 - 3, w * 0.22, 4);
          ctx.fillRect(w * 0.12, h / 2 - 3, w * 0.22, 4);
        }
        ctx.restore();
      }

      // Sunroof Stickman Driver Head：放大並依狀況換表情，頭永遠保持正立
      const driverLocked = Boolean(
        level.lockPair &&
          level.lockPair.lockedCarId === car.id &&
          carsRef.current.some((x) => x.id === level.lockPair!.keyCarId)
      );
      const driverLeaving = angleRad !== 0;
      const driverSliding = animRef.current.activeSlide?.car.id === car.id;
      const seed = car.id.length * 3 + car.row * 1.7 + car.col * 2.3;
      const nod = isRecoiling ? Math.sin(nowSec * 60) * 1.2 : Math.sin(nowSec * 3 + seed) * 0.5;
      ctx.save();
      ctx.rotate(-angleRad);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, 14.6, 0, Math.PI * 2);
      ctx.fill();
      drawCharacterHead(ctx, {
        x: car.axis === 'h' ? nod : 0,
        y: (car.axis === 'v' ? nod : 0) - 1,
        r: 12.4,
        role: car.isVip ? 'hero' : 'civilian',
        face: isRecoiling
          ? 'hurt'
          : driverLeaving
            ? 'happy'
            : driverSliding || isHinted
              ? 'shout'
              : driverLocked
                ? 'worried'
                : car.isVip
                  ? 'determined'
                  : 'calm',
        timeSec: nowSec,
        seed,
        front: true,
        lookX: driverLeaving || car.axis === 'v' ? 0 : Math.sin(nowSec * 0.9 + seed) * 0.8,
        lookY: car.axis === 'v' ? Math.sin(nowSec * 0.9 + seed) * 0.8 : 0,
      });
      ctx.restore();

      if (car.isVip) {
        // Golden crown on VIP driver!（皇帝造型自己就有皇冠，不重複畫）
        if (!getActiveSkinColors(nowSec).skin.hasCrown) {
          ctx.save();
          ctx.rotate(-angleRad);
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-7, -11.5);
          ctx.lineTo(-8.4, -20);
          ctx.lineTo(-3.2, -15.8);
          ctx.lineTo(0, -21.5);
          ctx.lineTo(3.2, -15.8);
          ctx.lineTo(8.4, -20);
          ctx.lineTo(7, -11.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Chapter 3 Finale Feature: VIP Emergency Red-Blue Siren Lightbar!
        if (chapter === 3) {
          const redPhase = Math.floor(nowSec * 9) % 2 === 0;
          ctx.save();
          ctx.fillStyle = redPhase ? 'rgba(239, 68, 68, 0.42)' : 'rgba(56, 189, 248, 0.42)';
          ctx.beginPath();
          ctx.arc(redPhase ? -6 : 6, -h * 0.34, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(-9, -h * 0.37, 8, 4.5);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(1, -h * 0.37, 8, 4.5);
          ctx.restore();
        }
      }

      // Key-Lock Tactical Rule Overlay (Key Emblem / Steel Chains & Padlock)
      const isKeyActive = Boolean(level.lockPair && level.lockPair.keyCarId === car.id);
      const isLockedActive = Boolean(
        level.lockPair &&
          level.lockPair.lockedCarId === car.id &&
          carsRef.current.some((x) => x.id === level.lockPair!.keyCarId)
      );
      if (isKeyActive) {
        // Pulsing Cyan-Gold Key Badge on Hood!
        ctx.save();
        const kx = car.axis === 'h' ? w * 0.28 : 0;
        const ky = car.axis === 'v' ? -h * 0.28 : 0;
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(kx, ky, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Vector golden key icon
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(kx - 2.5, ky, 3, 0, Math.PI * 2);
        ctx.moveTo(kx + 0.5, ky);
        ctx.lineTo(kx + 6, ky);
        ctx.moveTo(kx + 4, ky);
        ctx.lineTo(kx + 4, ky + 2.5);
        ctx.stroke();
        ctx.restore();
      }
      if (isLockedActive) {
        // Steel chains across chassis + golden padlock!
        ctx.save();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-w * 0.42, -h * 0.42);
        ctx.lineTo(w * 0.42, h * 0.42);
        ctx.moveTo(w * 0.42, -h * 0.42);
        ctx.lineTo(-w * 0.42, h * 0.42);
        ctx.stroke();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([5, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
        // Padlock body
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-8, -3, 16, 13, 3);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, -3, 5, Math.PI, 0);
        ctx.stroke();
        ctx.restore();
      }

      // Subtle axis arrows on bumpers
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (car.axis === 'h') {
        ctx.fillText('◂', -w / 2 + 9, 0);
        ctx.fillText('▸', w / 2 - 9, 0);
      } else {
        ctx.fillText('▴', 0, -h / 2 + 9);
        ctx.fillText('▾', 0, h / 2 - 9);
      }

      // Animated Hint Direction Vector Arrow (0 system emojis!)
      if (isHinted && hintDir) {
        const bounce = Math.sin(nowSec * 12) * 5;
        const ax = car.axis === 'h' ? hintDir * (w / 2 + 16 + bounce) : 0;
        const ay = car.axis === 'v' ? hintDir * (h / 2 + 16 + bounce) : 0;
        ctx.save();
        ctx.translate(ax, ay);
        if (car.axis === 'h') {
          ctx.rotate(hintDir === 1 ? 0 : Math.PI);
        } else {
          ctx.rotate(hintDir === 1 ? Math.PI / 2 : -Math.PI / 2);
        }
        ctx.fillStyle = '#22d3ee';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(-3, -9);
        ctx.lineTo(-3, -4);
        ctx.lineTo(-10, -4);
        ctx.lineTo(-10, 4);
        ctx.lineTo(-3, 4);
        ctx.lineTo(-3, 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    };

    const drawPedestrian = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      facing: number,
      angry: boolean,
      nowSec: number
    ) => {
      drawCharacter(ctx, {
        x,
        y,
        scale: 0.94,
        facing: facing >= 0 ? 1 : -1,
        role: 'civilian',
        color: angry ? '#f87171' : undefined,
        headColor: angry ? '#fecaca' : undefined,
        pose: angry ? 'angry' : 'phone',
        face: angry ? 'shout' : 'calm',
        item: angry ? 'none' : 'phone',
        timeSec: nowSec,
        seed: x * 0.01,
        headScale: 1.12,
      });
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - lastTs) / 1000);
      lastTs = now;
      const anim = animRef.current;

      if (statusRef.current === 'playing') {
        setElapsedSec(Math.floor((now - anim.startTime) / 1000));
      }

      if (anim.shake > 0) anim.shake = Math.max(0, anim.shake - dt * 28);
      if (anim.pedAngryTimer > 0) anim.pedAngryTimer = Math.max(0, anim.pedAngryTimer - dt);
      if (anim.exitComboTimer > 0) {
        anim.exitComboTimer = Math.max(0, anim.exitComboTimer - dt);
        if (anim.exitComboTimer === 0) anim.exitComboCount = 0;
      }

      if (anim.recoil) {
        anim.recoil.t += dt * 9;
        if (anim.recoil.t >= 1) anim.recoil = null;
      }

      for (let i = anim.bubbles.length - 1; i >= 0; i--) {
        anim.bubbles[i].life -= dt;
        anim.bubbles[i].y -= dt * 22;
        if (anim.bubbles[i].life <= 0) anim.bubbles.splice(i, 1);
      }

      for (let i = anim.smokes.length - 1; i >= 0; i--) {
        const sm = anim.smokes[i];
        sm.life -= dt;
        sm.x += sm.vx * dt;
        sm.y += sm.vy * dt;
        sm.vx *= 0.92;
        sm.vy *= 0.92;
        sm.r += dt * 15;
        if (sm.life <= 0) anim.smokes.splice(i, 1);
      }

      // Advance active sliding car
      if (anim.activeSlide) {
        const s = anim.activeSlide;
        const distCells = Math.max(1, Math.abs(s.toR - s.fromR) + Math.abs(s.toC - s.fromC));
        s.progress += (dt * 17) / distCells;
        if (s.progress >= 1) {
          // Commit state!
          if (s.exits) {
            const remaining = carsRef.current.filter((c) => c.id !== s.car.id);
            setCars(remaining);
            carsRef.current = remaining;
            s.progress = 1;
            anim.exitingCars.push(s);
            anim.activeSlide = null;
            const exitedCount = level.cars.length - remaining.length;
            // Traffic Escape / Parking Jam 3D Speed Exit Combo!
            anim.exitComboCount = anim.exitComboTimer > 0 ? Math.min(5, anim.exitComboCount + 1) : 1;
            anim.exitComboTimer = 2.6;
            anim.maxExitCombo = Math.max(anim.maxExitCombo, anim.exitComboCount);

            sound.playCoin(exitedCount + anim.exitComboCount);
            playComboChime(Math.min(12, anim.exitComboCount + 1));
            haptic(anim.exitComboCount >= 3 ? 'combo' : 'good');

            // Nitro burst dust trail at lot exit point
            const exCx = LOT_ORIGIN + (s.toC + (s.car.axis === 'h' ? s.car.len / 2 : 0.5)) * CELL_SIZE;
            const exCy = LOT_ORIGIN + (s.toR + (s.car.axis === 'v' ? s.car.len / 2 : 0.5)) * CELL_SIZE;
            for (let i = 0; i < 6 + anim.exitComboCount * 2; i++) {
              anim.smokes.push({
                x: Math.max(36, Math.min(STAGE_SIZE - 36, exCx + (Math.random() - 0.5) * 24)),
                y: Math.max(36, Math.min(STAGE_SIZE - 36, exCy + (Math.random() - 0.5) * 24)),
                vx: (Math.random() - 0.5) * 55,
                vy: (Math.random() - 0.5) * 55,
                r: 5 + Math.random() * 5,
                life: 0.42,
                maxLife: 0.42,
              });
            }
            if (anim.exitComboCount >= 2) {
              const labels = ['', '', '極速連出 ×2!', '漂移連出 ×3!', '車神連發 ×4!', '完美清空 ×5!'];
              anim.bubbles.push({
                x: Math.max(90, Math.min(STAGE_SIZE - 90, exCx)),
                y: Math.max(54, Math.min(STAGE_SIZE - 54, exCy)),
                text: labels[anim.exitComboCount],
                life: 0.95,
              });
            }

            // Key car unlock celebration!
            if (level.lockPair && s.car.id === level.lockPair.keyCarId) {
              const unlocked = remaining.find((c) => c.id === level.lockPair!.lockedCarId);
              if (unlocked) {
                anim.bubbles.push({
                  x: LOT_ORIGIN + (unlocked.col + (unlocked.axis === 'h' ? unlocked.len / 2 : 0.5)) * CELL_SIZE,
                  y: LOT_ORIGIN + (unlocked.row + (unlocked.axis === 'v' ? unlocked.len / 2 : 0.5)) * CELL_SIZE - 16,
                  text: '地鎖解除！',
                  life: 1.0,
                });
              }
            }

            // VIP Priority Failure Check!
            const exitedTotal = level.cars.length - remaining.length;
            if (
              level.vipMaxExitRank &&
              statusRef.current === 'playing' &&
              remaining.some((c) => c.isVip) &&
              exitedTotal >= level.vipMaxExitRank
            ) {
              statusRef.current = 'lost';
              setStatus('lost');
              recordStreakLoss('parking');
              haptic('fail');
              setFailReason(`👑 VIP 金車沒能在前 ${level.vipMaxExitRank} 台出庫，大老闆氣到取消預約啦！`);
              sound.playFail();
              challengeMode?.onChallengeFail();
            } else if (remaining.length === 0 && statusRef.current === 'playing') {
              statusRef.current = 'won';
              setStatus('won');
              const sec = Math.max(1, Math.round((now - anim.startTime) / 1000));
              setElapsedSec(sec);
              let stars = 3;
              if (heartsRef.current < 3 || usedHint) stars = 2;
              if (heartsRef.current === 1) stars = 1;
              const comboBonus = anim.maxExitCombo >= 2 ? anim.maxExitCombo * 8 : 0;
              const coins = stars * 40 + level.cars.length * 10 + comboBonus;
              setEarnedStars(stars);
              setEarnedCoins(coins);
              sound.playWin();
              haptic('win');
              confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
              onLevelClear(level.id, stars, coins, sec);
            } else if (
              level.moveLimit &&
              statusRef.current === 'playing' &&
              movesRef.current >= level.moveLimit &&
              remaining.length > 0
            ) {
              statusRef.current = 'lost';
              setStatus('lost');
              setFailReason(`⏱️ 已用完 ${level.moveLimit} 步上限！停車場尖峰大塞車！`);
              sound.playFail();
              challengeMode?.onChallengeFail();
            }
          } else {
            // Sudden brake tire smoke puffs on internal stop!
            const stopCx = LOT_ORIGIN + (s.toC + (s.car.axis === 'h' ? s.car.len / 2 : 0.5)) * CELL_SIZE;
            const stopCy = LOT_ORIGIN + (s.toR + (s.car.axis === 'v' ? s.car.len / 2 : 0.5)) * CELL_SIZE;
            for (let i = 0; i < 5; i++) {
              anim.smokes.push({
                x: stopCx + (Math.random() - 0.5) * 20,
                y: stopCy + (Math.random() - 0.5) * 20,
                vx: (Math.random() - 0.5) * 32,
                vy: (Math.random() - 0.5) * 32,
                r: 4.5 + Math.random() * 4,
                life: 0.36 + Math.random() * 0.16,
                maxLife: 0.52,
              });
            }
            const updated = carsRef.current.map((c) =>
              c.id === s.car.id ? { ...c, row: s.toR, col: s.toC } : c
            );
            setCars(updated);
            carsRef.current = updated;
            anim.activeSlide = null;

            // Move-Limit Failure Check on non-exit move!
            if (level.moveLimit && statusRef.current === 'playing' && movesRef.current >= level.moveLimit && updated.length > 0) {
              statusRef.current = 'lost';
              setStatus('lost');
              setFailReason(`⏱️ 已用完 ${level.moveLimit} 步上限！停車場尖峰大塞車！`);
              sound.playFail();
              challengeMode?.onChallengeFail();
            }
          }
        }
      }

      // Advance highway zoom-away cars + drift exhaust smoke
      for (let i = anim.exitingCars.length - 1; i >= 0; i--) {
        const ex = anim.exitingCars[i];
        ex.progress += dt * 2.8;
        if (Math.random() < 0.45 && ex.progress < 1.95) {
          const p = ex.progress - 1;
          const sx =
            ex.car.axis === 'h'
              ? ex.dir === -1
                ? 42
                : STAGE_SIZE - 42
              : LOT_ORIGIN + (ex.toC + 0.5) * CELL_SIZE + (ex.dir === -1 ? 1 : -1) * p * 340;
          const sy =
            ex.car.axis === 'h'
              ? LOT_ORIGIN + (ex.toR + 0.5) * CELL_SIZE + (ex.dir === -1 ? -1 : 1) * p * 340
              : ex.dir === -1
                ? 42
                : STAGE_SIZE - 42;
          anim.smokes.push({
            x: sx + (Math.random() - 0.5) * 10,
            y: sy + (Math.random() - 0.5) * 10,
            vx: (Math.random() - 0.5) * 18,
            vy: (Math.random() - 0.5) * 18,
            r: 4 + Math.random() * 3.5,
            life: 0.34,
            maxLife: 0.34,
          });
        }
        if (ex.progress >= 2.2) {
          anim.exitingCars.splice(i, 1);
        }
      }

      // Render Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = window.devicePixelRatio || 1;
          if (canvas.width !== STAGE_SIZE * dpr || canvas.height !== STAGE_SIZE * dpr) {
            canvas.width = STAGE_SIZE * dpr;
            canvas.height = STAGE_SIZE * dpr;
          }
          ctx.save();
          ctx.scale(dpr, dpr);
          if (anim.shake > 0) {
            ctx.translate((Math.random() - 0.5) * anim.shake, (Math.random() - 0.5) * anim.shake);
          }

          // 3-Chapter Parking Lot Atmosphere (Ch1 Green Community / Ch2 Sunset Rest Stop / Ch3 Midnight Neon Garage)
          const chapter = ((Math.max(1, level.id) - 1) % 30) < 10 ? 1 : ((Math.max(1, level.id) - 1) % 30) < 20 ? 2 : 3;
          const theme =
            chapter === 1
              ? {
                  asphalt: '#1e293b',
                  corner: '#15803d',
                  cornerAccent: '#22c55e',
                  dash: 'rgba(250, 204, 21, 0.5)',
                  lot: '#334155',
                  grid: 'rgba(226, 232, 240, 0.22)',
                  exit: 'rgba(52, 211, 153, 0.78)',
                }
              : chapter === 2
              ? {
                  asphalt: '#271e26',
                  corner: '#9a3412',
                  cornerAccent: '#fb923c',
                  dash: 'rgba(251, 146, 60, 0.62)',
                  lot: '#3b2f3a',
                  grid: 'rgba(254, 215, 170, 0.22)',
                  exit: 'rgba(251, 191, 36, 0.85)',
                }
              : {
                  asphalt: '#0b1120',
                  corner: '#1e1b4b',
                  cornerAccent: '#38bdf8',
                  dash: 'rgba(56, 189, 248, 0.65)',
                  lot: '#17253d',
                  grid: 'rgba(56, 189, 248, 0.24)',
                  exit: 'rgba(34, 211, 238, 0.92)',
                };

          // 1. Outer Ring Highway Asphalt + Nano Banana Neon City District Backdrop!
          ctx.fillStyle = theme.asphalt;
          ctx.fillRect(0, 0, STAGE_SIZE, STAGE_SIZE);

          const parkBg = getParkingStageBg();
          if (parkBg) {
            const sc = Math.max(STAGE_SIZE / parkBg.naturalWidth, STAGE_SIZE / parkBg.naturalHeight);
            const dw = parkBg.naturalWidth * sc;
            const dh = parkBg.naturalHeight * sc;
            ctx.save();
            ctx.globalAlpha = 0.72;
            ctx.drawImage(parkBg, (STAGE_SIZE - dw) * 0.5, (STAGE_SIZE - dh) * 0.5, dw, dh);
            ctx.fillStyle =
              chapter === 3
                ? 'rgba(8, 15, 34, 0.42)'
                : chapter === 2
                  ? 'rgba(42, 22, 26, 0.34)'
                  : 'rgba(15, 23, 42, 0.28)';
            ctx.fillRect(0, 0, STAGE_SIZE, STAGE_SIZE);
            const parkVig = ctx.createRadialGradient(
              STAGE_SIZE * 0.5,
              STAGE_SIZE * 0.5,
              STAGE_SIZE * 0.24,
              STAGE_SIZE * 0.5,
              STAGE_SIZE * 0.5,
              STAGE_SIZE * 0.74
            );
            parkVig.addColorStop(0, 'rgba(0,0,0,0)');
            parkVig.addColorStop(1, 'rgba(5,7,15,0.48)');
            ctx.fillStyle = parkVig;
            ctx.fillRect(0, 0, STAGE_SIZE, STAGE_SIZE);
            ctx.restore();
          }

          // Corner landscaping / neon pads
          [
            [0, 0],
            [STAGE_SIZE - 26, 0],
            [0, STAGE_SIZE - 26],
            [STAGE_SIZE - 26, STAGE_SIZE - 26],
          ].forEach(([gx, gy]) => {
            ctx.fillStyle = theme.corner;
            ctx.fillRect(gx, gy, 26, 26);
            ctx.fillStyle = theme.cornerAccent;
            ctx.beginPath();
            ctx.arc(gx + 13, gy + 13, 6.5, 0, Math.PI * 2);
            ctx.fill();
          });

          // Dashed highway center divider line
          ctx.strokeStyle = theme.dash;
          ctx.lineWidth = 2.5;
          ctx.setLineDash([12, 12]);
          ctx.strokeRect(41, 41, STAGE_SIZE - 82, STAGE_SIZE - 82);
          ctx.setLineDash([]);

          // 2. Inner Parking Lot Floor (subtle weathered asphalt sheen + tire scuff marks!)
          const lotPx = level.gridSize * CELL_SIZE;
          ctx.fillStyle = theme.lot;
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(LOT_ORIGIN, LOT_ORIGIN, lotPx, lotPx, 10);
          ctx.fill();
          ctx.stroke();

          // Subtle weathered asphalt tire tracks & inner shadow
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(LOT_ORIGIN + 1, LOT_ORIGIN + 1, lotPx - 2, lotPx - 2, 9);
          ctx.clip();
          const lotShade = ctx.createRadialGradient(
            LOT_ORIGIN + lotPx * 0.5,
            LOT_ORIGIN + lotPx * 0.5,
            lotPx * 0.12,
            LOT_ORIGIN + lotPx * 0.5,
            LOT_ORIGIN + lotPx * 0.5,
            lotPx * 0.72
          );
          lotShade.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
          lotShade.addColorStop(1, 'rgba(2, 6, 23, 0.28)');
          ctx.fillStyle = lotShade;
          ctx.fillRect(LOT_ORIGIN, LOT_ORIGIN, lotPx, lotPx);
          ctx.strokeStyle = 'rgba(2, 6, 23, 0.14)';
          ctx.lineWidth = 6;
          for (let ti = 0; ti < level.gridSize; ti += 2) {
            const ty = LOT_ORIGIN + (ti + 0.5) * CELL_SIZE;
            ctx.beginPath();
            ctx.moveTo(LOT_ORIGIN + 10, ty - 11);
            ctx.lineTo(LOT_ORIGIN + lotPx - 10, ty - 11);
            ctx.moveTo(LOT_ORIGIN + 10, ty + 11);
            ctx.lineTo(LOT_ORIGIN + lotPx - 10, ty + 11);
            ctx.stroke();
          }
          ctx.restore();

          // Parking stall grid lines
          ctx.strokeStyle = theme.grid;
          ctx.lineWidth = 1.8;
          for (let i = 0; i <= level.gridSize; i++) {
            const pos = LOT_ORIGIN + i * CELL_SIZE;
            ctx.beginPath();
            ctx.moveTo(pos, LOT_ORIGIN);
            ctx.lineTo(pos, LOT_ORIGIN + lotPx);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(LOT_ORIGIN, pos);
            ctx.lineTo(LOT_ORIGIN + lotPx, pos);
            ctx.stroke();
          }

          // 3. Draw Open Exit Arrows vs Concrete Yellow-Black Curb Walls!
          const drawCurbSegment = (x1: number, y1: number, x2: number, y2: number, blocked: boolean, outDir: string) => {
            if (blocked) {
              // Yellow-black hazard curb beam + red/white end bollards
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 10;
              ctx.lineCap = 'butt';
              ctx.beginPath();
              ctx.moveTo(x1, y1);
              ctx.lineTo(x2, y2);
              ctx.stroke();

              ctx.strokeStyle = chapter === 3 ? '#38bdf8' : '#facc15';
              ctx.lineWidth = 6;
              ctx.setLineDash([9, 9]);
              ctx.beginPath();
              ctx.moveTo(x1, y1);
              ctx.lineTo(x2, y2);
              ctx.stroke();
              ctx.setLineDash([]);
            } else {
              // Subtle glowing EXIT arrow painted on pavement!
              const mx = (x1 + x2) * 0.5;
              const my = (y1 + y2) * 0.5;
              ctx.fillStyle = theme.exit;
              ctx.font = '900 13px sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              const ox = outDir === 'L' ? -12 : outDir === 'R' ? 12 : 0;
              const oy = outDir === 'U' ? -12 : outDir === 'D' ? 12 : 0;
              const sym = outDir === 'L' ? '◂' : outDir === 'R' ? '▸' : outDir === 'U' ? '▴' : '▾';
              ctx.fillText(sym, mx + ox, my + oy);
            }
          };

          for (let i = 0; i < level.gridSize; i++) {
            const start = LOT_ORIGIN + i * CELL_SIZE;
            const end = start + CELL_SIZE;
            drawCurbSegment(start, LOT_ORIGIN, end, LOT_ORIGIN, level.curbs.top.includes(i), 'U');
            drawCurbSegment(start, LOT_ORIGIN + lotPx, end, LOT_ORIGIN + lotPx, level.curbs.bottom.includes(i), 'D');
            drawCurbSegment(LOT_ORIGIN, start, LOT_ORIGIN, end, level.curbs.left.includes(i), 'L');
            drawCurbSegment(LOT_ORIGIN + lotPx, start, LOT_ORIGIN + lotPx, end, level.curbs.right.includes(i), 'R');
          }

          // 4. Draw Traffic Cones inside lot (Kenney CC0 cone_straight.png with fallback!)
          const coneImg = getSharedImage('assets/sprites/cone_straight.png');
          for (const cn of level.cones) {
            const cx = LOT_ORIGIN + (cn.col + 0.5) * CELL_SIZE;
            const cy = LOT_ORIGIN + (cn.row + 0.5) * CELL_SIZE;
            if (coneImg) {
              ctx.save();
              ctx.shadowColor = 'rgba(2,6,23,0.55)';
              ctx.shadowBlur = 6;
              ctx.drawImage(coneImg, cx - 18, cy - 18, 36, 36);
              ctx.restore();
            } else {
              ctx.fillStyle = '#ea580c';
              ctx.strokeStyle = '#7c2d12';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.roundRect(cx - 15, cy - 15, 30, 30, 6);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.arc(cx, cy, 9, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#f97316';
              ctx.beginPath();
              ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          const nowSec = now / 1000;

          // 4.5 Draw Tire Smoke & Drift Dust Puffs (Kenney CC0 soft smoke sprite!)
          for (const sm of anim.smokes) {
            const alpha = Math.max(0, (sm.life / sm.maxLife) * 0.62);
            if (!drawSharedParticle(ctx, 'smoke', sm.x, sm.y, sm.r * 3.1, alpha)) {
              ctx.save();
              ctx.globalAlpha = alpha;
              ctx.fillStyle = '#e2e8f0';
              ctx.beginPath();
              ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }

          // 5. Draw Parked & Sliding Cars
          for (const c of carsRef.current) {
            if (anim.activeSlide && anim.activeSlide.car.id === c.id) continue;
            let rx = LOT_ORIGIN + c.col * CELL_SIZE;
            let ry = LOT_ORIGIN + c.row * CELL_SIZE;
            const isRecoiling = Boolean(anim.recoil && anim.recoil.carId === c.id);
            if (anim.recoil && anim.recoil.carId === c.id) {
              const wave = Math.sin(anim.recoil.t * Math.PI);
              rx += anim.recoil.dx * wave;
              ry += anim.recoil.dy * wave;
            }
            const isHinted = hintMove?.carId === c.id;
            drawVehicle(ctx, c, rx, ry, 0, isHinted, isHinted ? hintMove!.dir : null, nowSec, isRecoiling, chapter);

            // Traffic Escape One-Tap Exit Ready Chevron on Hovered Car!
            if (statusRef.current === 'playing' && anim.hoveredCarId === c.id && !anim.activeSlide) {
              const isLocked = Boolean(
                level.lockPair &&
                  level.lockPair.lockedCarId === c.id &&
                  carsRef.current.some((x) => x.id === level.lockPair!.keyCarId)
              );
              if (!isLocked) {
                const fwd = computeSlideMove(level.gridSize, level.curbs, level.cones, carsRef.current, c.id, 1);
                const bwd = computeSlideMove(level.gridSize, level.curbs, level.cones, carsRef.current, c.id, -1);
                const clearDir: -1 | 1 | null = fwd.exits ? 1 : bwd.exits ? -1 : null;
                if (clearDir !== null) {
                  const cw = (c.axis === 'h' ? c.len : 1) * CELL_SIZE;
                  const ch = (c.axis === 'v' ? c.len : 1) * CELL_SIZE;
                  const pulse = Math.sin(nowSec * 12) * 3.5;
                  const cx =
                    c.axis === 'h'
                      ? rx + (clearDir === 1 ? cw + 4 + pulse : -4 - pulse)
                      : rx + cw * 0.5;
                  const cy =
                    c.axis === 'v'
                      ? ry + (clearDir === 1 ? ch + 4 + pulse : -4 - pulse)
                      : ry + ch * 0.5;
                  ctx.save();
                  ctx.translate(cx, cy);
                  ctx.rotate(
                    c.axis === 'h'
                      ? clearDir === 1
                        ? 0
                        : Math.PI
                      : clearDir === 1
                        ? Math.PI / 2
                        : -Math.PI / 2
                  );
                  ctx.fillStyle = '#34d399';
                  ctx.strokeStyle = '#064e3b';
                  ctx.lineWidth = 2.2;
                  ctx.beginPath();
                  ctx.moveTo(8, 0);
                  ctx.lineTo(-4, -7);
                  ctx.lineTo(-1, 0);
                  ctx.lineTo(-4, 7);
                  ctx.closePath();
                  ctx.fill();
                  ctx.stroke();
                  ctx.restore();
                }
              }
            }
          }

          if (anim.activeSlide) {
            const s = anim.activeSlide;
            const r = s.fromR + (s.toR - s.fromR) * Math.min(1, s.progress);
            const c = s.fromC + (s.toC - s.fromC) * Math.min(1, s.progress);
            drawVehicle(ctx, s.car, LOT_ORIGIN + c * CELL_SIZE, LOT_ORIGIN + r * CELL_SIZE, 0, false, null, nowSec, false, chapter);
          }

          // Highway zoom-out cars!
          for (const ex of anim.exitingCars) {
            const p = ex.progress - 1; // 0..1.2
            let rx = LOT_ORIGIN + ex.toC * CELL_SIZE;
            let ry = LOT_ORIGIN + ex.toR * CELL_SIZE;
            let rot = 0;
            // Turn 90 degrees onto highway and zoom!
            if (ex.car.axis === 'h') {
              rx = ex.dir === -1 ? 14 : STAGE_SIZE - 75;
              ry += (ex.dir === -1 ? -1 : 1) * p * 340;
              rot = Math.PI / 2;
            } else {
              ry = ex.dir === -1 ? 14 : STAGE_SIZE - 75;
              rx += (ex.dir === -1 ? 1 : -1) * p * 340;
              rot = Math.PI / 2;
            }
            drawVehicle(ctx, ex.car, rx, ry, rot, false, null, nowSec, false, chapter);
          }

          // 6. Draw Smartphone Stickman Pedestrians!
          for (const ped of level.pedestrians) {
            const { cellPos, dir } = getPedCellPos(ped, now);
            let px = 0;
            let py = 0;
            if (ped.side === 'top') {
              px = LOT_ORIGIN + cellPos * CELL_SIZE;
              py = LOT_ORIGIN - 24;
            } else if (ped.side === 'bottom') {
              px = LOT_ORIGIN + cellPos * CELL_SIZE;
              py = LOT_ORIGIN + lotPx + 22;
            } else if (ped.side === 'left') {
              px = LOT_ORIGIN - 24;
              py = LOT_ORIGIN + cellPos * CELL_SIZE;
            } else {
              px = LOT_ORIGIN + lotPx + 24;
              py = LOT_ORIGIN + cellPos * CELL_SIZE;
            }
            const isAngry = anim.pedAngryId === ped.id && anim.pedAngryTimer > 0;
            // 換算成腳底位置：上方站在人行道、下方整個人留在停車格外，不擋到車
            const footY = ped.side === 'top' ? py + 12 : ped.side === 'bottom' ? py + 36 : py + 25;
            drawPedestrian(ctx, px, footY, dir, isAngry, nowSec);
          }

          // 7. Draw Comic Speech / Collision Bubbles
          for (const b of anim.bubbles) {
            ctx.save();
            const pop = 1 + Math.min(0.18, Math.max(0, (b.life - 0.65) * 0.6));
            ctx.translate(b.x, b.y);
            ctx.scale(pop, pop);
            ctx.globalAlpha = Math.min(1, b.life * 2.1);
            ctx.font = '900 13px "Noto Sans TC", sans-serif';
            const tw = ctx.measureText(b.text).width + 20;
            // Outer comic ink shadow
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.roundRect(-tw / 2 + 2, -12, tw, 27, 999);
            ctx.fill();
            // Main pill
            ctx.fillStyle = '#0f172a';
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.roundRect(-tw / 2, -14, tw, 27, 999);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fef08a';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(b.text, 0, -0.5);
            ctx.restore();
          }

          // 7.5 Live Speed Exit Combo Gauge Pill (Parking Jam 3D / Traffic Escape!)
          if (anim.exitComboCount >= 2 && anim.exitComboTimer > 0) {
            const ratio = Math.min(1, anim.exitComboTimer / 2.6);
            ctx.save();
            ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
            ctx.strokeStyle = anim.exitComboCount >= 4 ? '#f43f5e' : '#facc15';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.roundRect(STAGE_SIZE - 144, 10, 132, 32, 999);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = anim.exitComboCount >= 4 ? '#fda4af' : '#fef08a';
            ctx.font = '900 12px "Noto Sans TC", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`極速連出 ×${anim.exitComboCount}`, STAGE_SIZE - 78, 22);

            ctx.fillStyle = 'rgba(255,255,255,0.18)';
            ctx.fillRect(STAGE_SIZE - 126, 33, 96, 4);
            ctx.fillStyle = anim.exitComboCount >= 4 ? '#fb7185' : '#facc15';
            ctx.fillRect(STAGE_SIZE - 126, 33, 96 * ratio, 4);
            ctx.restore();
          }

          // 7.6 Stage 1 Zero-Text Animated Gesture Hand on first unobstructed exit car!
          if (level.id === 1 && statusRef.current === 'playing' && movesRef.current === 0 && !anim.activeSlide) {
            for (const c of carsRef.current) {
              const fwd = computeSlideMove(level.gridSize, level.curbs, level.cones, carsRef.current, c.id, 1);
              const bwd = computeSlideMove(level.gridSize, level.curbs, level.cones, carsRef.current, c.id, -1);
              const dir: -1 | 1 | null = fwd.exits ? 1 : bwd.exits ? -1 : null;
              if (dir !== null) {
                const prog = (nowSec * 0.95) % 1;
                const cx = LOT_ORIGIN + (c.col + (c.axis === 'h' ? c.len * 0.5 : 0.5)) * CELL_SIZE;
                const cy = LOT_ORIGIN + (c.row + (c.axis === 'v' ? c.len * 0.5 : 0.5)) * CELL_SIZE;
                const gx = cx + (c.axis === 'h' ? dir * prog * 48 : 0);
                const gy = cy + (c.axis === 'v' ? dir * prog * 48 : 0);
                ctx.save();
                ctx.strokeStyle = `rgba(52, 211, 153, ${(1 - prog).toFixed(2)})`;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(cx, cy, 14 + prog * 24, 0, Math.PI * 2);
                ctx.stroke();
                ctx.fillStyle = '#ffffff';
                ctx.strokeStyle = '#0f172a';
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                ctx.arc(gx, gy, 10, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#34d399';
                ctx.beginPath();
                ctx.arc(gx, gy, 4.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
                break;
              }
            }
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [level, hintMove, usedHint, getPedCellPos, onLevelClear]);

  // Pointer Controls (Swipe OR Click Front/Back half of vehicle!)
  const getStagePos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * STAGE_SIZE,
      y: ((e.clientY - rect.top) / rect.height) * STAGE_SIZE,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (status !== 'playing' || animRef.current.activeSlide) return;
    const { x, y } = getStagePos(e);
    const colFloat = (x - LOT_ORIGIN) / CELL_SIZE;
    const rowFloat = (y - LOT_ORIGIN) / CELL_SIZE;
    const col = Math.floor(colFloat);
    const row = Math.floor(rowFloat);

    const hitCar = carsRef.current.find((c) => {
      if (c.axis === 'h') {
        return row === c.row && col >= c.col && col < c.col + c.len;
      }
      return col === c.col && row >= c.row && row < c.row + c.len;
    });

    if (hitCar) {
      const center =
        hitCar.axis === 'h'
          ? hitCar.col + hitCar.len / 2
          : hitCar.row + hitCar.len / 2;
      const halfDir: -1 | 1 =
        (hitCar.axis === 'h' ? colFloat : rowFloat) >= center ? 1 : -1;
      animRef.current.pointerStart = {
        carId: hitCar.id,
        x,
        y,
        halfDir,
        triggered: false,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getStagePos(e);
    const ps = animRef.current.pointerStart;
    if (!ps) {
      // Update hovered car for one-tap exit chevron cue
      const col = Math.floor((x - LOT_ORIGIN) / CELL_SIZE);
      const row = Math.floor((y - LOT_ORIGIN) / CELL_SIZE);
      const hitCar = carsRef.current.find((c) =>
        c.axis === 'h'
          ? row === c.row && col >= c.col && col < c.col + c.len
          : col === c.col && row >= c.row && row < c.row + c.len
      );
      animRef.current.hoveredCarId = hitCar ? hitCar.id : null;
      return;
    }
    if (ps.triggered) return;
    const dx = x - ps.x;
    const dy = y - ps.y;
    const car = carsRef.current.find((c) => c.id === ps.carId);
    if (!car) return;

    if (car.axis === 'h' && Math.abs(dx) >= 14) {
      ps.triggered = true;
      attemptSlide(car.id, dx > 0 ? 1 : -1);
    } else if (car.axis === 'v' && Math.abs(dy) >= 14) {
      ps.triggered = true;
      attemptSlide(car.id, dy > 0 ? 1 : -1);
    }
  };

  const handlePointerUp = () => {
    const ps = animRef.current.pointerStart;
    animRef.current.pointerStart = null;
    if (!ps || ps.triggered) return;
    // Smart Tap-to-Go (Traffic Escape style): if either end exits cleanly, send it straight out!
    const otherDir: -1 | 1 = ps.halfDir === 1 ? -1 : 1;
    const resHalf = computeSlideMove(level.gridSize, level.curbs, level.cones, carsRef.current, ps.carId, ps.halfDir);
    const resOther = computeSlideMove(level.gridSize, level.curbs, level.cones, carsRef.current, ps.carId, otherDir);
    if (resHalf.exits) {
      attemptSlide(ps.carId, ps.halfDir);
    } else if (resOther.exits) {
      attemptSlide(ps.carId, otherDir);
    } else if (!resHalf.valid && resOther.valid) {
      attemptSlide(ps.carId, otherDir);
    } else {
      attemptSlide(ps.carId, ps.halfDir);
    }
  };

  const curChapter = level.chapter ?? (level.id <= 10 ? 1 : level.id <= 20 ? 2 : 3);
  const chapterLevels = PARKING_LEVELS.map((lv, idx) => ({ lv, idx })).filter(
    ({ lv }) => (lv.chapter ?? (lv.id <= 10 ? 1 : lv.id <= 20 ? 2 : 3)) === curChapter
  );

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col items-center px-3 py-3">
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
            <span className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-400/35">
              {challengeMode ? (
                <>
                  <Trophy className="w-3.5 h-3.5" />
                  排名連戰 {challengeMode.stageNum}/{challengeMode.totalStages}
                </>
              ) : endlessInfo ? (
                <>
                  <InfinityIcon className="w-3.5 h-3.5" />
                  無盡移車 第 {endlessInfo.floor} 層（最高 {endlessInfo.bestFloor} 層）
                </>
              ) : (
                <>
                  <Car className="w-3.5 h-3.5" />
                  STAGE <span className="font-num">{level.id}/{PARKING_LEVELS.length}</span>
                </>
              )}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-slate-300 font-num font-bold">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {level.moveLimit ? (
                <span className={level.moveLimit - moves <= 3 ? 'text-rose-400 font-black animate-pulse' : 'text-amber-300 font-extrabold'}>
                  剩餘 {Math.max(0, level.moveLimit - moves)}/{level.moveLimit} 步
                </span>
              ) : (
                <>步數 {moves} · {elapsedSec}s</>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <h2 className="text-base sm:text-lg font-black text-white tracking-tight">{level.title}</h2>
            {level.ruleBadge && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-200 border border-amber-400/40">
                {level.ruleBadge}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {!challengeMode && (
            <button
              onClick={handleHint}
              title="BFS 最佳下一步提示"
              className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-cyan-300 border border-cyan-400/35 transition cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              提示
            </button>
          )}
          <button
            onClick={handleUndo}
            disabled={history.length === 0}
            title="復原上一步"
            className="flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 disabled:opacity-40 text-slate-100 border border-slate-700/80 transition cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            復原
          </button>
          <button
            onClick={() => {
              sound.playClick();
              resetLevel(level);
            }}
            title="重新開始 (R)"
            className="p-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-100 border border-slate-700/80 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Subtitle + Remaining Cars & Safety Hearts */}
      <div className="steam-glass w-full flex items-center justify-between gap-2 px-3.5 py-1.5 mb-2.5 rounded-xl text-xs">
        <span className="text-slate-300 truncate">{level.subtitle}</span>
        <div className="flex items-center gap-3 shrink-0">
          {level.pedestrians.length > 0 && (
            <span className="flex items-center gap-0.5" title="安全駕照愛心">
              {[1, 2, 3].map((h) => (
                <Heart
                  key={h}
                  className={`w-3.5 h-3.5 ${h <= hearts ? 'text-rose-500 fill-rose-500' : 'text-slate-600'}`}
                />
              ))}
            </span>
          )}
          <span className="inline-flex items-center gap-1 font-extrabold text-sky-300 font-num">
            <Car className="w-3.5 h-3.5" />
            剩餘 {cars.length}/{level.cars.length}
          </span>
        </div>
      </div>

      {/* Square Parking Stage Canvas */}
      <div ref={stageRef} style={{ maxWidth: Math.min(490, Number(stageFit.maxWidth ?? 490)) }} className="relative w-full aspect-square rounded-2xl overflow-hidden border border-amber-400/35 shadow-[0_24px_64px_rgba(2,5,14,0.85)] bg-slate-950">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            animRef.current.hoveredCarId = null;
          }}
          className="w-full h-full block touch-none cursor-grab active:cursor-grabbing"
        />

        {/* Win Overlay */}
        {status === 'won' && !challengeMode && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
            <div className="steam-glass max-w-sm w-full rounded-2xl px-6 py-6 flex flex-col items-center shadow-2xl">
              <div className="font-serif-title text-[11px] tracking-[0.22em] text-sky-300 uppercase mb-1">
                PARKING CLEAR
              </div>
              <h3 className="text-2xl font-black text-white mb-2">停車場清空完畢</h3>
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
                +{earnedCoins} 金幣 · {moves} 步 · {elapsedSec} 秒
              </p>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    sound.playClick();
                    resetLevel(level);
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
                ) : levelIndex < PARKING_LEVELS.length - 1 && onSelectLevel ? (
                  <button
                    onClick={() => {
                      sound.playClick();
                      onSelectLevel(levelIndex + 1);
                    }}
                    className="steam-key flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-400 to-blue-500 text-slate-950 font-black text-sm cursor-pointer"
                  >
                    下一關 <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      sound.playClick();
                      onBack();
                    }}
                    className="steam-key flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-sm cursor-pointer"
                  >
                    <Trophy className="w-4 h-4" /> 返回選關領獎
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
                LICENSE REVOKED
              </div>
              <h3 className="text-2xl font-black text-white mb-2">駕照吊銷</h3>
              <p className="text-sm text-slate-300 max-w-xs leading-relaxed mb-5">{failReason}</p>
              <button
                onClick={() => {
                  sound.playClick();
                  resetLevel(level);
                }}
                className="steam-key flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-orange-500 text-white font-black text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> 重新挑戰 (R)
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Single-Row Current Chapter Quick-Select Strip (zero overflow!) */}
      {!challengeMode && !endlessInfo && onSelectLevel && (
        <div className="steam-glass w-full max-w-[490px] flex items-center gap-1.5 mt-3 px-2 py-1.5 rounded-xl">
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
          <span className="text-[10px] font-bold text-sky-300/85 px-1 font-serif-title tracking-wider shrink-0">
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
                    ? 'bg-sky-400 text-slate-950 shadow-[0_0_12px_rgba(56,189,248,0.55)]'
                    : 'bg-slate-900/90 text-slate-300 hover:bg-slate-800 border border-slate-700/80'
                }`}
              >
                {lv.id}
              </button>
            ))}
          </div>
          <button
            disabled={levelIndex >= PARKING_LEVELS.length - 1}
            onClick={() => {
              sound.playClick();
              onSelectLevel(Math.min(PARKING_LEVELS.length - 1, levelIndex + 1));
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
