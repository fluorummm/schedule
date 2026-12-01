const C = 'sched-v26';
const F = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', 'nopar.jpg', 'nopar-dark.jpg', 'bg-phone.jpg', 'bg-pc.jpg', 'sleep.gif', 'pal.gif', 'pal.png', 'data/schedule.js', 'data/schedule.json'];

const put = (req, res) => { if (res && res.ok) caches.open(C).then(c => c.put(req, res)).catch(() => {}) };

self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => Promise.all(F.map(f => c.add(f).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== C).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Страница: сначала интернет, офлайн — из кэша.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req, { cache: 'no-cache' }).then(r => { put(req, r.clone()); return r })
        .catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
    );
    return;
  }

  // Расписание: свежая версия из сети, при отсутствии сети — из кэша.
  if (url.pathname.endsWith('/data/schedule.json') || url.pathname.endsWith('/data/schedule.js')) {
    const isJs = url.pathname.endsWith('.js');
    const fallback = isJs
      ? 'window.SCHEDULE_BASELINE = { lessons: [] };'
      : '{"lessons":[]}';
    e.respondWith(
      fetch(req, { cache: 'no-cache' }).then(r => { put(req, r.clone()); return r })
        .catch(() => caches.match(req).then(r => r || new Response(fallback, { headers: { 'Content-Type': isJs ? 'text/javascript' : 'application/json' } })))
    );
    return;
  }

  // Иконки и прочие файлы: из кэша, с обновлением в фоне.
  e.respondWith(
    caches.match(req).then(r => {
      const net = fetch(req).then(x => { put(req, x.clone()); return x }).catch(() => r);
      return r || net;
    })
  );
});
