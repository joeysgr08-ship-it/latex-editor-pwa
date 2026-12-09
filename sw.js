const CACHE = 'latex-editor-offline-v4';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './mathjax-assets.json',
  './tex-engine-assets.json',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

async function readAssetList(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load offline asset list: ${path}`);
  return response.json();
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL);
    const [mathAssets, texAssets] = await Promise.all([
      readAssetList('./mathjax-assets.json'),
      readAssetList('./tex-engine-assets.json')
    ]);
    await cache.addAll([...mathAssets, ...texAssets]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('latex-editor-offline-') && key !== CACHE).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(async response => {
      if (response.ok) await caches.open(CACHE).then(cache => cache.put(request, response.clone()));
      return response;
    }).catch(async () => (await caches.match(request)) || caches.match('./index.html')));
    return;
  }

  event.respondWith(caches.match(request).then(async cached => {
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) await caches.open(CACHE).then(cache => cache.put(request, response.clone()));
    return response;
  }));
});
