// Background Service Worker：負責後端 API 同步、離線快取與回報測試成功率

import { normalizeDomain } from "../shared/optimizer.js";
import {
  getCachedDomainData,
  getSettings,
  saveCachedDomainData,
  saveSettings,
} from "../shared/storage.js";

async function fetchWithTimeout(url, options = {}, timeoutMs = 2500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function handleFetchContext(rawDomain) {
  const domain = normalizeDomain(rawDomain);
  const settings = await getSettings();
  const baseUrl = (settings.apiBaseUrl || "http://127.0.0.1:8787").replace(/\/+$/, "");

  try {
    const [dealsRes, cardsRes, adapterRes, prefsRes] = await Promise.all([
      fetchWithTimeout(`${baseUrl}/api/deals?domain=${encodeURIComponent(domain)}`),
      fetchWithTimeout(`${baseUrl}/api/cards`),
      fetchWithTimeout(`${baseUrl}/api/adapters/${encodeURIComponent(domain)}`),
      fetchWithTimeout(`${baseUrl}/api/prefs`),
    ]);

    const deals = dealsRes.deals || [];
    const cards = cardsRes.cards || [];
    const adapterConfig = adapterRes.adapter?.config || null;
    const remoteSelected = prefsRes.prefs?.selectedCardIds;
    if (Array.isArray(remoteSelected) && remoteSelected.length > 0) {
      await saveSettings({ selectedCardIds: remoteSelected });
    }

    await saveCachedDomainData(domain, { deals, adapterConfig }, cards);
    return {
      ok: true,
      offline: false,
      domain,
      deals,
      cards,
      adapterConfig,
      settings: await getSettings(),
    };
  } catch (err) {
    const cached = await getCachedDomainData(domain);
    return {
      ok: true,
      offline: true,
      error: err?.message || "離線模式",
      domain,
      deals: cached.domainData?.deals || [],
      cards: cached.cards || [],
      adapterConfig: cached.domainData?.adapterConfig || null,
      settings,
    };
  }
}

async function handleReportTelemetry(payload) {
  const settings = await getSettings();
  const baseUrl = (settings.apiBaseUrl || "http://127.0.0.1:8787").replace(/\/+$/, "");
  try {
    await fetchWithTimeout(`${baseUrl}/api/telemetry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return { ok: true };
  } catch {
    return { ok: false, offline: true };
  }
}

async function handleSavePrefs(patch) {
  const next = await saveSettings(patch);
  const baseUrl = (next.apiBaseUrl || "http://127.0.0.1:8787").replace(/\/+$/, "");
  if (Array.isArray(next.selectedCardIds)) {
    try {
      await fetchWithTimeout(`${baseUrl}/api/prefs`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedCardIds: next.selectedCardIds }),
      });
    } catch {
      // 後端離線時仍保留本機設定
    }
  }
  return { ok: true, settings: next };
}

async function handleTestConnection(apiBaseUrl) {
  const cleanUrl = (apiBaseUrl || "http://127.0.0.1:8787").replace(/\/+$/, "");
  try {
    const data = await fetchWithTimeout(`${cleanUrl}/api/health`, {}, 2500);
    return { ok: true, health: data };
  } catch (err) {
    return { ok: false, error: err?.message || "無法連線" };
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const { type, payload } = message || {};
  (async () => {
    if (type === "FETCH_CONTEXT") {
      return await handleFetchContext(payload?.domain || "");
    }
    if (type === "REPORT_TELEMETRY") {
      return await handleReportTelemetry(payload || {});
    }
    if (type === "SAVE_PREFS") {
      return await handleSavePrefs(payload || {});
    }
    if (type === "GET_SETTINGS") {
      return { ok: true, settings: await getSettings() };
    }
    if (type === "TEST_CONNECTION") {
      return await handleTestConnection(payload?.apiBaseUrl);
    }
    return { ok: false, error: "未知訊息類型" };
  })().then(sendResponse);
  return true;
});
