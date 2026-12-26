const cacheName='paceloop-1'
const files=['./','./index.html','./style.css','./app.js','./core.js','./cues.js','./icons.js','./guides.js','./barlow.woff2','./brand.woff2','./icon-180.png','./icon-192.png','./icon-512.png','./manifest.webmanifest']
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||!files.some(f=>new URL(f,self.registration.scope).href===event.request.url))return
  event.respondWith(fetch(event.request).then(async r=>{
    if(r.ok)await (await caches.open(cacheName)).put(event.request,r.clone())
    return r
  }).catch(()=>caches.match(event.request)))
})
