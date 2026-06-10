/* BIG TEAM Check-in — Service Worker
   Cachea la página para que abra sin conexión (crítico en Narvilinna).
   Las peticiones a Apps Script NO se cachean: siempre van a la red,
   y si falla, la app las encola en localStorage. */

var CACHE = 'bigteam-checkin-v1';
var SHELL = [
  './',
  './index.html'
];

self.addEventListener('install', function(e){
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL); }));
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== CACHE; })
                            .map(function(k){ return caches.delete(k); }));
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function(e){
  var url = e.request.url;

  // Nunca cachear el backend (Apps Script / googleusercontent).
  if(url.indexOf('script.google') !== -1 || url.indexOf('googleusercontent') !== -1){
    return; // deja que la app maneje la red y la cola offline
  }

  // Shell y fuentes: cache-first con respaldo de red.
  e.respondWith(
    caches.match(e.request).then(function(cached){
      return cached || fetch(e.request).then(function(res){
        if(e.request.method === 'GET' && res && res.status === 200){
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put(e.request, copy); });
        }
        return res;
      }).catch(function(){ return cached; });
    })
  );
});
