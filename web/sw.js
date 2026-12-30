// Keeps Moonbook working without internet: every file of the app is cached on the
// first visit. A new version (new VERSION) replaces the old cache. Books are not
// here: they live in the browser's database (store.js), which this never touches.
const VERSION = "/*VERSION*/";
const FILES = /*FILES*/[];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  const range = /^bytes=(\d+)-(\d*)$/.exec(e.request.headers.get("Range") || "");
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => !hit ? fetch(e.request) : range ? piece(hit, range) : hit));
});
// Safari (iPhone) only plays a video that comes in the pieces it asks for.
async function piece(hit, [, a, b]) {
  const all = await hit.blob(), from = Number(a), to = b ? Math.min(Number(b), all.size - 1) : all.size - 1;
  if (from > to) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${all.size}` } });
  return new Response(all.slice(from, to + 1), { status: 206, headers: {
    "Content-Type": hit.headers.get("Content-Type") || "video/mp4", "Accept-Ranges": "bytes",
    "Content-Range": `bytes ${from}-${to}/${all.size}`, "Content-Length": String(to - from + 1) } });
}
