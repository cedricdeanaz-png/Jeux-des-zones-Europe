# Jeux des Zones Europe 2027

L'application des Jeux des Zones Europe AEFE-UNSS, du 24 au 28 mai 2027 à Cheile Grădiștei, en Roumanie.

Elle réunit au même endroit le programme, les épreuves, les délégations, les résultats, le classement, les annonces de l'organisation, le dossier administratif et l'espace de dépôt.

**Adresse :** https://cedricdeanaz-png.github.io/Jeux-des-zones-Europe/

## Ce que contient ce dépôt

| Fichier | À quoi il sert |
| --- | --- |
| `index.html` | Toute l'application : textes, images, styles et programme sont dans ce seul fichier. |
| `manifest.webmanifest` | Permet d'installer l'application sur l'écran d'accueil, avec son nom et son icône. |
| `sw.js` | Mode hors ligne : une fois ouverte, l'application reste consultable sans réseau. |
| `apple-touch-icon.png` | Icône de l'écran d'accueil sur iPhone et iPad. |
| `icon-192.png`, `icon-512.png` | Icônes de l'écran d'accueil sur Android. |
| `icon-maskable-512.png` | Icône Android prévue pour être découpée en rond ou en carré arrondi. |
| `favicon-32.png`, `favicon.ico` | Petite icône de l'onglet du navigateur. |
| `apercu.jpg` | Image affichée quand on partage le lien (WhatsApp, courriel, réseaux). |
| `.nojekyll` | Fichier vide, qui demande à GitHub de publier les fichiers tels quels. |

## Mettre en ligne

1. Sur GitHub, créer un dépôt public nommé `Jeux-des-zones-Europe` (nom actuel du dépôt).
2. Cliquer sur « uploading an existing file », puis déposer tous les fichiers de ce dossier.
3. Valider avec « Commit changes ».
4. Ouvrir Settings, puis Pages. Dans « Branch », choisir `main` et `/ (root)`, puis Save.
5. Attendre une à deux minutes : l'application est en ligne à l'adresse indiquée plus haut.

Les adresses GitHub Pages distinguent les majuscules des minuscules. Si le dépôt porte un autre nom, l'adresse change. Il faut alors corriger les deux lignes `og:url` et `og:image` au début de `index.html`, sinon l'image d'aperçu ne s'affichera pas lors des partages.

Le fichier `.nojekyll` est parfois masqué par l'ordinateur. S'il manque dans le dépôt, l'application fonctionne quand même.

## Mettre à jour les contenus

Tout ce qui change se trouve dans le bloc « DONNÉES DE L'APPLICATION », au début du script de `index.html` :

- `CONFIG.liens` : liens des dossiers Drive (photos, médias, vidéos, journal des reporters) et identifiant du Google Sheet des résultats ;
- `DELEGATIONS` : une ligne par équipe retenue, avec sa zone, sa ville et le lien de son Drive ;
- `PROGRAMME` : les journées et leurs horaires ;
- `EPREUVES` : les épreuves et leur présentation ;
- `ANNONCES` : les annonces de secours, affichées tant que le Google Sheet des annonces n'a jamais pu être lu ;
- `RESULTATS` : une ligne par délégation et par épreuve.

Tant que `RESULTATS` est vide, les pages Résultats et Classement montrent un exemple avec des équipes fictives, signalé par un bandeau.

Après une modification, remplacer `index.html` dans le dépôt : « Add file », « Upload files », déposer le nouveau fichier, puis « Commit changes ». La mise en ligne prend une à deux minutes.

## Résultats en direct depuis un Google Sheet

L'application peut lire les résultats dans un Google Sheet partagé en lecture à toute personne disposant du lien.

- Onglet nommé `Resultats`.
- Quatre colonnes, dans cet ordre : `Epreuve`, `Delegation`, `Performance`, `Points`.
- Dans `CONFIG.liens.feuilleResultats`, coller l'identifiant du Sheet : la partie de son adresse située entre `/d/` et `/edit`.

Cette lecture en direct est en place mais n'a pas encore été essayée avec une vraie feuille. À tester avant les Jeux.

## Annonces depuis un Google Sheet

Les annonces se gèrent dans le Google Sheet « JZE 2027 – Annonces (public) », partagé en lecture à toute personne disposant du lien. Ne jamais y écrire de code d'accès ni de donnée personnelle.

- Onglet nommé `Annonces`, colonnes dans cet ordre : `Publier`, `Date`, `Type`, `Titre`, `Texte`, `Page à ouvrir`.
- Écrire la nouvelle annonce sur la première ligne vide, puis cocher `Publier` en dernier. La ligne la plus basse s'affiche en premier.
- Décocher `Publier` retire l'annonce de l'application.
- L'application relit le tableau à l'ouverture, à chaque retour et toutes les 5 minutes.
- L'identifiant du Sheet se trouve dans `CONFIG.liens.feuilleAnnonces`.

## Installer l'application sur un téléphone

- **iPhone, iPad** : ouvrir l'adresse dans Safari, toucher Partager, puis « Sur l'écran d'accueil ».
- **Android** : ouvrir l'adresse dans Chrome, toucher le menu ⋮, puis « Ajouter à l'écran d'accueil » ou « Installer l'application ».

L'icône des Jeux apparaît alors sur l'écran d'accueil, et l'application s'ouvre en plein écran.

## Hors ligne

Après une première ouverture avec du réseau, l'application reste consultable sans connexion. Dès que le réseau revient, elle recharge la dernière version publiée. Les dernières annonces reçues restent affichées. Les liens vers Drive et les résultats en direct demandent, eux, une connexion.

## Réglages mémorisés sur l'appareil

Le mode jour ou nuit, la délégation choisie, les fiches cochées dans le suivi du dossier et les annonces déjà lues sont enregistrés sur l'appareil de chaque utilisateur. Rien n'est envoyé ailleurs.

## Crédits

Jeux des Zones Europe, première édition, organisés par les Ligues sportives scolaires AEFE-UNSS des zones Europe et le lycée français Anna de Noailles de Bucarest.

Conception de l'application : Cédric Deanaz, EF2D EPS, zone Europe du Sud-Est.
