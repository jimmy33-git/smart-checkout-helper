// chrome.storage.local 封裝與離線預設資料

export const DEFAULT_SETTINGS = {
  apiBaseUrl: "http://127.0.0.1:8787",
  selectedCardIds: ["cathay-cube", "esun-ubear", "taishin-gogo"],
  maxTestCount: 10,
  throttleMinMs: 700,
  throttleMaxMs: 1100,
  autoSubmitCoupons: true,
};

export const FALLBACK_CARDS = [
  {
    id: "cathay-cube",
    name: "國泰世華 CUBE 卡",
    bank: "國泰世華",
    base_rate: 0.003,
    rules: [
      {
        label: "玩數位權益（網購指定通路 3% 範本）",
        domains: ["momoshop.com.tw", "pchome.com.tw", "shopee.tw", "amazon.com", "localhost"],
        rate: 0.03,
        min_spend: 0,
        cap: null,
      },
    ],
  },
  {
    id: "esun-ubear",
    name: "玉山 U Bear 卡",
    bank: "玉山銀行",
    base_rate: 0.01,
    rules: [
      {
        label: "網購消費 3%（月上限 200 元範本）",
        domains: ["momoshop.com.tw", "pchome.com.tw", "shopee.tw", "myshopify.com", "localhost"],
        rate: 0.03,
        min_spend: 0,
        cap: 200,
      },
    ],
  },
  {
    id: "taishin-gogo",
    name: "台新 @GoGo 卡",
    bank: "台新銀行",
    base_rate: 0.003,
    rules: [
      {
        label: "精選網購 3%（月上限 1,500 元範本）",
        domains: ["shopee.tw", "momoshop.com.tw", "pchome.com.tw", "amazon.com", "localhost"],
        rate: 0.03,
        min_spend: 0,
        cap: 1500,
      },
    ],
  },
];

export async function getSettings() {
  const res = await chrome.storage.local.get(["settings"]);
  return { ...DEFAULT_SETTINGS, ...(res.settings || {}) };
}

export async function saveSettings(patch) {
  const current = await getSettings();
  const next = { ...current, ...patch };
  await chrome.storage.local.set({ settings: next });
  return next;
}

export async function getCachedDomainData(domain) {
  const key = `cache:${domain}`;
  const res = await chrome.storage.local.get([key, "cache:cards"]);
  return {
    domainData: res[key] || null,
    cards: res["cache:cards"] || FALLBACK_CARDS,
  };
}

export async function saveCachedDomainData(domain, domainData, cards) {
  const payload = {};
  if (domainData) payload[`cache:${domain}`] = domainData;
  if (Array.isArray(cards) && cards.length > 0) payload["cache:cards"] = cards;
  await chrome.storage.local.set(payload);
}
