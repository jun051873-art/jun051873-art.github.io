# 撿樹枝最近活動

目前 `activity-config.js` 的端點留空，正式版不收集資料。僅官方 LINE 入口和管理後台會使用這支功能。朋友版、原本的本機進度及收藏維持既有流程。

## 啟用順序

1. 在撿樹枝的 LINE Login 頻道（2013116742），確認 LIFF（2013116742-gMHwUx3I）的 scopes 有 openid 和 profile。Endpoint 維持 `https://jun051873-art.github.io/pick-twigs/`。
2. 在 Firebase 專案 pick-twigs 確認 Firestore 和函式部署權限。Cloud Functions 上線需要 Blaze。確認已授權計費再部署。
3. 把店家自己的 LINE Developers「Basic settings」所見「Your user ID」存為部署端 Secret Manager 的 `TWIG_ACTIVITY_OWNER`。只在同一 LINE Login 頻道查該值，請勿把它放入任何網頁或 Git 檔案。
4. 確認正式 Firestore 規則禁止直接存取 `twigNamedActivity/{player}`。若資料庫已有其他規則，保留原有授權並確認沒有其他較廣泛規則開放此集合。資料庫專供本功能時可用附帶的 `firestore.rules`。
5. 從此目錄部署 `firebase deploy --only functions:twigActivity --project pick-twigs`。以實際回傳的 HTTPS 函式 URL 填入 `../activity-config.js` 的 `endpoint`。用實機測完再把設定送到正式分支。

## 驗收

- 官方 LINE 首次進入選匿名，撿拾並查看收藏。店家刷新後應沒有活動。
- 在遊戲「⋯」→「活動隱私」同意。尚未操作時沒有事件，撿拾第一根時應顯示「開始遊玩」。打開收藏後應只留「查看收藏」及更新後的台灣時間。
- 撤回後，店家再刷新時應沒有該玩家。網路故障時前端停止傳送新活動並提示重試刪除。
- 店家的 LINE 帳號可在管理後台點「最近活動」→「查看／刷新最近活動」。用其他 LINE 帳號重做應被拒絕。在 Firebase 支援下，以測試資料確認 24 小時邊界。
- 伺服器邏輯測試可執行 `node --test functions/activity.test.js`。

每位同意者最多保留一筆最新活動。資料不含頭像、信箱、電話及原始 LINE 使用者 ID。只有店家能查閱。玩家可撤回並刪除記錄。客服後台按刷新才查詢，前端不輪詢。
