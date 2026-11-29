# imprvd-ya-videos

Montage vidéo en code, motion design et studio IA. Interface : `python imprvd.py --help`.

| Besoin | Lire |
|---|---|
| Écrire le script d'une vidéo | `skills/imprvd-script/SKILL.md` |
| Monter et livrer une vidéo | `skills/imprvd-montage/SKILL.md`, `docs/montage.md` |
| Générer avec l'IA | `skills/imprvd-studio/SKILL.md`, `docs/studio.md` |
| Motion design | `skills/imprvd-motion/SKILL.md` |
| Textes Facebook, Instagram, LinkedIn, TikTok | `skills/imprvd-reseaux/SKILL.md`, `docs/reseaux.md` |
| Créer une marque | `skills/imprvd-marque/SKILL.md` |

Toujours : style professionnel (`skills/imprvd-style/SKILL.md`) ; aperçu relu avant rendu ; `livrer` après le rendu et transmettre son rapport ; aucun fait inventé à l'écran ; aucune dépense IA sans accord explicite ;
ne jamais demander, afficher ni committer une clé :
la connecter avec `python imprvd.py cle connecter` (ou l'outil MCP `connecter_openrouter`).

## Développer
- Code en français (noms, messages), sobre, sans argot. Les textes à l'écran suivent le brief et la marque.
- Tests : `python -m unittest discover -s tests` et `npm run test:motion`.
- Après toute modification de `motion/` : `npm run motion`.
