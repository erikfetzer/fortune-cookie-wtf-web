# Cookie Jar by fortunecookie.wtf

A browser extension that shows which companies are tracking you on the current page and which ones have left cookies in your browser. Companion to [fortunecookie.wtf](https://fortunecookie.wtf).

Nothing leaves the browser. There is no server and no analytics.

## Features

- **Toolbar badge:** number of tracking companies on the current page
- **On this page:** companies by name and category (advertising, analytics, session recording, data broker, social), plus a count of other outside domains
- **Your whole cookie jar:** total cookies, sites and tracking companies, top companies by cookie count, and the longest-lasting tracker cookie
- **Google & Meta mode (off by default):** a switch in the popup. With it on and the user signed in, reads Google's My Ad Center and Meta's ad preferences in a background tab (`adreader.js`) and lists the topics and advertisers. Saved in `storage.local` until "Forget it"
- **Throw out tracker cookies:** removes cookies from known tracking domains with a confirm step. Skips domains that are also apps people sign into (`NO_CLEAN` in `trackers.js`), so nobody gets logged out

## Permissions

- `scripting` (optional, requested when Google & Meta mode is turned on, removed when it's turned off): injects one function into the user's own ad settings page, only when they tap Read Google's / Read Meta's
- `cookies`, `webRequest`, `storage`: read cookies, observe (never block or change) requests, keep per-tab counts in session storage
- `<all_urls>` is **optional** and requested only when the user clicks "Open the jar"

## Build for the stores

```
./scripts/build-extension.sh
```

Writes `dist/cookie-jar-<version>-chrome.zip` (service worker background) and `dist/cookie-jar-<version>-firefox.zip` (background scripts, `data_collection_permissions: none`, Firefox 140+ / Android 142+). Listing copy, permission justifications and data disclosures are in `STORE_LISTING.md`; images are in `store/`. Privacy policy: https://fortunecookie.wtf/privacy#cookie-jar

## Load it in Chrome

1. Go to `chrome://extensions` and turn on **Developer mode**
2. Click **Load unpacked** and choose this `extension` folder (or `dist/chrome` after building)
3. Pin Cookie Jar from the puzzle-piece menu, click it, then **Open the jar**

Firefox: `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** → pick `manifest.json`.

## Tracker list

`trackers.js` maps ~140 tracking domains to companies and categories. Add domains there; `lookupTracker` matches subdomains automatically.
