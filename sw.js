/* Service worker : l'application fonctionne hors ligne.
   Réseau d'abord (pour toujours avoir la dernière version), cache en secours. */
const CACHE = 'ilot-v19';
const FILES = ['./', './index.html', './manifest.json', './icon.svg', './config.js', './i18n.js', './repas.js', './suivi.js', './rapport.js', './cloud.js', './demo.js', './vendor/supabase.js', './icon-192.png', './badge-96.png'];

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
  // La vidéo est lue en streaming par le navigateur, sans passer par le cache
  if (req.headers.has('range') || /\.mp4$/.test(new URL(req.url).pathname)) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
// Notification envoyée par le serveur (fonctionne téléphone verrouillé, application fermée)
const ICON = { icon: 'icon-192.png', badge: 'badge-96.png' };
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  const opts = {
    ...ICON, body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag, requireInteraction: true,
    vibrate: [300, 150, 300], data: { action: d.action || '', token: d.token || '', api: d.api || '', lang: d.lang || 'fr' },
  };
  // Boutons « C'est fait » / « Dans 15 min » (Android et montres connectées)
  if (d.token && d.api && Array.isArray(d.actions)) opts.actions = d.actions.slice(0, 2);
  e.waitUntil(self.registration.showNotification(d.title || 'Îlot', opts));
});

function openApp(action){
  const url = './index.html' + (action ? '#' + action : '');
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) { c.navigate(url); return c.focus(); } }
    return self.clients.openWindow(url);
  });
}

// Bouton touché sans ouvrir l'application : on prévient le serveur, puis on confirme par une notification
async function quickAction(act, data){
  const kind = data.action;
  let r;
  try {
    const res = await fetch(data.api, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ token: data.token, action: act }) });
    r = await res.json();
  } catch {
    r = data.lang === 'ary'
      ? { title: 'ما كاينش الأنترنيت', message: kind === 'ins' ? 'ما تسجل والو. ضغطو هنا باش تسجلو الإبرة.' : 'ضغطو هنا باش تحلّو Îlot.', open: true }
      : { title: 'Pas de connexion internet', message: kind === 'ins' ? 'Rien n\'a été enregistré. Touchez ici pour noter l\'injection.' : 'Touchez ici pour ouvrir Îlot.', open: true };
  }
  const notifyClients = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(list => list.forEach(c => c.postMessage({ type: 'ilot-refresh' })));
  await notifyClients();
  if (!r || !r.title) return;
  await self.registration.showNotification(r.title, {
    ...ICON, body: r.message || '', tag: 'ilot-confirmation', renotify: true, silent: !!r.quiet,
    data: { action: r.open ? kind : '' },
  });
}

self.addEventListener('notificationclick', e => {
  const n = e.notification, data = n.data || {};
  n.close();
  if ((e.action === 'done' || e.action === 'snooze') && data.token && data.api) {
    e.waitUntil(quickAction(e.action, data));
    return;
  }
  e.waitUntil(openApp(e.action === 'gly' ? 'gly' : data.action));
});
