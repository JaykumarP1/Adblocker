/**
 * ShieldBlock – Content Script
 * Runs in every page at document_start.
 * Handles cosmetic filtering (CSS element hiding) and reports blocks.
 */

(function () {
  'use strict';

  // ── Cosmetic filter selectors ────────────────────────────────────────────────
  // These CSS selectors target common ad container elements.
  const COSMETIC_SELECTORS = [
    // Generic ad wrappers
    '[id*="google_ads"]',
    '[id*="googletag"]',
    '[id*="dfp-ad"]',
    '[class*="ad-banner"]',
    '[class*="ad-container"]',
    '[class*="ad-slot"]',
    '[class*="ad-unit"]',
    '[class*="ad-wrapper"]',
    '[class*="adsbygoogle"]',
    '[class*="banner-ad"]',
    '[class*="display-ad"]',
    '[class*="inline-ad"]',
    '[class*="native-ad"]',
    '[class*="sidebar-ad"]',
    '[class*="sticky-ad"]',
    '[class*="video-ad"]',
    '[data-ad-slot]',
    '[data-ad-unit]',
    '[data-adunit]',
    // iframes from known ad networks
    'iframe[src*="doubleclick.net"]',
    'iframe[src*="googlesyndication.com"]',
    'iframe[src*="adnxs.com"]',
    'iframe[src*="rubiconproject.com"]',
    'iframe[src*="openx.net"]',
    'iframe[src*="pubmatic.com"]',
    'iframe[src*="criteo.com"]',
    'iframe[src*="amazon-adsystem.com"]',
    'iframe[src*="moatads.com"]',
    'iframe[src*="adform.net"]',
    // YouTube-style ad containers
    '.ytp-ad-overlay-container',
    '.ytp-ad-text-overlay',
    '#masthead-ad',
    // Generic patterns
    'ins.adsbygoogle',
    'div[id^="ad-"]',
    'div[id^="ads-"]',
    'div[class^="ad-"]',
    'div[class^="ads-"]',
  ];

  let styleInjected = false;

  function injectCosmeticCSS() {
    if (styleInjected) return;
    styleInjected = true;
    const style = document.createElement('style');
    style.id = '__shieldblock_cosmetic__';
    style.textContent = COSMETIC_SELECTORS.join(',\n') + ' { display: none !important; visibility: hidden !important; }';
    (document.head || document.documentElement).appendChild(style);
  }

  // Inject immediately on document_start so ads are hidden before first paint.
  injectCosmeticCSS();

  // Also observe for dynamically inserted ad elements (SPA / infinite scroll).
  const observer = new MutationObserver(() => {
    if (!styleInjected) injectCosmeticCSS();
  });

  if (document.head) {
    observer.observe(document.head, { childList: true, subtree: false });
  }
  document.addEventListener('DOMContentLoaded', () => {
    observer.disconnect();
    injectCosmeticCSS();
  });

  // ── Block overlay / pop-up ads injected via JS ──────────────────────────────
  function removeAdOverlays() {
    const overlaySelectors = [
      '[class*="popup-ad"]',
      '[class*="interstitial"]',
      '[id*="interstitial"]',
      '[class*="overlay-ad"]',
      '[class*="modal-ad"]'
    ];
    overlaySelectors.forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => el.remove());
    });
  }

  document.addEventListener('DOMContentLoaded', removeAdOverlays);

  // Listen for messages from background (e.g. page-level toggle)
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'DISABLE_COSMETIC') {
      const style = document.getElementById('__shieldblock_cosmetic__');
      if (style) style.remove();
      styleInjected = false;
    }
    if (msg.type === 'ENABLE_COSMETIC') {
      injectCosmeticCSS();
    }
  });
})();
