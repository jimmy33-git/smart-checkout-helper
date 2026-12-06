// PChome 24h 購物適配器

import { BaseAdapter } from "./base-adapter.js";

export class PchomeAdapter extends BaseAdapter {
  constructor(remoteConfig = null) {
    super("PChome 24h 購物", null);
    this.totalPriceSelectors = [
      ".c-checkoutTotal__price",
      "[data-qa='total-price']",
      ".order-total .price",
    ];
    this.couponInputSelectors = [
      "input[placeholder*='折扣碼']",
      "input[placeholder*='折價券']",
      "input[name*='promo' i]",
    ];
    this.applyButtonSelectors = ["button[data-qa='apply-promo']", ".promo-box button"];
    this.removeButtonSelectors = [".promo-box .btn-remove"];
    this.claimButtonSelectors = [
      "button[data-qa*='claim']:not([disabled])",
      ".coupon-claim-btn:not([disabled])",
    ];
    this.settleDelayMs = 800;
    if (remoteConfig) this.applyRemoteConfig(remoteConfig);
  }
}
