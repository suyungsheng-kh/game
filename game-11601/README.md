# 《資安特勤局：數位秩序防衛戰》（Cyber Bureau: Order & Code）

> **專案代號**：`game-11601`  
> **適用對象**：116 學年度八年級上學期（`11601`）《資訊科技》每週課堂 10 分鐘隨堂闖關評量  
> **對齊教材**：課本第 1 章《資訊倫理》（p.136–153）、第 2 章《進階程式設計 (1)》（p.154–219）、第 3 章《資訊科技與相關法律》（p.220–237）

## 專案特色

1. **特勤任務系統 × 法庭推理舉證風 × Scratch 3.0 除錯實驗室**：
   - 整合 `augmented-ui` 科幻切角 HUD、`framer-motion` 異議閃光與處分印章動畫、`@dicebear` 動態角色立繪表情差分（自信／心虛流汗／驚慌破防／嘉許），以及 **Kenney CC0** 戰車、撲克牌精靈圖與介面音效。
   - 內建 **Web Audio API Scratch MIDI 音階合成器**，於 `M07《小星星》`、`M14《白鍵電子琴》` 與 `S03《黑鍵跨空位定位》` 真實發聲彈奏！
2. **完整 26 關卡（20 關核心主線 `M01～M20` ＋ 6 關選修進階支線 `S01～S06`）**：
   - 主支線分流計分，未完成支線絕不阻擋主線推進。
   - 內建隨時可翻閱之「📘 特勤法規與課本基準小本本」與過關後「📖 課本重點復盤卡 ＋ 錯題標籤」。
3. **本機展示模式 ＆ Google 試算表雲端同步**：
   - 未設定網址時自動啟用 **本機展示／離線模式（Local Demo Mode）**，亦可開啟「教師自由跳關預覽」直接檢視任一關卡。
   - 支援共用 `gas-backend/Code.gs` Google 試算表後端，斷網時自動排入本機待補傳佇列。

## 本機開發與重新編譯

```powershell
cd d:\Antigravity_Projects\game\game-11601
npm install
npm run dev      # 啟動開發伺服器
npm run build    # 重新產出純靜態網頁至 dist/ 資料夾
```

## 放入 `cs-11608/game/game-11601` 發佈至 GitHub 說明

本資料夾已配置好 `.gitignore`（自動排除龐大的 `node_modules/`，並保留編譯完成的 `dist/` 靜態成品）以及相對路徑 `base: './'`：

1. 直接將整個 `game-11601` 資料夾放入 `cs-11608/game/game-11601`（若用檔案總管手動複製，**請勿複製 `node_modules` 資料夾**；若用 `git add` 則 `.gitignore` 會自動排除 `node_modules`）。
2. 推送至 `https://github.com/byte-core-su/cs-11608` 後，開啟 GitHub Pages 即可直接遊玩：
   - 線上入口：`https://byte-core-su.github.io/cs-11608/game/game-11601/dist/`（若直接造訪 `.../game/game-11601/` 亦會自動導向 `./dist/`）。
