/* privacy-names-v1 */
/* phoneme-es */
/* Sonoro ES service worker.
   - Page: network-first, cached shell fallback (offline works).
   - Sprites/icon/manifest: cache-first runtime (versioned ?v= on sprites;
     bump VERSION + sprite ?v= together when offsets change).
   - Only ever deletes its OWN sonoro-es-* caches: Cache Storage is
     origin-wide and Sonoro EN shares this github.io origin. */
var VERSION = "sonoro-es-v105" /* sonoro-score-aggregation-v1 */ /* sonoro-canora-fp32-v1 */ /* sonoro-npc-bubble-flex-v1 */; /* sonoro-herramienta-g2p-v1 */ /* sonoro-longword-wpm-seo-v1 */ /* sonoro-scene-text-only-v1 */ /* sonoro-allophone-shortword-v1 */ /* sonoro-es-full-audit-2026-12-30 */ /* sonoro-g2p-class-v1 */ /* live-ai-es */
var SHELL = ["./", "./index.html", "manifest.webmanifest", "assets/icon-192.png",
  "assets/icon-512.png", "firebase-config.js"];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) {
      return Promise.all(SHELL.map(function (u) {
        return c.add(u).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        /* es-audit2-fix: only old shell versions; sonoro-es-neural-v1
           (cached neural audio) was wiped on every bump. */
        return /^sonoro-es-v\d+$/.test(k) && k !== VERSION;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  var isPage = req.mode === "navigate"
    || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html");
  /* engine-es.js is unversioned: cache-first would pin a stale engine
     forever, so treat it like code (network-first, cache fallback) */
  var isCode = /\/(firebase-config\.js|manifest\.webmanifest|engine-es\.js)$/.test(url.pathname);
  if (isPage || isCode) {
    e.respondWith(
      fetch(req).then(function (res) {
        if (isPage && res && !res.ok) {
          return caches.open(VERSION).then(function (c) {
            return c.match("./index.html", { ignoreSearch: true });
          }).then(function (hit) { return hit || res; });
        }
        if (res && res.status === 200) {
          var copy = res.clone();
          e.waitUntil(caches.open(VERSION).then(function (c) {
            return c.put(isPage ? "./index.html" : req, copy);
          }));
        }
        return res;
      }).catch(function () {
        return caches.open(VERSION).then(function (c) {
          return isPage ? c.match("./index.html", { ignoreSearch: true }) : c.match(req);
        });
      })
    );
    return;
  }

  /* Assets: cache-first within own cache only; 200s stored (range/206
     audio responses pass through uncached). */
  e.respondWith(
    caches.open(VERSION).then(function (c) {
      return c.match(req, { ignoreSearch: false }).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && res.status === 200) {
            var copy = res.clone();
            e.waitUntil(c.put(req, copy).catch(function () {}));
          } else if (res && res.status === 206) {
            /* audit-fix: media elements fetch sprites with Range, so the
               206 was never cached and offline audio always failed even
               after playing online. Populate the cache with the full
               file in the background; the range reply is untouched. */
            e.waitUntil(fetch(url.href).then(function (full) {
              if (full && full.status === 200) return c.put(req, full);
            }).catch(function () {}));
          }
          return res;
        }).catch(function () {
          return c.match(req).then(function (hit2) {
            return hit2 || new Response("", { status: 504, statusText: "offline" });
          });
        });
      });
    })
  );
});

/* sonoro-es-word-detail-v1 */

/* sonoro-web-push-v1 */
self.addEventListener("push",function(e){
  var d={title:"Sonoro",body:"Time to practise 🌱 练习时间到啦",url:"./"};
  try{if(e.data)d=Object.assign(d,e.data.json())}catch(err){try{d.body=e.data.text()}catch(e2){}}
  e.waitUntil(self.registration.showNotification(d.title,{body:d.body,icon:"assets/icon-192.png",badge:"assets/icon-192.png",tag:"sonoro-reminder",renotify:true,data:{url:d.url||"./"}}));
});
self.addEventListener("notificationclick",function(e){
  e.notification.close();
  var url=(e.notification.data&&e.notification.data.url)||"./";
  e.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(function(cs){
    for(var i=0;i<cs.length;i++){if("focus" in cs[i])return cs[i].focus()}
    return clients.openWindow(url);
  }));
});
self.addEventListener("pushsubscriptionchange",function(e){
  e.waitUntil(self.registration.pushManager.subscribe(e.oldSubscription?{userVisibleOnly:true,applicationServerKey:e.oldSubscription.options.applicationServerKey}:{userVisibleOnly:true}).then(function(sub){
    return fetch("https://sonoro-ai.sichengformuse.workers.dev/push/subscribe",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({subscription:sub.toJSON(),timezone:"Asia/Singapore",reminderTime:"19:00"})});
  }).catch(function(){}));
});
/* sonoro-es-flashcards-selected-fix */

/* sonoro-es-rutas-v1 */

/* sonoro-es-sample-audio-v1 */

/* sonoro-email-reminders-v1 sonoro-free-launch-v1 */
