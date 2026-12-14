# 🎮 Web Game Arcade Collection (`suyungsheng-kh/game`)

[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](./LICENSE)
[![Deploy Games to GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Auto%20Deploy-38bdf8?logo=github)](https://suyungsheng-kh.github.io/game/)

個人原創網頁遊戲作品集倉庫。每款遊戲獨立存放於專屬子資料夾，共用統一作品集大廳入口與跨遊戲快速切換導覽，並透過 GitHub Actions 自動編譯發布至 GitHub Pages。

- 🌐 **遊戲總大廳入口**：https://suyungsheng-kh.github.io/game/

---

## 🕹️ 目前收錄的六款獨立遊戲

| 遊戲名稱 | 資料夾 | 類型與核心特色 | 線上遊玩 |
| :--- | :--- | :--- | :--- |
| **📍 火柴人：拔插銷救人**<br>*(Stickman: Pin Rescue)* | [`stickman-pin-rescue/`](./stickman-pin-rescue) | 30 關手工救援戰役 ＋ 無限隨機地牢：水火化黑曜石、強酸氣化岩漿、彈簧空投炸彈、木箱防線、雙人質與火山限時倒數 | [立即遊玩](https://suyungsheng-kh.github.io/game/stickman-pin-rescue/) |
| **🏎️ 火柴人：移車出庫**<br>*(Stickman: Parking Jam)* | [`stickman-parking-jam/`](./stickman-parking-jam) | 30 關塞車解鎖戰役（鑰匙地鎖／VIP 搶先出庫／限步任務三規則輪換）＋ BFS 無限停車場 ＋ 320 組合名牌轉蛋 | [立即遊玩](https://suyungsheng-kh.github.io/game/stickman-parking-jam/) |
| **💥 火柴人：極限彈幕**<br>*(Stickman: Hyper Barrage)* | [`neon-frontline-td/`](./neon-frontline-td) | 30 關三章戰術戰役（雙翼對決／鏡像反轉／倍率狂潮／堡壘圍城／反彈風暴／魔王雙砲六規則輪換）＋ 無盡肉鴿 12 晶片 ＋ 自由沙盒 ＋ 320 組合名牌轉蛋 | [立即遊玩](https://suyungsheng-kh.github.io/game/neon-frontline-td/) |
| **🏰 火柴人：數字攻塔**<br>*(Stickman: Number Tower)* | [`stickman-number-tower/`](./stickman-number-tower) | 30 關由下往上逐層爬塔戰役 ＋ 無限隨機摩天塔：提早翻倍與先加後乘抉擇、聖盾破咒、十字火藥桶跨塔破甲、4 階神兵進化、悔棋與死鎖提示 | [立即遊玩](https://suyungsheng-kh.github.io/game/stickman-number-tower/) |
| **✏️ 火柴人：一筆畫救援**<br>*(Stickman: Draw to Save)* | [`stickman-draw-rescue/`](./stickman-draw-rescue) | 30 關物理實測一筆畫護罩戰役 ＋ 無限隨機救援：2D 剛體平衡、殺人蜂群、岩漿、尖刺、滾石導流、鐵釘吊掛、強風與定時炸彈 | [立即遊玩](https://suyungsheng-kh.github.io/game/stickman-draw-rescue/) |
| **🏃 火柴人：倍增跑酷**<br>*(Stickman: Math Gate Runner)* | [`stickman-crowd-runner/`](./stickman-crowd-runner) | 30 關偽 3D 透視算術跑酷戰役 ＋ 無限千人跑酷：藍紅門即時心算、射擊洗白紅門、拆桶升三管火力、擺盪電鋸、斷橋與終點巨魔決戰 | [立即遊玩](https://suyungsheng-kh.github.io/game/stickman-crowd-runner/) |

---

## ➕ 日後如何新增下一款遊戲？

本倉庫的 [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) 已設計為**自動掃描打包架構**：

1. 在根目錄下建立新遊戲的子資料夾（例如 `space-shooter/`）：
   - 若為 **Vite / React / TypeScript** 專案（含 `package.json` 且 `vite.config.ts` 設定 `base: './'`），部署時會自動執行 `npm ci && npm run build` 並將 `dist/` 發布至 `/game/<資料夾名稱>/`。
   - 若為 **純靜態 HTML/JS** 遊戲（直接含 `index.html`），部署時會自動複製至 `/game/<資料夾名稱>/`。
2. 在根目錄 [`index.html`](./index.html) 補上一張指向 `./<資料夾名稱>/` 的遊戲卡片。
3. `git add . && git commit -m "Add new game" && git push` 即可自動上線！

---

## 📄 授權條款

本倉庫採用 [MIT License](./LICENSE) 開源授權。
