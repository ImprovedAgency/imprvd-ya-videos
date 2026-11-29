---
name: imprvd-script
description: Écrire le script d'une vidéo courte à partir d'un brief avec imprvd-ya-videos - accroche, structure selon l'objectif, voix, texte à l'écran et images plan par plan, calé sur la durée et la plateforme, sans aucun fait inventé. À utiliser pour « écris le script », « fais-moi une pub de 30 secondes », « que dire dans la vidéo », « prépare le tournage », avant un montage ou un studio IA.
---

# Du brief au script

Le moteur est à la racine du plugin : deux dossiers au-dessus de ce fichier.
Appliquer le skill `imprvd-style`. Le script sert ensuite au tournage, au montage (`imprvd-montage`) ou au studio IA (`imprvd-studio`).

## 1. Réunir le brief
Objectif (vendre, faire connaître, recruter, informer), public précis, offre, **preuves réelles** (chiffres, lieux,
délais, témoignages consentis), appel à l'action, durée, plateforme, contraintes de la marque (`marques/<nom>.md`).
Poser une seule série de questions courtes sur ce qui manque. Un fait absent s'écrit `[À CONFIRMER : ...]`, jamais deviné.

## 2. Choisir la structure
| Objectif | Structure |
|---|---|
| Offre, publicité | Accroche → problème vécu → offre → preuve → appel à l'action |
| Éducatif, expertise | Question précise → 3 points → récapitulatif → appel à l'action |
| Coulisses, chantier | Situation → geste ou étape → résultat visible → appel à l'action |
| Annonce, événement | Quoi → quand et où → pour qui → comment s'inscrire |
| Témoignage | Avant → déclic → après, dans les mots réels de la personne (jamais réécrits pour lui faire dire plus) |

## 3. Écrire l'accroche (0 à 2 s)
Elle dit le sujet et donne une raison de rester. Formes qui marchent : une question que le public se pose
(« Acheter un terrain sans titre foncier ? »), un chiffre réel du brief, un contraste (« Locataire depuis 10 ans,
propriétaire en 3 tranches »), une promesse concrète et tenue par la suite. Proposer 3 accroches, recommander une.
Interdit : promesse que la vidéo ne tient pas, fausse urgence, fausse rareté.

## 4. Caler sur la durée
- Parole française : environ **2,5 mots par seconde** (30 s ≈ 70 mots, 60 s ≈ 140 mots), pauses comprises.
- Texte à l'écran : 6 mots au plus par écran, 0,5 s plus 0,3 s par mot pour le lire.
- Repères de durée (à adapter au contenu, pas des règles) : Reels et TikTok 15 à 45 s ; Facebook 15 à 60 s ;
  LinkedIn 30 à 90 s, pensé pour être compris **sans le son** (sous-titres, texte à l'écran).
- Changer d'image toutes les 2 à 4 s sur un face caméra (B-roll, zoom de coupe, calque).

## 5. Livrer `script.md`
Dans le dossier de la vidéo :

```
# <titre> — <plateforme>, <durée> s
Objectif : ... · Public : ... · Appel à l'action : ...

| Temps | Voix / dialogue | À l'écran | Images | Source du fait |
|---|---|---|---|---|
| 0-2 s | « Acheter un terrain sans titre foncier ? » | Sans titre foncier ? | Main qui tient un acte | Brief |
| ... | | | | |

Accroches proposées : 1. ... (recommandée) 2. ... 3. ...
À confirmer : [liste des faits manquants]
À filmer : [liste des plans, cadrage vertical]
```

Chaque chiffre, prix, lieu ou promesse a sa source dans la dernière colonne. Faire valider le script avant le tournage
ou la génération. Ensuite : texte à l'écran et B-rolls vont dans `montage.json` (plans `titre`, `mots`, calques `texte`,
calage `{"sur": "..."}` sur la voix), ou dans `studio.json` pour une génération IA.
