# Study Quest（國中學習輔助網站）

幫助國中生複習的多工具學習網站，可透過頂部導覽列快速切換多個獨立的學習應用，並以 GitHub 連動部署至 Cloudflare Pages。

* **正式網址**：https://study-quest-tw.pages.dev

---

## 目前包含的學習工具

| 路由 | 工具名稱 | 原始檔 | 對應 Firebase 實例 |
| :--- | :--- | :--- | :--- |
| `#/vocabulary` | 英文單字 SRS 閃卡 | `src/pages/VocabularySRS.tsx` | `appA` / `authA` / `dbA` |
| `#/idiom` | 國文成語 SRS 閃卡 | `src/pages/IdiomSRS.tsx` | `appB` / `dbB` |

---

## 技術架構

* **建置與前端框架**：Vite + React 19 + TypeScript + Tailwind CSS v4
* **路由管理**：`react-router-dom`（採用 `HashRouter`，確保在 Cloudflare Pages 重新整理不出現 404）
* **雙 Firebase 隔離管理**：集中於 `src/firebase.ts`，以具名實例（`appA`、`appB`）搭配 `getApps()` 防呆管理，避免多個 Firestore 資料庫互相衝突。

---

## 本機開發

### 1. 安裝相依套件
```bash
npm install
```

### 2. 設定環境變數
複製 `.env.example` 為 `.env.local`，並填入兩組 Firebase 專案設定（`.env.local` 已列入 `.gitignore`，不會被提交至 GitHub）：

```bash
cp .env.example .env.local
```

### 3. 啟動與建置
```bash
# 啟動本機開發伺服器
npm run dev

# TypeScript 型別檢查與正式建置
npm run build

# 預覽建置結果
npm run preview
```

---

## 如何新增更多學習工具

未來擴充第 3、第 4 個學習應用時：

1. 將新的 `.tsx` 元件放入 `src/pages/`。
2. 若需串接新的 Firebase 專案，於 `.env.local`、`.env.example` 與 Cloudflare Pages 環境變數補上新設定，並在 `src/firebase.ts` 新增具名實例（例如 `appC` / `dbC`）。
3. 在 `src/App.tsx` 的 `TOOLS` 陣列中新增一筆 `{ path, label, component }` 設定。
4. 推送至 `main` 分支，Cloudflare Pages 即會自動重新建置並更新上線：
   ```bash
   git add .
   git commit -m "Add new learning tool"
   git push
   ```

---

## 部署與維護備忘

* **Cloudflare Pages 建置設定**：
  * **Production branch**：`main`
  * **Build command**：`npm run build`
  * **Build output directory**：`dist`
  * **必要環境變數**：`NODE_VERSION=22`，以及 `.env.example` 中列出的所有 `VITE_FIREBASE_*` 變數。
* **Firestore Security Rules**：
  * 兩個 Firebase 專案皆已鎖定允許存取的集合路徑與欄位格式，並**禁止前端刪除**以防誤刪。
  * 若需刪除舊題庫，請直接前往對應的 Firebase Console → **Firestore Database** 手動刪除。
