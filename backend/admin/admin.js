// 管理後台互動腳本

const state = {
  deals: [],
  cards: [],
  adapters: [],
};

function notify(msg) {
  const toast = document.getElementById("admin-toast");
  toast.textContent = msg;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2000);
}

async function api(url, options) {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function escapeHtml(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function loadHealth() {
  try {
    const info = await api("/api/health");
    document.getElementById("lan-banner").innerHTML =
      `<strong>跨裝置同步已就緒：</strong> MacBook 後台 <code>${escapeHtml(info.admin_url)}</code> ｜ vivo X100 Pro 同區網手機 PWA 請開啟 <code>${escapeHtml(info.mobile_url)}</code>（區網擴充功能 API：<code>http://${escapeHtml(info.lan_ip)}:${info.port}</code>）`;
  } catch {
    document.getElementById("lan-banner").textContent = "無法取得伺服器健康資訊";
  }
}

async function loadDeals() {
  const data = await api("/api/deals?all=1");
  state.deals = data.deals || [];
  renderDealsTable();
}

function renderDealsTable() {
  const filter = (document.getElementById("deal-filter").value || "").trim().toLowerCase();
  const tbody = document.getElementById("deals-tbody");
  const rows = state.deals.filter((d) => !filter || d.domain.includes(filter) || d.code.toLowerCase().includes(filter));

  tbody.innerHTML = rows
    .map((d) => {
      const ratePct = Math.round((d.success_rate || 0) * 100);
      return `
        <tr>
          <td><code>${escapeHtml(d.domain)}</code></td>
          <td><strong>${escapeHtml(d.code)}</strong></td>
          <td>${escapeHtml(d.title)}（低消 $${d.min_spend}）</td>
          <td>${d.success_count} / ${d.fail_count} (${ratePct}%)</td>
          <td>
            <button class="btn-danger" data-del-deal="${d.id}">刪除</button>
          </td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll("[data-del-deal]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await api(`/api/deals/${btn.dataset.delDeal}`, { method: "DELETE" });
      notify("已刪除折扣碼");
      loadDeals();
    });
  });
}

async function loadCards() {
  const data = await api("/api/cards");
  state.cards = data.cards || [];
  const box = document.getElementById("cards-list");
  box.innerHTML = state.cards
    .map((c) => {
      const rulesSummary = (c.rules || []).map((r) => r.label).join("、") || "僅一般回饋";
      return `
        <div class="list-item">
          <div>
            <strong>${escapeHtml(c.name)}</strong>（${escapeHtml(c.bank)}）
            <div class="sub">一般 ${(c.base_rate * 100).toFixed(1)}% ｜ ${escapeHtml(rulesSummary)}</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button class="btn-small" data-edit-card="${escapeHtml(c.id)}">編輯</button>
            <button class="btn-danger" data-del-card="${escapeHtml(c.id)}">刪除</button>
          </div>
        </div>
      `;
    })
    .join("");

  box.querySelectorAll("[data-edit-card]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const c = state.cards.find((x) => x.id === btn.dataset.editCard);
      if (!c) return;
      document.getElementById("card-id").value = c.id;
      document.getElementById("card-name").value = c.name;
      document.getElementById("card-bank").value = c.bank;
      document.getElementById("card-base").value = c.base_rate;
      document.getElementById("card-rules").value = JSON.stringify(c.rules || [], null, 2);
    });
  });

  box.querySelectorAll("[data-del-card]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await api(`/api/cards/${encodeURIComponent(btn.dataset.delCard)}`, { method: "DELETE" });
      notify("已刪除信用卡");
      loadCards();
    });
  });
}

async function loadAdapters() {
  const data = await api("/api/adapters");
  state.adapters = data.adapters || [];
  const box = document.getElementById("adapters-list");
  box.innerHTML = state.adapters
    .map(
      (a) => `
      <div class="list-item">
        <div>
          <strong>${escapeHtml(a.name)}</strong>（<code>${escapeHtml(a.domain)}</code>）
          <div class="sub">更新時間：${escapeHtml(a.updated_at)}</div>
        </div>
        <button class="btn-small" data-edit-adapter="${escapeHtml(a.domain)}">載入編輯</button>
      </div>
    `
    )
    .join("");

  box.querySelectorAll("[data-edit-adapter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const a = state.adapters.find((x) => x.domain === btn.dataset.editAdapter);
      if (!a) return;
      document.getElementById("adapter-domain").value = a.domain;
      document.getElementById("adapter-name").value = a.name;
      document.getElementById("adapter-config").value = JSON.stringify(a.config || {}, null, 2);
    });
  });
}

// 表單事件
document.getElementById("deal-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    await api("/api/deals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        domain: document.getElementById("deal-domain").value,
        code: document.getElementById("deal-code").value,
        title: document.getElementById("deal-title").value,
        discount_type: document.getElementById("deal-type").value,
        discount_value: Number(document.getElementById("deal-value").value),
        min_spend: Number(document.getElementById("deal-min").value || 0),
        max_discount: document.getElementById("deal-max").value ? Number(document.getElementById("deal-max").value) : null,
      }),
    });
    notify("折扣碼已儲存");
    loadDeals();
  } catch (err) {
    alert(err.message);
  }
});

document.getElementById("card-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const rules = JSON.parse(document.getElementById("card-rules").value);
    await api("/api/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: document.getElementById("card-id").value,
        name: document.getElementById("card-name").value,
        bank: document.getElementById("card-bank").value,
        base_rate: Number(document.getElementById("card-base").value),
        rules,
      }),
    });
    notify("信用卡規則已儲存");
    loadCards();
  } catch (err) {
    alert(`儲存失敗：${err.message}`);
  }
});

document.getElementById("adapter-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const domain = document.getElementById("adapter-domain").value.trim();
    const name = document.getElementById("adapter-name").value.trim();
    const config = JSON.parse(document.getElementById("adapter-config").value);
    await api(`/api/adapters/${encodeURIComponent(domain)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, config }),
    });
    notify("站點選擇器熱更新成功");
    loadAdapters();
  } catch (err) {
    alert(`更新失敗：${err.message}`);
  }
});

document.getElementById("deal-filter").addEventListener("input", renderDealsTable);

document.querySelectorAll(".nav-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-tab").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`panel-${btn.dataset.panel}`).classList.add("active");
  });
});

loadHealth();
loadDeals();
loadCards();
loadAdapters();
