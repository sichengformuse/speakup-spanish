var VERSION="sonoro-es-v2";var SHELL=["./","./index.html"];
self.addEventListener("install",function(e){e.waitUntil(caches.open(VERSION).then(function(c){
 return Promise.all(SHELL.map(function(u){return c.add(u).catch(function(){})}))}).then(function(){return self.skipWaiting()}))});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(ks){
 return Promise.all(ks.filter(function(k){return k!==VERSION}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener("fetch",function(e){var u=new URL(e.request.url);
 if(e.request.method!=="GET"||u.origin!==location.origin)return;
 if(u.pathname.endsWith("/")||u.pathname.endsWith("index.html")){
  e.respondWith(fetch(e.request).then(function(r){var c=r.clone();caches.open(VERSION).then(function(x){x.put(e.request,c)});return r})
   .catch(function(){return caches.match(e.request)}));return}
 e.respondWith(caches.match(e.request).then(function(m){if(m)return m;
  return fetch(e.request).then(function(r){if(r.status===200){var c=r.clone();caches.open(VERSION).then(function(x){x.put(e.request,c)})}return r})}))});
