const C='manifesta-v5',F=['./','index.html','app.html','convites.js','estudos.js','push.js','manifest.json','icon.svg','icon-192.png','icon-512.png','icon-maskable-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.all(F.map(f=>c.add(f).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(C).then(c=>c.put(r,cp));return res}).catch(()=>caches.match(r).then(m=>m||caches.match('app.html'))))});

self.addEventListener('push',e=>{let n={};try{n=e.data.json()}catch(x){}
e.waitUntil(self.registration.showNotification(n.title||'Manifesta',{body:n.body||'',icon:'icon-192.png',badge:'icon-192.png',tag:n.tag||'manifesta',renotify:true}))});
self.addEventListener('notificationclick',e=>{e.notification.close();
e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>L.length?L[0].focus():self.clients.openWindow('app.html')))});
