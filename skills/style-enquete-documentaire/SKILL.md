---
name: style-enquete-documentaire
description: Raconter une histoire vraie comme une enquête : la caméra parcourt un tableau où un fil relie photos, notes tapées à la machine, citations et preuves entourées (style « Enquête documentaire »). À utiliser pour les coulisses, l'origine d'un produit, une étude de cas, un reportage, une explication cause et effet, avec ou sans voix.
---

# Enquête documentaire

L'idée : une question, des indices, une réponse. Le fil dit que les choses sont liées ; le recul final montre l'ensemble.

## Ce qu'il faut
- **3 à 8 images ou plans** : lieux, objets, documents, visages, chacun apportant une information différente.
- Une voix est possible (`rush = ...`) : elle raconte, le tableau suit ses mots.
- Des faits vérifiés. Ce style ressemble à du journalisme : une erreur s'y voit plus qu'ailleurs.

## Écrire le film
1. `accroche` : la question que le public se pose, avec une image qui intrigue.
2. 2 à 4 indices : `texte`, `chiffre`, `lieu`, `citation`. Un seul fait par étape, dans l'ordre où l'on comprend.
3. `fin` : la réponse et ce qu'on peut faire.

- `citation` : une phrase réellement dite, mot pour mot, avec son auteur. Jamais une phrase arrangée.
- La légende d'une photo dit où ou quand : « 6 h 10, le comptoir ».
- Le surligneur va sur ce que l'on doit retenir, un passage par note.

## Régler
- Ambiances : `dossier-rouge` (feutre rouge, fil jaune), `liege` (clair, chaleureux), `salle-nuit` (bleu nuit).
- Ne pas mettre en scène une personne réelle comme un suspect, ni laisser croire à une accusation.

## Fabriquer
Le moteur est à la racine du plugin : deux dossiers au-dessus de ce fichier. Avec le serveur MCP : `questions`, `exemple_film`, `creer_film`, `rendre`, `etat_travail`, `livrer`. En ligne de commande, depuis la racine :

```
python imprvd.py styles exemple --styles enquete-documentaire > mes-videos/film/film.txt   # adapter ce modèle
python imprvd.py film mes-videos/film --fichier mes-videos/film/film.txt      # planche d'images, ou questions à poser
python imprvd.py film mes-videos/film --rendre                               # MP4, puis livraison et rapport
```

1. Ranger les vidéos dans `rushes/`, les photos dans `images/`.
2. Recopier dans `faits:` les mots exacts de la personne. Le moteur refuse tout prix, date, chiffre, nom, lien ou citation absent de ces faits et de la voix : poser alors les questions qu'il renvoie. Ne jamais compléter `faits` soi-même.
3. Ouvrir la planche `apercus/planche.jpg`, corriger, la montrer à la personne avant le rendu.
4. Transmettre le rapport de `livrer`. Dire que le son est à écouter en entier.
