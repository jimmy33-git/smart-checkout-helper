// momo 購物網適配器

import { BaseAdapter } from "./base-adapter.js";

export class MomoAdapter extends BaseAdapter {
  constructor(remoteConfig = null) {
    super("momo 購物網", null);
    this.totalPriceSelectors = [
      ".totalAmount .price",
      ".checkoutTotal .amount",
      "[data-testid='checkout-total']",
      ".orderSummary .finalPrice",
    ];
    this.couponInputSelectors = [
      "input[name*='coupon' i]",
      "input[id*='coupon' i]",
      "input[placeholder*='折價券']",
      "input[placeholder*='折扣碼']",
    ];
    this.applyButtonSelectors = [
      "button[id*='coupon' i]",
      ".couponArea button",
      "button[data-action='apply-coupon']",
    ];
    this.removeButtonSelectors = ["button[data-action='remove-coupon']", ".coupon-remove"];
    this.claimButtonSelectors = [
      "button[class*='getCoupon' i]:not([disabled])",
      ".couponCard button:not([disabled])",
    ];
    this.settleDelayMs = 800;
    if (remoteConfig) this.applyRemoteConfig(remoteConfig);
  }
}
