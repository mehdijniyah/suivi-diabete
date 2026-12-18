/* Service worker : l'application fonctionne hors ligne.
   Réseau d'abord (pour toujours avoir la dernière version), cache en secours. */
const CACHE = 'suivi-diabete-v5';
const FILES = ['./', './index.html', './manifest.json', './icon.svg', './config.js', './cloud.js', './demo.js', './vendor/supabase.js', './icon-192.png', './badge-96.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const req = e.request;
  // On ne touche qu'aux fichiers de l'application (pas aux appels Supabase)
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
// Notification envoyée par le serveur (fonctionne téléphone verrouillé, application fermée)
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Mon Suivi Diabète', {
    body: d.body || '', icon: 'icon-192.png', badge: 'badge-96.png', tag: d.tag || undefined,
    renotify: !!d.tag, requireInteraction: true, vibrate: [300, 150, 300], data: { action: d.action || '' },
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const action = e.notification.data && e.notification.data.action;
  const url = './index.html' + (action ? '#' + action : '');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) { c.navigate(url); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
