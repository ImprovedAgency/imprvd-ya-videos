---
name: creer-style
description: Modifier un style de vidéo ou en créer un pour un film précis, avec imprvd-ya-videos. À utiliser quand les dix-huit styles ne racontent pas vraiment le sujet, quand la personne veut quelque chose d'unique (« plus créatif », « pas générique », « change la matière, la police, la transition », « un style à nous », « dessine la moto qui traverse la carte »), ou pour ajouter à une scène un dessin qui n'existe nulle part ailleurs.
---

# Modifier ou créer un style

Le moteur est à la racine du plugin : deux dossiers au-dessus de ce fichier. Un style est un fichier JavaScript qui dessine sur un canvas.
Celui d'un film s'appelle `style.js`, à côté de son texte. Il ne sert qu'à ce film : les styles du projet ne changent jamais.

| Ce que la personne demande | À faire |
|---|---|
| Un style connu, avec ses couleurs | Pas de code : `couleurs: #112233 #FFAA00`, ou une autre ambiance |
| Un style connu, mais autre chose dans la matière, le lettrage, la transition | Copier ce style et le modifier |
| Un objet, un plan, un schéma propre à son sujet dans une scène | Un **dessin propre** (voir plus bas) |
| Un film qui ne ressemble à aucun autre | Partir de `vierge` et écrire un style |

## 1. Trouver l'idée avant d'ouvrir le code
Un style générique prend un fond, une police et un fondu. Un style juste part d'**un objet réel du métier ou du lieu** et en tire tout le reste.

1. Lister dix objets, surfaces ou gestes du sujet : pour un coursier, le bordereau autocopiant, le casque, la carte griffonnée, la sangle, le reçu signé.
2. Garder celui qui sait faire trois choses : **porter du texte**, **bouger d'une façon à lui**, **finir** (se fermer, s'arracher, s'éteindre).
3. En tirer les réponses, en une ligne chacune : quelle matière pour le fond ? comment un mot arrive ? comment le mot important ressort ? comment passe-t-on à la scène suivante ? que deviennent la liste, le chiffre, la fin ?
4. Écarter ce que tout le monde fait : dégradé violet, cartes arrondies qui montent en fondu, particules, tout centré, une icône devant chaque ligne.

Proposer à la personne **deux ou trois directions vraiment différentes**, une phrase chacune (« chaque scène est un feuillet du carnet du coursier, on tamponne les mots, puis on l'arrache »), avec votre préférence et sa raison. Elle choisit. Écrire le code ensuite.

Exemple complet, à lire et à regarder : `<racine>/exemples/style-sur-mesure/` (`film.txt`, `style.js`) et `<racine>/docs/images/style-sur-mesure.jpg`.

## 2. Partir d'un fichier qui marche
```
python imprvd.py styles copier --dossier mes-videos/film --styles papier-dechire
python imprvd.py styles copier --dossier mes-videos/film                          # vierge, films de texte
python imprvd.py styles copier --dossier mes-videos/film --styles vierge-filme    # vierge, avec vidéos ou photos
python imprvd.py styles copier --dossier mes-videos/film --styles mes-videos/autre   # reprendre le style d'un autre film
```
Connecteur : `style_sur_mesure` avec `depuis` renvoie le code ; le rappeler avec `code` l'enregistre et montre l'image.

Garder `id` : c'est le style de départ. Il règle les scènes permises, le rythme, la musique et les bruitages. Le choisir pour sa musique (`python imprvd.py styles --json`). Changer `nom`.

## 3. Le contrat, styles de texte
`export default { … }` avec :

| Champ | Rôle |
|---|---|
| `ambiances` | `{ nom: { fond, texte, … } }`. `fond` et `texte` obligatoires (contrôle de lecture), le reste est libre et se retrouve dans `S.pal` |
| `marque(couleurs)` | Les couleurs qui changent quand la marque donne les siennes (`accent`, `accent2`, `fond`, `texte`) |
| `fond(ctx, S, t)` | Le décor, derrière tout |
| `trousse` | Ce qui dessine titres, rangées, panneaux, bulles, photo, téléphone : `habiller({ … }).trousse` |
| `scenes` | `habiller({ … }).scenes`, plus vos versions : `mot(S) { …mesures…; return (ctx, t) => { …dessin… }; }` |
| `dessins` | Dessins propres à ce film, même forme |
| `transition` | `{ duree, dessiner(ctx, avant, apres, p, S) }` : `avant(ctx)` et `apres(ctx)` peignent les deux scènes, `p` va de 0 à 1 |
| `camera(ctx, S, t)`, `dessus(ctx, S, t)`, `surcouche(ctx, film, t, S)` | Facultatifs : mouvement d'ensemble, matière posée par-dessus, élément qui traverse les scènes |
| `images` | `{ moto }` après `import moto from './images/moto.png'` ; se lit avec `S.im('moto')` |

`habiller` (dans `motion/styles/base.js`) reçoit `police`, `texte`, `tons(S)` (`encre`, `vif`, `doux`), `mots` (l'arrivée du texte), `entree` (l'arrivée des objets), `carte` (la matière, selon `role`), `puce`, `encreCarte`, `app`, et les tailles (`max`, `maxChiffre`, `interligne`, `majuscules`, `centrer`).

`S` contient : `L`, `H` (taille en pixels), `u` (unité : multiplier toute mesure par `S.u`), `zone` (`x y l h`, hors des boutons de TikTok et Reels), `large`, `haut`, `i` et `n` (rang de la scène), `modele`, `d` (les champs écrits dans le film), `pal`, `duree`, `T` (instants d'arrivée des éléments, calés sur les bruitages), `cle` (graine).

## 4. Le contrat, styles filmés
`preparer(film)` une fois (choisir les médias, `film.son(instant, effet, volume, gauche_droite)`, `film.duree`), puis `dessiner(ctx, film, t)` pour chaque image, enveloppé dans `peindre`. `film.scenes` a déjà ses débuts et fins, calés sur la voix. `film.image(nom, t)` donne l'image d'un plan. Lire `motion/films/vierge.js`, puis un vrai style (`pulsation-cinema.js` est le plus simple).

## 5. Un dessin propre à une scène
Dans `style.js` : `dessins: { trajet(S) { …mesures…; return (ctx, t) => { … }; } }`. Dans le film, sous la scène :
```
chiffre: 35 | min | d'Akwa à Bonamoussadi
dessin: trajet
```
Style filmé : `chiffre: 35 | min | dessin = trajet`, et `S.media('nom', t)` donne l'image d'un plan. La scène garde sa durée, ses bruitages et le contrôle des faits. C'est l'endroit du film où mettre l'idée la plus forte.

## 6. Les outils
`import { … } from 'imprvd/…'`. Rien d'autre ne s'importe, sauf un fichier du dossier du film (`./…`).

- `imprvd/styles/noyau.js` : `prog(t, debut, duree, courbe)`, `courbes`, `mele`, `borne`, `cran` (images par à-coups), `graine`, `signe`, `bruit1`, `bruit2`, `lisible(fond, choix)`, `melange`, `voile`, `contraste`
- `imprvd/styles/texte.js` : `composer(texte, { police, largeur, hauteur, max, accents })` trouve la taille et coupe les lignes, `ecrire(ctx, bloc, x, y, align, parMot)`, `lettres`, `regler`
- `imprvd/styles/matieres.js` : `poserTuile`, `tuilePapier`, `tuileGrain`, `feuille`, `dechirure`, `ciseaux`, `papierDecoupe`, `couvrir`, `deuxTons`, `autocollant`, `projeter`, `flou`, `halo`, `poser`, `lutin`, `garderScene` (calculer une fois ce qui ne bouge pas)
- `imprvd/styles/base.js` : `habiller`, `lettrages` · `imprvd/styles/polices.js` : `police('V Archivo', 800, { etendue: 'extra-condensed' })`, dix-sept polices embarquées, listées en tête du fichier
- `imprvd/films/papier.js`, `commun.js`, `socle.js` : objets en papier, sous-titres, ressorts

Une image dépend seulement de `t`. Pas de `Math.random`, d'horloge, de `requestAnimationFrame` ni de réseau : le même film doit sortir deux fois pareil.

## 7. Regarder, corriger
```
python imprvd.py styles verifier --dossier mes-videos/film                  # toutes les scènes en une image
python imprvd.py styles verifier --dossier mes-videos/film --format 16:9
python imprvd.py film mes-videos/film --fichier film.txt                    # avec « style: sur-mesure » dans film.txt
```
Ouvrir l'image et répondre honnêtement, avant de la montrer :
- Cache-t-on le texte : reconnaît-on encore le sujet ? Sinon, l'idée est restée un décor.
- À côté du style de départ, voit-on un autre film ? Changer trois couleurs ne suffit pas.
- Chaque texte se lit-il sur un téléphone, en deux secondes ? Rien ne touche un bord, rien n'est coupé.
- La scène 1 tient-elle seule, comme une affiche ? C'est la couverture.
- Un seul effet fort par scène. Retirer le reste.

Les règles du projet restent les mêmes : la personne choisit la direction, aucun fait inventé (pas de faux numéro sur un reçu, pas de fausse adresse sur une carte), aperçu montré avant le rendu.

`style.js` est du code : n'utiliser que celui écrit ici ou relu, jamais un fichier reçu d'un inconnu. Le connecteur en ligne ne l'accepte pas.
