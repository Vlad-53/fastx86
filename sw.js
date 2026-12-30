const CACHE = "fastx86-v6";
const CORE = [
  "./", "./index.html", "./styles.css", "./app.js", "./boot.img?v=2", "./favicon.svg",
  "./vendor/v86/libv86.js", "./vendor/v86/v86.wasm",
  "./vendor/v86/seabios.bin", "./vendor/v86/vgabios.bin"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CORE)));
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
    caches.match(event.request).then((cached) => cached || fetch(event.request).catch(() => caches.match("./index.html")))
  );
});
