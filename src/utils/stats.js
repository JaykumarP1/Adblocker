/**
 * StatsManager – tracks global and per-tab block counts using chrome.storage.local.
 */
export class StatsManager {
  #tabMap = new Map(); // tabId → { count, domains: Set }

  async getStats() {
    const { globalStats } = await chrome.storage.local.get({ globalStats: { total: 0, ads: 0, trackers: 0, malware: 0 } });
    return globalStats;
  }

  async getTabStats(tabId) {
    const entry = this.#tabMap.get(tabId);
    return entry ? { count: entry.count, domains: [...entry.domains] } : { count: 0, domains: [] };
  }

  async recordBlock(tabId, domain, category = 'ads') {
    // Per-tab
    if (tabId !== undefined) {
      if (!this.#tabMap.has(tabId)) this.#tabMap.set(tabId, { count: 0, domains: new Set() });
      const entry = this.#tabMap.get(tabId);
      entry.count++;
      if (domain) entry.domains.add(domain);
    }

    // Global (persisted)
    const { globalStats } = await chrome.storage.local.get({ globalStats: { total: 0, ads: 0, trackers: 0, malware: 0 } });
    globalStats.total++;
    if (category in globalStats) globalStats[category]++;
    await chrome.storage.local.set({ globalStats });
  }

  async reset() {
    this.#tabMap.clear();
    await chrome.storage.local.set({ globalStats: { total: 0, ads: 0, trackers: 0, malware: 0 } });
  }

  clearTabStats(tabId) {
    this.#tabMap.delete(tabId);
  }
}
