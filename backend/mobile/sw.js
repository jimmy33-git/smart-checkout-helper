// 離線優先 Service Worker：支援雲端優惠資料 Network-First 自動拉取，斷網時秒開離線快取

const CACHE_NAME = "smart-checkout-pwa-v4";
const ASSETS = [
  "./",
  "./index.html",
  "./mobile.css",
  "./mobile.js",
  "./manifest.webmanifest",
  "./deals-data.json",
  "./icon-192.png",
  "./icon-512.png",
  "./icon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.pathname.startsWith("/api/")) {
    return;
  }

  // 雲端優惠清單與 HTML 導覽採用網路優先（連網時即時更新，離線再讀快取）
  if (event.request.mode === "navigate" || url.pathname.endsWith("/deals-data.json")) {
    const cacheTarget = url.pathname.endsWith("/deals-data.json") ? "./deals-data.json" : "./index.html";
    event.respondWith(
      fetch(event.request)
        .then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(cacheTarget, copy));
          }
          return resp;
        })
        .catch(() => caches.match(cacheTarget))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) {
        fetch(event.request)
          .then((resp) => {
            if (resp && resp.ok) {
              caches.open(CACHE_NAME).then((c) => c.put(event.request, resp.clone()));
            }
          })
          .catch(() => {});
        return cached;
      }
      return fetch(event.request)
        .then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
          }
          return resp;
        })
        .catch(() => caches.match("./index.html"));
    })
  );
});
