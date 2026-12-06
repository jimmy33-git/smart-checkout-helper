// MV3 Content Script 動態載入器（繞過 content_scripts 無法直接使用 ES Module 的限制）
(async () => {
  try {
    const mod = await import(chrome.runtime.getURL("content/main.js"));
    if (typeof mod.bootstrap === "function") {
      await mod.bootstrap();
    }
  } catch (err) {
    console.warn("[智慧結帳最佳優惠助手] 載入失敗：", err);
  }
})();
