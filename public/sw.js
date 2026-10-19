// Next Stop NYC service worker — works underground:
// app shell + code + art cached, map tiles cached (and pre-downloaded for today's plan),
// pages fall back to the saved copy when the signal is weak, live APIs are never cached.
const CACHE = "nextstop-v7"; // bump when art or the app shell changes in place (old caches are deleted on activate)
const TILES = "nextstop-tiles"; // kept across versions; trimmed to MAX_TILES
const MAX_TILES = 2500;
const SHELL = ["/", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/logo/mark.svg"];
const NAV_TIMEOUT_MS = 3500;

const isTile = (url) => url.hostname === "server.arcgisonline.com" && url.pathname.includes("/tile/");
const isStatic = (url) => url.origin === location.origin && /^\/(_next\/static|icons|art|logo)\//.test(url.pathname);

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== TILES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Cache-first: answer from `cacheName`, else fetch and keep a copy. */
async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

/** Network-first for pages, but give up on a weak signal and use the saved shell. */
async function page(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await Promise.race([fetch(req), new Promise((_, no) => setTimeout(() => no(new Error("slow")), NAV_TIMEOUT_MS))]);
    if (res.ok) cache.put("/", res.clone());
    return res;
  } catch {
    return (await cache.match("/")) || fetch(req);
  }
}

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (isTile(url)) return e.respondWith(cacheFirst(e.request, TILES));
  if (url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (isStatic(url)) return e.respondWith(cacheFirst(e.request, CACHE));
  if (e.request.mode === "navigate") return e.respondWith(page(e.request));
});

/** Keep the tile cache bounded: drop the oldest entries first. */
async function trimTiles() {
  const cache = await caches.open(TILES);
  const keys = await cache.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_TILES))) await cache.delete(k);
}

/** Download a list of URLs into the right cache, a few at a time, skipping what we already have. */
async function prefetch(urls) {
  let added = 0;
  const queue = [...new Set(urls)];
  const worker = async () => {
    for (let u = queue.shift(); u; u = queue.shift()) {
      try {
        const url = new URL(u, location.origin);
        const cache = await caches.open(isTile(url) ? TILES : CACHE);
        if (await cache.match(url.href)) continue;
        const res = await fetch(url.href, isTile(url) ? { mode: "cors" } : undefined);
        if (res.ok) {
          await cache.put(url.href, res);
          added++;
        }
      } catch {}
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  await trimTiles();
  return added;
}

// The app asks us to get today's plan ready for no signal: { type: "prefetch", urls }
self.addEventListener("message", (e) => {
  if (e.data?.type !== "prefetch" || !Array.isArray(e.data.urls)) return;
  const reply = e.ports?.[0];
  e.waitUntil(prefetch(e.data.urls).then((added) => reply?.postMessage({ added, total: e.data.urls.length })));
});

// Tapping a "Get off here" notification brings the app forward
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => "focus" in c);
      return open ? open.focus() : self.clients.openWindow("/");
    }),
  );
});
