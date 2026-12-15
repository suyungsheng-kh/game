export type CarColor = 'red' | 'amber' | 'sky' | 'emerald' | 'purple' | 'orange' | 'gold';

export interface CarDef {
  id: string;
  row: number;
  col: number;
  len: 2 | 3;
  axis: 'h' | 'v';
  color: CarColor;
  isVip?: boolean;
}

export interface CurbEdges {
  top: number[];
  bottom: number[];
  left: number[];
  right: number[];
}

export interface PedestrianDef {
  id: string;
  side: 'top' | 'bottom' | 'left' | 'right';
  speed: number;
  phase: number;
}

export interface ParkingLevelDef {
  id: number;
  chapter?: 1 | 2 | 3;
  title: string;
  subtitle: string;
  gridSize: number;
  curbs: CurbEdges;
  cones: { row: number; col: number }[];
  cars: CarDef[];
  pedestrians: PedestrianDef[];
  lockPair?: { keyCarId: string; lockedCarId: string };
  vipMaxExitRank?: number;
  moveLimit?: number;
  ruleBadge?: string;
}

export interface SimMoveResult {
  valid: boolean;
  exits: boolean;
  targetRow: number;
  targetCol: number;
  blockerType?: 'car' | 'curb' | 'cone';
  blockerCarId?: string;
}

export function computeSlideMove(
  gridSize: number,
  curbs: CurbEdges,
  cones: { row: number; col: number }[],
  cars: CarDef[],
  carId: string,
  dir: -1 | 1
): SimMoveResult {
  const car = cars.find((c) => c.id === carId);
  if (!car) return { valid: false, exits: false, targetRow: 0, targetCol: 0 };

  const occ: (string | null)[][] = Array.from({ length: gridSize }, () =>
    Array(gridSize).fill(null)
  );
  for (const cn of cones) {
    if (cn.row >= 0 && cn.row < gridSize && cn.col >= 0 && cn.col < gridSize) {
      occ[cn.row][cn.col] = '__CONE__';
    }
  }
  for (const c of cars) {
    if (c.id === car.id) continue;
    for (let k = 0; k < c.len; k++) {
      const r = c.axis === 'v' ? c.row + k : c.row;
      const col = c.axis === 'h' ? c.col + k : c.col;
      if (r >= 0 && r < gridSize && col >= 0 && col < gridSize) {
        occ[r][col] = c.id;
      }
    }
  }

  let curR = car.row;
  let curC = car.col;

  if (car.axis === 'h') {
    if (dir === -1) {
      while (curC > 0) {
        const blocker = occ[curR][curC - 1];
        if (blocker) {
          return {
            valid: curC !== car.col,
            exits: false,
            targetRow: curR,
            targetCol: curC,
            blockerType: blocker === '__CONE__' ? 'cone' : 'car',
            blockerCarId: blocker === '__CONE__' ? undefined : blocker,
          };
        }
        curC--;
      }
      if (!curbs.left.includes(curR)) {
        return { valid: true, exits: true, targetRow: curR, targetCol: -car.len };
      }
      return { valid: curC !== car.col, exits: false, targetRow: curR, targetCol: curC, blockerType: 'curb' };
    } else {
      while (curC + car.len < gridSize) {
        const blocker = occ[curR][curC + car.len];
        if (blocker) {
          return {
            valid: curC !== car.col,
            exits: false,
            targetRow: curR,
            targetCol: curC,
            blockerType: blocker === '__CONE__' ? 'cone' : 'car',
            blockerCarId: blocker === '__CONE__' ? undefined : blocker,
          };
        }
        curC++;
      }
      if (!curbs.right.includes(curR)) {
        return { valid: true, exits: true, targetRow: curR, targetCol: gridSize };
      }
      return { valid: curC !== car.col, exits: false, targetRow: curR, targetCol: curC, blockerType: 'curb' };
    }
  } else {
    if (dir === -1) {
      while (curR > 0) {
        const blocker = occ[curR - 1][curC];
        if (blocker) {
          return {
            valid: curR !== car.row,
            exits: false,
            targetRow: curR,
            targetCol: curC,
            blockerType: blocker === '__CONE__' ? 'cone' : 'car',
            blockerCarId: blocker === '__CONE__' ? undefined : blocker,
          };
        }
        curR--;
      }
      if (!curbs.top.includes(curC)) {
        return { valid: true, exits: true, targetRow: -car.len, targetCol: curC };
      }
      return { valid: curR !== car.row, exits: false, targetRow: curR, targetCol: curC, blockerType: 'curb' };
    } else {
      while (curR + car.len < gridSize) {
        const blocker = occ[curR + car.len][curC];
        if (blocker) {
          return {
            valid: curR !== car.row,
            exits: false,
            targetRow: curR,
            targetCol: curC,
            blockerType: blocker === '__CONE__' ? 'cone' : 'car',
            blockerCarId: blocker === '__CONE__' ? undefined : blocker,
          };
        }
        curR++;
      }
      if (!curbs.bottom.includes(curC)) {
        return { valid: true, exits: true, targetRow: gridSize, targetCol: curC };
      }
      return { valid: curR !== car.row, exits: false, targetRow: curR, targetCol: curC, blockerType: 'curb' };
    }
  }
}

export interface ParkingRuleOpts {
  lockPair?: { keyCarId: string; lockedCarId: string };
  vipMaxExitRank?: number;
  totalInitialCars?: number;
}

export function findNextWinningMove(
  gridSize: number,
  curbs: CurbEdges,
  cones: { row: number; col: number }[],
  initialCars: CarDef[],
  maxVisited = 12000,
  rules?: ParkingRuleOpts
): { firstMove: { carId: string; dir: -1 | 1 } | null; minMoves: number } {
  if (initialCars.length === 0) return { firstMove: null, minMoves: 0 };

  const totalCars = rules?.totalInitialCars ?? initialCars.length;
  const encode = (cars: CarDef[]) =>
    cars
      .map((c) => `${c.id}:${c.row},${c.col}`)
      .sort()
      .join('|');

  interface Node {
    cars: CarDef[];
    firstMove: { carId: string; dir: -1 | 1 } | null;
    depth: number;
  }

  const visited = new Set<string>();
  visited.add(encode(initialCars));
  const queue: Node[] = [{ cars: initialCars, firstMove: null, depth: 0 }];
  let head = 0;

  while (head < queue.length && visited.size < maxVisited) {
    const cur = queue[head++];
    const exitedCount = totalCars - cur.cars.length;
    const keyStillIn = rules?.lockPair
      ? cur.cars.some((x) => x.id === rules.lockPair!.keyCarId)
      : false;
    const candidateMoves: {
      nextCars: CarDef[];
      move: { carId: string; dir: -1 | 1 };
      exits: boolean;
    }[] = [];

    for (const c of cur.cars) {
      if (rules?.lockPair && keyStillIn && c.id === rules.lockPair.lockedCarId) continue;
      for (const dir of [-1, 1] as const) {
        const res = computeSlideMove(gridSize, curbs, cones, cur.cars, c.id, dir);
        if (!res.valid) continue;
        const nextCars = res.exits
          ? cur.cars.filter((x) => x.id !== c.id)
          : cur.cars.map((x) =>
              x.id === c.id ? { ...x, row: res.targetRow, col: res.targetCol } : x
            );
        if (rules?.vipMaxExitRank && res.exits) {
          const vipStillIn = nextCars.some((x) => x.isVip);
          if (vipStillIn && exitedCount + 1 >= rules.vipMaxExitRank) continue;
        }
        candidateMoves.push({ nextCars, move: { carId: c.id, dir }, exits: res.exits });
      }
    }

    candidateMoves.sort((a, b) => (a.exits === b.exits ? 0 : a.exits ? -1 : 1));

    for (const cand of candidateMoves) {
      const fm = cur.firstMove ?? cand.move;
      if (cand.nextCars.length === 0) {
        return { firstMove: fm, minMoves: cur.depth + 1 };
      }
      const key = encode(cand.nextCars);
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ cars: cand.nextCars, firstMove: fm, depth: cur.depth + 1 });
      }
    }
  }

  return { firstMove: null, minMoves: -1 };
}

export const PARKING_CHAPTERS = [
  { id: 1 as const, title: '第 1 章：社區停車場', range: [1, 8] as const, badge: '基礎疏導 × 路人／三角錐／地鎖搶先看' },
  { id: 2 as const, title: '第 2 章：施工與低頭族', range: [9, 16] as const, badge: '三角錐・雙行人' },
  { id: 3 as const, title: '第 3 章：地獄車神考驗', range: [17, 30] as const, badge: '12車封鎖・三行人' },
];

export const PARKING_LEVELS: ParkingLevelDef[] = [
  {
    "id": 1,
    "chapter": 1,
    "title": "新手停車場：順藤摸瓜",
    "subtitle": "拖曳或點擊車頭／車尾，朝綠色箭頭缺口駛上外環公路！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        1
      ],
      "bottom": [
        0,
        1,
        2,
        3,
        4,
        5
      ],
      "left": [
        1,
        2,
        3,
        4,
        5
      ],
      "right": [
        0,
        2,
        5
      ]
    },
    "cones": [],
    "pedestrians": [],
    "cars": [
      {
        "id": "c1",
        "row": 3,
        "col": 1,
        "len": 3,
        "axis": "h",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 1,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 1,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 4,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 0,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 4,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "orange"
      }
    ]
  },
  {
    "id": 2,
    "chapter": 1,
    "title": "四方分流路口",
    "subtitle": "看準黃黑護欄與綠色出口，依序清空七台火柴人敞篷車！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        2,
        3,
        4,
        5
      ],
      "bottom": [
        1,
        4,
        5
      ],
      "left": [
        1,
        2,
        3
      ],
      "right": [
        0,
        1,
        3,
        4,
        5
      ]
    },
    "cones": [],
    "pedestrians": [],
    "cars": [
      {
        "id": "c1",
        "row": 0,
        "col": 3,
        "len": 2,
        "axis": "h",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 2,
        "col": 1,
        "len": 3,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 0,
        "col": 0,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 4,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 0,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 5,
        "col": 3,
        "len": 3,
        "axis": "h",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 2,
        "col": 0,
        "len": 2,
        "axis": "v",
        "color": "red"
      }
    ]
  },
  {
    "id": 3,
    "chapter": 1,
    "title": "護欄借位騰空間",
    "subtitle": "出口被交叉鎖住時，先往黃黑護欄方向退一步就能讓出車道！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        1,
        2,
        3,
        5
      ],
      "bottom": [
        0,
        3,
        4,
        5
      ],
      "left": [
        0,
        2,
        3,
        4,
        5
      ],
      "right": [
        0,
        1,
        3,
        4
      ]
    },
    "cones": [],
    "pedestrians": [],
    "cars": [
      {
        "id": "c1",
        "row": 5,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 0,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 3,
        "col": 2,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 1,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 3,
        "col": 4,
        "len": 3,
        "axis": "v",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 2,
        "col": 0,
        "len": 3,
        "axis": "h",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 1,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "red"
      }
    ]
  },
  {
    "id": 4,
    "chapter": 1,
    "title": "單一鑰匙解連環",
    "subtitle": "全場八台車只有唯一一台能率先離場！找出突破口吧！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        1,
        2
      ],
      "bottom": [
        0,
        1,
        3,
        4,
        5
      ],
      "left": [
        0,
        3,
        4
      ],
      "right": [
        0,
        1,
        2,
        4,
        5
      ]
    },
    "cones": [],
    "pedestrians": [],
    "cars": [
      {
        "id": "c1",
        "row": 3,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 1,
        "col": 3,
        "len": 3,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 2,
        "col": 3,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 2,
        "col": 2,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 0,
        "col": 2,
        "len": 2,
        "axis": "v",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 2,
        "col": 5,
        "len": 2,
        "axis": "v",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 5,
        "col": 1,
        "len": 2,
        "axis": "h",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 4,
        "col": 5,
        "len": 2,
        "axis": "v",
        "color": "amber"
      }
    ]
  },
  {
    "id": 5,
    "chapter": 1,
    "title": "低頭族路人登場！",
    "subtitle": "小心右側邊走邊滑手機的火柴人！抓準空檔再出庫，撞滿 3 次吊銷駕照！",
    "gridSize": 6,
    "curbs": {
      "top": [
        2,
        4,
        5
      ],
      "bottom": [
        0,
        1,
        2,
        3,
        5
      ],
      "left": [
        0,
        1,
        2,
        4
      ],
      "right": [
        0,
        2,
        3,
        5
      ]
    },
    "cones": [],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "right",
        "speed": 1.5,
        "phase": 0.2
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 1,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 4,
        "col": 3,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 5,
        "col": 3,
        "len": 3,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 3,
        "col": 1,
        "len": 3,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 5,
        "col": 0,
        "len": 3,
        "axis": "h",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 3,
        "col": 0,
        "len": 2,
        "axis": "v",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 3,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 0,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "amber"
      }
    ]
  },
  {
    "id": 6,
    "chapter": 1,
    "title": "施工三角錐迷陣",
    "subtitle": "場地中央擺了道路施工三角錐，繞開障礙依序疏導九台車！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        1,
        2,
        3,
        4,
        5
      ],
      "bottom": [
        2,
        5
      ],
      "left": [
        0,
        3,
        4
      ],
      "right": [
        0,
        1,
        2,
        4,
        5
      ]
    },
    "cones": [
      {
        "row": 2,
        "col": 2
      }
    ],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "bottom",
        "speed": 1.4,
        "phase": 0.5
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 1,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 2,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 3,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 1,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 5,
        "col": 3,
        "len": 3,
        "axis": "h",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 3,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 5,
        "col": 1,
        "len": 2,
        "axis": "h",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 1,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 4,
        "col": 0,
        "len": 2,
        "axis": "v",
        "color": "sky"
      }
    ]
  },
  {
    "id": 7,
    "chapter": 1,
    "title": "尖峰時刻雙路人",
    "subtitle": "下方與右側都有滑手機火柴人晃來晃去！借位解鎖同時注意行人安全！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        1,
        2,
        4,
        5
      ],
      "bottom": [
        2,
        3,
        4
      ],
      "left": [
        2,
        3,
        4,
        5
      ],
      "right": [
        0,
        1,
        2,
        4
      ]
    },
    "cones": [],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "bottom",
        "speed": 1.65,
        "phase": 0.1
      },
      {
        "id": "ped2",
        "side": "right",
        "speed": 1.55,
        "phase": 0.65
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 0,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 2,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 5,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 1,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 4,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 3,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 3,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 0,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 1,
        "col": 5,
        "len": 2,
        "axis": "v",
        "color": "sky"
      }
    ]
  },
  {
    "id": 8,
    "chapter": 1,
    "title": "西門町跨年散場",
    "subtitle": "十台車擠爆左側單向出口！抓準左側行人空檔一氣呵成！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        1,
        3,
        4
      ],
      "bottom": [
        2,
        4,
        5
      ],
      "left": [
        1
      ],
      "right": [
        0,
        1,
        2,
        3,
        4,
        5
      ]
    },
    "cones": [
      {
        "row": 3,
        "col": 2
      }
    ],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "left",
        "speed": 1.75,
        "phase": 0.35
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 5,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 1,
        "col": 2,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 2,
        "col": 3,
        "len": 3,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 4,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 0,
        "col": 0,
        "len": 2,
        "axis": "v",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 0,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 2,
        "col": 0,
        "len": 2,
        "axis": "v",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 5,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 4,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c10",
        "row": 5,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      }
    ]
  },
  {
    "id": 9,
    "chapter": 2,
    "title": "加長禮車大滿貫",
    "subtitle": "整整 11 台大小車輛與四輛加長禮車塞滿全場！考驗空間順序感！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        3,
        4,
        5
      ],
      "bottom": [
        1,
        2,
        4
      ],
      "left": [
        1,
        5
      ],
      "right": [
        0,
        2,
        3,
        4,
        5
      ]
    },
    "cones": [
      {
        "row": 2,
        "col": 3
      }
    ],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "top",
        "speed": 1.7,
        "phase": 0.25
      },
      {
        "id": "ped2",
        "side": "left",
        "speed": 1.65,
        "phase": 0.75
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 3,
        "col": 1,
        "len": 3,
        "axis": "v",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 0,
        "col": 5,
        "len": 3,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 4,
        "col": 3,
        "len": 3,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 2,
        "col": 0,
        "len": 3,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 3,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 0,
        "col": 2,
        "len": 3,
        "axis": "h",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 1,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 4,
        "col": 2,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 0,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c10",
        "row": 3,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c11",
        "row": 1,
        "col": 3,
        "len": 2,
        "axis": "h",
        "color": "purple"
      }
    ]
  },
  {
    "id": 10,
    "chapter": 2,
    "title": "零出口死鎖奇陣",
    "subtitle": "開局 0 台車能直接開出去！必須連續 4 次護欄借位才能解開世紀死結！",
    "gridSize": 6,
    "curbs": {
      "top": [
        1,
        2,
        5
      ],
      "bottom": [
        0,
        3,
        4,
        5
      ],
      "left": [
        2,
        3,
        5
      ],
      "right": [
        0,
        1,
        4,
        5
      ]
    },
    "cones": [],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "top",
        "speed": 1.8,
        "phase": 0.15
      },
      {
        "id": "ped2",
        "side": "right",
        "speed": 1.8,
        "phase": 0.6
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 4,
        "col": 1,
        "len": 2,
        "axis": "h",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 1,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 3,
        "col": 1,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 0,
        "col": 2,
        "len": 3,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 0,
        "col": 3,
        "len": 2,
        "axis": "h",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 4,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 2,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 3,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 3,
        "col": 0,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c10",
        "row": 1,
        "col": 3,
        "len": 3,
        "axis": "v",
        "color": "emerald"
      }
    ]
  },
  {
    "id": 11,
    "chapter": 2,
    "title": "百貨週年慶地下室",
    "subtitle": "九台專櫃採購車擠在單側車道，先往護欄退讓再離場！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        4
      ],
      "bottom": [
        0,
        1,
        2,
        3,
        5
      ],
      "left": [
        0,
        1,
        2,
        4
      ],
      "right": [
        3,
        4,
        5
      ]
    },
    "cones": [],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "left",
        "speed": 1.57,
        "phase": 0.43
      },
      {
        "id": "ped2",
        "side": "top",
        "speed": 1.57,
        "phase": 0.8
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 3,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 0,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 0,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 5,
        "col": 3,
        "len": 3,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 1,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 3,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 3,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 1,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 0,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "sky"
      }
    ]
  },
  {
    "id": 12,
    "chapter": 2,
    "title": "夜市散場大回堵",
    "subtitle": "小心上下兩側邊走邊吃雞排滑手機的路人火柴人！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        1,
        2,
        3,
        5
      ],
      "bottom": [
        0,
        4
      ],
      "left": [
        0,
        1,
        2,
        4,
        5
      ],
      "right": [
        0,
        3
      ]
    },
    "cones": [
      {
        "row": 2,
        "col": 2
      },
      {
        "row": 3,
        "col": 4
      }
    ],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "top",
        "speed": 1.6,
        "phase": 0.56
      },
      {
        "id": "ped2",
        "side": "right",
        "speed": 1.6,
        "phase": 0.93
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 1,
        "col": 3,
        "len": 2,
        "axis": "h",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 1,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 4,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 3,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 3,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 2,
        "col": 5,
        "len": 2,
        "axis": "v",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 4,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 4,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 0,
        "col": 5,
        "len": 2,
        "axis": "v",
        "color": "sky"
      }
    ]
  },
  {
    "id": 13,
    "chapter": 2,
    "title": "雙三角錐道路縮減",
    "subtitle": "場內兩處施工縮減，找準唯一突破口依序疏導！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        1,
        2,
        4,
        5
      ],
      "bottom": [
        3,
        5
      ],
      "left": [
        4,
        5
      ],
      "right": [
        0,
        1,
        2,
        3,
        5
      ]
    },
    "cones": [],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "right",
        "speed": 1.63,
        "phase": 0.69
      },
      {
        "id": "ped2",
        "side": "bottom",
        "speed": 1.63,
        "phase": 0.06
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 1,
        "col": 0,
        "len": 3,
        "axis": "v",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 2,
        "col": 1,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 3,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 3,
        "col": 2,
        "len": 3,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 0,
        "col": 3,
        "len": 3,
        "axis": "h",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 2,
        "col": 3,
        "len": 3,
        "axis": "h",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 0,
        "col": 2,
        "len": 2,
        "axis": "v",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 0,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 3,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "sky"
      }
    ]
  },
  {
    "id": 14,
    "chapter": 2,
    "title": "連假休息站車陣",
    "subtitle": "十台大小休旅車交錯停放，善用角落空位挪車！",
    "gridSize": 6,
    "curbs": {
      "top": [
        1,
        2,
        4
      ],
      "bottom": [
        0,
        3,
        4,
        5
      ],
      "left": [
        0,
        2,
        4,
        5
      ],
      "right": [
        1,
        3,
        4
      ]
    },
    "cones": [
      {
        "row": 3,
        "col": 2
      }
    ],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "bottom",
        "speed": 1.65,
        "phase": 0.82
      },
      {
        "id": "ped2",
        "side": "left",
        "speed": 1.65,
        "phase": 0.19
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 2,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 4,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 1,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 1,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 0,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 2,
        "col": 5,
        "len": 2,
        "axis": "v",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 1,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 3,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 4,
        "col": 2,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c10",
        "row": 5,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      }
    ]
  },
  {
    "id": 15,
    "chapter": 2,
    "title": "豪宅雙向窄門考驗",
    "subtitle": "出口狹窄且兩名低頭族路人巡邏，看準時機再衝！",
    "gridSize": 6,
    "curbs": {
      "top": [
        1,
        2,
        4,
        5
      ],
      "bottom": [
        0,
        3,
        4
      ],
      "left": [
        0,
        1,
        2,
        3,
        4,
        5
      ],
      "right": [
        5
      ]
    },
    "cones": [
      {
        "row": 2,
        "col": 2
      },
      {
        "row": 3,
        "col": 4
      }
    ],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "left",
        "speed": 1.68,
        "phase": 0.95
      },
      {
        "id": "ped2",
        "side": "top",
        "speed": 1.68,
        "phase": 0.32
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 2,
        "col": 0,
        "len": 2,
        "axis": "v",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 4,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 0,
        "col": 5,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 3,
        "col": 5,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 1,
        "col": 3,
        "len": 2,
        "axis": "h",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 2,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 4,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 4,
        "col": 2,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 1,
        "col": 1,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c10",
        "row": 2,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      }
    ]
  },
  {
    "id": 16,
    "chapter": 2,
    "title": "十字路口大打結",
    "subtitle": "車頭對車尾環環相扣，退一步海闊天空！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        4,
        5
      ],
      "bottom": [
        1,
        2,
        3,
        5
      ],
      "left": [
        1,
        3,
        5
      ],
      "right": [
        0,
        2,
        4,
        5
      ]
    },
    "cones": [
      {
        "row": 3,
        "col": 2
      }
    ],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "top",
        "speed": 1.7,
        "phase": 0.08
      },
      {
        "id": "ped2",
        "side": "right",
        "speed": 1.7,
        "phase": 0.45
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 1,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 4,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 1,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 1,
        "col": 4,
        "len": 3,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 0,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 4,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 0,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 2,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 1,
        "col": 2,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c10",
        "row": 0,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      }
    ]
  },
  {
    "id": 17,
    "chapter": 3,
    "title": "醫院急診室讓道",
    "subtitle": "黃金 VIP 座駕被深鎖中央，先清空外圍護衛車隊！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        1,
        3,
        5
      ],
      "bottom": [
        0,
        2,
        4
      ],
      "left": [
        0,
        3
      ],
      "right": [
        0,
        1,
        2,
        4,
        5
      ]
    },
    "cones": [],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "right",
        "speed": 1.73,
        "phase": 0.21
      },
      {
        "id": "ped2",
        "side": "bottom",
        "speed": 1.73,
        "phase": 0.58
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 5,
        "col": 3,
        "len": 3,
        "axis": "h",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 2,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 1,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 2,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 4,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 0,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 1,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 4,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 5,
        "col": 1,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c10",
        "row": 2,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      }
    ]
  },
  {
    "id": 18,
    "chapter": 3,
    "title": "暴雨夜尖峰車潮",
    "subtitle": "視線緊湊的十車連環鎖，善用復原或提示找出神順序！",
    "gridSize": 6,
    "curbs": {
      "top": [
        2,
        5
      ],
      "bottom": [
        0,
        1,
        3,
        4,
        5
      ],
      "left": [
        2,
        3,
        4
      ],
      "right": [
        0,
        1,
        2,
        5
      ]
    },
    "cones": [
      {
        "row": 2,
        "col": 2
      },
      {
        "row": 3,
        "col": 4
      }
    ],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "bottom",
        "speed": 1.75,
        "phase": 0.34
      },
      {
        "id": "ped2",
        "side": "left",
        "speed": 1.75,
        "phase": 0.71
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 1,
        "col": 2,
        "len": 3,
        "axis": "h",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 4,
        "col": 0,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 2,
        "col": 0,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 5,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 0,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 3,
        "col": 2,
        "len": 2,
        "axis": "v",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 2,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 5,
        "col": 1,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 0,
        "col": 3,
        "len": 3,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c10",
        "row": 4,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      }
    ]
  },
  {
    "id": 19,
    "chapter": 3,
    "title": "雙施工區迷宮車陣",
    "subtitle": "兩座三角錐卡住中軸線，必須繞邊護欄借位解鎖！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        1,
        5
      ],
      "bottom": [
        2,
        3,
        4,
        5
      ],
      "left": [
        5
      ],
      "right": [
        0,
        1,
        2,
        3,
        4,
        5
      ]
    },
    "cones": [],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "left",
        "speed": 1.78,
        "phase": 0.47
      },
      {
        "id": "ped2",
        "side": "top",
        "speed": 1.78,
        "phase": 0.84
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 0,
        "col": 0,
        "len": 2,
        "axis": "v",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 1,
        "col": 3,
        "len": 3,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 4,
        "col": 0,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 0,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 4,
        "col": 1,
        "len": 2,
        "axis": "h",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 2,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 2,
        "col": 0,
        "len": 2,
        "axis": "v",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 0,
        "col": 2,
        "len": 3,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 4,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c10",
        "row": 4,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      }
    ]
  },
  {
    "id": 20,
    "chapter": 3,
    "title": "跨海大橋收費站",
    "subtitle": "滿滿十台車等候出站，注意右側與下方行人動態！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        1,
        3
      ],
      "bottom": [
        2,
        3,
        4,
        5
      ],
      "left": [
        0,
        1,
        3
      ],
      "right": [
        0,
        2,
        4,
        5
      ]
    },
    "cones": [
      {
        "row": 3,
        "col": 2
      }
    ],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "top",
        "speed": 1.8,
        "phase": 0.6
      },
      {
        "id": "ped2",
        "side": "right",
        "speed": 1.8,
        "phase": 0.97
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 2,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 0,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 4,
        "col": 1,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 2,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 4,
        "col": 0,
        "len": 2,
        "axis": "v",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 3,
        "col": 3,
        "len": 2,
        "axis": "h",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 4,
        "col": 3,
        "len": 2,
        "axis": "h",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 0,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 2,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c10",
        "row": 3,
        "col": 5,
        "len": 3,
        "axis": "v",
        "color": "emerald"
      }
    ]
  },
  {
    "id": 21,
    "chapter": 3,
    "title": "巨無霸十車風車陣",
    "subtitle": "開局僅極少數出口可用，每一步借位都是關鍵！",
    "gridSize": 6,
    "curbs": {
      "top": [
        1,
        2,
        3,
        4,
        5
      ],
      "bottom": [
        0,
        2
      ],
      "left": [
        3,
        4,
        5
      ],
      "right": [
        0,
        1,
        2,
        5
      ]
    },
    "cones": [
      {
        "row": 2,
        "col": 2
      },
      {
        "row": 3,
        "col": 4
      }
    ],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "right",
        "speed": 1.83,
        "phase": 0.73
      },
      {
        "id": "ped2",
        "side": "bottom",
        "speed": 1.83,
        "phase": 0.1
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 2,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 4,
        "col": 0,
        "len": 3,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 1,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 0,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 4,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 1,
        "col": 5,
        "len": 3,
        "axis": "v",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 1,
        "col": 0,
        "len": 3,
        "axis": "v",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 0,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 0,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c10",
        "row": 3,
        "col": 3,
        "len": 3,
        "axis": "v",
        "color": "emerald"
      }
    ]
  },
  {
    "id": 22,
    "chapter": 3,
    "title": "機場航廈接送區",
    "subtitle": "十一台接機禮車塞爆航廈，三名低頭族路人輪流經過！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        1,
        2,
        3,
        4,
        5
      ],
      "bottom": [
        0
      ],
      "left": [
        0,
        1,
        2,
        3
      ],
      "right": [
        0,
        4,
        5
      ]
    },
    "cones": [
      {
        "row": 3,
        "col": 2
      }
    ],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "bottom",
        "speed": 1.85,
        "phase": 0.86
      },
      {
        "id": "ped2",
        "side": "left",
        "speed": 1.85,
        "phase": 0.23
      },
      {
        "id": "ped3",
        "side": "top",
        "speed": 1.85,
        "phase": 0.6
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 2,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 4,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 5,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 0,
        "col": 5,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 1,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 4,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 1,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 2,
        "col": 3,
        "len": 3,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 2,
        "col": 5,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c10",
        "row": 2,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c11",
        "row": 5,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "purple"
      }
    ]
  },
  {
    "id": 23,
    "chapter": 3,
    "title": "魔方級十一車封鎖",
    "subtitle": "高密度十一車連環陣，考驗極限空間推演力！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        2,
        5
      ],
      "bottom": [
        0,
        1,
        3,
        4
      ],
      "left": [
        0,
        1,
        5
      ],
      "right": [
        0,
        2,
        3,
        4
      ]
    },
    "cones": [],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "left",
        "speed": 1.88,
        "phase": 0.99
      },
      {
        "id": "ped2",
        "side": "top",
        "speed": 1.88,
        "phase": 0.36
      },
      {
        "id": "ped3",
        "side": "right",
        "speed": 1.88,
        "phase": 0.73
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 2,
        "col": 5,
        "len": 2,
        "axis": "v",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 5,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 1,
        "col": 0,
        "len": 3,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 4,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 2,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 2,
        "col": 4,
        "len": 3,
        "axis": "v",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 5,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 1,
        "col": 3,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 4,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c10",
        "row": 2,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c11",
        "row": 0,
        "col": 5,
        "len": 2,
        "axis": "v",
        "color": "purple"
      }
    ]
  },
  {
    "id": 24,
    "chapter": 3,
    "title": "秋名山車神資格考",
    "subtitle": "十一車加施工障礙與雙向快步行人，零失誤清空全場！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        2
      ],
      "bottom": [
        0,
        1,
        3,
        4,
        5
      ],
      "left": [
        0,
        2,
        3,
        5
      ],
      "right": [
        1,
        4,
        5
      ]
    },
    "cones": [
      {
        "row": 2,
        "col": 2
      },
      {
        "row": 3,
        "col": 4
      }
    ],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "top",
        "speed": 1.9,
        "phase": 0.12
      },
      {
        "id": "ped2",
        "side": "right",
        "speed": 1.9,
        "phase": 0.49
      },
      {
        "id": "ped3",
        "side": "bottom",
        "speed": 1.9,
        "phase": 0.86
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 1,
        "col": 5,
        "len": 3,
        "axis": "v",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 4,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 4,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 1,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 1,
        "col": 1,
        "len": 3,
        "axis": "v",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 3,
        "col": 2,
        "len": 2,
        "axis": "v",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 0,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 2,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 0,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c10",
        "row": 4,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c11",
        "row": 0,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "purple"
      }
    ]
  },
  {
    "id": 25,
    "chapter": 3,
    "title": "傳說終章：地獄停車場",
    "subtitle": "第 25 關最終試煉！十一車極限車陣＋三方低頭族行人包夾！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        1,
        4,
        5
      ],
      "bottom": [
        0,
        2,
        3
      ],
      "left": [
        1,
        2
      ],
      "right": [
        0,
        2,
        3,
        4,
        5
      ]
    },
    "cones": [],
    "pedestrians": [
      {
        "id": "ped1",
        "side": "right",
        "speed": 1.93,
        "phase": 0.25
      },
      {
        "id": "ped2",
        "side": "bottom",
        "speed": 1.93,
        "phase": 0.62
      },
      {
        "id": "ped3",
        "side": "left",
        "speed": 1.93,
        "phase": 0.99
      }
    ],
    "cars": [
      {
        "id": "c1",
        "row": 1,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c2",
        "row": 4,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c3",
        "row": 2,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c4",
        "row": 4,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c5",
        "row": 0,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "purple"
      },
      {
        "id": "c6",
        "row": 0,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "orange"
      },
      {
        "id": "c7",
        "row": 0,
        "col": 4,
        "len": 3,
        "axis": "v",
        "color": "red"
      },
      {
        "id": "c8",
        "row": 5,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c9",
        "row": 3,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c10",
        "row": 5,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c11",
        "row": 2,
        "col": 2,
        "len": 2,
        "axis": "v",
        "color": "purple"
      }
    ]
  },
  {
    "id": 26,
    "chapter": 3,
    "title": "連假高架交流道",
    "subtitle": "10 台車加上雙施工三角錐與三名低頭族！先清出借位走廊再逐一疏散！",
    "gridSize": 6,
    "curbs": {
      "top": [
        1,
        2,
        3,
        4
      ],
      "bottom": [
        0,
        2,
        5
      ],
      "left": [
        0,
        1,
        2,
        3,
        5
      ],
      "right": [
        2,
        4
      ]
    },
    "cones": [
      {
        "row": 2,
        "col": 2
      },
      {
        "row": 3,
        "col": 3
      }
    ],
    "pedestrians": [
      {
        "id": "p26_1",
        "side": "bottom",
        "speed": 1.65,
        "phase": 0.1
      },
      {
        "id": "p26_2",
        "side": "left",
        "speed": 1.79,
        "phase": 0.44
      },
      {
        "id": "p26_3",
        "side": "top",
        "speed": 1.93,
        "phase": 0.78
      }
    ],
    "cars": [
      {
        "id": "c26_1",
        "row": 1,
        "col": 0,
        "len": 3,
        "axis": "v",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c26_2",
        "row": 4,
        "col": 3,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c26_3",
        "row": 3,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c26_4",
        "row": 4,
        "col": 1,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c26_5",
        "row": 0,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "purple"
      },
      {
        "id": "c26_6",
        "row": 5,
        "col": 1,
        "len": 2,
        "axis": "h",
        "color": "orange"
      },
      {
        "id": "c26_7",
        "row": 0,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "red"
      },
      {
        "id": "c26_8",
        "row": 0,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c26_9",
        "row": 1,
        "col": 1,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c26_10",
        "row": 4,
        "col": 0,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      }
    ]
  },
  {
    "id": 27,
    "chapter": 3,
    "title": "百貨地下三樓死結",
    "subtitle": "11 台車加上中路三角錐緊密咬合，必須反覆暫停護欄死角騰出空間！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        4,
        5
      ],
      "bottom": [
        0,
        1,
        2,
        3
      ],
      "left": [
        2,
        3,
        4
      ],
      "right": [
        0,
        1,
        2,
        5
      ]
    },
    "cones": [
      {
        "row": 2,
        "col": 3
      }
    ],
    "pedestrians": [
      {
        "id": "p27_1",
        "side": "left",
        "speed": 1.65,
        "phase": 0.1
      },
      {
        "id": "p27_2",
        "side": "top",
        "speed": 1.79,
        "phase": 0.44
      },
      {
        "id": "p27_3",
        "side": "right",
        "speed": 1.93,
        "phase": 0.78
      }
    ],
    "cars": [
      {
        "id": "c27_1",
        "row": 0,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c27_2",
        "row": 0,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c27_3",
        "row": 1,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c27_4",
        "row": 1,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c27_5",
        "row": 5,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "purple"
      },
      {
        "id": "c27_6",
        "row": 3,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "orange"
      },
      {
        "id": "c27_7",
        "row": 1,
        "col": 5,
        "len": 2,
        "axis": "v",
        "color": "red"
      },
      {
        "id": "c27_8",
        "row": 0,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c27_9",
        "row": 4,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c27_10",
        "row": 2,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c27_11",
        "row": 5,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "purple"
      }
    ]
  },
  {
    "id": 28,
    "chapter": 3,
    "title": "尖峰魔鬼十字口",
    "subtitle": "11 台車超高密度車陣！三名低頭族巡邏，沒有一步是多餘的！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        3
      ],
      "bottom": [
        0,
        1,
        2,
        4,
        5
      ],
      "left": [
        0,
        1,
        3,
        4,
        5
      ],
      "right": [
        0,
        2
      ]
    },
    "cones": [
      {
        "row": 3,
        "col": 2
      }
    ],
    "pedestrians": [
      {
        "id": "p28_1",
        "side": "top",
        "speed": 1.65,
        "phase": 0.1
      },
      {
        "id": "p28_2",
        "side": "right",
        "speed": 1.79,
        "phase": 0.44
      },
      {
        "id": "p28_3",
        "side": "bottom",
        "speed": 1.93,
        "phase": 0.78
      }
    ],
    "cars": [
      {
        "id": "c28_1",
        "row": 4,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c28_2",
        "row": 2,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c28_3",
        "row": 4,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c28_4",
        "row": 4,
        "col": 5,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c28_5",
        "row": 0,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "purple"
      },
      {
        "id": "c28_6",
        "row": 1,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "orange"
      },
      {
        "id": "c28_7",
        "row": 4,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "red"
      },
      {
        "id": "c28_8",
        "row": 3,
        "col": 3,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c28_9",
        "row": 0,
        "col": 5,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c28_10",
        "row": 2,
        "col": 5,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c28_11",
        "row": 1,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "purple"
      }
    ]
  },
  {
    "id": 29,
    "chapter": 3,
    "title": "雙錐交叉大塞車",
    "subtitle": "對角施工三角錐卡死雙向車道，10 台車全靠精準借位脫困！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        1,
        2
      ],
      "bottom": [
        0,
        3,
        4,
        5
      ],
      "left": [
        0,
        1,
        3,
        5
      ],
      "right": [
        2,
        3,
        4
      ]
    },
    "cones": [
      {
        "row": 1,
        "col": 1
      },
      {
        "row": 4,
        "col": 4
      }
    ],
    "pedestrians": [
      {
        "id": "p29_1",
        "side": "right",
        "speed": 1.65,
        "phase": 0.1
      },
      {
        "id": "p29_2",
        "side": "bottom",
        "speed": 1.79,
        "phase": 0.44
      },
      {
        "id": "p29_3",
        "side": "left",
        "speed": 1.93,
        "phase": 0.78
      }
    ],
    "cars": [
      {
        "id": "c29_1",
        "row": 4,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c29_2",
        "row": 0,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c29_3",
        "row": 4,
        "col": 5,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c29_4",
        "row": 2,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c29_5",
        "row": 2,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "purple"
      },
      {
        "id": "c29_6",
        "row": 2,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "orange"
      },
      {
        "id": "c29_7",
        "row": 1,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "red"
      },
      {
        "id": "c29_8",
        "row": 0,
        "col": 0,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c29_9",
        "row": 4,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c29_10",
        "row": 0,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      }
    ]
  },
  {
    "id": 30,
    "chapter": 3,
    "title": "最終試煉：秋名山車神",
    "subtitle": "30 關終極壓軸！11 台滿編封鎖車陣 × 中路錐 × 三路人，證明你才是真車神！",
    "gridSize": 6,
    "curbs": {
      "top": [
        0,
        3,
        5
      ],
      "bottom": [
        1,
        2,
        4,
        5
      ],
      "left": [
        1,
        2,
        3
      ],
      "right": [
        0,
        3,
        4,
        5
      ]
    },
    "cones": [
      {
        "row": 2,
        "col": 2
      }
    ],
    "pedestrians": [
      {
        "id": "p30_1",
        "side": "bottom",
        "speed": 1.65,
        "phase": 0.1
      },
      {
        "id": "p30_2",
        "side": "left",
        "speed": 1.79,
        "phase": 0.44
      },
      {
        "id": "p30_3",
        "side": "top",
        "speed": 1.93,
        "phase": 0.78
      }
    ],
    "cars": [
      {
        "id": "c30_1",
        "row": 2,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "gold",
        "isVip": true
      },
      {
        "id": "c30_2",
        "row": 0,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "amber"
      },
      {
        "id": "c30_3",
        "row": 4,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "sky"
      },
      {
        "id": "c30_4",
        "row": 5,
        "col": 2,
        "len": 2,
        "axis": "h",
        "color": "emerald"
      },
      {
        "id": "c30_5",
        "row": 2,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "purple"
      },
      {
        "id": "c30_6",
        "row": 4,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "orange"
      },
      {
        "id": "c30_7",
        "row": 0,
        "col": 4,
        "len": 2,
        "axis": "v",
        "color": "red"
      },
      {
        "id": "c30_8",
        "row": 2,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "amber"
      },
      {
        "id": "c30_9",
        "row": 0,
        "col": 3,
        "len": 2,
        "axis": "v",
        "color": "sky"
      },
      {
        "id": "c30_10",
        "row": 4,
        "col": 1,
        "len": 2,
        "axis": "v",
        "color": "emerald"
      },
      {
        "id": "c30_11",
        "row": 5,
        "col": 4,
        "len": 2,
        "axis": "h",
        "color": "purple"
      }
    ]
  }
];

const ENDLESS_CAR_COLORS: CarColor[] = ['red', 'amber', 'sky', 'emerald', 'purple', 'orange'];
const ENDLESS_SIDES: ('top' | 'right' | 'bottom' | 'left')[] = ['top', 'right', 'bottom', 'left'];

export function generateEndlessParkingLevel(floorNum: number): ParkingLevelDef {
  let s = (floorNum * 2654435761 + 1013904223) >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const targetCars = Math.min(11, 7 + Math.floor(floorNum / 4));
  const cones =
    floorNum % 3 === 0
      ? [{ row: 2, col: 2 }, { row: 3, col: 3 }]
      : floorNum % 2 === 0
        ? [{ row: 2, col: 3 }]
        : [];
  const pedCount = Math.min(3, 1 + Math.floor(floorNum / 5));
  const pedestrians: PedestrianDef[] = Array.from({ length: pedCount }, (_, k) => ({
    id: `eped_${k}`,
    side: ENDLESS_SIDES[(floorNum + k) % 4],
    speed: Number((1.45 + Math.min(0.55, floorNum * 0.03)).toFixed(2)),
    phase: Number(((k * 0.35 + floorNum * 0.17) % 1).toFixed(2)),
  }));

  for (let attempt = 0; attempt < 250; attempt++) {
    const all = [0, 1, 2, 3, 4, 5].sort(() => rand() - 0.5);
    const openRows = all.slice(0, 5);
    const openCols = [...all].sort(() => rand() - 0.5).slice(0, 5);
    const curbs: CurbEdges = { top: [], bottom: [], left: [], right: [] };
    for (let i = 0; i < 6; i++) {
      if (!openRows.includes(i)) {
        curbs.left.push(i);
        curbs.right.push(i);
      } else if (rand() < 0.5) curbs.left.push(i);
      else curbs.right.push(i);

      if (!openCols.includes(i)) {
        curbs.top.push(i);
        curbs.bottom.push(i);
      } else if (rand() < 0.5) curbs.top.push(i);
      else curbs.bottom.push(i);
    }

    const occ = Array.from({ length: 6 }, () => Array(6).fill(false));
    for (const cn of cones) occ[cn.row][cn.col] = true;
    const cars: CarDef[] = [];

    for (let t = 0; t < 95 && cars.length < targetCars; t++) {
      const axis: 'h' | 'v' = rand() < 0.5 ? 'h' : 'v';
      const len: 2 | 3 = rand() < 0.18 ? 3 : 2;
      const row =
        axis === 'h'
          ? openRows[Math.floor(rand() * openRows.length)]
          : Math.floor(rand() * (7 - len));
      const col =
        axis === 'v'
          ? openCols[Math.floor(rand() * openCols.length)]
          : Math.floor(rand() * (7 - len));
      let ok = true;
      for (let k = 0; k < len; k++) {
        if (occ[axis === 'v' ? row + k : row][axis === 'h' ? col + k : col]) ok = false;
      }
      if (!ok) continue;
      for (let k = 0; k < len; k++) {
        occ[axis === 'v' ? row + k : row][axis === 'h' ? col + k : col] = true;
      }
      const isVip = cars.length === 0;
      cars.push({
        id: `ec_${cars.length + 1}`,
        row,
        col,
        len,
        axis,
        color: isVip ? 'gold' : ENDLESS_CAR_COLORS[cars.length % ENDLESS_CAR_COLORS.length],
        ...(isVip ? { isVip: true } : {}),
      });
    }
    if (cars.length < targetCars) continue;
    const solved = findNextWinningMove(6, curbs, cones, cars, 400);
    if (solved.firstMove) {
      return {
        id: 2000 + floorNum,
        title: `無盡停車場 第 ${floorNum} 層`,
        subtitle: `共 ${cars.length} 台車 · 最少 ${solved.minMoves} 步可清空（BFS 即時驗證可解！）`,
        gridSize: 6,
        curbs,
        cones,
        pedestrians,
        cars,
      };
    }
  }
  const fallback = PARKING_LEVELS[(floorNum - 1) % PARKING_LEVELS.length];
  return {
    ...structuredClone(fallback),
    id: 2000 + floorNum,
    title: `無盡停車場 第 ${floorNum} 層`,
  };
}

// Rotating BFS-verified Tactical Rules for Stages 4–30 (Key-Lock / VIP Priority / Move Limit)
// Ensures NO two consecutive stages play identically and prevents mindless edge-clearing!
const STAGE_ROTATING_RULES: Record<
  number,
  Pick<ParkingLevelDef, 'lockPair' | 'vipMaxExitRank' | 'moveLimit' | 'ruleBadge'>
> = {
  4: { lockPair: { keyCarId: 'c8', lockedCarId: 'c1' }, ruleBadge: '🔑 鑰匙地鎖' },
  5: { vipMaxExitRank: 3, ruleBadge: '👑 VIP 前 3 台出庫' },
  6: { moveLimit: 13, ruleBadge: '⏱️ 限 13 步清空' },
  7: { lockPair: { keyCarId: 'c9', lockedCarId: 'c1' }, ruleBadge: '🔑 鑰匙地鎖' },
  8: { vipMaxExitRank: 3, ruleBadge: '👑 VIP 前 3 台出庫' },
  9: { moveLimit: 15, ruleBadge: '⏱️ 限 15 步清空' },
  10: { lockPair: { keyCarId: 'c10', lockedCarId: 'c1' }, ruleBadge: '🔑 鑰匙地鎖' },
  11: { vipMaxExitRank: 3, ruleBadge: '👑 VIP 前 3 台出庫' },
  12: { moveLimit: 13, ruleBadge: '⏱️ 限 13 步清空' },
  13: { lockPair: { keyCarId: 'c4', lockedCarId: 'c1' }, ruleBadge: '🔑 鑰匙地鎖' },
  14: { vipMaxExitRank: 4, ruleBadge: '👑 VIP 前 4 台出庫' },
  15: { moveLimit: 14, ruleBadge: '⏱️ 限 14 步清空' },
  16: { lockPair: { keyCarId: 'c10', lockedCarId: 'c1' }, ruleBadge: '🔑 鑰匙地鎖' },
  17: { vipMaxExitRank: 2, ruleBadge: '👑 VIP 前 2 台出庫' },
  18: { moveLimit: 14, ruleBadge: '⏱️ 限 14 步清空' },
  19: { lockPair: { keyCarId: 'c7', lockedCarId: 'c1' }, ruleBadge: '🔑 鑰匙地鎖' },
  20: { vipMaxExitRank: 3, ruleBadge: '👑 VIP 前 3 台出庫' },
  21: { moveLimit: 14, ruleBadge: '⏱️ 限 14 步清空' },
  22: { lockPair: { keyCarId: 'c11', lockedCarId: 'c1' }, ruleBadge: '🔑 鑰匙地鎖' },
  23: { vipMaxExitRank: 2, ruleBadge: '👑 VIP 前 2 台出庫' },
  24: { moveLimit: 15, ruleBadge: '⏱️ 限 15 步清空' },
  25: { lockPair: { keyCarId: 'c10', lockedCarId: 'c1' }, ruleBadge: '🔑 鑰匙地鎖' },
  26: { vipMaxExitRank: 4, ruleBadge: '👑 VIP 前 4 台出庫' },
  27: { moveLimit: 15, ruleBadge: '⏱️ 限 15 步清空' },
  28: { lockPair: { keyCarId: 'c28_11', lockedCarId: 'c28_1' }, ruleBadge: '🔑 鑰匙地鎖' },
  29: { vipMaxExitRank: 2, ruleBadge: '👑 VIP 前 2 台出庫' },
  30: { moveLimit: 15, ruleBadge: '⏱️ 限 15 步清空' },
};

for (const lvl of PARKING_LEVELS) {
  const rule = STAGE_ROTATING_RULES[lvl.id];
  if (rule) {
    Object.assign(lvl, rule);
  }
}

// Golden First 5 Fast-Paced Reorder: front-load Pedestrians, VIP Priority, Construction Cones & Key-Lock into S02-S05!
const PARKING_GOLDEN_ORDER = [
  1, 5, 6, 4, 7, 2, 3, 8,
  9, 10, 11, 12, 13, 14, 15, 16,
  17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30,
];
const _parkingByOrigId = new Map(PARKING_LEVELS.map((l) => [l.id, l]));
const _reorderedParking = PARKING_GOLDEN_ORDER.map((origId, idx) => {
  const lvl = _parkingByOrigId.get(origId)!;
  lvl.id = idx + 1;
  lvl.chapter = idx < 8 ? 1 : idx < 16 ? 2 : 3;
  return lvl;
});
PARKING_LEVELS.splice(0, PARKING_LEVELS.length, ..._reorderedParking);
