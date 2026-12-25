// =============================================================================
// Stickman Arcade Unified Art System (Cel-Shaded Cartoon + Neon Glow)
// Shared character renderer, 3-chapter atmospheric backdrops, zero-emoji vector
// props, and manga-style comic impact VFX across the Stickman Arcade series!
// =============================================================================

import { getActiveSkinColors } from './arcadeJuice';

export type ArcadeChapter = 1 | 2 | 3;
export type StickmanMood = 'calm' | 'fierce' | 'panic' | 'cool' | 'dizzy';

export interface BrandStickmanOpts {
  x: number; // foot center X
  y: number; // foot bottom Y
  scale?: number;
  facing?: 1 | -1;
  role: 'hero' | 'hostage' | 'goblin' | 'knight' | 'demon' | 'enemy' | 'boss';
  limbColor?: string;
  mood?: StickmanMood;
  timeSec?: number;
  stride?: number; // 0 = idle, >0 = running speed
  weaponTier?: number; // 0..4 (for hero evolving blade)
  slashing?: number; // 0..1 swing timer
  headbandColor?: string;
  squashY?: number; // 1 = normal, <1 = squashed, >1 = stretched
}

export const INK = '#0f172a';

// Cached 96x96 Offscreen Procedural Micro-Grain Texture (0-quota illustrated richness!)
let cachedGrainPattern: CanvasPattern | null | undefined;
function getArcadeGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (cachedGrainPattern !== undefined) return cachedGrainPattern;
  if (typeof document === 'undefined') {
    cachedGrainPattern = null;
    return null;
  }
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const g = c.getContext('2d');
  if (!g) {
    cachedGrainPattern = null;
    return null;
  }
  const img = g.createImageData(96, 96);
  let seed = 133791;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = (seed >>> 24) & 255;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 10;
  }
  g.putImageData(img, 0, 0);
  cachedGrainPattern = ctx.createPattern(c, 'repeat');
  return cachedGrainPattern;
}


// Cached Nano Banana High-Res Hand-Painted Stage Backdrop (./art/stage-bg.jpg)
let cachedStageBg: HTMLImageElement | null = null;
function getStageBgImage(): HTMLImageElement | null {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  if (!cachedStageBg) {
    const img = new Image();
    img.src = './art/stage-bg.jpg';
    cachedStageBg = img;
  }
  return cachedStageBg.complete && cachedStageBg.naturalWidth > 0 ? cachedStageBg : null;
}

/** Draw 3-Chapter Scenic Atmospheric Sky + Nano Banana Hand-Painted Art + Ambient Particles */
export function drawChapterBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  chapter: ArcadeChapter,
  timeSec: number,
  horizonY = h * 0.72,
  showDraftDots = false,
  indoor = false
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  if (chapter === 1) {
    sky.addColorStop(0, '#071a2f');
    sky.addColorStop(0.55, '#11334d');
    sky.addColorStop(1, '#1a2f42');
  } else if (chapter === 2) {
    sky.addColorStop(0, '#1e0e26');
    sky.addColorStop(0.52, '#4c1d2e');
    sky.addColorStop(1, '#2b1922');
  } else {
    sky.addColorStop(0, '#13061a');
    sky.addColorStop(0.55, '#350a22');
    sky.addColorStop(1, '#1c0b16');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Layer Nano Banana 2.5D Hand-Painted Illustration with chapter-tinted atmospheric glaze!
  const bgImg = getStageBgImage();
  if (bgImg) {
    const scale = Math.max(w / bgImg.naturalWidth, h / bgImg.naturalHeight);
    const dw = bgImg.naturalWidth * scale;
    const dh = bgImg.naturalHeight * scale;
    const dx = (w - dw) * 0.5;
    const dy = (h - dh) * 0.5;
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.drawImage(bgImg, dx, dy, dw, dh);
    // Chapter atmospheric color glaze & edge vignette to keep foreground stickmen 100% crisp
    const glaze = ctx.createLinearGradient(0, 0, 0, h);
    if (chapter === 1) {
      glaze.addColorStop(0, 'rgba(7, 26, 47, 0.28)');
      glaze.addColorStop(0.65, 'rgba(15, 23, 42, 0.36)');
      glaze.addColorStop(1, 'rgba(2, 6, 23, 0.58)');
    } else if (chapter === 2) {
      glaze.addColorStop(0, 'rgba(67, 20, 38, 0.42)');
      glaze.addColorStop(0.65, 'rgba(43, 18, 28, 0.44)');
      glaze.addColorStop(1, 'rgba(15, 10, 20, 0.62)');
    } else {
      glaze.addColorStop(0, 'rgba(30, 8, 42, 0.48)');
      glaze.addColorStop(0.65, 'rgba(62, 10, 34, 0.46)');
      glaze.addColorStop(1, 'rgba(12, 4, 18, 0.68)');
    }
    ctx.fillStyle = glaze;
    ctx.fillRect(0, 0, w, h);

    // Subtle Volumetric Diagonal Light Shafts (Steam illustrated stage atmosphere)
    const shaftCol =
      chapter === 1
        ? 'rgba(186, 230, 253, 0.065)'
        : chapter === 2
          ? 'rgba(253, 186, 116, 0.075)'
          : 'rgba(251, 113, 133, 0.075)';
    ctx.fillStyle = shaftCol;
    for (let s = 0; s < 3; s++) {
      const bx = w * (0.14 + s * 0.32) + Math.sin(timeSec * 0.45 + s * 2) * 14;
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + w * 0.12, 0);
      ctx.lineTo(bx - w * 0.06, h);
      ctx.lineTo(bx - w * 0.18, h);
      ctx.closePath();
      ctx.fill();
    }

    // Cinematic Radial Vignette + Procedural Micro-Grain Overlay
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.46, Math.min(w, h) * 0.22, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(4, 6, 14, 0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    const grain = getArcadeGrainPattern(ctx);
    if (grain) {
      ctx.fillStyle = grain;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  if (indoor) {
    // Indoor ambient floating dust motes & warm lamp particles (no outdoor moon, clouds, or mountains!)
    ctx.save();
    for (let i = 0; i < 20; i++) {
      const mx = ((i * 89 + 31 + Math.sin(timeSec * 0.55 + i * 1.7) * 18) % w + w) % w;
      const my = ((h - ((timeSec * (10 + (i % 4) * 4) + i * 43) % h)) + h) % h;
      const a = 0.14 + 0.24 * Math.abs(Math.sin(timeSec * 1.6 + i));
      ctx.fillStyle =
        chapter === 3
          ? `rgba(251, 191, 36, ${a.toFixed(3)})`
          : chapter === 2
            ? `rgba(253, 186, 116, ${a.toFixed(3)})`
            : `rgba(254, 243, 199, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, 1.3 + (i % 3) * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else {
    // Celestial Moon / Sun Halo
    const moonX = w * 0.86;
    const moonY = Math.min(72, horizonY * 0.45);
    const haloCol =
      chapter === 1
        ? 'rgba(186, 230, 253, 0.16)'
        : chapter === 2
          ? 'rgba(251, 146, 60, 0.22)'
          : 'rgba(244, 63, 94, 0.24)';
    const moonCol = chapter === 1 ? '#fef9c3' : chapter === 2 ? '#fed7aa' : '#fda4af';
    ctx.fillStyle = haloCol;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = moonCol;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 20, 0, Math.PI * 2);
    ctx.fill();
    if (chapter === 1) {
      ctx.fillStyle = '#0c233a';
      ctx.beginPath();
      ctx.arc(moonX + 7, moonY - 4, 16, 0, Math.PI * 2);
      ctx.fill();
    }

    // Twinkling Stars / Embers
    for (let i = 0; i < 24; i++) {
      const sx = (i * 97 + 29) % w;
      if (chapter === 3 || (chapter === 2 && i % 2 === 0)) {
        const rise = (timeSec * (22 + (i % 4) * 9) + i * 37) % Math.max(120, horizonY);
        const sy = horizonY - rise;
        const alpha = Math.sin((rise / Math.max(120, horizonY)) * Math.PI) * 0.7;
        ctx.fillStyle = chapter === 3 ? `rgba(251, 113, 133, ${alpha})` : `rgba(251, 191, 36, ${alpha})`;
        ctx.beginPath();
        ctx.arc(sx + Math.sin(timeSec * 2 + i) * 6, sy, 1.5 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      } else {
        const sy = (i * 53 + 15) % Math.max(80, horizonY * 0.78);
        const alpha = 0.22 + 0.45 * Math.abs(Math.sin(timeSec * 2.1 + i));
        ctx.fillStyle = `rgba(241, 245, 249, ${alpha})`;
        ctx.beginPath();
        ctx.arc(sx, sy, (i % 2) + 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Drifting Soft Atmospheric Clouds
    ctx.fillStyle =
      chapter === 1
        ? 'rgba(125, 211, 252, 0.06)'
        : chapter === 2
          ? 'rgba(251, 146, 60, 0.07)'
          : 'rgba(225, 29, 72, 0.07)';
    for (let c = 0; c < 4; c++) {
      const cx = ((c * 230 + timeSec * (8 + c * 2.5)) % (w + 180)) - 90;
      const cy = 48 + c * 28;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 62 + c * 10, 14, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 28, cy - 6, 38, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant Mountain / Citadel Silhouette Layer
    ctx.fillStyle = chapter === 1 ? '#0c2235' : chapter === 2 ? '#2c1220' : '#1b0714';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, horizonY - 12);
    const peaks =
      chapter === 1
        ? [
            [0.14, -36],
            [0.3, -18],
            [0.48, -48],
            [0.68, -22],
            [0.86, -42],
            [1.0, -14],
          ]
        : chapter === 2
          ? [
              [0.12, -46],
              [0.24, -46],
              [0.32, -16],
              [0.52, -52],
              [0.64, -52],
              [0.74, -20],
              [0.9, -40],
              [1.0, -16],
            ]
          : [
              [0.1, -54],
              [0.2, -24],
              [0.35, -62],
              [0.44, -30],
              [0.6, -68],
              [0.72, -26],
              [0.88, -56],
              [1.0, -20],
            ];
    for (const [px, py] of peaks) {
      ctx.lineTo(w * px, horizonY + py);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

    // Optional Subtle Drafting Dots (for Draw-to-Save clarity without looking sterile)
  if (showDraftDots) {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.09)';
    for (let gx = 28; gx < w; gx += 38) {
      for (let gy = 28; gy < h; gy += 38) {
        ctx.fillRect(gx, gy, 2, 2);
      }
    }
  }
}

/** Unified Brand Cel-Shaded Stickman with Flowing Golden Headband Tails & 5 Expressions */
export function drawBrandStickman(ctx: CanvasRenderingContext2D, o: BrandStickmanOpts): void {
  const {
    x,
    y,
    scale = 1,
    facing = 1,
    role,
    mood = 'calm',
    timeSec = 0,
    stride = 0,
    weaponTier = 0,
    slashing = 0,
    squashY = 1,
  } = o;

  const isHero = role === 'hero';
  const isHostage = role === 'hostage';
  const isBoss = role === 'boss';
  const isGoblin = role === 'goblin';
  const isKnight = role === 'knight';
  const isDemon = role === 'demon';

  const activeSkinInfo = isHero ? getActiveSkinColors(timeSec) : null;
  const activeSkin = activeSkinInfo?.skin ?? null;

  const coreColor =
    isHero && activeSkinInfo
      ? activeSkinInfo.limbColor
      : (o.limbColor ??
        (isHero
          ? '#38bdf8'
          : isHostage
            ? '#f472b6'
            : isBoss
              ? '#ef4444'
              : isGoblin
                ? '#4ade80'
                : isKnight
                  ? '#94a3b8'
                  : isDemon
                    ? '#f97316'
                    : '#f87171'));
  const hbColor =
    isHero && activeSkinInfo
      ? activeSkinInfo.headbandColor
      : (o.headbandColor ?? (isHero ? '#fbbf24' : null));

  ctx.save();
  ctx.translate(x, y);
  const sx = (1 / Math.sqrt(Math.max(0.6, squashY))) * scale * facing;
  const sy = squashY * scale;

  // Soft 2-layer 2.5D Ground Contact Shadow
  const shR = (isBoss ? 17 : 12) * scale;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 0.5, shR * 1.25, 4.4 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 0, shR * 0.82, 2.8 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  const bounce =
    mood === 'cool'
      ? -Math.abs(Math.sin(timeSec * 8)) * 6
      : stride > 0
        ? -Math.abs(Math.sin(timeSec * 15 * stride)) * 3.5
        : Math.sin(timeSec * 4.5) * 1.2;

  ctx.scale(sx, sy);
  ctx.translate(0, bounce);

  // Hero Flowing Cape (Inferno / Emperor Skins) behind body!
  if (isHero && activeSkin?.hasCape) {
    const capeWave = Math.sin(timeSec * (stride > 0 ? 16 : 6.5)) * 4;
    ctx.save();
    ctx.fillStyle = activeSkin.id === 'emperor' ? '#facc15' : '#dc2626';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-1, -27);
    ctx.quadraticCurveTo(-15, -20 + capeWave * 0.5, -20, -6 + capeWave);
    ctx.lineTo(-10, -4 + capeWave * 0.6);
    ctx.quadraticCurveTo(-7, -14, 0, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Hero high-tier radiant aura / Demon flame aura / Boss dark bat wings!
  if (isHero && weaponTier >= 2) {
    const auraCol =
      weaponTier >= 4
        ? 'rgba(232, 121, 249, 0.28)'
        : weaponTier === 3
          ? 'rgba(250, 204, 21, 0.25)'
          : 'rgba(56, 189, 248, 0.2)';
    ctx.fillStyle = auraCol;
    ctx.beginPath();
    ctx.arc(0, -24, 18 + Math.sin(timeSec * 8) * 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (isDemon) {
    ctx.fillStyle = 'rgba(249, 115, 22, 0.24)';
    ctx.beginPath();
    ctx.arc(0, -24, 17 + Math.sin(timeSec * 10) * 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (isBoss) {
    // Winged Demon Lord flapping bat wings behind torso!
    const flap = Math.sin(timeSec * 7.5) * 4.5;
    ctx.save();
    ctx.fillStyle = '#7f1d1d';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sgn * 3, -24);
      ctx.quadraticCurveTo(sgn * 16, -38 + flap, sgn * 26, -30 + flap);
      ctx.quadraticCurveTo(sgn * 19, -22 + flap * 0.5, sgn * 22, -16 + flap * 0.4);
      ctx.quadraticCurveTo(sgn * 12, -20, sgn * 3, -17);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const hipY = -14;
  const neckY = -28;
  const headY = -36;
  const headR = isBoss ? 9.2 : 7.8;

  const legSwing = stride > 0 ? Math.sin(timeSec * 15 * stride) * 7.5 : 0;
  const armWave = mood === 'panic' || isHostage ? Math.sin(timeSec * 14) * 4.5 : 0;
  const inkW = isBoss ? 7.4 : 5.8;
  const coreW = isBoss ? 4.4 : 3.2;

  const traceBackLimbs = () => {
    ctx.beginPath();
    // Back leg
    ctx.moveTo(0, hipY);
    ctx.lineTo(-4 - legSwing * 0.5, -7);
    ctx.lineTo(-6 - legSwing, 0);
    // Back arm
    ctx.moveTo(0, neckY + 3);
    if (mood === 'cool') ctx.lineTo(-9, neckY - 7);
    else if (mood === 'panic' || isHostage) ctx.lineTo(-10, neckY - 5 + armWave);
    else ctx.lineTo(-8, neckY + 9 + legSwing * 0.4);
    ctx.stroke();
  };

  const traceFrontBody = () => {
    ctx.beginPath();
    // Torso
    ctx.moveTo(0, hipY);
    ctx.lineTo(0, neckY);
    // Front leg
    ctx.moveTo(0, hipY);
    ctx.lineTo(4 + legSwing * 0.5, -7);
    ctx.lineTo(6 + legSwing, 0);
    // Front arm
    ctx.moveTo(0, neckY + 3);
    if (mood === 'cool') ctx.lineTo(9, neckY - 7);
    else if (mood === 'panic' || isHostage) ctx.lineTo(10, neckY - 5 - armWave);
    else ctx.lineTo(10, neckY + 2 - legSwing * 0.4);
    ctx.stroke();
  };

  // 2.5D Layered Back Limbs (ink -> core -> depth shadow veil)
  ctx.strokeStyle = INK;
  ctx.lineWidth = inkW;
  traceBackLimbs();
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = coreW;
  traceBackLimbs();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.lineWidth = coreW;
  traceBackLimbs();

  // 2.5D Cylindrical Front Body & Limbs (ink -> core -> top-left tubular specular rim!)
  ctx.strokeStyle = INK;
  ctx.lineWidth = inkW;
  traceFrontBody();
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = coreW;
  traceFrontBody();
  ctx.save();
  ctx.translate(-0.85, -0.85);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.46)';
  ctx.lineWidth = Math.max(1.0, coreW * 0.34);
  traceFrontBody();
  ctx.restore();

  // Subtle Chin-to-Neck 3D Occlusion Shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
  ctx.beginPath();
  ctx.ellipse(0, neckY + 0.5, 3.2, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowing Headband Tails behind head!
  if (hbColor) {
    const wave = Math.sin(timeSec * (stride > 0 ? 18 : 7)) * 3;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(-6, headY - 2);
    ctx.quadraticCurveTo(-13, headY - 4 + wave, -17, headY + wave * 1.2);
    ctx.stroke();
    ctx.strokeStyle = hbColor;
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  // Evolving Hero Sword or Boss Axe!
  if (isHero && weaponTier >= 1) {
    ctx.save();
    ctx.translate(10, neckY + 2);
    const rot = slashing > 0 ? -1.4 + (1 - slashing) * 2.5 : -0.35 + Math.sin(timeSec * 5) * 0.08;
    ctx.rotate(rot);
    const bladeLen = weaponTier >= 4 ? 25 : weaponTier === 3 ? 21 : weaponTier === 2 ? 17 : 14;
    const bladeFill =
      weaponTier >= 4 ? '#f0abfc' : weaponTier === 3 ? '#fef08a' : weaponTier === 2 ? '#7dd3fc' : '#e2e8f0';
    ctx.fillStyle = bladeFill;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-2.4, 0);
    ctx.lineTo(-2.4, -bladeLen);
    ctx.lineTo(0, -bladeLen - 5);
    ctx.lineTo(2.4, -bladeLen);
    ctx.lineTo(2.4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(5, 0);
    ctx.stroke();
    ctx.restore();
  } else if (isBoss || role === 'enemy' || isGoblin || isKnight || isDemon) {
    ctx.save();
    ctx.translate(10, neckY + 2);
    ctx.rotate(-0.4 + Math.sin(timeSec * 5.5) * 0.12);
    if (isKnight) {
      // Steel spear + cel-shaded iron tower shield!
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.roundRect(-1.8, -20, 3.6, 22, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(-4, -19);
      ctx.lineTo(4, -19);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Tower Shield in front
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(-8, -11);
      ctx.lineTo(2, -11);
      ctx.lineTo(2, 2);
      ctx.lineTo(-3, 7);
      ctx.lineTo(-8, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-3, -8);
      ctx.lineTo(-3, 3);
      ctx.moveTo(-6, -3);
      ctx.lineTo(0, -3);
      ctx.stroke();
    } else if (isDemon) {
      // Heavy flame cleaver!
      ctx.fillStyle = '#9a3412';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-2, -18, 4, 20, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.moveTo(-1, -18);
      ctx.lineTo(8, -15);
      ctx.lineTo(7, -6);
      ctx.lineTo(-1, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (isGoblin) {
      // Short jagged goblin dagger
      ctx.fillStyle = '#a3e635';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-2, 0);
      ctx.lineTo(-1.5, -11);
      ctx.lineTo(3, -13);
      ctx.lineTo(2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = isBoss ? '#991b1b' : '#78350f';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-2.2, isBoss ? -20 : -14, 4.4, isBoss ? 22 : 16, 2);
      ctx.fill();
      ctx.stroke();
      if (isBoss) {
        // Twin-bladed demon axe head!
        ctx.fillStyle = '#fca5a5';
        ctx.beginPath();
        ctx.moveTo(2, -19);
        ctx.quadraticCurveTo(11, -15, 2, -10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 2.5D Sphere-Shaded Head (Top-left lit radial gradient + specular highlight + rim bounce!)
  const headGrad = ctx.createRadialGradient(
    -headR * 0.34,
    headY - headR * 0.36,
    headR * 0.12,
    0,
    headY,
    headR * 1.1
  );
  if (mood === 'dizzy') {
    headGrad.addColorStop(0, '#fff1f2');
    headGrad.addColorStop(0.65, '#fecdd3');
    headGrad.addColorStop(1, '#fda4af');
  } else if (isBoss) {
    headGrad.addColorStop(0, '#fff1f2');
    headGrad.addColorStop(0.6, '#fecaca');
    headGrad.addColorStop(1, '#f87171');
  } else if (isGoblin) {
    headGrad.addColorStop(0, '#f0fdf4');
    headGrad.addColorStop(0.62, '#bbf7d0');
    headGrad.addColorStop(1, '#4ade80');
  } else if (isDemon) {
    headGrad.addColorStop(0, '#fff7ed');
    headGrad.addColorStop(0.62, '#fed7aa');
    headGrad.addColorStop(1, '#fb923c');
  } else {
    headGrad.addColorStop(0, '#ffffff');
    headGrad.addColorStop(0.62, '#f1f5f9');
    headGrad.addColorStop(1, '#cbd5e1');
  }
  ctx.fillStyle = headGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crisp 3D Forehead Specular Gloss Bean!
  ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
  ctx.beginPath();
  ctx.ellipse(-headR * 0.34, headY - headR * 0.38, headR * 0.28, headR * 0.15, -0.55, 0, Math.PI * 2);
  ctx.fill();

  // Warm/Cool Environmental Bounce Rim-Light Crescent (blends foreground into painted backdrop!)
  ctx.save();
  ctx.strokeStyle = isBoss || isDemon ? 'rgba(253, 186, 116, 0.58)' : 'rgba(186, 230, 253, 0.58)';
  ctx.lineWidth = 1.45;
  ctx.beginPath();
  ctx.arc(0, headY, headR - 1.5, Math.PI * 0.12, Math.PI * 0.72);
  ctx.stroke();
  ctx.restore();

  // Headband across forehead + subtle top specular glint
  if (hbColor) {
    ctx.strokeStyle = hbColor;
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.arc(0, headY, headR - 1.2, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, headY - 0.5, headR - 1.3, Math.PI * 1.22, Math.PI * 1.52);
    ctx.stroke();
  }

  // Role Headgear (Hero Skin Crown/Visor/Scarf + Boss Horns + Crown / Knight / Demon / Goblin / Hostage)
  if (isHero && activeSkin?.hasCrown) {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-5.5, headY - 7);
    ctx.lineTo(-6, headY - 14);
    ctx.lineTo(-2, headY - 10.5);
    ctx.lineTo(0, headY - 15.5);
    ctx.lineTo(2, headY - 10.5);
    ctx.lineTo(6, headY - 14);
    ctx.lineTo(5.5, headY - 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  if (isHero && activeSkin?.hasScarf) {
    const sw = Math.sin(timeSec * 12) * 3;
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-5, neckY + 1);
    ctx.lineTo(5, neckY + 1);
    ctx.moveTo(-4, neckY + 1);
    ctx.quadraticCurveTo(-13, neckY + 3 + sw, -18, neckY + 8 + sw);
    ctx.stroke();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.restore();
  }
  if (isHero && activeSkin?.hasVisor && mood !== 'dizzy') {
    ctx.save();
    ctx.fillStyle = '#22d3ee';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-6.5, headY - 3.6, 13, 4.8, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-4, headY - 2.4, 5, 1.4);
    ctx.restore();
  }

  if (isBoss) {
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sgn * 6, headY - 6);
      ctx.lineTo(sgn * 12, headY - 16);
      ctx.lineTo(sgn * 2.5, headY - 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Golden spiked crown
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-5, headY - 8);
    ctx.lineTo(-6, headY - 14);
    ctx.lineTo(-2, headY - 11);
    ctx.lineTo(0, headY - 16);
    ctx.lineTo(2, headY - 11);
    ctx.lineTo(6, headY - 14);
    ctx.lineTo(5, headY - 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (isKnight) {
    // Steel helmet cap + crimson plume!
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, headY - 1, headR + 0.8, Math.PI * 1.05, Math.PI * 1.95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-2, headY - headR);
    ctx.quadraticCurveTo(-8, headY - headR - 7, 3, headY - headR - 5);
    ctx.lineTo(2, headY - headR);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (isDemon) {
    // Curved flame demon horns!
    ctx.fillStyle = '#ea580c';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sgn * 5, headY - 5);
      ctx.lineTo(sgn * 11, headY - 14);
      ctx.lineTo(sgn * 2, headY - 7.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (isGoblin) {
    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sgn * 7, headY - 1);
      ctx.lineTo(sgn * 13, headY - 5);
      ctx.lineTo(sgn * 7, headY + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (isHostage) {
    ctx.fillStyle = '#f43f5e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-4.5, headY - 8, 3.2, 0, Math.PI * 2);
    ctx.arc(1, headY - 8, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Facial Expressions
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  if (mood === 'dizzy') {
    for (const ex of [-2.8, 2.8]) {
      ctx.beginPath();
      ctx.moveTo(ex - 1.7, headY - 2);
      ctx.lineTo(ex + 1.7, headY + 1.4);
      ctx.moveTo(ex + 1.7, headY - 2);
      ctx.lineTo(ex - 1.7, headY + 1.4);
      ctx.stroke();
    }
    // Red swollen bump + orbiting stars
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(5, headY - 7, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (let k = 0; k < 3; k++) {
      const a = timeSec * 5 + (k * Math.PI * 2) / 3;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 12, headY - 13 + Math.sin(a) * 3, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mood === 'cool') {
    ctx.fillStyle = INK;
    ctx.fillRect(-6, headY - 2.6, 5, 3.2);
    ctx.fillRect(1, headY - 2.6, 5, 3.2);
    ctx.beginPath();
    ctx.moveTo(-1, headY - 1);
    ctx.lineTo(1, headY - 1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, headY + 2.2, 2.6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (mood === 'panic') {
    ctx.beginPath();
    ctx.arc(-2.6, headY - 0.8, 1.5, 0, Math.PI * 2);
    ctx.arc(2.6, headY - 0.8, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, headY + 3, 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(9.5, headY - 4 + ((timeSec * 16) % 6), 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (mood === 'fierce' || isBoss || isGoblin || role === 'enemy') {
    ctx.fillStyle = isBoss ? '#dc2626' : INK;
    ctx.beginPath();
    ctx.arc(-2.5, headY, 1.4, 0, Math.PI * 2);
    ctx.arc(2.8, headY, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(-5, headY - 3.2);
    ctx.lineTo(-1, headY - 1.5);
    ctx.moveTo(5, headY - 3.2);
    ctx.lineTo(1, headY - 1.5);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-2.4, headY - 0.5, 1.35, 0, Math.PI * 2);
    ctx.arc(2.8, headY - 0.5, 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0.3, headY + 2.2, 2.2, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

// =============================================================================
// Zero-Emoji Custom Cel-Shaded Vector Prop Renderers
// =============================================================================

/** Gleaming Broadsword (add) or Radiant Golden Greatsword (mul) */
export function drawVectorSword(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  isMul: boolean,
  timeSec: number
): void {
  ctx.save();
  ctx.translate(x, y + Math.sin(timeSec * 4.2) * 2.5);
  ctx.scale(scale, scale);

  // Radiant glow behind sword
  ctx.fillStyle = isMul ? 'rgba(250, 204, 21, 0.22)' : 'rgba(52, 211, 153, 0.18)';
  ctx.beginPath();
  ctx.arc(0, 0, 18 + Math.sin(timeSec * 6) * 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(isMul ? 0.55 : -0.55);
  // Blade
  ctx.fillStyle = isMul ? '#fef08a' : '#a7f3d0';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-4, 6);
  ctx.lineTo(-4.5, -13);
  ctx.lineTo(0, -21);
  ctx.lineTo(4.5, -13);
  ctx.lineTo(4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Metallic center ridge
  ctx.fillStyle = isMul ? '#f59e0b' : '#10b981';
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.lineTo(3.5, -12);
  ctx.lineTo(3, 5);
  ctx.lineTo(0, 5);
  ctx.closePath();
  ctx.fill();

  // Crossguard & Pommel
  ctx.fillStyle = isMul ? '#f59e0b' : '#fbbf24';
  ctx.beginPath();
  ctx.roundRect(-10, 4, 20, 4.5, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#78350f';
  ctx.beginPath();
  ctx.roundRect(-2.5, 8.5, 5, 7, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = isMul ? '#ef4444' : '#38bdf8';
  ctx.beginPath();
  ctx.arc(0, 16, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/** Cel-Shaded Cyan Rune Kite Shield */
export function drawVectorShield(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  timeSec: number
): void {
  ctx.save();
  ctx.translate(x, y + Math.sin(timeSec * 4) * 2.5);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0ea5e9';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(13, -11);
  ctx.quadraticCurveTo(13, 6, 0, 16);
  ctx.quadraticCurveTo(-13, 6, -13, -11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cel-shaded bright left half + inner gold trim
  ctx.fillStyle = '#7dd3fc';
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(-11, -10);
  ctx.quadraticCurveTo(-11, 5, 0, 14);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(4.5, 0);
  ctx.lineTo(0, 7);
  ctx.lineTo(-4.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.restore();
}

/** Dark-Violet Toxic Curse Skull Sigil */
export function drawVectorCurse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  timeSec: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Pulsing cursed rune ring
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 15 + Math.sin(timeSec * 6) * 2, 0, Math.PI * 2);
  ctx.stroke();

  // Skull dome
  ctx.fillStyle = '#e9d5ff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.arc(0, -2, 11, Math.PI * 0.85, Math.PI * 2.15);
  ctx.lineTo(7, 10);
  ctx.lineTo(-7, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing purple sockets
  ctx.fillStyle = '#581c87';
  ctx.beginPath();
  ctx.ellipse(-4, -2, 3.2, 3.6, 0, 0, Math.PI * 2);
  ctx.ellipse(4, -2, 3.2, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c084fc';
  ctx.beginPath();
  ctx.arc(-4, -2, 1.3, 0, Math.PI * 2);
  ctx.arc(4, -2, 1.3, 0, Math.PI * 2);
  ctx.fill();

  // Teeth slits
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-3, 6);
  ctx.lineTo(-3, 10);
  ctx.moveTo(0, 6);
  ctx.lineTo(0, 10);
  ctx.moveTo(3, 6);
  ctx.lineTo(3, 10);
  ctx.stroke();

  ctx.restore();
}

/** Red-Painted Explosive Powder Keg with Iron Hoops & Sizzling Spark Fuse */
export function drawVectorBarrel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  timeSec: number
): void {
  ctx.save();
  ctx.translate(x, y + 2);
  ctx.scale(scale, scale);

  // Keg body
  ctx.fillStyle = '#dc2626';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.roundRect(-12, -13, 24, 25, 6);
  ctx.fill();
  ctx.stroke();

  // Specular highlight stripe
  ctx.fillStyle = 'rgba(254, 202, 202, 0.35)';
  ctx.fillRect(-8, -11, 5, 21);

  // Iron hoops
  ctx.fillStyle = '#475569';
  ctx.fillRect(-12, -7, 24, 3.8);
  ctx.fillRect(-12, 4, 24, 3.8);
  ctx.strokeRect(-12, -7, 24, 3.8);
  ctx.strokeRect(-12, 4, 24, 3.8);

  // Fuse & live spark
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.quadraticCurveTo(5, -20, 10, -18);
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(10, -18, 3.5 + Math.sin(timeSec * 28) * 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Flowing Golden Conquered Pennant Flag */
export function drawVectorFlag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  timeSec: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const wave = Math.sin(timeSec * 6) * 2.5;
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-7, 10);
  ctx.lineTo(-7, -12);
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-6, -11);
  ctx.quadraticCurveTo(4, -12 + wave, 13, -6 - wave);
  ctx.quadraticCurveTo(4, -2 + wave, -6, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Rotating Metallic Wind Turbine Fan (replaces emoji in Draw-to-Save!) */
export function drawVectorTurbine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  dir: 1 | -1,
  timeSec: number
): void {
  ctx.save();
  ctx.translate(x, y);
  // Outer housing
  ctx.fillStyle = '#0c4a6e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Spinning fan blades
  ctx.save();
  ctx.rotate(timeSec * 14 * dir);
  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI * 0.5);
    ctx.beginPath();
    ctx.ellipse(r * 0.44, 0, r * 0.36, r * 0.18, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Center cap
  ctx.fillStyle = '#fef08a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Manga-Style Tilted Comic Impact Text Callout */
export function drawComicCallout(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  fill: string,
  size = 18,
  alpha = 1
): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);
  ctx.rotate(-0.08);
  ctx.font = `900 ${size}px "Segoe UI", "Noto Sans TC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(3.5, size * 0.24);
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = fill;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** Reactive Comic Speech Bubble floating above any 2.5D Stickman! */
export function drawStickmanSpeechBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  tone: 'panic' | 'cheer' | 'idle' = 'cheer'
): void {
  ctx.save();
  ctx.font = '900 11px "Noto Sans TC", system-ui, sans-serif';
  const tw = Math.max(54, ctx.measureText(text).width + 18);
  const bh = 24;
  const bx = Math.max(10, Math.min(750 - tw, x - tw * 0.5));
  const by = Math.max(10, y - bh - 8);
  const bg = tone === 'panic' ? '#fff1f2' : tone === 'idle' ? '#f0f9ff' : '#fefce8';
  const border = tone === 'panic' ? '#f43f5e' : tone === 'idle' ? '#0284c7' : '#d97706';

  ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
  ctx.beginPath();
  ctx.roundRect(bx + 2, by + 3, tw, bh, 10);
  ctx.fill();

  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(bx, by, tw, bh, 10);
  ctx.fill();
  ctx.stroke();

  // Speech pointer tail
  const tailX = Math.max(bx + 12, Math.min(bx + tw - 12, x));
  ctx.beginPath();
  ctx.moveTo(tailX - 5, by + bh - 1);
  ctx.lineTo(tailX, by + bh + 6);
  ctx.lineTo(tailX + 5, by + bh - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + tw * 0.5, by + bh * 0.5 + 0.5);
  ctx.restore();
}
