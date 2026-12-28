// Garde l'interface disponible hors connexion (réseau d'abord)
const CACHE = "meteo-v1";
const FICHIERS = ["./", "index.html", "meteo.css", "meteo.js", "manifest.json", "icon-192.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS))));
self.addEventListener("fetch", e => {
  if (new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
