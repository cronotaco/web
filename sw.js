/* CronoTaco · funciona sin cobertura. Versión de caché: cámbiala al publicar. */
const V='ct-2026-12-14b';
const CORE=['./','index.html','motor.js?v=20261214','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png',
 'fonts/Inter-Regular.woff','fonts/Inter-SemiBold.woff','fonts/InterDisplay-Bold.woff','fonts/BarlowCondensed-Bold.woff2',
 'ayuda.html','calculadora-paralizacion.html','modelo-reclamacion-paralizacion.html','privacidad.html','condiciones.html','aviso-legal.html','404.html'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  if(u.origin!==location.origin)return; /* terceros (estadísticas, lector de albaranes) van directos */
  if(r.mode==='navigate'||r.destination==='document'){
    e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(V).then(c=>c.put(r,cp));return res})
      .catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('index.html'))));return;
  }
  e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res})));
});
