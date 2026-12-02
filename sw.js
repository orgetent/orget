/* ORGET সার্ভিস ওয়ার্কার: অ্যাপের পাতা ফোনে রাখে, যাতে নেট ছাড়াও অ্যাপ খোলে।
   নেট থাকলে সবসময় সর্বশেষ পাতা আসে; নেট না থাকলে ফোনের কপি। ফায়ারবেসের ডাটা এখানে নেই (সেটা ফায়ারবেসের নিজের ক্যাশে)। */
const V = 'orget-shell-v1';
const SHELL = ['./', './index.html'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
const STATIC = ['www.gstatic.com', 'fonts.gstatic.com', 'fonts.googleapis.com'];
async function shellFallback(req) {
  const c = await caches.open(V);
  return (await c.match(req, { ignoreSearch: true })) || (await c.match('./index.html')) || (await c.match('./'));
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isPage = req.mode === 'navigate' || (url.origin === self.location.origin && (url.pathname.endsWith('/') || url.pathname.endsWith('.html')));
  if (isPage) {
    e.respondWith((async () => {
      try {
        const r = await fetch(req);
        if (r.ok) { const c = await caches.open(V); c.put('./index.html', r.clone()); }
        return r;
      } catch (x) {
        const hit = await shellFallback(req);
        return hit || Response.error();
      }
    })());
    return;
  }
  if (STATIC.includes(url.hostname)) {
    e.respondWith((async () => {
      const c = await caches.open(V), hit = await c.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok) c.put(req, r.clone());
      return r;
    })());
  }
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].focus() : self.clients.openWindow('./')));
});
