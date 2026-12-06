// 優惠券與信用卡回饋最佳組合試算引擎（與 backend/optimizer.py 演算法一致）

export function normalizeDomain(domain) {
  if (!domain) return "";
  let val = String(domain).trim().toLowerCase();
  if (val.includes("://")) val = val.split("://")[1];
  val = val.split("/")[0];
  if (val.includes(":")) val = val.split(":")[0];
  if (val.startsWith("www.")) val = val.slice(4);
  return val;
}

export function domainCandidates(domain) {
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
  const targetSet = new Set(domainCandidates(targetDomain));
  for (const raw of ruleDomains) {
    const norm = normalizeDomain(raw);
    if (norm === "*" || targetSet.has(norm)) return true;
  }
  return false;
}

export function calculateCardReward(amount, domain, card) {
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
    if (rule.cap !== null && rule.cap !== undefined) {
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

/**
 * 依據實測或預估的優惠券結果與信用卡清單，排序出最省組合
 * @param {{ basePrice: number, couponResults: Array<{ code: string|null, title?: string, discount: number }>, domain: string, cards: Array, selectedCardIds?: string[] }} params
 */
export function rankCombinations({ basePrice, couponResults, domain, cards, selectedCardIds }) {
  const cleanBase = Math.max(0, Number(basePrice || 0));
  let activeCards = Array.isArray(cards) ? cards : [];
  if (Array.isArray(selectedCardIds) && selectedCardIds.length > 0) {
    const selectedSet = new Set(selectedCardIds);
    const filtered = activeCards.filter((c) => selectedSet.has(c.id));
    if (filtered.length > 0) activeCards = filtered;
  }

  if (activeCards.length === 0) {
    activeCards = [
      {
        id: "no-card",
        name: "一般付款（未選信用卡）",
        bank: "-",
        base_rate: 0,
        rules: [],
      },
    ];
  }

  const coupons = [{ code: null, title: "不使用折扣碼（原價基準）", discount: 0 }];
  for (const item of couponResults || []) {
    if (item && item.code && Number(item.discount) > 0) {
      coupons.push({
        code: item.code,
        title: item.title || item.code,
        discount: Math.min(cleanBase, Math.max(0, Number(item.discount))),
      });
    }
  }

  const combinations = [];
  for (const coupon of coupons) {
    const discountedPrice = Math.round(Math.max(0, cleanBase - coupon.discount) * 100) / 100;
    for (const card of activeCards) {
      const rewardInfo = calculateCardReward(discountedPrice, domain, card);
      const netCost = Math.round(Math.max(0, discountedPrice - rewardInfo.reward) * 100) / 100;
      const totalSaved = Math.round(Math.max(0, cleanBase - netCost) * 100) / 100;
      combinations.push({
        coupon_code: coupon.code,
        coupon_title: coupon.title,
        coupon_discount: Math.round(coupon.discount * 100) / 100,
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
    if (a.coupon_discount !== b.coupon_discount) return b.coupon_discount - a.coupon_discount;
    return String(a.card_name).localeCompare(String(b.card_name));
  });

  return {
    domain: normalizeDomain(domain),
    base_price: Math.round(cleanBase * 100) / 100,
    best: combinations[0] || null,
    combinations,
  };
}
