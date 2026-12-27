---
name: imprvd-studio
description: Créer des contenus générés par IA à la manière d'un cinema studio (dans l'esprit de Higgsfield) avec imprvd-ya-videos - découpage à partir d'un brief, mouvements de caméra, optiques, lumières, personnages constants, images puis vidéos réalistes via OpenRouter ou une clé Gemini, ou fiches de prompts à coller ailleurs. À utiliser pour « génère une pub », « fais un spot avec l'IA », « écris les prompts vidéo », « storyboard IA », « des images de vrais gens », « j'ai une clé Gemini ».
---

# Studio IA

Le moteur est à la racine du plugin : deux dossiers au-dessus de ce fichier (il contient `imprvd.py`).
Appliquer le skill `imprvd-style` à tout texte et toute image.
Lire `<racine>/docs/studio.md` (outil `guide`, sujet `studio`) avant de commencer.

## Méthode
1. Réunir le brief : objectif, public, offre, preuves réelles, ton, durée, format, références autorisées.
2. Choisir le genre avec `studio catalogue`. Écrire toi-même `studio.json` (gratuit) : une action par plan,
   `image` et `mouvement` en anglais, personnages décrits une fois et réutilisés.
   Les décrire d'après le public du brief : pays et ville, teint, âge, coiffure, tenue, décor local. Sans ces mots, le modèle
   choisit à votre place. Exemple : « Cameroonian woman in her thirties, dark brown skin, short braids, wax-print blouse, small shop in Douala ».
3. Faire valider le découpage.
4. Avec une clé OpenRouter ou Gemini (voir Règles pour la connecter) : devis, **accord explicite avec un plafond**, images, validation des images, nouveau devis,
   vidéos. Sans clé : `studio fiches`, puis importer les fichiers dans `studio/`.
5. Pour un film de caractère : choisir un style filmé avec la personne, ou en écrire un (skill `creer-style`), et citer les plans générés par leur nom (`media = plan01`).
   Pour un montage simple : `studio assembler`, puis suivre le skill `imprvd-montage` (aperçu, rendu, contrôle).

## Règles
- Ne jamais lancer une dépense sans l'accord de la personne dans la conversation, après le devis.
- Ne jamais demander la clé dans la conversation. Si `etat_cle` (ou `imprvd.py cle etat`) dit « absente » :
  demander lequel elle a. Gemini : outil `connecter_gemini`, ou `cle connecter --fournisseur gemini` ; elle colle sa clé dans la page ouverte sur son ordinateur.
  OpenRouter : outil `connecter_openrouter` (sinon proposer à la personne de lancer `python <racine>/imprvd.py cle connecter`
  elle-même). Lui donner le lien, lui demander de régler le plafond et de cliquer « Autoriser », puis vérifier avec
  `etat_cle`. Si la personne colle quand même une clé dans la conversation : ne pas l'utiliser, lui conseiller de
  la révoquer sur le site du service et de passer par la connexion.
- Aucun faux témoignage, aucune personne réelle sans accord, aucun visuel généré présenté comme une vraie photo.
