// Pages always come from the network, so a deploy shows up the next time the
// app opens and nobody gets stuck on an old version. Without a connection they
// fall back to offline.html. Build files have a hash in their name and never
// change, so they are kept on the phone.
const PAGES = "nomadx-pages-v1"; // bump when offline.html changes
const ASSETS = "nomadx-assets";
const OFFLINE = "/offline.html";

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(PAGES).then((c) => c.add(new Request(OFFLINE, { cache: "reload" }))));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== PAGES && k !== ASSETS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE)));
    return;
  }
  const url = new URL(request.url);
  if (request.method === "GET" && url.origin === self.location.origin && url.pathname.startsWith("/assets/")) {
    event.respondWith(asset(event));
  }
});

async function asset(event) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(event.request);
  if (hit) return hit;
  const res = await fetch(event.request);
  // The host answers a missing file with index.html; never keep that as a script.
  if (res.ok && !(res.headers.get("content-type") || "").includes("text/html")) {
    event.waitUntil(keep(cache, event.request, res.clone()).catch(() => {})); // storage full: just don't cache
  }
  return res;
}

async function keep(cache, request, res) {
  await cache.put(request, res);
  // ponytail: drops the oldest past 150 files (a few deploys' worth), not true least-recently-used.
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - 150)).map((k) => cache.delete(k)));
}
