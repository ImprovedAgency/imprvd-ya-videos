---
name: style-collage-vivant
description: Fabriquer une vidéo où une personne qui parle est découpée comme un autocollant, entourée de bandes de papier, de photos, d'objets, de prix et de dates qui se collent sur ses mots (style « Collage vivant »). À utiliser pour une annonce, un atelier, une école, un commerce, une offre présentée face caméra, ou quand on demande « du papier découpé », « un collage », « une vidéo vivante et colorée avec la personne ».
---

# Collage vivant

L'idée : un carnet d'atelier. On découpe la personne, on colle ce dont elle parle, on écrit sur des bandes de papier. Chaque papier arrive **au mot prononcé**, avec son bruit.

## Ce qu'il faut
- **Un rush de la personne qui parle** : face caméra, visage éclairé, bras visibles, tête entière avec un peu d'espace au-dessus, 20 à 45 secondes. Sans ce plan, proposer un autre style.
- 3 à 6 photos ou plans courts du sujet : lieu, geste, objet, groupe.
- Si le son du lieu est mauvais, le dire et proposer de refaire une prise.

## Écrire le film
Partir de la transcription, jamais d'un texte rêvé. Couper la parole en idées, puis choisir une scène par idée :

| Elle dit | Scène |
|---|---|
| la question du début | `accroche`, avec `appareil = tablette` (ou telephone, ordinateur) si le sujet est un écran |
| le nom de l'entreprise | `marque` |
| des choses qu'on peut dessiner | `objets` : 2 à 4 objets, chacun lié à un mot prononcé (`planete, découvrir`) |
| des activités, des produits | `photos` : 2 ou 3 images avec une étiquette d'un mot |
| un lieu, une date, un prix | `lieu`, `calendrier`, `prix` |
| un mot à retenir | `mot` : il passe en géant derrière sa tête |
| ce qu'il faut faire | `action`, puis `fin` |

Ne pas donner `debut` : la scène se cale seule sur ses mots. Le champ `sur` désigne le mot qui déclenche, quand il diffère du texte affiché.

## Régler
- Alterner : deux scènes habillées, puis une scène nue où l'on écoute la personne.
- 2 à 5 mots par bande, un mot important entre `*étoiles*`.
- Aucun papier sur le visage. Si la planche en montre un, raccourcir le texte ou changer de scène.
- La peau garde sa vraie couleur, les traits ne changent jamais.
- Ambiances : `recre` (vif), `marche` (chaud), `boutique`, `atelier`. Les couleurs de la marque remplacent celles de l'ambiance si elles sont données.

## Fabriquer
Le moteur est à la racine du plugin : deux dossiers au-dessus de ce fichier. Avec le serveur MCP : `questions`, `exemple_film`, `creer_film`, `rendre`, `etat_travail`, `livrer`. En ligne de commande, depuis la racine :

```
python imprvd.py styles exemple --styles collage-vivant > mes-videos/film/film.txt   # adapter ce modèle
python imprvd.py film mes-videos/film --fichier mes-videos/film/film.txt      # planche d'images, ou questions à poser
python imprvd.py film mes-videos/film --rendre                               # MP4, puis livraison et rapport
```

1. Ranger les vidéos dans `rushes/`, les photos dans `images/`.
2. Recopier dans `faits:` les mots exacts de la personne. Le moteur refuse tout prix, date, chiffre, nom, lien ou citation absent de ces faits et de la voix : poser alors les questions qu'il renvoie. Ne jamais compléter `faits` soi-même.
3. Ouvrir la planche `apercus/planche.jpg`, corriger, la montrer à la personne avant le rendu.
4. Transmettre le rapport de `livrer`. Dire que le son est à écouter en entier.

Pour les règles fines du papier (matière, mouvement, son, contrôle final) : `references/papier.md`.
