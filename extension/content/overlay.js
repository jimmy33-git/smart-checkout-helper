// Shadow DOM 結帳浮動面板：支援桌面右下角面板與手機螢幕底部 Bottom Sheet

const PANEL_CSS = `
  :host {
    all: initial;
    font-family: -apple-system, BlinkMacSystemFont, "Noto Sans TC", "PingFang TC", sans-serif;
  }
  .launcher {
    position: fixed;
    right: 18px;
    bottom: 18px;
    z-index: 2147483647;
    background: linear-gradient(135deg, #10b981, #059669);
    color: #052e16;
    border: none;
    border-radius: 999px;
    padding: 11px 16px;
    font-weight: 800;
    font-size: 13px;
    box-shadow: 0 10px 26px rgba(0, 0, 0, 0.28);
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .launcher .dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: #fef08a;
  }
  .panel {
    position: fixed;
    right: 18px;
    bottom: 72px;
    width: 360px;
    max-width: calc(100vw - 24px);
    max-height: 78vh;
    overflow-y: auto;
    z-index: 2147483647;
    background: #0f172a;
    color: #f8fafc;
    border: 1px solid #334155;
    border-radius: 16px;
    box-shadow: 0 18px 44px rgba(0, 0, 0, 0.45);
    padding: 14px;
    display: none;
  }
  .panel.open {
    display: block;
  }
  @media (max-width: 640px) {
    .launcher {
      right: 12px;
      bottom: 14px;
      padding: 12px 16px;
      font-size: 14px;
    }
    .panel {
      left: 0;
      right: 0;
      bottom: 0;
      width: 100vw;
      max-width: 100vw;
      max-height: 76vh;
      border-radius: 20px 20px 0 0;
      padding: 16px 16px 24px;
    }
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
  }
  .title {
    font-size: 15px;
    font-weight: 800;
    color: #f8fafc;
  }
  .close-btn {
    background: #1e293b;
    color: #94a3b8;
    border: 1px solid #334155;
    border-radius: 8px;
    padding: 4px 9px;
    cursor: pointer;
    font-size: 12px;
  }
  .meta-box {
    background: #1e293b;
    border: 1px solid #334155;
    border-radius: 12px;
    padding: 10px 12px;
    font-size: 12px;
    color: #cbd5e1;
    margin-bottom: 10px;
    line-height: 1.5;
  }
  .actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-bottom: 10px;
  }
  .btn-primary {
    flex: 1;
    min-width: 130px;
    background: #10b981;
    color: #052e16;
    border: none;
    border-radius: 10px;
    padding: 10px 12px;
    font-weight: 800;
    font-size: 13px;
    cursor: pointer;
  }
  .btn-secondary {
    background: #1e293b;
    color: #e2e8f0;
    border: 1px solid #334155;
    border-radius: 10px;
    padding: 10px 12px;
    font-weight: 700;
    font-size: 12px;
    cursor: pointer;
  }
  .btn-danger {
    background: #7f1d1d;
    color: #fecaca;
    border: none;
    border-radius: 10px;
    padding: 10px 12px;
    font-weight: 700;
    font-size: 12px;
    cursor: pointer;
  }
  .status-line {
    font-size: 12px;
    color: #fbbf24;
    margin-bottom: 8px;
    min-height: 16px;
  }
  .best-card {
    background: linear-gradient(135deg, rgba(16, 185, 129, 0.22), rgba(6, 95, 70, 0.35));
    border: 1px solid rgba(52, 211, 153, 0.5);
    border-radius: 12px;
    padding: 12px;
    margin-bottom: 10px;
  }
  .best-title {
    font-size: 12px;
    color: #6ee7b7;
    font-weight: 700;
  }
  .best-net {
    font-size: 18px;
    font-weight: 800;
    margin: 4px 0;
  }
  .best-desc {
    font-size: 12px;
    color: #d1fae5;
    line-height: 1.5;
  }
  .list-title {
    font-size: 12px;
    color: #94a3b8;
    margin: 8px 0 6px;
  }
  .item {
    background: #1e293b;
    border: 1px solid #334155;
    border-radius: 10px;
    padding: 8px 10px;
    margin-bottom: 6px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    font-size: 12px;
  }
  .code-tag {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-weight: 700;
    color: #6ee7b7;
  }
  .mini-btn {
    background: #334155;
    color: #f8fafc;
    border: none;
    border-radius: 6px;
    padding: 5px 8px;
    font-size: 11px;
    cursor: pointer;
    white-space: nowrap;
  }
`;

export class CheckoutOverlay {
  constructor({ onClaimAndTest, onStop, onCopyCode, onRefresh }) {
    this.onClaimAndTest = onClaimAndTest;
    this.onStop = onStop;
    this.onCopyCode = onCopyCode;
    this.onRefresh = onRefresh;

    this.host = document.createElement("div");
    this.host.id = "smart-checkout-deal-finder-root";
    this.shadow = this.host.attachShadow({ mode: "open" });
    this.shadow.innerHTML = `
      <style>${PANEL_CSS}</style>
      <button type="button" class="launcher" id="launcher-btn">
        <span class="dot"></span>
        <span id="launcher-label">最佳優惠助手</span>
      </button>
      <section class="panel" id="panel-box" aria-label="最佳優惠助手面板">
        <div class="head">
          <div class="title">智慧結帳最佳優惠助手</div>
          <button type="button" class="close-btn" id="close-btn">收合</button>
        </div>
        <div class="meta-box" id="meta-box">偵測結帳資訊中...</div>
        <div class="actions">
          <button type="button" class="btn-primary" id="run-btn">一鍵領券＋測試最省</button>
          <button type="button" class="btn-danger" id="stop-btn" style="display:none;">停止測試</button>
          <button type="button" class="btn-secondary" id="refresh-btn">同步規則</button>
        </div>
        <div class="status-line" id="status-line"></div>
        <div id="best-slot"></div>
        <div class="list-title">可用折扣碼 / 試算排行</div>
        <div id="list-slot"></div>
      </section>
    `;

    this.launcherBtn = this.shadow.getElementById("launcher-btn");
    this.launcherLabel = this.shadow.getElementById("launcher-label");
    this.panelBox = this.shadow.getElementById("panel-box");
    this.metaBox = this.shadow.getElementById("meta-box");
    this.runBtn = this.shadow.getElementById("run-btn");
    this.stopBtn = this.shadow.getElementById("stop-btn");
    this.refreshBtn = this.shadow.getElementById("refresh-btn");
    this.statusLine = this.shadow.getElementById("status-line");
    this.bestSlot = this.shadow.getElementById("best-slot");
    this.listSlot = this.shadow.getElementById("list-slot");

    this.launcherBtn.addEventListener("click", () => {
      this.panelBox.classList.toggle("open");
    });
    this.shadow.getElementById("close-btn").addEventListener("click", () => {
      this.panelBox.classList.remove("open");
    });
    this.runBtn.addEventListener("click", () => this.onClaimAndTest?.());
    this.stopBtn.addEventListener("click", () => this.onStop?.());
    this.refreshBtn.addEventListener("click", () => this.onRefresh?.());
  }

  mount() {
    if (!this.host.isConnected) {
      document.documentElement.appendChild(this.host);
    }
  }

  setBusy(busy) {
    this.runBtn.disabled = busy;
    this.runBtn.style.display = busy ? "none" : "inline-block";
    this.stopBtn.style.display = busy ? "inline-block" : "none";
  }

  setStatus(text) {
    this.statusLine.textContent = text || "";
  }

  updateSummary({ siteName, domain, priceInfo, claimableCount, dealsCount, offline }) {
    const priceText = priceInfo ? `${priceInfo.currency} $${priceInfo.amount.toLocaleString()}` : "尚未偵測到應付金額";
    const syncText = offline ? "離線快取模式" : "已連線同步資料庫";
    this.launcherLabel.textContent =
      dealsCount > 0 || claimableCount > 0 ? `有 ${dealsCount} 碼 / ${claimableCount} 券可試` : "最佳優惠助手";
    this.metaBox.innerHTML = `
      <div><strong>網站：</strong>${escapeHtml(siteName)}（<code>${escapeHtml(domain)}</code>）</div>
      <div><strong>目前金額：</strong>${escapeHtml(priceText)} ｜ <strong>可領券：</strong>${claimableCount} 張 ｜ <strong>候選碼：</strong>${dealsCount} 組</div>
      <div><strong>同步狀態：</strong>${escapeHtml(syncText)}</div>
    `;
  }

  renderOptimization({ ranked, deals }) {
    const best = ranked?.best;
    if (best) {
      const couponText = best.coupon_code
        ? `折扣碼 ${best.coupon_code}（省 $${best.coupon_discount}）`
        : "目前無更省折扣碼";
      this.bestSlot.innerHTML = `
        <div class="best-card">
          <div class="best-title">最佳總價組合建議</div>
          <div class="best-net">淨付 $${best.net_cost.toLocaleString()}（共省 $${best.total_saved.toLocaleString()}）</div>
          <div class="best-desc">
            1. 優惠：${escapeHtml(couponText)} → 實付 $${best.discounted_price.toLocaleString()}<br/>
            2. 刷卡：${escapeHtml(best.card_name)}（${escapeHtml(best.card_rule)}，預估回饋 $${best.card_reward}）
          </div>
        </div>
      `;
    } else {
      this.bestSlot.innerHTML = "";
    }

    const combos = (ranked?.combinations || []).slice(0, 5);
    const dealRows = (deals || []).slice(0, 6);

    const comboHtml = combos
      .map(
        (c, idx) => `
        <div class="item">
          <div>
            <div><strong>#${idx + 1} ${escapeHtml(c.coupon_code || "原價")} ＋ ${escapeHtml(c.card_name)}</strong></div>
            <div style="color:#94a3b8;">折扣 $${c.coupon_discount} ＋ 回饋 $${c.card_reward} ＝ 淨付 $${c.net_cost}</div>
          </div>
          ${
            c.coupon_code
              ? `<button type="button" class="mini-btn" data-copy="${escapeHtml(c.coupon_code)}">複製</button>`
              : ""
          }
        </div>
      `
      )
      .join("");

    const dealsHtml = dealRows
      .map(
        (d) => `
        <div class="item">
          <div>
            <span class="code-tag">${escapeHtml(d.code)}</span>
            <span style="color:#cbd5e1;">${escapeHtml(d.title)}</span>
          </div>
          <button type="button" class="mini-btn" data-copy="${escapeHtml(d.code)}">複製</button>
        </div>
      `
      )
      .join("");

    this.listSlot.innerHTML = comboHtml || dealsHtml || `<div style="font-size:12px;color:#94a3b8;">尚無此站點折扣碼</div>`;
    this.listSlot.querySelectorAll("[data-copy]").forEach((btn) => {
      btn.addEventListener("click", () => this.onCopyCode?.(btn.dataset.copy));
    });
  }
}

function escapeHtml(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
