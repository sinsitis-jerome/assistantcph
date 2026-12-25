# CLAUDE.md — Mon Assistant CPH

Instructions pour Claude (ou tout autre assistant de développement) qui travaille sur ce dépôt.
Le contenu du dépôt et la publication sont décrits dans `README.md`.

**Ce dépôt est public.** N'écrire nulle part (code, commentaires, commits, ce fichier) un mot de passe, une phrase de passe, un code de section, un jeton, une clé secrète ou une donnée réelle de conseiller.

## Le projet en bref

Application web installable (PWA) destinée aux conseillers prud'homaux, aux présidences, aux greffiers et à l'administrateur. Elle est en service : une erreur publiée touche de vrais utilisateurs.

- Responsable : Jérôme Piquer. Il n'est pas développeur : lui parler en français, en termes simples.
- Interface, commentaires et messages de commit en français.

## Méthode de travail

1. **Un point à la fois.** S'il y a plusieurs points à traiter : exposer un seul point, poser les questions, attendre les réponses avant de modifier quoi que ce soit.
2. **Ne pas pousser sur GitHub.** Livrer les fichiers modifiés ; Jérôme les publie lui-même (Add file > Upload files). Préciser chaque fois quels fichiers déposer et dans quel dossier.
3. **Ne jamais supposer qu'un fichier livré est en ligne.** Partir de la version publiée (`git fetch`, `git log`) et vérifier que les livraisons précédentes y sont.
4. **Lire un fichier en entier avant de le réécrire** (`sw.js` contient aussi les notifications). Pour `index.html`, faire des modifications ciblées.
5. **Tester avant de livrer** et dire ce qui n'a pas pu être testé.
6. **Vérifier les textes de loi** dans leur version en vigueur avant de citer un article ou de fixer une durée, un seuil ou un délai. Ne pas citer de mémoire.

## Règles de conception

- L'administrateur a accès à tous les écrans.
- Les moyennes montrées à un conseiller ne comptent jamais les présidents (P) et vice-présidents (VP) de section : ils siègent beaucoup plus.
- La synchronisation de section est obligatoire.
- L'application doit s'afficher et rester utilisable sans réseau : Firebase est un service en plus, jamais une condition de fonctionnement.
- Jamais de rechargement automatique de la page (risque de perdre une saisie) : un bandeau le propose.
- Les données personnelles partagées sont chiffrées sur l'appareil avant tout envoi. Une clé dérivée ne sert qu'à un seul usage.
- Jours fériés : métropole seulement. Si l'application s'étend au-delà de Béziers, rappeler à Jérôme d'ajouter l'Alsace-Moselle et l'outre-mer.

## Structure de `index.html`

Toute l'application est dans ce fichier (environ 29 000 lignes), en JavaScript sans framework ni étape de construction :

1. `<style>` : variables de couleurs, puis styles. Prévoir le thème clair et le thème sombre.
2. Script principal, découpé en modules annoncés par un grand commentaire `/* ====…`. Chercher le titre du module (`grep`) plutôt que de lire tout le fichier. Il se termine par `render(navStack[navStack.length-1]);` puis `})();`.
3. `<script type="module">` : pont vers Firebase, exposé dans `window.__fbFirestore`.

Fonctions de base : `h()` crée un élément, `go()` et `goBack()` naviguent, `render()` affiche un écran, `openSheet()` ouvre un panneau, `toast()` affiche un message, `saveState()` enregistre.

Pièges connus :

- **Nouveau champ enregistré** : l'ajouter aussi dans `migrate()`, sinon il est perdu au rechargement.
- **Ordre d'exécution** : `migrate()` et `installDemoFirestore()` s'exécutent tôt. Une constante (`var`) définie plus bas y vaut encore `undefined`.
- **Fonctions non globales** : tout est dans une fonction fermée. Pour un test, injecter le nécessaire juste avant le `render(...)` final, dans une copie de travail.
- **Nom du CPH** : utiliser `cphLabel(state.profile)`, jamais la valeur brute (`__autre__` pour un CPH non listé).

## Quand on modifie…

| Modification | À faire aussi |
|---|---|
| `index.html` seul | Rien : `CACHE_NAME` ne change pas |
| `sw.js`, `manifest.json`, icônes, polices, filigrane, fichier Firebase, `idcc.json` | Augmenter `CACHE_NAME` dans `sw.js` |
| Fichier Firebase de `lib/` | Lui donner un nouveau nom ; corriger l'import dans `index.html` et la liste `CORE_ASSETS` de `sw.js` |
| Nouvelle collection ou nouveau champ Firestore | Adapter `firestore.rules` ; Jérôme doit aussi publier les règles dans la console Firebase, sinon les écritures sont refusées |
| Nouveau service externe ou nouvelle donnée partagée | Mettre à jour `privacy-policy.html` |
| Comportement visible par l'utilisateur | Vérifier l'aide intégrée et le mode démonstration |

Fichiers réellement chargés : `idcc.json` **à la racine** et `lib/firebase-12.18.0-ac2.js`. `data/idcc.json` et `lib/firebase-12.18.0-ac.js` sont d'anciennes copies : ne pas les modifier en croyant modifier l'application.

## Tester

```bash
python3 -m http.server 8765
# puis ouvrir http://localhost:8765/?demo
```

- **Toujours tester avec `?demo`** : données fictives, base simulée sur l'appareil, aucune donnée réelle touchée. Rôles proposés : conseiller, présidence de section, présidence du conseil, greffier.
- L'espace administrateur n'existe pas en démonstration : le tester avec une base simulée (`window.__fbFirestore`), jamais sur la vraie base.
- Vérifier au minimum : téléphone (environ 412 px) et PC (1440 px), thèmes clair et sombre, rechargement de la page, aucune erreur dans la console.
- Les tests automatiques (Playwright) sont dans le dépôt privé `cph-push-worker`, dossier `tests-application/`.

## Ne pas toucher sans accord exprès

- L'adresse d'origine `https://sinsitis-jerome.github.io/assistantcph/` : appareils installés, notifications et application Android en dépendent.
- `.well-known/assetlinks.json` : lien avec l'application Android.
- `.github/workflows/miroir.yml`, et le dépôt `mon-assistant-cph.github.io`, écrasé à chaque recopie.
- `STORAGE_KEY` et les paramètres de chiffrement (textes `…-v1` des clés dérivées) : les changer rendrait illisibles les données existantes.

## Où trouver le reste

- **Service de notifications** (Cloudflare Worker) et tests : dépôt privé `cph-push-worker`. Déploiement par Jérôme, depuis son PC.
- **Notes de conception** (décisions, raisons, points en attente) : projet claude.ai « Mon Assistant CPH », dossier `claude/`. Les consulter avant de modifier un module, et y noter les nouvelles décisions.
