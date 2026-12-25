// Shared expressive Stickman renderer for HTML5 Canvas
import { getActiveSkinColors } from './arcadeJuice';

export type StickmanPose =
  | 'idle'
  | 'walk'
  | 'knight'
  | 'cheer'
  | 'panic'
  | 'burnt'
  | 'bonked'
  | 'goblin'
  | 'hostage';

export interface DrawStickmanOptions {
  x: number; // foot center X
  y: number; // foot bottom Y
  scale?: number; // 1.0 = ~54px tall
  color?: string;
  pose?: StickmanPose;
  facing?: 1 | -1;
  time?: number; // seconds
  hasSword?: boolean;
  isHostage?: boolean;
  squashY?: number;
}

export function drawStickman(ctx: CanvasRenderingContext2D, opts: DrawStickmanOptions): void {
  const {
    x,
    y,
    scale = 1,
    pose = 'idle',
    facing = 1,
    time = 0,
    hasSword = false,
    isHostage = false,
    squashY = 1,
  } = opts;

  const isGoblin = pose === 'goblin';
  const isBurnt = pose === 'burnt';
  const isHero = !isGoblin && !isHostage && !isBurnt;
  const skinInfo = isHero ? getActiveSkinColors(time) : null;
  const activeSkin = skinInfo?.skin ?? null;
  const bodyColor = isBurnt
    ? '#27272a'
    : isHero && activeSkin && activeSkin.id !== 'classic'
      ? skinInfo!.limbColor
      : (opts.color ?? (isGoblin ? '#dc2626' : isHostage ? '#db2777' : '#1e293b'));

  ctx.save();
  ctx.translate(x, y);
  const sx = (1 / Math.sqrt(Math.max(0.65, squashY))) * scale * facing;
  const sy = squashY * scale;
  ctx.scale(sx, sy);

  // Soft 2-layer 2.5D Ground Contact Shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 16, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 10.5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  const jumpOffset = pose === 'cheer' ? Math.abs(Math.sin(time * 9)) * -10 : 0;
  const breathe =
    pose === 'idle' || pose === 'knight' || pose === 'hostage' || isGoblin
      ? Math.sin(time * 4.5) * 1.4
      : 0;
  const panicShake =
    pose === 'panic'
      ? Math.sin(time * 38) * 2.2
      : pose === 'hostage'
        ? Math.sin(time * 22) * 1.1
        : 0;

  ctx.translate(panicShake, jumpOffset);

  const hipY = -18;
  const neckY = -36 + breathe;
  const headY = -46 + breathe;
  const headR = 9.5;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = bodyColor;
  ctx.lineWidth = 4.5;

  // Legs (with full 2.5D thick cel-ink outline + core fill + tubular specular highlight!)
  const traceLegs = () => {
    ctx.beginPath();
    if (pose === 'walk') {
      const swing = Math.sin(time * 13) * 9;
      ctx.moveTo(0, hipY);
      ctx.lineTo(-swing, -9);
      ctx.lineTo(-swing * 1.1, 0);
      ctx.moveTo(0, hipY);
      ctx.lineTo(swing, -9);
      ctx.lineTo(swing * 1.1, 0);
    } else if (pose === 'cheer') {
      ctx.moveTo(0, hipY);
      ctx.lineTo(-9, -8);
      ctx.lineTo(-11, 0);
      ctx.moveTo(0, hipY);
      ctx.lineTo(9, -8);
      ctx.lineTo(11, 0);
    } else if (pose === 'bonked') {
      ctx.moveTo(0, -12);
      ctx.lineTo(-12, -4);
      ctx.moveTo(0, -12);
      ctx.lineTo(11, -2);
    } else {
      ctx.moveTo(0, hipY);
      ctx.lineTo(-7, 0);
      ctx.moveTo(0, hipY);
      ctx.lineTo(7, 0);
    }
    ctx.stroke();
  };
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6.6;
  traceLegs();
  ctx.strokeStyle = bodyColor;
  ctx.lineWidth = 4.2;
  traceLegs();
  ctx.save();
  ctx.translate(-0.85, -0.8);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.lineWidth = 1.25;
  traceLegs();
  ctx.restore();

  // Torso (with 2.5D dark ink outline + cylindrical top-left highlight!)
  const actualHipY = pose === 'bonked' ? -12 : hipY;
  const actualNeckY = pose === 'bonked' ? -28 : neckY;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6.6;
  ctx.beginPath();
  ctx.moveTo(0, actualHipY);
  ctx.lineTo(0, actualNeckY);
  ctx.stroke();
  ctx.strokeStyle = bodyColor;
  ctx.lineWidth = 4.4;
  ctx.stroke();
  ctx.save();
  ctx.translate(-1, -0.8);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
  // Chin-to-neck 3D occlusion shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
  ctx.beginPath();
  ctx.ellipse(0, actualNeckY + 1, 3.6, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = bodyColor;
  ctx.lineWidth = 4.5;

  // Arms (full 2.5D thick cel-ink outline + core fill + tubular specular highlight!)
  const traceArms = () => {
    ctx.beginPath();
    if (pose === 'cheer') {
      const wave = Math.sin(time * 12) * 3;
      ctx.moveTo(0, actualNeckY + 3);
      ctx.lineTo(-13, actualNeckY - 11 + wave);
      ctx.moveTo(0, actualNeckY + 3);
      ctx.lineTo(13, actualNeckY - 11 - wave);
    } else if (pose === 'panic') {
      ctx.moveTo(0, actualNeckY + 3);
      ctx.lineTo(-12, headY - 1);
      ctx.moveTo(0, actualNeckY + 3);
      ctx.lineTo(12, headY - 1);
    } else if (pose === 'hostage') {
      // Waving hands pleading for rescue!
      const wave = Math.sin(time * 10) * 4;
      ctx.moveTo(0, actualNeckY + 4);
      ctx.lineTo(-11, actualNeckY - 5 + wave);
      ctx.moveTo(0, actualNeckY + 4);
      ctx.lineTo(11, actualNeckY - 5 - wave);
    } else if (isGoblin) {
      const clubBob = Math.sin(time * 5.5) * 3;
      ctx.moveTo(0, actualNeckY + 4);
      ctx.lineTo(-10, actualNeckY + 11);
      ctx.moveTo(0, actualNeckY + 4);
      ctx.lineTo(12, actualNeckY + 2 + clubBob);
    } else if (hasSword || pose === 'knight') {
      ctx.moveTo(0, actualNeckY + 4);
      ctx.lineTo(-9, actualNeckY + 12);
      ctx.moveTo(0, actualNeckY + 4);
      ctx.lineTo(13, actualNeckY + 3);
    } else if (pose === 'walk') {
      const swing = Math.sin(time * 13) * 8;
      ctx.moveTo(0, actualNeckY + 4);
      ctx.lineTo(swing, actualNeckY + 13);
      ctx.moveTo(0, actualNeckY + 4);
      ctx.lineTo(-swing, actualNeckY + 13);
    } else {
      ctx.moveTo(0, actualNeckY + 4);
      ctx.lineTo(-10, actualNeckY + 13);
      ctx.moveTo(0, actualNeckY + 4);
      ctx.lineTo(10, actualNeckY + 13);
    }
    ctx.stroke();
  };
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6.4;
  traceArms();
  ctx.strokeStyle = bodyColor;
  ctx.lineWidth = 4.1;
  traceArms();
  ctx.save();
  ctx.translate(-0.85, -0.8);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.lineWidth = 1.25;
  traceArms();
  ctx.restore();

  // Goblin club
  if (isGoblin) {
    const clubBob = Math.sin(time * 5.5) * 3;
    ctx.save();
    ctx.translate(13, actualNeckY + 2 + clubBob);
    ctx.rotate(-0.45 + Math.sin(time * 5.5) * 0.12);
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-2.5, -18, 6, 20, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Hero Sword & Knight Plume
  if ((hasSword || pose === 'knight') && !isBurnt && pose !== 'bonked') {
    ctx.save();
    ctx.translate(14, actualNeckY + 3);
    ctx.rotate(-0.45 + Math.sin(time * 6) * 0.08);
    // Blade
    ctx.fillStyle = '#e0f2fe';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-2.5, 0);
    ctx.lineTo(-2.5, -18);
    ctx.lineTo(0, -24);
    ctx.lineTo(2.5, -18);
    ctx.lineTo(2.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Guard
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Flowing Signature Headband Tails & Cape behind Hero (Unified Series Emblem + Cross-Game Skins!)
  if (isHero) {
    if (activeSkin?.hasCape) {
      const capeWave = Math.sin(time * (pose === 'walk' ? 16 : 6.5)) * 4;
      ctx.save();
      ctx.fillStyle = activeSkin.id === 'emperor' ? '#facc15' : '#dc2626';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-1, -34);
      ctx.quadraticCurveTo(-18, -24 + capeWave * 0.5, -24, -8 + capeWave);
      ctx.lineTo(-12, -5 + capeWave * 0.6);
      ctx.quadraticCurveTo(-8, -18, 0, -28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    const tailWave = Math.sin(time * (pose === 'walk' ? 16 : 7)) * 3;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(-7, headY - 2);
    ctx.quadraticCurveTo(-15, headY - 4 + tailWave, -20, headY + tailWave * 1.2);
    ctx.stroke();
    ctx.strokeStyle = skinInfo!.headbandColor;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.restore();
  }

  // 2.5D Sphere-Shaded Head (Top-left radial light + cool bottom-right crescent shadow + specular bean!)
  const actualHeadY = pose === 'bonked' ? -39 : headY;
  const hGrad = ctx.createRadialGradient(
    -headR * 0.34,
    actualHeadY - headR * 0.36,
    headR * 0.14,
    0,
    actualHeadY,
    headR * 1.12
  );
  if (isBurnt) {
    hGrad.addColorStop(0, '#71717a');
    hGrad.addColorStop(0.65, '#3f3f46');
    hGrad.addColorStop(1, '#18181b');
  } else if (isGoblin) {
    hGrad.addColorStop(0, '#fff1f2');
    hGrad.addColorStop(0.62, '#fecaca');
    hGrad.addColorStop(1, '#f87171');
  } else {
    hGrad.addColorStop(0, '#ffffff');
    hGrad.addColorStop(0.62, '#f1f5f9');
    hGrad.addColorStop(1, '#cbd5e1');
  }
  ctx.fillStyle = hGrad;
  ctx.strokeStyle = isHero ? '#0f172a' : bodyColor;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.arc(0, actualHeadY, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!isBurnt) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.beginPath();
    ctx.ellipse(-headR * 0.34, actualHeadY - headR * 0.36, headR * 0.28, headR * 0.16, -0.55, 0, Math.PI * 2);
    ctx.fill();
    // Warm Dungeon Rim-Light Bounce Crescent (blends foreground stickman into volcanic cavern art!)
    ctx.save();
    ctx.strokeStyle = isGoblin ? 'rgba(253, 186, 116, 0.55)' : 'rgba(254, 215, 170, 0.62)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, actualHeadY, headR - 1.7, Math.PI * 0.12, Math.PI * 0.72);
    ctx.stroke();
    ctx.restore();
  }

  // Signature Headband & Wearable Skin Accessories!
  if (isHero) {
    ctx.strokeStyle = skinInfo!.headbandColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, actualHeadY, headR - 1.3, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, actualHeadY - 0.5, headR - 1.4, Math.PI * 1.22, Math.PI * 1.52);
    ctx.stroke();

    if (activeSkin?.hasCrown) {
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-6, actualHeadY - 8);
      ctx.lineTo(-7, actualHeadY - 16);
      ctx.lineTo(-2, actualHeadY - 12);
      ctx.lineTo(0, actualHeadY - 18);
      ctx.lineTo(2, actualHeadY - 12);
      ctx.lineTo(7, actualHeadY - 16);
      ctx.lineTo(6, actualHeadY - 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    if (activeSkin?.hasScarf) {
      const sw = Math.sin(time * 12) * 3;
      ctx.save();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-6, actualNeckY + 1);
      ctx.lineTo(6, actualNeckY + 1);
      ctx.moveTo(-4, actualNeckY + 1);
      ctx.quadraticCurveTo(-15, actualNeckY + 4 + sw, -21, actualNeckY + 9 + sw);
      ctx.stroke();
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.restore();
    }
    if (activeSkin?.hasVisor && pose !== 'bonked') {
      ctx.save();
      ctx.fillStyle = '#22d3ee';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-7, actualHeadY - 4, 14, 5.2, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4.5, actualHeadY - 2.6, 5, 1.5);
      ctx.restore();
    }
  }

  // Goblin horns
  if (isGoblin) {
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.moveTo(-7, actualHeadY - 6);
    ctx.lineTo(-11, actualHeadY - 15);
    ctx.lineTo(-2, actualHeadY - 9);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(7, actualHeadY - 6);
    ctx.lineTo(11, actualHeadY - 15);
    ctx.lineTo(2, actualHeadY - 9);
    ctx.closePath();
    ctx.fill();
  }

  // Knight headband/plume
  if ((hasSword || pose === 'knight') && !isBurnt) {
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, actualHeadY - 9, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cute ribbon bow on Hostage Stickman!
  if (isHostage && !isBurnt) {
    ctx.save();
    ctx.translate(-3, actualHeadY - 9.5);
    ctx.fillStyle = '#f43f5e';
    ctx.strokeStyle = '#881337';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-6, -4);
    ctx.lineTo(-6, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(6, -4);
    ctx.lineTo(6, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Facial Expressions
  ctx.strokeStyle = isBurnt ? '#fafafa' : bodyColor;
  ctx.fillStyle = isBurnt ? '#fafafa' : bodyColor;
  ctx.lineWidth = 1.8;

  if (isBurnt || pose === 'bonked') {
    // X_X eyes
    [-3.5, 3.5].forEach((ex) => {
      ctx.beginPath();
      ctx.moveTo(ex - 2, actualHeadY - 3);
      ctx.lineTo(ex + 2, actualHeadY + 1);
      ctx.moveTo(ex + 2, actualHeadY - 3);
      ctx.lineTo(ex - 2, actualHeadY + 1);
      ctx.stroke();
    });
    // Wavy mouth
    ctx.beginPath();
    ctx.arc(0, actualHeadY + 5, 2.5, Math.PI, 0);
    ctx.stroke();
  } else if (pose === 'panic') {
    // Wide eyes + O mouth + sweat drop
    ctx.beginPath();
    ctx.arc(-3.2, actualHeadY - 2, 1.8, 0, Math.PI * 2);
    ctx.arc(3.5, actualHeadY - 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0.5, actualHeadY + 3.8, 2.5, 3.4, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Sweat drop
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(-12, actualHeadY - 8 + ((time * 24) % 8), 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (pose === 'cheer') {
    if (!isGoblin && !isHostage) {
      // Cool Victory Sunglasses (Series Signature!)
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-6.5, actualHeadY - 3.5, 5.5, 3.6);
      ctx.fillRect(1, actualHeadY - 3.5, 5.5, 3.6);
      ctx.beginPath();
      ctx.moveTo(-1, actualHeadY - 1.8);
      ctx.lineTo(1, actualHeadY - 1.8);
      ctx.stroke();
    } else {
      [-3.5, 3.5].forEach((ex) => {
        ctx.beginPath();
        ctx.arc(ex, actualHeadY - 1, 2.3, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      });
    }
    ctx.beginPath();
    ctx.arc(0, actualHeadY + 2, 3.8, 0, Math.PI);
    ctx.stroke();
  } else if (isGoblin) {
    // Angry eyebrows + grin
    ctx.beginPath();
    ctx.moveTo(-5.5, actualHeadY - 4);
    ctx.lineTo(-1.2, actualHeadY - 1.5);
    ctx.moveTo(5.5, actualHeadY - 4);
    ctx.lineTo(1.2, actualHeadY - 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-3, actualHeadY - 0.5, 1.4, 0, Math.PI * 2);
    ctx.arc(3, actualHeadY - 0.5, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, actualHeadY + 3.2, 3.2, 0.1, Math.PI - 0.1);
    ctx.stroke();
  } else {
    // Cute dot eyes & slight smile
    ctx.beginPath();
    ctx.arc(-2.5, actualHeadY - 1.5, 1.5, 0, Math.PI * 2);
    ctx.arc(3.5, actualHeadY - 1.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0.8, actualHeadY + 2.2, 2.8, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  // Dizzy stars for bonked, smoke puff for burnt
  if (pose === 'bonked') {
    for (let i = 0; i < 3; i++) {
      const ang = time * 5 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(ang) * 11;
      const sy = actualHeadY - 13 + Math.sin(ang) * 3.5;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (isBurnt) {
    for (let i = 0; i < 3; i++) {
      const puffY = ((time * 18 + i * 7) % 18);
      ctx.fillStyle = `rgba(161, 161, 170, ${1 - puffY / 18})`;
      ctx.beginPath();
      ctx.arc(Math.sin(time * 4 + i) * 4, actualHeadY - 12 - puffY, 3 + i * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
