// Offline play: every game file is kept after the first visit. A new version gets its own store and removes the old one.
const STORE = "aether-rush-1.1.0-af102efce9d4b4785ce56814a96dde18.data.unityweb";
const FILES = ["./", "index.html", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png",
  "Build/1e688d43471620328f6b97f26b0c27af.loader.js", "Build/3b576513ec6ae3703aa4f61ca6a7c57e.framework.js.unityweb", "Build/af102efce9d4b4785ce56814a96dde18.data.unityweb", "Build/b82f06b75f7850a8c78d8c9315523ff3.wasm.unityweb"];
self.addEventListener("install", e => e.waitUntil(caches.open(STORE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(n => n.startsWith("aether-rush-") && n !== STORE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (e.request.mode === "navigate") { // newest page first, the kept one without internet
    e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(STORE).then(c => c.put("index.html", copy)); return r; }).catch(() => caches.match("index.html")));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(STORE).then(c => c.put(e.request, copy)); }
    return r;
  })));
});
