// Offline support. App files are fetched fresh when the server is reachable
// and served from the cache when it is not. Bundled libraries in /vendor/
// (Pyodide, fonts) are cached the first time something uses them, then served
// from the cache. The workspace API is never cached: files always come from
// the server, and unsaved work lives in IndexedDB drafts instead.
//
// Service workers only run on https:// or localhost, so an iPad reaching the
// server over plain http on the LAN gets the home-screen app without offline use.

const APP = 'fieldwork-app-v1';
const VENDOR = 'fieldwork-vendor-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(names =>
        Promise.all(names.filter(n => ![APP, VENDOR].includes(n)).map(n => caches.delete(n))),
      )
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request) {
  const cache = await caches.open(APP);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    throw error;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(VENDOR);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  event.respondWith(
    url.pathname.startsWith('/vendor/') ? cacheFirst(request) : networkFirst(request),
  );
});
