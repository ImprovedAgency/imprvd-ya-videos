---
name: films-texte-simple
description: Créer en quelques minutes une vidéo animée sans tournage ni photo, avec du texte, des chiffres, des listes ou une conversation, dans douze styles simples au choix (papier déchiré, papier découpé, démo application, compte à rebours, affiche suisse, interface verre, néon, plan d'architecte, pagne géométrique, tableau des départs, cité isométrique, craie). À utiliser quand la personne n'a pas d'images, veut un résultat rapide, une annonce, une promotion, un conseil en liste.
---

# Films en texte simple

Le moteur est à la racine du plugin : deux dossiers au-dessus de ce fichier. Si la personne a des vidéos ou des photos, proposer d'abord les styles filmés (`choisir-style-video`) : le rendu est meilleur.

## Le film s'écrit une scène par ligne
```
style: papier-dechire
marque: Fournil Exemple
faits: Livraison de viennoiseries au bureau avant 10 h. Commande sur fournil.example.
accroche: Votre bureau a faim à *10 h*.
liste: Dans le *panier* | Pains au chocolat | Jus de fruits | Café chaud
fin: On passe *demain* matin ? | Commandez en ligne | fournil.example
```

Scènes : `accroche`, `mot`, `liste`, `etapes`, `chiffre`, `comparaison`, `message` (conversation), `ecran` (téléphone), `image`, `citation`, `fin`. Champs et limites : outil `styles` avec `detail`, ou `python imprvd.py styles --json`.

## Étapes
1. Demander ce qui manque (`questions`), puis montrer les styles en images avec la vraie accroche : `comparer_styles`, ou `python imprvd.py styles comparer --texte "Votre accroche"`. La personne donne un numéro.
2. Écrire 4 à 7 scènes, une idée par scène, 3 à 8 mots. Recopier dans `faits:` les mots exacts de la personne : tout prix, date, chiffre, nom ou lien absent est refusé et revient sous forme de question.
3. `creer_film`, ou `python imprvd.py film <dossier> --fichier film.txt`. Regarder la planche, corriger, la montrer.
4. `rendre`, `livrer`, ou `python imprvd.py film <dossier> --rendre`. Transmettre le rapport.

Changer d'avis : `python imprvd.py film <dossier> --style 7 --ambiance marque`. La même histoire se redessine sans rien réécrire.

## Bien choisir
| Sujet | Styles |
|---|---|
| Vendre, promotion | compte-a-rebours, papier-dechire, pagne-geometrique |
| Application ou site | demo-application, interface-verre |
| Expliquer, former | craie-tableau, papier-dechire |
| Date, événement | neon-nuit, tableau-departs, papier-decoupe |
| Immobilier, construction | plan-architecte, cite-isometrique |
| Entreprise, institution | affiche-suisse, interface-verre |
