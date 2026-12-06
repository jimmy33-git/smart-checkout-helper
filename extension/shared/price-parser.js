// 多幣別與台幣結帳金額解析工具，負責過濾刪除線原價並擷取實付金額

/**
 * 解析金額文字，例如 "NT$ 1,280"、"$49.99"、"1,280元"、"USD 120"
 * @param {string} text
 * @returns {{ amount: number, currency: string } | null}
 */
export function parsePriceText(text) {
  if (!text || typeof text !== "string") return null;
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return null;

  // 若整段看起來是負數折抵金額（例如 "-$150"），不應當作應付總價
  if (/^[-－]\s*(?:NT\$|US\$|USD|TWD|\$|￥|¥)/i.test(cleaned)) {
    return null;
  }

  let currency = "TWD";
  if (/US\$|USD/i.test(cleaned)) currency = "USD";
  else if (/JPY|¥|￥|日圓/.test(cleaned)) currency = "JPY";
  else if (/NT\$|TWD|新台幣|台幣|元/.test(cleaned)) currency = "TWD";

  // 擷取最後一個合理金額（常見格式如 "總計 NT$1,500"）
  const matches = cleaned.match(/\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?/g);
  if (!matches || matches.length === 0) return null;

  for (let i = matches.length - 1; i >= 0; i--) {
    const num = Number(matches[i].replaceAll(",", ""));
    if (Number.isFinite(num) && num >= 0) {
      return { amount: Math.round(num * 100) / 100, currency };
    }
  }
  return null;
}

/**
 * 從 DOM 元素中擷取實付金額，會主動略過刪除線元素（del / s / line-through）
 * @param {Element | null} el
 * @returns {{ amount: number, currency: string } | null}
 */
export function extractPriceFromElement(el) {
  if (!el) return null;

  // 檢查元素自身是否為刪除線
  const tag = (el.tagName || "").toUpperCase();
  if (tag === "DEL" || tag === "S") return null;

  const clone = el.cloneNode(true);
  if (clone.querySelectorAll) {
    clone.querySelectorAll("del, s, strike, [style*='line-through']").forEach((node) => node.remove());
  }

  // 若存在明顯的實付金額子節點優先讀取
  const text = (clone.textContent || "").trim();
  return parsePriceText(text);
}
