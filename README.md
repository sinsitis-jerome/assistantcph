# Mon Assistant CPH

Application web installable (PWA) pour accompagner les conseillers prud'homaux dans leurs tâches : vacations et relevé RITA, planning des audiences, guides d'audience (BJ, BCO, référés), délibérés et rédactions, annuaire de section, statistiques, PCA météo, et, pour les présidences et l'administrateur, l'administration des sections et du conseil.

Publiée par GitHub Pages à deux adresses identiques :
- https://mon-assistant-cph.github.io/ — adresse donnée aux nouveaux utilisateurs (invitations, démonstration) ;
- https://sinsitis-jerome.github.io/assistantcph/ — adresse d'origine, **à ne jamais supprimer** : les appareils déjà installés, leurs notifications et l'application Android y restent attachés.

Chaque dépôt de fichiers ici est recopié automatiquement vers le dépôt `mon-assistant-cph/mon-assistant-cph.github.io` (`.github/workflows/miroir.yml`, secret `MIROIR_TOKEN`). Ne rien modifier directement dans ce second dépôt : il est écrasé à chaque recopie.

L'application est également disponible sur Android (TWA, voir `.well-known/assetlinks.json`).

Responsable : Jérôme Piquer — presidence.cph.beziers@gmail.com. Politique de confidentialité : `privacy-policy.html`.

## Contenu du dépôt

- `index.html` — l'application entière (interface, logique, chiffrement, pont vers Firebase).
- `sw.js` — service worker : installation, ouverture hors ligne, revérification de la page à chaque ouverture (copie gardée après 5 s sans réseau, bandeau « Nouvelle version disponible »), notifications.
- `manifest.json`, `icons/` — installation sur l'écran d'accueil.
- `fonts/` — polices Fraunces et JetBrains Mono (licence OFL), hébergées ici pour ne pas dépendre de Google Fonts.
- `images/filigrane.webp` — filigrane de l'écran d'accueil.
- `lib/firebase-12.18.0-ac.js` — logiciel Firebase (modules app, firestore et app-check, licence Apache 2.0), hébergé ici.
- `data/idcc.json` — table des conventions collectives (IDCC → section), chargée par l'outil « Identification IDCC/Section ».
- `privacy-policy.html` — politique de confidentialité (exigée aussi par le Play Store).
- `firestore.rules` — copie de référence des règles de sécurité publiées dans la console Firebase.
- `.well-known/assetlinks.json` — lien avec l'application Android.
- `.nojekyll` — empêche GitHub Pages de traiter le site avec Jekyll.

## Ce qui n'est pas ici

- Le **service de notifications** (Cloudflare Worker `cph-planning-notify` : changements de planning, alerte météo rouge) et les **tests automatiques** de l'application sont dans le dépôt privé `cph-push-worker`.
- Aucun secret : les clés (Worker, Météo-France, notifications) sont gardées par Cloudflare. Les données des sections sont chiffrées dans l'application avant d'être envoyées à Firebase (Google, serveurs en Belgique et aux Pays-Bas).

## Publier une nouvelle version

1. Sur GitHub, **Add file > Upload files**, glisser les fichiers modifiés (et les dossiers s'il y en a), puis **Commit changes**.
2. Les appareils récupèrent la nouvelle page à leur prochaine ouverture (ou via le bandeau « Nouvelle version disponible »).
3. Si `sw.js`, `manifest.json`, les icônes, les polices, le filigrane, le fichier Firebase ou la table IDCC changent, la valeur `CACHE_NAME` de `sw.js` doit changer aussi (c'est fait dans les fichiers livrés).
4. Si les règles Firestore changent : les publier dans la console Firebase (Firestore > Règles) **et** remplacer `firestore.rules` ici.
