const CACHE_NAME = "spizarnia-shell-v27";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./cloud.js",
  "./app.js",
  "./js/main.js",
  "./js/constants.js",
  "./js/utils.js",
  "./js/domain.js",
  "./js/gemini.js",
  "./js/voice.js",
  "./js/scanner.js",
  "./js/scene3d.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/kitchen-3d.jpg?v=2"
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

  const isAppCode =
    req.mode === "navigate" ||
    url.pathname.endsWith("/") ||
    url.pathname.endsWith(".html") ||
    url.pathname.endsWith(".js") ||
    url.pathname.endsWith(".css");

  // Network-first for HTML, JS, and CSS so index.html and JS modules NEVER drift out of sync,
  // with instant fallback to cache when offline (e.g. inside a store with no signal).
  if (isAppCode) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        fetch(req, { cache: "no-cache" })
          .then((res) => {
            if (res && res.status === 200 && res.type === "basic") {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          })
          .catch(() =>
            cache.match(req).then((c) => c || (req.mode === "navigate" ? cache.match("./index.html") : undefined))
          )
      )
    );
    return;
  }

  // Stale-while-revalidate for icons & manifest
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
          .catch(() => cached);

        return cached || networkUpdate;
      })
    )
  );
});
