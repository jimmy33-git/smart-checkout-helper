// 站點適配器基底類別：封裝安全輸入、DOM 尋找、金額穩定等待與驗證碼偵測

import { extractPriceFromElement } from "../../shared/price-parser.js";

export class BaseAdapter {
  constructor(name = "通用結帳頁", remoteConfig = null) {
    this.name = name;
    this.totalPriceSelectors = [];
    this.couponInputSelectors = [];
    this.applyButtonSelectors = [];
    this.removeButtonSelectors = [];
    this.claimButtonSelectors = [];
    this.settleDelayMs = 600;

    if (remoteConfig) {
      this.applyRemoteConfig(remoteConfig);
    }
  }

  applyRemoteConfig(config) {
    if (!config || typeof config !== "object") return;
    if (Array.isArray(config.totalPriceSelectors) && config.totalPriceSelectors.length) {
      this.totalPriceSelectors = config.totalPriceSelectors;
    }
    if (Array.isArray(config.couponInputSelectors) && config.couponInputSelectors.length) {
      this.couponInputSelectors = config.couponInputSelectors;
    }
    if (Array.isArray(config.applyButtonSelectors) && config.applyButtonSelectors.length) {
      this.applyButtonSelectors = config.applyButtonSelectors;
    }
    if (Array.isArray(config.removeButtonSelectors) && config.removeButtonSelectors.length) {
      this.removeButtonSelectors = config.removeButtonSelectors;
    }
    if (Array.isArray(config.claimButtonSelectors) && config.claimButtonSelectors.length) {
      this.claimButtonSelectors = config.claimButtonSelectors;
    }
    if (typeof config.settleDelayMs === "number" && config.settleDelayMs >= 100) {
      this.settleDelayMs = config.settleDelayMs;
    }
  }

  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  isVisible(el) {
    if (!el || !el.isConnected) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 || rect.height > 0;
  }

  findFirstVisible(selectors) {
    for (const sel of selectors || []) {
      try {
        const nodes = document.querySelectorAll(sel);
        for (const node of nodes) {
          if (this.isVisible(node)) return node;
        }
      } catch {
        // 略過不相容的 CSS 選擇器
      }
    }
    return null;
  }

  findAllVisible(selectors) {
    const result = [];
    const seen = new Set();
    for (const sel of selectors || []) {
      try {
        const nodes = document.querySelectorAll(sel);
        for (const node of nodes) {
          if (!seen.has(node) && this.isVisible(node)) {
            seen.add(node);
            result.push(node);
          }
        }
      } catch {
        // 略過不相容的 CSS 選擇器
      }
    }
    return result;
  }

  /**
   * 偵測頁面上是否出現驗證碼或人機驗證阻擋（偵測到時必須立刻中止，絕不嘗試繞過）
   */
  detectChallenge() {
    const captchaSelectors = [
      "iframe[src*='recaptcha']",
      "iframe[src*='hcaptcha']",
      "iframe[src*='turnstile']",
      ".g-recaptcha",
      ".h-captcha",
      "#cf-turnstile",
      "[data-testid*='captcha' i]",
    ];
    if (this.findFirstVisible(captchaSelectors)) return true;

    const bodyText = (document.body?.innerText || "").slice(0, 4000);
    if (/請完成安全驗證|請輸入圖形驗證碼|verify you are human/i.test(bodyText)) {
      return true;
    }
    return false;
  }

  /**
   * 使用原生 setter 設值並派發事件，相容 React / Vue / Angular 受控輸入框
   */
  setNativeInputValue(input, value) {
    if (!input) return;
    input.focus();
    const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value");
    if (proto && proto.set) {
      proto.set.call(input, value);
    } else {
      input.value = value;
    }
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    input.dispatchEvent(new Event("blur", { bubbles: true }));
  }

  safeClick(el) {
    if (!el || el.disabled) return false;
    el.click();
    return true;
  }

  getCouponInput() {
    return this.findFirstVisible(this.couponInputSelectors);
  }

  getApplyButton(inputEl) {
    const direct = this.findFirstVisible(this.applyButtonSelectors);
    if (direct) return direct;
    // 若未明確匹配，嘗試尋找輸入框同一表單或父容器內的按鈕
    const container = inputEl?.closest("form, .coupon-box, .promo-box, div");
    if (container) {
      const btn = container.querySelector("button:not([disabled]), input[type='submit']:not([disabled])");
      if (btn && this.isVisible(btn)) return btn;
    }
    return null;
  }

  getRemoveButton() {
    return this.findFirstVisible(this.removeButtonSelectors);
  }

  getClaimableCoupons() {
    return this.findAllVisible(this.claimButtonSelectors);
  }

  getTotalPrice() {
    const el = this.findFirstVisible(this.totalPriceSelectors);
    if (!el) return null;
    return extractPriceFromElement(el);
  }

  isCheckoutPage() {
    return Boolean(this.getCouponInput() || this.getClaimableCoupons().length > 0);
  }

  async applyCoupon(code) {
    const input = this.getCouponInput();
    if (!input) return false;
    this.setNativeInputValue(input, code);
    await this.sleep(80);
    const btn = this.getApplyButton(input);
    if (btn) {
      this.safeClick(btn);
      return true;
    }
    // 某些網站支援按下 Enter 送出折扣碼
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", bubbles: true }));
    input.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", code: "Enter", bubbles: true }));
    return true;
  }

  async removeCoupon() {
    const removeBtn = this.getRemoveButton();
    if (removeBtn) {
      this.safeClick(removeBtn);
      await this.sleep(this.settleDelayMs);
      return true;
    }
    const input = this.getCouponInput();
    if (input) {
      this.setNativeInputValue(input, "");
    }
    return false;
  }

  async waitForPriceSettlement(prevPrice, timeoutMs = 2200) {
    const start = Date.now();
    await this.sleep(Math.min(this.settleDelayMs, timeoutMs));
    let last = this.getTotalPrice();
    while (Date.now() - start < timeoutMs) {
      if (last && prevPrice !== null && last.amount !== prevPrice) {
        // 額外等一小段確認渲染穩定
        await this.sleep(150);
        return this.getTotalPrice();
      }
      await this.sleep(180);
      last = this.getTotalPrice();
    }
    return last;
  }
}
