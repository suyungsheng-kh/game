// 拔插銷救人的角色：把遊戲狀態（pose）轉成共用角色的姿勢與表情
import { drawCharacter } from './stickmanCharacter';
import type { CharacterFace, CharacterPose } from './stickmanCharacter';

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
  scale?: number;
  pose?: StickmanPose;
  facing?: 1 | -1;
  time?: number; // seconds
  hasSword?: boolean;
  isHostage?: boolean;
  isGoblin?: boolean;
  /** 哥布林正在追人 */
  moving?: boolean;
  squashY?: number;
}

const POSE_MAP: Record<StickmanPose, { pose: CharacterPose; face: CharacterFace }> = {
  idle: { pose: 'idle', face: 'calm' },
  walk: { pose: 'walk', face: 'determined' },
  knight: { pose: 'guard', face: 'determined' },
  cheer: { pose: 'cheer', face: 'happy' },
  panic: { pose: 'panic', face: 'scared' },
  burnt: { pose: 'idle', face: 'burnt' },
  bonked: { pose: 'sit', face: 'dizzy' },
  goblin: { pose: 'guard', face: 'angry' },
  hostage: { pose: 'plead', face: 'worried' },
};

/** 角色的頭寬約等於碰撞半徑（15.5），放大後不會穿出牆壁或插銷 */
export const STICKMAN_SCALE = 1.18;

export function drawStickman(ctx: CanvasRenderingContext2D, opts: DrawStickmanOptions): void {
  const { x, y, scale = STICKMAN_SCALE, pose = 'idle', facing = 1, time = 0, hasSword = false, isHostage = false } = opts;
  const isGoblin = opts.isGoblin || pose === 'goblin';
  const mapped = POSE_MAP[pose];
  let bodyPose = mapped.pose;
  let face = mapped.face;
  if (isGoblin && opts.moving) {
    bodyPose = 'walk';
    face = 'shout';
  } else if (!isGoblin && !isHostage) {
    if (pose === 'cheer') face = 'cool';
    if (pose === 'idle' && hasSword) {
      bodyPose = 'guard';
      face = 'determined';
    }
  }
  drawCharacter(ctx, {
    x,
    y,
    scale,
    role: isGoblin ? 'goblin' : isHostage ? 'hostage' : 'hero',
    pose: bodyPose,
    face,
    facing,
    timeSec: time,
    color: isGoblin ? '#ef4444' : undefined,
    headColor: isGoblin ? '#fca5a5' : undefined,
    item: isGoblin ? 'club' : hasSword || pose === 'knight' ? 'sword' : 'none',
    swordTier: 2,
    headScale: 1.1,
    squashY: opts.squashY,
  });
}
