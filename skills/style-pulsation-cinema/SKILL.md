---
name: style-pulsation-cinema
description: Fabriquer une vidéo nerveuse et sombre, faite de très gros plans coupés sur chaque temps de la musique, avec des pavés de couleur et des mots géants (style « Pulsation cinéma »). À utiliser pour un produit, un geste, un savoir-faire, un restaurant, un garage, du sport, un teaser de moins de 20 secondes, ou quand on demande « un montage rapide », « cinématique », « qui retient l'attention ».
---

# Pulsation cinéma

L'idée : on ne montre pas la chose entière, on la fait sentir. Une matière, une étincelle, une main, coupées au temps près. Les mots tombent comme des coups.

## Ce qu'il faut
- **5 à 10 plans courts** (3 au minimum), tournés de très près : matières, mains, vapeur, métal, regard. Trois secondes utiles par plan suffisent.
- Du mouvement dans chaque plan, ou une caméra qui glisse. Un plan large et immobile affaiblit le style.
- Pas de voix : la musique mène. Pour un message parlé, choisir un autre style.

## Écrire le film
15 à 20 secondes, 4 à 6 scènes : `accroche`, `texte`, `chiffre`, `texte`, `fin`.
- Des phrases de 3 à 6 mots, que l'on peut couper en deux coups : « Du feu. Du grain. *Du temps.* »
- Un seul chiffre, vrai, donné par la personne.
- Le film ne raconte pas tout : il donne envie. Les détails pratiques vont dans la légende de la publication.
- `traitement = trouee` met l'image dans les lettres, `traitement = pile` empile les mots, `traitement = dalle` pose un pavé de couleur.

## Régler
- Si deux plans qui se suivent se ressemblent, en retirer un ou changer `media`.
- Ambiances : `neon-rose` (noir et rose vif), `braise` (feu), `acide` (jaune vert).
- L'image clignote vite : éviter ce style pour un public sensible aux flashs, et le signaler.

## Fabriquer
Le moteur est à la racine du plugin : deux dossiers au-dessus de ce fichier. Avec le serveur MCP : `questions`, `exemple_film`, `creer_film`, `rendre`, `etat_travail`, `livrer`. En ligne de commande, depuis la racine :

```
python imprvd.py styles exemple --styles pulsation-cinema > mes-videos/film/film.txt   # adapter ce modèle
python imprvd.py film mes-videos/film --fichier mes-videos/film/film.txt      # planche d'images, ou questions à poser
python imprvd.py film mes-videos/film --rendre                               # MP4, puis livraison et rapport
```

1. Ranger les vidéos dans `rushes/`, les photos dans `images/`.
2. Recopier dans `faits:` les mots exacts de la personne. Le moteur refuse tout prix, date, chiffre, nom, lien ou citation absent de ces faits et de la voix : poser alors les questions qu'il renvoie. Ne jamais compléter `faits` soi-même.
3. Ouvrir la planche `apercus/planche.jpg`, corriger, la montrer à la personne avant le rendu.
4. Transmettre le rapport de `livrer`. Dire que le son est à écouter en entier.
