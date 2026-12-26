// The page itself and the version check always come fresh. Everything else opens from the saved copy right away
// and is checked for a newer one in the background. Each version of the app asks for its own files (?v=).
const CACHE = "tdd-hub-2";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const file = url => url.split("?")[0];
async function save(req, res) {
  const cache = await caches.open(CACHE), copy = res.clone();
  // Only the newest version of each file is kept.
  for (const k of await cache.keys()) if (file(k.url) === file(req.url) && k.url !== req.url) await cache.delete(k);
  await cache.put(req, copy);
}
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || e.request.headers.has("range")) return;
  if (url.pathname.endsWith("/version.json")) return;
  const fresh = fetch(e.request.mode === "navigate" ? e.request.url : e.request, { cache: "no-cache" }).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(save(new Request(e.request.mode === "navigate" ? file(e.request.url) : e.request.url), copy)); }
    return res;
  });
  if (e.request.mode === "navigate") return e.respondWith(fresh.catch(() => caches.match(e.request, { ignoreSearch: true })));
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.match(e.request.url).then(kept => kept || fresh.catch(() => caches.match(e.request, { ignoreSearch: true }))));
});
// A notification sent by the server, shown even when the hub is closed.
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data.json(); } catch {}
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    // Already looking at the hub: it shows its own alerts. (Apple requires one for every push.)
    if (!/iPhone|iPad|Macintosh/.test(navigator.userAgent) && list.some(c => c.focused && c.visibilityState === "visible")) return;
    return self.registration.showNotification(d.title || "Team Defiant Decibels Hub", { body: d.body || "", tag: d.tag, icon: "icon-192.png", badge: "icon-192.png" });
  }));
});
// Tapping one brings the hub to the front, at what it was about.
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const go = e.notification.tag || "";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    if (!list.length) return self.clients.openWindow(`./?go=${encodeURIComponent(go)}`);
    list[0].postMessage({ go });
    return list[0].focus();
  }));
});
