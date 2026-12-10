# 《撿樹枝》v7｜LINE 與雲端紀錄

## LINE 設定

1. 在 [LINE Developers Console](https://developers.line.biz/console/) 登入，選原先管理「專屬空間」的 Provider，加入 **LINE Login** channel（Web app）。保存 **Channel ID**。若已有適合的 LINE Login channel，沿用它。
2. 在該 channel 選 **LIFF → Add**。名稱填「撿樹枝」，尺寸設為 **Full**，Endpoint URL 填 `https://jun051873-art.github.io/pick-twigs/`，勾選 **openid**，保留 LINE 的關閉按鈕。分享選擇器可在 LIFF 頁面依官方條款啟用。
3. 儲存後記下 **LIFF ID** 和 **LIFF URL**。開啟玩家端前請將 LINE Login channel 發布。先用測試帳號打開 LIFF URL，確認授權、換裝置還原和分享，再到 [LINE Official Account Manager](https://manager.line.biz/) 只把右側遊戲按鈕的網址換成該 **LIFF URL**。原網站網址也可使用，在「⋯」提供回 LINE 入口。LINE 內進入 LIFF 的瀏覽器模式取決於入口與裝置。
4. [LIFF 註冊](https://developers.line.biz/en/docs/liff/registering-liff-apps/) · [LINE ID token 驗證](https://developers.line.biz/en/reference/line-login/#verify-id-token) · [官方帳號聊天連結](https://developers.line.biz/en/docs/messaging-api/using-line-url-scheme/)

## Firebase 設定

1. 到 [Firebase Console](https://console.firebase.google.com/) 建立《撿樹枝》專用專案和 Firestore 預設資料庫。確認所選地區和 Blaze 帳單設定。此資料庫的用途限定為遊戲存檔，提供的 Security Rules 會拒絕全部直接客戶端存取。勿對其他專案套用這份 Rules。
2. 在 `pick-twigs/cloud/` 用 Firebase CLI 登入。在 `functions/.env.<Firebase 專案 ID>` 設定 `TWIG_LINE_CHANNEL_ID=<LINE Login channel 的數字 Channel ID>`。用 `firebase functions:secrets:set TWIG_SESSION_KEY --project <Firebase 專案 ID>` 把新產生的隨機金鑰寫入 Secret Manager。金鑰須至少 32 字元，建議用 32 隨機位元組產生。保留在部署服務，勿提交到 Git。
3. 在同一資料夾執行 `firebase deploy --only firestore:rules,functions:twigSync --project <Firebase 專案 ID>`。Cloud Functions 使用 Node.js 22，區域 `asia-east1`，由執行身分透過 Firebase Admin SDK 寫入 Firestore。Cloud Functions HTTPS 入口可連線，函式本身必須驗證 LINE 身分才會讀寫。若 Firestore 與函式分區，請評估跨區延遲及網路費。
4. 把已驗證的 LIFF ID 和函式部署後顯示的 HTTPS URL 填入 `pick-twigs/line-config.js`。只提交公開識別碼和端點。程式保持本機模式，直到兩項都填妥。
5. [Firebase Functions 開始使用](https://firebase.google.com/docs/functions/get-started) · [Firestore 免費額度](https://firebase.google.com/docs/firestore/quotas) · [Firebase Functions 額度與限制](https://firebase.google.com/docs/functions/quotas)

## 同步、隱私與費用

- 後端向 LINE 驗證 ID token 的 audience、issuer、subject 和有效期，以 channel 和已驗證的 subject 雜湊建立遊戲帳號。使用短效簽名工作階段；LINE token 與工作階段只在前端記憶體使用。Firestore 存放帳號雜湊與遊戲資料，無需姓名、電話、電子郵件、照片或 LINE 顯示名稱。遊戲頁可依瀏覽器保留離線紀錄。
- 開啟後讀取進度，有變動時約每 3 分鐘送一批。背景或返回 LINE 時會視上次同步時間嘗試補送，失敗會留下本機佇列。跨裝置重複傳送由 Firestore 交易辨識，每個累計批次只會增加尚未入帳的差額。v4、v5、v6 的歷史紀錄採較大值，v7 新撿拾採差額累加。匯入備份只抬高進度下限。舊收藏沒有已知取得日期時會保留日期空白。
- 一個常見的單批同步是 2 筆文件讀取、2 筆寫入。僅讀取狀態時為 1 筆讀取。多批補送及交易重試會增加用量。Firestore 預設免費額度為每日 50,000 筆讀取與 20,000 筆寫入並重設；Blaze 也可能有函式、建置、容器儲存、Secret Manager 或網路費用。函式最低執行個體 0、最高 3，這兩個值限制執行規模。開通前請先設預算通知並檢查用量。
- 要卸載雲端功能時可清空公開端點設定。重新啟用請使用原 LINE Login channel、資料庫及後端專案，避免同一玩家進到另一份雲端資料。
