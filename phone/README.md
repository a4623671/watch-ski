# Tomamu 滑雪（Android）

雪道圖、滑行紀錄和單板、雙板教學。裝好後不用網路，紀錄存在手機裡。

- **滑雪：** 你在哪條雪道，點地圖或從清單選一條，就帶你過去，也能帶你回飯店。名稱先寫英文或中文，日文放在括號裡。在家可以按「看示範」。
- **紀錄：** 目前和最快速度、趟數、落差、距離，每次搭哪座纜車、搭多久。螢幕關著也會記。
- **大家：** 可以不用。貼上同團的邀請連結，App 裡就會放進那個團的滑雪網頁：每個人在哪條雪道、比紀錄、換頭像。網頁在自己的畫面裡，碰不到 App 的紀錄檔和定位，怎麼配合寫在 [GROUP-PAGE.md](GROUP-PAGE.md)。
- **分享位置：** 加入之後，每次開始紀錄都會先問，打開才傳。沒訊號時先存著再補傳，晚上 8 點（日本時間）自動停。沒有加入時，什麼都不會傳出去。
- **教學：** 3D 示範可以暫停、放慢、轉角度，也可以換左腳或右腳在前。單板 8 課、雙板 4 課，每課都有重心、發力方向、常見錯誤和練習，有些課可以自己拖著試。

## 怎麼做的

| 位置 | 做什麼 |
|---|---|
| `app/src/main/java/` | 定位、背景記錄、存檔。每秒寫一行原始資料，不做判斷 |
| `Group.java` | 「大家」：同團的網頁，只開你同意過的那個網址 |
| `Share.java`、`Invite.java` | 分享位置：只傳打開分享之後的資料，對方收到才往下傳。連結和金鑰只放在 App 的私人設定 |
| `app/src/main/assets/ski/record.js` | 從原始資料算出每一趟、纜車、速度和落差 |
| `app/src/main/assets/ski/` | 雪道圖和帶路，和手錶版用同一份程式 |
| `app/src/main/assets/teach/body.js` | 依重心、刃的角度和加減速，算出身體該在哪裡 |
| `app/src/main/assets/teach/motion.js` | 把幾個關鍵時刻接成連續動作，算出路線和加減速 |
| `app/src/main/assets/teach/board.js`、`skis.js` | 每一課的動作和說明 |
| `app/src/main/assets/teach/stage.js` | 用 three.js 即時畫人、板子和雪坡 |
| `app/src/main/assets/ui/` | 四個頁面 |

除了「大家」，App 裡的網頁全部來自安裝檔，程式會擋掉其他網址。

```
npm test                                              # 在上一層資料夾，不用裝套件
gradle :app:testReleaseUnitTest :app:assembleRelease  # 在這個資料夾，需要 Android SDK 35
node test/device/run.mjs app-debug.apk                # 在模擬手機上跑一遍，先跑 test/device/cert.sh 再打包
```

`assets/lib/three.js` 由 `tools/three-entry.js` 打包：
`npm i three@0.188.0 esbuild && npx esbuild three-entry.js --bundle --minify --format=esm --target=chrome100 --outfile=three.js`

## 資料來源

- 雪道和纜車的位置：© OpenStreetMap contributors，ODbL 1.0。
- 雪道編號、難度、坡度和纜車時間：星野リゾート トマム 官網。
- 教學內容參考 CASI、SBINZ、NZSIA、PSIA 的教練手冊、Renee Harrington《Skiing and Snowboarding》和 FIS 雪道行為規則，文字、圖和動畫都是重新做的。
- [three.js](https://threejs.org)，MIT 授權。

這不是雪場的官方 App，也不能代替教練或救援工具。
