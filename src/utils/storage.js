/**
 * StorageManager – thin wrapper around chrome.storage.sync / local.
 */
export class StorageManager {
  // ── Defaults ────────────────────────────────────────────────────────────────
  static DEFAULTS = {
    settings: {
      enabled: true,
      blockAds: true,
      blockTrackers: true,
      blockMalware: true,
      cosmeticFiltering: true,
    },
    whitelist: []
  };

  async initDefaults() {
    const existing = await chrome.storage.sync.get(null);
    const toSet = {};
    if (existing.settings === undefined) toSet.settings = StorageManager.DEFAULTS.settings;
    if (existing.whitelist === undefined) toSet.whitelist = StorageManager.DEFAULTS.whitelist;
    if (Object.keys(toSet).length) await chrome.storage.sync.set(toSet);
  }

  async getSettings() {
    const { settings } = await chrome.storage.sync.get({ settings: StorageManager.DEFAULTS.settings });
    return settings;
  }

  async saveSettings(partial) {
    const current = await this.getSettings();
    const updated = { ...current, ...partial };
    await chrome.storage.sync.set({ settings: updated });
    return updated;
  }

  async getWhitelist() {
    const { whitelist } = await chrome.storage.sync.get({ whitelist: [] });
    return { whitelist };
  }

  async addToWhitelist(domain) {
    const { whitelist } = await this.getWhitelist();
    const clean = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase();
    if (!whitelist.includes(clean)) {
      whitelist.push(clean);
      await chrome.storage.sync.set({ whitelist });
    }
  }

  async removeFromWhitelist(domain) {
    const { whitelist } = await this.getWhitelist();
    const updated = whitelist.filter((d) => d !== domain);
    await chrome.storage.sync.set({ whitelist: updated });
  }
}
