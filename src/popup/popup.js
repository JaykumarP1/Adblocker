/**
 * ShieldBlock – Popup Script
 */

const send = (type, data = {}) =>
  chrome.runtime.sendMessage({ type, ...data });

// ── DOM refs ────────────────────────────────────────────────────────────────
const masterToggle = document.getElementById('masterToggle');
const statusBanner = document.getElementById('statusBanner');
const statusText   = document.getElementById('statusText');
const statTotal    = document.getElementById('stat-total');
const statAds      = document.getElementById('stat-ads');
const statTrackers = document.getElementById('stat-trackers');
const statMalware  = document.getElementById('stat-malware');
const siteDomain   = document.getElementById('siteDomain');
const siteBlocked  = document.getElementById('siteBlockedCount');
const whitelistBtn = document.getElementById('whitelistBtn');
const blockAds        = document.getElementById('blockAds');
const blockTrackers   = document.getElementById('blockTrackers');
const blockMalware    = document.getElementById('blockMalware');
const cosmeticFilter  = document.getElementById('cosmeticFiltering');

let currentDomain = null;
let currentWhitelist = [];
let currentSettings  = {};

// ── Boot ─────────────────────────────────────────────────────────────────────
async function init() {
  const [settings, stats, { whitelist }, tabs] = await Promise.all([
    send('GET_SETTINGS'),
    send('GET_STATS'),
    send('GET_WHITELIST'),
    chrome.tabs.query({ active: true, currentWindow: true })
  ]);

  currentSettings  = settings;
  currentWhitelist = whitelist;

  // Current tab domain
  const tab = tabs[0];
  if (tab?.url) {
    try {
      currentDomain = new URL(tab.url).hostname;
      siteDomain.textContent = currentDomain;
    } catch { siteDomain.textContent = '—'; }
  }

  // Per-tab stats
  if (tab?.id) {
    const tabStats = await send('GET_TAB_STATS', { tabId: tab.id });
    if (tabStats.count > 0) {
      siteBlocked.textContent = `${tabStats.count} request${tabStats.count !== 1 ? 's' : ''} blocked on this page`;
    } else {
      siteBlocked.textContent = 'No requests blocked on this page yet';
    }
  }

  renderUI(settings, stats, whitelist);
}

function renderUI(settings, stats, whitelist) {
  // Master toggle
  masterToggle.checked = settings.enabled !== false;
  updateBanner(settings.enabled !== false);

  // Stats
  statTotal.textContent    = fmt(stats.total    ?? 0);
  statAds.textContent      = fmt(stats.ads      ?? 0);
  statTrackers.textContent = fmt(stats.trackers ?? 0);
  statMalware.textContent  = fmt(stats.malware  ?? 0);

  // Filter toggles
  blockAds.checked        = settings.blockAds        !== false;
  blockTrackers.checked   = settings.blockTrackers   !== false;
  blockMalware.checked    = settings.blockMalware    !== false;
  cosmeticFilter.checked  = settings.cosmeticFiltering !== false;

  // Whitelist button
  if (currentDomain) {
    const isWhitelisted = whitelist.includes(currentDomain);
    whitelistBtn.textContent   = isWhitelisted ? 'Remove' : 'Allow';
    whitelistBtn.title         = isWhitelisted ? 'Remove from whitelist' : 'Whitelist this site';
    whitelistBtn.classList.toggle('whitelisted', isWhitelisted);
  }
}

function updateBanner(enabled) {
  if (enabled) {
    statusBanner.className = 'status-banner';
    statusText.textContent = '✅ Protection Active';
  } else {
    statusBanner.className = 'status-banner off';
    statusText.textContent = '⚠️ Protection Disabled';
  }
}

function fmt(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000)     return (n / 1_000).toFixed(1) + 'K';
  return String(n);
}

// ── Event handlers ────────────────────────────────────────────────────────────
masterToggle.addEventListener('change', async () => {
  currentSettings.enabled = masterToggle.checked;
  updateBanner(masterToggle.checked);
  await send('SAVE_SETTINGS', { settings: currentSettings });
});

async function saveFilterSetting(key, checked) {
  currentSettings[key] = checked;
  await send('SAVE_SETTINGS', { settings: currentSettings });
}

blockAds.addEventListener('change',       () => saveFilterSetting('blockAds',        blockAds.checked));
blockTrackers.addEventListener('change',  () => saveFilterSetting('blockTrackers',   blockTrackers.checked));
blockMalware.addEventListener('change',   () => saveFilterSetting('blockMalware',    blockMalware.checked));
cosmeticFilter.addEventListener('change', () => saveFilterSetting('cosmeticFiltering', cosmeticFilter.checked));

whitelistBtn.addEventListener('click', async () => {
  if (!currentDomain) return;
  const isWhitelisted = currentWhitelist.includes(currentDomain);
  if (isWhitelisted) {
    await send('REMOVE_WHITELIST', { domain: currentDomain });
    currentWhitelist = currentWhitelist.filter((d) => d !== currentDomain);
  } else {
    await send('ADD_WHITELIST', { domain: currentDomain });
    currentWhitelist.push(currentDomain);
  }
  renderUI(currentSettings, await send('GET_STATS'), currentWhitelist);
});

document.getElementById('openOptions').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

document.getElementById('resetStats').addEventListener('click', async () => {
  await send('RESET_STATS');
  const stats = await send('GET_STATS');
  statTotal.textContent    = fmt(stats.total    ?? 0);
  statAds.textContent      = fmt(stats.ads      ?? 0);
  statTrackers.textContent = fmt(stats.trackers ?? 0);
  statMalware.textContent  = fmt(stats.malware  ?? 0);
});

init();
