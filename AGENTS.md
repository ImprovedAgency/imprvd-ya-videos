# imprvd-ya-videos

Vidéos courtes depuis un texte simple, montage, motion design et studio IA. Interface : `python imprvd.py --help`.

Première demande de vidéo : lire `llms.txt` (règles, questions, styles, format d'un film). La personne choisit le style ; toute information manquante se demande, jamais ne s'invente.

| Besoin | Lire |
|---|---|
| Demander ce qui manque, proposer les styles | `skills/choisir-style-video/SKILL.md`, `docs/styles.md` |
| Un film qui ne ressemble à aucun autre : modifier un style, en créer un, dessiner un objet | `skills/creer-style/SKILL.md`, `exemples/style-sur-mesure/` |
| Trouver une idée, préparer un tournage | `skills/trouver-idee-video/SKILL.md` |
| Film avec ses vidéos ou photos (F1 à F6) | `skills/style-<style>/SKILL.md` : `collage-vivant`, `pulsation-cinema`, `arret-heros`, `enquete-documentaire`, `planche-contact`, `galerie-elegance` |
| Film sans rien filmer (1 à 12) | `skills/films-texte-simple/SKILL.md` |
| Présenter une application ou un site | `skills/presenter-application/SKILL.md` |
| Écrire le script d'une vidéo | `skills/imprvd-script/SKILL.md` |
| Monter et livrer une vidéo | `skills/imprvd-montage/SKILL.md`, `docs/montage.md` |
| Générer avec l'IA | `skills/imprvd-studio/SKILL.md`, `docs/studio.md` |
| Motion design | `skills/imprvd-motion/SKILL.md` |
| Textes Facebook, Instagram, LinkedIn, TikTok | `skills/imprvd-reseaux/SKILL.md`, `docs/reseaux.md` |
| Créer une marque | `skills/imprvd-marque/SKILL.md` |
| Installer dans une IA, connecteur | `docs/connecteur.md` |
| À quoi sert le projet, qui fait quoi, ce qui est vérifié | `docs/usages.md` |

Le projet est d'abord un outil pour vous, l'IA : les styles sont des points de départ, à prendre tels quels ou à modifier selon le sujet. L'atelier web est un complément.

Toujours : style professionnel (`skills/imprvd-style/SKILL.md`) ; aperçu relu avant rendu ; `livrer` après le rendu et transmettre son rapport ; aucun fait inventé à l'écran ; aucune dépense IA sans accord explicite ;
ne jamais demander, afficher ni committer une clé :
la connecter avec `python imprvd.py cle connecter` (OpenRouter ; ajouter `--fournisseur gemini` pour une clé Gemini), ou les outils MCP `connecter_openrouter` et `connecter_gemini`.

## Développer
- Code en français (noms, messages), sobre, sans argot. Les textes à l'écran suivent le brief et la marque.
- Tests : `python -m unittest discover -s tests` et `npm run test:motion`.
- Après toute modification de `motion/` : `npm run motion`, et committer `docs/atelier.js` (l'atelier web).
- Après toute modification d'un catalogue de styles : `python scripts/documenter.py` (réécrit `llms.txt` et `docs/styles.md`).
