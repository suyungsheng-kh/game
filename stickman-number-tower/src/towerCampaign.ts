// 本檔由 build_tower_campaign.mjs 自動產生：30 關皆經精確求解器驗證有解，
// 且「先打弱怪再加後乘」「先拿增益再打怪」「每步取最大戰力」三種口訣都無法通關。
import type { TowerLevelDef } from './towerEngine';

const RAW_TOWER_LEVELS: TowerLevelDef[] = [
  {
    "id": 1,
    "chapter": 1,
    "title": "由下往上的第一課",
    "subtitle": "每座塔只能從最底層往上打，戰力必須「嚴格大於」敵人！先吸收小怪再拿 ×2 神兵！",
    "heroStartPower": 12,
    "towers": [
      {
        "id": "t1",
        "name": "哥布林哨塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 8,
            "label": "史萊姆"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 33,
            "label": "哥布林"
          }
        ]
      },
      {
        "id": "t2",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r3",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r4",
            "kind": "boss",
            "value": 82,
            "label": "紅魔大帝",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 2,
    "chapter": 1,
    "title": "提早翻倍的藝術",
    "subtitle": "不要死背「乘法一定留最後」！有時必須提早拿神兵突破門檻，抓準翻倍時機！",
    "heroStartPower": 10,
    "towers": [
      {
        "id": "t1",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 7,
            "label": "史萊姆"
          },
          {
            "id": "r2",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r3",
            "kind": "boss",
            "value": 103,
            "label": "炎獄魔將",
            "rescuesHostage": true
          }
        ]
      },
      {
        "id": "t2",
        "name": "熔岩塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 25,
            "label": "蝙蝠群"
          }
        ]
      }
    ]
  },
  {
    "id": 3,
    "chapter": 1,
    "title": "雙劍交錯節奏",
    "subtitle": "兩座塔各藏一把倍增神兵，必須交錯攀爬、算準翻倍順序才能通關！",
    "heroStartPower": 14,
    "towers": [
      {
        "id": "t1",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 13,
            "label": "史萊姆"
          },
          {
            "id": "r2",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r3",
            "kind": "boss",
            "value": 310,
            "label": "紅魔大帝",
            "rescuesHostage": true
          }
        ]
      },
      {
        "id": "t2",
        "name": "詛咒塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "add",
            "value": 10,
            "label": "力量藥水"
          },
          {
            "id": "r5",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r6",
            "kind": "enemy",
            "value": 45,
            "label": "哥布林"
          }
        ]
      }
    ]
  },
  {
    "id": 4,
    "chapter": 1,
    "title": "臨門一腳",
    "subtitle": "加法武器配雙倍神兵——哪一把該先拿、中間又該先吸收哪隻怪？",
    "heroStartPower": 18,
    "towers": [
      {
        "id": "t1",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 16,
            "label": "野狼"
          },
          {
            "id": "r2",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r3",
            "kind": "boss",
            "value": 685,
            "label": "紅魔大帝",
            "rescuesHostage": true
          }
        ]
      },
      {
        "id": "t2",
        "name": "熔岩塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "add",
            "value": 17,
            "label": "烈焰長槍"
          },
          {
            "id": "r5",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r6",
            "kind": "enemy",
            "value": 108,
            "label": "獸人戰士"
          }
        ]
      }
    ]
  },
  {
    "id": 5,
    "chapter": 1,
    "title": "紅鑰匙的代價",
    "subtitle": "鎖住的樓層要先拿紅鑰匙。鑰匙在敵人身上，先翻倍還是先搶鑰匙？",
    "heroStartPower": 16,
    "towers": [
      {
        "id": "t1",
        "name": "哥布林哨塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 29,
            "label": "蝙蝠群"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 148,
            "label": "骸骨戰將",
            "grantsKey": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "add",
            "value": 10,
            "label": "勇者披風"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 350,
            "label": "暗影刺客",
            "lockColor": "red"
          },
          {
            "id": "r6",
            "kind": "boss",
            "value": 1140,
            "label": "深淵魔王",
            "rescuesHostage": true
          }
        ]
      },
      {
        "id": "t3",
        "name": "熔岩塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r7",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r8",
            "kind": "enemy",
            "value": 485,
            "label": "暗影刺客"
          }
        ]
      }
    ]
  },
  {
    "id": 6,
    "chapter": 1,
    "title": "魔王天守初登場",
    "subtitle": "魔王天守要等前面所有塔的敵人都被肅清才會開門，善用兩把神兵撐到最後！",
    "heroStartPower": 20,
    "towers": [
      {
        "id": "t1",
        "name": "骷髏塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 270,
            "label": "狼騎兵"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 440,
            "label": "岩石魔像"
          }
        ]
      },
      {
        "id": "t2",
        "name": "熔岩塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "enemy",
            "value": 11,
            "label": "骷髏兵"
          },
          {
            "id": "r5",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r6",
            "kind": "enemy",
            "value": 40,
            "label": "史萊姆"
          }
        ]
      },
      {
        "id": "t3",
        "name": "魔王天守",
        "unlockMode": "prev_enemies",
        "rooms": [
          {
            "id": "r7",
            "kind": "add",
            "value": 465,
            "label": "烈焰長槍"
          },
          {
            "id": "r8",
            "kind": "boss",
            "value": 1340,
            "label": "炎獄魔將",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 7,
    "chapter": 1,
    "title": "三塔雙倍抉擇",
    "subtitle": "三座塔同時開放、兩把乘法神兵分在不同塔，先翻哪一把、中間要吸收誰？",
    "heroStartPower": 22,
    "towers": [
      {
        "id": "t1",
        "name": "火藥塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "add",
            "value": 8,
            "label": "力量藥水"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 174,
            "label": "狼騎兵"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 425,
            "label": "獸人戰士"
          }
        ]
      },
      {
        "id": "t2",
        "name": "冰霜塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 40,
            "label": "哥布林"
          },
          {
            "id": "r6",
            "kind": "enemy",
            "value": 740,
            "label": "雙頭食人魔"
          }
        ]
      },
      {
        "id": "t3",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r7",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r8",
            "kind": "boss",
            "value": 1510,
            "label": "紅魔大帝",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 8,
    "chapter": 1,
    "title": "鑰匙在對面塔",
    "subtitle": "想拿的神兵被鎖住了，鑰匙卻在另一座塔的半山腰。",
    "heroStartPower": 24,
    "towers": [
      {
        "id": "t1",
        "name": "暗影塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r2",
            "kind": "add",
            "value": 28,
            "label": "龍鱗護手"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 435,
            "label": "骸骨戰將",
            "lockColor": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "骷髏塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "add",
            "value": 15,
            "label": "烈焰長槍"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 270,
            "label": "岩石魔像",
            "grantsKey": "red"
          },
          {
            "id": "r6",
            "kind": "enemy",
            "value": 865,
            "label": "冰霜巫妖"
          }
        ]
      },
      {
        "id": "t3",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r7",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r8",
            "kind": "enemy",
            "value": 1450,
            "label": "黑騎士"
          },
          {
            "id": "r9",
            "kind": "boss",
            "value": 3130,
            "label": "紅魔大帝",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 9,
    "chapter": 1,
    "title": "三塔連環計",
    "subtitle": "三座塔、兩把神兵、一道鎖。只有少數順序能一路滾雪球到頂。",
    "heroStartPower": 26,
    "towers": [
      {
        "id": "t1",
        "name": "火藥塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 43,
            "label": "骷髏兵"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 1580,
            "label": "熔岩巨人"
          }
        ]
      },
      {
        "id": "t2",
        "name": "哥布林哨塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 315,
            "label": "獸人戰士",
            "grantsKey": "red"
          },
          {
            "id": "r6",
            "kind": "enemy",
            "value": 795,
            "label": "雙頭食人魔"
          }
        ]
      },
      {
        "id": "t3",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r7",
            "kind": "add",
            "value": 13,
            "label": "勇者披風"
          },
          {
            "id": "r8",
            "kind": "enemy",
            "value": 450,
            "label": "獸人戰士",
            "lockColor": "red"
          },
          {
            "id": "r9",
            "kind": "boss",
            "value": 3280,
            "label": "深淵魔王",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 10,
    "chapter": 1,
    "title": "見習篇終章：紅魔哨長",
    "subtitle": "天守裡還藏著神兵，得先肅清前面兩塔才拿得到。一步錯就打不贏魔王！",
    "heroStartPower": 30,
    "towers": [
      {
        "id": "t1",
        "name": "骷髏塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "add",
            "value": 19,
            "label": "力量藥水"
          },
          {
            "id": "r2",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 260,
            "label": "獸人戰士",
            "grantsKey": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "冰霜塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r5",
            "kind": "add",
            "value": 49,
            "label": "力量藥水"
          },
          {
            "id": "r6",
            "kind": "enemy",
            "value": 380,
            "label": "岩石魔像",
            "lockColor": "red"
          }
        ]
      },
      {
        "id": "t3",
        "name": "魔王天守",
        "unlockMode": "prev_enemies",
        "rooms": [
          {
            "id": "r7",
            "kind": "enemy",
            "value": 625,
            "label": "黑曜鐵衛"
          },
          {
            "id": "r8",
            "kind": "boss",
            "value": 1500,
            "label": "紅魔大帝",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 11,
    "chapter": 2,
    "title": "聖盾破咒",
    "subtitle": "÷ 詛咒擋在路上躲不掉！先拿聖盾，還是趁戰力還小時硬吃？",
    "heroStartPower": 40,
    "towers": [
      {
        "id": "t1",
        "name": "暗影塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 35,
            "label": "史萊姆"
          },
          {
            "id": "r2",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 62,
            "label": "岩石魔像"
          }
        ]
      },
      {
        "id": "t2",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "curse_div",
            "value": 2,
            "label": "減半魔沼"
          },
          {
            "id": "r5",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r6",
            "kind": "boss",
            "value": 132,
            "label": "紅魔大帝",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 12,
    "chapter": 2,
    "title": "陷阱要先擋",
    "subtitle": "有的陷阱比你的戰力還深，沒有聖盾就會直接倒下。",
    "heroStartPower": 45,
    "towers": [
      {
        "id": "t1",
        "name": "暗影塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r2",
            "kind": "add",
            "value": 14,
            "label": "聖殿戰鎧"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 280,
            "label": "暗影刺客"
          }
        ]
      },
      {
        "id": "t2",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 85,
            "label": "岩石魔像"
          },
          {
            "id": "r6",
            "kind": "boss",
            "value": 635,
            "label": "紅魔大帝",
            "rescuesHostage": true
          }
        ]
      },
      {
        "id": "t3",
        "name": "詛咒塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r7",
            "kind": "curse_sub",
            "value": 131,
            "label": "落石機關"
          },
          {
            "id": "r8",
            "kind": "enemy",
            "value": 192,
            "label": "岩石魔像"
          }
        ]
      }
    ]
  },
  {
    "id": 13,
    "chapter": 2,
    "title": "十字火藥桶",
    "subtitle": "火藥桶會讓「正上方」和「左右相鄰塔同一層」的敵人戰力減半。先炸再打！",
    "heroStartPower": 50,
    "towers": [
      {
        "id": "t1",
        "name": "火藥塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 270,
            "label": "獸人戰士"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 750,
            "label": "冰霜巫妖"
          }
        ]
      },
      {
        "id": "t2",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 134,
            "label": "狼騎兵"
          },
          {
            "id": "r6",
            "kind": "boss",
            "value": 1590,
            "label": "炎獄魔將",
            "rescuesHostage": true
          }
        ]
      },
      {
        "id": "t3",
        "name": "冰霜塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r7",
            "kind": "add",
            "value": 38,
            "label": "雙刃戰斧"
          },
          {
            "id": "r8",
            "kind": "enemy",
            "value": 455,
            "label": "骸骨戰將"
          }
        ]
      }
    ]
  },
  {
    "id": 14,
    "chapter": 2,
    "title": "詛咒雙重奏",
    "subtitle": "一個 ÷、一個 −，聖盾只有一面。該用在哪一個？",
    "heroStartPower": 55,
    "towers": [
      {
        "id": "t1",
        "name": "冰霜塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r2",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 138,
            "label": "狼騎兵"
          },
          {
            "id": "r4",
            "kind": "enemy",
            "value": 470,
            "label": "骸骨戰將"
          }
        ]
      },
      {
        "id": "t2",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r5",
            "kind": "enemy",
            "value": 46,
            "label": "野狼"
          },
          {
            "id": "r6",
            "kind": "curse_div",
            "value": 4,
            "label": "減半魔沼"
          },
          {
            "id": "r7",
            "kind": "boss",
            "value": 880,
            "label": "深淵魔王",
            "rescuesHostage": true
          }
        ]
      },
      {
        "id": "t3",
        "name": "軍械塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r8",
            "kind": "curse_sub",
            "value": 44,
            "label": "毒沼地刺"
          },
          {
            "id": "r9",
            "kind": "enemy",
            "value": 220,
            "label": "狼騎兵"
          }
        ]
      }
    ]
  },
  {
    "id": 15,
    "chapter": 2,
    "title": "炸開魔王天守",
    "subtitle": "天守前有詛咒，旁邊有火藥桶。引爆時機決定你打不打得過。",
    "heroStartPower": 60,
    "towers": [
      {
        "id": "t1",
        "name": "冰霜塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r2",
            "kind": "curse_div",
            "value": 2,
            "label": "衰弱詛咒"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 166,
            "label": "岩石魔像"
          }
        ]
      },
      {
        "id": "t2",
        "name": "暗影塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "enemy",
            "value": 39,
            "label": "史萊姆"
          },
          {
            "id": "r5",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r6",
            "kind": "enemy",
            "value": 310,
            "label": "狼騎兵"
          }
        ]
      },
      {
        "id": "t3",
        "name": "魔王天守",
        "unlockMode": "prev_enemies",
        "rooms": [
          {
            "id": "r7",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r8",
            "kind": "boss",
            "value": 620,
            "label": "炎獄魔將",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 16,
    "chapter": 2,
    "title": "聖盾該留給誰",
    "subtitle": "兩面聖盾、兩道詛咒，還有要先翻倍的神兵。不能浪費任何一面盾！",
    "heroStartPower": 70,
    "towers": [
      {
        "id": "t1",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 46,
            "label": "野狼"
          },
          {
            "id": "r3",
            "kind": "add",
            "value": 63,
            "label": "力量藥水"
          },
          {
            "id": "r4",
            "kind": "boss",
            "value": 1280,
            "label": "骸骨君王",
            "rescuesHostage": true
          }
        ]
      },
      {
        "id": "t2",
        "name": "詛咒塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r5",
            "kind": "curse_div",
            "value": 4,
            "label": "石化凝視"
          },
          {
            "id": "r6",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r7",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r8",
            "kind": "enemy",
            "value": 325,
            "label": "獸人戰士"
          }
        ]
      },
      {
        "id": "t3",
        "name": "骷髏塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r9",
            "kind": "curse_sub",
            "value": 225,
            "label": "毒沼地刺"
          },
          {
            "id": "r10",
            "kind": "enemy",
            "value": 535,
            "label": "岩石魔像"
          }
        ]
      }
    ]
  },
  {
    "id": 17,
    "chapter": 2,
    "title": "雙桶連爆",
    "subtitle": "兩個火藥桶的爆破範圍會重疊，同一個敵人可以被炸兩次！",
    "heroStartPower": 80,
    "towers": [
      {
        "id": "t1",
        "name": "哥布林哨塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r2",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 930,
            "label": "暗影刺客",
            "grantsKey": "red"
          },
          {
            "id": "r4",
            "kind": "enemy",
            "value": 1210,
            "label": "黑曜鐵衛"
          }
        ]
      },
      {
        "id": "t2",
        "name": "暗影塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r5",
            "kind": "add",
            "value": 53,
            "label": "勇者披風"
          },
          {
            "id": "r6",
            "kind": "enemy",
            "value": 1770,
            "label": "冰霜巫妖",
            "lockColor": "red"
          },
          {
            "id": "r7",
            "kind": "enemy",
            "value": 2670,
            "label": "雙頭食人魔"
          }
        ]
      },
      {
        "id": "t3",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r8",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r9",
            "kind": "enemy",
            "value": 236,
            "label": "暗影刺客"
          },
          {
            "id": "r10",
            "kind": "boss",
            "value": 5450,
            "label": "骸骨君王",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 18,
    "chapter": 2,
    "title": "鑰匙與詛咒",
    "subtitle": "鑰匙在詛咒後面，神兵在鎖後面。順序全部串在一起了。",
    "heroStartPower": 90,
    "towers": [
      {
        "id": "t1",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 1830,
            "label": "冰霜巫妖"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 2880,
            "label": "冰霜巫妖"
          },
          {
            "id": "r4",
            "kind": "boss",
            "value": 7180,
            "label": "炎獄魔將",
            "rescuesHostage": true
          }
        ]
      },
      {
        "id": "t2",
        "name": "暗影塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r5",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r6",
            "kind": "curse_div",
            "value": 4,
            "label": "減半魔沼"
          },
          {
            "id": "r7",
            "kind": "enemy",
            "value": 58,
            "label": "哥布林",
            "grantsKey": "red"
          },
          {
            "id": "r8",
            "kind": "enemy",
            "value": 805,
            "label": "雙頭食人魔"
          }
        ]
      },
      {
        "id": "t3",
        "name": "火藥塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r9",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍",
            "lockColor": "red"
          },
          {
            "id": "r10",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r11",
            "kind": "enemy",
            "value": 2100,
            "label": "黑騎士"
          }
        ]
      }
    ]
  },
  {
    "id": 19,
    "chapter": 2,
    "title": "全機關總動員",
    "subtitle": "加、乘、聖盾、陷阱、詛咒、火藥、鑰匙一次到齊。",
    "heroStartPower": 100,
    "towers": [
      {
        "id": "t1",
        "name": "熔岩塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "add",
            "value": 35,
            "label": "力量藥水"
          },
          {
            "id": "r2",
            "kind": "curse_div",
            "value": 2,
            "label": "石化凝視"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 97,
            "label": "狼騎兵",
            "grantsKey": "red"
          },
          {
            "id": "r4",
            "kind": "enemy",
            "value": 395,
            "label": "狼騎兵"
          }
        ]
      },
      {
        "id": "t2",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r5",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍",
            "lockColor": "red"
          },
          {
            "id": "r6",
            "kind": "curse_sub",
            "value": 245,
            "label": "落石機關"
          },
          {
            "id": "r7",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r8",
            "kind": "boss",
            "value": 810,
            "label": "深淵魔王",
            "rescuesHostage": true
          }
        ]
      },
      {
        "id": "t3",
        "name": "軍械塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r9",
            "kind": "enemy",
            "value": 52,
            "label": "史萊姆"
          },
          {
            "id": "r10",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r11",
            "kind": "enemy",
            "value": 266,
            "label": "獸人戰士"
          }
        ]
      }
    ]
  },
  {
    "id": 20,
    "chapter": 2,
    "title": "聖盾篇終章：炎獄魔將",
    "subtitle": "天守裡的神兵要先肅清三塔才拿得到，算錯一步就差那一點點。",
    "heroStartPower": 120,
    "towers": [
      {
        "id": "t1",
        "name": "軍械塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "add",
            "value": 72,
            "label": "聖殿戰鎧"
          },
          {
            "id": "r2",
            "kind": "curse_div",
            "value": 4,
            "label": "衰弱詛咒"
          },
          {
            "id": "r3",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r4",
            "kind": "enemy",
            "value": 1250,
            "label": "黑騎士",
            "lockColor": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "熔岩塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r5",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r6",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r7",
            "kind": "curse_sub",
            "value": 610,
            "label": "毒沼地刺"
          },
          {
            "id": "r8",
            "kind": "enemy",
            "value": 710,
            "label": "黑騎士",
            "grantsKey": "red"
          }
        ]
      },
      {
        "id": "t3",
        "name": "魔王天守",
        "unlockMode": "prev_enemies",
        "rooms": [
          {
            "id": "r9",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r10",
            "kind": "boss",
            "value": 5600,
            "label": "紅魔哨長",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 21,
    "chapter": 3,
    "title": "四塔迷陣",
    "subtitle": "四座塔同時開放，可以走的順序暴增——但能通關的只有少數幾條。",
    "heroStartPower": 200,
    "towers": [
      {
        "id": "t1",
        "name": "詛咒塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "add",
            "value": 61,
            "label": "聖殿戰鎧"
          },
          {
            "id": "r2",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 1670,
            "label": "熔岩巨人",
            "grantsKey": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "哥布林哨塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 194,
            "label": "獸人戰士"
          },
          {
            "id": "r6",
            "kind": "enemy",
            "value": 3280,
            "label": "黑騎士"
          }
        ]
      },
      {
        "id": "t3",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r7",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r8",
            "kind": "enemy",
            "value": 820,
            "label": "冰霜巫妖"
          },
          {
            "id": "r9",
            "kind": "boss",
            "value": 11600,
            "label": "紅魔大帝",
            "rescuesHostage": true
          }
        ]
      },
      {
        "id": "t4",
        "name": "軍械塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r10",
            "kind": "curse_div",
            "value": 2,
            "label": "減半魔沼"
          },
          {
            "id": "r11",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾",
            "lockColor": "red"
          },
          {
            "id": "r12",
            "kind": "enemy",
            "value": 5670,
            "label": "熔岩巨人"
          }
        ]
      }
    ]
  },
  {
    "id": 22,
    "chapter": 3,
    "title": "魔王天守的試煉",
    "subtitle": "三塔一天守，每一面聖盾、每一桶火藥都得用在刀口上。",
    "heroStartPower": 220,
    "towers": [
      {
        "id": "t1",
        "name": "暗影塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 620,
            "label": "狼騎兵"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 14800,
            "label": "虛空魔將",
            "lockColor": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "火藥塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r4",
            "kind": "add",
            "value": 121,
            "label": "烈焰長槍"
          },
          {
            "id": "r5",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r6",
            "kind": "enemy",
            "value": 1280,
            "label": "冰霜巫妖"
          }
        ]
      },
      {
        "id": "t3",
        "name": "骷髏塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r7",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r8",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r9",
            "kind": "enemy",
            "value": 7600,
            "label": "末日巨像",
            "grantsKey": "red"
          }
        ]
      },
      {
        "id": "t4",
        "name": "魔王天守",
        "unlockMode": "prev_enemies",
        "rooms": [
          {
            "id": "r10",
            "kind": "curse_sub",
            "value": 33900,
            "label": "落石機關"
          },
          {
            "id": "r11",
            "kind": "boss",
            "value": 30600,
            "label": "炎獄魔將",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 23,
    "chapter": 3,
    "title": "火藥十字路口",
    "subtitle": "兩桶火藥分在相鄰的塔，誰先炸、炸到誰，結果完全不同。",
    "heroStartPower": 240,
    "towers": [
      {
        "id": "t1",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r2",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍",
            "lockColor": "red"
          },
          {
            "id": "r3",
            "kind": "curse_div",
            "value": 3,
            "label": "衰弱詛咒"
          },
          {
            "id": "r4",
            "kind": "boss",
            "value": 14600,
            "label": "骸骨君王",
            "rescuesHostage": true
          }
        ]
      },
      {
        "id": "t2",
        "name": "軍械塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r5",
            "kind": "add",
            "value": 155,
            "label": "烈焰長槍"
          },
          {
            "id": "r6",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r7",
            "kind": "enemy",
            "value": 550,
            "label": "獸人戰士"
          }
        ]
      },
      {
        "id": "t3",
        "name": "骷髏塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r8",
            "kind": "enemy",
            "value": 600,
            "label": "熔岩巨人"
          },
          {
            "id": "r9",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r10",
            "kind": "enemy",
            "value": 16160,
            "label": "末日巨像"
          }
        ]
      },
      {
        "id": "t4",
        "name": "詛咒塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r11",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r12",
            "kind": "enemy",
            "value": 3620,
            "label": "熔岩巨人",
            "grantsKey": "red"
          }
        ]
      }
    ]
  },
  {
    "id": 24,
    "chapter": 3,
    "title": "雙鑰迷宮",
    "subtitle": "紅鑰匙、藍鑰匙各鎖一層。先開哪道鎖？",
    "heroStartPower": 260,
    "towers": [
      {
        "id": "t1",
        "name": "詛咒塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 335,
            "label": "骸骨戰將"
          },
          {
            "id": "r2",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r3",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r4",
            "kind": "enemy",
            "value": 12340,
            "label": "混沌魔龍",
            "grantsKey": "cyan"
          }
        ]
      },
      {
        "id": "t2",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r5",
            "kind": "add",
            "value": 134,
            "label": "烈焰長槍"
          },
          {
            "id": "r6",
            "kind": "curse_sub",
            "value": 60100,
            "label": "落石機關",
            "lockColor": "cyan"
          },
          {
            "id": "r7",
            "kind": "curse_div",
            "value": 2,
            "label": "石化凝視"
          },
          {
            "id": "r8",
            "kind": "boss",
            "value": 36100,
            "label": "紅魔哨長",
            "rescuesHostage": true
          }
        ]
      },
      {
        "id": "t3",
        "name": "冰霜塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r9",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r10",
            "kind": "enemy",
            "value": 10400,
            "label": "混沌魔龍",
            "grantsKey": "red"
          },
          {
            "id": "r11",
            "kind": "enemy",
            "value": 18600,
            "label": "遠古飛龍"
          }
        ]
      },
      {
        "id": "t4",
        "name": "骷髏塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r12",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r13",
            "kind": "enemy",
            "value": 15400,
            "label": "末日巨像",
            "lockColor": "red"
          }
        ]
      }
    ]
  },
  {
    "id": 25,
    "chapter": 3,
    "title": "詛咒長廊",
    "subtitle": "三道詛咒、兩面聖盾。總有一道要硬吃——吃哪一道最划算？",
    "heroStartPower": 300,
    "towers": [
      {
        "id": "t1",
        "name": "哥布林哨塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "curse_sub",
            "value": 121,
            "label": "毒沼地刺"
          },
          {
            "id": "r2",
            "kind": "curse_div",
            "value": 3,
            "label": "石化凝視"
          },
          {
            "id": "r3",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r4",
            "kind": "enemy",
            "value": 4860,
            "label": "黑曜鐵衛",
            "grantsKey": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "軍械塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r5",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r6",
            "kind": "enemy",
            "value": 670,
            "label": "黑騎士"
          },
          {
            "id": "r7",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r8",
            "kind": "enemy",
            "value": 18300,
            "label": "末日巨像"
          }
        ]
      },
      {
        "id": "t3",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r9",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r10",
            "kind": "curse_div",
            "value": 3,
            "label": "石化凝視",
            "lockColor": "red"
          },
          {
            "id": "r11",
            "kind": "boss",
            "value": 38200,
            "label": "紅魔大帝",
            "rescuesHostage": true
          }
        ]
      },
      {
        "id": "t4",
        "name": "骷髏塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r12",
            "kind": "add",
            "value": 105,
            "label": "雙刃戰斧"
          },
          {
            "id": "r13",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r14",
            "kind": "enemy",
            "value": 1430,
            "label": "雙頭食人魔"
          }
        ]
      }
    ]
  },
  {
    "id": 26,
    "chapter": 3,
    "title": "三倍雷戟的時機",
    "subtitle": "三把神兵大多是 ×3，翻倍前多吸收一隻怪，結果差好幾倍。",
    "heroStartPower": 320,
    "towers": [
      {
        "id": "t1",
        "name": "軍械塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "curse_div",
            "value": 2,
            "label": "衰弱詛咒"
          },
          {
            "id": "r2",
            "kind": "enemy",
            "value": 205,
            "label": "骸骨戰將"
          },
          {
            "id": "r3",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r4",
            "kind": "enemy",
            "value": 9830,
            "label": "深淵泰坦",
            "grantsKey": "red",
            "lockColor": "cyan"
          }
        ]
      },
      {
        "id": "t2",
        "name": "骷髏塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r5",
            "kind": "add",
            "value": 175,
            "label": "龍鱗護手"
          },
          {
            "id": "r6",
            "kind": "enemy",
            "value": 430,
            "label": "獸人戰士"
          },
          {
            "id": "r7",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r8",
            "kind": "enemy",
            "value": 105400,
            "label": "遠古飛龍"
          }
        ]
      },
      {
        "id": "t3",
        "name": "熔岩塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r9",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r10",
            "kind": "enemy",
            "value": 6310,
            "label": "末日巨像",
            "grantsKey": "cyan"
          },
          {
            "id": "r11",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟",
            "lockColor": "red"
          },
          {
            "id": "r12",
            "kind": "enemy",
            "value": 97400,
            "label": "深淵泰坦"
          }
        ]
      },
      {
        "id": "t4",
        "name": "魔王天守",
        "unlockMode": "prev_enemies",
        "rooms": [
          {
            "id": "r13",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r14",
            "kind": "boss",
            "value": 192000,
            "label": "紅魔大帝",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 27,
    "chapter": 3,
    "title": "連環破甲",
    "subtitle": "五層高塔加上兩桶火藥，爆破範圍和攻略順序環環相扣。",
    "heroStartPower": 360,
    "towers": [
      {
        "id": "t1",
        "name": "暗影塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "enemy",
            "value": 585,
            "label": "暗影刺客",
            "grantsKey": "red"
          },
          {
            "id": "r2",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r3",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r4",
            "kind": "add",
            "value": 1200,
            "label": "龍鱗護手"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 12400,
            "label": "混沌魔龍"
          }
        ]
      },
      {
        "id": "t2",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r6",
            "kind": "curse_div",
            "value": 3,
            "label": "石化凝視"
          },
          {
            "id": "r7",
            "kind": "curse_sub",
            "value": 2300,
            "label": "腐蝕陷阱"
          },
          {
            "id": "r8",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r9",
            "kind": "boss",
            "value": 49000,
            "label": "炎獄魔將",
            "rescuesHostage": true
          }
        ]
      },
      {
        "id": "t3",
        "name": "哥布林哨塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r10",
            "kind": "add",
            "value": 280,
            "label": "力量藥水"
          },
          {
            "id": "r11",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r12",
            "kind": "enemy",
            "value": 15960,
            "label": "冰霜巫妖"
          }
        ]
      },
      {
        "id": "t4",
        "name": "骷髏塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r13",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍",
            "lockColor": "red"
          },
          {
            "id": "r14",
            "kind": "enemy",
            "value": 12600,
            "label": "遠古飛龍"
          }
        ]
      }
    ]
  },
  {
    "id": 28,
    "chapter": 3,
    "title": "深淵四重塔",
    "subtitle": "四座高塔、兩把鑰匙、三把神兵。上百條路線裡只有極少數能通關。",
    "heroStartPower": 400,
    "towers": [
      {
        "id": "t1",
        "name": "魔王天守",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r2",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r3",
            "kind": "enemy",
            "value": 177400,
            "label": "深淵泰坦"
          },
          {
            "id": "r4",
            "kind": "boss",
            "value": 335000,
            "label": "骸骨君王",
            "rescuesHostage": true
          }
        ]
      },
      {
        "id": "t2",
        "name": "詛咒塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r5",
            "kind": "enemy",
            "value": 10000,
            "label": "混沌魔龍",
            "lockColor": "cyan"
          },
          {
            "id": "r6",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟",
            "lockColor": "red"
          },
          {
            "id": "r7",
            "kind": "curse_sub",
            "value": 167000,
            "label": "落石機關"
          },
          {
            "id": "r8",
            "kind": "enemy",
            "value": 145000,
            "label": "末日巨像"
          }
        ]
      },
      {
        "id": "t3",
        "name": "火藥塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r9",
            "kind": "add",
            "value": 310,
            "label": "雙刃戰斧"
          },
          {
            "id": "r10",
            "kind": "curse_div",
            "value": 3,
            "label": "石化凝視"
          },
          {
            "id": "r11",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r12",
            "kind": "enemy",
            "value": 1980,
            "label": "黑騎士",
            "grantsKey": "cyan"
          }
        ]
      },
      {
        "id": "t4",
        "name": "骷髏塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r13",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r14",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r15",
            "kind": "enemy",
            "value": 21400,
            "label": "混沌魔龍",
            "grantsKey": "red"
          }
        ]
      }
    ]
  },
  {
    "id": 29,
    "chapter": 3,
    "title": "最後的補給",
    "subtitle": "所有機關全數登場，天守裡還藏著最後的補給。",
    "heroStartPower": 450,
    "towers": [
      {
        "id": "t1",
        "name": "暗影塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r2",
            "kind": "add",
            "value": 1100,
            "label": "龍鱗護手"
          },
          {
            "id": "r3",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r4",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾",
            "lockColor": "cyan"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 42700,
            "label": "末日巨像"
          }
        ]
      },
      {
        "id": "t2",
        "name": "火藥塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r6",
            "kind": "add",
            "value": 305,
            "label": "烈焰長槍"
          },
          {
            "id": "r7",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r8",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r9",
            "kind": "enemy",
            "value": 44200,
            "label": "末日巨像",
            "grantsKey": "cyan",
            "lockColor": "red"
          }
        ]
      },
      {
        "id": "t3",
        "name": "冰霜塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r10",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r11",
            "kind": "curse_div",
            "value": 4,
            "label": "衰弱詛咒"
          },
          {
            "id": "r12",
            "kind": "curse_sub",
            "value": 3340,
            "label": "毒沼地刺"
          },
          {
            "id": "r13",
            "kind": "enemy",
            "value": 10800,
            "label": "混沌魔龍",
            "grantsKey": "red"
          }
        ]
      },
      {
        "id": "t4",
        "name": "魔王天守",
        "unlockMode": "prev_enemies",
        "rooms": [
          {
            "id": "r14",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r15",
            "kind": "boss",
            "value": 160800,
            "label": "紅魔大帝",
            "rescuesHostage": true
          }
        ]
      }
    ]
  },
  {
    "id": 30,
    "chapter": 3,
    "title": "魔王城終章：紅魔大帝",
    "subtitle": "最終決戰！15 層魔王城，只有算準每一步的勇者能救出人質。",
    "heroStartPower": 500,
    "towers": [
      {
        "id": "t1",
        "name": "暗影塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r1",
            "kind": "curse_div",
            "value": 3,
            "label": "減半魔沼"
          },
          {
            "id": "r2",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r3",
            "kind": "mul",
            "value": 3,
            "label": "三倍雷戟"
          },
          {
            "id": "r4",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶"
          },
          {
            "id": "r5",
            "kind": "enemy",
            "value": 24200,
            "label": "虛空魔將",
            "grantsKey": "red"
          }
        ]
      },
      {
        "id": "t2",
        "name": "火藥塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r6",
            "kind": "shield",
            "value": 1,
            "label": "神聖護盾"
          },
          {
            "id": "r7",
            "kind": "add",
            "value": 230,
            "label": "勇者披風"
          },
          {
            "id": "r8",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r9",
            "kind": "curse_div",
            "value": 3,
            "label": "衰弱詛咒"
          },
          {
            "id": "r10",
            "kind": "enemy",
            "value": 2790,
            "label": "冰霜巫妖",
            "grantsKey": "cyan"
          }
        ]
      },
      {
        "id": "t3",
        "name": "冰霜塔",
        "unlockMode": "open",
        "rooms": [
          {
            "id": "r11",
            "kind": "mul",
            "value": 2,
            "label": "倍增聖劍"
          },
          {
            "id": "r12",
            "kind": "barrel",
            "value": 2,
            "label": "破甲火藥桶",
            "lockColor": "cyan"
          },
          {
            "id": "r13",
            "kind": "enemy",
            "value": 45000,
            "label": "虛空魔將",
            "lockColor": "red"
          }
        ]
      },
      {
        "id": "t4",
        "name": "魔王天守",
        "unlockMode": "prev_enemies",
        "rooms": [
          {
            "id": "r14",
            "kind": "curse_sub",
            "value": 21700,
            "label": "毒沼地刺"
          },
          {
            "id": "r15",
            "kind": "boss",
            "value": 54600,
            "label": "炎獄魔將",
            "rescuesHostage": true
          }
        ]
      }
    ]
  }
];

// Golden First 5 Fast-Paced Reorder + Multi-Route Freedom Calibration:
// Gives previously single-solution stages (S1, S8, S10, S20) a slight starting/boss buffer so 2–3 smart orders can win!
const TOWER_GOLDEN_ORDER = [
  1, 2, 13, 5, 11, 3, 4, 6, 7, 10,
  12, 14, 15, 8, 16, 17, 9, 18, 19, 20,
  21, 22, 23, 24, 25, 26, 27, 28, 29, 30,
];
const MULTI_ROUTE_BOOST_IDS = new Set([1, 8, 10, 20]);
const _towerByOrigId = new Map(RAW_TOWER_LEVELS.map((l) => [l.id, l]));
export const TOWER_LEVELS: TowerLevelDef[] = TOWER_GOLDEN_ORDER.map((origId, idx) => {
  const base = _towerByOrigId.get(origId)!;
  const id = idx + 1;
  const chapter = (idx < 10 ? 1 : idx < 20 ? 2 : 3) as 1 | 2 | 3;
  if (!MULTI_ROUTE_BOOST_IDS.has(id)) {
    return { ...base, id, chapter };
  }
  // Open 2–3 distinct valid winning routes while keeping highest-power sequence optimal
  const boostFactor = id === 8 ? 1.45 : 1.12;
  const heroStartPower = Math.max(base.heroStartPower + 3, Math.round(base.heroStartPower * boostFactor));
  const towers = base.towers.map((t) => ({
    ...t,
    rooms: t.rooms.map((r) =>
      r.kind === 'boss'
        ? { ...r, value: Math.max(10, Math.round(r.value * 0.78)) }
        : id === 8 && r.kind === 'enemy'
          ? { ...r, value: Math.max(5, Math.round(r.value * 0.85)) }
          : r
    ),
  }));
  return { ...base, id, chapter, heroStartPower, towers };
});
