
const CACHE = "ritm-v1";
const FILES = ["./", "./android-bridge.js", "./app.js", "./assets/holiday-sprig.webp", "./assets/journal-day.webp", "./assets/journal-festive.webp", "./assets/manrope-LICENSE.txt", "./assets/manrope-cyrillic-wght-normal.woff2", "./assets/manrope-latin-wght-normal.woff2", "./assets/winter-wreath.webp", "./backup.js", "./dock-motion.js", "./habit-model.js", "./icon.png", "./index.html", "./manifest.json", "./state-store.js", "./style.css"];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(FILES))
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k.startsWith("ritm-") && k !== CACHE)
        .map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  if (new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(event.request).then(response =>
      response || fetch(event.request)
    )
  );
});
