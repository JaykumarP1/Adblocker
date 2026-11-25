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
  });

  document.addEventListener('DOMContentLoaded', () => {
    injectCosmeticCSS();
    scanAndRemove();
    domObserver.observe(document.body, { childList: true, subtree: true });
  });

  // ── Block fake native confirm/alert dialogs used as ad gates ─────────────────
  // Sites like mangakatana use window.confirm("Please confirm to continue") as an ad
  const _confirm = window.confirm.bind(window);
  window.confirm = function (msg) {
    if (/confirm to continue|click ok to continue|please confirm|verify you are/i.test(msg || '')) {
      console.log('[ShieldBlock] Blocked fake confirm dialog:', msg);
      return true; // Auto-dismiss by returning true (as if user clicked OK)
    }
    return _confirm(msg);
  };

  const _alert = window.alert.bind(window);
  window.alert = function (msg) {
    if (/advertisement|sponsored|please allow|click ok/i.test(msg || '')) {
      console.log('[ShieldBlock] Blocked fake alert:', msg);
      return;
    }
    return _alert(msg);
  };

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
