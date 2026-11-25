/**
 * ShieldBlock – Background Service Worker
 * Manages blocking rules, stats, and whitelist logic.
 */

import { StorageManager } from './utils/storage.js';
import { StatsManager } from './utils/stats.js';

const storage = new StorageManager();
const stats = new StatsManager();

// ─── Initialization ────────────────────────────────────────────────────────────
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    await storage.initDefaults();
    console.log('[ShieldBlock] Installed – default settings applied.');
  }
  if (details.reason === 'update') {
    console.log('[ShieldBlock] Updated to', chrome.runtime.getManifest().version);
  }
  await applyWhitelistRules();
});

// ─── Message Router ────────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender).then(sendResponse);
  return true; // keep the message channel open for async response
});

async function handleMessage(message, sender) {
  switch (message.type) {
    case 'GET_STATS':
      return stats.getStats();

    case 'GET_TAB_STATS': {
      const tabId = message.tabId ?? sender.tab?.id;
      return stats.getTabStats(tabId);
    }

    case 'RESET_STATS':
      await stats.reset();
      return { ok: true };

    case 'GET_SETTINGS':
      return storage.getSettings();

    case 'SAVE_SETTINGS': {
      await storage.saveSettings(message.settings);
      await applyWhitelistRules();
      await applyRulesetToggles(message.settings);
      return { ok: true };
    }

    case 'ADD_WHITELIST': {
      await storage.addToWhitelist(message.domain);
      await applyWhitelistRules();
      return { ok: true };
    }

    case 'REMOVE_WHITELIST': {
      await storage.removeFromWhitelist(message.domain);
      await applyWhitelistRules();
      return { ok: true };
    }

    case 'GET_WHITELIST':
      return storage.getWhitelist();

    case 'BLOCKED_ON_PAGE':
      await stats.recordBlock(sender.tab?.id, message.domain, message.type_);
      return { ok: true };

    default:
      return { error: 'Unknown message type' };
  }
}

// ─── Whitelist (allow rules) ───────────────────────────────────────────────────
async function applyWhitelistRules() {
  const { whitelist } = await storage.getWhitelist();
  const existingDynamic = await chrome.declarativeNetRequest.getDynamicRules();

  // Remove all existing dynamic allow rules (IDs 90000+)
  const toRemove = existingDynamic
    .filter((r) => r.id >= 90000)
    .map((r) => r.id);

  const toAdd = whitelist.map((domain, idx) => ({
    id: 90000 + idx,
    priority: 100,
    action: { type: 'allow' },
    condition: {
      initiatorDomains: [domain],
      resourceTypes: [
        'main_frame', 'sub_frame', 'script', 'image',
        'xmlhttprequest', 'media', 'font', 'stylesheet', 'other'
      ]
    }
  }));

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: toRemove,
    addRules: toAdd
  });
}

// ─── Ruleset Toggles (ads / trackers / malware) ──────────────────────────────
async function applyRulesetToggles(settings) {
  const map = {
    blockAds: 'ruleset_ads',
    blockTrackers: 'ruleset_trackers',
    blockMalware: 'ruleset_malware'
  };
  const masterEnabled = settings.enabled !== false;
  const enable = [], disable = [];
  for (const [key, rulesetId] of Object.entries(map)) {
    if (masterEnabled && settings[key] !== false) enable.push(rulesetId);
    else disable.push(rulesetId);
  }
  await chrome.declarativeNetRequest.updateEnabledRulesets({
    enableRulesetIds: enable,
    disableRulesetIds: disable
  });
}

// ─── Real-time Block Counting ─────────────────────────────────────────────────
const RULESET_CATEGORY = {
  ruleset_ads: 'ads',
  ruleset_trackers: 'trackers',
  ruleset_malware: 'malware'
};

if (chrome.declarativeNetRequest.onRuleMatchedDebug) {
  chrome.declarativeNetRequest.onRuleMatchedDebug.addListener((info) => {
    if (info.rule?.action?.type === 'allow') return;
    const category = RULESET_CATEGORY[info.rule?.rulesetId] || 'ads';
    let domain = '';
    try { domain = new URL(info.request.url).hostname; } catch {}
    stats.recordBlock(info.request?.tabId, domain, category);
  });
} else if (chrome.webRequest?.onErrorOccurred) {
  chrome.webRequest.onErrorOccurred.addListener(
    (details) => {
      if (details.error !== 'net::ERR_BLOCKED_BY_CLIENT') return;
      let domain = '';
      try { domain = new URL(details.url).hostname; } catch {}
      stats.recordBlock(details.tabId, domain, 'ads');
    },
    { urls: ['<all_urls>'] }
  );
}

// ─── Tab tracking for per-site stats ──────────────────────────────────────────
chrome.tabs.onRemoved.addListener((tabId) => {
  stats.clearTabStats(tabId);
});

chrome.webNavigation.onCommitted.addListener(({ tabId, frameId }) => {
  if (frameId === 0) stats.clearTabStats(tabId);
});
