---
name: style-galerie-elegance
description: Fabriquer une vidéo lente et élégante : des fenêtres s'ouvrent sur les images, une ligne fine relie tout, les mots sont rares (style « Galerie »). À utiliser pour l'immobilier, un hôtel, l'architecture, un mariage, un bijou, un soin, une marque haut de gamme, ou quand on demande « quelque chose de chic », « épuré », « luxueux ».
---

# Galerie

L'idée : une visite silencieuse. Le vide autour de l'image fait la moitié du travail.

## Ce qu'il faut
- **3 à 6 plans lents et lumineux**, ou de très belles photos. Horizontales droites, pièces rangées, lumière du jour.
- Des images médiocres se voient plus ici que partout ailleurs : le dire franchement et proposer de refaire une photo.

## Écrire le film
5 ou 6 scènes, 25 à 30 secondes : `accroche`, deux `texte`, `chiffre`, `lieu`, `fin`.
- 2 à 6 mots par scène. Un mot entre `*étoiles*` passe en italique dorée : un seul par scène.
- Montrer, ne pas vanter : « Deux chambres ouvertes sur le jardin », pas « Un écrin d'exception ».
- `chiffre` : la surface, l'année, le nombre de pièces. L'image apparaît dans le chiffre.
- Immobilier : surface, prix, situation et titre de propriété viennent de la personne, mot pour mot.

## Régler
- La mise en page change seule à chaque scène ; `plan = arche`, `plein`, `duo` ou `cadre` l'impose.
- Ambiances : `ivoire`, `nuit-verte`, `terre-rose`.

## Fabriquer
Le moteur est à la racine du plugin : deux dossiers au-dessus de ce fichier. Avec le serveur MCP : `questions`, `exemple_film`, `creer_film`, `rendre`, `etat_travail`, `livrer`. En ligne de commande, depuis la racine :

```
python imprvd.py styles exemple --styles galerie-elegance > mes-videos/film/film.txt   # adapter ce modèle
python imprvd.py film mes-videos/film --fichier mes-videos/film/film.txt      # planche d'images, ou questions à poser
python imprvd.py film mes-videos/film --rendre                               # MP4, puis livraison et rapport
```

1. Ranger les vidéos dans `rushes/`, les photos dans `images/`.
2. Recopier dans `faits:` les mots exacts de la personne. Le moteur refuse tout prix, date, chiffre, nom, lien ou citation absent de ces faits et de la voix : poser alors les questions qu'il renvoie. Ne jamais compléter `faits` soi-même.
3. Ouvrir la planche `apercus/planche.jpg`, corriger, la montrer à la personne avant le rendu.
4. Transmettre le rapport de `livrer`. Dire que le son est à écouter en entier.
