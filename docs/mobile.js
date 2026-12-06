// 手機獨立離線版 PWA 邏輯：內建完整試算引擎與全平台預設資料，免開電腦、無網路也能 100% 獨立運作

const STORAGE_KEY = "smart_checkout_mobile_state_v3";
const LEGACY_STORAGE_KEY = "smart_checkout_mobile_state_v2";

const PLATFORMS = [
  { id: "shopee", label: "蝦皮購物", domain: "shopee.tw", category: "綜合電商", color: "#f97316" },
  { id: "momo", label: "momo 購物網", domain: "momoshop.com.tw", category: "綜合電商", color: "#ec4899" },
  { id: "pchome", label: "PChome 24h", domain: "24h.pchome.com.tw", category: "3C／綜合", color: "#ef4444" },
  { id: "coupang", label: "酷澎 Coupang", domain: "tw.coupang.com", category: "綜合電商", color: "#38bdf8" },
  { id: "yahoo", label: "Yahoo 購物", domain: "tw.buy.yahoo.com", category: "綜合電商", color: "#a855f7" },
  { id: "books", label: "博客來", domain: "books.com.tw", category: "圖書生活", color: "#22c55e" },
  { id: "ubereats", label: "Uber Eats", domain: "ubereats.com", category: "外送美食", color: "#10b981" },
  { id: "foodpanda", label: "foodpanda", domain: "foodpanda.com.tw", category: "外送美食", color: "#f43f5e" },
  { id: "amazon", label: "Amazon", domain: "amazon.com", category: "海外購物", color: "#f59e0b" },
  { id: "taobao", label: "淘寶／天貓", domain: "taobao.com", category: "海外購物", color: "#fb923c" },
  { id: "iherb", label: "iHerb", domain: "iherb.com", category: "海外保健", color: "#84cc16" },
  { id: "general", label: "任意網購／官網", domain: "general-online", category: "全網通用", color: "#06b6d4" },
];

const BANK_COLORS = {
  國泰世華: "#10b981",
  玉山銀行: "#14b8a6",
  台新銀行: "#ef4444",
  聯邦銀行: "#3b82f6",
  台北富邦: "#0ea5e9",
  星展銀行: "#f43f5e",
  永豐銀行: "#f59e0b",
  兆豐銀行: "#8b5cf6",
};

const ALL_ONLINE_DOMAINS = [
  "shopee.tw",
  "momoshop.com.tw",
  "pchome.com.tw",
  "coupang.com",
  "yahoo.com",
  "books.com.tw",
  "amazon.com",
  "taobao.com",
  "iherb.com",
  "myshopify.com",
  "general-online",
  "localhost",
];

const DEFAULT_CARDS = [
  {
    id: "cathay-cube",
    name: "國泰世華 CUBE 卡",
    bank: "國泰世華",
    color: "#10b981",
    base_rate: 0.003,
    rules: [
      {
        label: "玩數位權益（網購指定通路 3% 範本）",
        domains: ["shopee.tw", "momoshop.com.tw", "pchome.com.tw", "coupang.com", "amazon.com", "taobao.com", "general-online", "localhost"],
        rate: 0.03,
        min_spend: 0,
        cap: null,
      },
      {
        label: "樂饗購權益（外送平台 3% 範本）",
        domains: ["ubereats.com", "foodpanda.com.tw"],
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
    color: "#14b8a6",
    base_rate: 0.01,
    rules: [
      {
        label: "網購消費 3%（月上限 200 元範本）",
        domains: ["*"],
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
    color: "#ef4444",
    base_rate: 0.003,
    rules: [
      {
        label: "精選網購 3%（月上限 1,500 元範本）",
        domains: ["shopee.tw", "momoshop.com.tw", "pchome.com.tw", "coupang.com", "yahoo.com", "amazon.com", "ubereats.com", "foodpanda.com.tw", "localhost"],
        rate: 0.03,
        min_spend: 0,
        cap: 1500,
      },
    ],
  },
  {
    id: "ubot-linebank",
    name: "聯邦 LINE Bank 聯名卡",
    bank: "聯邦銀行",
    color: "#3b82f6",
    base_rate: 0.01,
    rules: [
      {
        label: "指定網購加碼 4%（月上限 300 元範本）",
        domains: ["shopee.tw", "momoshop.com.tw", "pchome.com.tw", "coupang.com", "yahoo.com", "ubereats.com", "foodpanda.com.tw", "localhost"],
        rate: 0.04,
        min_spend: 0,
        cap: 300,
      },
    ],
  },
  {
    id: "sinopac-dawho",
    name: "永豐 DAWHO 現金回饋卡",
    bank: "永豐銀行",
    color: "#f59e0b",
    base_rate: 0.01,
    rules: [
      {
        label: "指定網購／外送加碼 7%（月上限 300 元範本）",
        domains: ["ubereats.com", "foodpanda.com.tw", "books.com.tw", "general-online"],
        rate: 0.07,
        min_spend: 0,
        cap: 300,
      },
    ],
  },
  {
    id: "mega-emoney",
    name: "兆豐 e 秒刷鈦金卡",
    bank: "兆豐銀行",
    color: "#8b5cf6",
    base_rate: 0.005,
    rules: [
      {
        label: "不限平台網購 3%（月上限 250 元範本）",
        domains: ["*"],
        rate: 0.03,
        min_spend: 0,
        cap: 250,
      },
    ],
  },
  {
    id: "fubon-j",
    name: "台北富邦 J 卡",
    bank: "台北富邦",
    color: "#0ea5e9",
    base_rate: 0.01,
    rules: [
      {
        label: "海外／品牌官網加碼 3%（上限 600 元範本）",
        domains: ["amazon.com", "iherb.com", "taobao.com", "myshopify.com", "localhost"],
        rate: 0.03,
        min_spend: 0,
        cap: 600,
      },
    ],
  },
  {
    id: "dbs-eco",
    name: "星展 eco 永續卡",
    bank: "星展銀行",
    color: "#f43f5e",
    base_rate: 0.012,
    rules: [
      {
        label: "海外指定消費 5%（上限 1,000 元範本）",
        domains: ["amazon.com", "iherb.com", "taobao.com"],
        rate: 0.05,
        min_spend: 0,
        cap: 1000,
      },
    ],
  },
];

const DEFAULT_DEALS = [
  {
    id: "seed-shopee-95",
    domain: "shopee.tw",
    code: "SHOPEE95",
    title: "範例活動碼：95 折券（上限折 $150）",
    discount_type: "percent",
    discount_value: 5,
    min_spend: 500,
    max_discount: 150,
    success_rate: 0.78,
  },
  {
    id: "seed-momo-100",
    domain: "momoshop.com.tw",
    code: "MOMO100",
    title: "範例活動碼：滿 $1,200 折 $100",
    discount_type: "fixed",
    discount_value: 100,
    min_spend: 1200,
    max_discount: null,
    success_rate: 0.8,
  },
  {
    id: "seed-pchome-88",
    domain: "24h.pchome.com.tw",
    code: "PCHOME88",
    title: "範例活動碼：全站滿 $1,500 現折 $88",
    discount_type: "fixed",
    discount_value: 88,
    min_spend: 1500,
    max_discount: null,
    success_rate: 0.75,
  },
  {
    id: "seed-coupang-150",
    domain: "tw.coupang.com",
    code: "COUPANG150",
    title: "範例活動碼：滿 $1,000 折 $150",
    discount_type: "fixed",
    discount_value: 150,
    min_spend: 1000,
    max_discount: null,
    success_rate: 0.82,
  },
  {
    id: "seed-books-50",
    domain: "books.com.tw",
    code: "BOOKS50",
    title: "範例活動碼：滿 $699 折 $50",
    discount_type: "fixed",
    discount_value: 50,
    min_spend: 699,
    max_discount: null,
    success_rate: 0.84,
  },
  {
    id: "seed-ubereats-60",
    domain: "ubereats.com",
    code: "EATS60",
    title: "範例活動碼：滿 $399 折 $60",
    discount_type: "fixed",
    discount_value: 60,
    min_spend: 399,
    max_discount: null,
    success_rate: 0.76,
  },
  {
    id: "seed-foodpanda-50",
    domain: "foodpanda.com.tw",
    code: "PANDA50",
    title: "範例活動碼：滿 $350 折 $50",
    discount_type: "fixed",
    discount_value: 50,
    min_spend: 350,
    max_discount: null,
    success_rate: 0.77,
  },
  {
    id: "seed-amazon-10",
    domain: "amazon.com",
    code: "SAVE10NOW",
    title: "範例活動碼：滿 $100 折 $10",
    discount_type: "fixed",
    discount_value: 10,
    min_spend: 100,
    max_discount: null,
    success_rate: 0.75,
  },
  {
    id: "seed-iherb-15",
    domain: "iherb.com",
    code: "IHERB15",
    title: "範例活動碼：全站 85 折（上限折 $400）",
    discount_type: "percent",
    discount_value: 15,
    min_spend: 1200,
    max_discount: 400,
    success_rate: 0.81,
  },
  {
    id: "seed-general-10",
    domain: "general-online",
    code: "WELCOME10",
    title: "品牌官網常見首購 9 折（上限 $500）",
    discount_type: "percent",
    discount_value: 10,
    min_spend: 0,
    max_discount: 500,
    success_rate: 0.72,
  },
];

// --- 內建離線試算引擎（與 backend/optimizer.py 邏輯一致） ---

function normalizeDomain(domain) {
  if (!domain) return "";
  let val = String(domain).trim().toLowerCase();
  if (val.includes("://")) val = val.split("://")[1];
  val = val.split("?")[0].split("#")[0].split("/")[0];
  if (val.includes(":")) val = val.split(":")[0];
  if (val.startsWith("www.")) val = val.slice(4);
  if (val.startsWith("m.")) val = val.slice(2);
  return val;
}

function domainCandidates(domain) {
  const norm = normalizeDomain(domain);
  if (!norm) return [];
  const list = [norm];
  if (norm === "127.0.0.1" || norm === "localhost") {
    list.push(norm === "127.0.0.1" ? "localhost" : "127.0.0.1");
    return list;
  }
  const parts = norm.split(".");
  for (let i = 1; i < parts.length - 1; i++) {
    const parent = parts.slice(i).join(".");
    if (!list.includes(parent)) list.push(parent);
  }
  return list;
}

function domainMatches(ruleDomains, targetDomain) {
  if (!Array.isArray(ruleDomains) || ruleDomains.length === 0) return true;
  const normTarget = normalizeDomain(targetDomain);
  const targetSet = new Set(domainCandidates(normTarget));
  for (const raw of ruleDomains) {
    const norm = normalizeDomain(raw);
    if (norm === "*" || targetSet.has(norm)) return true;
  }
  // 未知自訂網域也應比對 general-online 規則
  if (normTarget && !PLATFORMS.some((p) => p.domain === normTarget)) {
    for (const raw of ruleDomains) {
      if (normalizeDomain(raw) === "general-online") return true;
    }
  }
  return false;
}

function calculateCouponDiscount(basePrice, deal) {
  if (!deal || basePrice <= 0) return 0;
  const minSpend = Number(deal.min_spend || 0);
  if (basePrice < minSpend) return 0;
  const val = Number(deal.discount_value || 0);
  if (val <= 0) return 0;

  let discount = deal.discount_type === "percent" ? basePrice * (val / 100) : val;
  if (deal.max_discount !== null && deal.max_discount !== undefined && deal.max_discount !== "") {
    discount = Math.min(discount, Number(deal.max_discount));
  }
  return Math.round(Math.max(0, Math.min(discount, basePrice)) * 100) / 100;
}

function calculateCardReward(amount, domain, card) {
  if (!amount || amount <= 0) {
    return {
      card_id: card.id,
      card_name: card.name,
      bank: card.bank,
      rate: 0,
      reward: 0,
      matched_rule: "消費金額為 0",
    };
  }
  const baseRate = Number(card.base_rate || 0);
  let bestReward = amount * baseRate;
  let bestRate = baseRate;
  let bestLabel = `一般消費 ${Number((baseRate * 100).toFixed(2))}%`;

  for (const rule of card.rules || []) {
    if (!domainMatches(rule.domains || [], domain)) continue;
    const minSpend = Number(rule.min_spend || 0);
    if (amount < minSpend) continue;
    const rate = Number(rule.rate || 0);
    let reward = amount * rate;
    if (rule.cap !== null && rule.cap !== undefined && rule.cap !== "") {
      reward = Math.min(reward, Number(rule.cap));
    }
    if (reward > bestReward) {
      bestReward = reward;
      bestRate = rate;
      bestLabel = rule.label || `指定通路 ${Number((rate * 100).toFixed(2))}%`;
    }
  }

  return {
    card_id: card.id,
    card_name: card.name,
    bank: card.bank,
    rate: bestRate,
    reward: Math.round(Math.max(0, bestReward) * 100) / 100,
    matched_rule: bestLabel,
  };
}

function rankLocalCombinations({ basePrice, domain, deals, cards, selectedCardIds, manualDiscount = 0 }) {
  const cleanBase = Math.max(0, Number(basePrice || 0));
  const cleanManual = Math.max(0, Math.min(cleanBase, Number(manualDiscount || 0)));

  let activeCards = cards;
  if (Array.isArray(selectedCardIds) && selectedCardIds.length > 0) {
    const selectedSet = new Set(selectedCardIds);
    const filtered = cards.filter((c) => selectedSet.has(c.id));
    if (filtered.length > 0) activeCards = filtered;
  }

  if (!activeCards.length) {
    activeCards = [{ id: "no-card", name: "一般付款（未選信用卡）", bank: "-", base_rate: 0, rules: [] }];
  }

  const candidates = [null, ...(Array.isArray(deals) ? deals : [])];
  if (cleanManual > 0) {
    candidates.push({
      id: "__manual_app_coupon__",
      code: "APP內建券",
      title: `App 內建券直接折抵 $${cleanManual}`,
      discount_type: "fixed",
      discount_value: cleanManual,
      min_spend: 0,
      max_discount: null,
      is_manual: true,
    });
  }

  const combinations = [];

  for (const deal of candidates) {
    let couponCode = null;
    let couponTitle = "不使用折扣碼（原價基準）";
    let couponDiscount = 0;
    let isManual = false;

    if (deal !== null) {
      couponCode = deal.code;
      couponTitle = deal.title || deal.code;
      isManual = Boolean(deal.is_manual);
      couponDiscount = calculateCouponDiscount(cleanBase, deal);
      const minSpend = Number(deal.min_spend || 0);
      if (cleanBase < minSpend || couponDiscount <= 0) continue;
    }

    const discountedPrice = Math.round(Math.max(0, cleanBase - couponDiscount) * 100) / 100;
    for (const card of activeCards) {
      const rewardInfo = calculateCardReward(discountedPrice, domain, card);
      const netCost = Math.round(Math.max(0, discountedPrice - rewardInfo.reward) * 100) / 100;
      const totalSaved = Math.round(Math.max(0, cleanBase - netCost) * 100) / 100;
      combinations.push({
        coupon_code: couponCode,
        coupon_title: couponTitle,
        coupon_discount: couponDiscount,
        is_manual_coupon: isManual,
        discounted_price: discountedPrice,
        card_id: rewardInfo.card_id,
        card_name: rewardInfo.card_name,
        bank: rewardInfo.bank,
        card_rate: rewardInfo.rate,
        card_reward: rewardInfo.reward,
        card_rule: rewardInfo.matched_rule,
        net_cost: netCost,
        total_saved: totalSaved,
      });
    }
  }

  combinations.sort((a, b) => {
    if (a.net_cost !== b.net_cost) return a.net_cost - b.net_cost;
    if (a.total_saved !== b.total_saved) return b.total_saved - a.total_saved;
    return b.coupon_discount - a.coupon_discount;
  });

  return {
    domain: normalizeDomain(domain),
    base_price: cleanBase,
    best: combinations[0] || null,
    combinations,
  };
}

// --- 工具與狀態管理 ---

const state = {
  domain: "shopee.tw",
  amount: 1500,
  manualDiscount: 0,
  dealsFilterDomain: "ALL",
  allDeals: [],
  cards: [],
  selectedCardIds: ["cathay-cube", "esun-ubear", "taishin-gogo", "ubot-linebank"],
  cloudUpdatedAt: null,
  lastCloudCheckTs: 0,
  deferredInstallPrompt: null,
};

function getPlatformMeta(domain) {
  const cands = new Set(domainCandidates(domain));
  return (
    PLATFORMS.find((p) => cands.has(normalizeDomain(p.domain))) || {
      id: "custom",
      label: normalizeDomain(domain) || "自訂商店",
      domain: normalizeDomain(domain) || "general-online",
      category: "自訂網購",
      color: "#06b6d4",
    }
  );
}

function escapeHtml(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatMoney(val) {
  const num = Number(val || 0);
  return Number.isInteger(num) ? num.toLocaleString() : num.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function isDealExpired(deal) {
  if (!deal || !deal.expires_at) return false;
  const raw = String(deal.expires_at).trim();
  if (raw.length < 10) return false;
  const todayStr = new Date().toISOString().slice(0, 10);
  return raw.slice(0, 10) < todayStr;
}

function getDealsForDomain(domain) {
  const cands = new Set(domainCandidates(domain));
  return state.allDeals.filter((d) => {
    if (isDealExpired(d)) return false;
    const dealDomain = normalizeDomain(d.domain);
    return cands.has(dealDomain) || dealDomain === "general-online";
  });
}

function loadLocalState() {
  try {
    const rawV3 = localStorage.getItem(STORAGE_KEY);
    if (rawV3) {
      const parsed = JSON.parse(rawV3);
      state.allDeals = Array.isArray(parsed.allDeals) && parsed.allDeals.length ? parsed.allDeals : [...DEFAULT_DEALS];
      state.cards = Array.isArray(parsed.cards) && parsed.cards.length ? parsed.cards : [...DEFAULT_CARDS];
      state.selectedCardIds = Array.isArray(parsed.selectedCardIds)
        ? parsed.selectedCardIds
        : ["cathay-cube", "esun-ubear", "taishin-gogo", "ubot-linebank"];
      state.cloudUpdatedAt = parsed.cloudUpdatedAt || null;
      state.lastCloudCheckTs = Number(parsed.lastCloudCheckTs || 0);
      return;
    }

    // 若存在舊版 v2 資料，自動合併遷移使用者的自訂折扣碼與選卡設定
    const rawV2 = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawV2) {
      const legacy = JSON.parse(rawV2);
      const customDeals = Array.isArray(legacy.allDeals)
        ? legacy.allDeals.filter((d) => String(d.id).startsWith("mobile-"))
        : [];
      state.allDeals = [...customDeals, ...DEFAULT_DEALS];
      state.cards = [...DEFAULT_CARDS];
      if (Array.isArray(legacy.selectedCardIds) && legacy.selectedCardIds.length) {
        state.selectedCardIds = legacy.selectedCardIds;
      }
      saveLocalState();
      return;
    }
  } catch {
    // 忽略儲存讀取錯誤並使用預設資料
  }
  state.allDeals = [...DEFAULT_DEALS];
  state.cards = [...DEFAULT_CARDS];
}

function saveLocalState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        allDeals: state.allDeals,
        cards: state.cards,
        selectedCardIds: state.selectedCardIds,
        cloudUpdatedAt: state.cloudUpdatedAt,
        lastCloudCheckTs: state.lastCloudCheckTs,
      })
    );
  } catch {
    // 忽略儲存空間錯誤
  }
}

// --- 瀏覽器 UI 綁定與渲染 ---

if (typeof document !== "undefined") {
  const els = {
    connBadge: document.getElementById("conn-badge"),
    connText: document.getElementById("conn-text"),
    installBtn: document.getElementById("install-btn"),
    platformCategoryPill: document.getElementById("platform-category-pill"),
    storeChips: document.getElementById("store-chips"),
    customDomain: document.getElementById("custom-domain"),
    cartAmount: document.getElementById("cart-amount"),
    quickAmounts: document.getElementById("quick-amounts"),
    manualDiscount: document.getElementById("manual-discount"),
    bestBox: document.getElementById("best-result-box"),
    dealsList: document.getElementById("deals-list"),
    combosList: document.getElementById("combos-list"),
    comboCountPill: document.getElementById("combo-count-pill"),
    gotoAddDealBtn: document.getElementById("goto-add-deal"),
    dealForm: document.getElementById("mobile-deal-form"),
    newDealDomain: document.getElementById("new-deal-domain"),
    customDealDomainWrap: document.getElementById("custom-deal-domain-wrap"),
    newDealCustomDomain: document.getElementById("new-deal-custom-domain"),
    allDealsCount: document.getElementById("all-deals-count"),
    dealsFilterDomain: document.getElementById("deals-filter-domain"),
    allDealsList: document.getElementById("all-deals-list"),
    cardCount: document.getElementById("card-count"),
    cardsChecklist: document.getElementById("cards-checklist"),
    toggleAddCardBtn: document.getElementById("toggle-add-card-btn"),
    cancelAddCardBtn: document.getElementById("cancel-add-card-btn"),
    customCardForm: document.getElementById("custom-card-form"),
    exportBtn: document.getElementById("export-btn"),
    importFile: document.getElementById("import-file"),
    checkCloudBtn: document.getElementById("check-cloud-btn"),
    cloudUpdatedAt: document.getElementById("cloud-updated-at"),
    cloudSyncDetail: document.getElementById("cloud-sync-detail"),
    syncBtn: document.getElementById("sync-btn"),
    resetBtn: document.getElementById("reset-btn"),
    toast: document.getElementById("toast"),
  };

  let toastTimer = null;

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2200);
  }

  async function copyCode(code) {
    try {
      await navigator.clipboard.writeText(code);
      showToast(`已複製折扣碼：${code}`);
    } catch {
      const tmp = document.createElement("textarea");
      tmp.value = code;
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand("copy");
      tmp.remove();
      showToast(`已複製折扣碼：${code}`);
    }
  }

  function switchTab(tabName) {
    document.querySelectorAll(".nav-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-panel").forEach((p) => {
      p.classList.toggle("active", p.id === `tab-${tabName}`);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderPlatformSelectors() {
    // 1. 試算頁橫向平台膠囊
    els.storeChips.innerHTML = PLATFORMS.map((p) => {
      const isActive = normalizeDomain(state.domain) === normalizeDomain(p.domain);
      return `
        <button type="button" class="chip ${isActive ? "active" : ""}" data-domain="${escapeHtml(p.domain)}">
          <span class="chip-dot" style="background:${escapeHtml(p.color)}"></span>
          <span>${escapeHtml(p.label)}</span>
        </button>
      `;
    }).join("");

    els.storeChips.querySelectorAll(".chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.domain = chip.dataset.domain;
        els.customDomain.value = state.domain;
        renderPlatformMeta();
        renderAll();
      });
    });

    // 2. 新增折扣碼表單平台下拉選單 + 篩選選單
    const optionHtml = PLATFORMS.map(
      (p) => `<option value="${escapeHtml(p.domain)}">${escapeHtml(p.label)} (${escapeHtml(p.domain)})</option>`
    ).join("");
    els.newDealDomain.innerHTML = `${optionHtml}<option value="__custom__">＋ 手動輸入其他商店網域</option>`;

    const filterOptions = PLATFORMS.map(
      (p) => `<option value="${escapeHtml(p.domain)}">${escapeHtml(p.label)}</option>`
    ).join("");
    const currentFilter = els.dealsFilterDomain.value || "ALL";
    els.dealsFilterDomain.innerHTML = `<option value="ALL">全部平台</option>${filterOptions}`;
    els.dealsFilterDomain.value = currentFilter;
  }

  function renderPlatformMeta() {
    const meta = getPlatformMeta(state.domain);
    els.platformCategoryPill.textContent = meta.category;
    els.storeChips.querySelectorAll(".chip").forEach((c) => {
      c.classList.toggle("active", normalizeDomain(c.dataset.domain) === normalizeDomain(state.domain));
    });
  }

  function renderDealItemHtml(d, { showPlatformTag = false } = {}) {
    const minText = d.min_spend > 0 ? `滿 $${formatMoney(d.min_spend)} 可用` : "無低消門檻";
    const meta = getPlatformMeta(d.domain);
    const tagHtml = showPlatformTag ? `<span class="deal-tag">${escapeHtml(meta.label)}</span>` : "";
    return `
      <div class="deal-item">
        <div class="deal-main">
          <div class="deal-code-row">
            <span class="deal-code">${escapeHtml(d.code)}</span>
            ${tagHtml}
          </div>
          <div class="deal-desc">${escapeHtml(d.title)} ・ ${minText}</div>
        </div>
        <div class="deal-btns">
          <button type="button" class="copy-btn" data-copy="${escapeHtml(d.code)}">複製</button>
          <button type="button" class="del-btn" data-del="${escapeHtml(String(d.id))}" aria-label="刪除">刪</button>
        </div>
      </div>
    `;
  }

  function bindDealRowActions(container) {
    container.querySelectorAll("[data-copy]").forEach((btn) => {
      btn.addEventListener("click", () => copyCode(btn.dataset.copy));
    });
    container.querySelectorAll("[data-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.dataset.del;
        state.allDeals = state.allDeals.filter((d) => String(d.id) !== targetId);
        saveLocalState();
        renderAll();
        showToast("已移除該折扣碼");
      });
    });
  }

  function renderDeals() {
    const deals = getDealsForDomain(state.domain);
    if (!deals.length) {
      els.dealsList.innerHTML = `<div class="hint-text">此平台目前尚未儲存折扣碼，點右上「＋ 新增折扣碼」即可加入。</div>`;
    } else {
      els.dealsList.innerHTML = deals.map((d) => renderDealItemHtml(d)).join("");
      bindDealRowActions(els.dealsList);
    }

    // 渲染分頁 2：所有折扣碼庫
    const filter = state.dealsFilterDomain;
    const filtered =
      filter === "ALL"
        ? state.allDeals
        : state.allDeals.filter((d) => normalizeDomain(d.domain) === normalizeDomain(filter));
    els.allDealsCount.textContent = String(state.allDeals.length);
    if (!filtered.length) {
      els.allDealsList.innerHTML = `<div class="hint-text">目前篩選條件下沒有折扣碼。</div>`;
    } else {
      els.allDealsList.innerHTML = filtered.map((d) => renderDealItemHtml(d, { showPlatformTag: true })).join("");
      bindDealRowActions(els.allDealsList);
    }
  }

  function renderCardsChecklist() {
    els.cardCount.textContent = String(state.selectedCardIds.length);
    const selected = new Set(state.selectedCardIds);

    els.cardsChecklist.innerHTML = state.cards
      .map((c) => {
        const isSelected = selected.has(c.id);
        const stripeColor = c.color || BANK_COLORS[c.bank] || "#10b981";
        const ruleText = (c.rules && c.rules[0]?.label) || `一般消費 ${Number((c.base_rate * 100).toFixed(2))}%`;
        const delBtn = String(c.id).startsWith("custom-")
          ? `<button type="button" class="del-btn" data-del-card="${escapeHtml(c.id)}" aria-label="刪除自訂卡">刪</button>`
          : "";
        return `
          <div class="wallet-card-item ${isSelected ? "is-selected" : ""}" data-card-row="${escapeHtml(c.id)}">
            <span class="bank-stripe" style="background:${escapeHtml(stripeColor)}"></span>
            <div class="wallet-card-info">
              <div class="wallet-card-title">
                <span>${escapeHtml(c.name)}</span>
                <span class="wallet-bank">${escapeHtml(c.bank)}</span>
              </div>
              <div class="deal-desc">${escapeHtml(ruleText)}</div>
            </div>
            <div class="wallet-card-actions">
              ${delBtn}
              <label class="switch" onclick="event.stopPropagation()">
                <input type="checkbox" value="${escapeHtml(c.id)}" ${isSelected ? "checked" : ""} />
                <span class="slider"></span>
              </label>
            </div>
          </div>
        `;
      })
      .join("");

    els.cardsChecklist.querySelectorAll("[data-card-row]").forEach((row) => {
      row.addEventListener("click", (e) => {
        if (e.target.closest("[data-del-card]")) return;
        const chk = row.querySelector("input[type='checkbox']");
        if (chk) {
          chk.checked = !chk.checked;
          chk.dispatchEvent(new Event("change"));
        }
      });
    });

    els.cardsChecklist.querySelectorAll("[data-del-card]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const cardId = btn.dataset.delCard;
        state.cards = state.cards.filter((c) => c.id !== cardId);
        state.selectedCardIds = state.selectedCardIds.filter((id) => id !== cardId);
        saveLocalState();
        renderAll();
        showToast("已刪除自訂信用卡");
      });
    });

    els.cardsChecklist.querySelectorAll("input[type='checkbox']").forEach((chk) => {
      chk.addEventListener("change", () => {
        const checkedIds = Array.from(
          els.cardsChecklist.querySelectorAll("input[type='checkbox']:checked")
        ).map((el) => el.value);
        state.selectedCardIds = checkedIds;
        saveLocalState();
        renderAll();
        showToast("已更新信用卡錢包");

        if (window.location.protocol.startsWith("http")) {
          fetch("/api/prefs", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ selectedCardIds: checkedIds }),
          }).catch(() => {});
        }
      });
    });
  }

  function renderBestAndCombos() {
    const deals = getDealsForDomain(state.domain);
    const result = rankLocalCombinations({
      basePrice: state.amount,
      domain: state.domain,
      deals,
      cards: state.cards,
      selectedCardIds: state.selectedCardIds,
      manualDiscount: state.manualDiscount,
    });

    const best = result.best;
    if (!best || state.amount <= 0) {
      els.bestBox.innerHTML = `
        <div class="best-top-row">
          <span class="best-header">準備就緒</span>
        </div>
        <div class="best-main">請輸入結帳金額</div>
        <div class="best-step">輸入消費金額後，立即為你算出最省折扣碼與刷卡組合。</div>
      `;
      els.combosList.innerHTML = "";
      els.comboCountPill.textContent = "0 組";
      return;
    }

    const platformMeta = getPlatformMeta(state.domain);
    const couponDesc = best.coupon_code
      ? best.is_manual_coupon
        ? `使用 App 內建券折 $${formatMoney(best.coupon_discount)} → 實刷 $${formatMoney(best.discounted_price)}`
        : `輸入折扣碼 <strong>${escapeHtml(best.coupon_code)}</strong>（折 $${formatMoney(best.coupon_discount)}）→ 實刷 $${formatMoney(best.discounted_price)}`
      : `原價結帳（無適用折扣碼）→ 實刷 $${formatMoney(best.discounted_price)}`;

    const copyBtnHtml =
      best.coupon_code && !best.is_manual_coupon
        ? `<button type="button" class="btn-primary full-btn" id="copy-best-code">一鍵複製最佳折扣碼：${escapeHtml(best.coupon_code)}</button>`
        : "";

    els.bestBox.innerHTML = `
      <div class="best-top-row">
        <span class="best-header">${escapeHtml(platformMeta.label)}・最佳省錢方案</span>
        <span class="save-pill">共省 $${formatMoney(best.total_saved)}</span>
      </div>
      <div class="best-price-row">
        <span class="best-net-label">扣回饋實付</span>
        <span class="best-main">NT$ ${formatMoney(best.net_cost)}</span>
      </div>
      <div class="best-steps">
        <div class="best-step">
          <span class="step-tag">STEP 1</span>
          <span>${couponDesc}</span>
        </div>
        <div class="best-step">
          <span class="step-tag">STEP 2</span>
          <span>刷 <strong>${escapeHtml(best.card_name)}</strong>（${escapeHtml(best.card_rule)}，回饋 $${formatMoney(best.card_reward)}）</span>
        </div>
      </div>
      ${copyBtnHtml ? `<div class="best-actions">${copyBtnHtml}</div>` : ""}
    `;

    const bestCopyBtn = document.getElementById("copy-best-code");
    if (bestCopyBtn) {
      bestCopyBtn.addEventListener("click", () => copyCode(best.coupon_code));
    }

    const topList = (result.combinations || []).slice(0, 8);
    els.comboCountPill.textContent = `共 ${result.combinations.length} 組・顯示前 ${topList.length}`;
    els.combosList.innerHTML = topList
      .map((item, idx) => {
        const codeLabel = item.coupon_code ? item.coupon_code : "原價無折扣碼";
        return `
          <div class="combo-item ${idx === 0 ? "is-top" : ""}">
            <div class="combo-top">
              <span><span class="combo-rank">#${idx + 1}</span> ${escapeHtml(codeLabel)} ＋ ${escapeHtml(item.card_name)}</span>
              <span class="combo-net">實付 $${formatMoney(item.net_cost)}</span>
            </div>
            <div class="combo-sub">
              優惠折 $${formatMoney(item.coupon_discount)} ・ 刷卡回饋 $${formatMoney(item.card_reward)} ・ 合計省 $${formatMoney(item.total_saved)}
            </div>
          </div>
        `;
      })
      .join("");
  }

  function renderCloudStatus() {
    if (!els.cloudUpdatedAt) return;
    if (state.cloudUpdatedAt) {
      const formatted = String(state.cloudUpdatedAt).replace("T", " ").slice(0, 16);
      els.cloudUpdatedAt.textContent = `雲端更新：${formatted}`;
      els.cloudSyncDetail.textContent = `目前共載入 ${state.allDeals.length} 筆折扣碼與 ${state.cards.length} 張信用卡規則。`;
    } else {
      els.cloudUpdatedAt.textContent = "使用內建離線清單";
      els.cloudSyncDetail.textContent = "連網時會自動檢查雲端最新優惠（保留你自訂的折扣碼）。";
    }
  }

  function renderAll() {
    renderPlatformMeta();
    renderCardsChecklist();
    renderDeals();
    renderBestAndCombos();
    renderCloudStatus();
  }

  async function syncCloudDeals({ silent = false } = {}) {
    if (!window.location.protocol.startsWith("http")) {
      if (!silent) showToast("單檔模式無法連線檢查，請改用 GitHub Pages 網址");
      return;
    }
    try {
      const resp = await fetch(`./deals-data.json?t=${Date.now()}`, { cache: "no-store" });
      if (!resp.ok) throw new Error("fetch deals-data failed");
      const data = await resp.json();
      const prevStamp = state.cloudUpdatedAt;
      let updated = false;

      if (Array.isArray(data.deals) && data.deals.length) {
        const customDeals = state.allDeals.filter((d) => String(d.id).startsWith("mobile-"));
        const cloudDeals = data.deals.filter((d) => !isDealExpired(d));
        const merged = [...customDeals];
        for (const cd of cloudDeals) {
          if (!merged.some((m) => normalizeDomain(m.domain) === normalizeDomain(cd.domain) && m.code === cd.code)) {
            merged.push(cd);
          }
        }
        state.allDeals = merged;
        updated = true;
      }

      if (Array.isArray(data.cards) && data.cards.length) {
        const customCards = state.cards.filter((c) => String(c.id).startsWith("custom-"));
        state.cards = [...data.cards, ...customCards];
        updated = true;
      }

      if (data.updated_at) {
        state.cloudUpdatedAt = data.updated_at;
      }
      state.lastCloudCheckTs = Date.now();
      saveLocalState();
      renderAll();

      if (!silent) {
        showToast(prevStamp && prevStamp === state.cloudUpdatedAt ? "目前已是最新雲端優惠" : "已更新最新雲端優惠！");
      } else if (updated && prevStamp && prevStamp !== state.cloudUpdatedAt) {
        showToast("背景已自動更新最新優惠");
      }
    } catch {
      if (!silent) showToast("目前離線中，沿用本機已快取優惠");
    }
  }

  async function syncFromBackend({ silent = false } = {}) {
    if (!window.location.protocol.startsWith("http")) {
      if (!silent) showToast("目前為本機離線模式，無需連線電腦");
      return;
    }
    try {
      const [dealsRes, cardsRes, prefsRes] = await Promise.all([
        fetch("/api/deals?all=1"),
        fetch("/api/cards"),
        fetch("/api/prefs"),
      ]);
      if (!dealsRes.ok || !cardsRes.ok || !prefsRes.ok) throw new Error("sync failed");
      const dealsData = await dealsRes.json();
      const cardsData = await cardsRes.json();
      const prefsData = await prefsRes.json();

      if (Array.isArray(dealsData.deals) && dealsData.deals.length) {
        const customDeals = state.allDeals.filter((d) => String(d.id).startsWith("mobile-"));
        const merged = [...dealsData.deals];
        for (const cd of customDeals) {
          if (!merged.some((m) => normalizeDomain(m.domain) === normalizeDomain(cd.domain) && m.code === cd.code)) {
            merged.push(cd);
          }
        }
        state.allDeals = merged;
      }
      if (Array.isArray(cardsData.cards) && cardsData.cards.length) {
        const customCards = state.cards.filter((c) => String(c.id).startsWith("custom-"));
        state.cards = [...cardsData.cards, ...customCards];
      }
      if (Array.isArray(prefsData.prefs?.selectedCardIds) && prefsData.prefs.selectedCardIds.length) {
        state.selectedCardIds = prefsData.prefs.selectedCardIds;
      }
      saveLocalState();
      els.connText.textContent = "已同步";
      els.connBadge.className = "badge badge-sync";
      renderAll();
      if (!silent) showToast("已從區網電腦同步資料");
    } catch {
      els.connText.textContent = "離線可用";
      els.connBadge.className = "badge badge-ok";
      if (!silent) showToast("目前獨立運作中（未連區網電腦）");
    }
  }

  // --- 事件綁定 ---

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  els.gotoAddDealBtn.addEventListener("click", () => {
    const matched = PLATFORMS.find((p) => normalizeDomain(p.domain) === normalizeDomain(state.domain));
    if (matched) {
      els.newDealDomain.value = matched.domain;
      els.customDealDomainWrap.style.display = "none";
    } else {
      els.newDealDomain.value = "__custom__";
      els.customDealDomainWrap.style.display = "block";
      els.newDealCustomDomain.value = normalizeDomain(state.domain);
    }
    switchTab("deals");
  });

  els.customDomain.addEventListener("input", () => {
    const parsed = normalizeDomain(els.customDomain.value);
    state.domain = parsed || "general-online";
    renderAll();
  });

  els.customDomain.addEventListener("blur", () => {
    const parsed = normalizeDomain(els.customDomain.value);
    if (parsed) els.customDomain.value = parsed;
  });

  els.cartAmount.addEventListener("input", () => {
    state.amount = Math.max(0, Number(els.cartAmount.value) || 0);
    els.quickAmounts.querySelectorAll(".quick-btn").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.amt) === state.amount);
    });
    renderBestAndCombos();
  });

  els.quickAmounts.querySelectorAll(".quick-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const amt = Number(btn.dataset.amt);
      state.amount = amt;
      els.cartAmount.value = String(amt);
      els.quickAmounts.querySelectorAll(".quick-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderBestAndCombos();
    });
  });

  els.manualDiscount.addEventListener("input", () => {
    state.manualDiscount = Math.max(0, Number(els.manualDiscount.value) || 0);
    renderBestAndCombos();
  });

  els.newDealDomain.addEventListener("change", () => {
    els.customDealDomainWrap.style.display = els.newDealDomain.value === "__custom__" ? "block" : "none";
  });

  els.dealsFilterDomain.addEventListener("change", () => {
    state.dealsFilterDomain = els.dealsFilterDomain.value;
    renderDeals();
  });

  els.dealForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const rawDomain =
      els.newDealDomain.value === "__custom__" ? els.newDealCustomDomain.value : els.newDealDomain.value;
    const domain = normalizeDomain(rawDomain) || "general-online";
    const code = document.getElementById("new-deal-code").value.trim().toUpperCase();
    const title = document.getElementById("new-deal-title").value.trim() || code;
    const discountType = document.getElementById("new-deal-type").value;
    const discountValue = Number(document.getElementById("new-deal-value").value || 0);
    const minSpend = Number(document.getElementById("new-deal-min").value || 0);
    const maxRaw = document.getElementById("new-deal-max").value;
    const maxDiscount = maxRaw ? Number(maxRaw) : null;

    if (!code) return;

    state.allDeals = state.allDeals.filter((d) => !(normalizeDomain(d.domain) === domain && d.code === code));
    state.allDeals.unshift({
      id: `mobile-${Date.now()}`,
      domain,
      code,
      title,
      discount_type: discountType,
      discount_value: discountValue,
      min_spend: minSpend,
      max_discount: maxDiscount,
      success_rate: 1.0,
    });

    saveLocalState();
    state.domain = domain;
    els.customDomain.value = domain;
    els.dealForm.reset();
    document.getElementById("new-deal-value").value = "100";
    document.getElementById("new-deal-min").value = "0";
    els.customDealDomainWrap.style.display = "none";

    switchTab("calc");
    renderAll();
    showToast(`已儲存折扣碼 ${code}`);
  });

  // 新增自訂信用卡
  els.toggleAddCardBtn.addEventListener("click", () => {
    const isHidden = els.customCardForm.style.display === "none";
    els.customCardForm.style.display = isHidden ? "flex" : "none";
  });

  els.cancelAddCardBtn.addEventListener("click", () => {
    els.customCardForm.style.display = "none";
  });

  els.customCardForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("new-card-name").value.trim();
    const bank = document.getElementById("new-card-bank").value.trim() || "自訂銀行";
    const basePct = Number(document.getElementById("new-card-base").value || 0);
    const bonusPct = Number(document.getElementById("new-card-bonus").value || 0);
    const capRaw = document.getElementById("new-card-cap").value;
    const cap = capRaw ? Number(capRaw) : null;
    const scope = document.getElementById("new-card-scope").value;

    if (!name) return;

    let domains = ["*"];
    let scopeLabel = "全網購";
    if (scope === "all-online") {
      domains = ALL_ONLINE_DOMAINS;
      scopeLabel = "全網購通用";
    } else if (scope === "shopee.tw") {
      domains = ["shopee.tw"];
      scopeLabel = "蝦皮專用";
    } else if (scope === "momoshop.com.tw") {
      domains = ["momoshop.com.tw"];
      scopeLabel = "momo 專用";
    } else if (scope === "food-delivery") {
      domains = ["ubereats.com", "foodpanda.com.tw"];
      scopeLabel = "外送平台";
    } else if (scope === "overseas") {
      domains = ["amazon.com", "iherb.com", "taobao.com"];
      scopeLabel = "海外電商";
    }

    const newCardId = `custom-${Date.now()}`;
    const capText = cap ? `，上限 ${cap} 元` : "";
    state.cards.unshift({
      id: newCardId,
      name,
      bank,
      color: BANK_COLORS[bank] || "#06b6d4",
      base_rate: basePct / 100,
      rules: [
        {
          label: `${scopeLabel} ${bonusPct}%${capText}`,
          domains,
          rate: bonusPct / 100,
          min_spend: 0,
          cap,
        },
      ],
    });
    if (!state.selectedCardIds.includes(newCardId)) {
      state.selectedCardIds.push(newCardId);
    }

    saveLocalState();
    els.customCardForm.reset();
    document.getElementById("new-card-base").value = "0.5";
    document.getElementById("new-card-bonus").value = "4";
    els.customCardForm.style.display = "none";
    renderAll();
    showToast(`已新增並啟用 ${name}`);
  });

  // 備份與還原
  els.exportBtn.addEventListener("click", () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      version: 3,
      allDeals: state.allDeals,
      cards: state.cards,
      selectedCardIds: state.selectedCardIds,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `省錢助手備份-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("已匯出 JSON 備份檔");
  });

  els.importFile.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed.allDeals) || !Array.isArray(parsed.cards)) {
        throw new Error("格式不符");
      }
      state.allDeals = parsed.allDeals;
      state.cards = parsed.cards;
      state.selectedCardIds = Array.isArray(parsed.selectedCardIds) ? parsed.selectedCardIds : [];
      saveLocalState();
      renderAll();
      showToast("已成功還原備份資料");
    } catch {
      showToast("備份檔格式錯誤，無法匯入");
    } finally {
      els.importFile.value = "";
    }
  });

  els.checkCloudBtn.addEventListener("click", () => syncCloudDeals({ silent: false }));

  els.syncBtn.addEventListener("click", () => syncFromBackend({ silent: false }));

  els.resetBtn.addEventListener("click", () => {
    if (!window.confirm("確定要清除自訂資料並還原成預設平台與信用卡嗎？")) return;
    state.allDeals = [...DEFAULT_DEALS];
    state.cards = [...DEFAULT_CARDS];
    state.selectedCardIds = ["cathay-cube", "esun-ubear", "taishin-gogo", "ubot-linebank"];
    saveLocalState();
    renderAll();
    showToast("已還原預設資料");
  });

  // PWA 安裝提示與 Service Worker 註冊
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    els.installBtn.style.display = "inline-block";
  });

  els.installBtn.addEventListener("click", async () => {
    if (!state.deferredInstallPrompt) return;
    state.deferredInstallPrompt.prompt();
    await state.deferredInstallPrompt.userChoice;
    state.deferredInstallPrompt = null;
    els.installBtn.style.display = "none";
  });

  if (
    "serviceWorker" in navigator &&
    (window.location.protocol === "https:" || window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
  ) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  // 初始化：先用本機資料秒開，再依環境自動拉取最新雲端優惠
  loadLocalState();
  renderPlatformSelectors();
  renderAll();
  syncCloudDeals({ silent: true });

  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1" || host.startsWith("192.168.") || host.startsWith("10.")) {
    syncFromBackend({ silent: true });
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && Date.now() - state.lastCloudCheckTs > 30 * 60 * 1000) {
      syncCloudDeals({ silent: true });
    }
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    PLATFORMS,
    DEFAULT_CARDS,
    DEFAULT_DEALS,
    normalizeDomain,
    domainCandidates,
    domainMatches,
    calculateCouponDiscount,
    calculateCardReward,
    rankLocalCombinations,
  };
}
