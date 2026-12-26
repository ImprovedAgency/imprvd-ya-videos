---
name: style-planche-contact
description: Fabriquer une vidéo où les images vivent sur une pellicule, un crayon gras en choisit une et la caméra plonge dedans (style « Planche contact »). À utiliser pour un photographe, la mode, un événement, le portrait d'un métier ou d'une marque, un souvenir, un bilan, dès qu'il y a beaucoup de belles images d'un même sujet.
---

# Planche contact

L'idée : le regard d'un photographe. On voit le tri, puis l'image choisie prend tout l'écran.

## Ce qu'il faut
- **4 à 12 plans ou photos d'un même sujet**, avec des échelles variées : large, moyen, très près. Plus il y en a, plus la pellicule est belle.
- Des images nettes : elles finissent en plein écran.
- Une voix est possible (`rush = ...`).

## Écrire le film
4 à 6 scènes. Chaque scène désigne son image avec `media` : la meilleure au début, la plus forte avant la fin.
- Une phrase de 3 à 7 mots par image, en bas à gauche. Elle dit ce que l'image ne montre pas.
- `chiffre` pour une durée, une quantité, une année. `citation` pour une phrase du sujet.
- `fin` : le nom, entouré au crayon.

## Régler
- Si le texte se lit mal sur une image claire, changer d'image plutôt que de rallonger le texte.
- Ambiances : `tirage-chaud` (nuit et orange), `bleu-labo`, `table-claire`.

## Fabriquer
Le moteur est à la racine du plugin : deux dossiers au-dessus de ce fichier. Avec le serveur MCP : `questions`, `exemple_film`, `creer_film`, `rendre`, `etat_travail`, `livrer`. En ligne de commande, depuis la racine :

```
python imprvd.py styles exemple --styles planche-contact > mes-videos/film/film.txt   # adapter ce modèle
python imprvd.py film mes-videos/film --fichier mes-videos/film/film.txt      # planche d'images, ou questions à poser
python imprvd.py film mes-videos/film --rendre                               # MP4, puis livraison et rapport
```

1. Ranger les vidéos dans `rushes/`, les photos dans `images/`.
2. Recopier dans `faits:` les mots exacts de la personne. Le moteur refuse tout prix, date, chiffre, nom, lien ou citation absent de ces faits et de la voix : poser alors les questions qu'il renvoie. Ne jamais compléter `faits` soi-même.
3. Ouvrir la planche `apercus/planche.jpg`, corriger, la montrer à la personne avant le rendu.
4. Transmettre le rapport de `livrer`. Dire que le son est à écouter en entier.
