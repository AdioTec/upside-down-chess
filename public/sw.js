// Minimal service worker so the site can be installed as an app.
// It deliberately caches nothing: every visit gets the latest version of the site.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', () => {})
