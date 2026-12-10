# 撿樹枝

客人：[遊戲](https://jun051873-art.github.io/pick-twigs/)
店家：[管理工作室](https://jun051873-art.github.io/pick-twigs/admin.html)

## 管理與發布

在管理工作室編輯設定，用試玩區確認效果，再按「儲存草稿」。這台裝置會記住草稿，也可以用「下載草稿備份」跨裝置還原。

準備正式發布時，按「產生發布設定」，複製內容並開啟「前往 GitHub 編輯與發布」。登入有此儲存庫寫入權限的帳號，在 GitHub 編輯器取代 `pick-twigs/config.json` 全部內容並提交到 `main`。也可下載 `config.json`，在 iPhone 的「檔案」中找到它，再用 Safari 登入 GitHub，於 `pick-twigs/` 選擇上傳並提交。等待 Pages 完成部署後，重新開啟客人版並核對設定。需要回復時，可從 GitHub 的正式提交紀錄取回設定，再用管理工作室還原並產生新發布版號。

編輯頁公開可開啟，提交權限由 GitHub 帳號管理。頁面內沒有供輸入憑證的欄位。

## 設定與紀錄

- `config.json` 是正式設定，`defaults.js` 提供設定讀取失敗時的十場景預設值。
- 保留場景與里程碑的 ID。調整門檻或名稱時，既有玩家可保有之前已解鎖的場景與收藏品。
- 首次遊玩會讀取 `twig_forest_v4`、更早的總數／林地欄位，以及曾使用十場景試玩版的 `slow_pick_v5`。資料以 `slow_pick_v6` 存檔，舊鍵保留。玩家可從遊戲「⋯」匯出及匯入。
- 玩家匯入時總數採較高值，收藏與已解鎖場景合併。LINE、Safari 與其他瀏覽器可能各有一份存檔。
- 旋律與音效由 Web Audio 合成。音樂與音效開關分開，瀏覽器若要求手勢，重新開啟時可點音樂按鈕或畫面啟動。

## 本機檢查

從儲存庫根目錄執行 `python3 -m http.server 8000`，開啟 `http://localhost:8000/pick-twigs/`。管理工作室在相同路徑的 `admin.html`。

## v7 LINE 雲端擴充

LINE Login、LIFF 在地關閉、分享及 Firebase 伺服器設定請見 [雲端部署說明](cloud/README.md)。上線前以正式 LINE 帳號及兩台手機驗證授權、遷移、離線重送與換機。
