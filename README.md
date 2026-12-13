# 🎮 Web Game Arcade Collection (`suyungsheng-kh/game`)

[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](./LICENSE)
[![Deploy Games to GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Auto%20Deploy-38bdf8?logo=github)](https://suyungsheng-kh.github.io/game/)

個人原創網頁遊戲作品集倉庫。每款遊戲獨立存放於專屬子資料夾，共用統一作品集大廳入口與跨遊戲快速切換導覽，並透過 GitHub Actions 自動編譯發布至 GitHub Pages。

- 🌐 **遊戲總大廳入口**：https://suyungsheng-kh.github.io/game/

---

## 🕹️ 目前收錄的四款獨立遊戲

| 遊戲名稱 | 資料夾 | 類型與核心特色 | 線上遊玩 |
| :--- | :--- | :--- | :--- |
| **📍 火柴人：拔插銷救人**<br>*(Stickman: Pin Rescue)* | [`stickman-pin-rescue/`](./stickman-pin-rescue) | 30 關手工救援戰役 ＋ 無限隨機地牢：水火化黑曜石、強酸氣化岩漿、彈簧空投炸彈、木箱防線、雙人質與火山限時倒數 | [立即遊玩](https://suyungsheng-kh.github.io/game/stickman-pin-rescue/) |
| **🏎️ 火柴人：移車出庫**<br>*(Stickman: Parking Jam)* | [`stickman-parking-jam/`](./stickman-parking-jam) | 25 關塞車解鎖戰役 ＋ BFS 即時可解無限隨機停車場：護欄死角借位、施工三角錐、閃避低頭族路人火柴人與最佳下一步提示 | [立即遊玩](https://suyungsheng-kh.github.io/game/stickman-parking-jam/) |
| **💥 火柴人：極限彈幕**<br>*(Stickman: Hyper Barrage)* | [`neon-frontline-td/`](./neon-frontline-td) | 火柴人砲兵沙漏陣地爭奪、`+1`～`+199` / `×2` 牆面反彈充能、12 種肉鴿戰術晶片三選一、自由沙盒實驗室 | [立即遊玩](https://suyungsheng-kh.github.io/game/neon-frontline-td/) |
| **🏰 火柴人：數字攻塔**<br>*(Stickman: Number Tower)* | [`stickman-number-tower/`](./stickman-number-tower) | 30 關數學驗證戰役 ＋ 無限隨機摩天塔：先加後乘、聖盾抵銷減半詛咒、火藥桶雙向破甲、4 階神兵進化、悔棋退回與死鎖提示 | [立即遊玩](https://suyungsheng-kh.github.io/game/stickman-number-tower/) |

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
