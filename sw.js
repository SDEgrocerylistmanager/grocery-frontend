// Service worker: lets the app be installed and opened without a connection.
// It handles only this site's own files (the app shell); calls to the
// orchestrator and the CDN are left to the browser.
// Change CACHE when the list of files changes, so old copies are dropped.

const CACHE = 'grocery-shell-v1';

const SHELL = [
    './',
    'index.html',
    'manifest.webmanifest',
    'favicon.ico',
    'css/style.css',
    'js/api.js',
    'js/auth.js',
    'js/config.js',
    'js/dialog.js',
    'js/lists.js',
    'js/main.js',
    'js/pwa.js',
    'js/settings.js',
    'js/telegramLink.js',
    'js/ui.js',
    'icons/icon-192.png',
    'icons/favicon-32.png',
];

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
    // The new version takes over without waiting for every tab to close
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const names = await caches.keys();
        await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)));
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);
    if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
    event.respondWith(handleFetch(event.request));
});

// Answers a request for one of the site's own files.
// `caches.match(request)` finds the stored copy, `fetch(request)` asks the
// server, `caches.open(CACHE)` + `cache.put(request, response.clone())`
// stores a fresh copy.
//
// TODO: choose the strategy. Until then every request goes to the network,
// so the app works and can be installed, but does not open offline.
async function handleFetch(request) {
    return fetch(request);
}
