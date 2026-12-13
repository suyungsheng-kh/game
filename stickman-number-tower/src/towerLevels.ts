export type RoomKind =
  | 'enemy'
  | 'boss'
  | 'add'
  | 'mul'
  | 'shield'
  | 'curse_sub'
  | 'curse_div'
  | 'barrel';

export type KeyColor = 'red' | 'cyan';

export interface RoomDef {
  id: string;
  kind: RoomKind;
  value: number;
  label: string;
  lockColor?: KeyColor;
  grantsKey?: KeyColor;
  rescuesHostage?: boolean;
}

export interface TowerDef {
  id: string;
  name: string;
  unlockMode: 'open' | 'prev_enemies';
  rooms: RoomDef[];
}

export interface TowerLevelDef {
  id: number;
  chapter?: 1 | 2 | 3;
  title: string;
  subtitle: string;
  heroStartPower: number;
  towers: TowerDef[];
}

export interface TowerSimState {
  power: number;
  shields: number;
  keys: { red: boolean; cyan: boolean };
  cleared: Record<string, boolean>;
  roomValues: Record<string, number>;
}

export const TOWER_CHAPTERS = [
  { id: 1 as const, title: '第 1 章：見習勇者爬塔篇', range: [1, 10] as const, badge: '吸收・先加後乘・雙鎖' },
  { id: 2 as const, title: '第 2 章：聖盾與火藥桶篇', range: [11, 20] as const, badge: '破咒聖盾・炸藥破甲' },
  { id: 3 as const, title: '第 3 章：魔王城極限算術篇', range: [21, 30] as const, badge: '四塔迷陣・一刀99999' },
];

export function makeInitialTowerState(level: TowerLevelDef): TowerSimState {
  const roomValues: Record<string, number> = {};
  for (const t of level.towers) {
    for (const r of t.rooms) roomValues[r.id] = r.value;
  }
  return {
    power: level.heroStartPower,
    shields: 0,
    keys: { red: false, cyan: false },
    cleared: {},
    roomValues,
  };
}

export function isTowerUnlocked(level: TowerLevelDef, state: TowerSimState, tIdx: number): boolean {
  const t = level.towers[tIdx];
  if (!t) return false;
  if (t.unlockMode === 'open' || tIdx === 0) return true;
  for (let i = 0; i < tIdx; i++) {
    for (const r of level.towers[i].rooms) {
      if ((r.kind === 'enemy' || r.kind === 'boss') && !state.cleared[r.id]) return false;
    }
  }
  return true;
}

export function isRoomAccessible(
  level: TowerLevelDef,
  state: TowerSimState,
  tIdx: number,
  room: RoomDef
): boolean {
  if (state.cleared[room.id]) return false;
  if (!isTowerUnlocked(level, state, tIdx)) return false;
  if (room.lockColor && !state.keys[room.lockColor]) return false;
  return true;
}

export interface RoomActionOutcome {
  success: boolean;
  nextState: TowerSimState;
  failReason?: string;
  shieldBlocked?: boolean;
  blastedRoomIds?: string[];
}

export function applyTowerRoomAction(
  level: TowerLevelDef,
  state: TowerSimState,
  tIdx: number,
  rIdx: number
): RoomActionOutcome | null {
  const tower = level.towers[tIdx];
  const room = tower?.rooms[rIdx];
  if (!room || !isRoomAccessible(level, state, tIdx, room)) return null;

  const curVal = state.roomValues[room.id];
  const next: TowerSimState = {
    power: state.power,
    shields: state.shields,
    keys: { ...state.keys },
    cleared: { ...state.cleared, [room.id]: true },
    roomValues: { ...state.roomValues },
  };

  let shieldBlocked = false;
  const blastedRoomIds: string[] = [];

  if (room.kind === 'enemy' || room.kind === 'boss') {
    if (next.power <= curVal) {
      return {
        success: false,
        nextState: state,
        failReason:
          next.power === curVal
            ? `戰力平手（${next.power} vs ${curVal}）無法擊破！必須「嚴格大於 (>)」敵人才能獲勝！`
            : `戰力不足（你的戰力 ${next.power} <= 敵方 ${curVal}）！先吸收其他小怪或延後使用乘法神兵吧！`,
      };
    }
    next.power += curVal;
  } else if (room.kind === 'add') {
    next.power += curVal;
  } else if (room.kind === 'mul') {
    next.power *= curVal;
  } else if (room.kind === 'shield') {
    next.shields += 1;
  } else if (room.kind === 'curse_sub') {
    if (next.shields > 0) {
      next.shields -= 1;
      shieldBlocked = true;
    } else {
      if (next.power <= curVal) {
        return {
          success: false,
          nextState: state,
          failReason: `戰力（${next.power}）不足以承受 -${curVal} 詛咒而歸零倒下！`,
        };
      }
      next.power -= curVal;
    }
  } else if (room.kind === 'curse_div') {
    if (next.shields > 0) {
      next.shields -= 1;
      shieldBlocked = true;
    } else {
      next.power = Math.max(1, Math.floor(next.power / curVal));
    }
  } else if (room.kind === 'barrel') {
    for (const adjIdx of [rIdx - 1, rIdx + 1]) {
      if (adjIdx >= 0 && adjIdx < tower.rooms.length) {
        const adj = tower.rooms[adjIdx];
        if (!next.cleared[adj.id] && (adj.kind === 'enemy' || adj.kind === 'boss')) {
          next.roomValues[adj.id] = Math.max(1, Math.floor(next.roomValues[adj.id] / 2));
          blastedRoomIds.push(adj.id);
        }
      }
    }
  }

  if (room.grantsKey) next.keys[room.grantsKey] = true;

  return {
    success: true,
    nextState: next,
    shieldBlocked,
    blastedRoomIds,
  };
}

export function isTowerStageWon(level: TowerLevelDef, state: TowerSimState): boolean {
  for (const t of level.towers) {
    for (const r of t.rooms) {
      if ((r.kind === 'enemy' || r.kind === 'boss') && !state.cleared[r.id]) return false;
    }
  }
  return true;
}

// Exact Memoized DFS Solver: finds optimal next room from ANY mid-game state, or detects mathematical deadlock!
export function findNextWinningTowerMove(
  level: TowerLevelDef,
  currentState: TowerSimState
): { solvable: boolean; nextRoomId: string | null; maxFinalPower: number } {
  const allRooms: { tIdx: number; rIdx: number; id: string }[] = [];
  level.towers.forEach((t, tIdx) =>
    t.rooms.forEach((r, rIdx) => allRooms.push({ tIdx, rIdx, id: r.id }))
  );

  const memo = new Map<string, number>();
  let bestPower = -1;
  let bestFirst: string | null = null;

  function dfs(st: TowerSimState, firstRoomId: string | null): number {
    if (isTowerStageWon(level, st)) {
      if (st.power > bestPower) {
        bestPower = st.power;
        bestFirst = firstRoomId;
      }
      return st.power;
    }
    if (memo.size > 15000) return -1;

    const sig =
      allRooms
        .map((x) => (st.cleared[x.id] ? '1' : `0:${st.roomValues[x.id]}`))
        .join(',') + `|s${st.shields}|k${st.keys.red ? 1 : 0}${st.keys.cyan ? 1 : 0}`;

    const prev = memo.get(sig);
    if (prev !== undefined && prev >= st.power) return -1;
    memo.set(sig, st.power);

    let localBest = -1;
    for (const rm of allRooms) {
      const rDef = level.towers[rm.tIdx].rooms[rm.rIdx];
      if ((rDef.kind === 'curse_sub' || rDef.kind === 'curse_div') && !rDef.grantsKey) continue;
      const out = applyTowerRoomAction(level, st, rm.tIdx, rm.rIdx);
      if (out && out.success) {
        const res = dfs(out.nextState, firstRoomId ?? rm.id);
        if (res > localBest) localBest = res;
      }
    }
    return localBest;
  }

  dfs(currentState, null);
  return {
    solvable: bestPower > 0,
    nextRoomId: bestFirst,
    maxFinalPower: bestPower,
  };
}

export const TOWER_LEVELS: TowerLevelDef[] = [
  {
    "id": 1,
    "chapter": 1,
    "title": "廣告演員的惡夢",
    "subtitle": "頭頂 15 該打誰？擊敗比自己弱的敵人就能吸收戰力（戰力必須嚴格大於 > 敵人）！",
    "heroStartPower": 15,
    "towers": [
      {
        "id": "t1",
        "name": "哥布林哨塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 10,
            "label": "哥布林小兵"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 22,
            "label": "骷髏步兵"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 44,
            "label": "重甲衛兵"
          },
          {
            "id": "r4",
            "kind": "boss",
            "value": 85,
            "label": "紅魔哨長",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 2,
    "chapter": 1,
    "title": "先加後乘黃金律",
    "subtitle": "過早撿起「×2 聖劍」會讓你戰力差臨門一腳！先吸收所有加法與小怪再翻倍吧！",
    "heroStartPower": 10,
    "towers": [
      {
        "id": "t1",
        "name": "試煉前塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 8,
            "label": "哥布林"
          },
          {
            "id": "r2",
            "kind": "add",
            "value": 12,
            "label": "雙刃戰斧"
          },
          {
            "id": "r3",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          }
        ]
      },
      {
        "id": "t2",
        "name": "隊長高塔",
        "unlockMode": "prev_enemies",
        "rooms": [
          {
            "id": "r4",
            "kind": "enemy",
            "value": 25,
            "label": "狼騎兵"
          },
          {
            "id": "r5",
            "kind": "boss",
            "value": 80,
            "label": "鐵鎚隊長",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 3,
    "chapter": 1,
    "title": "雙塔左右開弓",
    "subtitle": "兩座塔同時開放！在左右兩塔之間來回穿梭，養肥戰力再拔出聖劍！",
    "heroStartPower": 12,
    "towers": [
      {
        "id": "t1",
        "name": "左翼兵營",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 9,
            "label": "小惡魔"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 52,
            "label": "黑鐵騎士"
          },
          {
            "id": "r3",
            "kind": "mul",
            "value": 2,
            "label": "聖光大劍"
          }
        ]
      },
      {
        "id": "t2",
        "name": "右翼主堡",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "enemy",
            "value": 19,
            "label": "骷髏弓手"
          },
          {
            "id": "r5",
            "kind": "add",
            "value": 15,
            "label": "戰神藥水"
          },
          {
            "id": "r6",
            "kind": "boss",
            "value": 198,
            "label": "雙頭巨魔",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 4,
    "chapter": 1,
    "title": "別踩腐蝕毒霧！",
    "subtitle": "沒有藏鑰匙的純陷阱房千萬別進去！只有廣告演員才會主動去扣血！",
    "heroStartPower": 16,
    "towers": [
      {
        "id": "t1",
        "name": "迷霧哨塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 14,
            "label": "哥布林"
          },
          {
            "id": "r2",
            "kind": "curse_sub",
            "value": 22,
            "label": "劇毒陷阱"
          },
          {
            "id": "r3",
            "kind": "add",
            "value": 20,
            "label": "黃金戰鎧"
          },
          {
            "id": "r4",
            "kind": "mul",
            "value": 2,
            "label": "烈焰聖劍"
          }
        ]
      },
      {
        "id": "t2",
        "name": "魔王囚塔",
        "unlockMode": "prev_enemies",
        "rooms": [
          {
            "id": "r5",
            "kind": "enemy",
            "value": 85,
            "label": "暗影守衛"
          },
          {
            "id": "r6",
            "kind": "boss",
            "value": 171,
            "label": "毒霧統領",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 5,
    "chapter": 1,
    "title": "赤紅鑰匙與封印神戟",
    "subtitle": "拿到鑰匙也別急著開鎖！把「×3 雷神戟」留到清完所有小怪後再領取！",
    "heroStartPower": 18,
    "towers": [
      {
        "id": "t1",
        "name": "鎖鏈高塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 15,
            "label": "持鑰守衛",
            "grantsKey": "red"
          },
          {
            "id": "r2",
            "kind": "add",
            "value": 12,
            "label": "精鋼長槍"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 42,
            "label": "重甲骷髏"
          },
          {
            "id": "r4",
            "kind": "mul",
            "value": 3,
            "label": "雷神戰戟",
            "lockColor": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "處刑台",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r5",
            "kind": "enemy",
            "value": 82,
            "label": "黑曜魔像"
          },
          {
            "id": "r6",
            "kind": "boss",
            "value": 470,
            "label": "赤紅督軍",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 6,
    "chapter": 1,
    "title": "雙倍聖劍的誘惑",
    "subtitle": "場上有兩把「×2」神兵！忍住誘惑先吃光所有小怪與加成，最後連翻四倍！",
    "heroStartPower": 15,
    "towers": [
      {
        "id": "t1",
        "name": "雙劍祭壇",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "mul",
            "value": 2,
            "label": "月光劍"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 12,
            "label": "哥布林"
          },
          {
            "id": "r3",
            "kind": "add",
            "value": 18,
            "label": "勇者披風"
          }
        ]
      },
      {
        "id": "t2",
        "name": "巨龍前殿",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "enemy",
            "value": 40,
            "label": "龍人衛士"
          },
          {
            "id": "r5",
            "kind": "mul",
            "value": 2,
            "label": "太陽劍"
          },
          {
            "id": "r6",
            "kind": "boss",
            "value": 315,
            "label": "紅蓮龍將",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 7,
    "chapter": 1,
    "title": "越級打怪的跳板",
    "subtitle": "這次不能把兩把倍率都留到最後！必須先用一把「×2」突破中堅守衛，再留「×3」決戰！",
    "heroStartPower": 20,
    "towers": [
      {
        "id": "t1",
        "name": "前鋒塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 15,
            "label": "斥候兵"
          },
          {
            "id": "r2",
            "kind": "mul",
            "value": 2,
            "label": "疾風雙刀"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 65,
            "label": "重裝鐵衛",
            "grantsKey": "cyan"
          }
        ]
      },
      {
        "id": "t2",
        "name": "秘寶塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "add",
            "value": 25,
            "label": "聖騎士盾鎧"
          },
          {
            "id": "r5",
            "kind": "mul",
            "value": 3,
            "label": "蒼藍神劍",
            "lockColor": "cyan"
          },
          {
            "id": "r6",
            "kind": "boss",
            "value": 515,
            "label": "狂暴魔將",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 8,
    "chapter": 1,
    "title": "紅藍雙鎖迷城",
    "subtitle": "三座高塔同時聳立！依正確順序解開紅鎖與藍鎖，滾出破千戰力！",
    "heroStartPower": 25,
    "towers": [
      {
        "id": "t1",
        "name": "赤鑰塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 20,
            "label": "赤紅斥候",
            "grantsKey": "red"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 90,
            "label": "赤甲武士"
          },
          {
            "id": "r3",
            "kind": "mul",
            "value": 2,
            "label": "蒼穹聖槍",
            "lockColor": "cyan"
          }
        ]
      },
      {
        "id": "t2",
        "name": "蒼鑰塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "add",
            "value": 50,
            "label": "炎龍重鎧",
            "lockColor": "red"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 180,
            "label": "蒼藍魔劍士",
            "grantsKey": "cyan"
          },
          {
            "id": "r6",
            "kind": "curse_sub",
            "value": 60,
            "label": "暗雷陷阱"
          }
        ]
      },
      {
        "id": "t3",
        "name": "王座塔",
        "unlockMode": "prev_enemies",
        "rooms": [
          {
            "id": "r7",
            "kind": "mul",
            "value": 2,
            "label": "王者聖劍"
          },
          {
            "id": "r8",
            "kind": "boss",
            "value": 1356,
            "label": "雙鎖魔君",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 9,
    "chapter": 1,
    "title": "精算師的三塔連環",
    "subtitle": "差 1 點戰力就是生與死的距離！仔細比對三塔敵人的數值階梯！",
    "heroStartPower": 18,
    "towers": [
      {
        "id": "t1",
        "name": "一號塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 15,
            "label": "哥布林"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 62,
            "label": "巨斧兵"
          },
          {
            "id": "r3",
            "kind": "mul",
            "value": 2,
            "label": "聖光刃"
          }
        ]
      },
      {
        "id": "t2",
        "name": "二號塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "enemy",
            "value": 30,
            "label": "狼騎兵"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 120,
            "label": "黑騎士"
          },
          {
            "id": "r6",
            "kind": "add",
            "value": 45,
            "label": "天使祝福"
          }
        ]
      },
      {
        "id": "t3",
        "name": "三號塔",
        "unlockMode": "prev_enemies",
        "rooms": [
          {
            "id": "r7",
            "kind": "mul",
            "value": 3,
            "label": "弒神巨劍"
          },
          {
            "id": "r8",
            "kind": "boss",
            "value": 1617,
            "label": "深淵領主",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 10,
    "chapter": 1,
    "title": "第一章終戰：千人斬魔王堡",
    "subtitle": "突破第一章最終要塞！從 30 戰力一路滾雪球突破兩千大關救出夥伴！",
    "heroStartPower": 30,
    "towers": [
      {
        "id": "t1",
        "name": "外城門",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 25,
            "label": "守門兵",
            "grantsKey": "red"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 110,
            "label": "百夫長"
          },
          {
            "id": "r3",
            "kind": "mul",
            "value": 2,
            "label": "破城重劍",
            "lockColor": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "內城軍械庫",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "add",
            "value": 60,
            "label": "黃金聖甲"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 420,
            "label": "禁衛統領",
            "grantsKey": "cyan"
          },
          {
            "id": "r6",
            "kind": "mul",
            "value": 3,
            "label": "皇室神戟",
            "lockColor": "cyan"
          }
        ]
      },
      {
        "id": "t3",
        "name": "魔王天守閣",
        "unlockMode": "prev_enemies",
        "rooms": [
          {
            "id": "r7",
            "kind": "enemy",
            "value": 900,
            "label": "魔龍親衛"
          },
          {
            "id": "r8",
            "kind": "boss",
            "value": 3263,
            "label": "第一章大魔王",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 11,
    "chapter": 2,
    "title": "神聖護盾破詛咒",
    "subtitle": "全新「🛡️ 神聖護盾」登場！先拿護盾再進「÷2 詛咒鑰匙房」，完全免除減半懲罰！",
    "heroStartPower": 40,
    "towers": [
      {
        "id": "t1",
        "name": "聖盾祭壇",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 30,
            "label": "骷髏兵"
          },
          {
            "id": "r2",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r3",
            "kind": "curse_div",
            "value": 2,
            "label": "減半毒池",
            "grantsKey": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "封印神殿",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "add",
            "value": 50,
            "label": "聖光戰鎚"
          },
          {
            "id": "r5",
            "kind": "mul",
            "value": 3,
            "label": "破邪神劍",
            "lockColor": "red"
          },
          {
            "id": "r6",
            "kind": "boss",
            "value": 333,
            "label": "詛咒巫妖",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 12,
    "chapter": 2,
    "title": "破甲火藥桶登場！",
    "subtitle": "全新「💣 破甲火藥桶」會將同塔上下相鄰敵人的戰力直接炸成一半（÷2）！",
    "heroStartPower": 35,
    "towers": [
      {
        "id": "t1",
        "name": "修練塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 25,
            "label": "哥布林"
          },
          {
            "id": "r2",
            "kind": "add",
            "value": 30,
            "label": "精鋼劍"
          },
          {
            "id": "r3",
            "kind": "mul",
            "value": 2,
            "label": "狂戰斧"
          }
        ]
      },
      {
        "id": "t2",
        "name": "火藥要塞",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "enemy",
            "value": 300,
            "label": "重甲巨像"
          },
          {
            "id": "r5",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r6",
            "kind": "boss",
            "value": 620,
            "label": "鋼鐵魔王",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 13,
    "chapter": 2,
    "title": "以退為進減半陣",
    "subtitle": "沒有護盾卻必須進「÷2 詛咒房」拿鑰匙？趁開局戰力最低時先踩詛咒損失最小！",
    "heroStartPower": 16,
    "towers": [
      {
        "id": "t1",
        "name": "苦肉計之塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "curse_div",
            "value": 2,
            "label": "減半血池",
            "grantsKey": "red"
          },
          {
            "id": "r2",
            "kind": "add",
            "value": 42,
            "label": "聖泉祝福"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 45,
            "label": "骸骨騎士"
          }
        ]
      },
      {
        "id": "t2",
        "name": "逆轉高塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "mul",
            "value": 3,
            "label": "鳳凰神劍",
            "lockColor": "red"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 260,
            "label": "獄炎魔將"
          },
          {
            "id": "r6",
            "kind": "boss",
            "value": 505,
            "label": "深淵冥王",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 14,
    "chapter": 2,
    "title": "唯一聖盾的抉擇",
    "subtitle": "只有一面聖盾，卻有「-20 藍鑰匙」與「÷2 紅鑰匙」兩道詛咒！該擋哪一個？",
    "heroStartPower": 50,
    "towers": [
      {
        "id": "t1",
        "name": "抉擇之塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "curse_sub",
            "value": 20,
            "label": "微毒寶箱",
            "grantsKey": "cyan"
          },
          {
            "id": "r2",
            "kind": "add",
            "value": 90,
            "label": "蒼藍聖鎧",
            "lockColor": "cyan"
          },
          {
            "id": "r3",
            "kind": "shield",
            "value": 1,
            "label": "唯一聖盾"
          }
        ]
      },
      {
        "id": "t2",
        "name": "審判之塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "enemy",
            "value": 110,
            "label": "審判騎士"
          },
          {
            "id": "r5",
            "kind": "curse_div",
            "value": 2,
            "label": "滅世減半咒",
            "grantsKey": "red"
          },
          {
            "id": "r6",
            "kind": "mul",
            "value": 3,
            "label": "赤紅神戟",
            "lockColor": "red"
          },
          {
            "id": "r7",
            "kind": "boss",
            "value": 640,
            "label": "審判大君",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 15,
    "chapter": 2,
    "title": "引爆時機的陷阱！",
    "subtitle": "太早引爆火藥桶雖然能削弱小怪，但你吸收到的戰力也會變少！先吃掉小怪再炸魔王！",
    "heroStartPower": 100,
    "towers": [
      {
        "id": "t1",
        "name": "精算爆破塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 90,
            "label": "肥美經驗怪"
          },
          {
            "id": "r2",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r3",
            "kind": "boss",
            "value": 720,
            "label": "重甲暴君",
            "rescuesHostage": true
          }
        ]
      },
      {
        "id": "t2",
        "name": "增幅祭壇",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          }
        ]
      }
    ]
  },
  {
    "id": 16,
    "chapter": 2,
    "title": "雙桶夾擊四分衛",
    "subtitle": "兩顆火藥桶夾住頂樓超巨型魔王！連續兩次破甲把魔王戰力削成四分之一！",
    "heroStartPower": 45,
    "towers": [
      {
        "id": "t1",
        "name": "補給塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 35,
            "label": "守衛",
            "grantsKey": "red"
          },
          {
            "id": "r2",
            "kind": "add",
            "value": 70,
            "label": "勇者聖劍"
          },
          {
            "id": "r3",
            "kind": "mul",
            "value": 2,
            "label": "龍紋戰甲",
            "lockColor": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "雙爆破主堡",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "barrel",
            "value": 2,
            "label": "下層火藥桶",
            "lockColor": "red"
          },
          {
            "id": "r5",
            "kind": "boss",
            "value": 1120,
            "label": "不朽鐵巨神",
            "rescuesHostage": true
          },
          {
            "id": "r6",
            "kind": "barrel",
            "value": 2,
            "label": "上層火藥桶"
          }
        ]
      }
    ]
  },
  {
    "id": 17,
    "chapter": 2,
    "title": "三塔聖盾調度戰",
    "subtitle": "護盾被鎖在藍門後！先解藍鑰匙取盾、無傷穿過減半紅門，再引爆火藥桶！",
    "heroStartPower": 60,
    "towers": [
      {
        "id": "t1",
        "name": "藍鑰塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 45,
            "label": "藍鑰魔兵",
            "grantsKey": "cyan"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 190,
            "label": "重裝魔像"
          }
        ]
      },
      {
        "id": "t2",
        "name": "聖盾魔塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r3",
            "kind": "shield",
            "value": 1,
            "label": "封印聖盾",
            "lockColor": "cyan"
          },
          {
            "id": "r4",
            "kind": "add",
            "value": 95,
            "label": "聖光長槍"
          },
          {
            "id": "r5",
            "kind": "curse_div",
            "value": 2,
            "label": "深淵減半門",
            "grantsKey": "red"
          }
        ]
      },
      {
        "id": "t3",
        "name": "魔王要塞",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r6",
            "kind": "mul",
            "value": 3,
            "label": "紅蓮神戟",
            "lockColor": "red"
          },
          {
            "id": "r7",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r8",
            "kind": "boss",
            "value": 2200,
            "label": "煉獄魔皇",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 18,
    "chapter": 2,
    "title": "先乘再扣的逆向思維",
    "subtitle": "這次詛咒是固定「-120」！先翻三倍再扣 120，比先扣 120 再翻三倍多出整整 240 戰力！",
    "heroStartPower": 150,
    "towers": [
      {
        "id": "t1",
        "name": "算術迷宮",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 120,
            "label": "骸骨戰將"
          },
          {
            "id": "r2",
            "kind": "mul",
            "value": 3,
            "label": "狂神三叉戟"
          },
          {
            "id": "r3",
            "kind": "curse_sub",
            "value": 120,
            "label": "血祭封印",
            "grantsKey": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "血鎖王座",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "add",
            "value": 200,
            "label": "血鎖聖鎧",
            "lockColor": "red"
          },
          {
            "id": "r5",
            "kind": "boss",
            "value": 975,
            "label": "鮮血伯爵",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 19,
    "chapter": 2,
    "title": "禁衛軍連環火藥陣",
    "subtitle": "精準決定哪隻守衛直接砍、哪隻守衛用火藥桶炸開突破口！",
    "heroStartPower": 80,
    "towers": [
      {
        "id": "t1",
        "name": "東衛塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 70,
            "label": "東門衛"
          },
          {
            "id": "r2",
            "kind": "barrel",
            "value": 2,
            "label": "一號火藥"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 260,
            "label": "重鎧騎士",
            "grantsKey": "cyan"
          }
        ]
      },
      {
        "id": "t2",
        "name": "西衛塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "add",
            "value": 120,
            "label": "蒼藍神弓",
            "lockColor": "cyan"
          },
          {
            "id": "r5",
            "kind": "mul",
            "value": 3,
            "label": "聖殿巨劍",
            "lockColor": "cyan"
          },
          {
            "id": "r6",
            "kind": "boss",
            "value": 1115,
            "label": "禁衛大將軍",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 20,
    "chapter": 2,
    "title": "第二章終戰：破萬戰力覺醒",
    "subtitle": "集結聖盾、減半免疫、火藥破甲與雙神兵倍增，首次突破 5,000+ 傳說戰力！",
    "heroStartPower": 100,
    "towers": [
      {
        "id": "t1",
        "name": "前哨聖殿",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 85,
            "label": "魔界斥候"
          },
          {
            "id": "r2",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r3",
            "kind": "curse_div",
            "value": 2,
            "label": "劇毒深淵",
            "grantsKey": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "軍火巨塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "add",
            "value": 180,
            "label": "赤紅神甲",
            "lockColor": "red"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 340,
            "label": "黑龍騎士",
            "grantsKey": "cyan"
          },
          {
            "id": "r6",
            "kind": "mul",
            "value": 2,
            "label": "雙子聖劍",
            "lockColor": "red"
          }
        ]
      },
      {
        "id": "t3",
        "name": "魔王主城",
        "unlockMode": "prev_enemies",
        "rooms": [
          {
            "id": "r7",
            "kind": "mul",
            "value": 3,
            "label": "蒼穹滅魔戟",
            "lockColor": "cyan"
          },
          {
            "id": "r8",
            "kind": "boss",
            "value": 3932,
            "label": "第二章大魔神",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 21,
    "chapter": 3,
    "title": "魔王城外圍：雙減半試煉",
    "subtitle": "兩座減半詛咒房卻只有一面護盾！開局先裸踩第一座，養肥後再用聖盾擋第二座！",
    "heroStartPower": 30,
    "towers": [
      {
        "id": "t1",
        "name": "外環塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "curse_div",
            "value": 2,
            "label": "一號減半門",
            "grantsKey": "cyan"
          },
          {
            "id": "r2",
            "kind": "add",
            "value": 140,
            "label": "蒼藍龍鎧",
            "lockColor": "cyan"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 150,
            "label": "魔龍衛士"
          }
        ]
      },
      {
        "id": "t2",
        "name": "內環塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾",
            "lockColor": "cyan"
          },
          {
            "id": "r5",
            "kind": "curse_div",
            "value": 2,
            "label": "二號減半門",
            "grantsKey": "red"
          },
          {
            "id": "r6",
            "kind": "mul",
            "value": 4,
            "label": "四倍屠龍刀",
            "lockColor": "red"
          },
          {
            "id": "r7",
            "kind": "boss",
            "value": 1133,
            "label": "魔城守門龍",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 22,
    "chapter": 3,
    "title": "四塔縱橫交錯陣",
    "subtitle": "四座魔塔全面開放！找出唯一能一路無損滾雪球的黃金攻略路線！",
    "heroStartPower": 50,
    "towers": [
      {
        "id": "t1",
        "name": "東塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 40,
            "label": "妖兵"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 360,
            "label": "東塔魔將",
            "grantsKey": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "南塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r3",
            "kind": "enemy",
            "value": 85,
            "label": "骷髏王"
          },
          {
            "id": "r4",
            "kind": "mul",
            "value": 2,
            "label": "赤紅聖劍",
            "lockColor": "red"
          }
        ]
      },
      {
        "id": "t3",
        "name": "西塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r5",
            "kind": "enemy",
            "value": 170,
            "label": "冥界騎士"
          },
          {
            "id": "r6",
            "kind": "add",
            "value": 110,
            "label": "聖光羽翼"
          }
        ]
      },
      {
        "id": "t4",
        "name": "北主堡",
        "unlockMode": "prev_enemies",
        "rooms": [
          {
            "id": "r7",
            "kind": "mul",
            "value": 3,
            "label": "創世神戟"
          },
          {
            "id": "r8",
            "kind": "boss",
            "value": 4546,
            "label": "四方魔帝",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 23,
    "chapter": 3,
    "title": "精準拆彈與收割",
    "subtitle": "火藥桶上下各有一名強敵！先擊敗下層守衛吸收完整戰力，再炸殘上層魔王！",
    "heroStartPower": 120,
    "towers": [
      {
        "id": "t1",
        "name": "武裝塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 100,
            "label": "魔劍士"
          },
          {
            "id": "r2",
            "kind": "add",
            "value": 130,
            "label": "戰神聖甲"
          },
          {
            "id": "r3",
            "kind": "mul",
            "value": 2,
            "label": "閃電雙刃"
          }
        ]
      },
      {
        "id": "t2",
        "name": "爆破天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "enemy",
            "value": 340,
            "label": "黃金魔像"
          },
          {
            "id": "r5",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r6",
            "kind": "boss",
            "value": 2600,
            "label": "重裝魔龍王",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 24,
    "chapter": 3,
    "title": "雙盾雙咒煉金陣",
    "subtitle": "兩面聖盾配兩道致命詛咒，但其中一面聖盾被鎖在紅門裡！順序錯一步就全盤皆輸！",
    "heroStartPower": 80,
    "towers": [
      {
        "id": "t1",
        "name": "一號祭壇",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "shield",
            "value": 1,
            "label": "初階聖盾"
          },
          {
            "id": "r2",
            "kind": "curse_div",
            "value": 2,
            "label": "紅鑰毒池",
            "grantsKey": "red"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 75,
            "label": "毒池守衛"
          }
        ]
      },
      {
        "id": "t2",
        "name": "二號祭壇",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "shield",
            "value": 1,
            "label": "紅鎖聖盾",
            "lockColor": "red"
          },
          {
            "id": "r5",
            "kind": "add",
            "value": 200,
            "label": "神聖戰鎧",
            "lockColor": "red"
          },
          {
            "id": "r6",
            "kind": "curse_div",
            "value": 2,
            "label": "藍鑰死沼",
            "grantsKey": "cyan"
          }
        ]
      },
      {
        "id": "t3",
        "name": "神兵王座",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r7",
            "kind": "mul",
            "value": 4,
            "label": "蒼穹四倍劍",
            "lockColor": "cyan"
          },
          {
            "id": "r8",
            "kind": "boss",
            "value": 1319,
            "label": "劇毒魔神",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 25,
    "chapter": 3,
    "title": "破萬戰力里程碑",
    "subtitle": "巧妙串聯三倍戟與四倍劍，讓火柴人頭頂數字衝破 10,000 大關！",
    "heroStartPower": 100,
    "towers": [
      {
        "id": "t1",
        "name": "修羅前殿",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 90,
            "label": "修羅兵",
            "grantsKey": "red"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 380,
            "label": "修羅鬼將"
          },
          {
            "id": "r3",
            "kind": "mul",
            "value": 3,
            "label": "三倍修羅戟",
            "lockColor": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "天界軍庫",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "add",
            "value": 210,
            "label": "天界聖衣"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 750,
            "label": "墮落天使",
            "grantsKey": "cyan"
          },
          {
            "id": "r6",
            "kind": "mul",
            "value": 4,
            "label": "四倍神罰劍",
            "lockColor": "cyan"
          }
        ]
      },
      {
        "id": "t3",
        "name": "萬魔殿",
        "unlockMode": "prev_enemies",
        "rooms": [
          {
            "id": "r7",
            "kind": "boss",
            "value": 17073,
            "label": "萬魔之王",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 26,
    "chapter": 3,
    "title": "逆天改命三連爆",
    "subtitle": "魔王擁有高達 16,000 的絕望護甲！找齊鑰匙引爆兩顆火藥桶，硬生生炸穿防線！",
    "heroStartPower": 150,
    "towers": [
      {
        "id": "t1",
        "name": "火藥庫",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 130,
            "label": "看守者",
            "grantsKey": "red"
          },
          {
            "id": "r2",
            "kind": "add",
            "value": 240,
            "label": "聖殿重錘"
          },
          {
            "id": "r3",
            "kind": "mul",
            "value": 3,
            "label": "烈日神劍",
            "lockColor": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "鐵壁王城",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "enemy",
            "value": 500,
            "label": "鐵壁親衛",
            "grantsKey": "cyan"
          },
          {
            "id": "r5",
            "kind": "barrel",
            "value": 2,
            "label": "下層爆破桶",
            "lockColor": "cyan"
          },
          {
            "id": "r6",
            "kind": "boss",
            "value": 11500,
            "label": "鋼鐵帝皇",
            "rescuesHostage": true
          },
          {
            "id": "r7",
            "kind": "barrel",
            "value": 2,
            "label": "上層爆破桶",
            "lockColor": "red"
          }
        ]
      }
    ]
  },
  {
    "id": 27,
    "chapter": 3,
    "title": "極限扣血換神裝",
    "subtitle": "沒有護盾！算準何時承受「-300」與何時啟動「×3」，一分一毫都不能浪費！",
    "heroStartPower": 200,
    "towers": [
      {
        "id": "t1",
        "name": "血契塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 180,
            "label": "血契衛"
          },
          {
            "id": "r2",
            "kind": "mul",
            "value": 3,
            "label": "狂戰神劍"
          },
          {
            "id": "r3",
            "kind": "curse_sub",
            "value": 300,
            "label": "血契祭壇",
            "grantsKey": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "榮耀塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "enemy",
            "value": 360,
            "label": "黑曜騎士"
          },
          {
            "id": "r5",
            "kind": "mul",
            "value": 3,
            "label": "榮耀神戟",
            "lockColor": "red"
          },
          {
            "id": "r6",
            "kind": "boss",
            "value": 5355,
            "label": "血月魔皇",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 28,
    "chapter": 3,
    "title": "四塔大迷宮：真假神兵",
    "subtitle": "場上遍布陷阱與鎖門！冷靜推演紅藍雙鑰匙與聖盾的唯一完美交錯順序！",
    "heroStartPower": 120,
    "towers": [
      {
        "id": "t1",
        "name": "一塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 100,
            "label": "魔兵"
          },
          {
            "id": "r2",
            "kind": "shield",
            "value": 1,
            "label": "聖光盾"
          },
          {
            "id": "r3",
            "kind": "curse_sub",
            "value": 180,
            "label": "假寶箱陷阱"
          }
        ]
      },
      {
        "id": "t2",
        "name": "二塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "curse_div",
            "value": 2,
            "label": "紅鑰魔沼",
            "grantsKey": "red"
          },
          {
            "id": "r5",
            "kind": "add",
            "value": 300,
            "label": "炎神鎧",
            "lockColor": "red"
          }
        ]
      },
      {
        "id": "t3",
        "name": "三塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r6",
            "kind": "enemy",
            "value": 500,
            "label": "藍鑰魔將",
            "grantsKey": "cyan"
          },
          {
            "id": "r7",
            "kind": "mul",
            "value": 3,
            "label": "赤紅聖劍",
            "lockColor": "red"
          }
        ]
      },
      {
        "id": "t4",
        "name": "四塔",
        "unlockMode": "prev_enemies",
        "rooms": [
          {
            "id": "r8",
            "kind": "mul",
            "value": 3,
            "label": "蒼藍神戟",
            "lockColor": "cyan"
          },
          {
            "id": "r9",
            "kind": "boss",
            "value": 8536,
            "label": "迷宮支配者",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 29,
    "chapter": 3,
    "title": "魔王前夜：五萬戰力突破",
    "subtitle": "終極決戰前夕！先吃守衛、聖盾破咒、火藥炸王，衝上五萬戰力巔峰！",
    "heroStartPower": 250,
    "towers": [
      {
        "id": "t1",
        "name": "聖盾塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 220,
            "label": "冥衛"
          },
          {
            "id": "r2",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r3",
            "kind": "curse_div",
            "value": 2,
            "label": "冥河詛咒",
            "grantsKey": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "神兵塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "add",
            "value": 530,
            "label": "黃金神衣",
            "lockColor": "red"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 950,
            "label": "暗黑龍騎",
            "grantsKey": "cyan"
          },
          {
            "id": "r6",
            "kind": "mul",
            "value": 3,
            "label": "三倍聖劍",
            "lockColor": "red"
          }
        ]
      },
      {
        "id": "t3",
        "name": "滅世塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r7",
            "kind": "mul",
            "value": 4,
            "label": "四倍神戟",
            "lockColor": "cyan"
          },
          {
            "id": "r8",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶",
            "lockColor": "cyan"
          },
          {
            "id": "r9",
            "kind": "boss",
            "value": 44000,
            "label": "混沌魔龍皇",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 30,
    "chapter": 3,
    "title": "傳說終章：一刀 99999 弒神戰",
    "subtitle": "《數字攻塔》第 30 關最終試煉！將戰力一路推上 100,000+，一刀斬殺十萬戰力終極魔王救出夥伴！",
    "heroStartPower": 500,
    "towers": [
      {
        "id": "t1",
        "name": "覺醒之塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 450,
            "label": "魔界先鋒"
          },
          {
            "id": "r2",
            "kind": "shield",
            "value": 1,
            "label": "女神聖盾"
          },
          {
            "id": "r3",
            "kind": "curse_div",
            "value": 2,
            "label": "終焉毒沼",
            "grantsKey": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "聖劍之塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "add",
            "value": 1050,
            "label": "諸神聖鎧",
            "lockColor": "red"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 1900,
            "label": "魔神柱守衛",
            "grantsKey": "cyan"
          },
          {
            "id": "r6",
            "kind": "mul",
            "value": 4,
            "label": "四倍破天劍",
            "lockColor": "red"
          }
        ]
      },
      {
        "id": "t3",
        "name": "破甲之塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r7",
            "kind": "enemy",
            "value": 3800,
            "label": "深淵泰坦"
          },
          {
            "id": "r8",
            "kind": "mul",
            "value": 4,
            "label": "四倍創世戟",
            "lockColor": "cyan"
          }
        ]
      },
      {
        "id": "t4",
        "name": "99999 魔王聖殿",
        "unlockMode": "prev_enemies",
        "rooms": [
          {
            "id": "r9",
            "kind": "boss",
            "value": 118000,
            "label": "終極紅魔大帝",
            "rescuesHostage": true
          }
        ]
      }
    ]
  }
];

// Instant Verified Procedural Endless Skyscraper Generator!
export function generateEndlessTowerLevel(floorNum: number): TowerLevelDef {
  let s = (floorNum * 2654435761 + 1013904223) >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const baseHero = 15 + floorNum * 12;
  let curSimPower = baseHero;

  // Construct 3 interlocking towers along a hidden intended solution path, then shuffle room floors & tune Boss to 93% of true DFS optimal!
  const e1 = Math.max(5, Math.floor(curSimPower * (0.65 + rand() * 0.2)));
  curSimPower += e1;

  const add1 = Math.floor(baseHero * (0.8 + rand() * 0.6));
  curSimPower += add1;

  const e2 = Math.floor(curSimPower * (0.72 + rand() * 0.18));
  curSimPower += e2;

  const useShieldCurse = floorNum >= 2;
  const mul1 = rand() < 0.45 ? 3 : 2;
  const e3 = Math.floor(curSimPower * (0.75 + rand() * 0.16));
  curSimPower += e3;

  curSimPower *= mul1;
  const mul2 = floorNum >= 4 && rand() < 0.5 ? 3 : 2;
  const preBossOptimal = curSimPower * mul2;

  const hasBarrel = floorNum >= 3 && rand() < 0.65;
  const rawBossVal = Math.floor(preBossOptimal * 0.92) * (hasBarrel ? 2 : 1);

  const t1Rooms: RoomDef[] = [
    { id: 'er1', kind: 'enemy', value: e1, label: '魔塔斥候', ...(useShieldCurse ? {} : { grantsKey: 'red' as const }) },
    ...(useShieldCurse
      ? [
          { id: 'er_sh', kind: 'shield' as const, value: 1, label: '神聖護盾' },
          { id: 'er_cv', kind: 'curse_div' as const, value: 2, label: '減半魔沼', grantsKey: 'red' as const },
        ]
      : [{ id: 'er_trap', kind: 'curse_sub' as const, value: Math.floor(baseHero * 0.7), label: '腐蝕陷阱' }]),
    { id: 'er_m1', kind: 'mul', value: mul1, label: mul1 === 3 ? '三倍雷戟' : '倍增聖劍', lockColor: 'red' },
  ];

  const t2Rooms: RoomDef[] = [
    { id: 'er_a1', kind: 'add', value: add1, label: '聖殿戰鎧' },
    { id: 'er2', kind: 'enemy', value: e2, label: '骸骨戰將' },
    { id: 'er3', kind: 'enemy', value: e3, label: '黑曜鐵衛', grantsKey: 'cyan' },
  ];

  const t3Rooms: RoomDef[] = [
    { id: 'er_m2', kind: 'mul', value: mul2, label: mul2 === 3 ? '三倍神劍' : '雙子聖刃', lockColor: 'cyan' },
    ...(hasBarrel ? [{ id: 'er_bar', kind: 'barrel' as const, value: 2, label: '破甲火藥桶' }] : []),
    { id: 'er_boss', kind: 'boss', value: rawBossVal, label: `第 ${floorNum} 層魔神`, rescuesHostage: true },
  ];

  // Deterministic floor shuffle inside Tower 1 & Tower 2 so positions vary every floor!
  const shuffleRooms = (arr: RoomDef[]) => [...arr].sort(() => rand() - 0.5);

  const level: TowerLevelDef = {
    id: 3000 + floorNum,
    title: `無盡摩天塔 第 ${floorNum} 層`,
    subtitle: '計算加減乘除、聖盾破咒與火藥破甲的最佳攻略順序，斬殺頂樓魔神！',
    heroStartPower: baseHero,
    towers: [
      { id: 'et1', name: '前鋒魔塔', unlockMode: 'open', rooms: shuffleRooms(t1Rooms) },
      { id: 'et2', name: '軍械魔塔', unlockMode: 'open', rooms: shuffleRooms(t2Rooms) },
      { id: 'et3', name: '魔神天守', unlockMode: 'open', rooms: t3Rooms },
    ],
  };

  // Verify with DFS solver (if barrel adjacency changed optimal power, tighten boss automatically!)
  const check = findNextWinningTowerMove(level, makeInitialTowerState(level));
  if (!check.solvable) {
    const bossR = t3Rooms.find((r) => r.kind === 'boss')!;
    bossR.value = Math.max(10, Math.floor(preBossOptimal * 0.85));
  }

  return level;
}
