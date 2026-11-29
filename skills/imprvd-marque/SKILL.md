---
name: imprvd-marque
description: Créer ou mettre à jour la charte d'une marque pour imprvd-ya-videos - couleurs, polices, sous-titres, contact et vocabulaire de transcription. À utiliser pour « crée ma marque », « configure mon client », « mes couleurs », ou quand un montage demande une marque qui n'existe pas encore.
---

# Fiche de marque

Le moteur est à la racine du plugin : deux dossiers au-dessus de ce fichier.
Appliquer le skill `imprvd-style` à tout texte et toute image.
Une marque est un fichier JSON que le moteur lit. Le but est de le remplir avec des valeurs réelles.

## Le fichier `marques/<nom>.json`

Le placer dans le dossier d'une vidéo (usage local) ou dans `<racine>/marques/` (toutes les vidéos) : ces fichiers
ne sont jamais suivis par git. Modèle de départ : `<racine>/marques/exemple.json` (coordonnées fictives). Le nom du fichier n'accepte que lettres, chiffres, `-` et `_`.

| Champ | Contenu | Origine de la valeur |
|---|---|---|
| `nom` | nom affiché | la personne |
| `couleurs` | `fond`, `texte`, `accent`, `accent2`, `sur_accent` au format `#RRGGBB` | charte existante ou logo ; une couleur relevée sur une image reste une estimation à confirmer |
| `polices` | `titre`, `texte` : Montserrat, Inter, Outfit, Playfair Display, JetBrains Mono | le plus proche de la charte |
| `logo` | PNG transparent, chemin relatif au dossier du fichier | fichier fourni |
| `contact` | `telephone`, `whatsapp`, `adresse` | recopiés exactement, jamais devinés |
| `slogan` | phrase officielle, sinon vide | la personne |
| `sous_titres` | `style` (`progressif`, `boite`, `couleur`), `taille`, `position` (`haut`, `milieu`, `bas`), `majuscules` | préférence, à montrer en aperçu |
| `vocabulaire` | noms propres à bien transcrire : lieux, produits, personnes | la personne et les brouillons de transcription |

## Marche à suivre

1. Partir des éléments déjà disponibles dans le dossier de travail et résumer ce qui en ressort.
2. Remplir le tableau, puis poser seulement les questions qui correspondent aux cases encore vides.
3. Vérifier que le texte reste lisible sur le fond, et le texte `sur_accent` sur l'accent.
4. Lancer `python <racine>/imprvd.py marques <dossier>`, puis produire l'aperçu d'un titre et d'une carte de fin.
5. Faire valider l'aperçu.

## Consignes éditoriales

Ce que le moteur ne lit pas (public visé, ton, formulations à employer ou à bannir, effets refusés) va dans
`marques/<nom>.md`. Le lire avant d'écrire un montage ou un script pour cette marque.

Les fichiers de marque contiennent des coordonnées : le rappeler avant toute publication.
