// 蝦皮購物適配器

import { BaseAdapter } from "./base-adapter.js";

export class ShopeeAdapter extends BaseAdapter {
  constructor(remoteConfig = null) {
    super("蝦皮購物", null);
    this.totalPriceSelectors = [
      "[data-testid='checkout-total-payment']",
      ".checkout-total-payment",
      ".shopee-checkout-total",
    ];
    this.couponInputSelectors = [
      "input[placeholder*='優惠券代碼']",
      "input[placeholder*='折扣碼']",
      "input[placeholder*='Shopee Voucher' i]",
    ];
    this.applyButtonSelectors = [
      "button[data-testid='voucher-apply-button']",
      ".voucher-input-box button",
    ];
    this.removeButtonSelectors = ["button[data-testid='voucher-remove-button']"];
    this.claimButtonSelectors = [
      "button[class*='voucher' i][class*='claim' i]:not([disabled])",
    ];
    this.settleDelayMs = 950;
    if (remoteConfig) this.applyRemoteConfig(remoteConfig);
  }
}
