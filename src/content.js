/**
 * ShieldBlock – Content Script
 * Runs in every page at document_start.
 * Handles cosmetic filtering (CSS element hiding) and popup blocking.
 */

(function () {
  'use strict';

  // ── Cosmetic filter selectors ────────────────────────────────────────────────
  const COSMETIC_SELECTORS = [
    // Generic class/id patterns
    '[id*="google_ads"]', '[id*="googletag"]', '[id*="dfp-ad"]',
    '[class*="ad-banner"]', '[class*="ad-container"]', '[class*="ad-slot"]',
    '[class*="ad-unit"]', '[class*="ad-wrap"]', '[class*="adsbygoogle"]',
    '[class*="banner-ad"]', '[class*="display-ad"]', '[class*="inline-ad"]',
    '[class*="native-ad"]', '[class*="sidebar-ad"]', '[class*="sticky-ad"]',
    '[class*="video-ad"]', '[class*="sponsored"]', '[class*="advertisement"]',
    '[class*="advertise"]', '[class*="advert"]', '[class*="ads-container"]',
    '[class*="ads-wrapper"]', '[class*="ads-block"]', '[class*="ads-box"]',
    '[id*="sponsored"]', '[id*="advertisement"]', '[id*="advert"]',
    '[data-ad-slot]', '[data-ad-unit]', '[data-adunit]', '[data-ad]',
    '[data-adtype]', '[data-adname]', '[data-ad-network]',

    // iframes from ad networks
    'iframe[src*="doubleclick.net"]', 'iframe[src*="googlesyndication.com"]',
    'iframe[src*="adnxs.com"]', 'iframe[src*="rubiconproject.com"]',
    'iframe[src*="openx.net"]', 'iframe[src*="pubmatic.com"]',
    'iframe[src*="criteo.com"]', 'iframe[src*="amazon-adsystem.com"]',
    'iframe[src*="moatads.com"]', 'iframe[src*="adform.net"]',
    'iframe[src*="exoclick.com"]', 'iframe[src*="trafficstars.com"]',
    'iframe[src*="juicyads.com"]', 'iframe[src*="adsterra.com"]',
    'iframe[src*="hilltopads.com"]', 'iframe[src*="adcash.com"]',
    'iframe[src*="mgid.com"]', 'iframe[src*="kapy.co"]',
    'iframe[src*="bc.game"]', 'iframe[src*="clickadu.com"]',

    // YouTube ads
    '.ytp-ad-overlay-container', '.ytp-ad-text-overlay',
    '.ytp-ad-skip-button', '.ytp-ad-module', '#masthead-ad',

    // Standard patterns
    'ins.adsbygoogle',
    'div[id^="ad-"]', 'div[id^="ads-"]', 'div[id^="ad_"]',
    'div[class^="ad-"]', 'div[class^="ads-"]', 'div[class^="ad_"]',

    // Manga / anime / streaming site specific
    '[class*="manga-ad"]', '[class*="chapter-ad"]', '[class*="reader-ad"]',
    '[id*="manga-ad"]', '[id*="chapter-ad"]',
    'div[class*="interstitial"]', 'div[id*="interstitial"]',

    // Outbrain / Taboola widgets
    '[class*="OUTBRAIN"]', '[data-widget-id*="OB_"]',
    '[class*="taboola"]', '[id*="taboola"]',
    '[class*="mgid"]', '[id*="mgid"]',

    // Overlay / modal / popup ads
    '[class*="popup"]', '[class*="pop-up"]', '[class*="overlay"]',
    '[id*="popup"]', '[id*="pop-up"]',
    '[class*="interstitial"]', '[id*="interstitial"]',
    '[class*="modal-ad"]', '[class*="overlay-ad"]',

    // Push notification prompts from ad networks
    '[class*="push-notification"]', '[id*="push-notification"]',
    '[class*="push-prompt"]', '[id*="push-prompt"]',

    // Sticky / floating banners
    '[class*="sticky-banner"]', '[class*="float-ad"]',
    '[class*="fixed-ad"]', '[class*="bottom-ad"]', '[class*="top-ad"]',
  ];

  let styleInjected = false;

  function injectCosmeticCSS() {
    if (styleInjected) return;
    styleInjected = true;
    const style = document.createElement('style');
    style.id = '__shieldblock_cosmetic__';
    style.textContent = COSMETIC_SELECTORS.join(',\n') +
      ' { display: none !important; visibility: hidden !important; opacity: 0 !important; pointer-events: none !important; height: 0 !important; max-height: 0 !important; overflow: hidden !important; }';
    (document.head || document.documentElement).appendChild(style);
  }

  // Inject immediately at document_start (before first paint)
  injectCosmeticCSS();

  // ── MutationObserver: catch dynamically injected ads (SPA / lazy load) ───────
  function scanAndRemove() {
    // Remove elements matching overlay / popup patterns that JS injects after load
    const dynamicSelectors = [
      '[class*="popup"]', '[id*="popup"]',
      '[class*="interstitial"]', '[id*="interstitial"]',
      '[class*="overlay"]',
      'div[style*="position: fixed"][style*="z-index"]',
      'div[style*="position:fixed"][style*="z-index"]',
    ];
    dynamicSelectors.forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => {
        // Only remove if it looks like an ad (contains known ad text or is suspiciously large)
        const text = el.innerText || '';
        const isAdLike =
          /remove\s*ad|advertisement|sponsored|click here|confirm to continue/i.test(text) ||
          el.querySelector('iframe[src*="ad"]') ||
          el.querySelector('[class*="ad"]');
        if (isAdLike) el.remove();
      });
    });
  }

  const domObserver = new MutationObserver(() => {
    if (!styleInjected) injectCosmeticCSS();
    scanAndRemove();
    removeAdByText();
  });

  document.addEventListener('DOMContentLoaded', () => {
    injectCosmeticCSS();
    scanAndRemove();
    removeAdByText();
    domObserver.observe(document.body, { childList: true, subtree: true });
    // Also run on a short delay to catch late-rendered ads
    setTimeout(removeAdByText, 500);
    setTimeout(removeAdByText, 1500);
    setTimeout(removeAdByText, 3000);
  });

  // ── Block fake native confirm/alert dialogs used as ad gates ─────────────────
  // Auto-dismiss any confirm/alert that looks like an ad gate or bot check
  const _confirm = window.confirm.bind(window);
  window.confirm = function (msg) {
    console.log('[ShieldBlock] confirm() intercepted:', msg);
    // Block ALL confirm dialogs from known ad-gate patterns
    if (/confirm|continue|bot|human|verify|allow|notification|subscribe|click ok|press ok/i.test(msg || '')) {
      console.log('[ShieldBlock] Blocked confirm dialog:', msg);
      return true; // dismiss as if user clicked OK
    }
    return _confirm(msg);
  };

  const _alert = window.alert.bind(window);
  window.alert = function (msg) {
    if (/ad|sponsor|allow|notification|subscribe|verify|bot|continue/i.test(msg || '')) {
      console.log('[ShieldBlock] Blocked alert:', msg);
      return;
    }
    return _alert(msg);
  };

  // ── Hide "Remove ad" containers (self-hosted ads on manga/streaming sites) ───
  // These ads are served from the site's own domain so network rules can't block
  // them — but we can find their container by the "Remove ad" link they inject.
  function removeAdByText() {
    // Find any element whose text is exactly "Remove ad" or "Remove Ad"
    document.querySelectorAll('a, span, div, button').forEach((el) => {
      const t = el.innerText?.trim();
      if (/^remove\s*ad$/i.test(t)) {
        // Walk up to find the ad container (usually 2–4 levels up)
        let parent = el.parentElement;
        for (let i = 0; i < 5; i++) {
          if (!parent) break;
          const rect = parent.getBoundingClientRect();
          // Hide the first ancestor that's a reasonable ad-sized box
          if (rect.width > 100 && rect.height > 50) {
            parent.style.setProperty('display', 'none', 'important');
            console.log('[ShieldBlock] Hid "Remove ad" container:', parent);
            break;
          }
          parent = parent.parentElement;
        }
      }
    });

    // Also hide elements by common ad-text content patterns
    document.querySelectorAll('div, section, aside').forEach((el) => {
      // Skip if already hidden or is structural
      if (el.children.length > 10) return;
      const text = el.innerText?.trim() || '';
      if (/^(advertisement|sponsored content|sponsored by)$/i.test(text)) {
        el.style.setProperty('display', 'none', 'important');
      }
    });
  }

  // ── Block window.open() popunders (new tab ads) ───────────────────────────────
  const _open = window.open.bind(window);
  window.open = function (url, target, features) {
    // Allow legitimate new tabs; block known ad domains
    const AD_DOMAINS = [
      'exoclick', 'adsterra', 'trafficstars', 'juicyads', 'hilltopads',
      'popcash', 'popads', 'adcash', 'clickadu', 'mgid', 'kapy.co',
      'bc.game', 'pushground', 'mondiad', 'adskeeper', 'zeropark'
    ];
    if (url && AD_DOMAINS.some((d) => url.includes(d))) {
      console.log('[ShieldBlock] Blocked popunder:', url);
      return null;
    }
    return _open(url, target, features);
  };

  // ── Message handler ───────────────────────────────────────────────────────────
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'DISABLE_COSMETIC') {
      const style = document.getElementById('__shieldblock_cosmetic__');
      if (style) style.remove();
      styleInjected = false;
      domObserver.disconnect();
    }
    if (msg.type === 'ENABLE_COSMETIC') {
      injectCosmeticCSS();
    }
  });
})();
