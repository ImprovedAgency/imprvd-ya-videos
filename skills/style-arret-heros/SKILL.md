---
name: style-arret-heros
description: Fabriquer une vidéo qui présente des personnes comme des héros : l'image se fige, la personne est découpée devant une affiche avec son nom en géant, puis l'action repart (style « Arrêt héros »). À utiliser pour présenter une équipe, un invité, un sportif, un artiste, un chef, des intervenants, le casting d'un événement.
---

# Arrêt héros

L'idée : l'entrée en scène d'un générique de film. Une seconde de vraie vie, un arrêt net, un nom immense.

## Ce qu'il faut
- **Un plan par personne**, de 3 secondes ou plus : tête entière dans le cadre avec de l'espace au-dessus, corps jusqu'à la taille au moins, un geste franc (se retourner, croiser les bras, lancer, sourire).
- Un fond simple aide la découpe. Éviter les cheveux sur un fond de même couleur.
- **L'accord de chaque personne** pour apparaître avec son nom.

## Écrire le film
Une scène `personnage` par personne : prénom ou nom, fonction, puis 0 à 3 points très courts et vrais. Une scène `fin` qui réunit tout le monde.
- `gel = 1.2` choisit la seconde où l'image se fige : prendre un regard ouvert et un geste lisible. Vérifier les yeux sur la planche.
- 5 personnes au plus par film ; au-delà, faire une série.
- Ne jamais écrire un titre, un diplôme ou un palmarès que la personne n'a pas donné.

## Régler
- Tête coupée par le cadre : la photo reste rectangulaire. Mieux vaut demander un autre plan.
- Ambiances : `stade` (couleurs franches), `studio` (sobre), `rue` (brut).

## Fabriquer
Le moteur est à la racine du plugin : deux dossiers au-dessus de ce fichier. Avec le serveur MCP : `questions`, `exemple_film`, `creer_film`, `rendre`, `etat_travail`, `livrer`. En ligne de commande, depuis la racine :

```
python imprvd.py styles exemple --styles arret-heros > mes-videos/film/film.txt   # adapter ce modèle
python imprvd.py film mes-videos/film --fichier mes-videos/film/film.txt      # planche d'images, ou questions à poser
python imprvd.py film mes-videos/film --rendre                               # MP4, puis livraison et rapport
```

1. Ranger les vidéos dans `rushes/`, les photos dans `images/`.
2. Recopier dans `faits:` les mots exacts de la personne. Le moteur refuse tout prix, date, chiffre, nom, lien ou citation absent de ces faits et de la voix : poser alors les questions qu'il renvoie. Ne jamais compléter `faits` soi-même.
3. Ouvrir la planche `apercus/planche.jpg`, corriger, la montrer à la personne avant le rendu.
4. Transmettre le rapport de `livrer`. Dire que le son est à écouter en entier.
