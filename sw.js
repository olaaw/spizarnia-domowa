const CACHE_NAME = "spizarnia-shell-v19";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./cloud.js",
  "./app.js",
  "./js/constants.js",
  "./js/utils.js",
  "./js/domain.js",
  "./js/gemini.js",
  "./js/voice.js",
  "./js/scanner.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never intercept Supabase, Gemini, or other external API calls
  if (url.origin !== self.location.origin) return;

  // Stale-while-revalidate: instant launch from cache (even on weak store LTE) + silent background refresh
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req).then((cached) => {
        const networkUpdate = fetch(req, { cache: "no-cache" })
          .then((res) => {
            if (res && res.status === 200 && res.type === "basic") {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          })
          .catch(() => cached || caches.match("./index.html"));

        return cached || networkUpdate;
      })
    )
  );
});
