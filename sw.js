const CACHE = "tarifas-manizales-v7";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.json",
  "./icon.svg",
  "./data/tariffs.json",
  "./data/review-candidates.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      await cache.addAll(ASSETS);
      const response = await fetch("./data/tariffs.json");
      const data = await response.clone().json();
      const tableUrls = data.tariffs.map((table) =>
        `./tables/${encodeURIComponent(table.package)}/${encodeURIComponent(table.sourceImage)}`
      );
      await cache.addAll([...new Set(tableUrls)]);
    }).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const request = event.request;
  const isNavigation = request.mode === "navigate";
  const isAppShell = /\/(app\.js|styles\.css|index\.html|manifest\.json)$/.test(new URL(request.url).pathname);

  if (isNavigation || isAppShell) {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          const cache = await caches.open(CACHE);
          cache.put(request, response.clone());
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match("./index.html")))
    );
    return;
  }

  event.respondWith(caches.match(request).then((cached) => cached || fetch(request)));
});
