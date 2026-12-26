# imprvd-ya-videos

Fabriquer de vraies vidéos courtes, seul ou avec n'importe quelle IA : Reels, TikTok, publicités, YouTube.
On choisit un style, on écrit quelques lignes, on obtient un MP4 avec sa musique et ses bruitages.

![Six styles filmés](docs/images/styles-filmes.jpg)

**Six styles filmés**, avec vos vidéos ou vos photos : collage vivant, pulsation cinéma, arrêt héros, enquête documentaire,
planche contact, galerie. **Douze styles simples**, avec du texte seulement. Tous sont dans [docs/styles.md](docs/styles.md).
Les personnes de ces exemples sont des personnages créés par IA (plans libres de Coverr) ; les marques sont fictives.

C'est toujours la personne qui choisit le style. Un prix, une date, un nom ou un chiffre qui manque est demandé, jamais inventé.

## Par où commencer

| Vous avez | Faites ceci |
|---|---|
| Juste un navigateur | Ouvrez [l'atelier](https://improvedagency.github.io/imprvd-ya-videos/) : choisir, déposer, écrire, enregistrer. Rien n'est envoyé. |
| Claude Code, Codex, Cursor, Gemini CLI | Donnez le lien de ce dépôt : « Fabrique ma vidéo avec ce projet, commence par lire llms.txt. » |
| Claude Desktop, ChatGPT pour ordinateur | Installez le connecteur local ([docs/connecteur.md](docs/connecteur.md)). |
| Claude ou ChatGPT, web ou téléphone | Ajoutez le connecteur en ligne, à héberger une fois pour toute l'équipe ([docs/connecteur.md](docs/connecteur.md)). |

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

## Studio IA : connecter OpenRouter sans coller sa clé

```
python imprvd.py cle connecter --limite 5
```

Le navigateur s'ouvre sur OpenRouter : se connecter (ou créer un compte), vérifier le plafond de dépense, cliquer
« Autoriser ». La clé est créée pour cet ordinateur et rangée hors du dépôt (`~/.config/imprvd-ya-videos/cle.env`,
`%APPDATA%\imprvd-ya-videos\cle.env` sous Windows), lisible par vous seul. Elle n'apparaît jamais à l'écran ni dans
une conversation avec une IA. Dans une IA reliée au serveur MCP, l'outil `connecter_openrouter` donne le même lien.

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

- Vérifié : les dix-huit styles, le connecteur en ligne dans son image Docker (dépôt, aperçu, rendu, livraison, téléchargement),
  l'atelier dans Chrome (choix, dépôt, lecture, export MP4), le format des fichiers `.mcpb` et du plugin Claude.
- Écrit d'après les documentations, **pas encore installé pour de vrai** : ajout dans Claude Desktop, claude.ai, ChatGPT, Codex,
  Gemini CLI et Antigravity ; atelier dans Safari et Firefox.

## Limites

- Pas de suivi 3D de la caméra (texte collé en perspective sur le sol) : utiliser After Effects ou CapCut.
- Les coupes calées sur un geste (pancartes) se choisissent à l'œil, avec des temps précis.
- Le rendu est lent sur un portable : compter plusieurs minutes pour 30 secondes.
- Le détourage télécharge son modèle au premier usage.
- La musique et les bruitages sont calculés : simples et libres de droits. Pour une vraie chanson, fournir un fichier dont on a les droits (`musique: chemin.mp3`).
- La génération IA n'a été testée que contre un faux serveur : aucun appel payant n'a été fait.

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
