// 模擬商店結帳頁動態計算邏輯

const UNIT_PRICE = 1500;
const UNIT_ORIGINAL = 2100;

const COUPON_RULES = {
  WELCOME50: { type: "fixed", value: 50, min: 0 },
  SAVE150: { type: "fixed", value: 150, min: 1000 },
  VIP20: { type: "percent", value: 20, min: 800, max: 300 },
  MIN5000: { type: "fixed", value: 800, min: 5000 },
};

let qty = 1;
let claimedDiscounts = [];
let activeCode = null;

const els = {
  qtyVal: document.getElementById("qty-val"),
  input: document.getElementById("coupon-code-input"),
  applyBtn: document.getElementById("apply-coupon-btn"),
  removeBtn: document.getElementById("remove-coupon-btn"),
  appliedChip: document.getElementById("applied-chip"),
  appliedCodeText: document.getElementById("applied-code-text"),
  msg: document.getElementById("coupon-msg"),
  subtotal: document.getElementById("subtotal-text"),
  claimedText: document.getElementById("claimed-discount-text"),
  codeText: document.getElementById("code-discount-text"),
  strike: document.getElementById("original-strike"),
  finalTotal: document.getElementById("final-total"),
};

function render() {
  const subtotal = qty * UNIT_PRICE;
  const original = qty * UNIT_ORIGINAL;

  // 計算已領取折價券折抵（取符合門檻的總和，實際不超過小計）
  const claimedTotal = claimedDiscounts
    .filter((item) => subtotal >= item.min)
    .reduce((sum, item) => sum + item.amount, 0);

  const afterClaim = Math.max(0, subtotal - claimedTotal);

  let codeDiscount = 0;
  if (activeCode && COUPON_RULES[activeCode]) {
    const rule = COUPON_RULES[activeCode];
    if (afterClaim >= rule.min) {
      codeDiscount = rule.type === "percent" ? afterClaim * (rule.value / 100) : rule.value;
      if (rule.max) codeDiscount = Math.min(codeDiscount, rule.max);
      codeDiscount = Math.round(Math.min(afterClaim, codeDiscount));
    }
  }

  const finalTotal = Math.max(0, afterClaim - codeDiscount);

  els.qtyVal.textContent = String(qty);
  els.subtotal.textContent = `NT$${subtotal.toLocaleString()}`;
  els.claimedText.textContent = `-NT$${claimedTotal.toLocaleString()}`;
  els.codeText.textContent = `-NT$${codeDiscount.toLocaleString()}`;
  els.strike.textContent = `NT$${original.toLocaleString()}`;
  els.finalTotal.textContent = `NT$${finalTotal.toLocaleString()}`;
}

document.getElementById("qty-minus").addEventListener("click", () => {
  if (qty > 1) {
    qty -= 1;
    render();
  }
});

document.getElementById("qty-plus").addEventListener("click", () => {
  qty += 1;
  render();
});

document.querySelectorAll(".claim-coupon-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = "已領取";
    claimedDiscounts.push({
      amount: Number(btn.dataset.claimDiscount || 0),
      min: Number(btn.dataset.min || 0),
    });
    render();
  });
});

els.applyBtn.addEventListener("click", () => {
  const code = (els.input.value || "").trim().toUpperCase();
  if (!code) return;
  const rule = COUPON_RULES[code];
  const subtotal = qty * UNIT_PRICE;
  if (!rule) {
    activeCode = null;
    els.appliedChip.style.display = "none";
    els.msg.textContent = `折扣碼 ${code} 無效或已過期`;
    els.msg.style.color = "#dc2626";
    render();
    return;
  }
  if (subtotal < rule.min) {
    activeCode = null;
    els.appliedChip.style.display = "none";
    els.msg.textContent = `折扣碼 ${code} 需滿 NT$${rule.min} 才可使用`;
    els.msg.style.color = "#d97706";
    render();
    return;
  }

  activeCode = code;
  els.appliedChip.style.display = "block";
  els.appliedCodeText.textContent = code;
  els.msg.textContent = `已成功套用 ${code}！`;
  els.msg.style.color = "#059669";
  render();
});

els.removeBtn.addEventListener("click", () => {
  activeCode = null;
  els.input.value = "";
  els.appliedChip.style.display = "none";
  els.msg.textContent = "已移除折扣碼";
  els.msg.style.color = "#64748b";
  render();
});

render();
