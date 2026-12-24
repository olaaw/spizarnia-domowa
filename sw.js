const CACHE_NAME = "spizarnia-shell-v39";
const PINNED_CDN_ASSETS = [
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js"
];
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
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(SHELL_ASSETS).catch(() => {});
      await Promise.all(PINNED_CDN_ASSETS.map((u) => cache.add(u).catch(() => {})));
    })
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

  // Cache-first for version-pinned CDN scripts (Supabase SDK / ZXing) so weak store signal never blocks startup
  if (url.hostname === "cdn.jsdelivr.net") {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && res.status === 200 && (res.type === "basic" || res.type === "cors")) {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          });
        })
      )
    );
    return;
  }

  // Never intercept Supabase, Gemini, or other external API calls
  if (url.origin !== self.location.origin) return;

  const isAppCode =
    req.mode === "navigate" ||
    url.pathname.endsWith("/") ||
    url.pathname.endsWith(".html") ||
    url.pathname.endsWith(".js") ||
    url.pathname.endsWith(".css");

  // Network-first (with 3s weak-signal timeout fallback to cache) for HTML, JS, and CSS
  if (isAppCode) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached =
          (await cache.match(req)) || (req.mode === "navigate" ? await cache.match("./index.html") : undefined);

        const networkPromise = fetch(req, { cache: "no-cache" }).then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        });

        if (!cached) {
          return networkPromise.catch(() => cached);
        }

        let timerId;
        const timeoutFallback = new Promise((resolve) => {
          timerId = setTimeout(() => resolve(cached), 3000);
        });

        return Promise.race([
          networkPromise
            .then((res) => {
              clearTimeout(timerId);
              return res;
            })
            .catch(() => {
              clearTimeout(timerId);
              return cached;
            }),
          timeoutFallback
        ]);
      })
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
