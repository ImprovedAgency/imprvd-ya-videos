---
name: imprvd-reseaux
description: Rédiger les textes de publication d'une vidéo pour Facebook, Instagram, LinkedIn et TikTok avec imprvd-ya-videos - accroche visible avant « plus », légende adaptée à chaque algorithme, hashtags, question de conversation, texte alternatif, vérification automatique et style professionnel. À utiliser pour « écris la légende », « texte pour LinkedIn », « publie sur Instagram », « hashtags », ou après une livraison.
---

# Textes de publication

Le moteur est à la racine du plugin : deux dossiers au-dessus de ce fichier.
Lire `<racine>/docs/reseaux.md` (outil `guide`, sujet `reseaux`) : ce que chaque algorithme récompense, daté et sourcé.
Appliquer le skill `imprvd-style`.

## Méthode
1. Partir des faits : brief, `script.md`, transcription (`*.mots.json`), fiche de marque. Rien d'autre.
2. Écrire **un texte par plateforme** (jamais le même copié) selon le tableau ci-dessous.
3. Passer chaque texte à `verifier_publication` (ou `imprvd.py publication <plateforme> --fichier x.txt --faits brief.txt`)
   en donnant les faits. Corriger tous les `problemes` ; un chiffre dans `chiffres_a_confirmer` est soit retiré,
   soit confirmé par la personne.
4. Livrer `publications.md` dans le dossier de livraison (`livraison/<vidéo>/`), section par plateforme :
   texte prêt à coller, hashtags, texte alternatif de la vidéo, idée de premier commentaire de la marque.
5. Faire valider. Ne jamais publier à la place de la personne sans son accord explicite.

## Par plateforme
| | Viser | Forme |
|---|---|---|
| **Instagram** | temps de visionnage, mentions J'aime, **envois** | 1re ligne = raison d'envoyer à quelqu'un ; 2 à 5 lignes ; 3 à 5 hashtags précis ; pas de lien (non cliquable) |
| **Facebook** | commentaires et partages | ton conversationnel ; contexte local ; finir par une question sincère et précise ; lien possible |
| **TikTok** | visionnage complet, **recherche** | 1 à 2 phrases avec le mot-clé que le public taperait (aussi dit et affiché dans la vidéo) ; 3 à 5 hashtags |
| **LinkedIn** | temps de lecture, commentaires argumentés | angle d'expertise : constat du terrain → leçon → question ouverte ; texte dense, développé seulement si chaque ligne apporte quelque chose (3 000 caractères au plus) ; phrases, pas de listes d'émojis ; 0 à 3 hashtags |

## Écrire la première ligne
C'est la seule visible avant « plus » (environ 100 à 140 caractères). Elle porte le sujet et le bénéfice, sans
formule creuse. Exemple : « Avant d'acheter à Douala, vérifiez ces 3 points sur le titre foncier. »

## Interdits
- Appâts à réactions : « commentez OUI », « likez si », « identifiez un ami », « tapez 1 » (rétrogradés par Meta et LinkedIn).
- Promettre une portée ou un nombre de vues ; présenter une tendance observée comme une règle officielle.
- Faux avis, faux témoignage, fausse urgence. Signaler un contenu généré par IA quand la plateforme le demande.
- Hashtags génériques en liste (#love #instagood) ou sans lien avec la vidéo.
