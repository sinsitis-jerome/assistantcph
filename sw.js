/* Service worker de Mon Assistant CPH.
   Rôle : rendre l'application installable sur l'écran d'accueil,
   permettre son ouverture hors ligne (page, icônes, polices) et afficher
   les notifications. Ne gère aucune donnée personnelle : la
   synchronisation (Firebase) et l'envoi des notifications (Worker) sont
   faits par la page elle-même, voir index.html.

   CACHE_NAME n'a besoin d'être incrémenté que si ce fichier, le
   manifeste, les icônes ou les polices changent : la page index.html est
   toujours redemandée au réseau quand l'appareil est en ligne. */
var CACHE_NAME = "cph-toolbox-v26";
var CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./fonts/fraunces-latin-opsz-normal.woff2",
  "./fonts/jetbrains-mono-latin-500-normal.woff2",
  "./fonts/jetbrains-mono-latin-600-normal.woff2"
];

self.addEventListener("install", function(event){
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache){
      return cache.addAll(CORE_ASSETS).catch(function(){ /* pas bloquant */ });
    })
  );
});

self.addEventListener("activate", function(event){
  event.waitUntil(
    caches.keys().then(function(names){
      return Promise.all(names.map(function(name){
        if(name !== CACHE_NAME) return caches.delete(name);
      }));
    }).then(function(){ return self.clients.claim(); })
  );
});

/* Page principale (navigation) : on tente d'abord le réseau pour que les
   testeurs récupèrent toujours la dernière version quand ils sont en
   ligne, avec repli sur le cache si le réseau échoue (hors-ligne). Le
   reste (polices, icônes...) : cache d'abord, réseau en repli. */
self.addEventListener("fetch", function(event){
  var req = event.request;
  if(req.method !== "GET") return;

  if(req.mode === "navigate"){
    event.respondWith(
      /* cache:"no-store" force un vrai aller-retour réseau (contourne le
         cache HTTP du navigateur, pas seulement le Cache Storage), pour
         que la dernière version publiée soit toujours servie quand
         l'appareil est en ligne. */
      fetch(req, { cache: "no-store" }).then(function(res){
        var copy = res.clone();
        caches.open(CACHE_NAME).then(function(cache){ cache.put("./index.html", copy); });
        return res;
      }).catch(function(){
        return caches.match("./index.html");
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(function(cached){
      if(cached) return cached;
      return fetch(req).then(function(res){
        if(res && res.status === 200 && res.type === "basic"){
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function(cache){ cache.put(req, copy); });
        }
        return res;
      }).catch(function(){ return cached; });
    })
  );
});

/* Notifications de changement de planning (décembre 2026) — voir
   index.html, module NOTIFICATIONS DE CHANGEMENT DE PLANNING, et le
   service externe cph-push-worker/ qui envoie ces notifications. Ce
   gestionnaire n'a aucune décision à prendre : le service externe a déjà
   choisi le titre, le texte, l'étiquette de regroupement (tag — permet
   de remplacer une notification obsolète par une plus récente plutôt que
   d'empiler les deux) et l'URL à ouvrir ; il ne reste qu'à les afficher.
   N'ajoute AUCUNE donnée personnelle ni dépendance au cache ci-dessus :
   module entièrement indépendant du reste de ce fichier. */
self.addEventListener("push", function(event){
  var data = {};
  try{ data = event.data ? event.data.json() : {}; }catch(e){ /* payload illisible, notification générique */ }
  var title = data.title || "Mon Assistant CPH";
  var options = {
    body: data.body || "",
    tag: data.tag || "cph-toolbox",
    icon: "./icons/icon-192.png",
    badge: "./icons/icon-192.png",
    data: { url: data.url || "./" }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

/* Un clic sur la notification ramène au premier plan un onglet déjà
   ouvert de l'application s'il y en a un, plutôt que d'en ouvrir un
   nouveau systématiquement — cohérent avec le comportement d'une PWA
   installée. */
self.addEventListener("notificationclick", function(event){
  event.notification.close();
  var url = (event.notification.data && event.notification.data.url) || "./";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function(list){
      for(var i=0; i<list.length; i++){
        if("focus" in list[i]) return list[i].focus();
      }
      if(self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});
