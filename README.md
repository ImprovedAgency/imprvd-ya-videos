# imprvd-ya-videos

Un outil pour votre IA. Il donne à Claude, ChatGPT, Codex ou Gemini ce qu'il leur manque pour fabriquer de vraies vidéos courtes :
des styles travaillés, une méthode, des règles, et un moteur qui sort un MP4 avec sa musique et ses bruitages.
Votre IA s'en sert tel quel, modifie un style, ou en crée un pour votre sujet.

![Six styles filmés](docs/images/styles-filmes.jpg)

![Un style écrit pour un seul film : le bordereau d'un coursier](docs/images/style-sur-mesure.jpg)

En haut, six styles fournis. En dessous, un style écrit pour un seul film, celui d'un coursier fictif : chaque scène est un feuillet de son bordereau
([le film et son code](exemples/style-sur-mesure)). C'est l'usage principal du projet : partir de votre sujet, pas d'un modèle tout fait.

**Six styles filmés**, avec vos vidéos ou vos photos : collage vivant, pulsation cinéma, arrêt héros, enquête documentaire,
planche contact, galerie. **Douze styles simples**, avec du texte seulement. Tous sont dans [docs/styles.md](docs/styles.md).
Les personnes de ces exemples sont des personnages créés par IA (plans libres de Coverr) ; les marques sont fictives.

C'est toujours la personne qui choisit le style. Un prix, une date, un nom ou un chiffre qui manque est demandé, jamais inventé.

## Par où commencer

| Vous avez | Faites ceci |
|---|---|
| Claude Code, Codex, Cursor, Gemini CLI | Donnez le lien de ce dépôt : « Fabrique ma vidéo avec ce projet, commence par lire llms.txt. » |
| Claude Desktop, ChatGPT pour ordinateur | Installez le connecteur local ([docs/connecteur.md](docs/connecteur.md)). |
| Claude ou ChatGPT, web ou téléphone | Ajoutez le connecteur en ligne, à héberger une fois pour toute l'équipe ([docs/connecteur.md](docs/connecteur.md)). |
| Aucune IA, ou une IA qui ne sait que discuter | En complément : [l'atelier](https://skills.improved.agency/videos/atelier/), dans le navigateur. Rien n'est envoyé. |

## Combien d'IA faut-il ?

| Ce que vous voulez | Il faut |
|---|---|
| Un film de texte animé, ou monté avec vos vidéos et vos photos | Une IA : la vôtre. Elle écrit, choisit avec vous, fabrique. Rien d'autre à payer. |
| Un style à vous, un dessin propre à votre sujet | La même. Elle écrit le code du style et vérifie l'image : skill [creer-style](skills/creer-style/SKILL.md). |
| Des images ou des vidéos réalistes de personnes, de lieux, de produits | Deux : la vôtre, plus une qui sait filmer. Connectez une clé **OpenRouter** ou **Gemini** ([docs/studio.md](docs/studio.md)). |
| Un film rapide, sans IA | Aucune : l'atelier, dans le navigateur. |

Claude et ChatGPT écrivent le film et dirigent. Ils ne tournent pas une scène avec de vraies personnes : c'est le rôle de la deuxième IA.
Tous les usages, ce que chacun permet de modifier et ce qui est vérifié : [docs/usages.md](docs/usages.md).

L'atelier fabrique dans le navigateur les douze styles simples et quatre styles filmés. Collage vivant et arrêt héros découpent
une personne : ils demandent l'ordinateur ou le serveur.

## Sur son ordinateur

Il faut Python 3.10+, Node.js 22+, FFmpeg et Google Chrome.

```
python imprvd.py installer --python
python imprvd.py styles                                   # les dix-huit styles
python imprvd.py film mes-videos/cafe --fichier film.txt   # aperçu en image, ou questions à poser
python imprvd.py film mes-videos/cafe --style F5           # essayer un autre style
python imprvd.py film mes-videos/cafe --rendre             # MP4, couverture et rapport dans livraison/
python imprvd.py styles copier --dossier mes-videos/cafe --styles F2   # une copie du style, à modifier pour ce film
```

`film.txt`, avec les vidéos dans `mes-videos/cafe/rushes/` :

```
style: pulsation-cinema
marque: Café Horizon
media: machine = rushes/machine.mp4 | feu = rushes/feu.mp4 | grains = rushes/grains.mp4 | tasse = rushes/tasse.mp4
faits: On torréfie avant l'aube, 14 minutes à feu lent. Site cafe-horizon.example.
accroche: Avant l'aube, on *torréfie*.
chiffre: 14 | min | de torréfaction lente
fin: Torréfié chaque matin | contact = cafe-horizon.example
```

## Montage détaillé

Pour un rush face caméra monté plan par plan : B-roll calé sur les mots, sous-titres karaoké, notifications, vignettes, 22 mouvements
de caméra, 12 transitions, formats 9:16, 4:5, 1:1 et 16:9.

```
python imprvd.py nouveau mes-videos/essai --marque exemple
python imprvd.py transcrire mes-videos/essai/rushes/face.mov --marque exemple --sortie mes-videos/essai/rushes/face.mots.json
python imprvd.py derusher mes-videos/essai/rushes/face.mov --mots mes-videos/essai/rushes/face.mots.json
# écrire mes-videos/essai/montage.json (voir docs/montage.md)
python imprvd.py verifier mes-videos/essai
python imprvd.py apercu mes-videos/essai
python imprvd.py rendre mes-videos/essai --qualite draft
python imprvd.py livrer mes-videos/essai --voix   # vidéo, couverture, SRT et rapport dans livraison/
```

Les rushs originaux ne sont jamais modifiés. La transcription utilise le modèle `small` ; `--modele large-v3-turbo` est meilleur et se
télécharge au premier usage. Toujours relire le texte transcrit : les noms propres et certaines phrases sortent parfois faux.

## Studio IA : connecter la deuxième IA

Deux services au choix. **OpenRouter** : un seul compte pour tous les modèles, un plafond de dépense posé sur la clé. **Gemini** : votre clé Google AI Studio.

```
python imprvd.py cle connecter --limite 5
```

```
python imprvd.py cle connecter --fournisseur gemini
```

Pour Gemini, une page s'ouvre sur votre ordinateur : y coller la clé créée sur https://aistudio.google.com/apikey. Une clé Gemini n'a pas de plafond ici : le budget accepté avant chaque génération protège.

Pour OpenRouter, le navigateur s'ouvre sur son site : se connecter (ou créer un compte), vérifier le plafond de dépense, cliquer
« Autoriser ». La clé est créée pour cet ordinateur et rangée hors du dépôt (`~/.config/imprvd-ya-videos/cle.env`,
`%APPDATA%\imprvd-ya-videos\cle.env` sous Windows), lisible par vous seul. Elle n'apparaît jamais à l'écran ni dans
une conversation avec une IA. Dans une IA reliée au serveur MCP, les outils `connecter_openrouter` et `connecter_gemini` donnent les mêmes liens.

- Sans navigateur sur la machine (SSH, conteneur) : `cle connecter --sans-navigateur`, ouvrir le lien sur un autre
  appareil et saisir le code affiché (masqué, valable 10 minutes, inutilisable sans votre ordinateur).
- Avec une clé déjà créée : `cle saisir` (saisie masquée). Vérifier : `cle etat`. Retirer : `cle oublier`.
- Rien n'est dépensé sans devis et `--confirmer`. Le plafond de la clé protège en plus côté OpenRouter.
Sans clé, `studio fiches` exporte les prompts pour Higgsfield ou tout autre outil. Détails : [docs/studio.md](docs/studio.md).

## L'installer comme plugin

Après avoir cloné ce dossier et lancé `python imprvd.py installer --python` :

| Outil | Méthode |
|---|---|
| Claude Code | `claude plugin marketplace add <chemin du dossier>` puis `claude plugin install imprvd-ya-videos@imprvd` |
| Claude.ai (skill) | `python scripts/empaqueter.py`, puis importer `dist/imprvd-ya-videos-skill.zip` dans les skills |
| Claude Desktop | `python scripts/empaqueter.py`, puis ouvrir `dist/imprvd-ya-videos.mcpb` |
| Codex | `codex plugin marketplace add <chemin du dossier>`, puis installer le plugin depuis l'application de bureau |
| Gemini CLI | `gemini extensions install <chemin du dossier>` |
| Antigravity | copier le dossier dans `~/.gemini/config/plugins/imprvd-ya-videos` ; ajouter le serveur MCP dans ses réglages |
| Autres clients MCP | serveur stdio : commande `python`, argument `<chemin>/serveur_mcp/serveur.py` |

Si la commande `python` s'appelle `python3` sur la machine, l'adapter dans les fichiers de configuration MCP.

### Ce qui est vérifié et ce qui ne l'est pas

- Vérifié : les dix-huit styles, un style écrit pour un film (texte et images filmées, 9:16 et 16:9, jusqu'au MP4 pour le premier), le connecteur en ligne dans son image Docker (dépôt, aperçu, rendu, livraison, téléchargement),
  l'atelier dans Chrome (choix, dépôt, lecture, export MP4), le format des fichiers `.mcpb` et du plugin Claude.
- Écrit d'après les documentations, **pas encore installé pour de vrai** : ajout dans Claude Desktop, claude.ai, ChatGPT, Codex,
  Gemini CLI et Antigravity ; atelier dans Safari et Firefox.

## Limites

- Pas de suivi 3D de la caméra (texte collé en perspective sur le sol) : utiliser After Effects ou CapCut.
- Les coupes calées sur un geste (pancartes) se choisissent à l'œil, avec des temps précis.
- Le rendu est lent sur un portable : compter plusieurs minutes pour 30 secondes.
- Le détourage télécharge son modèle au premier usage.
- La musique et les bruitages sont calculés : simples et libres de droits. Pour une vraie chanson, fournir un fichier dont on a les droits (`musique: chemin.mp3`).
- La génération d'images et de vidéos (OpenRouter et Gemini) n'a été testée que contre de faux serveurs : aucun appel payant n'a été fait. Commencer par une seule image.

## Tests

```
python -m unittest discover -s tests
npm run test:motion
```

## Licences

Code sous licence MIT ([LICENSE](LICENSE)).

- **Remotion** (installé par npm, non redistribué) : gratuit pour une personne seule, une association ou une entreprise
  de 3 employés au plus ; au-delà, licence entreprise. Les paquets utilitaires sont déclarés MIT sur npm, mais la
  licence du dépôt ne les distingue pas. À vérifier avant un usage commercial : https://www.remotion.dev/docs/license
- **Mediabunny** et son encodeur AAC (dans `docs/atelier.js`) : licence MPL 2.0, sources sur https://github.com/Vanilagy/mediabunny
- **HyperFrames**, **GSAP**, polices **Fontsource** : voir leurs licences respectives.
- **Higgsfield** est un produit tiers, sans lien avec ce projet.

Les marques livrées (`exemple`, `editorial`, `improved`) sont des modèles sans coordonnées réelles. Les vôtres,
placées dans `marques/` ou dans le dossier d'une vidéo (`mes-videos/` est ignoré), ne sont jamais suivies par git.
