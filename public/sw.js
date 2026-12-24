/* RailSetu Live — hand-written service worker (no Workbox / next-pwa).
 * - Precaches the app shell for / and /demo plus the hashed Next chunks found in their HTML.
 * - Navigation requests: stale-while-revalidate, offline fallback to cached /.
 * - Same-origin static assets: cache-first.
 * - Other same-origin GETs (RSC payloads etc.): stale-while-revalidate.
 * Bump VERSION to invalidate old RailSetu caches on activate.
 */
const VERSION = "v3";
const CACHE_NAME = `railsetu-shell-${VERSION}`;
const SHELL = [
  "/",
  "/demo",
  "/manifest.webmanifest",
  "/favicon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-192.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

async function precache() {
  const cache = await caches.open(CACHE_NAME);
  await Promise.allSettled(SHELL.map((url) => cache.add(new Request(url, { cache: "reload" }))));

  const assets = new Set();
  for (const page of ["/", "/demo"]) {
    try {
      const response = await fetch(page, { cache: "reload" });
      if (!response.ok) continue;
      const html = await response.text();
      const pattern = /(?:src|href)="(\/_next\/static\/[^"]+)"/g;
      let match = pattern.exec(html);
      while (match) {
        assets.add(match[1].replaceAll("&amp;", "&"));
        match = pattern.exec(html);
      }
    } catch {
      // A failed page fetch should not stop the rest of the precache.
    }
  }
  await Promise.allSettled([...assets].map((url) => cache.add(new Request(url, { cache: "reload" }))));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("railsetu-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === "/favicon.svg" ||
    /\.(?:css|js|mjs|png|jpg|jpeg|webp|svg|ico|woff2?)$/.test(url.pathname)
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Page navigations: serve cached shell immediately when present, refresh in background.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cacheKey = url.pathname === "/demo" ? "/demo" : "/";
        const cached = await cache.match(cacheKey);
        const network = fetch(request)
          .then(async (response) => {
            if (response && response.ok) await cache.put(cacheKey, response.clone());
            return response;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(network);
          return cached;
        }
        const fresh = await network;
        if (fresh) return fresh;
        return (
          (await cache.match("/")) ||
          new Response("RailSetu Live is offline and the app shell is not cached yet.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          })
        );
      })(),
    );
    return;
  }

  // Static assets: cache-first, then network and cache the result.
  if (isStaticAsset(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response && response.ok) cache.put(request, response.clone());
          return response;
        } catch {
          return cached || Response.error();
        }
      })(),
    );
    return;
  }

  // Everything else same-origin (e.g. RSC payloads): stale-while-revalidate.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(() => cached || Response.error());
      if (cached) {
        event.waitUntil(network);
        return cached;
      }
      return network;
    })(),
  );
});
