# ⚡ 霓虹防線：極限彈幕 (Neon Frontline: Hyper Barrage)

[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](./LICENSE)
[![Built with Vite](https://img.shields.io/badge/Vite-6.x-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

一款結合 **沙漏型霓虹網格領地爭奪**、**側牆倍率充能（`+1` ～ `+199` / `×2`）** 與 **Roguelike 戰術晶片強化** 的高幀率 HTML5 Canvas 彈幕對決網頁遊戲。全程採用程序化繪製與 Web Audio API 即時合成音效，零外部商業美術與音檔依賴。

---

## 🎮 核心玩法與模式

- **🔥 肉鴿闖關模式**：操控底部黃金主砲對決頂部藍方 AI 核心。每吞噬一定數量的敵方網格或突破波次（Wave），即可觸發 **戰術晶片三選一**（扇形齊射、超導穿透、電漿九宮格擴散、左翼紫晶進化 `+99`、神話級 `×2` 裂變矩陣、雙翼斜射副砲等 12 種強化）。
- **✨ 經典對決模式**：不對稱倍率走廊對決（左側 `+1` 穩定充能、右側 `+99` 超載爆發），按住畫面拖曳瞄準右側紫晶牆面即可觸發同心圓扇形彈幕逆轉戰線。
- **🧪 自由沙盒模式**：點擊場上任意一個側邊方塊即可即時切換 `+1`、`+5`、`+15`、`+50`、`+99`、`+199` 或 `×2`，並可自由調整雙方射速、齊射數、充能效率與遊戲倍速（`1x` / `2x` / `3x`）。

### 操作方式
- **自動／手動瞄準**：預設開啟自動擺頭掃射；**隨時按住滑鼠左鍵或觸控拖曳畫面**，即可手動導引雷射瞄準線集中刷滿指定倍率牆，或點擊下方按鈕切換純手動瞄準。
- **音效開關**：點擊戰場右下角喇叭圖示或下方控制列即可切換 Web Audio 合成音效。

---

## 🛠️ 本機開發與建置

確保環境已安裝 **Node.js 18+**，於專案目錄執行：

```bash
# 1. 安裝依賴套件
npm install

# 2. 啟動開發伺服器 (預設 http://localhost:5175)
npm run dev

# 3. 型別檢查並打包純靜態部署檔至 dist/
npm run build

# 4. 本機預覽打包結果
npm run preview
```

---

## 🚀 上傳至 GitHub 並開啟 GitHub Pages 線上遊玩

本專案已內建 `.gitignore`、相對路徑打包設定（`base: './'`）與 **GitHub Actions 自動部署工作流**（[`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml)），無須手動修改倉庫名稱即可自動適配任何 GitHub Pages 網址：

1. 在 GitHub 建立一個全新的空 Repository（例如 `neon-frontline-td`）。
2. 於本專案資料夾執行以下指令推送原始碼：
   ```bash
   git add .
   git commit -m "Initial commit: Neon Frontline Hyper Barrage"
   git branch -M main
   git remote add origin https://github.com/<你的帳號>/<你的倉庫名稱>.git
   git push -u origin main
   ```
3. 前往 GitHub 倉庫頁面 ➔ 點擊上方 **Settings** ➔ 左側選單 **Pages**。
4. 在 **Build and deployment** 下的 **Source** 選擇 **`GitHub Actions`**。
5. 等待上方 **Actions** 頁籤自動跑完 `Deploy to GitHub Pages`（約 30～45 秒），即可透過產生的 `https://<你的帳號>.github.io/<你的倉庫名稱>/` 網址直接線上遊玩！

---

## 📄 開源授權

本專案採用 [MIT License](./LICENSE) 開源授權。所有畫面渲染（HTML5 Canvas 2D）、向量圖示（SVG / Lucide Icons）與電子合成音效（Web Audio API）皆為原創程序化生成，可安心公開部署、修改與分享。
