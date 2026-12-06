// 自動領券與批次測試折扣碼狀態機（含安全節流、驗證碼保護與中斷恢復）

export class CouponRunner {
  constructor(adapter) {
    this.adapter = adapter;
    this.cancelled = false;
  }

  cancel() {
    this.cancelled = true;
  }

  reset() {
    this.cancelled = false;
  }

  randomBetween(minMs, maxMs) {
    const low = Math.max(200, Number(minMs) || 700);
    const high = Math.max(low, Number(maxMs) || 1100);
    return Math.floor(low + Math.random() * (high - low));
  }

  async claimAllCoupons({ onProgress } = {}) {
    this.reset();
    const buttons = this.adapter.getClaimableCoupons();
    let claimed = 0;

    for (let i = 0; i < buttons.length; i++) {
      if (this.cancelled) {
        return { claimed, total: buttons.length, stoppedReason: "cancelled" };
      }
      if (this.adapter.detectChallenge()) {
        return { claimed, total: buttons.length, stoppedReason: "challenge" };
      }

      const btn = buttons[i];
      if (this.adapter.safeClick(btn)) {
        claimed += 1;
      }
      if (onProgress) {
        onProgress({ phase: "claim", current: i + 1, total: buttons.length, claimed });
      }
      await this.adapter.sleep(this.randomBetween(500, 800));
    }

    return { claimed, total: buttons.length, stoppedReason: null };
  }

  async testAllCoupons(
    deals,
    { maxCount = 10, throttleMinMs = 700, throttleMaxMs = 1100, onProgress, onTelemetry } = {}
  ) {
    this.reset();

    // 若頁面目前已套用某個折扣碼，先移除以取得真實基準價格
    if (this.adapter.getRemoveButton()) {
      await this.adapter.removeCoupon();
      await this.adapter.sleep(300);
    }

    const initial = this.adapter.getTotalPrice();
    if (!initial || initial.amount <= 0) {
      return {
        basePrice: 0,
        results: [],
        bestCoupon: null,
        stoppedReason: "no-price",
      };
    }

    const basePrice = initial.amount;
    const queue = (deals || []).slice(0, Math.max(1, maxCount));
    const results = [];
    let bestCoupon = null;
    let stoppedReason = null;

    for (let i = 0; i < queue.length; i++) {
      if (this.cancelled) {
        stoppedReason = "cancelled";
        break;
      }
      if (this.adapter.detectChallenge()) {
        stoppedReason = "challenge";
        break;
      }

      const deal = queue[i];
      if (onProgress) {
        onProgress({
          phase: "test",
          current: i + 1,
          total: queue.length,
          code: deal.code,
        });
      }

      const submitted = await this.adapter.applyCoupon(deal.code);
      if (!submitted) {
        stoppedReason = "no-input";
        break;
      }

      const settled = await this.adapter.waitForPriceSettlement(basePrice, 2200);
      const newAmount = settled ? settled.amount : basePrice;

      // 邊界防護：若異常歸零或負數，視為無效（避免誤判成免費）
      let discount = 0;
      let success = false;
      if (newAmount > 0 && newAmount < basePrice) {
        discount = Math.round((basePrice - newAmount) * 100) / 100;
        success = true;
      }

      const record = {
        deal_id: deal.id,
        code: deal.code,
        title: deal.title,
        newPrice: success ? newAmount : basePrice,
        discount,
        success,
      };
      results.push(record);

      if (onTelemetry) {
        onTelemetry({ deal_id: deal.id, code: deal.code, success });
      }

      if (success && (!bestCoupon || discount > bestCoupon.discount)) {
        bestCoupon = record;
      }

      // 準備下一組前，清除剛才測試的折扣碼避免疊加或誤判
      if (i < queue.length - 1 && !this.cancelled) {
        await this.adapter.removeCoupon();
        await this.adapter.sleep(this.randomBetween(throttleMinMs, throttleMaxMs));
      }
    }

    // 測試結束：自動鎖定並重新套用折抵最多的那組折扣碼
    if (bestCoupon) {
      await this.adapter.removeCoupon();
      await this.adapter.sleep(250);
      await this.adapter.applyCoupon(bestCoupon.code);
      await this.adapter.waitForPriceSettlement(basePrice, 1800);
    } else {
      await this.adapter.removeCoupon();
    }

    return {
      basePrice,
      currency: initial.currency,
      results,
      bestCoupon,
      stoppedReason,
    };
  }
}
