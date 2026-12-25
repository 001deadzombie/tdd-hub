// Always fetch the newest files; use the saved copy only when offline.
const CACHE = "tdd-hub";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request.url.split("?")[0], copy))); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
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
