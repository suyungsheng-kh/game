# 💥 火柴人：極限彈幕 (Stickman: Hyper Barrage)

[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](./LICENSE)
[![Built with Vite](https://img.shields.io/badge/Vite-6.x-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

《火柴人經典神作系列》彈幕領地對決篇！操控頭綁黃金頭帶的**火柴人砲兵指揮官**，在沙漏型霓虹陣地中利用兩側倍率牆反彈充能（`+1` ～ `+199` / `×2`），觸發同心圓扇形極限彈幕擊潰藍軍火柴人首領！

▶️ **線上遊玩**：https://suyungsheng-kh.github.io/game/stickman-game/neon-frontline-td/ （單波約 45–90 秒）

## 🎮 核心玩法與三大模式

- **🏆 30 關戰役**：六種規則輪流登場——雙翼對決、鏡像反轉、倍率狂潮、堡壘圍城、反彈風暴、魔王雙砲。
- **🔥 無盡肉鴿**：一波接一波迎戰藍軍，升級時從 **12 種戰術晶片** 中挑選，可開啟自動選晶片。
- **🧪 自由沙盒**：點場上的倍率方塊切換 `+1`～`+199` 或 `×2`，自由調整雙方射速與齊射數。
- **名牌轉蛋**：可組出 320 種名牌。

## 🕹️ 操作

| 操作 | 功能 |
| --- | --- |
| 按住畫面拖曳 | 瞄準（戰役第 2、3 章放著自動擺頭只有 60% 火力，按住瞄準才有 100%） |
| `空白鍵` | 施放 EMP 清屏（集滿 100% 時） |

## 🧩 全系列共用系統

九款火柴人遊戲共用同一個金幣錢包與造型，在同一個網站上換一款玩，金幣和造型都會跟著走。

- **更衣室**：6 款造型。每集滿 15★ 可開一個里程碑寶箱，最多 90★。
- **連勝加成**：連續過關 2／3／5 次，金幣 ×1.2／×1.5／×2.0。
- **翻車圖鑑**：收集 18 種失敗趣味結局，失敗也有 15 金幣安慰獎。
- **FEVER TIME** 與 **3 種音效包**（經典街機、爆笑卡通、療癒鋼琴），背景音樂可開關與調音量。

## 🛠️ 本地開發與建置

需要 Node.js，第一次先執行 `npm ci`。

```bash
npm ci
npm run dev     # 啟動開發伺服器 (port 5175)
npm run build   # TypeScript 檢查與打包輸出至 dist/
```

| 檔案 | 內容 |
| --- | --- |
| `src/engine.ts` | 彈幕、反彈與倍率計算 |
| `src/campaignLevels.ts` | 30 關戰役與六種規則；第 2、3 章難度調 `STAGE_PRESSURE`（數字越大藍軍越強） |
| `src/upgrades.ts` | 12 種戰術晶片 |
| `src/stickmanCharacter.ts` | 火柴人的外觀、動作與表情（只影響畫面）；除倍增跑酷外八款各有一份，內容相同 |
| `src/arcadeJuice.ts`、`src/ArcadeMetaBar.tsx` | 全系列共用系統，九款各有一份，修改時要一起更新 |

進度存在瀏覽器的 `localStorage`（`stickman_barrage_save_v1`），清除瀏覽器資料會遺失。

推送到 `main` 後，GitHub Actions 會自動編譯並發布。回到 [火柴人遊樂場](../) 或 [作品集首頁](../../README.md)。
