// =============================================================================
// 火柴人系列共用角色：大頭、有關節的四肢、多種姿勢與表情
// 只負責畫面，不影響任何關卡、碰撞與判定。各款遊戲的這個檔案內容相同，修改時請一起更新。
// =============================================================================

import { getActiveSkinColors } from './arcadeJuice';

export type CharacterRole = 'hero' | 'hostage' | 'goblin' | 'knight' | 'demon' | 'boss' | 'civilian';

export type CharacterPose =
  | 'idle'
  | 'walk'
  | 'cheer'
  | 'panic'
  | 'plead'
  | 'aim'
  | 'slash'
  | 'guard'
  | 'hold'
  | 'pour'
  | 'work'
  | 'phone'
  | 'angry'
  | 'sit'
  | 'fly';

export type CharacterFace =
  | 'calm'
  | 'focus'
  | 'determined'
  | 'shout'
  | 'angry'
  | 'scared'
  | 'hurt'
  | 'happy'
  | 'cool'
  | 'dizzy'
  | 'burnt'
  | 'worried';

export type CharacterItem = 'none' | 'sword' | 'club' | 'rifle' | 'flask' | 'wrench' | 'phone';

export interface CharacterHeadOpts {
  x: number;
  y: number;
  r: number;
  role: CharacterRole;
  face: CharacterFace;
  timeSec: number;
  seed?: number;
  /** 眼睛看的方向，-1..1 */
  lookX?: number;
  lookY?: number;
  /** 正面臉（預設是朝右的 3/4 側臉） */
  front?: boolean;
  headbandColor?: string;
  headColor?: string;
  /** 主角是否套用更衣室造型 */
  useSkin?: boolean;
}

export interface CharacterOpts {
  x: number; // 腳底中心
  y: number;
  scale: number;
  role: CharacterRole;
  pose: CharacterPose;
  face: CharacterFace;
  timeSec: number;
  facing?: 1 | -1;
  seed?: number;
  color?: string;
  headColor?: string;
  item?: CharacterItem;
  itemColor?: string;
  /** 1..4，數字越大劍越華麗 */
  swordTier?: number;
  /** 揮砍進度 0..1 */
  swing?: number;
  /** 瞄準方向（畫面座標的弧度）與槍口高度（離腳底的像素） */
  aimAngle?: number;
  aimHeight?: number;
  recoil?: number;
  /** 頭部放大倍率 */
  headScale?: number;
  /** 身體長度倍率；小於 1 會變成更矮的 Q 版比例 */
  bodyScale?: number;
  squashY?: number;
  shadow?: boolean;
}

const INK = '#0f172a';
const HEAD_R = 10.5;

const ROLE_COLORS: Record<CharacterRole, { limb: string; head: string }> = {
  hero: { limb: '#38bdf8', head: '#ffffff' },
  hostage: { limb: '#f472b6', head: '#fff7fb' },
  goblin: { limb: '#4ade80', head: '#d9f99d' },
  knight: { limb: '#94a3b8', head: '#f1f5f9' },
  demon: { limb: '#f97316', head: '#ffedd5' },
  boss: { limb: '#ef4444', head: '#fecaca' },
  civilian: { limb: '#f8fafc', head: '#ffffff' },
};

function drawFace(ctx: CanvasRenderingContext2D, o: CharacterHeadOpts): void {
  const { face, timeSec: t, seed = 0 } = o;
  // 五官中心：3/4 側臉往前偏，正面則置中，再加上視線方向
  const cx = (o.front ? 0 : 1.5) + (o.lookX ?? 0) * 1.8;
  const cy = (o.lookY ?? 0) * 1.6;
  const eyes = [cx - 3.7, cx + 3.7];
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;

  const openMouth = (my: number, rx: number, ry: number) => {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(cx, my, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(cx, my + ry * 0.42, rx * 0.6, ry * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  const bigSmile = (w: number, h: number) => {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(cx - w, cy + 2.8);
    ctx.lineTo(cx + w, cy + 2.8);
    ctx.quadraticCurveTo(cx, cy + 2.8 + h * 2, cx - w, cy + 2.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  const blush = () => {
    ctx.fillStyle = 'rgba(251, 113, 133, 0.5)';
    ctx.beginPath();
    ctx.arc(cx - 6.4, cy + 3, 1.7, 0, Math.PI * 2);
    ctx.arc(cx + 6.4, cy + 3, 1.7, 0, Math.PI * 2);
    ctx.fill();
  };
  const sweat = () => {
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.ellipse(-9.6, -6 + ((t * 14 + seed) % 6), 1.7, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  const dotEyes = (h: number) => {
    ctx.fillStyle = INK;
    ctx.beginPath();
    for (const ex of eyes) ctx.ellipse(ex, cy, 1.8, h, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (const ex of eyes) ctx.arc(ex + 0.6, cy - 0.9, 0.7, 0, Math.PI * 2);
    ctx.fill();
  };
  // slope > 0：倒豎眉（生氣）；slope < 0：八字眉（擔心）
  const brows = (slope: number, lift = 0) => {
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(eyes[0] - 2.6, cy - 4.2 - slope - lift);
    ctx.lineTo(eyes[0] + 2.2, cy - 4.2 + slope - lift);
    ctx.moveTo(eyes[1] + 2.6, cy - 4.2 - slope - lift);
    ctx.lineTo(eyes[1] - 2.2, cy - 4.2 + slope - lift);
    ctx.stroke();
    ctx.lineWidth = 1.8;
  };

  switch (face) {
    case 'scared': {
      for (const ex of eyes) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(ex, cy - 1, 3.1, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(ex + (o.lookX ?? 0.4), cy - 0.6, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      openMouth(cy + 6, 2.7 + Math.sin(t * 26 + seed) * 0.5, 2.3);
      sweat();
      return;
    }
    case 'hurt': {
      ctx.beginPath();
      ctx.moveTo(eyes[0] - 2.2, cy - 2.6);
      ctx.lineTo(eyes[0] + 1.8, cy - 0.4);
      ctx.lineTo(eyes[0] - 2.2, cy + 1.8);
      ctx.moveTo(eyes[1] + 2.2, cy - 2.6);
      ctx.lineTo(eyes[1] - 1.8, cy - 0.4);
      ctx.lineTo(eyes[1] + 2.2, cy + 1.8);
      ctx.stroke();
      openMouth(cy + 5.6, 3.1, 2.5);
      return;
    }
    case 'dizzy': {
      ctx.lineWidth = 1.3;
      for (const ex of eyes) {
        ctx.beginPath();
        for (let i = 0; i <= 16; i++) {
          const a = i * 0.75 + t * 9;
          const r = 0.4 + i * 0.18;
          const px = ex + Math.cos(a) * r;
          const py = cy - 0.8 + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - 3.4, cy + 5.4);
      ctx.quadraticCurveTo(cx - 1.7, cy + 3.4, cx, cy + 5.4);
      ctx.quadraticCurveTo(cx + 1.7, cy + 7.4, cx + 3.4, cy + 5.4);
      ctx.stroke();
      return;
    }
    case 'burnt': {
      // 焦黑臉上眨眼的白眼睛
      const open = (t + seed) % 1.6 > 0.18 ? 3 : 0.5;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      for (const ex of eyes) ctx.ellipse(ex, cy - 0.6, 2.7, open, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      if (open > 1) {
        ctx.beginPath();
        for (const ex of eyes) ctx.arc(ex, cy - 0.4, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#e4e4e7';
      ctx.beginPath();
      ctx.moveTo(cx - 2.6, cy + 6);
      ctx.quadraticCurveTo(cx, cy + 3.8, cx + 2.6, cy + 6);
      ctx.stroke();
      return;
    }
    case 'happy': {
      ctx.beginPath();
      for (const ex of eyes) {
        ctx.moveTo(ex - 2.3, cy + 0.2);
        ctx.quadraticCurveTo(ex, cy - 4.4, ex + 2.3, cy + 0.2);
      }
      ctx.stroke();
      blush();
      bigSmile(3.9, 4);
      return;
    }
    case 'cool': {
      ctx.fillStyle = '#09090b';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(cx - 8, cy - 3.6, 7.2, 5.4, 1.6);
      ctx.roundRect(cx + 0.8, cy - 3.6, 7.2, 5.4, 1.6);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(cx - 1.4, cy - 2.6, 2.8, 1.5);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.moveTo(cx - 6.4, cy + 0.6);
      ctx.lineTo(cx - 3.6, cy - 2.4);
      ctx.moveTo(cx + 2.4, cy + 0.6);
      ctx.lineTo(cx + 5.2, cy - 2.4);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - 3, cy + 5);
      ctx.quadraticCurveTo(cx + 1.5, cy + 8.4, cx + 4.6, cy + 3.8);
      ctx.stroke();
      return;
    }
    case 'focus': {
      // 閉一隻眼瞄準
      ctx.beginPath();
      ctx.moveTo(eyes[0] - 2.2, cy - 0.2);
      ctx.lineTo(eyes[0] + 2.2, cy + 0.4);
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(eyes[1], cy, 1.9, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(eyes[1] + 0.6, cy - 0.9, 0.7, 0, Math.PI * 2);
      ctx.fill();
      brows(1.1);
      ctx.beginPath();
      ctx.moveTo(cx - 1.6, cy + 5.2);
      ctx.lineTo(cx + 2.8, cy + 4.6);
      ctx.stroke();
      return;
    }
    case 'worried': {
      dotEyes(2.4);
      brows(-1.1, 0.8);
      ctx.beginPath();
      ctx.moveTo(cx - 3, cy + 6);
      ctx.quadraticCurveTo(cx, cy + 3.2, cx + 3, cy + 6);
      ctx.stroke();
      sweat();
      return;
    }
    case 'calm': {
      const blink = (t * 0.8 + seed * 0.37) % 2.6 < 0.09;
      dotEyes(blink ? 0.5 : 2.6);
      ctx.beginPath();
      ctx.moveTo(cx - 3, cy + 4);
      ctx.quadraticCurveTo(cx, cy + 7.4, cx + 3, cy + 4);
      ctx.stroke();
      return;
    }
    default: {
      dotEyes(2.4);
      brows(1.2);
      if (face === 'shout') {
        openMouth(cy + 5.6, 3.3, 2.6 + Math.sin(t * 13 + seed) * 0.6);
        return;
      }
      if (face === 'determined') {
        ctx.beginPath();
        ctx.moveTo(cx - 2.8, cy + 4.2);
        ctx.quadraticCurveTo(cx + 1, cy + 7.6, cx + 4, cy + 3.6);
        ctx.stroke();
        return;
      }
      // angry：咬牙
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(cx - 3.8, cy + 3.6, 7.6, 3.6, 1.4);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 1.2, cy + 3.6);
      ctx.lineTo(cx - 1.2, cy + 7.2);
      ctx.moveTo(cx + 1.4, cy + 3.6);
      ctx.lineTo(cx + 1.4, cy + 7.2);
      ctx.stroke();
    }
  }
}

/** 只畫頭（砲台駕駛、汽車駕駛也用這個），x、y 是頭的中心 */
export function drawCharacterHead(ctx: CanvasRenderingContext2D, o: CharacterHeadOpts): void {
  const { role, face, timeSec: t, seed = 0 } = o;
  const burnt = face === 'burnt';
  const skinInfo = role === 'hero' && o.useSkin !== false ? getActiveSkinColors(t) : null;
  const skin = burnt ? null : (skinInfo?.skin ?? null);
  const band = burnt ? undefined : (o.headbandColor ?? (role === 'hero' ? (skinInfo?.headbandColor ?? '#fbbf24') : undefined));

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.r / HEAD_R, o.r / HEAD_R);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (band) {
    const w = Math.sin(t * 9 + seed) * 2.6;
    ctx.beginPath();
    ctx.moveTo(-8, -4);
    ctx.quadraticCurveTo(-15, -7 + w, -21, -2 + w * 1.3);
    ctx.moveTo(-8, -3);
    ctx.quadraticCurveTo(-13, -1 + w, -18, 4 + w);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.4;
    ctx.stroke();
    ctx.strokeStyle = band;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  if (role === 'demon' || role === 'boss' || role === 'goblin') {
    // 角或尖耳朵畫在頭後面
    ctx.fillStyle = role === 'boss' ? '#7f1d1d' : role === 'demon' ? '#7c2d12' : (o.headColor ?? ROLE_COLORS.goblin.head);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      if (role === 'goblin') {
        ctx.moveTo(s * 8.5, -4);
        ctx.quadraticCurveTo(s * 15, -8, s * 18, -5 + Math.sin(t * 5 + seed) * 1.2);
        ctx.quadraticCurveTo(s * 14, 1, s * 9, 3);
      } else {
        const h = role === 'boss' ? 19 : 16;
        ctx.moveTo(s * 9, -5);
        ctx.quadraticCurveTo(s * 13.5, -10, s * 11, -h);
        ctx.quadraticCurveTo(s * 6.5, -13, s * 4, -9);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.fillStyle = burnt ? '#3f3f46' : (o.headColor ?? ROLE_COLORS[role].head);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, HEAD_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.28)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, HEAD_R - 2.6, Math.PI * 0.35, Math.PI * 1.02);
  ctx.stroke();

  if (band) {
    ctx.strokeStyle = band;
    ctx.lineWidth = 2.9;
    ctx.beginPath();
    ctx.arc(0, 0, HEAD_R - 2.6, Math.PI * 1.14, Math.PI * 1.86);
    ctx.stroke();
  }

  drawFace(ctx, o);

  if (role === 'knight' && !burnt) {
    // 頭盔蓋住上半部，留出臉
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, HEAD_R + 0.8, Math.PI * 1.04, Math.PI * 1.96);
    ctx.quadraticCurveTo(0, -8, -HEAD_R - 0.4, -1.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const w = Math.sin(t * 6 + seed) * 1.6;
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(1, -10.5);
    ctx.quadraticCurveTo(-3, -19, -12, -15 + w);
    ctx.quadraticCurveTo(-7, -12, -4, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  if (role === 'hostage' && !burnt) {
    ctx.fillStyle = '#ec4899';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-3, -10);
      ctx.quadraticCurveTo(-3 + s * 5, -18, -3 + s * 9, -14);
      ctx.quadraticCurveTo(-3 + s * 10, -8, -3, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.arc(-3, -10.4, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  if (skin?.hasVisor && face !== 'hurt' && face !== 'dizzy') {
    const cx = o.front ? 0 : 1.5;
    ctx.fillStyle = 'rgba(34, 211, 238, 0.88)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.roundRect(cx - 8, -3.6, 16, 6, 2.6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 5, -2.2, 6, 1.6);
  }
  if (skin?.hasCrown || role === 'boss') {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-6, -8.8);
    ctx.lineTo(-7, -17);
    ctx.lineTo(-2.8, -13);
    ctx.lineTo(0, -18.5);
    ctx.lineTo(2.8, -13);
    ctx.lineTo(7, -17);
    ctx.lineTo(6, -8.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  if (face === 'dizzy') {
    // 頭上繞圈的小星星
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 13;
      const sy = -13 + Math.sin(a) * 3.4;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const rr = k % 2 === 0 ? 3.4 : 1.5;
        const b = (k * Math.PI) / 5 - Math.PI / 2;
        ctx.lineTo(sx + Math.cos(b) * rr, sy + Math.sin(b) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  if (burnt) {
    ctx.fillStyle = 'rgba(161, 161, 170, 0.5)';
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.7 + i * 0.33) % 1;
      ctx.globalAlpha = 1 - p;
      ctx.beginPath();
      ctx.arc(Math.sin(i * 2 + t * 2) * 5, -11 - p * 18, 2.4 + p * 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawItem(ctx: CanvasRenderingContext2D, o: CharacterOpts, item: CharacterItem): void {
  const t = o.timeSec;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  if (item === 'sword') {
    const tier = o.swordTier ?? 1;
    const len = 21 + tier * 2.5;
    const w = 2.4 + tier * 0.35;
    if (tier >= 3) {
      ctx.strokeStyle = tier >= 4 ? 'rgba(250, 204, 21, 0.38)' : 'rgba(56, 189, 248, 0.34)';
      ctx.lineWidth = 9 + Math.sin(t * 9) * 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(0, -len);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
    }
    ctx.fillStyle = tier >= 4 ? '#fef08a' : tier === 3 ? '#7dd3fc' : tier === 2 ? '#fde68a' : '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(-w, 0);
    ctx.lineTo(-w, -len);
    ctx.lineTo(0, -len - 6);
    ctx.lineTo(w, -len);
    ctx.lineTo(w, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(-6.2, -2, 12.4, 3.8, 1.8);
    ctx.fill();
    ctx.stroke();
  } else if (item === 'club') {
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.moveTo(-2, 3);
    ctx.lineTo(-4.6, -16);
    ctx.quadraticCurveTo(0, -23, 4.6, -16);
    ctx.lineTo(2, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde68a';
    for (const [px, py] of [
      [-1.6, -15],
      [2, -11.5],
      [-1.4, -8],
    ]) {
      ctx.beginPath();
      ctx.arc(px, py, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (item === 'flask') {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.beginPath();
    ctx.moveTo(-2.2, -13);
    ctx.lineTo(-2.2, -8);
    ctx.lineTo(-7, 1.5);
    ctx.quadraticCurveTo(-7, 4, -4.5, 4);
    ctx.lineTo(4.5, 4);
    ctx.quadraticCurveTo(7, 4, 7, 1.5);
    ctx.lineTo(2.2, -8);
    ctx.lineTo(2.2, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = o.itemColor ?? '#a855f7';
    ctx.beginPath();
    ctx.moveTo(-4.3, -2.4);
    ctx.lineTo(4.3, -2.4);
    ctx.lineTo(5.9, 1.6);
    ctx.quadraticCurveTo(5.6, 2.9, 4.2, 2.9);
    ctx.lineTo(-4.2, 2.9);
    ctx.quadraticCurveTo(-5.6, 2.9, -5.9, 1.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 2; i++) {
      const p = (t * 0.9 + i * 0.5) % 1;
      ctx.globalAlpha = 1 - p;
      ctx.beginPath();
      ctx.arc(-1.5 + i * 3, 1 - p * 16, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (item === 'wrench') {
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.roundRect(-1.9, -14, 3.8, 18, 1.6);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -17, 5.6, -Math.PI * 0.28, Math.PI * 1.28);
    ctx.lineTo(-1.8, -17);
    ctx.lineTo(1.8, -17);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (item === 'phone') {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.beginPath();
    ctx.arc(0, -4, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(-3, -9, 6, 10, 1.6);
    ctx.fill();
    ctx.stroke();
  }
}

export function drawCharacter(ctx: CanvasRenderingContext2D, o: CharacterOpts): void {
  const { x, y, scale, role, pose, face, timeSec: t, facing = 1, seed = 0 } = o;
  if (scale < 0.1) return;
  const burnt = face === 'burnt';
  const skinInfo = role === 'hero' ? getActiveSkinColors(t) : null;
  const skin = burnt ? null : (skinInfo?.skin ?? null);
  const baseColor = o.color ?? ROLE_COLORS[role].limb;
  const color = burnt
    ? '#3f3f46'
    : skinInfo && skinInfo.skin.id !== 'classic'
      ? skinInfo.limbColor
      : baseColor;
  const hs = o.headScale ?? 1;
  const b = o.bodyScale ?? 1;
  const squash = o.squashY ?? 1;
  const swing = Math.max(0, Math.min(1, o.swing ?? 0));

  // ---- 整體律動 ----
  const beat = t * 4.2 + seed;
  const step = t * 11 + seed;
  let hop = 0;
  let stretch = 1;
  let shakeX = 0;
  let hipDrop = 0;
  let lean = 0.05;
  if (pose === 'cheer') {
    hop = Math.abs(Math.sin(t * 8 + seed)) * 11;
    stretch = 0.9 + (hop / 11) * 0.2;
  } else if (pose === 'walk') {
    hop = Math.abs(Math.sin(step)) * 3;
    lean = 0.14;
  } else if (pose === 'phone') {
    hop = Math.abs(Math.sin(t * 8 + seed)) * 1.8;
    lean = 0.16;
  } else if (pose === 'panic') {
    shakeX = Math.sin(t * 34 + seed) * 1.1;
    hop = Math.abs(Math.sin(t * 15 + seed)) * 3;
    lean = -0.08;
  } else if (pose === 'angry') {
    hop = Math.abs(Math.sin(t * 13 + seed)) * 6;
  } else if (pose === 'plead') {
    hop = Math.max(0, Math.sin(t * 6 + seed)) * 3.5;
    lean = Math.sin(t * 6 + seed) * 0.1;
  } else if (pose === 'slash') {
    lean = -0.18 + swing * 0.62;
  } else if (pose === 'aim') {
    lean = -(o.recoil ?? 0) * 0.3;
    hipDrop = 1.6;
  } else if (pose === 'work' || pose === 'guard' || pose === 'idle' || pose === 'hold' || pose === 'pour') {
    hipDrop = 0.5 + Math.sin(beat) * 0.5;
    lean = 0.05 + Math.sin(beat * 0.5) * 0.035;
  }

  ctx.save();
  ctx.translate(x, y);
  if (o.shadow !== false && pose !== 'fly') {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(6, 13 - hop * 0.4) * scale, 3.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const sy = squash * stretch;
  ctx.translate(shakeX * scale, -hop * scale);
  ctx.scale((scale * facing) / Math.sqrt(Math.max(0.6, sy)), scale * sy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // ---- 關節 ----
  const legLen = 9 * b;
  const armLen = 8.2 * (0.45 + 0.55 * b);
  const hipY = pose === 'sit' ? -5 : (-17 + hipDrop) * b;
  const shX = Math.sin(lean) * 11 * b;
  const shY = hipY - Math.cos(lean) * 11 * b;

  // 兩段骨頭的反向關節：bend 決定膝蓋／手肘彎的方向
  const reach = (ox: number, oy: number, tx: number, ty: number, len: number, bend: number): number[] => {
    const dx = tx - ox;
    const dy = ty - oy;
    const d = Math.max(0.01, Math.min(len * 1.98, Math.hypot(dx, dy)));
    const a = Math.atan2(dy, dx);
    const off = Math.acos(Math.min(1, d / (2 * len))) * bend;
    return [
      ox + Math.cos(a + off) * len,
      oy + Math.sin(a + off) * len,
      ox + Math.cos(a) * d,
      oy + Math.sin(a) * d,
    ];
  };
  const leg = (fx: number, fy: number) => reach(0, hipY, fx, fy, legLen, -1);
  const swingLeg = (phase: number, th0: number, bendAmt: number): number[] => {
    const th = 0.1 + Math.sin(phase) * th0;
    const knee = 0.15 + Math.max(0, Math.cos(phase)) * bendAmt;
    const kx = Math.sin(th) * legLen;
    const ky = hipY + Math.cos(th) * legLen;
    return [kx, ky, kx + Math.sin(th - knee) * legLen, ky + Math.cos(th - knee) * legLen];
  };
  // 手臂角度：0 朝下，π/2 朝前，π 朝上
  const arm = (a1: number, a2: number): number[] => {
    const ex = shX + Math.sin(a1) * armLen;
    const ey = shY + Math.cos(a1) * armLen;
    return [ex, ey, ex + Math.sin(a2) * armLen, ey + Math.cos(a2) * armLen];
  };

  // 舉手：手掌落在頭的兩側，不會被大頭整個遮住
  const raise = (side: 1 | -1, out: number, up: number): number[] =>
    reach(shX, shY, shX + side * (HEAD_R * hs + out), shY - up, 9.6 * (0.45 + 0.55 * b) + hs, side === 1 ? 1 : -1);

  let backLeg = leg(-6.2 * b, 0);
  let frontLeg = leg(6.2 * b, 0);
  let backArm = arm(-0.5 + Math.sin(beat) * 0.06, 0.1);
  let frontArm = arm(0.5 - Math.sin(beat) * 0.06, 0.9);
  let itemRot = 0.35;
  const flail = Math.sin(t * 22 + seed) * 0.45;
  let localAim = 0;
  let gunX = 0;
  let gunY = 0;

  switch (pose) {
    case 'walk':
      backLeg = swingLeg(step + Math.PI, 0.85, 1.2);
      frontLeg = swingLeg(step, 0.85, 1.2);
      backArm = arm(-Math.sin(step) * 0.9 - 0.2, -Math.sin(step) * 0.9 + 0.9);
      frontArm = arm(Math.sin(step) * 0.9 - 0.1, Math.sin(step) * 0.9 + 1.1);
      break;
    case 'phone':
      backLeg = swingLeg(t * 8 + seed + Math.PI, 0.6, 0.9);
      frontLeg = swingLeg(t * 8 + seed, 0.6, 0.9);
      backArm = arm(-0.4 + Math.sin(t * 8 + seed) * 0.4, 0.2);
      frontArm = arm(0.7, 2.1);
      itemRot = 0.2;
      break;
    case 'cheer': {
      const k = hop / 11;
      backLeg = leg(-5 - k * 3, k * -3);
      frontLeg = leg(5 + k * 4, k * -5);
      backArm = raise(-1, 5, 9 + flail * 7);
      frontArm = raise(1, 5, 9 - flail * 7);
      itemRot = 0.1 + flail * 0.4;
      break;
    }
    case 'panic':
      backLeg = leg(-6, 0);
      frontLeg = leg(6, 0);
      // 雙手抱頭
      backArm = raise(-1, 1.6, 9 + flail);
      frontArm = raise(1, 1.6, 9 - flail);
      break;
    case 'plead':
      backArm = raise(-1, 4.5, 6 + flail * 9);
      frontArm = raise(1, 4.5, 6 - flail * 9);
      break;
    case 'angry':
      backArm = raise(-1, 4.5, 8 + flail * 5);
      frontArm = raise(1, 4.5, 8 + flail * 5);
      break;
    case 'guard':
      backArm = arm(-0.9, 0.5);
      frontArm = arm(0.95 + Math.sin(beat) * 0.1, 1.9 + Math.sin(beat) * 0.12);
      itemRot = 0.3 + Math.sin(beat) * 0.12;
      break;
    case 'slash': {
      // 由頭後方往前下方揮
      const a = 3.7 - swing * 2.7;
      frontArm = arm(a, a + 0.25);
      backArm = arm(-0.9 - swing * 0.5, -0.3);
      backLeg = leg(-8, 0);
      frontLeg = leg(5 + swing * 4, 0);
      itemRot = -0.9 + swing * 2.9;
      break;
    }
    case 'aim': {
      const aim = o.aimAngle ?? 0;
      localAim = facing === 1 ? aim : Math.PI - aim;
      const kick = (o.recoil ?? 0) * 4;
      gunX = -Math.cos(localAim) * kick;
      gunY = -(o.aimHeight ?? 28) / scale / sy - Math.sin(localAim) * kick;
      const cx = Math.cos(localAim);
      const sn = Math.sin(localAim);
      frontArm = reach(shX, shY, gunX + cx * 13, gunY + sn * 13 + 2, armLen, 1);
      backArm = reach(shX, shY, gunX + cx * 5, gunY + sn * 5 + 3, armLen, 1);
      backLeg = leg(-7.5, 0);
      frontLeg = leg(7, 0);
      break;
    }
    case 'hold':
      frontArm = arm(1.35, 2.3 + Math.sin(beat) * 0.12);
      itemRot = 0.12 + Math.sin(beat) * 0.12;
      break;
    case 'pour':
      frontArm = arm(1.25, 1.75);
      backArm = arm(0.8, 1.5);
      itemRot = 1.5 + Math.sin(t * 7) * 0.2;
      break;
    case 'work': {
      const crank = Math.sin(t * 6 + seed);
      frontArm = arm(1.5 + crank * 0.35, 2 + crank * 0.6);
      backArm = arm(-0.7, 0.9);
      itemRot = 0.7 + crank * 0.8;
      break;
    }
    case 'sit':
      backLeg = [6 * b, -8 * b, 11 * b, -1];
      frontLeg = [8 * b, -4, 15 * b, -1];
      backArm = arm(-0.7, -0.4);
      frontArm = arm(0.6, 0.2);
      break;
    case 'fly':
      backLeg = swingLeg(t * 15 + Math.PI, 1.1, 0.8);
      frontLeg = swingLeg(t * 15, 1.1, 0.8);
      backArm = raise(-1, 5, 4 + flail * 14);
      frontArm = raise(1, 5, 4 - flail * 14);
      break;
    default:
      break;
  }

  // ---- 披風 ----
  const capeColor = role === 'boss' ? '#7f1d1d' : skin?.hasCape ? (skin.id === 'emperor' ? '#f59e0b' : '#dc2626') : null;
  if (capeColor && !burnt) {
    const w = Math.sin(t * (pose === 'walk' ? 15 : 6) + seed) * 3;
    ctx.fillStyle = capeColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(shX + 2, shY - 1);
    ctx.quadraticCurveTo(shX - 11, shY + 5 * b, shX - 16, hipY + 11 * b + w);
    ctx.lineTo(shX - 4, hipY + 13 * b + w * 0.6);
    ctx.quadraticCurveTo(shX - 2, hipY, shX + 2, shY + 5 * b);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  if (role === 'demon' && pose !== 'fly') {
    // 惡魔尾巴
    const w = Math.sin(t * 5 + seed) * 3;
    ctx.beginPath();
    ctx.moveTo(-1, hipY);
    ctx.quadraticCurveTo(-11, hipY + 7 * b, -14, hipY - 3 + w);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.6;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  // ---- 四肢 ----
  const limb = (j: number[], ox: number, oy: number) => {
    ctx.moveTo(ox, oy);
    ctx.lineTo(j[0], j[1]);
    ctx.lineTo(j[2], j[3]);
  };
  const traceBack = () => {
    ctx.beginPath();
    limb(backLeg, 0, hipY);
    limb(backArm, shX, shY);
  };
  const traceFront = () => {
    ctx.beginPath();
    ctx.moveTo(0, hipY);
    ctx.lineTo(shX, shY);
    limb(frontLeg, 0, hipY);
  };
  const traceFrontArm = () => {
    ctx.beginPath();
    limb(frontArm, shX, shY);
  };
  const strokeWith = (trace: () => void, col: string, w: number) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    trace();
    ctx.stroke();
  };
  const outerW = 7.4;
  const innerW = 4.4;
  strokeWith(traceBack, INK, outerW);
  strokeWith(traceBack, color, innerW);
  strokeWith(traceBack, 'rgba(15, 23, 42, 0.3)', innerW);
  strokeWith(traceFront, INK, outerW);
  strokeWith(traceFront, color, innerW);

  // ---- 頭 ----
  const headR = HEAD_R * hs;
  const headX = shX * 1.12 + (pose === 'aim' ? -1.5 : 0);
  const headY = shY - 1.5 - headR + (pose === 'idle' || pose === 'hold' ? Math.sin(beat - 0.7) * 0.6 : 0);
  const paintHead = () => {
    ctx.save();
    ctx.translate(headX, headY + headR);
    let tilt = lean * 0.4;
    if (face === 'dizzy') tilt += Math.sin(t * 5 + seed) * 0.16;
    if (pose === 'phone') tilt += 0.2;
    if (pose === 'cheer') tilt += Math.sin(t * 8 + seed) * 0.1;
    if (pose === 'panic' || pose === 'plead') tilt += Math.sin(t * 20 + seed) * 0.05;
    ctx.rotate(tilt);
    drawCharacterHead(ctx, {
      x: 0,
      y: -headR,
      r: headR,
      role,
      face,
      timeSec: t,
      seed,
      headColor: o.headColor,
      lookY: pose === 'phone' ? 0.8 : 0,
    });
    ctx.restore();
  };
  if (skin?.hasScarf) {
    const w = Math.sin(t * 8 + seed) * 2.4;
    ctx.beginPath();
    ctx.moveTo(shX + 5, shY);
    ctx.lineTo(shX - 5, shY);
    ctx.quadraticCurveTo(shX - 13, shY + 2 + w, shX - 19, shY + 6 + w);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.2;
    ctx.stroke();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 3.6;
    ctx.stroke();
  }
  // ---- 手上的東西與前手 ----
  const paintFrontHand = () => {
    const item = burnt || pose === 'fly' || pose === 'sit' ? 'none' : (o.item ?? 'none');
    if (pose === 'aim' && item === 'rifle') {
      ctx.save();
      ctx.translate(gunX, gunY);
      ctx.rotate(localAim);
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-7, -2.4);
      ctx.lineTo(4, -3.4);
      ctx.lineTo(4, 3.6);
      ctx.lineTo(-7, 5.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.roundRect(3, -3.4, 15, 6.6, 1.6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.roundRect(18, -2.2, 11, 4.4, 1.4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(4.5, -7.6, 9, 3.8, 1.6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (item !== 'none') {
      ctx.save();
      ctx.translate(frontArm[2], frontArm[3]);
      ctx.rotate(itemRot);
      drawItem(ctx, o, item);
      ctx.restore();
    }
    strokeWith(traceFrontArm, INK, outerW);
    strokeWith(traceFrontArm, color, innerW);
  };
  // 雙手舉高時畫在頭後面，才不會擋到表情
  const armBehind = pose === 'plead' || pose === 'cheer' || pose === 'angry' || pose === 'fly' || pose === 'panic';
  if (armBehind) paintFrontHand();
  paintHead();
  if (!armBehind) paintFrontHand();
  ctx.restore();
}

/** 站立時腳底到頭頂的高度（不含帽子、角），用來安排對話框位置 */
export function characterHeight(scale: number, headScale = 1, bodyScale = 1): number {
  return (28 * bodyScale + 1.5 + HEAD_R * 2 * headScale) * scale;
}
