// Keeps the game playable offline. Bump VERSION after changing any file.
const VERSION = 'shield-run-7';
const FILES = ['./', 'index.html', 'live.html', 'style.css', 'game.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'voice.mp3', 'voice.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== self.location.origin) return;   // price lookups in stream mode go straight out
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request)));
});
