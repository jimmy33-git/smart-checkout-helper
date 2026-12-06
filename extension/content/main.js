// Content Script 主流程：偵測結帳頁、同步後端資料、執行領券試碼與顯示最佳組合

import { normalizeDomain, rankCombinations } from "../shared/optimizer.js";
import { resolveAdapter } from "./adapters/index.js";
import { CheckoutOverlay } from "./overlay.js";
import { CouponRunner } from "./runner.js";

function sendBgMessage(type, payload = {}) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type, payload }, (res) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message });
      } else {
        resolve(res || { ok: false });
      }
    });
  });
}

function estimateDiscountFromDeal(basePrice, deal) {
  if (!deal || !basePrice || basePrice <= 0) return 0;
  if (basePrice < Number(deal.min_spend || 0)) return 0;
  let d =
    deal.discount_type === "percent"
      ? basePrice * (Number(deal.discount_value || 0) / 100)
      : Number(deal.discount_value || 0);
  if (deal.max_discount !== null && deal.max_discount !== undefined) {
    d = Math.min(d, Number(deal.max_discount));
  }
  return Math.round(Math.max(0, Math.min(d, basePrice)) * 100) / 100;
}

export async function bootstrap() {
  const domain = normalizeDomain(window.location.hostname);
  if (!domain) return;

  let context = await sendBgMessage("FETCH_CONTEXT", { domain });
  let adapter = resolveAdapter(window.location.hostname, context.adapterConfig);

  // SPA 電商頁面經常延遲渲染結帳欄位，若首次未偵測到，稍候再確認一次
  if (!adapter.isCheckoutPage()) {
    await new Promise((r) => setTimeout(r, 1200));
    if (!adapter.isCheckoutPage()) {
      return;
    }
  }

  const runner = new CouponRunner(adapter);

  const renderPreview = () => {
    const priceInfo = adapter.getTotalPrice();
    const claimable = adapter.getClaimableCoupons();
    const basePrice = priceInfo?.amount || 0;
    const estimatedResults = (context.deals || []).map((deal) => ({
      code: deal.code,
      title: deal.title,
      discount: estimateDiscountFromDeal(basePrice, deal),
    }));
    const ranked = rankCombinations({
      basePrice,
      couponResults: estimatedResults,
      domain,
      cards: context.cards || [],
      selectedCardIds: context.settings?.selectedCardIds || [],
    });

    overlay.updateSummary({
      siteName: adapter.name,
      domain,
      priceInfo,
      claimableCount: claimable.length,
      dealsCount: (context.deals || []).length,
      offline: Boolean(context.offline),
    });
    overlay.renderOptimization({ ranked, deals: context.deals || [] });
  };

  const overlay = new CheckoutOverlay({
    onRefresh: async () => {
      overlay.setStatus("正在從後端同步最新規則...");
      context = await sendBgMessage("FETCH_CONTEXT", { domain });
      adapter = resolveAdapter(window.location.hostname, context.adapterConfig);
      renderPreview();
      overlay.setStatus(context.offline ? "目前為離線模式，已顯示快取資料" : "同步完成");
    },
    onStop: () => {
      runner.cancel();
      overlay.setStatus("已請求中止測試，正在還原...");
    },
    onCopyCode: async (code) => {
      try {
        await navigator.clipboard.writeText(code);
        overlay.setStatus(`已複製折扣碼：${code}`);
      } catch {
        overlay.setStatus(`請手動複製折扣碼：${code}`);
      }
    },
    onClaimAndTest: async () => {
      overlay.setBusy(true);
      try {
        // 階段 1：先領取頁面上可見的可領折價券
        const claimRes = await runner.claimAllCoupons({
          onProgress: ({ current, total }) => {
            overlay.setStatus(`正在領取頁面折價券 (${current}/${total})...`);
          },
        });
        if (claimRes.stoppedReason === "challenge") {
          overlay.setStatus("偵測到安全驗證／驗證碼，已自動暫停請手動操作。");
          return;
        }
        if (claimRes.stoppedReason === "cancelled") {
          overlay.setStatus("已取消領券與試碼。");
          return;
        }

        // 階段 2：依成功率測試後端與本機候選折扣碼
        const settings = context.settings || {};
        const testRes = await runner.testAllCoupons(context.deals || [], {
          maxCount: settings.maxTestCount || 10,
          throttleMinMs: settings.throttleMinMs || 700,
          throttleMaxMs: settings.throttleMaxMs || 1100,
          onProgress: ({ current, total, code }) => {
            overlay.setStatus(`正在測試折扣碼 ${code} (${current}/${total})...`);
          },
          onTelemetry: (telemetry) => {
            sendBgMessage("REPORT_TELEMETRY", { ...telemetry, domain });
          },
        });

        if (testRes.stoppedReason === "challenge") {
          overlay.setStatus("偵測到安全驗證／驗證碼，已停止自動試碼。");
          return;
        }

        // 階段 3：結合實測結果與信用卡回饋，算出淨付最低組合
        const ranked = rankCombinations({
          basePrice: testRes.basePrice,
          couponResults: testRes.results,
          domain,
          cards: context.cards || [],
          selectedCardIds: settings.selectedCardIds || [],
        });

        overlay.updateSummary({
          siteName: adapter.name,
          domain,
          priceInfo: adapter.getTotalPrice(),
          claimableCount: adapter.getClaimableCoupons().length,
          dealsCount: (context.deals || []).length,
          offline: Boolean(context.offline),
        });
        overlay.renderOptimization({ ranked, deals: context.deals || [] });

        if (testRes.bestCoupon) {
          overlay.setStatus(
            `完成！已自動套用最省折扣碼 ${testRes.bestCoupon.code}（折 $${testRes.bestCoupon.discount}）`
          );
        } else {
          overlay.setStatus("測試完成，目前無更優惠折扣碼，請參考下方最佳信用卡建議。");
        }
      } finally {
        overlay.setBusy(false);
      }
    },
  });

  overlay.mount();
  renderPreview();
}
