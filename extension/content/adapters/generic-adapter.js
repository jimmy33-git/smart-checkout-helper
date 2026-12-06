// 通用品牌官網 / Shopify / WooCommerce 啟發式結帳適配器

import { extractPriceFromElement } from "../../shared/price-parser.js";
import { BaseAdapter } from "./base-adapter.js";

export class GenericAdapter extends BaseAdapter {
  constructor(remoteConfig = null) {
    super("通用品牌官網 / Shopify", null);
    this.totalPriceSelectors = [
      "#final-total",
      "[data-checkout-total]",
      "[data-checkout-payment-due-target]",
      ".payment-due__price",
      ".order-total .woocommerce-Price-amount",
      ".total-line--total .payment-due__price",
      "[class*='grand-total' i]",
      "[class*='total-price' i]",
      "[id*='order-total' i]",
    ];
    this.couponInputSelectors = [
      "#coupon-code-input",
      "input[name='checkout[reduction_code]']",
      "input[name='coupon_code']",
      "input[name*='coupon' i]",
      "input[name*='promo' i]",
      "input[name*='discount' i]",
      "input[id*='coupon' i]",
      "input[id*='discount' i]",
      "input[placeholder*='折扣碼']",
      "input[placeholder*='優惠碼']",
      "input[placeholder*='折價券']",
      "input[placeholder*='Discount code' i]",
      "input[placeholder*='Promo code' i]",
      "input[placeholder*='Coupon' i]",
    ];
    this.applyButtonSelectors = [
      "#apply-coupon-btn",
      "button[name='apply_coupon']",
      "button[data-trekkie-id*='apply_discount' i]",
      "button[id*='apply' i][id*='coupon' i]",
    ];
    this.removeButtonSelectors = [
      "#remove-coupon-btn",
      "button[aria-label*='Remove discount' i]",
      ".woocommerce-remove-coupon",
    ];
    this.claimButtonSelectors = [
      ".claim-coupon-btn:not([disabled])",
      "button[data-claim-coupon]:not([disabled])",
    ];

    if (remoteConfig) this.applyRemoteConfig(remoteConfig);
  }

  getTotalPrice() {
    const direct = super.getTotalPrice();
    if (direct) return direct;

    // 啟發式備援：搜尋包含「應付總額 / 總計 / Total」文字附近的價格節點
    const candidates = document.querySelectorAll("strong, b, span, div");
    for (const el of candidates) {
      if (!this.isVisible(el) || el.children.length > 3) continue;
      const text = (el.textContent || "").trim();
      if (text.length > 40) continue;
      if (/^(?:應付總額|結帳總計|Total|Order Total)/i.test(text)) {
        const parsed = extractPriceFromElement(el.parentElement || el);
        if (parsed && parsed.amount > 0) return parsed;
      }
    }
    return null;
  }
}
