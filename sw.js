// sw.js — written by scripts/make-page.mjs. The tank works with no network after the first visit: the page and its
// faces are cached on install, the downloads when first asked for. Nothing is ever sent anywhere.
const CACHE = 'morpholab-b2f1a72cf9e5c6d9';
const SHELL = ["./","index.html","manifest.webmanifest","icon.svg","vendor/fonts/fraunces/files/fraunces-latin-full-italic.woff2","vendor/fonts/fraunces/files/fraunces-latin-full-normal.woff2","vendor/fonts/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2","vendor/fonts/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2"];
const LATER = ["docs/white-paper.pdf","docs/white-paper.md","docs/brochure.pdf","docs/blueprint.pdf","PREREG.md","SEAL.json","data/run.json","data/gates.json","data/science.json"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).then(() => Promise.allSettled(LATER.map((u) => c.add(u))))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return res; }).catch(() => caches.match('index.html'))));
});
