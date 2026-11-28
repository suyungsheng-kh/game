# 🎮 Web Game Collection (`suyungsheng-kh/game`)

[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](./LICENSE)
[![Deploy Games to GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Auto%20Deploy-38bdf8?logo=github)](https://suyungsheng-kh.github.io/game/)

個人原創網頁遊戲作品集倉庫。每個遊戲獨立存放於專屬子資料夾，並透過 GitHub Actions 自動編譯發布至 GitHub Pages。

- 🌐 **遊戲大廳入口**：https://suyungsheng-kh.github.io/game/

---

## 🕹️ 目前收錄遊戲

| 遊戲名稱 | 資料夾 | 類型與特色 | 線上遊玩 |
| :--- | :--- | :--- | :--- |
| **⚡ 霓虹防線：極限彈幕**<br>*(Neon Frontline: Hyper Barrage)* | [`neon-frontline-td/`](./neon-frontline-td) | 沙漏網格領地爭奪、`+1`～`+199` / `×2` 牆面反彈充能、12 種肉鴿戰術晶片三選一、自由沙盒模式 | [立即遊玩](https://suyungsheng-kh.github.io/game/neon-frontline-td/) |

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
