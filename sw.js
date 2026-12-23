/* Service worker de Mon Assistant CPH.
   Rôle : rendre l'application installable sur l'écran d'accueil,
   permettre son ouverture hors ligne (page, icônes, polices, filigrane,
   logiciel Firebase) et afficher les notifications. Ne gère aucune
   donnée personnelle : la synchronisation (Firebase) et l'envoi des
   notifications (Worker) sont faits par la page elle-même, voir
   index.html.

   CACHE_NAME n'a besoin d'être incrémenté que si ce fichier, le
   manifeste, les icônes, les polices, le filigrane, le logiciel
   Firebase ou la table IDCC (data/idcc.json) changent : la page index.html est toujours revérifiée auprès
   du réseau quand l'appareil est en ligne. */
var CACHE_NAME = "cph-toolbox-v31";
var INDEX_KEY = "./index.html";
var CORE_ASSETS = [
  "./index.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./fonts/fraunces-latin-opsz-normal.woff2",
  "./fonts/jetbrains-mono-latin-500-normal.woff2",
  "./fonts/jetbrains-mono-latin-600-normal.woff2",
  "./images/filigrane.webp",
  "./lib/firebase-12.18.0-ac2.js",
  "./data/idcc.json"
];

/* OUVERTURE PLUS RAPIDE (décembre 2026, point 4 du contrôle complet) :
   - la page est revérifiée (« no-cache ») au lieu d'être retéléchargée
     à chaque ouverture (« no-store ») : si elle n'a pas changé, le
     serveur répond « inchangée » en quelques octets ;
   - si le réseau ne répond pas en NAV_TIMEOUT_MS (5 s, choix de
     l'utilisateur), la copie gardée s'ouvre ; quand le réseau finit par
     répondre et que la version publiée est différente, elle est gardée
     pour la fois suivante et la page affiche « Nouvelle version
     disponible — Recharger » (choix b de l'utilisateur, jamais de
     rechargement automatique pour ne pas perdre une saisie). */
var NAV_TIMEOUT_MS = 5000;
var updatePending = false;

self.addEventListener("install", function(event){
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache){
      /* Un fichier à la fois : un fichier absent ne doit pas empêcher de
         garder les autres (cache.addAll est tout ou rien). « no-cache » :
         jamais une copie périmée du cache du navigateur. */
      return Promise.all(CORE_ASSETS.map(function(url){
        return cache.add(new Request(url, { cache: "no-cache" })).catch(function(){ /* pas bloquant */ });
      }));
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

/* La page de l'application elle-même (racine ou index.html, avec ou sans
   paramètres). Les autres pages du site (politique de confidentialité…)
   ne doivent JAMAIS être rangées à la place de index.html : sinon
   l'application ouverte hors ligne afficherait cette autre page. */
function isAppPage(url){
  try{
    var scope = new URL(self.registration.scope);
    var u = new URL(url);
    if(u.origin !== scope.origin) return false;
    return u.pathname === scope.pathname || u.pathname === scope.pathname + "index.html";
  }catch(e){ return false; }
}

function sameVersion(a, b){
  var ea = a.headers.get("ETag"), eb = b.headers.get("ETag");
  if(ea && eb) return Promise.resolve(ea === eb);
  return Promise.all([a.clone().text(), b.clone().text()]).then(function(t){ return t[0] === t[1]; });
}

function notifyNewVersion(){
  updatePending = true;
  return self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function(list){
    list.forEach(function(client){ client.postMessage({ type: "cph-new-version" }); });
  });
}

function serveAppPage(event){
  updatePending = false;
  return caches.open(CACHE_NAME).then(function(cache){
    return cache.match(INDEX_KEY).then(function(cached){
      var network = fetch(event.request, { cache: "no-cache" }).then(function(res){
        if(res && res.ok && res.type === "basic"){
          var copy = res.clone();
          event.waitUntil(cache.put(INDEX_KEY, copy).catch(function(){}));
        }
        return res;
      });

      /* Première ouverture (rien de gardé) : on attend le réseau, quel
         que soit le temps qu'il met. */
      if(!cached) return network;

      var cachedForCompare = cached.clone();
      var timedOut = false;
      var timer = new Promise(function(resolve){
        setTimeout(function(){ timedOut = true; resolve(null); }, NAV_TIMEOUT_MS);
      });
      return Promise.race([network.catch(function(){ return null; }), timer]).then(function(res){
        /* Réponse du réseau à temps — sauf une erreur du serveur (404,
           503…) : la copie gardée vaut mieux qu'une page d'erreur. */
        if(res && !(res.type === "basic" && !res.ok)) return res;
        if(timedOut){
          event.waitUntil(network.then(function(fresh){
            if(!fresh || !fresh.ok || fresh.type !== "basic") return;
            return sameVersion(cachedForCompare, fresh).then(function(same){
              if(!same) return notifyNewVersion();
            });
          }).catch(function(){}));
        }
        return cached;
      });
    });
  });
}

/* Le reste (polices, icônes, filigrane, Firebase…) : cache d'abord,
   réseau en repli. */
self.addEventListener("fetch", function(event){
  var req = event.request;
  if(req.method !== "GET") return;

  if(req.mode === "navigate"){
    if(isAppPage(req.url)){
      event.respondWith(serveAppPage(event));
    } else {
      event.respondWith(
        fetch(req).then(function(res){
          if(res && res.ok && res.type === "basic"){
            var copy = res.clone();
            event.waitUntil(caches.open(CACHE_NAME).then(function(cache){ return cache.put(req, copy); }).catch(function(){}));
          }
          return res;
        }).catch(function(){
          return caches.match(req).then(function(cached){ return cached || caches.match(INDEX_KEY); });
        })
      );
    }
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

/* La page demande au démarrage si une nouvelle version a été repérée
   pendant qu'elle s'ouvrait (le message envoyé par notifyNewVersion
   peut arriver avant qu'elle écoute). */
self.addEventListener("message", function(event){
  if(event.data && event.data.type === "cph-check-version" && updatePending && event.source){
    event.source.postMessage({ type: "cph-new-version" });
  }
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
