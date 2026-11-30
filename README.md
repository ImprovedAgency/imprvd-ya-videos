# imprvd-ya-videos

Montage vidéo en code, motion design et studio IA, pensé pour des contenus en français produits au Cameroun :
Reels, TikTok, publicités, spots immobiliers, coulisses, formats talk.

- **Montage multi-pistes** : rush face caméra avec son, B-roll calé sur les mots, sous-titres karaoké, appel et
  notification en incrustation, vignette, trois bandes, habillage de marque, carte de fin, musique baissée sous la voix.
- **Formats** 9:16, 4:5, 1:1, 16:9.
- **Caméra et image** : 25 mouvements simulés (dont rampe de vitesse, secousse, tonneau), 6 rendus, 12 transitions (dont « coupe »), mots géants calés sur la voix.
- **Motion façon Remotion** : `interpolate`, `spring`, `Easing`, `sequence`, avec `@remotion/paths`, `noise` et `shapes`.
- **Studio IA** : genres, caméras, optiques, lumières, personnages constants, images et vidéos via OpenRouter.
- **Écriture** : script depuis un brief, textes Facebook, Instagram, LinkedIn et TikTok vérifiés, style professionnel.
- **Pour les IA** : plugin, skills, serveur MCP et schéma JSON du montage.

## Démarrer avec seulement ce lien

Donner le lien de ce dépôt à son IA (Claude Code, Codex, Gemini CLI...) et lui dire :
« Installe ce projet, puis aide-moi à faire une vidéo. » L'IA clone le dépôt, lance l'installation, et
pour l'IA générative ouvre la connexion OpenRouter : il suffit de cliquer « Autoriser ». Aucune clé à copier.

## Installation

Il faut Python 3.10+, Node.js 22+, FFmpeg et Google Chrome.

```
python imprvd.py installer --python
```

## Première vidéo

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

Les rushs originaux ne sont jamais modifiés. Les médias sont reliés au projet sans copie quand ils sont sur le même disque
(sinon copiés). La transcription utilise le modèle `small` ; `--modele large-v3-turbo` est meilleur et se télécharge au
premier usage. Toujours relire le texte transcrit : les noms propres et certaines phrases sortent parfois faux.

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

## L'installer dans une IA

Après avoir cloné ou copié ce dossier, lancer `python imprvd.py installer`.
Si la commande `python` s'appelle `python3` sur la machine, l'adapter dans les fichiers de configuration MCP.

| Outil | Méthode |
|---|---|
| Claude Code | `claude plugin marketplace add <chemin du dossier>` puis `claude plugin install imprvd-ya-videos@imprvd` |
| Claude.ai (skill) | `python scripts/empaqueter.py`, puis importer `dist/imprvd-ya-videos-skill.zip` dans les skills |
| Claude Desktop, autres clients MCP | déclarer un serveur stdio : commande `python`, argument `<chemin>/serveur_mcp/serveur.py` |
| Codex | `codex plugin marketplace add <chemin du dossier>`, puis installer le plugin depuis l'application de bureau |
| ChatGPT bureau | ajouter le serveur MCP stdio ci-dessus dans les réglages « MCP servers » |
| Gemini CLI | `gemini extensions install <chemin du dossier>` |
| Antigravity | copier le dossier dans `~/.gemini/config/plugins/imprvd-ya-videos` ; ajouter le serveur MCP dans ses réglages |

Configuration Codex manuelle (`~/.codex/config.toml`) :

```toml
[mcp_servers.imprvd]
command = "python"
args = ["C:/chemin/vers/imprvd-ya-videos/serveur_mcp/serveur.py"]
```

### Ce qui est vérifié et ce qui ne l'est pas

- Vérifié ici : manifeste Claude (`claude plugin validate`), échange MCP (tests), contenu du zip.
- Écrit d'après les documentations consultées le 27/11/2026, **pas encore installé pour de vrai** : Codex, ChatGPT,
  Gemini CLI (remplacé en partie par Antigravity CLI depuis juin 2026), Antigravity, import sur claude.ai.
- **ChatGPT sur le web** n'exécute pas de programme local : il faudrait héberger le serveur MCP en HTTPS (non fourni).
  Dans un chat en ligne, le skill sert à écrire le montage et les prompts ; le rendu se fait sur l'ordinateur.

## Limites

- Pas de suivi 3D de la caméra (texte collé en perspective sur le sol) : utiliser After Effects ou CapCut.
- Les coupes calées sur un geste (pancartes) se choisissent à l'œil, avec des temps précis.
- Le rendu est lent sur un portable : compter plusieurs minutes pour 30 secondes.
- Le détourage (`rembg`) télécharge son modèle au premier usage.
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
- **HyperFrames**, **GSAP**, polices **Fontsource** : voir leurs licences respectives.
- **Higgsfield** est un produit tiers, sans lien avec ce projet.

Les marques livrées (`exemple`, `editorial`, `improved`) sont des modèles sans coordonnées réelles. Les vôtres,
placées dans `marques/` ou dans le dossier d'une vidéo (`mes-videos/` est ignoré), ne sont jamais suivies par git.
