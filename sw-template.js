// BUILD_DATA
'use strict';

const scope = self.registration.scope;
const prefix = `open-foto-touch:${scope}:`;
const cacheName = prefix + RELEASE;
const files = new Map(INVENTORY.map(([name, digest]) => [new URL(name, scope).href, digest]));
const home = new URL('index.html', scope).href;

async function download(url, digest) {
  const requestURL = new URL(url);
  requestURL.searchParams.set('release', RELEASE);
  const response = await fetch(requestURL, { cache: 'reload', redirect: 'error' });
  if (!response.ok) throw new Error(`Unable to download ${url}`);
  const bytes = await response.clone().arrayBuffer();
  const actual = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
    .map(byte => byte.toString(16).padStart(2, '0')).join('');
  if (actual !== digest) throw new Error(`Incomplete release: ${url}`);
  return response;
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    // A failed or mixed deployment must never replace a working offline copy.
    const responses = await Promise.all([...files].map(async ([url, digest]) => [url, await download(url, digest)]));
    const cache = await caches.open(cacheName);
    try {
      for (const [url, response] of responses) await cache.put(url, response);
    } catch (error) {
      await caches.delete(cacheName);
      throw error;
    }
    // Let existing editing windows finish. Updates need the user's consent.
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Cache names include this app's scope, protecting the other GitHub Pages apps.
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (event.data === 'activate-update') event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (!url.href.startsWith(scope)) return;
  url.search = '';
  url.hash = '';
  const key = url.href === scope && event.request.mode === 'navigate' ? home : url.href;
  const digest = files.get(key);
  // Cache only the known app files. Photos, exports, recipes and other apps are excluded.
  if (!digest) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(key);
    if (cached) return cached;
    const response = await download(key, digest);
    await cache.put(key, response.clone());
    return response;
  })());
});
