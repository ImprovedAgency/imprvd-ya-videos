---
name: imprvd-montage
description: Monter une vidéo verticale ou horizontale (Reels, TikTok, Shorts, publicité, corporate) à partir de rushs avec imprvd-ya-videos - dérushage face caméra, B-roll calé sur les mots, sous-titres karaoké en français, appels et notifications en incrustation, habillage de marque, carte de fin, musique baissée sous la voix. À utiliser pour « monte cette vidéo », « fais un reel », « coupe les blancs », « ajoute les sous-titres ».
---

# Monter une vidéo

Le moteur est à la racine du plugin : deux dossiers au-dessus de ce fichier (il contient `imprvd.py`).
Appliquer le skill `imprvd-style` à tout texte et toute image.
Si les outils MCP `imprvd` sont disponibles, les utiliser ; sinon, lancer `python <racine>/imprvd.py ...`.
Première fois sur une machine : `python <racine>/imprvd.py installer --python` (Node.js 22+, FFmpeg et Chrome requis ;
demander l'accord avant d'installer).

## Méthode
1. Lire `<racine>/docs/montage.md` (outil `guide`). Ne rien supposer sur le format.
2. Demander ce qui manque : rushs, marque, format, durée visée, appel à l'action.
3. `analyser` les rushs, puis `transcrire` le rush parlé. Relire le texte et corriger les noms propres dans le JSON des mots.
4. `derusher` : travailler ensuite avec le rush net, ses mots et ses coupes. L'original n'est jamais modifié.
5. Regarder les B-rolls (images extraites) avant de les placer. Écrire `montage.json` en suivant le schéma
   (`guide` sujet `schema`) : un champ inconnu est signalé et non appliqué.
6. `apercu` : il lance aussi les contrôles automatiques (`problemes` : plan concerné et correction ; débordements,
   marges sûres, contraste, temps de lecture, première image vide). Corriger toutes les erreurs, puis ouvrir les planches (`apercus/contact-sheet*.jpg`, une image pour tout le montage),
   puis les images en détail en cas de doute. Corriger chevauchements, textes coupés et contrastes, et recommencer.
7. `rendre` en `draft`, contrôler, puis `standard` pour livrer.
8. `livrer` (avec `--voix` s'il y a parole et musique) : dossier `livraison/<vidéo>/` avec le MP4, une couverture,
   le SRT, `rapport.json` et `LISEZMOI.txt`. Transmettre à la personne `problemes` et `a_verifier_par_une_personne`
   tels quels : ne jamais annoncer « prêt » si `pret` vaut `false`.
9. Si la personne publie elle-même : proposer les textes avec le skill `imprvd-reseaux`. Sans brief écrit,
   commencer par le skill `imprvd-script`.

Autres formats : `decliner`, uniquement si la personne en demande.

## Critères de qualité (relire la planche avec cette grille)
- **Accroche** : la première image dit le sujet. Pas d'écran vide ni de logo seul au début.
- **Rythme** : un changement visuel (B-roll, zoom de coupe, calque) toutes les 2 à 4 s sur un face caméra.
  Un B-roll illustre la phrase qu'il recouvre : le caler avec `{"sur": "..."}`, pas au jugé.
- **Lisibilité** : un texte à l'écran se lit en entier avant de disparaître (environ 3 mots par seconde au plus).
  Pas de texte sur une zone claire sans fond ni contour. Rien ne déborde des marges du format.
- **Sous-titres** : jamais masqués par un calque ; masqués pendant les titres plein écran (réglage par défaut).
- **Son** : la voix domine la musique ; le rapport de contrôle donne le volume (cible -14 LUFS).
- **Fin** : un seul appel à l'action, celui du brief, avec le contact exact de la marque.

## Règles
- Le texte à l'écran reprend les mots du rush ou du brief. Aucun prix, numéro, lieu ou garantie inventé.
- Si un contrôle n'a pas été fait ou a échoué, le dire. Ne pas décrire une image qu'on n'a pas ouverte.
- Pas de suivi 3D de la caméra (texte posé en perspective sur le sol) : le signaler, proposer un titre 2D ou un logiciel de suivi.
- Nouvelle marque : suivre le skill `imprvd-marque`.
