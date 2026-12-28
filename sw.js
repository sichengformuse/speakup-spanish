/* phoneme-es */
/* Sonoro ES service worker.
   - Page: network-first, cached shell fallback (offline works).
   - Sprites/icon/manifest: cache-first runtime (versioned ?v= on sprites;
     bump VERSION + sprite ?v= together when offsets change).
   - Only ever deletes its OWN sonoro-es-* caches: Cache Storage is
     origin-wide and Sonoro EN shares this github.io origin. */
var VERSION = "sonoro-es-v36";
var SHELL = ["./", "./index.html", "manifest.webmanifest", "assets/icon-192.png", "firebase-config.js"];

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
        return k.indexOf("sonoro-es-") === 0 && k !== VERSION;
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
  var isCode = /\/(firebase-config\.js|manifest\.webmanifest)$/.test(url.pathname);
  if (isPage || isCode) {
    e.respondWith(
      fetch(req).then(function (res) {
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
      return c.match(req).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && res.status === 200) {
            var copy = res.clone();
            e.waitUntil(c.put(req, copy));
          }
          return res;
        });
      });
    })
  );
});
