// =============================================================================
// 倍增跑酷專用角色：放大版火柴人（大頭、有關節的四肢、9 種表情）
// 只負責畫面，不影響 runnerEngine 的碰撞、速度與難度。
// =============================================================================

import type { StickmanSkinDef } from './arcadeJuice';

export type RunnerFace =
  | 'determined'
  | 'shout'
  | 'grin'
  | 'scared'
  | 'hurt'
  | 'happy'
  | 'fever'
  | 'cheer'
  | 'angry';

export interface RunnerCharacterOpts {
  x: number; // 腳底中心
  y: number;
  scale: number;
  facing?: 1 | -1;
  color: string;
  headband?: string | null;
  headColor?: string;
  face: RunnerFace;
  timeSec: number;
  seed?: number;
  /** 身體前傾角度（弧度） */
  lean?: number;
  /** 0..1 開火後座力；undefined 表示沒有拿槍 */
  recoil?: number;
  gunColor?: string;
  sword?: boolean;
  skin?: StickmanSkinDef | null;
  /** 整體旋轉（被打飛時使用） */
  rotation?: number;
  shadow?: boolean;
}

const INK = '#0f172a';
const HIP_Y = -17;
const NECK_Y = -30;
const HEAD_Y = -40;
const HEAD_R = 10.5;

/** 角色站立時從腳底到頭頂的高度（scale = 1） */
export const RUNNER_CHAR_HEIGHT = 51;

/** 人少時每個人大一點，人多時縮小，避免整團糊在一起 */
export function squadCharacterScale(crowd: number): number {
  const k = Math.max(0, Math.min(1, (crowd - 8) / 60));
  return 1.42 - k * 0.42;
}

/** 畫面上實際畫出的人數（真正人數看隊伍上方的數字） */
export function visibleRunnerCount(crowd: number): number {
  return Math.min(54, crowd <= 12 ? crowd : Math.ceil(12 + (crowd - 12) * 0.4));
}

function drawFace(ctx: CanvasRenderingContext2D, face: RunnerFace, t: number, seed: number): void {
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  const eyeL = -2.2;
  const eyeR = 5;
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  };
  const openMouth = (cx: number, cy: number, rx: number, ry: number) => {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(cx, cy + ry * 0.42, rx * 0.6, ry * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  if (face === 'scared') {
    // 瞪大的眼睛、縮小的瞳孔、冷汗
    for (const ex of [eyeL - 0.6, eyeR + 0.4]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, HEAD_Y - 1, 3.1, 3.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex + 0.6, HEAD_Y - 0.6, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    openMouth(1.6, HEAD_Y + 6, 2.7 + Math.sin(t * 26 + seed) * 0.5, 2.4);
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.ellipse(-9.5, HEAD_Y - 6 + ((t * 14 + seed) % 5), 1.7, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (face === 'hurt') {
    ctx.beginPath();
    line(eyeL - 2.4, HEAD_Y - 3.4, eyeL + 1.6, HEAD_Y - 1);
    line(eyeL + 1.6, HEAD_Y - 1, eyeL - 2.4, HEAD_Y + 1.4);
    line(eyeR + 2.4, HEAD_Y - 3.4, eyeR - 1.6, HEAD_Y - 1);
    line(eyeR - 1.6, HEAD_Y - 1, eyeR + 2.4, HEAD_Y + 1.4);
    ctx.stroke();
    openMouth(1.4, HEAD_Y + 5.4, 3.2, 2.7);
    return;
  }
  if (face === 'happy' || face === 'cheer') {
    ctx.beginPath();
    for (const ex of [eyeL, eyeR]) {
      ctx.moveTo(ex - 2.3, HEAD_Y + 0.2);
      ctx.quadraticCurveTo(ex, HEAD_Y - 4.4, ex + 2.3, HEAD_Y + 0.2);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
    ctx.beginPath();
    ctx.arc(-5.6, HEAD_Y + 3, 1.9, 0, Math.PI * 2);
    ctx.arc(8, HEAD_Y + 3, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(-2.4, HEAD_Y + 2.8);
    ctx.lineTo(5.4, HEAD_Y + 2.8);
    ctx.quadraticCurveTo(1.5, HEAD_Y + 11, -2.4, HEAD_Y + 2.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }

  // 戰鬥表情：倒豎眉＋大眼
  const eyeCol = face === 'fever' ? '#ea580c' : INK;
  ctx.fillStyle = eyeCol;
  ctx.beginPath();
  ctx.ellipse(eyeL, HEAD_Y, 1.8, 2.5, 0, 0, Math.PI * 2);
  ctx.ellipse(eyeR, HEAD_Y, 1.8, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(eyeL + 0.6, HEAD_Y - 0.9, 0.7, 0, Math.PI * 2);
  ctx.arc(eyeR + 0.6, HEAD_Y - 0.9, 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  line(eyeL - 3, HEAD_Y - 5.2, eyeL + 2.2, HEAD_Y - 2.8);
  line(eyeR + 3, HEAD_Y - 5.2, eyeR - 2.2, HEAD_Y - 2.8);
  ctx.stroke();
  ctx.lineWidth = 1.7;

  if (face === 'shout' || face === 'fever') {
    openMouth(1.5, HEAD_Y + 5.6, 3.3, 2.7 + Math.sin(t * 13 + seed) * 0.7);
  } else if (face === 'grin') {
    ctx.beginPath();
    ctx.moveTo(-2.4, HEAD_Y + 4);
    ctx.quadraticCurveTo(2, HEAD_Y + 8.6, 6, HEAD_Y + 3.2);
    ctx.stroke();
  } else {
    // 咬牙：determined / angry
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-2.4, HEAD_Y + 3.8, 7.6, 3.6, 1.4);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    line(0.2, HEAD_Y + 3.8, 0.2, HEAD_Y + 7.4);
    line(2.8, HEAD_Y + 3.8, 2.8, HEAD_Y + 7.4);
    ctx.stroke();
  }
}

export function drawRunnerCharacter(ctx: CanvasRenderingContext2D, o: RunnerCharacterOpts): void {
  const { x, y, scale, facing = 1, color, headband = null, face, timeSec: t, seed = 0 } = o;
  if (scale < 0.12) return;
  const airborne = o.rotation !== undefined;
  const jumping = face === 'happy' || face === 'cheer';
  const detail = scale > 0.42;

  const p = t * (face === 'scared' ? 19 : 14) + seed;
  const hop = airborne ? 0 : jumping ? Math.abs(Math.sin(t * 9 + seed)) * 13 : Math.abs(Math.sin(p)) * 5;
  // 落地壓扁、騰空拉長
  const stretch = airborne ? 1 : jumping ? 0.9 + (hop / 13) * 0.2 : 0.94 + (hop / 5) * 0.12;

  ctx.save();
  ctx.translate(x, y);
  if (o.shadow !== false && !airborne) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 0, (13 - hop * 0.35) * scale, 3.6 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.translate(0, -hop * scale);
  if (airborne) {
    ctx.translate(0, -24 * scale);
    ctx.rotate(o.rotation ?? 0);
    ctx.translate(0, 24 * scale);
  }
  ctx.scale((scale * facing) / Math.sqrt(stretch), scale * stretch);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // ---- 關節計算 ----
  const leg = (phase: number): number[] => {
    let th: number;
    let knee: number;
    if (airborne) {
      th = Math.sin(t * 16 + phase) * 1.1;
      knee = 0.7;
    } else if (jumping) {
      th = (phase === 0 ? 0.55 : -0.55) * (0.4 + hop / 13);
      knee = phase === 0 ? 0.9 * (hop / 13) : 0.3;
    } else {
      th = 0.12 + Math.sin(p + phase) * 1.0;
      knee = 0.2 + Math.max(0, Math.cos(p + phase)) * 1.5;
    }
    const kx = Math.sin(th) * 9;
    const ky = HIP_Y + Math.cos(th) * 9;
    return [kx, ky, kx + Math.sin(th - knee) * 9, ky + Math.cos(th - knee) * 9];
  };
  const lean = airborne || jumping ? 0 : 0.16 + (o.lean ?? 0) * facing;
  const shX = Math.sin(lean) * 11;
  const shY = HIP_Y - Math.cos(lean) * 11;
  const arm = (a1: number, a2: number): number[] => {
    const ex = shX + Math.sin(a1) * 7.5;
    const ey = shY + Math.cos(a1) * 7.5;
    return [ex, ey, ex + Math.sin(a2) * 7.5, ey + Math.cos(a2) * 7.5];
  };
  const swing = Math.sin(p);
  let backArm: number[];
  let frontArm: number[];
  const flail = Math.sin(t * 24 + seed) * 0.45;
  if (airborne || face === 'scared') {
    backArm = arm(-2.2 + flail, -2.7 - flail);
    frontArm = arm(2.2 + flail, 2.7 - flail);
  } else if (jumping) {
    backArm = arm(-2.3, -2.9 + flail * 0.6);
    frontArm = arm(2.3, 2.9 + flail * 0.6);
  } else {
    backArm = arm(-swing * 1.15 - 0.25, -swing * 1.15 + 1.1);
    frontArm = arm(swing * 1.15 - 0.1, swing * 1.15 + 1.35);
  }
  const hasGun = o.recoil !== undefined && face !== 'scared' && !jumping && !airborne;
  if (hasGun) {
    const kick = o.recoil ?? 0;
    frontArm = arm(1.5 + kick * 0.35, 2.35 + kick * 0.5);
  } else if (o.sword && !airborne) {
    frontArm = arm(2.1 + Math.sin(t * 11) * 0.7, 2.5 + Math.sin(t * 11) * 0.9);
  }
  const backLeg = leg(Math.PI);
  const frontLeg = leg(0);

  // ---- 披風 / 圍巾（沿用更衣室造型） ----
  if (o.skin?.hasCape && detail) {
    const w = Math.sin(t * 16 + seed) * 4;
    ctx.fillStyle = o.skin.id === 'emperor' ? '#f59e0b' : '#dc2626';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(shX, shY - 1);
    ctx.quadraticCurveTo(-13, shY + 5 + w * 0.5, -21, HIP_Y + 5 + w);
    ctx.lineTo(-10, HIP_Y + 8 + w * 0.6);
    ctx.quadraticCurveTo(-4, HIP_Y, shX, shY + 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const limb = (joints: number[], ox: number, oy: number) => {
    ctx.moveTo(ox, oy);
    ctx.lineTo(joints[0], joints[1]);
    ctx.lineTo(joints[2], joints[3]);
  };
  const traceBack = () => {
    ctx.beginPath();
    limb(backLeg, 0, HIP_Y);
    limb(backArm, shX, shY);
  };
  const traceFront = () => {
    ctx.beginPath();
    ctx.moveTo(0, HIP_Y);
    ctx.lineTo(shX, shY);
    limb(frontLeg, 0, HIP_Y);
    limb(frontArm, shX, shY);
  };
  const strokeWith = (trace: () => void, col: string, w: number) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    trace();
    ctx.stroke();
  };
  strokeWith(traceBack, INK, 7.4);
  strokeWith(traceBack, color, 4.4);
  if (detail) strokeWith(traceBack, 'rgba(15, 23, 42, 0.3)', 4.4);
  strokeWith(traceFront, INK, 7.4);
  strokeWith(traceFront, color, 4.4);

  // ---- 手上的武器 ----
  if (hasGun && detail) {
    const a = 2.5 + (o.recoil ?? 0) * 0.35;
    ctx.save();
    ctx.translate(frontArm[2], frontArm[3]);
    ctx.rotate(Math.PI - a);
    ctx.fillStyle = o.gunColor ?? '#e2e8f0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.roundRect(-2.8, -12 + (o.recoil ?? 0) * 3, 5.6, 14, 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (o.sword) {
    ctx.save();
    ctx.translate(frontArm[2], frontArm[3]);
    ctx.rotate(0.5 - Math.sin(t * 11) * 0.9);
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.lineTo(-3, -25);
    ctx.lineTo(0, -31);
    ctx.lineTo(3, -25);
    ctx.lineTo(3, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(-6.5, -2, 13, 4, 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // ---- 頭（跟著身體前傾，稍微慢半拍晃動） ----
  ctx.translate(shX * 1.15, shY - NECK_Y + (airborne ? 0 : Math.cos(p * 2) * 0.9));
  ctx.rotate(lean * 0.35 + (face === 'scared' ? Math.sin(t * 30 + seed) * 0.06 : 0));

  if (headband) {
    const w = Math.sin(t * 17 + seed) * 3.6;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.8;
    ctx.beginPath();
    ctx.moveTo(-8, HEAD_Y - 4);
    ctx.quadraticCurveTo(-16, HEAD_Y - 7 + w, -23, HEAD_Y - 2 + w * 1.3);
    ctx.stroke();
    ctx.strokeStyle = headband;
    ctx.lineWidth = 3.3;
    ctx.stroke();
  }
  ctx.fillStyle = o.headColor ?? '#ffffff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, HEAD_Y, HEAD_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (detail) {
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.32)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, HEAD_Y, HEAD_R - 2.6, Math.PI * 0.55, Math.PI * 1.05);
    ctx.stroke();
  }
  if (headband) {
    ctx.strokeStyle = headband;
    ctx.lineWidth = 2.9;
    ctx.beginPath();
    ctx.arc(0, HEAD_Y, HEAD_R - 2.6, Math.PI * 1.14, Math.PI * 1.86);
    ctx.stroke();
  }
  if (o.skin?.hasScarf && detail) {
    const w = Math.sin(t * 13 + seed) * 3;
    ctx.beginPath();
    ctx.moveTo(6, NECK_Y + 1);
    ctx.lineTo(-5, NECK_Y + 1);
    ctx.quadraticCurveTo(-14, NECK_Y + 2 + w, -21, NECK_Y + 6 + w);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.4;
    ctx.stroke();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 3.8;
    ctx.stroke();
  }

  if (detail) {
    drawFace(ctx, face, t, seed);
  } else {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-2, HEAD_Y, 2.3, 0, Math.PI * 2);
    ctx.arc(5, HEAD_Y, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  if (o.skin?.hasVisor && detail && face !== 'hurt') {
    ctx.fillStyle = 'rgba(34, 211, 238, 0.88)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.roundRect(-6.5, HEAD_Y - 3.6, 16, 6, 2.6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-3.5, HEAD_Y - 2.2, 6, 1.6);
  }
  if ((o.skin?.hasCrown || o.sword) && detail) {
    const c = HEAD_Y - 8.4;
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-7, c);
    ctx.lineTo(-8, c - 9);
    ctx.lineTo(-3, c - 4.5);
    ctx.lineTo(0, c - 11);
    ctx.lineTo(3, c - 4.5);
    ctx.lineTo(8, c - 9);
    ctx.lineTo(7, c);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
