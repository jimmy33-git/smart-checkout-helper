// 擴充功能 Popup 設定頁邏輯

function sendBg(type, payload = {}) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type, payload }, (res) => resolve(res || { ok: false }));
  });
}

const els = {
  apiUrl: document.getElementById("api-url"),
  testConnBtn: document.getElementById("test-conn-btn"),
  connStatus: document.getElementById("conn-status"),
  cardsBox: document.getElementById("cards-box"),
  maxTest: document.getElementById("max-test"),
  throttleMin: document.getElementById("throttle-min"),
  saveBtn: document.getElementById("save-btn"),
  linkAdmin: document.getElementById("link-admin"),
  linkMobile: document.getElementById("link-mobile"),
  linkDemo: document.getElementById("link-demo"),
};

function updateFooterLinks(baseUrl) {
  const clean = (baseUrl || "http://127.0.0.1:8787").replace(/\/+$/, "");
  els.linkAdmin.href = `${clean}/admin/`;
  els.linkMobile.href = `${clean}/mobile/`;
  els.linkDemo.href = `${clean}/demo/`;
}

function escapeHtml(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function init() {
  const settingsRes = await sendBg("GET_SETTINGS");
  const settings = settingsRes.settings || {};
  els.apiUrl.value = settings.apiBaseUrl || "http://127.0.0.1:8787";
  els.maxTest.value = settings.maxTestCount || 10;
  els.throttleMin.value = settings.throttleMinMs || 700;
  updateFooterLinks(els.apiUrl.value);

  const ctx = await sendBg("FETCH_CONTEXT", { domain: "localhost" });
  const cards = ctx.cards || [];
  const selected = new Set((ctx.settings || settings).selectedCardIds || []);

  els.connStatus.textContent = ctx.offline
    ? "無法連上後端（目前使用離線快取）"
    : "已成功連線後端資料庫";
  els.connStatus.style.color = ctx.offline ? "#fbbf24" : "#34d399";

  els.cardsBox.innerHTML = cards
    .map(
      (c) => `
      <label class="card-row">
        <input type="checkbox" value="${escapeHtml(c.id)}" ${selected.has(c.id) ? "checked" : ""} />
        <span><strong>${escapeHtml(c.name)}</strong>（${escapeHtml(c.bank)}）</span>
      </label>
    `
    )
    .join("");
}

els.testConnBtn.addEventListener("click", async () => {
  const url = els.apiUrl.value.trim();
  els.connStatus.textContent = "測試連線中...";
  const res = await sendBg("TEST_CONNECTION", { apiBaseUrl: url });
  if (res.ok) {
    els.connStatus.textContent = `連線正常！手機 PWA：${res.health?.mobile_url || ""}`;
    els.connStatus.style.color = "#34d399";
    updateFooterLinks(url);
  } else {
    els.connStatus.textContent = `連線失敗：${res.error || "請確認伺服器已啟動"}`;
    els.connStatus.style.color = "#f87171";
  }
});

els.saveBtn.addEventListener("click", async () => {
  const selectedCardIds = Array.from(
    els.cardsBox.querySelectorAll("input[type='checkbox']:checked")
  ).map((el) => el.value);

  const apiBaseUrl = els.apiUrl.value.trim() || "http://127.0.0.1:8787";
  const maxTestCount = Math.max(1, Number(els.maxTest.value) || 10);
  const throttleMinMs = Math.max(300, Number(els.throttleMin.value) || 700);

  await sendBg("SAVE_PREFS", {
    apiBaseUrl,
    selectedCardIds,
    maxTestCount,
    throttleMinMs,
    throttleMaxMs: throttleMinMs + 400,
  });

  updateFooterLinks(apiBaseUrl);
  els.connStatus.textContent = "設定已儲存並同步！";
  els.connStatus.style.color = "#34d399";
});

init();
