
const KEY='qf-hybrid-offline-v9', FILES=['./','./engine.js?v=6','./app.js?v=6','./manifest.webmanifest','./icon.png','./pipeline.js?v=9','./pipeline.css?v=9','./galaxy.js?v=9','./galaxy.css?v=9'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const c=await caches.open(KEY);
 for(const file of FILES){
   const url=new URL(file,self.registration.scope).href;
   const r=await fetch(url,{cache:'reload',credentials:'same-origin'});
   if(!r.ok || r.redirected || (file.includes('.js')&&!/javascript/.test(r.headers.get('Content-Type')||'')))throw Error('Missing asset '+file);
   await c.put(url,r);
 }
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await Promise.all((await caches.keys()).filter(k=>k.startsWith('qf-hybrid-offline-')&&k!==KEY).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);if(url.origin!==self.location.origin||event.request.method!=='GET')return;
 if(event.request.mode==='navigate'&&url.pathname===new URL(self.registration.scope).pathname){
   event.respondWith(caches.match(new URL('./',self.registration.scope).href).then(x=>x||fetch(event.request)));return;
 }
 if(FILES.some(file=>new URL(file,self.registration.scope).href===url.href))
   event.respondWith(caches.match(event.request).then(x=>x||fetch(event.request)));
});
