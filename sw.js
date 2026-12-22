const CACHE = "tarifas-manizales-v1";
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
    })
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

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
