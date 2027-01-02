# The group's page inside the app

The app's page 「大家」 shows the group's own web page in a web view of its own. That view has no way into the app: no record files, no GPS, no settings. The two talk only by the few links and the one function below. The page's address comes with the invite link and is never written into the app.

## What the app does
- Loads only `https://{the group's host}`. Everything from another host is refused. A link to another site that somebody presses opens in the browser.
- Adds `TomamuSki/{version}` to the end of the user agent. That is how the page knows where it is.
- Calls `window.skiApp({ linked, sharing })` after every load and each time 「大家」 is opened. `linked`: id of the member whose position the app sends, or `''`. `sharing`: true while it sends.
- Opens the phone's picture chooser for `<input type="file" accept="image/*">`.
- Saves a file when the page goes to `/api/file/…` (see 5).
- Shows its own page when there is no signal, and tries again.

## What the page has to do
1. **Look:** with `TomamuSki/` in the user agent, put its own 地圖／紀錄／我的 at the top as one low row, with nothing at the bottom: the app's own bar is there. Hide what the app does: 連到滑雪 App, the choice Android／iPhone／只用網頁, sending from the web page, 分享我的位置 and 停止分享. Show whether one is sharing. Where a button to start is useful, let it go to `tomamuski://ski`: that opens the app's ski page.
2. **Connect by itself:** once somebody is in (joined, opened the group, or came back) and `skiApp` said a `linked` that is not their id: `POST /api/push`, then go to `tomamuski://share?c=…` as it is built today (`site`, `id`, `key`). At most once for each load. The app takes it without a question when `site` is the page it is showing. `skiApp` may be called before or after the page is in.
3. **Open the app from the browser (Android only, not inside the app):** on the joining page and under 我的, a button 「用滑雪 App 打開」 to `tomamuski://open?c=<url-encoded base64 of JSON>` with `{"site":"https://…","hash":"…"}`. The app asks once, showing the host, then opens `{site}/#{hash}` in 「大家」. `hash`: 1 to 64 characters out of `A-Z a-z 0-9 = -`. For an invitation it is the code, as now. People without the app stay on the page and join there, as now.
4. **Move from the browser into the app:** somebody who is in already in the browser (the organiser, for one) must not have to join a second time under another name. So a short code, good once and for 5 minutes, as `hash` `move=CODE`: the page in the app turns it into a key of its own for the same member; the browser stays in too. Not the long key itself: another app could read such a link.
5. **Download:** a web view cannot save a `blob:`. So an address that works without the header: for example `POST /api/file` with the wish, answer `{"path":"/api/file/{long random}/2027-02-15.gpx"}`, good for 2 minutes and more than once, `Content-Disposition: attachment`; then `location.href = path`. The last part is the name of the saved file. It works in every browser as well.
6. **Battery:** close the open line when the page has been hidden for 30 seconds and open it again when it is seen.
7. **Nice to have:** `window.skiBack()`, true when it closed a card or went back a step. The app's Back asks it first.

Not available in there: `window.open`, `alert`/`confirm`/`prompt`, `navigator.share`, position from the page.
