const C='kalari-v1';
const CORE=['./','index.html','styles.css','data.js','app.js','form.js','manifest.webmanifest','fonts/barlow-condensed-latin-800-normal.woff2','fonts/barlow-condensed-latin-700-normal.woff2','fonts/inter-latin-400-normal.woff2','fonts/inter-latin-600-normal.woff2'];
self.addEventListener('install',e=>{self.skipWaiting(); e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)));});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
/* network first so updates show up, cache when offline */
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin) return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone(); caches.open(C).then(c=>c.put(e.request,copy));} return r;}).catch(()=>caches.match(e.request)));
});
