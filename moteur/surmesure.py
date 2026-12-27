"""Style sur mesure : <dossier du film>/style.js, copié d'un style du projet puis modifié, ou écrit de zéro.

Le fichier n'est lu que pour ce film ; les styles livrés avec le projet ne changent pas. Mode d'emploi : skills/creer-style/SKILL.md.
"""
import hashlib
import json
import pathlib
import re

from . import films, styles
from .commun import RACINE, Erreur, ecrire_json, lancer, lire_json

NOM = "style.js"
GUIDE = "skills/creer-style/SKILL.md"
_FICHES = {}


def _empreinte(fichiers):
    h = hashlib.sha1()
    for f in fichiers:
        f = pathlib.Path(f)
        h.update(str(f).encode() + (f.read_bytes() if f.is_file() else b"absent"))
    return h.hexdigest()


def fiche(dossier, exiger=False):
    """Le style sur mesure du dossier, assemblé et contrôlé ; None s'il n'y en a pas."""
    base = pathlib.Path(dossier).resolve()
    source = base / NOM
    if not source.is_file():
        if exiger:
            raise Erreur(f"Pas de {NOM} dans {base}. En créer un : python imprvd.py styles copier --styles <style> --dossier {base}")
        return None
    cache, moteur = base / "projet" / "style" / "fiche.json", base / "projet" / "style" / "moteur.js"
    communs = [styles.DIST / "imprvd-styles.js", styles.DIST / "imprvd-films.js", RACINE / "scripts" / "style.mjs"]
    if source not in _FICHES and cache.is_file() and moteur.is_file():
        _FICHES[source] = lire_json(cache)
    connue = _FICHES.get(source)
    if connue and moteur.is_file() and connue["empreinte"] == _empreinte([*connue["sources"], *communs]):
        return connue
    moteur.parent.mkdir(parents=True, exist_ok=True)
    lu = json.loads(lancer(["node", str(RACINE / "scripts" / "style.mjs"), str(base), str(moteur)], timeout=120).stdout.decode("utf8").strip().splitlines()[-1])
    if lu["problemes"]:
        raise Erreur(f"{NOM} à corriger :\n- " + "\n- ".join(lu["problemes"]) + f"\nContrat d'un style : {GUIDE}")
    lu.update(moteur=str(moteur), empreinte=_empreinte([*lu["sources"], *communs]))
    ecrire_json(cache, lu)
    _FICHES[source] = lu
    return lu


def pour(dossier, ident):
    """La fiche du style sur mesure si le film s'en sert (même identifiant de départ), sinon None."""
    f = fiche(dossier) if dossier else None
    return f if f and f["id"] == ident else None


def traduire(dossier, film):
    """« style: sur-mesure », ou aucun style : le film prend celui de style.js."""
    perso = lambda x: styles._simple(x) in ("surmesure", "monstyle", "stylejs")
    texte = isinstance(film, str) and not film.lstrip().startswith("{")
    donnees = None if texte else json.loads(film) if isinstance(film, str) else film
    ligne = re.search(r"^[ \t]*style[ \t]*:[ \t]*(.*)$", film, re.M | re.I) if texte else None
    voulu = (ligne.group(1).strip() if ligne else "") if texte else donnees.get("style") or ""
    if voulu and not perso(voulu):
        return film
    f = fiche(dossier, exiger=bool(voulu))
    if not f:
        return film
    if texte:
        return film[:ligne.start()] + f"style: {f['id']}" + film[ligne.end():] if ligne else f"style: {f['id']}\n{film}"
    net = {**donnees, "style": f["id"]}
    return json.dumps(net, ensure_ascii=False) if isinstance(film, str) else net


def controler_dessins(scenes, fiche_):
    for i, s in enumerate(scenes, 1):
        if s.get("dessin") and s["dessin"] not in (fiche_ or {}).get("dessins", []):
            raise Erreur(f"Scène {i} : dessin « {s['dessin']} » introuvable. " + (f"Dessins de {NOM} : {', '.join(fiche_['dessins']) or 'aucun'}." if fiche_ else
                         f"Un dessin s'écrit dans {NOM}, à côté du film ({GUIDE})."))


def copier(dossier, depuis="vierge", remplacer=False):
    """Écrit style.js dans le dossier du film. `depuis` : un style, « vierge », « vierge-filme », ou le style.js d'un autre film."""
    base = pathlib.Path(dossier).resolve()
    cible = base / NOM
    if cible.is_file() and not remplacer:
        raise Erreur(f"{cible} existe déjà. Le modifier, ou demander à le remplacer (--remplacer).")
    simple = styles._simple(depuis)
    autre = pathlib.Path(str(depuis)).expanduser()
    autre = autre / NOM if autre.is_dir() else autre
    if simple in ("", "vierge"):
        source = RACINE / "motion" / "styles" / "vierge.js"
    elif simple == "viergefilme":
        source = RACINE / "motion" / "films" / "vierge.js"
    elif autre.name == NOM and autre.is_file():
        source = autre
    else:
        filme = films.trouver(depuis)
        source = RACINE / "motion" / ("films" if filme else "styles") / f"{(filme or styles.style(depuis))['id']}.js"
    code = source.read_text(encoding="utf8")
    if source.is_relative_to(RACINE / "motion"):
        famille = source.parent.name
        code = re.sub(r"(from\s+')\./", rf"\1imprvd/{famille}/", code)
        code = re.sub(r"(from\s+')\.\./styles/", r"\1imprvd/styles/", code)
        if source.stem != "vierge":
            code = re.sub(rf"(\bid: '{re.escape(source.stem)}',)", rf"\1 nom: 'Mon style, parti de {source.stem}',", code, count=1)
        code = (f"// Style sur mesure de ce film, parti de « {source.stem} ». À modifier librement : les styles du projet ne bougent pas.\n"
                f"// Contrat, outils et méthode : {GUIDE}. Vérifier : python imprvd.py styles verifier --dossier <ce dossier>\n" + code)
    base.mkdir(parents=True, exist_ok=True)
    if cible.is_file():
        cible.replace(base / "style.precedent.js")
    cible.write_text(code, encoding="utf8", newline="\n")
    return {"style": str(cible), "depart": source.stem if source != autre else str(source), "lignes": code.count("\n"),
            "suite": f"Modifier {NOM}, puis « styles verifier » : une image montre toutes les scènes. Dans le film, écrire « style: sur-mesure »."}


def ecrire(dossier, code):
    """Enregistre le code reçu d'une IA qui n'a pas accès aux fichiers ; l'ancien est gardé dans style.precedent.js."""
    base = pathlib.Path(dossier).resolve()
    base.mkdir(parents=True, exist_ok=True)
    cible = base / NOM
    if cible.is_file():
        cible.replace(base / "style.precedent.js")
    cible.write_text(code, encoding="utf8", newline="\n")
    return verifier(base)


def verifier(dossier, format_="9:16"):
    """Contrôle style.js et, pour un style simple, dessine toutes ses scènes dans une image à regarder."""
    base = pathlib.Path(dossier).resolve()
    f = fiche(base, exiger=True)
    resultat = {"style": f["id"], "nom": f["nom"], "famille": f["famille"], "ambiances": f["ambiances"], "dessins": f["dessins"], "images": f["images"]}
    if f["famille"] == "filme":
        return {**resultat, "suite": "Le code est valable. Le voir : fabriquer le film avec les médias de la personne (style: sur-mesure), puis regarder la planche."}
    scenes = [{"modele": nom, **{k: v for k, v in m["exemple"].items() if k != "fichier"}} for nom, m in styles.modeles().items() if nom != "image"]
    scenes += [{**styles.modeles()["chiffre"]["exemple"], "modele": "chiffre", "texte": f"Dessin {d}", "legende": f"Dessin {d}", "dessin": d} for d in f["dessins"]]
    entree = [{"titre": a, "film": {"style": f["id"], "ambiance": a, "format": format_, "marque": {"nom": "Fournil Exemple"}, "scenes": scenes}} for a in f["ambiances"][:3]]
    image = styles.planche(entree, base / "apercus" / "style.jpg", None, 420 if format_ == "16:9" else 260, moteur=f["moteur"])
    return {**resultat, "image": str(image), "suite": "Regarder l'image : texte lisible, rien de coupé, une vraie différence avec le style de départ. Recommencer en 16:9 (--format 16:9) si le film peut y passer."}
