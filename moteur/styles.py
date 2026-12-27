"""Styles simples, sans images filmées : douze styles, onze modèles de scène (motion/styles/catalogue.json).

Les styles construits sur de vraies images sont dans films.py ; question() et liste() présentent les deux familles.

Le catalogue est la seule source : il sert au dessin (JavaScript), à ce module, au serveur MCP et à la documentation.
"""
import hashlib
import json
import math
import pathlib
import subprocess
import tempfile
import urllib.parse

from . import brief, films
from .commun import EXT_IMAGE, RACINE, Erreur, ecrire_json, lancer, lire_json

CATALOGUE = RACINE / "motion" / "styles" / "catalogue.json"
DIST = RACINE / "motion" / "dist"
CHAMPS_IMAGE = ("fichier", "image", "logo", "personnage")
_CACHE = {}


def catalogue():
    if "c" not in _CACHE:
        _CACHE["c"] = lire_json(CATALOGUE)
    return _CACHE["c"]


def modeles():
    return catalogue()["modeles"]


def noms():
    return [s["id"] for s in catalogue()["styles"]]


def question():
    """Le choix du style appartient à la personne : texte prêt à lui montrer."""
    lignes = [f"{n}. {s['nom']} ({s['id']}) : {s['phrase']}" for n, s in enumerate(catalogue()["styles"], 1)]
    return "\n".join([catalogue()["choisir"]["question"], "", "Styles filmés, avec vos vidéos ou vos photos (le meilleur rendu) :", films.question(),
                      "", "Styles simples, avec du texte seulement :", *lignes])


def style(ident):
    """Fiche d'un style, demandé par son identifiant, son nom ou son numéro."""
    voulu = _simple(ident)
    for n, s in enumerate(catalogue()["styles"], 1):
        if voulu in (_simple(s["id"]), _simple(s["nom"]), str(n)):
            return s
    if not voulu:
        raise Erreur("« style » manque. Propose le choix à la personne :\n" + question())
    raise Erreur(f"Style inconnu : {ident}. Propose le choix à la personne :\n" + question())


def _simple(texte):
    from .texte import cle
    return cle(str(texte or "").replace("-", " ").replace("_", " ")).replace(" ", "")


def liste():
    """Ce qu'une IA montre à la personne pour qu'elle choisisse."""
    c = catalogue()
    return {
        "a_faire": c["choisir"]["regles"], "question": c["choisir"]["question"], "par_besoin": {"styles_filmes": films.catalogue()["par_besoin"], "styles_simples": c["choisir"]["par_besoin"]},
        "styles_filmes": films.liste(), "objets_en_papier": films.catalogue()["objets"],
        "styles": [{"numero": n, "style": s["id"], "nom": s["nom"], "phrase": s["phrase"], "pour": s["pour"], "eviter": s["eviter"],
                    "ambiances": s["ambiances"], "musique": s["musique"]} for n, s in enumerate(c["styles"], 1)],
        "modeles_de_scene": {k: {"role": m["role"], "obligatoire": m["requis"], "champs": m["champs"], "exemple": {"modele": k, **m["exemple"]}}
                             for k, m in c["modeles"].items()},
    }


# ---- temps (même calcul que motion/styles/minutage.js ; un test compare les deux)
def compter_mots(valeur):
    if valeur is None:
        return 0
    if isinstance(valeur, dict):
        return sum(0 if k in ("heure", "de", "fichier") else compter_mots(v) for k, v in valeur.items())
    if isinstance(valeur, list):
        return sum(compter_mots(v) for v in valeur)
    return len(str(valeur).split())


def duree_scene(scene, ident):
    """Durée conseillée : le temps de lire, arrondi à deux temps de la musique du style."""
    c, fiche = catalogue(), style(ident)
    modele = c["modeles"][scene["modele"]]
    lus = sum(compter_mots(scene.get(champ)) for champ in modele["lus"])
    brut = max(modele["duree"], c["lecture"]["base"] + c["lecture"]["par_mot"] * lus + fiche.get("lenteur", 0))
    temps = 60 / fiche["bpm"] * 2
    return math.floor(math.ceil(brut / temps - 0.15) * temps * 1000 + 0.5) / 1000


# ---- vérifications
def controler_scene(scene, quoi, avis):
    """Refuse une scène inutilisable, signale ce qui sera petit ou illisible."""
    nom = scene.get("modele")
    if nom not in modeles():
        raise Erreur(f"{quoi} : « modele » {nom!r} inconnu. Choix : {', '.join(modeles())}.")
    m = modeles()[nom]
    manquants = [c for c in m["requis"] if scene.get(c) in (None, "", [], {})]
    if manquants:
        raise Erreur(f"{quoi} ({nom}) : il manque {', '.join(manquants)}. Exemple : {json.dumps({'modele': nom, **m['exemple']}, ensure_ascii=False)}")
    for champ in ("elements", "messages", "lignes"):
        if champ in scene and not isinstance(scene[champ], list):
            raise Erreur(f"{quoi} ({nom}) : « {champ} » doit être une liste.")
        if len(scene.get(champ) or []) > m.get("max", 99):
            raise Erreur(f"{quoi} ({nom}) : {m['max']} {champ} au plus, {len(scene[champ])} reçus. Couper en deux scènes.")
    for i, message in enumerate(scene.get("messages") or []):
        if not isinstance(message, dict) or not message.get("texte"):
            raise Erreur(f"{quoi} ({nom}) : message {i + 1}, attendu {{\"de\": \"client\" ou \"nous\", \"texte\": \"...\"}}.")
    for champ, limite in m["limites"].items():
        valeur = scene.get(champ)
        for v in valeur if isinstance(valeur, list) else [valeur]:
            n = compter_mots(v.get("texte") if isinstance(v, dict) else v)
            if n > limite:
                avis.append(f"{quoi} ({nom}) : « {champ} » fait {n} mots, {limite} au plus conseillés (le texte sera plus petit).")


def controler_lecture(scene, ident, quoi, avis):
    conseil = duree_scene(scene, ident)
    if scene["duree"] < conseil * 0.72:
        avis.append(f"{quoi} ({scene['modele']}) : {scene['duree']:.1f} s à l'écran, il en faut environ {conseil:.1f} pour lire.")


# ---- film
def donnees_film(montage, marque, scenes):
    """Ce que le moteur de dessin reçoit. Une image y est désignée par son nom dans images_de()."""
    propres = lambda s: {k: v for k, v in s.items() if not k.startswith("_") and not k.endswith("_chemin") and k not in ("type", "transition")}
    couleurs = marque["couleurs"] if marque["_couleurs"] else None
    return {
        "style": montage["style"], "ambiance": montage["ambiance"], "format": montage["format"], "duree": montage["duree"],
        "marque": {"nom": marque["nom"] if montage["marque"] else "", "slogan": marque.get("slogan", ""), "contact": marque.get("contact", {}),
                   **({"couleurs": couleurs} if couleurs else {})},
        "scenes": [propres(s) for s in scenes],
    }


def ambiance(ident, voulue, a_une_marque, propres=None):
    """Ambiance validée ; sans choix : les couleurs de la marque si elle en a, sinon la première du style. `propres` : celles d'un style sur mesure."""
    fiche = style(ident)
    if propres:
        fiche = {**fiche, "ambiances": {k: k for k in propres}}
    if not voulue:
        return "marque" if a_une_marque else next(iter(fiche["ambiances"]))
    for cle_, nom in fiche["ambiances"].items():
        if _simple(voulue) in (_simple(cle_), _simple(nom)):
            return cle_
    if _simple(voulue) == "marque":
        if not a_une_marque:
            raise Erreur("ambiance « marque » : la marque n'a pas de couleurs. Ajoute-les (couleurs: #E8381B #F2A900) ou choisis une ambiance.")
        return "marque"
    choix = ", ".join(f"{k} ({v})" for k, v in fiche["ambiances"].items())
    raise Erreur(f"Ambiance inconnue pour {fiche['id']} : {voulue}. Choix : {choix}, ou « marque ».")


def preparer_sons(montage, marque):
    """Calcule la musique et les bruitages du film, puis les ajoute au montage. Refait seulement si le film change."""
    voulus = [n for n, oui in (("musique", montage["musique_du_style"]), ("bruitages", montage["bruitages"])) if oui]
    scenes = [p for p in montage["plans"] if p["type"] == "scene"]
    if not scenes or not voulus:
        return
    film = donnees_film(montage, marque, scenes)
    source = DIST / "imprvd-sons.mjs"
    if not source.is_file():
        raise Erreur("Fichier moteur absent : imprvd-sons.mjs. Lance « python imprvd.py installer ».")
    empreinte = hashlib.sha1((json.dumps(film, sort_keys=True) + "|".join(voulus)).encode() + source.read_bytes()).hexdigest()
    dossier = montage["dossier"] / "projet" / "sons"
    temoin = dossier / "empreinte.txt"
    if not (temoin.is_file() and temoin.read_text() == empreinte and all((dossier / f"{n}.wav").is_file() for n in voulus)):
        dossier.mkdir(parents=True, exist_ok=True)
        ecrire_json(dossier / "film.json", film)
        lancer(["node", str(RACINE / "scripts" / "sons.mjs"), str(dossier / "film.json"), str(dossier), *voulus])
        temoin.write_text(empreinte)
    if "musique" in voulus:
        voix = bool(montage["voix"] or (montage["principal"] and montage["principal"]["son"]))
        montage["musique"] = {"chemin": dossier / "musique.wav", "volume": 0.4 if voix else 0.62, "depuis": 0.0, "sous_voix": True}
    if "bruitages" in voulus:
        montage["sons"].append({"chemin": dossier / "bruitages.wav", "debut": 0.0, "duree": montage["duree"], "volume": 0.55})


# ---- images de choix et de relecture
def planche(films, sortie, colonnes=None, largeur=300, images=None, moteur=None):
    """Dessine des films dans une seule image, sans passer par le rendu complet (quelques secondes)."""
    sortie = pathlib.Path(sortie).resolve()
    sortie.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as temporaire:
        entree = pathlib.Path(temporaire) / "entree.json"
        ecrire_json(entree, {"films": films, "largeur": largeur, "images": images or {}, **({"colonnes": colonnes} if colonnes else {}), **({"moteur": str(moteur)} if moteur else {})})
        lancer(["node", str(RACINE / "scripts" / "planche.mjs"), str(entree), str(sortie)], timeout=240)
    return sortie


def _dossier_choix(dossier):
    return pathlib.Path(dossier).resolve() if dossier else RACINE / "mes-videos" / "_styles"


def exemple():
    return lire_json(RACINE / "motion" / "styles" / "exemple.json")


def comparer(dossier=None, texte=None, accents=None, styles=None, format_="9:16", sortie=None):
    """La même accroche dans tous les styles (ou dans ceux demandés), numérotée, pour que la personne choisisse."""
    base = _dossier_choix(dossier)
    marque = {}
    if not texte and dossier and (base / "montage.json").is_file():
        brut = lire_json(base / "montage.json")
        premiere = next((s for s in brut.get("scenes") or brut.get("plans") or [] if s.get("modele") == "accroche"), None)
        if premiere:
            texte, accents = premiere["texte"], accents or premiere.get("accents")
    if not texte:
        modele = exemple()["scenes"][0]
        texte, accents = modele["texte"], accents or modele["accents"]
    fiches = [style(s) for s in styles] if styles else catalogue()["styles"]
    numero = {s: n for n, s in enumerate(noms(), 1)}
    films = [{"titre": f"{numero[f['id']]}. {f['nom']}", "instants": [1.6],
              "film": {"style": f["id"], "ambiance": next(iter(f["ambiances"])), "format": format_, "marque": marque,
                       "scenes": [{"modele": "accroche", "texte": texte, "accents": accents or [], "duree": 3}]}} for f in fiches]
    n = len(films)
    colonnes = min(n, 4 if format_ == "16:9" else 6)
    image = planche(films, sortie or base / "styles.jpg", colonnes, 420 if format_ == "16:9" else 300)
    return {"image": str(image), "styles": {str(numero[f["id"]]): f"{f['nom']} ({f['id']})" for f in fiches},
            "a_faire": "Montrer cette image à la personne et lui demander le numéro qu'elle préfère. Ne pas choisir à sa place."}


def comparer_ambiances(ident, dossier=None, texte=None, format_="9:16", sortie=None):
    """Les ambiances de couleur d'un style, côte à côte."""
    fiche, modele = style(ident), exemple()["scenes"]
    scenes = [{**modele[0], **({"texte": texte, "accents": []} if texte else {})}, modele[2], modele[3], modele[-1]]
    films = [{"titre": nom, "film": {"style": fiche["id"], "ambiance": cle_, "format": format_, "marque": {"nom": "Fournil Exemple"}, "scenes": scenes}}
             for cle_, nom in fiche["ambiances"].items()]
    image = planche(films, sortie or _dossier_choix(dossier) / f"ambiances-{fiche['id']}.jpg")
    return {"image": str(image), "ambiances": fiche["ambiances"], "a_faire": "Montrer l'image et demander l'ambiance préférée ; « marque » reprend les couleurs de la charte."}


def relire(montage, marque, sortie):
    """Une image par scène d'un montage, en quelques secondes."""
    scenes = [p for p in montage["plans"] if p["type"] == "scene"]
    if not scenes:
        raise Erreur("Ce montage n'a pas de scène : utiliser « apercu ».")
    images = images_de(montage, marque, scenes)
    return planche([{"film": donnees_film(montage, marque, [{**s, **{k: str(s[f"{k}_chemin"]) for k in CHAMPS_IMAGE if s.get(f"{k}_chemin")}} for s in scenes]), "titre": ""}],
                   sortie, min(6, len(scenes)), 300, {nom: str(c) for nom, c in images.items()}, montage.get("moteur_style"))


def images_de(montage, marque, scenes):
    """{nom utilisé par le dessin: chemin} pour les images des scènes et le logo de la marque."""
    images = {str(s[f"{c}_chemin"]): s[f"{c}_chemin"] for s in scenes for c in CHAMPS_IMAGE if s.get(f"{c}_chemin")}
    if montage["marque"] and marque.get("logo"):
        images["_logo"] = marque["_dossier"] / marque["logo"]
    for chemin in images.values():
        if chemin.suffix.lower() not in EXT_IMAGE:
            raise Erreur(f"Les scènes acceptent des images ({', '.join(sorted(EXT_IMAGE))}), pas {chemin.name}. Pour une vidéo : un plan « video ».")
    return images


# ---- film écrit en texte simple (motion/styles/recette.js est le seul lecteur)
def _recette(texte, *options):
    if not (DIST / "imprvd-sons.mjs").is_file():
        raise Erreur("Moteur non construit. Lance « python imprvd.py installer ».")
    res = subprocess.run(["node", str(RACINE / "scripts" / "recette.mjs"), *options], input=texte.encode("utf8"), capture_output=True, timeout=60)
    if res.returncode:
        raise Erreur(res.stderr.decode("utf8", "replace").strip()[-600:])
    return res.stdout.decode("utf8")


def lire_film(source, ambiances=()):
    """(film, remarques) à partir d'un dictionnaire, d'un JSON ou d'une recette « accroche: ... »."""
    lu = json.loads(_recette(source if isinstance(source, str) else json.dumps(source, ensure_ascii=False), *([f"--ambiances={','.join(ambiances)}"] if ambiances else [])))
    if not lu["film"]["scenes"]:
        raise Erreur("Aucune scène lisible. " + " ".join(lu["remarques"][:4]) + "\nExemple :\n" + ecrire_recette({"style": noms()[0], "scenes": exemple()["scenes"][:2]}))
    return lu["film"], lu["remarques"]


def ecrire_recette(film):
    """Le film en texte simple, une scène par ligne, que la personne peut relire et corriger."""
    return _recette(json.dumps(film, ensure_ascii=False), "--texte")


def lien_atelier(film, base=None):
    """Lien qui ouvre le film dans l'atelier (page web, rien n'est envoyé à un serveur)."""
    return f"{base or catalogue()['atelier']}#film={urllib.parse.quote(ecrire_recette(film).strip(), safe='')}"


def film_du_montage(dossier):
    """Le film court contenu dans un montage.json fait de scènes."""
    chemin = pathlib.Path(dossier).resolve() / "montage.json"
    if not chemin.is_file():
        raise Erreur(f"Pas de montage.json dans {chemin.parent}")
    brut = lire_json(chemin)
    scenes = brut.get("scenes") or [p for p in brut.get("plans") or [] if p.get("type") == "scene"]
    if not scenes:
        raise Erreur("Ce montage n'est pas un film en motion design (aucune scène).")
    return {k: v for k, v in {**brut, "scenes": scenes}.items() if k not in ("plans", "$schema")}


def regler(film, style_=None, ambiance_=None, format_=None):
    """Applique au film le style, l'ambiance et le format choisis par la personne."""
    if style_:
        nouveau = style(style_)["id"]
        if nouveau != film.get("style"):
            film.pop("ambiance", None)  # une ambiance appartient à un style
            for s in film["scenes"]:
                s.pop("debut", None)
        film["style"] = nouveau
    film.update({k: v for k, v in (("ambiance", ambiance_), ("format", format_)) if v})
    return film


def changer(dossier, style_=None, ambiance_=None, format_=None):
    """Le même film dans un autre style, une autre ambiance ou un autre format."""
    return creer(dossier, regler(film_du_montage(dossier), style_, ambiance_, format_), verifier=False)


def _separer_faits(texte):
    """Sort les lignes « faits: ... » d'une recette : elles servent au contrôle, pas à l'écran."""
    faits, reste = [], []
    for ligne in texte.splitlines():
        (faits if ligne.strip().lower().startswith("faits:") else reste).append(ligne)
    return "\n".join(reste), "\n".join(x.split(":", 1)[1].strip() for x in faits)


def creer(dossier, donnees, faits=None, verifier=True):
    """Écrit montage.json à partir d'un film court (dictionnaire, JSON ou recette en texte) et le relit en images.

    `faits` : les mots exacts de la personne. Une information absente de ces faits renvoie les questions à poser, sans créer le film."""
    from . import surmesure
    donnees = surmesure.traduire(dossier, donnees)
    if isinstance(donnees, str):
        donnees, dits = _separer_faits(donnees)
        film, remarques = lire_film(donnees, (surmesure.fiche(dossier) or {}).get("ambiances", ()))
        resultat = creer(dossier, film, "\n".join(filter(None, [faits, dits])), verifier)
        resultat["avertissements"] = remarques + resultat.get("avertissements", [])
        return resultat
    if isinstance(donnees, dict) and "faits" in donnees:
        donnees = dict(donnees)
        faits = "\n".join(filter(None, [faits, donnees.pop("faits")]))
    from . import charte
    from .composer import monter
    base = pathlib.Path(dossier).resolve()
    if not isinstance(donnees, dict) or not isinstance(donnees.get("scenes"), list) or not donnees["scenes"]:
        raise Erreur("Un film demande « scenes » (une liste). Exemple : " + json.dumps({"style": "affiche-suisse", "scenes": exemple()["scenes"][:2]}, ensure_ascii=False))
    style(donnees.get("style"))
    base.mkdir(parents=True, exist_ok=True)
    if verifier:
        nom = donnees.get("marque")
        fiche = charte.charger_marque(nom, base) if isinstance(nom, str) and nom in charte.lister_marques(base) else nom if isinstance(nom, dict) else {"nom": nom}
        points = brief.a_confirmer(donnees, brief.lire_faits(base, faits), [fiche.get("nom"), fiche.get("slogan"), *(fiche.get("contact") or {}).values(), donnees.get("titre")])
        if points:
            return brief.refuser(points)
        if faits and faits not in brief.lire_faits(base):
            with open(base / "faits.txt", "a", encoding="utf8") as f:
                f.write(faits.strip() + "\n")
    cible, ancien = base / "montage.json", None
    if cible.is_file():
        ancien = cible.read_text(encoding="utf-8-sig")
    ecrire_json(cible, {"titre": donnees.get("titre") or base.name, **{k: v for k, v in donnees.items() if v is not None and k != "titre"}})
    try:
        montage, avis = monter(base)
        marque = charte.charger_marque(montage["marque"], base)
        image = relire(montage, marque, base / "apercus" / "scenes.jpg")
    except Erreur:
        if ancien is None:
            cible.unlink()
        else:
            cible.write_text(ancien, encoding="utf8")
        raise
    return {"montage": str(cible), "image": str(image), "duree": montage["duree"], "style": montage["style"], "ambiance": montage["ambiance"], **({"style_sur_mesure": montage["style_sur_mesure"]} if montage.get("moteur_style") else {}),
            "scenes": [{"n": i + 1, "modele": p["modele"], "debut": p["debut"], "duree": p["duree"]} for i, p in enumerate(montage["plans"]) if p["type"] == "scene"],
            "avertissements": avis, "suite": "Regarder l'image, corriger les textes, puis rendre et livrer."}
