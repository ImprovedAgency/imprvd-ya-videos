# À quoi sert ce projet, et comment le modifier

## L'idée
Une IA qui fabrique une vidéo toute seule donne souvent la même chose : un fond dégradé, un titre qui apparaît en fondu, une icône par ligne.
Ce projet lui donne des styles dessinés, une méthode, des règles et un moteur de rendu. Elle peut prendre un style tel quel, le modifier, ou en
écrire un pour un seul film. La personne choisit ; rien n'est inventé à l'écran.

Le navigateur sert en plus, pour qui n'a pas d'IA. Il n'y a pas d'IA dedans : c'est le même moteur de dessin. La page range vos phrases en scènes selon des règles simples ; elle n'écrit pas à votre place.

## Les usages

| | Usage | IA nécessaires | Ce qu'on peut faire | Ce qu'on peut modifier |
|---|---|---|---|---|
| 1 | IA avec accès aux commandes (Claude Code, Codex, Cursor, Gemini CLI) | la vôtre | tout | textes, couleurs, styles, dessins, moteur |
| 2 | Connecteur local (Claude Desktop, ChatGPT pour ordinateur) | la vôtre | tout, sauf changer le moteur | textes, couleurs, styles, dessins |
| 3 | Connecteur en ligne, hébergé par l'équipe (web, téléphone) | la vôtre | les dix-huit styles, le dépôt des vidéos, le rendu | textes, couleurs, ambiances |
| 4 | Studio IA, avec 1 ou 2 | la vôtre, plus OpenRouter ou Gemini | images et vidéos réalistes, puis montage dans n'importe quel style filmé | personnages, lieux, caméra, lumière, et tout le reste |
| 5 | Montage détaillé d'un rush face caméra, avec 1 ou 2 | la vôtre | coupes, sous-titres, plans d'illustration calés sur les mots | chaque plan |
| 6 | Atelier dans le navigateur | aucune | douze styles simples, quatre styles filmés ; on écrit normalement, la page répartit en scènes | textes, couleurs, ambiances, médias |
| 7 | IA qui ne sait que discuter, plus l'atelier | une, gratuite ou non | l'IA écrit le film, la personne le colle dans l'atelier | comme 6 |

Un style écrit pour un film est du code : le connecteur en ligne ne l'accepte pas, par sécurité.

## Modifier, du plus simple au plus libre

1. **Un mot, un chiffre, l'ordre** : changer la ligne dans `film.txt`, relancer `film`. Ou le dire à l'IA.
2. **Les couleurs** : `couleurs: #112233 #FFAA00`, une ambiance du style, ou une marque.
3. **Un autre style avec le même texte** : `python imprvd.py film <dossier> --style F5`.
4. **Un dessin propre à une scène** : `dessin: trajet` sous la scène, le dessin dans `style.js`.
5. **Un style changé** : `styles copier`, modifier `style.js`, `styles verifier`, puis `style: sur-mesure` dans le film.
6. **Un style neuf** : la même chose, en partant de `vierge` ou `vierge-filme`.
7. **Un style pour tout le monde** : voir « Ajouter un style au projet ».

Les étapes 4 à 6 sont expliquées dans [creer-style](../skills/creer-style/SKILL.md), avec un exemple complet dans [exemples/style-sur-mesure](../exemples/style-sur-mesure).
Un `style.js` réussi se reprend dans un autre film : `styles copier --dossier <nouveau> --styles <dossier de l'ancien>`.

## Où est quoi

| Dossier | Rôle |
|---|---|
| `llms.txt`, `AGENTS.md`, `skills/` | ce que l'IA lit : règles, méthode, quel document ouvrir |
| `imprvd.py`, `moteur/` | commandes, lecture du film, contrôle des faits, son, rendu, livraison |
| `motion/styles/`, `motion/films/` | les dix-huit styles, leurs outils de dessin, les fichiers vierges |
| `moteur/surmesure.py`, `scripts/style.mjs` | les styles écrits pour un film : copie, contrôle, assemblage |
| `studio/` | la deuxième IA : OpenRouter (`openrouter.py`), Gemini (`gemini.py`), devis et génération |
| `serveur_mcp/` | connecteur local (`serveur.py`) et en ligne (`enligne.py`) |
| `motion/atelier/`, `docs/index.html`, `docs/atelier.js` | l'atelier du navigateur |

### Ajouter un style au projet
Partir d'un `style.js` éprouvé, le placer dans `motion/styles/` ou `motion/films/` avec un nouvel `id`, le déclarer dans `index.js` et `catalogue.json` du même
dossier, puis `npm run motion`, `python scripts/documenter.py` et les tests. Pour un style filmé, écrire aussi son `skills/style-<id>/SKILL.md`.

## Vérifié, pas encore vérifié

| | État |
|---|---|
| Commandes, dix-huit styles, rendu MP4 | vérifié |
| Style écrit pour un film | vérifié jusqu'au MP4 en 9:16, en image pour le 16:9 et les styles filmés |
| Connecteur local | protocole et outils testés ; installation dans Claude Desktop et ChatGPT pas encore faite pour de vrai |
| Connecteur en ligne | vérifié dans son image Docker ; pas encore ajouté à un vrai compte Claude ou ChatGPT |
| Images et vidéos par OpenRouter ou Gemini | testées contre de faux serveurs ; aucune génération payante faite. Commencer par une image |
| Atelier | vérifié dans Chrome, sur ordinateur et en taille téléphone ; pas dans Safari ni Firefox |
