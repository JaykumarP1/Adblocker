# ShieldBlock – Chrome Ad Blocker Extension

A lightweight, privacy-focused Chrome ad blocker using the **Manifest V3** `declarativeNetRequest` API — the same approach used by modern blockers like uBlock Origin.

---

## Features

| Feature | Details |
|---|---|
| 🚫 **Ad Blocking** | Blocks 25+ major ad networks (Google Ads, Criteo, AppNexus, Taboola…) |
| 👁️ **Tracker Blocking** | Blocks analytics & tracking (GA4, Facebook Pixel, Hotjar, Segment…) |
| 🦠 **Malware Protection** | Blocks known crypto-miners & malicious domains |
| 🎨 **Cosmetic Filtering** | CSS-hides leftover ad containers via content script |
| 📊 **Live Stats** | Counts total / per-category / per-tab blocked requests |
| ✅ **Whitelist** | Per-site allow-list synced across devices via `chrome.storage.sync` |
| ⚙️ **Options Page** | Full settings & whitelist management page |
| 🔄 **MV3 Compliant** | Uses `declarativeNetRequest` — works with Chrome's latest security model |

---

## Project Structure

```
chrome-adblocker/
├── manifest.json                 ← Extension manifest (MV3)
└── src/
    ├── background.js             ← Service worker (rule engine, messaging)
    ├── content.js                ← Cosmetic filtering + overlay removal
    ├── utils/
    │   ├── storage.js            ← Settings & whitelist (chrome.storage.sync)
    │   └── stats.js              ← Block counter (global + per-tab)
    ├── rules/
    │   ├── ad_rules.json         ← 25 major ad network block rules
    │   ├── tracker_rules.json    ← 15 analytics/tracker block rules
    │   └── malware_rules.json    ← 10 malware/miner block rules
    ├── popup/
    │   ├── popup.html            ← Extension popup UI
    │   ├── popup.css             ← Dark-mode styled popup
    │   └── popup.js              ← Popup logic
    ├── options/
    │   └── options.html          ← Full options page
    └── icons/
        ├── icon16.png
        ├── icon32.png
        ├── icon48.png
        └── icon128.png
```

---

## How to Load in Chrome

1. Open Chrome and navigate to `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **"Load unpacked"**
4. Select the `/chrome-adblocker` folder
5. The 🛡️ ShieldBlock icon will appear in your toolbar

---

## How It Works

```
Browser Request
     │
     ▼
declarativeNetRequest engine  ← checks ad_rules.json / tracker_rules.json / malware_rules.json
     │                           (runs at the browser network level — before the request is sent)
     ├── MATCH → Block request (no JS needed, very fast)
     │
     └── NO MATCH → Allow request
           │
           ▼
     content.js (runs in page)
           │
           └── Inject cosmetic CSS → hide ad placeholder elements
```

### Rule Priority System

| Priority | Rule type |
|---|---|
| **100** | Whitelist (allow rules) — always wins |
| **2** | Malware block rules |
| **1** | Ad & Tracker block rules |

---

## Extending the Blocker

### Adding more block rules

Edit `src/rules/ad_rules.json` and add entries following this pattern:

```json
{
  "id": 26,
  "priority": 1,
  "action": { "type": "block" },
  "condition": {
    "urlFilter": "||example-ad-network.com^",
    "resourceTypes": ["script", "image", "xmlhttprequest", "sub_frame", "media", "other"]
  }
}
```

> **Note:** Each rule needs a unique `id`. The `||domain^` syntax matches the domain and all its subdomains/paths.

### Adding cosmetic selectors

Add CSS selectors to the `COSMETIC_SELECTORS` array in `src/content.js`:

```js
'[class*="my-ad-class"]',
'div[id^="my-ad-id"]',
```

---

## Next Steps / Roadmap

- [ ] Integrate EasyList / EasyPrivacy filter lists dynamically (fetch on install)
- [ ] YouTube ad skip / overlay blocking
- [ ] Per-site block statistics dashboard
- [ ] Import/export whitelist
- [ ] Publish to Chrome Web Store
