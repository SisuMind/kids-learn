const scope = self.registration.scope;
const prefix = 'kids-learn-shell:' + scope + ':';
const key = prefix + version;
const urls = new Set(files.map(name => new URL(name, scope).href));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(key).then(cache => cache.addAll([...urls])));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith(prefix) && k !== key).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});
self.addEventListener('message', event => {
  if (event.data === 'activate') event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const entry = scope + 'index.html';
  const path = url.origin + url.pathname;
  const target = req.mode === 'navigate' && (path === scope || path === entry) ? entry : req.url;
  if (!urls.has(target)) return;
  event.respondWith(caches.open(key).then(cache => cache.match(target)).then(hit => hit || fetch(req)));
});
