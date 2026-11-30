# Écrire un montage.json

Un dossier de montage contient `montage.json`, les médias (chemins relatifs au dossier ou absolus) et, si besoin,
une transcription et un rythme. Tous les temps sont en secondes.

Sans la clé `mots`, la transcription est cherchée à la racine (`mots.json`), puis à côté du média parlé
(`<nom>.mots.json`). Le rythme de même (`rythme.json`, puis `<musique>.rythme.json`). Les coupes
`<rush>.coupes.json` voisines du rush sont appliquées seules.

Le schéma JSON exact (champs permis par type, valeurs possibles) est dans `docs/montage.schema.json`
(outil `guide`, sujet `schema`). Un champ inconnu dans un plan ou un calque est signalé, pas appliqué.

## Racine

| Clé | Rôle |
|---|---|
| `titre`, `marque` | `marque` = nom d'un fichier de `marques/` (du dossier vidéo ou de l'application) |
| `format` | `9:16` (défaut), `4:5`, `1:1`, `16:9` |
| `ips` | 24, 25, 30 (défaut), 50, 60 |
| `mots` | chemin de la transcription (défaut : `mots.json`) |
| `principal` | le rush face caméra : son son continue sous les B-rolls |
| `voix` | voix off seule : `{"fichier": "audio/voix.mp3"}` |
| `plans` | B-rolls et cartes plein écran, par-dessus le principal |
| `calques` | incrustations flottantes par-dessus les plans |
| `habillage` | éléments permanents (masqués pendant la carte de fin) |
| `sous_titres` | `false` pour aucun, sinon un objet ; absent = style de la marque |
| `musique` | `{"fichier", "volume": 0.5, "sous_voix": true, "depuis": 0}` |
| `sons` | bruitages : `[{"fichier", "a": 3.2, "volume": 0.8}]` |
| `duree` | force la durée totale (sinon calculée) |

`principal` : `{"fichier", "depuis": 0, "duree", "son": true, "coupes": "x_net.coupes.json" ou [3.2, 8.1], "zoom": 1.08, "cadrage": "50% 35%"}`.
Le zoom alterne à chaque coupe (mettre 1 pour le désactiver). Les fichiers viennent de `derusher`.
Les temps des coupes, des mots et des temps forts sont ceux **des fichiers** : le moteur retire lui-même
`principal.depuis` et `musique.depuis`.

## Caler un temps

`debut` et `a` acceptent :
- un nombre : `12.5` ;
- des mots dits : `{"sur": "payables en trois tranches", "decalage": -0.1}` (copier le texte de la transcription) ;
- un temps fort de la musique : `{"temps_fort": 4}`.

`fin` (à la place de `duree`) accepte la même chose ; avec `sur`, c'est la fin de la phrase.
Sans `debut`, un plan suit le précédent ; sans `duree`, il dure jusqu'au suivant.

## Plans (`plans[]`)

Communs : `type`, `debut`, `duree`/`fin`, `transition` : `coupe`, `fondu`, `balayage`, `flou`, `flash`,
`glisse_gauche`, `glisse_droite`, `glisse_haut`, `volet`, `bascule_3d`, `filage`, `fuite_lumiere`.

| type | champs |
|---|---|
| `video`, `image` | `fichier`, `depuis`, `zoom` (`avant`, `arriere`, `aucun`) ou `camera`, `optique`, `cadrage`, `ajustement: "contenir"`, `son`, `volume` |
| `titre` | `texte`, `accents: []`, `surtitre`, `sous_titre`, `fond_media` |
| `citation` | `texte`, `accents`, `auteur`, `fond_media` |
| `trois_bandes` | `fichiers` (2 ou 3), `depuis: []` |
| `mots` | très gros mots calés sur la voix : `accents`, `par_ecran` (3), `fond_media` (transcription obligatoire) |
| `fin` | `accroche`, `accroche_accent`, `chapeau`, `prix`, `devise`, `encadre: {texte, etapes: []}`, `avantages: []`, `lieu`, `image`, `bouton`, `telephone`, `logo` |
| `motion` | `composant`, `props`, `fond_media`, `voile`, `fond: "transparent"` |

La carte de fin prend le téléphone et le logo de la marque s'ils ne sont pas donnés. Sans `debut`, elle commence après le principal.
En 4:5, 1:1 et 16:9, elle est réduite et son image de pied est omise : limiter les blocs et vérifier à l'aperçu.

`camera` simule un mouvement sur le cadrage (pas de vraie 3D) : `fixe`, `travelling_avant`, `travelling_arriere`,
`panoramique`, `panoramique_inverse`, `bascule`, `orbite`, `drone_montant`, `grue_descendante`, `drone_survol`,
`drone_fpv`, `suivi`, `epaule`, `camera_embarquee`, `zoom_brusque`, `dezoom_brusque`, `temps_suspendu`,
`travelling_compense`, `point_bascule`, `contre_plongee`, `cadre_penche`, `bras_robot`.
`optique` ajoute un rendu d'image : `naturel`, `pellicule`, `anamorphique`, `heure_doree`, `contraste`, `camescope`.

## Calques (`calques[]`)

Communs : `type`, `debut`, `duree`/`fin`, `position` (`haut`, `haut_gauche`, `haut_droite`, `centre`, `gauche`, `droite`, `bas`, `bas_gauche`, `bas_droite`).

| type | champs |
|---|---|
| `appel` | `nom`, `sous_titre`, `photo` |
| `notification` | `application`, `titre`, `message`, `heure`, `image` |
| `vignette` | `fichier`, `largeur` (part de l'écran, 0.36), `depuis`, `son` |
| `badge` | `texte` |
| `texte` | `texte`, `accents`, `taille` |
| `decoupe` | `fichier` (PNG issu de `detourer`), `largeur` |
| `motion` | `composant`, `props`, `masquer_sous_titres` (défaut true) |

## Composants motion

| composant | props |
|---|---|
| `compteur` | `de`, `a`, `suffixe` (FCFA), `legende` |
| `titre_ressort` | `texte`, `accents` |
| `trace` | `d` (chemin SVG en pixels du cadre), `epaisseur`, `repere` |
| `particules` | `nombre`, `vitesse`, `graine` |
| `eclat` | `texte` |
| `lettres` | `texte`, `accents`, `taille` (130), `mode` (`ressort`, `chute`, `vague`, `machine`), `haut` (0.45), `sortie` (true), `pas`, `marges` ([gauche, droite]) |
| `terminal` | `titre`, `lignes: [{texte, type: commande, ia, sortie, ok, erreur, attention, note, a}]`, `vitesse` (32), `haut`, `max_lignes`, `taille` (27), `marges` |
| `horloge` | `heure` (« 01:00 »), `legende`, `haut` |

`camera` et `optique` s'appliquent aussi aux plans `titre`, `citation` et `motion` (zoom, drone, épaule sur du motion design).

Composants du projet : la clé racine `"composants": "composants.js"` charge un fichier du dossier de la vidéo qui déclare
`IMPRVD.composant("nom", ({ el, props, fps, duree, largeur, hauteur }) => (frame) => { ... })`, avec les mêmes outils
(`IMPRVD.interpolate`, `spring`, `Easing`, `graine`, `bruit`, `chemins`, `formes`). Horloge, hasard sans graine et réseau sont refusés.

## Habillage, sous-titres

`habillage` : `filigrane: {texte|logo, position: "haut_droite"|"haut_gauche", opacite}`, `cadre_rec: {texte}`,
`cadre_image` (PNG transparent plein écran), `contact: {etiquette, numero}`, `progression: true`.

`sous_titres` : `style` (`progressif`, `boite`, `couleur`), `position` (`haut`, `milieu`, `bas`), `taille`,
`majuscules`, `max_caracteres`, `masquer_pendant` (types de plans, défaut : fin, titre, citation, motion, mots).
Un plan peut aussi forcer `"masquer_sous_titres": true` ou `false`.
Un fichier `sous_titres.srt` est écrit à côté du montage. Corriger les fautes de transcription dans le JSON des mots.

## Boucle de travail

1. `analyser`, `transcrire`, relire le texte, `derusher` (utiliser ensuite le rush net, ses mots et ses coupes).
2. Écrire `montage.json`.
3. `verifier`, puis `apercu` et **regarder** les images (`apercus/contact-sheet*.jpg` les réunit toutes).
4. Corriger, puis `rendre`. Lire le rapport de contrôle.
5. `livrer <dossier>` (ajouter `--voix` s'il y a de la parole et de la musique) : crée `livraison/<vidéo>/` avec le MP4,
   une couverture JPG (milieu du premier titre, ou `--couverture-a 2.5`), le SRT, `rapport.json` et `LISEZMOI.txt`.
   Le rapport indique `pret` (aucun problème détecté) et ce qu'une personne doit encore vérifier.

Les GIF animés sont convertis en vidéo automatiquement.

Le texte à l'écran reprend les mots du brief ou du rush : ne jamais inventer un prix, un numéro, un lieu ou une promesse.

## Autres formats (sur demande uniquement)

Ne décliner que si la personne le demande : `decliner <dossier> --formats 1:1,16:9` crée
`declinaisons/1x1/` et `declinaisons/16x9/`, chacun avec son `montage.json` (médias en chemins absolus, originaux
intacts). Relire l'aperçu de chaque déclinaison : en horizontal, régler `cadrage` ou `ajustement` des plans verticaux.
