/**
 * ShieldBlock – Main World Page Guard
 * Runs in the page's MAIN world at document_start so overrides of
 * window.confirm, window.alert, and window.open intercept page scripts.
 */

(function () {
  'use strict';

  const _confirm = window.confirm.bind(window);
  window.confirm = function (msg) {
    if (/confirm|continue|bot|human|verify|allow|notification|subscribe|click ok|press ok/i.test(msg || '')) {
      return true;
    }
    return _confirm(msg);
  };

  const _alert = window.alert.bind(window);
  window.alert = function (msg) {
    if (/ad|sponsor|allow|notification|subscribe|verify|bot|continue/i.test(msg || '')) {
      return;
    }
    return _alert(msg);
  };

  const _open = window.open.bind(window);
  const AD_DOMAINS = [
    'exoclick', 'adsterra', 'trafficstars', 'juicyads', 'hilltopads',
    'popcash', 'popads', 'adcash', 'clickadu', 'mgid', 'kapy.co',
    'bc.game', 'pushground', 'mondiad', 'adskeeper', 'zeropark'
  ];
  window.open = function (url, target, features) {
    if (url && AD_DOMAINS.some((d) => url.includes(d))) {
      return null;
    }
    return _open(url, target, features);
  };
})();
