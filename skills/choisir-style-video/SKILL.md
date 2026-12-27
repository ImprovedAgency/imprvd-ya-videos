---
name: choisir-style-video
description: Proposer les styles de vidéo et laisser la personne choisir, après lui avoir demandé ce qui manque. À utiliser au début de toute demande de film ou de vidéo (« fais-moi une vidéo », « une pub pour mon commerce », « quels styles as-tu ? », « quelque chose de plus beau », « change le style »), avant d'écrire un film ou de lancer un rendu.
---

# Choisir le style avec la personne

Le moteur est à la racine du plugin : deux dossiers au-dessus de ce fichier. **C'est toujours la personne qui choisit.** L'IA propose et recommande.

## 1. Demander ce qui manque
Appeler l'outil MCP `questions`, ou `python imprvd.py questions --sujet "..." --style F2 --dossier mes-videos/film`, avec ce que la personne a déjà dit. Poser les questions renvoyées, quatre au plus, en une seule fois. Ne jamais répondre à sa place ni deviner un prix, une date ou un contact.

Première question utile : **« Avez-vous des vidéos ou des photos ? »** Elle décide de la famille de styles.

**Qui voit-on à l'écran ?** Les personnes montrées ressemblent au public : pays, âge, métier, décor, vêtements. Demander où vit ce public ; ne jamais prendre le premier plan venu. Dans l'ordre :
1. la personne, son équipe ou ses clients, filmés avec leur accord : un téléphone suffit ;
2. un plan libre de droits qui correspond vraiment, sans affirmer une nationalité que la source ne donne pas ;
3. un personnage créé par IA, décrit avec précision, après devis et accord, et présenté comme tel.

## 2. Proposer trois styles
`styles` (MCP) ou `python imprvd.py styles` donne la liste à jour.

**Styles filmés, avec ses vidéos ou ses photos. Le meilleur rendu, à proposer en premier.**

| Situation | À proposer |
|---|---|
| Une personne parle à la caméra | F1 Collage vivant, F4 Enquête documentaire |
| Un produit, un geste, un plat | F2 Pulsation cinéma, F5 Planche contact |
| Une équipe, un invité, un sportif | F3 Arrêt héros |
| Une histoire vraie, des coulisses | F4 Enquête documentaire, F5 Planche contact |
| Immobilier, hôtel, haut de gamme | F6 Galerie |

**Styles simples, avec du texte seulement (1 à 12).** Pour qui n'a ni vidéo ni photo, ou veut un résultat immédiat : voir le skill `films-texte-simple`. Dire honnêtement que le rendu est plus modeste.

**Un style à elle.** Si aucun des dix-huit ne raconte vraiment son sujet, si elle demande de l'inédit, ou si elle a déjà un film dans ce style : proposer aussi une direction écrite pour elle, en une phrase (« chaque scène est un feuillet du bordereau de votre coursier »). Suivre alors le skill `creer-style`. Demande un accès aux commandes ou le connecteur local.

Pour chaque style proposé : une phrase qui le décrit, ce qu'il faut fournir, et la recommandation avec sa raison. Montrer une image quand c'est possible : `docs/images/styles-filmes.jpg` pour les styles filmés, `comparer_styles` pour les styles simples.

## 3. Régler ensuite
Format (9:16 par défaut pour Reels, TikTok et statuts ; 16:9 pour YouTube ou un écran), ambiance de couleur, marque. Si elle ne sait pas, prendre le premier choix, le dire, et avancer.

## 4. Fabriquer
Lire le skill du style choisi (`style-collage-vivant`, `style-pulsation-cinema`, `style-arret-heros`, `style-enquete-documentaire`, `style-planche-contact`, `style-galerie-elegance`), puis suivre ses étapes. Changer d'avis est gratuit : `changer_film`, ou `python imprvd.py film <dossier> --style F5`.
