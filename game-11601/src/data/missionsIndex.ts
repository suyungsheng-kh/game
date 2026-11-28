import { MissionDefinition } from '../types/game';
import { MISSIONS_L01 } from './missionsL01';
import { MISSIONS_L02A } from './missionsL02a';
import { MISSIONS_L02B } from './missionsL02b';
import { MISSIONS_L03 } from './missionsL03';

const RAW_MISSIONS: MissionDefinition[] = [
  ...MISSIONS_L01,
  ...MISSIONS_L02A,
  ...MISSIONS_L02B,
  ...MISSIONS_L03,
];

// Sort cleanly: M01..M20 in numeric order, followed by S01..S06 in numeric order
export const MAIN_MISSIONS: MissionDefinition[] = RAW_MISSIONS.filter(
  (m) => m.type === 'MAIN'
).sort((a, b) => a.id.localeCompare(b.id));

export const SIDE_MISSIONS: MissionDefinition[] = RAW_MISSIONS.filter(
  (m) => m.type === 'SIDE'
).sort((a, b) => a.id.localeCompare(b.id));

export const ALL_MISSIONS: MissionDefinition[] = [...MAIN_MISSIONS, ...SIDE_MISSIONS];
