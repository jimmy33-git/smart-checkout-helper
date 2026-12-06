# 智慧結帳最佳優惠助手（MacBook + vivo X100 Pro 跨裝置版）

一套零外部依賴的跨裝置省錢結帳系統，在網購結帳時自動領取頁面上可用的折價券、依成功率逐一測試折扣碼並鎖定折抵最多的方案，再結合你的個人信用卡回饋規則，算出**「優惠券 × 刷卡」淨付最低總價**。

---

## 目錄結構

- `backend/`：Python 3 + SQLite 雲端同步後端 API、電腦管理後台（`/admin/`）與手機 PWA 助手（`/mobile/`）
- `extension/`：Chrome Manifest V3 瀏覽器擴充功能（支援 MacBook Chrome 與 vivo X100 Pro 上的 Kiwi / Mises / Edge Android 瀏覽器）
- `demo-store/`：本地模擬電商結帳頁（`/demo/`），可安全驗證領券與批次試碼流程
- `scripts/package_extension.py`：打包擴充功能為 `.zip` 供手機端瀏覽器直接匯入安裝

---

## 一、啟動同步後端伺服器（MacBook）

在終端機執行：

```bash
python3 /Users/jimmy/.gemini/antigravity/scratch/smart-checkout-deal-finder/backend/server.py
```

啟動後會於終端機印出目前電腦的區網位址，例如：

- **管理後台（MacBook）**：`http://127.0.0.1:8787/admin/`
- **模擬結帳頁（MacBook）**：`http://127.0.0.1:8787/demo/`
- **手機 PWA 助手（vivo X100 Pro）**：`http://<你的Mac區網IP>:8787/mobile/`

---

## 二、MacBook Chrome 安裝步驟

1. 開啟 Chrome 並前往 `chrome://extensions/`。
2. 開啟右上角的 **「開發人員模式」**。
3. 點選 **「載入未封裝項目」**，選擇專案內的 `extension/` 資料夾。
4. 先打開 `http://127.0.0.1:8787/demo/` 模擬結帳頁，右下角會出現綠色膠囊「最佳優惠助手」，點擊 **「一鍵領券＋測試最省」** 即可體驗完整流程。

---

## 三、vivo X100 Pro 手機端兩種使用方式

### 方式 A：搭配電商 App（momo / 蝦皮 / PChome App）使用手機 PWA 助手
1. 確保 vivo X100 Pro 與 MacBook 連上同一個 Wi-Fi。
2. 在手機 Chrome 開啟啟動後台時顯示的手機網址：`http://<Mac區網IP>:8787/mobile/`。
3. 點選瀏覽器右上角選單 → **「加到主畫面」**（安裝為獨立 PWA App）。
4. 在電商 App 結帳前打開「省錢結帳助手」輸入金額，即可一鍵複製最佳折扣碼並查看推薦刷哪張信用卡。

### 方式 B：在手機瀏覽器直接自動試碼（支援擴充功能的 Android 瀏覽器）
1. 執行打包指令產生 `.zip`：
   ```bash
   python3 /Users/jimmy/.gemini/antigravity/scratch/smart-checkout-deal-finder/scripts/package_extension.py
   ```
2. 將產出的 `dist/smart-checkout-deal-finder.zip` 傳到 vivo X100 Pro（例如 AirDroid / 雲端硬碟 / USB）。
3. 在 vivo X100 Pro 上使用支援 Chrome 擴充功能的瀏覽器（如 **Mises Browser**、**Kiwi Browser** 或 **Edge Canary**），進入擴充功能管理頁面並匯入此 `.zip`。
4. 點開擴充功能設定，將後端伺服器位址改為 `http://<Mac區網IP>:8787`，即可與電腦共享同一份折扣碼庫與信用卡清單。

---

## 四、維護優惠碼、信用卡與網站選擇器

- 開啟 `http://127.0.0.1:8787/admin/` 即可：
  - 新增、刪除各商店折扣碼與低消門檻；
  - 調整信用卡一般／指定通路回饋率與每月回饋上限；
  - 當電商網站前端改版時，直接在「站點選擇器熱更新」分頁修改 CSS 選擇器 JSON，免重新打包擴充功能。

---

## 五、執行自動化測試

```bash
python3 -m unittest discover -s /Users/jimmy/.gemini/antigravity/scratch/smart-checkout-deal-finder/backend/tests -v
```
