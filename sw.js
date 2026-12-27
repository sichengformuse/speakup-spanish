var VERSION="sonoro-es-v10";
self.addEventListener("install",function(e){self.skipWaiting()});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(ks){
 return Promise.all(ks.map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener("fetch",function(e){var u=new URL(e.request.url);
 if(e.request.method!=="GET"||u.origin!==location.origin)return;
 /* network-first everything: never serve stale index/audio sprite against new offsets */
 e.respondWith(fetch(e.request).catch(function(){return caches.match(e.request)}));});
