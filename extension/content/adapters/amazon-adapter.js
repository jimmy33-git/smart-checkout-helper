// Amazon 適配器

import { BaseAdapter } from "./base-adapter.js";

export class AmazonAdapter extends BaseAdapter {
  constructor(remoteConfig = null) {
    super("Amazon", null);
    this.totalPriceSelectors = [
      ".grand-total-price",
      "#subtotals-marketplace-table .order-summary-grand-total",
      "[data-testid='order-total']",
    ];
    this.couponInputSelectors = [
      "input[name='ppw-claimCode']",
      "#spc-gcpromoinput",
      "input[placeholder*='gift card or promotional code' i]",
    ];
    this.applyButtonSelectors = [
      "input[name='ppw-claimCodeApplyPressed']",
      "#gcApplyButtonId input",
      "#gcApplyButtonId",
    ];
    this.removeButtonSelectors = ["a[href*='removePromo']", ".pmts-remove-promo"];
    this.claimButtonSelectors = [
      "input[type='checkbox'][id*='coupon' i]:not(:checked)",
      "button[data-action*='coupon']:not([disabled])",
    ];
    this.settleDelayMs = 1000;
    if (remoteConfig) this.applyRemoteConfig(remoteConfig);
  }
}
