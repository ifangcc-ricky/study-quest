# 專案建置與部署指南：study-quest（國中學習輔助網站）

## 1. 專案目標與現況

* **專案名稱**：`study-quest`
  * 本機資料夾、GitHub Repository 與 Cloudflare Pages 專案名稱統一使用 `study-quest`（預計網址：`https://study-quest.pages.dev`；若建立時發現已被註冊，則改用 `study-quest-tw`）。
* **目標**：建立一個幫助國中生複習的學習網站，能在網頁上切換多個獨立的 `.tsx` 學習工具，並透過 GitHub 連動部署至 Cloudflare Pages。
* **目前進度**：
  * 已有 **GitHub** 與 **Cloudflare** 帳號，尚未建立任何 Repository 或 Pages 專案。
  * 手邊已有 **2 個現成的 `.tsx` 檔案**（一個是**背單字 SRS 閃卡**，一個是**成語字卡 SRS 閃卡**），各自串接**不同的 Firebase Firestore 資料庫**（各有獨立的 Firebase Config / API Key）。
  * 未來還會陸續加入更多輔助學習的應用。

## 2. 指定技術架構與規範

請嚴格依照以下架構協助建置，不要自行更換框架：

1. **建置工具**：Vite + React + TypeScript (`react-ts` 範本)。
2. **多頁面切換**：使用 `react-router-dom` 的 `HashRouter`（確保在 Cloudflare Pages 重新整理不會出現 404），在 `App.tsx` 建立簡潔的頂部導覽列切換頁面，並保留未來擴充第 3、第 4 個 `.tsx` 的彈性。
3. **雙 Firebase 隔離管理**：
   * 建立集中管理的 `src/firebase.ts`。
   * 使用 Firebase 具名實例（`initializeApp(config, 'appA')` 與 `'appB'`）並搭配 `getApps()` 防呆，避免重複初始化報錯。
   * 匯出獨立的 `dbA` 與 `dbB`，讓兩個 `.tsx` 頁面分別引入。
4. **環境變數與資安**：
   * 將兩組 Firebase Config 全部抽離至本機 `.env.local`（變數名稱須以 `VITE_` 開頭，例如 `VITE_FIREBASE_A_API_KEY`、`VITE_FIREBASE_B_API_KEY`）。
   * 建立 `.env.example`（僅含變數名稱，無真實數值）供日後參考。
   * 確認 `.gitignore` 已排除 `.env`、`.env.local` 與 `.env.*.local`，確保真實金鑰絕不會被推送到 GitHub。

## 3. AI 協作與執行規則（重要）

* **嚴格分階段執行**：請依照下方 Phase 1 至 Phase 7 的順序帶領我完成。**每次只進行一個 Phase**，完成後請停下來讓我確認結果，等我回覆「完成 / 下一步」後再進入下一個 Phase。
* **明確區分動作**：需要你在 IDE 裡直接執行的終端機指令或建立的檔案，請直接幫我處理；需要我在網頁後台（GitHub / Cloudflare / Firebase Console）手動點擊的步驟，請條列清楚的操作路徑與欄位填寫內容。
* **相依套件檢查**：在我提供兩個 `.tsx` 檔案時，請主動檢查裡面是否有用到額外套件（如 Tailwind CSS、`lucide-react` 等），並先協助安裝設定。

## 4. 分階段執行計畫

* **Phase 1：初始化本機專案 (`study-quest`)**
  * 建立名為 `study-quest` 的 Vite (`react-ts`) 專案，安裝 `firebase` 與 `react-router-dom`，規劃 `src/pages/` 目錄結構。
* **Phase 2：環境變數與雙 Firebase 設定**
  * 建立 `.env.local` 範本、`.env.example`、確認 `.gitignore`，並撰寫 `src/firebase.ts`。
* **Phase 3：整合現有的兩個 `.tsx` 檔案（單字 SRS 與成語 SRS）**
  * 引導我將兩個 `.tsx` 放入 `src/pages/`，檢查並安裝缺少的套件，將原本寫死的 Firebase 初始化改為引入 `dbA` / `dbB`。
* **Phase 4：設定路由切換與本機驗證**
  * 撰寫 `src/App.tsx` 導覽列與 `HashRouter`，執行 `npm run dev` 確認雙資料庫讀寫正常，並執行 `npm run build` 確認編譯無誤。
* **Phase 5：建立 GitHub Repo (`study-quest`) 並推送程式碼**
  * 指導我建立名為 `study-quest` 的 GitHub Repository，檢查 `git status` 確認沒有包含 `.env.local` 後完成首次推送。
* **Phase 6：部署至 Cloudflare Pages 並設定環境變數**
  * 指導我在 Cloudflare Pages 綁定 GitHub、將 Project name 設為 `study-quest`、設定 Vite 建置參數、填入兩組 Firebase 的環境變數，並觸發重新部署驗證上線結果。
* **Phase 7：設定與驗證 Firestore Security Rules**
  * 根據我兩個 `.tsx` 檔案實際讀寫的 Firestore 集合（Collection）名稱與欄位結構，**分別為兩個 Firebase 專案**撰寫客製化的 Security Rules（避免使用不安全的 `allow read, write: if true;`）。
  * 先詢問我的使用情境（例如：是否需要加登入/Email 白名單，或是僅開放特定集合讀寫與禁止刪除），再產出對應的規則碼。
  * 指導我分別前往兩個 Firebase Console 發布規則，並使用 **規則模擬工具 (Rules Playground)** 與線上 Cloudflare Pages 網頁（搭配瀏覽器 F12 Console）驗證權限設定是否正常運作。