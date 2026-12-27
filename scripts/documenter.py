"""Écrit llms.txt et docs/styles.md depuis les catalogues de styles : python scripts/documenter.py (--verifier dans les tests)."""
import pathlib
import sys

RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE))
from moteur import films, styles  # noqa: E402

DEPOT = "https://github.com/ImprovedAgency/imprvd-ya-videos"

LLMS = """# imprvd-ya-videos

> Un outil pour vous, l'IA : fabriquer avec une personne une vraie vidéo courte (MP4 avec musique et bruitages). Six styles filmés, avec ses vidéos ou photos, douze styles sans rien filmer, et la possibilité d'en modifier un ou d'en créer un pour son sujet. Ce fichier suffit pour commencer, même pour une petite IA.

## Règles, dans tous les cas
1. La personne choisit le style. Proposer trois styles, en recommander un avec la raison, attendre sa réponse.
2. Ne rien inventer : prix, date, chiffre, nom, adresse, lien, téléphone, citation. S'il manque une information, la demander. Quatre questions au plus, en une seule fois.
3. Montrer l'aperçu et le corriger avant le rendu.
4. Les personnes à l'écran ressemblent au public de la vidéo : pays, âge, métier, décor, vêtements. Demander où vit ce public. D'abord des gens filmés avec leur accord ; sinon le dire avant de prendre un plan libre ou une image d'IA.
5. Parler à la personne avec des mots simples, dans sa langue.
6. Partir de son sujet, pas d'un modèle : un objet, un geste, un lieu de son métier. Le style fourni est un point de départ (voir « Modifier ou créer un style »).

## Les questions
- Avez-vous des vidéos ou des photos ?
- Quel est le sujet, et le message principal ?
- Que doit faire la personne qui regarde (venir, écrire, acheter) ? Quel contact afficher ?
- Où sera publiée la vidéo ? (9:16 pour Reels, TikTok et statuts ; 16:9 pour YouTube)

## Cas 1 : vous pouvez lancer des commandes (Claude Code, Codex, Cursor, Gemini CLI…)
Il faut Python 3.10+, Node.js 22+, FFmpeg et Google Chrome.
```
git clone {depot}
cd imprvd-ya-videos
python imprvd.py installer --python
python imprvd.py styles
python imprvd.py questions --sujet "..." --style F2
```
Mettre les vidéos dans `mes-videos/film/rushes/` et les photos dans `mes-videos/film/images/`, écrire `film.txt` (format plus bas), puis :
```
python imprvd.py film mes-videos/film --fichier film.txt
```
La commande répond par une image d'aperçu, ou par des questions à poser. Ouvrir l'image, corriger, la montrer, puis :
```
python imprvd.py film mes-videos/film --rendre
```
La vidéo, la couverture et le rapport de contrôle sont dans `mes-videos/film/livraison/`. Transmettre le rapport.

## Cas 2 : vous avez les outils du connecteur (styles, questions, creer_film…)
Dans l'ordre : `questions`, `styles`, `page_depot` si la personne a des vidéos et que le connecteur est en ligne, `creer_film`, montrer l'image, `rendre`, `etat_travail` jusqu'à « terminé », `livrer`.

## Cas 3 : vous ne pouvez ni lancer de commande ni appeler d'outil
Vous ne pouvez pas fabriquer le MP4 : le dire. Poser les questions, faire choisir le style, écrire le film au format ci-dessous, puis demander à la personne de le coller dans le premier encadré de l'atelier et de toucher « Répartir en scènes » : {atelier}
La page fabrique la vidéo dans son navigateur ; chaque scène s'y corrige dans des cases. Les styles F1 et F3, qui découpent une personne, demandent le cas 1 ou 2.

## Modifier ou créer un style (cas 1, ou connecteur local)
Quand aucun style ne raconte vraiment le sujet, ou que la personne veut quelque chose d'unique : lire `skills/creer-style/SKILL.md` en entier, puis
```
python imprvd.py styles copier --dossier mes-videos/film --styles papier-dechire
python imprvd.py styles verifier --dossier mes-videos/film
```
Le premier copie un style (ou un fichier vierge, sans `--styles`) dans `mes-videos/film/style.js`, à modifier librement ; le second le contrôle et dessine toutes ses scènes dans une image à regarder. Dans le film : `style: sur-mesure`. Un dessin propre à une scène s'appelle avec `dessin: son-nom`. Exemple complet : `exemples/style-sur-mesure/`. Connecteur local : outil `style_sur_mesure`.

## Des images ou des vidéos réalistes
Si vous ne savez pas en générer, une deuxième IA le fait : la personne connecte une clé OpenRouter ou Gemini (`python imprvd.py cle connecter`, ou avec `--fournisseur gemini`), jamais dans la conversation. Devis, accord avec un plafond, images, validation, puis vidéos. Les plans générés servent dans tous les styles filmés : `media = plan01`. Lire `docs/studio.md`.

## Le format d'un film
Une ligne par réglage ou par scène : `nom: morceau | morceau | champ = valeur`. Un mot entre *étoiles* ressort. De 4 à 7 scènes, 12 mots au plus par phrase. La ligne `faits:` reçoit les mots exacts de la personne : tout chiffre, nom ou lien affiché doit s'y trouver.

Style filmé (F2) :
```
{filme}
```
Style simple (5) :
```
{simple}
```

## Styles filmés
{liste_films}

Scènes des styles filmés, morceaux dans l'ordre :
{scenes_films}

## Styles simples, sans rien filmer
{liste_simples}

Scènes des styles simples, morceaux dans l'ordre :
{scenes_simples}

## Aller plus loin
- [Consignes pour les agents]({depot}/blob/main/AGENTS.md) : quel skill lire selon la demande.
- [Styles en détail]({depot}/blob/main/docs/styles.md) : ambiances et images.
- [Connecteur]({depot}/blob/main/docs/connecteur.md) : l'ajouter à Claude, ChatGPT et aux autres.
- [Les usages]({depot}/blob/main/docs/usages.md) : qui fait quoi, ce qui se modifie, ce qui est vérifié.
- [Montage détaillé]({depot}/blob/main/docs/montage.md) : rush face caméra, sous-titres, plans d'illustration.
"""

SIMPLES = {  # l'ordre des morceaux compris par le format texte des styles simples
    "accroche": "phrase | petite ligne au-dessus", "mot": "1 ou 2 mots | légende", "liste": "titre | point | point | point", "etapes": "titre | étape | étape | étape",
    "chiffre": "nombre | unité | ce qu'il mesure", "comparaison": "avant | après", "message": "question reçue | réponse", "ecran": "phrase | titre de l'écran | ligne | ligne | [Bouton]",
    "image": "fichier | légende", "citation": "phrase réellement dite | auteur", "fin": "phrase | bouton"}


def _exemple_filme():
    return "\n".join(x for x in films.exemple_texte("pulsation-cinema").splitlines() if not x.startswith("#")).strip()


def llms():
    f, s = films.catalogue(), styles.catalogue()
    simple = ("style: affiche-suisse\nmarque: Musée Horizon\nfaits: 12 salles, une seule exposition. Ouvert le dimanche. musee-horizon.example\n"
              "accroche: Voir *plus grand*\nchiffre: 12 | salles | une seule exposition\nliste: Le *dimanche* | Visite libre | Atelier pour enfants\nfin: Entrez, *c'est ouvert* | musee-horizon.example")
    return LLMS.format(
        depot=DEPOT, atelier=s["atelier"], filme=_exemple_filme(), simple=simple,
        liste_films="\n".join(f"- F{n} `{x['id']}`, {x['nom']} : {x['phrase']} Pour : {', '.join(x['pour'])}. À fournir : {x['besoins']['conseil']} Scènes : {', '.join(x['modeles'])}." for n, x in enumerate(f["styles"], 1)),
        scenes_films="\n".join(f"- `{k}` : {' | '.join(m['ordre'] + ([m['liste'] + (' (' + ', '.join(m['sous']) + ')' if m.get('sous') else '') + ' | …'] if m.get('liste') else []))}. {m['role']}." for k, m in f["modeles"].items()),
        liste_simples="\n".join(f"- {n} `{x['id']}`, {x['nom']} : {x['phrase']}" for n, x in enumerate(s["styles"], 1)),
        scenes_simples="\n".join(f"- `{k}` : {v}. {s['modeles'][k]['role']}" for k, v in SIMPLES.items()))


def page_styles():
    f, s = films.catalogue(), styles.catalogue()
    l = ["# Les styles", "", "La personne choisit toujours. Pour les voir bouger : [l'atelier](" + s["atelier"] + "), ou `python imprvd.py atelier --ouvrir` sur l'ordinateur.", "",
         "## Six styles filmés", "", "Avec vos vidéos ou vos photos. Le meilleur rendu.", "", "![Les six styles filmés](images/styles-filmes.jpg)", "",
         "| | Style | Ce qu'on voit | Pour | À fournir | Ambiances |", "|---|---|---|---|---|---|"]
    l += [f"| F{n} | [{x['nom']}](../skills/style-{x['id']}/SKILL.md) | {x['phrase']} | {', '.join(x['pour'])} | {x['besoins']['conseil']} | {', '.join(a['nom'] for a in x['ambiances'].values())} |" for n, x in enumerate(f["styles"], 1)]
    l += ["", "## Douze styles simples", "", "Du texte suffit. Le résultat est plus modeste, prêt en quelques minutes.", "", "![Les douze styles simples](images/styles-simples.jpg)", "",
          "| | Style | Ce qu'on voit | Pour | Ambiances |", "|---|---|---|---|---|"]
    l += [f"| {n} | {x['nom']} | {x['phrase']} | {', '.join(x['pour'])} | {', '.join(x['ambiances'].values())} |" for n, x in enumerate(s["styles"], 1)]
    l += ["", "## Un style à vous", "", "Une IA qui peut lancer des commandes, ou le connecteur local, peut copier n'importe lequel de ces styles et le modifier, ou en écrire un pour un film : [creer-style](../skills/creer-style/SKILL.md).",
          "", "![Un style écrit pour un coursier](images/style-sur-mesure.jpg)", "", "Dans chaque style, la musique et les bruitages sont calculés par le projet : aucun droit à payer. Les couleurs peuvent venir de la marque (`couleurs: #112233 #FFAA00`).",
          "", "Page écrite par `python scripts/documenter.py` depuis les catalogues.", ""]
    return "\n".join(l)


def main():
    sortie = {RACINE / "llms.txt": llms(), RACINE / "docs" / "styles.md": page_styles()}
    if "--verifier" in sys.argv:
        vieux = [p.name for p, t in sortie.items() if not p.is_file() or p.read_text(encoding="utf8") != t]
        if vieux:
            sys.exit(f"À réécrire avec « python scripts/documenter.py » : {', '.join(vieux)}")
        return
    for p, t in sortie.items():
        p.write_text(t, encoding="utf8", newline="\n")
        print(p.relative_to(RACINE), len(t))


if __name__ == "__main__":
    main()
