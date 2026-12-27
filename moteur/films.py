"""Films construits sur de vraies images : six styles (motion/films/catalogue.json).

Un film est un fichier film.json : style, format, marque, rush, medias, scenes, faits. Le module prépare les images, détoure les personnes,
cale les scènes sur la voix, vérifie que rien n'est inventé, puis dessine l'aperçu ou le MP4 avec sa musique.
"""
import json
import pathlib
import re
import shutil
import subprocess

from . import brief, charte
from .commun import EXT_AUDIO, EXT_IMAGE, EXT_VIDEO, RACINE, Erreur, ecrire_json, lancer, lire_json, sonder
from .texte import aplatir

CATALOGUE = RACINE / "motion" / "films" / "catalogue.json"
MOTEUR = RACINE / "motion" / "dist" / "imprvd-films.js"
IPS = 30
CONTROLES = {
    "collage-vivant": ["Chaque papier arrive-t-il sur le bon mot ? Sinon, champ « sur » avec le mot prononcé."],
    "pulsation-cinema": ["Deux plans qui se suivent se ressemblent ? Changer « media » ou en retirer un."],
    "arret-heros": ["Yeux ouverts et geste lisible sur chaque affiche ? Sinon, ajouter à la scène « gel = 1.4 » (secondes) et recommencer."],
    "enquete-documentaire": ["Les photos montrent-elles bien ce que dit la note voisine ?"],
    "planche-contact": ["Le texte se lit-il sur chaque image ? Sinon, changer « media »."],
    "galerie-elegance": ["Horizontales droites, images lumineuses ? Sinon, changer « media »."],
}
QUALITES = {"draft": {"preset": "veryfast", "crf": 23, "qualite": 0.85}, "standard": {"preset": "medium", "crf": 20}, "high": {"preset": "slow", "crf": 15, "qualite": 0.98}}
_CACHE = {}


def catalogue():
    if "c" not in _CACHE:
        _CACHE["c"] = lire_json(CATALOGUE)
    return _CACHE["c"]


def noms():
    return [s["id"] for s in catalogue()["styles"]]


def trouver(ident):
    """Style filmé demandé par identifiant, nom ou numéro (F1 à F6) ; None s'il s'agit d'autre chose."""
    from .styles import _simple
    voulu = _simple(ident)
    for n, s in enumerate(catalogue()["styles"], 1):
        if voulu and voulu in (_simple(s["id"]), _simple(s["nom"]), f"f{n}"):
            return s
    return None


def est_filme(ident):
    return trouver(ident) is not None


def question():
    return "\n".join(f"F{n}. {s['nom']} ({s['id']}) : {s['phrase']}" for n, s in enumerate(catalogue()["styles"], 1))


def liste():
    c = catalogue()
    return [{"numero": f"F{n}", "style": s["id"], "nom": s["nom"], "phrase": s["phrase"], "pour": s["pour"], "eviter": s["eviter"], "besoins": s["besoins"],
             "ambiances": {k: a["nom"] for k, a in s["ambiances"].items()}, "musique": s["musique"],
             "scenes": {m: c["modeles"][m]["champs"] for m in s["modeles"]}} for n, s in enumerate(c["styles"], 1)]


# ---- film écrit en texte simple
def lire_texte(texte):
    """« modele: morceau | morceau » par ligne, réglages compris. Les précisions s'écrivent « champ = valeur »."""
    modeles, film, scenes = catalogue()["modeles"], {}, []
    for ligne in texte.splitlines():
        m = re.match(r"\s*([\w-]+)\s*:\s*(.*)$", ligne)
        if not m or ligne.lstrip().startswith("#"):
            continue
        nom, reste = brief._plat(m.group(1)), m.group(2).strip()
        if not (nom == "marque" and "marque" in film) and nom in ("style", "ambiance", "format", "marque", "contact", "rush", "titre", "faits", "couleurs", "musique", "voix", "sujet", "objectif", "public"):
            film[nom] = ("\n".join(filter(None, [film.get("faits"), reste])) if nom == "faits" else re.findall(r"#[0-9A-Fa-f]{6}", reste) if nom == "couleurs" else reste)
            continue
        if nom in ("media", "medias"):
            for x in filter(None, (y.strip() for y in reste.split("|"))):
                cle_, _, chemin = x.partition("=")
                film.setdefault("medias", {})[cle_.strip() if chemin else pathlib.Path(x).stem] = (chemin or x).strip()
            continue
        if nom not in modeles:
            continue
        fiche, scene, libres = modeles[nom], {"modele": nom}, []
        for x in filter(None, (y.strip() for y in reste.split("|"))):
            champ, egal, valeur = x.partition("=")
            if egal and re.fullmatch(r"\s*[A-Za-z]{2,14}\s*", champ):
                valeur = valeur.strip()
                scene[champ.strip()] = float(valeur) if re.fullmatch(r"\d+(\.\d+)?", valeur) and champ.strip() in ("debut", "duree", "depuis", "gel") else valeur
            else:
                libres.append(x)
        for champ in fiche["ordre"]:
            if libres and champ not in scene:
                scene[champ] = libres.pop(0)
        if fiche.get("liste") and libres:
            sous = fiche.get("sous")
            scene[fiche["liste"]] = [dict(zip(sous, (v.strip() for v in x.split(",")))) for x in libres] if sous else [int(x) if x.isdigit() else x for x in libres]
        scenes.append(scene)
    if scenes:
        film["scenes"] = scenes
    return film


def exemple_texte(ident="pulsation-cinema"):
    return (RACINE / "motion" / "films" / "exemples" / f"{trouver(ident)['id']}.txt").read_text(encoding="utf8")


# ---- lecture et vérification
def _media(valeur, base):
    d = {"fichier": valeur} if isinstance(valeur, (str, pathlib.Path)) else dict(valeur)
    if not d.get("fichier"):
        raise Erreur(f"Média sans « fichier » : {valeur}")
    p = pathlib.Path(str(d["fichier"])).expanduser()
    p = p if p.is_absolute() else base / p
    if not p.is_file():
        raise Erreur(f"Média introuvable : {d['fichier']} (cherché ici : {p})")
    d["fichier"] = p.resolve()
    return d


def inventaire(base):
    """Les médias déposés par la personne dans rushes/ et images/, puis ceux du studio IA (plan01…) : la vidéo d'un plan passe avant son image."""
    l = {}
    for sous in ("studio", "rushes", "images"):
        for p in sorted((base / sous).glob("*"), key=lambda p: (sous == "studio" and p.suffix.lower() in EXT_VIDEO, p.name)) if (base / sous).is_dir() else []:
            if p.suffix.lower() in EXT_VIDEO | (EXT_IMAGE - {".svg", ".gif"}) and not p.stem.startswith("."):
                l[re.sub(r"[^a-z0-9]+", "-", brief._plat(p.stem)).strip("-") or "media"] = p
    return l


def lire(dossier, donnees=None):
    """Film complet et vérifié : style, médias, marque, scènes. Lève une Erreur claire si quelque chose manque."""
    base = pathlib.Path(dossier).resolve()
    if donnees is None:
        donnees = lire_json(base / "film.json")
    elif isinstance(donnees, str):
        donnees = json.loads(donnees) if donnees.lstrip().startswith("{") else lire_texte(donnees)
    from . import surmesure
    f = {k: v for k, v in surmesure.traduire(base, donnees).items() if v is not None}
    style = trouver(f.get("style"))
    if not style:
        raise Erreur(f"Style filmé inconnu : {f.get('style')}. Proposer le choix à la personne :\n{question()}")
    if f.get("format", "9:16") not in charte.FORMATS:
        raise Erreur(f"Format inconnu : {f['format']}. Choix : {', '.join(charte.FORMATS)}")
    scenes = f.get("scenes") or []
    if not scenes:
        raise Erreur(f"Le film n'a pas de scène. Modèles pour {style['id']} : {', '.join(style['modeles'])}.")
    perso = surmesure.pour(base, style["id"])
    surmesure.controler_dessins(scenes, perso)
    if f.get("ambiance"):
        from .styles import _simple
        ambiances = {k: {"nom": k} for k in perso["ambiances"]} if perso and perso["ambiances"] else style["ambiances"]
        voulue = next((k for k, a in ambiances.items() if _simple(f["ambiance"]) in (_simple(k), _simple(a["nom"]))), None)
        if not voulue:
            raise Erreur(f"Ambiance inconnue pour {style['id']} : {f['ambiance']}. Choix : {', '.join(ambiances)}.")
        f["ambiance"] = voulue
    medias = {k: _media(v, base) for k, v in (f.get("medias") or {}).items()}
    rush = _media(f["rush"], base) if f.get("rush") else None
    if not medias:
        medias = {k: {"fichier": p} for k, p in inventaire(base).items() if not rush or p.resolve() != rush["fichier"]}
    marque = _marque(f, base)
    avis = _controler(style, scenes, medias, rush)
    return {**f, "style": style["id"], "format": f.get("format", "9:16"), "dossier": base, "medias": medias, "rush": rush, "marque": marque, "scenes": scenes, "moteur": perso and perso["moteur"]}, avis


def _marque(f, base):
    m = f.get("marque")
    if isinstance(m, str) and brief._plat(m) in ("", "aucun", "aucune"):
        m = {}
    elif isinstance(m, str):
        if m in charte.lister_marques(base):
            c = charte.charger_marque(m, base)
            couleurs = [c["couleurs"][k] for k in ("accent", "accent2", "fond") if c["_couleurs"] and c["couleurs"].get(k)]
            m = {"nom": c["nom"], "contact": " ".join(str(v) for v in c.get("contact", {}).values()), "couleurs": couleurs, "logo": str(c["_dossier"] / c["logo"]) if c.get("logo") else None}
        else:
            m = {"nom": m}
    m = dict(m or {})
    if f.get("couleurs"):
        m["couleurs"] = f["couleurs"]
    m["couleurs"] = [c for c in (m["couleurs"].values() if isinstance(m.get("couleurs"), dict) else m.get("couleurs") or []) if re.fullmatch(r"#[0-9A-Fa-f]{6}", str(c))]
    if m.get("logo"):
        m["logo"] = str(_media(m["logo"], base)["fichier"])
    return m


def _controler(style, scenes, medias, rush):
    c, avis = catalogue()["modeles"], []
    for i, s in enumerate(scenes, 1):
        nom = s.get("modele")
        if nom not in style["modeles"]:
            raise Erreur(f"Scène {i} : « {nom} » n'existe pas dans {style['id']}. Choix : {', '.join(style['modeles'])}.")
        voulus = c[nom]["un_de"]
        if voulus and not any(s.get(k) not in (None, "", []) for k in voulus):
            raise Erreur(f"Scène {i} ({nom}) : il manque {' ou '.join(voulus)}. Champs : {c[nom]['champs']}.")
        for cle_ in [s.get("media"), s.get("image")] + [p.get("image") for p in s.get("photos") or [] if isinstance(p, dict)]:
            if cle_ and cle_ != "rush" and cle_ not in medias:
                raise Erreur(f"Scène {i} ({nom}) : média « {cle_} » inconnu. Disponibles : {', '.join(medias) or 'aucun'}.")
        for o in s.get("objets") or []:
            o = o if isinstance(o, str) else o.get("nom")
            if o not in catalogue()["objets"]:
                raise Erreur(f"Scène {i} : objet « {o} » inconnu. Choix : {', '.join(catalogue()['objets'])}.")
        if len(str(s.get("texte") or "").split()) > 16:
            avis.append(f"Scène {i} ({nom}) : texte de {len(s['texte'].split())} mots ; 10 au plus se lisent bien.")
    if scenes[-1].get("modele") != "fin":
        avis.append("Le film n'a pas de scène « fin » : il s'arrête sans dire quoi faire.")
    return avis


def medias_manquants(style, medias, rush):
    """Question à poser quand le style choisi n'a pas assez d'images, sinon None."""
    b = style["besoins"]
    if b["rush"] == "indispensable" and not rush:
        return f"{style['nom']} demande une vidéo de la personne qui parle. {b['conseil']} Pouvez-vous l'envoyer, ou préférez-vous un autre style ?"
    if len(medias) < b["medias"]:
        return f"{style['nom']} demande au moins {b['medias']} image(s) ou plan(s), {len(medias)} reçu(s). {b['conseil']} Pouvez-vous les envoyer, ou préférez-vous un style simple, sans image ?"
    return None


# ---- préparation des images
def transcription(film):
    """Mots prononcés dans le rush : fichier fourni, transcription déjà faite, sinon calcul."""
    if film.get("mots"):
        return film["mots"] if isinstance(film["mots"], list) else aplatir(lire_json(film["dossier"] / film["mots"]))
    rush = film["rush"]
    if not rush or not sonder(rush["fichier"])["son"]:
        return []
    source = rush["fichier"]
    cible = source.with_name(source.stem + ".mots.json")
    if not cible.is_file():
        cible = film["dossier"] / "projet" / f"{source.stem}.mots.json"
    if not cible.is_file():
        from outils.transcrire import transcrire
        cible.parent.mkdir(parents=True, exist_ok=True)
        transcrire(source, cible, vocabulaire=[film["marque"].get("nom")] if film["marque"].get("nom") else [])
    depuis, duree = float(rush.get("depuis") or 0), float(rush.get("duree") or 1e9)
    return [{**m, "s": m["s"] - depuis, "e": m["e"] - depuis} for m in aplatir(lire_json(cible)) if m["s"] >= depuis - 0.05 and m["e"] <= depuis + duree + 0.2]


def _utiles(film):
    """Médias cités par les scènes ; tous si les scènes laissent le style choisir."""
    cites = {x for s in film["scenes"] for x in [s.get("media"), s.get("image")] + [p.get("image") for p in s.get("photos") or [] if isinstance(p, dict)] if x}
    libre = film["style"] != "collage-vivant" and (film["style"] != "arret-heros" or any(s["modele"] == "personnage" and not s.get("media") for s in film["scenes"]))
    return {k: v for k, v in film["medias"].items() if libre or k in cites}


def preparer(film, dire=print):
    """(donnees, fiches) pour le moteur de dessin. Le résultat est gardé dans projet/ : relancer ne refait que ce qui change."""
    from . import medias_film as mf
    if not MOTEUR.is_file():
        raise Erreur("Moteur non construit. Lance « python imprvd.py installer ».")
    cadre = charte.FORMATS[film["format"]]
    cadre = (cadre["largeur"], cadre["hauteur"])
    dossier, fiches = film["dossier"] / "projet" / "images", {}
    ton, detoure = catalogue()["etalonnage_par_style"][film["style"]], film["style"] in ("arret-heros",)
    sources = dict(_utiles(film))
    if film["rush"] and not (film.get("voix_seule") or film["style"] in ("enquete-documentaire", "planche-contact", "galerie-elegance", "pulsation-cinema", "arret-heros")):
        sources["rush"] = {"personne": True, **film["rush"]}
    if film["marque"].get("logo"):
        sources["logo"] = {"fichier": pathlib.Path(film["marque"]["logo"]), "etalonnage": "naturel", "personne": False}
    for n, (nom, m) in enumerate(sources.items(), 1):
        dire(f"  images {n}/{len(sources)} : {nom}")
        options = {"etalonnage": m.get("etalonnage") or ton, "personne": bool(m.get("personne", detoure))}
        if options["etalonnage"] not in mf.ETALONNAGES:
            raise Erreur(f"Étalonnage inconnu : {options['etalonnage']}. Choix : {', '.join(mf.ETALONNAGES)}")
        if m["fichier"].suffix.lower() in EXT_IMAGE:
            fiches[nom] = mf.preparer_photo(m["fichier"], dossier, cadre, **options)
        elif m["fichier"].suffix.lower() in EXT_VIDEO:
            duree = m.get("duree") or (None if nom == "rush" else 5.0 if film["style"] == "pulsation-cinema" else 8.0)
            fiches[nom] = mf.preparer_extrait(m["fichier"], dossier, IPS, cadre, float(m.get("depuis") or 0), duree and float(duree), float(m.get("vitesse") or 1), **options)
        else:
            raise Erreur(f"Média non pris en charge : {m['fichier'].name}")
    mots = transcription(film)
    donnees = {"style": film["style"], "ambiance": film.get("ambiance"), "format": film["format"], "ips": IPS, "scenes": film["scenes"], "mots": mots,
               "marque": {k: film["marque"].get(k) for k in ("nom", "couleurs")}}
    if film["rush"] and "rush" not in fiches:
        donnees["duree"] = min(float(film["rush"].get("duree") or 1e9), sonder(film["rush"]["fichier"])["duree"] - float(film["rush"].get("depuis") or 0)) + 0.4
    return donnees, fiches


def _node(entree, dire=None):
    p = subprocess.Popen(["node", str(RACINE / "scripts" / "rendre-film.mjs")], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    sortie, erreurs = p.communicate(json.dumps(entree, ensure_ascii=False, default=str).encode("utf8"))
    if p.returncode:
        raise Erreur("Le dessin du film a échoué :\n" + erreurs.decode("utf8", "replace")[-1500:])
    return json.loads(sortie.decode("utf8").strip().splitlines()[-1])


def _detourer(fiches, infos, instants=None):
    from . import medias_film as mf
    """Découpe les personnes. Pour un aperçu, seuls les instants montrés sont découpés, plus les poses figées (plages très courtes)."""
    for nom, plages in infos["detourage"].items():
        if instants is not None and nom == "rush":
            poses = [[a, b] for a, b in plages if b - a <= 0.25]
            plages = poses + [[t, t] for t in instants if any(a <= t <= b for a, b in plages)]
        if plages:
            mf.detourer(fiches[nom], plages)


# ---- étapes visibles
def verifier_faits(film, mots):
    m = film["marque"]
    dits = " ".join(x["w"] for x in mots)
    source = brief.lire_faits(film["dossier"], film.get("faits"))
    return brief.a_confirmer({"scenes": film["scenes"]}, f"{source}\n{dits}", [m.get("nom"), m.get("contact"), film.get("contact"), film.get("sujet")])


def creer(dossier, donnees, dire=print):
    """Écrit film.json et rend une planche d'images, ou renvoie les questions à poser si une information manque."""
    base = pathlib.Path(dossier).resolve()
    base.mkdir(parents=True, exist_ok=True)
    film, avis = lire(base, donnees)
    style = trouver(film["style"])
    manque = medias_manquants(style, film["medias"], film["rush"])
    if manque:
        return {"etat": "questions", "pret": False, "message": "Film non créé : il manque des images. Poser la question à la personne.", "questions": [manque]}
    points = verifier_faits(film, transcription(film))
    if points:
        return brief.refuser(points)
    propre = {k: film.get(k) for k in ("titre", "style", "ambiance", "format", "faits", "contact", "musique", "bruitages", "mots", "sujet", "objectif", "public", "scenes") if film.get(k) is not None}
    relatif = lambda p: str(p.relative_to(base)) if p.is_relative_to(base) else str(p)
    fiche = lambda m: relatif(m["fichier"]) if len(m) == 1 else {**m, "fichier": relatif(m["fichier"])}
    propre.update(marque=film["marque"], medias={k: fiche(m) for k, m in film["medias"].items()}, **({"rush": fiche(film["rush"])} if film["rush"] else {}))
    ecrire_json(base / "film.json", propre)
    return {"film": str(base / "film.json"), **apercu(base, dire=dire), "avertissements": avis}


def apercu(dossier, instants=None, dire=print):
    """Planche d'images du film, sans rendre la vidéo."""
    from PIL import Image
    film, avis = lire(dossier)
    donnees, fiches = preparer(film, dire)
    infos = _node({"film": donnees, "fiches": fiches, "moteur": film["moteur"], "infos": True})
    if not instants:
        instants = []
        for s in infos["scenes"]:
            d = s["fin"] - s["debut"]
            instants += [s["debut"] + d * 0.45, s["debut"] + d * 0.88] if len(infos["scenes"]) <= 9 else [s["debut"] + d * 0.8]
    instants = [round(min(max(0, t), infos["duree"] - 0.05), 2) for t in instants][:24]
    _detourer(fiches, infos, instants)
    dossier_images = film["dossier"] / "apercus" / "images"
    shutil.rmtree(dossier_images, ignore_errors=True)
    large = film["format"] == "16:9"
    _node({"film": donnees, "fiches": fiches, "moteur": film["moteur"], "instants": instants, "sortie": str(dossier_images), "largeur": 440 if large else 270})
    vues = [Image.open(dossier_images / f"{i:03d}.jpg") for i in range(len(instants))]
    n, (l, h) = min(len(vues), 4 if large else 6), vues[0].size
    planche = Image.new("RGB", (n * (l + 8) + 8, -(-len(vues) // n) * (h + 8) + 8), "#1a1a1a")
    for i, v in enumerate(vues):
        planche.paste(v, (8 + i % n * (l + 8), 8 + i // n * (h + 8)))
    sortie = film["dossier"] / "apercus" / "planche.jpg"
    planche.save(sortie, quality=86)
    return {"image": str(sortie), "instants": instants, "duree": round(infos["duree"], 2), "style": film["style"], "avertissements": avis,
            "scenes": [{"n": i, "modele": s["modele"], "debut": round(s["debut"], 2), "fin": round(s["fin"], 2)} for i, s in enumerate(infos["scenes"], 1)],
            "a_regarder": CONTROLES[film["style"]] + ["Aucun texte sur un visage, aucun mot coupé, rien d'inventé."],
            "suite": "Regarder l'image, corriger, la montrer à la personne, puis rendre et livrer."}


def rendre(dossier, sortie=None, qualite="standard", dire=print):
    """MP4 final : dessin, musique et bruitages du style, voix du rush."""
    film, avis = lire(dossier)
    mots = transcription(film)
    brief.exiger({"scenes": film["scenes"]}, f"{brief.lire_faits(film['dossier'], film.get('faits'))}\n{' '.join(m['w'] for m in mots)}",
                 [film["marque"].get("nom"), film["marque"].get("contact"), film.get("contact"), film.get("sujet")])
    donnees, fiches = preparer(film, dire)
    infos = _node({"film": donnees, "fiches": fiches, "moteur": film["moteur"], "infos": True})
    if infos["detourage"]:
        dire("  détourage des personnes")
    _detourer(fiches, infos)
    rendus = film["dossier"] / "rendus"
    rendus.mkdir(exist_ok=True)
    if not sortie:
        n = 1
        while (rendus / f"{film['dossier'].name}_v{n:02d}.mp4").exists():
            n += 1
        sortie = rendus / f"{film['dossier'].name}_v{n:02d}.mp4"
    sortie = pathlib.Path(sortie).resolve()
    muet = sortie.with_name(sortie.stem + ".brut.mp4")
    dire(f"  dessin de {infos['duree']:.1f} s de film")
    _node({"film": donnees, "fiches": fiches, "moteur": film["moteur"], "sortie": str(muet), **QUALITES[qualite]})
    mixer(film, infos, muet, sortie)
    muet.unlink(missing_ok=True)
    _sous_titres(film["dossier"], mots)
    return avis, sortie


def _sons(film, infos):
    dossier = film["dossier"] / "projet" / "sons"
    bpm = trouver(film["style"])["bpm"]
    ecrire_json(dossier / "film.json", {"style": film["style"], "duree": infos["duree"], "fiche": {"bpm": bpm}, "sons": infos["sons"],
                                        "scenes": [{"modele": s["modele"], "debut": s["debut"], "duree": s["fin"] - s["debut"]} for s in infos["scenes"]]})
    lancer(["node", str(RACINE / "scripts" / "sons.mjs"), str(dossier / "film.json"), str(dossier)])
    return dossier / "musique.wav", dossier / "bruitages.wav"


def mixer(film, infos, muet, sortie):
    """La musique s'efface sous la voix ; le tout est ramené à -14 LUFS."""
    duree, sortie = infos["duree"], pathlib.Path(sortie)
    partiel = sortie.with_name(sortie.stem + ".partiel.mp4")
    musique, bruitages = _sons(film, infos)
    if film.get("musique") and film["musique"] is not True:
        propre = str(film["musique"])
        musique = None if brief._plat(propre) in ("non", "aucune", "false") else _media(propre, film["dossier"])["fichier"]
        if musique and musique.suffix.lower() not in EXT_AUDIO | EXT_VIDEO:
            raise Erreur(f"Musique illisible : {musique.name}")
    elif film.get("musique") is False:
        musique = None
    entrees, filtres, pistes = ["-i", str(muet)], [], []
    rush = film["rush"] if film["rush"] and sonder(film["rush"]["fichier"])["son"] and not film.get("rush_muet") else None

    def ajouter(chemin, *avant):
        entrees.extend([*avant, "-i", str(chemin)])
        return entrees.count("-i") - 1
    if rush:
        n = ajouter(rush["fichier"], "-ss", f"{float(rush.get('depuis') or 0):.3f}")
        filtres.append(f"[{n}:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=80,acompressor=threshold=0.09:ratio=2.6:attack=8:release=160,loudnorm=I=-15:TP=-2:LRA=9,"
                       f"aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:{duree:.3f},apad=whole_dur={duree:.3f},asplit=2[voix][cle]")
        pistes.append("[voix]")
    if musique:
        n = ajouter(musique, "-stream_loop", "-1")
        volume = 0.34 if rush else 0.8
        filtres.append(f"[{n}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:{duree:.3f},volume={volume},afade=t=out:st={max(0, duree - 0.9):.3f}:d=0.9[mus]")
        if rush:
            filtres.append("[mus][cle]sidechaincompress=threshold=0.03:ratio=6:attack=25:release=380[basse]")
        pistes.append("[basse]" if rush else "[mus]")
    elif rush:
        filtres.append("[cle]anullsink")
    if film.get("bruitages") is not False:
        n = ajouter(bruitages)
        filtres.append(f"[{n}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:{duree:.3f},volume={0.42 if rush else 0.75}[bru]")
        pistes.append("[bru]")
    if not pistes:
        shutil.move(muet, sortie)
        return
    filtres.append(f"{''.join(pistes)}amix=inputs={len(pistes)}:duration=longest:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[son]")
    lancer(["ffmpeg", "-v", "error", "-y", *entrees, "-filter_complex", ";".join(filtres), "-map", "0:v", "-map", "[son]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
            "-t", f"{duree:.3f}", "-movflags", "+faststart", str(partiel)])
    partiel.replace(sortie)  # un mixage interrompu ne laisse pas de faux rendu


def _sous_titres(base, mots):
    """sous_titres.srt : cinq mots au plus par ligne."""
    chemin = base / "sous_titres.srt"
    if not mots:
        chemin.unlink(missing_ok=True)
        return
    heure = lambda t: f"{int(t // 3600):02d}:{int(t % 3600 // 60):02d}:{int(t % 60):02d},{int(round(t % 1 * 1000)) % 1000:03d}"
    groupes = [[]]
    for m in mots:
        if groupes[-1] and (len(groupes[-1]) >= 5 or m["s"] - groupes[-1][-1]["e"] > 0.6 or groupes[-1][-1]["w"][-1:] in ".!?"):
            groupes.append([])
        groupes[-1].append(m)
    chemin.write_text("\n".join(f"{i}\n{heure(max(0, g[0]['s']))} --> {heure(g[-1]['e'])}\n{' '.join(m['w'] for m in g)}\n" for i, g in enumerate(groupes, 1)), encoding="utf8")


def est_un_film(dossier):
    return (pathlib.Path(dossier) / "film.json").is_file()


def pour_livraison(dossier):
    """Ce dont « livrer » a besoin : titre, format, marque, mots, instant de couverture."""
    film, avis = lire(dossier)
    mots = transcription(film)
    donnees, fiches = preparer(film, lambda _: None)
    infos = _node({"film": donnees, "fiches": fiches, "moteur": film["moteur"], "infos": True})
    s = next((x for x in infos["scenes"] if x["modele"] not in ("fin", "extrait")), infos["scenes"][0])
    return {"dossier": film["dossier"], "titre": film.get("titre"), "format": film["format"], "marque": film["marque"].get("nom"), "mots": mots, "duree": infos["duree"],
            "musique": film.get("musique") is not False, "couverture": round(s["debut"] + (s["fin"] - s["debut"]) * 0.7, 2)}, avis


def changer(dossier, style=None, ambiance=None, format_=None, dire=print):
    """Le même film dans un autre style, une autre ambiance ou un autre format."""
    brut = lire_json(pathlib.Path(dossier) / "film.json")
    if style:
        nouveau = trouver(style)
        if not nouveau:
            raise Erreur(f"{style} n'est pas un style filmé. Choix :\n{question()}")
        if nouveau["id"] != brut["style"]:
            brut.pop("ambiance", None)
            perdues = [s["modele"] for s in brut["scenes"] if s["modele"] not in nouveau["modeles"]]
            brut["scenes"] = [s for s in brut["scenes"] if s["modele"] in nouveau["modeles"]]
            brut["style"] = nouveau["id"]
            if perdues:
                dire(f"  scènes absentes de ce style, retirées : {', '.join(perdues)}")
    brut.update({k: v for k, v in (("ambiance", ambiance), ("format", format_)) if v})
    return creer(dossier, brut, dire)
