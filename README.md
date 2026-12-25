# 🎮 Web Game Arcade Collection (`suyungsheng-kh/game`)

[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](./LICENSE)
[![Deploy Games to GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Auto%20Deploy-38bdf8?logo=github)](https://suyungsheng-kh.github.io/game/)

個人原創網頁遊戲作品集倉庫。支援「獨立遊戲資料夾」與「多作合輯系列資料夾（如 `stickman-game/`）」兩層階層管理，並透過 GitHub Actions 自動編譯發布至 GitHub Pages。

- 🌐 **遊戲大廳（總入口）**：https://suyungsheng-kh.github.io/game/
- 🔥 **火柴人經典神作遊樂場（9 作合輯）**：https://suyungsheng-kh.github.io/game/stickman-game/

---

## 🚪 遊戲大廳（`index.html`）與全站連結地圖

最外層的 [`index.html`](./index.html) 是雙門總大廳：左門進入 Steam 試玩展區（`#steam-games`），右門直接進入專屬「火柴人經典神作遊樂場」（`stickman-game/`），且所有子頁面皆可雙向連回總大廳：

| 頁面 / 層級 | 線上網址路徑 | 往下 / 橫向連結 | 返回上層連結 |
| :--- | :--- | :--- | :--- |
| **雙門總大廳（首頁）** | `/game/`（[`index.html`](./index.html)） | 左門 `#steam-games` → 3 款 Steam 試玩版（新分頁）<br>右門 → 直達火柴人遊樂場（顯示即時總星數與金幣） | 頂層入口 |
| **Steam 試玩目錄轉址** | `/game/steam-demos/`（[`steam-demos/index.html`](./steam-demos/index.html)） | 自動導向 `/game/#steam-games`（附 3 款試玩版備用連結） | `../#steam-games` |
| **3 款 Steam 網頁試玩版** | `/game/steam-demos/<slug>/` | — | 標題畫面內建**僅網頁試玩版顯示**的「遊戲大廳」鈕 → `../../#<slug>`（不影響 Steam／Electron 桌面版） |
| **火柴人遊樂場（次大廳）** | `/game/stickman-game/`（[`stickman-game/index.html`](./stickman-game/index.html)） | 9 款火柴人遊戲、跨作星數、更衣室、每日挑戰、好友戰帖 | 頂部雙遊戲廳導覽列與頁尾皆可連回總大廳（`../`）與 Steam 網頁試玩廳（`../#steam-games`） |
| **9 款火柴人遊戲** | `/game/stickman-game/<slug>/` | `#01～#06` 附跨遊戲快捷列 | 頂部統一「遊戲大廳」鈕 → `/game/#stickman-game`（即時導向火柴人遊樂場；本機 `dist/` 自動改指 `../../../index.html#stickman-game`） |

| 類別 | 資料夾 | 內容 | 是否放進本倉庫 |
| :--- | :--- | :--- | :--- |
| **Steam 遊戲（完整原始碼）** | `steam-games/` | 最後一格、破曉神域、奇觀紀元（完整版專案與 Steam 打包檔） | 否，已列入 `.gitignore`，只留在本機 |
| **Steam 遊戲（網頁試玩版）** | [`steam-demos/`](./steam-demos) | 三款作品以官方 `--mode demo` 編譯之靜態網頁試玩版（無 sourcemap、無完整版原始碼） | 是，推送後自動發布 |
| **火柴人遊戲** | [`stickman-game/`](./stickman-game) | 9 款免費網頁小遊戲與系列遊樂場 | 是，推送後自動發布 |
| **本機課堂專案** | `game-11601/`、`game-11602/` | 學校課程專案（暫放工作區） | 否，已列入 `.gitignore`，不部署至本網站 |

> ⚠️ 請勿移除 `.gitignore` 裡的 `/steam-games/`。完整版原始碼保留在本機，公開倉庫只放 [`steam-demos/`](./steam-demos) 試玩版編譯產物。

---

## 🎮 Steam 遊戲網頁試玩版（`steam-demos/`）

| 遊戲名稱 | 試玩版資料夾 | 試玩內容 | 線上試玩 |
| :--- | :--- | :--- | :--- |
| **🧳 最後一格**<br>*(One More Slot · Demo)* | [`steam-demos/one-more-slot/`](./steam-demos/one-more-slot) | 60 秒搶貨塞箱試玩版（第一期完整流程、連鎖遺物體驗，完整版含 4 禁區與三結局） | [免費試玩](https://suyungsheng-kh.github.io/game/steam-demos/one-more-slot/) |
| **🏛️ 破曉神域**<br>*(Dawn of Myths · Demo)* | [`steam-demos/dawn-of-myths/`](./steam-demos/dawn-of-myths) | 等角 2.5D 城建塔防試玩版（第 1～2 章、3 位神話主角、3 場危機快打） | [免費試玩](https://suyungsheng-kh.github.io/game/steam-demos/dawn-of-myths/) |
| **🌍 奇觀紀元**<br>*(Epoch of Wonders · Demo)* | [`steam-demos/epoch-of-wonders/`](./steam-demos/epoch-of-wonders) | 古文明城建策略試玩版（教學、一城傳五朝前兩朝、第 1～2 章、前 3 場危機、自由開局） | [免費試玩](https://suyungsheng-kh.github.io/game/steam-demos/epoch-of-wonders/) |

---

## 🔥 火柴人經典神作遊樂場（`stickman-game/` · 9 款遊戲共 270 關）

全系列統一收納於 [`stickman-game/`](./stickman-game) 資料夾內（含總大廳 [`stickman-game/index.html`](./stickman-game/index.html)、專屬原畫 [`stickman-game/art/`](./stickman-game/art) 與 PWA 設定 [`stickman-game/manifest.webmanifest`](./stickman-game/manifest.webmanifest)）：

| 遊戲名稱 | 資料夾 | 類型與核心特色 | 線上遊玩 |
| :--- | :--- | :--- | :--- |
| **📍 火柴人：拔插銷救人**<br>*(Stickman: Pin Rescue)* | [`stickman-game/stickman-pin-rescue/`](./stickman-game/stickman-pin-rescue) | 30 關手工救援戰役 ＋ 隨機鏡像無盡地牢：水火化黑曜石、強酸氣化岩漿、彈簧空投炸彈、木箱防線、雙人質與火山限時倒數 | [立即遊玩](https://suyungsheng-kh.github.io/game/stickman-game/stickman-pin-rescue/) |
| **🏎️ 火柴人：移車出庫**<br>*(Stickman: Parking Jam)* | [`stickman-game/stickman-parking-jam/`](./stickman-game/stickman-parking-jam) | 30 關塞車解鎖戰役（鑰匙地鎖／VIP 搶先出庫／限步任務）＋ BFS 無限停車場 ＋ 320 組合名牌轉蛋 | [立即遊玩](https://suyungsheng-kh.github.io/game/stickman-game/stickman-parking-jam/) |
| **💥 火柴人：極限彈幕**<br>*(Stickman: Hyper Barrage)* | [`stickman-game/neon-frontline-td/`](./stickman-game/neon-frontline-td) | 30 關六規則戰術戰役 ＋ 無盡肉鴿 12 晶片 ＋ 自由沙盒 ＋ 320 組合名牌轉蛋 | [立即遊玩](https://suyungsheng-kh.github.io/game/stickman-game/neon-frontline-td/) |
| **🏰 火柴人：數字攻塔**<br>*(Stickman: Number Tower)* | [`stickman-game/stickman-number-tower/`](./stickman-game/stickman-number-tower) | 30 關多路線算術爬塔戰役 ＋ 無限隨機摩天塔：先加後乘抉擇、聖盾破咒、十字火藥桶跨塔破甲、悔棋與提示 | [立即遊玩](https://suyungsheng-kh.github.io/game/stickman-game/stickman-number-tower/) |
| **✏️ 火柴人：一筆畫救援**<br>*(Stickman: Draw to Save)* | [`stickman-game/stickman-draw-rescue/`](./stickman-game/stickman-draw-rescue) | 30 關物理實測一筆畫護罩戰役 ＋ 無限隨機救援：2D 剛體平衡、殺人蜂群、岩漿、尖刺、滾石導流、鐵釘吊掛、強風與定時炸彈 | [立即遊玩](https://suyungsheng-kh.github.io/game/stickman-game/stickman-draw-rescue/) |
| **🏃 火柴人：倍增跑酷**<br>*(Stickman: Math Gate Runner)* | [`stickman-game/stickman-crowd-runner/`](./stickman-game/stickman-crowd-runner) | 30 關偽 3D 算術跑酷戰役 ＋ 無限千人跑酷：藍紅門即時心算、射擊洗白紅門、拆桶升三管火力、擺盪電鋸、斷橋與終點巨魔決戰 | [立即遊玩](https://suyungsheng-kh.github.io/game/stickman-game/stickman-crowd-runner/) |
| **🧪 火柴人：彩虹試管分類**<br>*(Stickman: Color Sort)* | [`stickman-game/stickman-color-sort/`](./stickman-game/stickman-color-sort) | 30 關求解器驗證戰役（神秘盲盒＋軟木塞封印）＋ 真隨機無盡鍊金室 ＋ 每日同題 5 關極速賽 | [立即遊玩](https://suyungsheng-kh.github.io/game/stickman-game/stickman-color-sort/) |
| **🏹 火柴人：神射反彈狙擊**<br>*(Stickman: Ricochet Shot)* | [`stickman-game/stickman-ricochet-shot/`](./stickman-game/stickman-ricochet-shot) | 30 關物理實測戰役（鋼牆反彈、45° 斜鏡、TNT 連爆、射繩吊箱、空間傳送門）＋ 5 原型真隨機無盡靶場 ＋ 每日同題極速賽 | [立即遊玩](https://suyungsheng-kh.github.io/game/stickman-game/stickman-ricochet-shot/) |
| **🔩 火柴人：拔螺絲拆鐵板**<br>*(Stickman: Screw Jam)* | [`stickman-game/stickman-screw-jam/`](./stickman-game/stickman-screw-jam) | 30 關 BFS 驗證戰役（齒輪與 L 型異形鋼板、疊層遮孔、黃金鎖栓）＋ 真隨機無盡工坊 ＋ 每日同題極速賽 | [立即遊玩](https://suyungsheng-kh.github.io/game/stickman-game/stickman-screw-jam/) |

---

## ➕ 日後如何新增下一款遊戲或新系列？

本倉庫的 [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) 已支援 **兩層自動掃描編譯架構**：

1. **新增獨立遊戲**：在根目錄建立 `<game>/`（含 `package.json` 或 `index.html`），自動發布至 `/game/<game>/`。
2. **新增多作合輯系列**：在根目錄建立 `<series>/`（例如 `stickman-game/`），內含系列大廳 `index.html`、`art/` 與各子遊戲 `<series>/<subgame>/`，部署時會自動逐一編譯子遊戲並發布至 `/game/<series>/<subgame>/`。
3. `git add . && git commit -m "..." && git push` 即可自動上線！

---

## 📄 授權條款

本倉庫採用 [MIT License](./LICENSE) 開源授權。
