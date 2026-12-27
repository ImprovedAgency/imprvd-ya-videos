"""Lecture de montage.json : validation et calcul de tous les temps (secondes, mots dits ou temps forts)."""
import pathlib

from . import charte, styles, surmesure
from .commun import EXT_VIDEO, Erreur, lire_json, resoudre, sonder
from .texte import aplatir, trouver

TYPES_PLANS = {"video", "image", "titre", "citation", "trois_bandes", "fin", "motion", "mots", "scene"}
TYPES_CALQUES = {"appel", "notification", "vignette", "badge", "decoupe", "texte", "motion"}
DUREE_PAR_DEFAUT = {"fin": 4.5, "titre": 2.5, "citation": 3.5}
CLES_RACINE = {"titre", "marque", "format", "ips", "mots", "principal", "voix", "plans", "calques", "habillage",
               "sous_titres", "musique", "sons", "duree", "$schema", "style", "ambiance", "scenes", "bruitages"}
COMMUNS = {"type", "debut", "duree", "fin"}


def _champs_inconnus(element, quoi, connus, avis):
    """Une faute de frappe (« text » pour « texte ») serait sinon ignorée sans bruit."""
    from .schema import CHAMPS_CALQUES, CHAMPS_PLANS, CHAMPS_SCENES
    table = CHAMPS_PLANS if connus == "plan" else CHAMPS_CALQUES
    extra = {"transition"} if connus == "plan" and element.get("type") != "scene" else {"position"} if connus == "calque" else set()
    propres = CHAMPS_SCENES[element["modele"]] if element.get("type") == "scene" else table.get(element.get("type"), {})
    permis = COMMUNS | extra | set(propres)
    inconnus = sorted(k for k in element if k not in permis and not k.startswith("_"))
    if inconnus:
        avis.append(f"{quoi} ({element.get('type')}) : champ(s) ignoré(s) : {', '.join(inconnus)}. "
                    f"Champs possibles : {', '.join(sorted(permis - COMMUNS))}.")


def _nombre(valeur, quoi, mini=0.0):
    if isinstance(valeur, bool) or not isinstance(valeur, (int, float)) or valeur < mini:
        raise Erreur(f"{quoi} doit être un nombre >= {mini}, reçu : {valeur!r}")
    return float(valeur)


class Reperes:
    def __init__(self, mots, temps_forts):
        self.mots, self.temps_forts = mots, temps_forts

    def instant(self, valeur, quoi, apres=0.0, fin=False):
        if isinstance(valeur, dict):
            if "sur" in valeur:
                if not self.mots:
                    raise Erreur(f"{quoi} : « sur » demande une transcription (mots.json).")
                a, b = trouver(valeur["sur"], self.mots, apres)
                return round((b if fin else a) + float(valeur.get("decalage", 0)), 3)
            if "temps_fort" in valeur:
                n = int(valeur["temps_fort"])
                if not 0 <= n < len(self.temps_forts):
                    raise Erreur(f"{quoi} : temps fort {n} absent (rythme.json en contient {len(self.temps_forts)}).")
                return round(self.temps_forts[n] + float(valeur.get("decalage", 0)), 3)
            raise Erreur(f"{quoi} : attendu un nombre, {{'sur': 'phrase'}} ou {{'temps_fort': n}}.")
        return round(_nombre(valeur, quoi), 3)


def charger(dossier):
    """Renvoie (montage résolu, liste d'avertissements)."""
    dossier = pathlib.Path(dossier).resolve()
    brut = lire_json(dossier / "montage.json")
    if not isinstance(brut, dict):
        raise Erreur("montage.json doit contenir un objet.")
    avis = [f"Clé ignorée dans montage.json : {k}" for k in sorted(set(brut) - CLES_RACINE) if not k.startswith("_")]

    montage = {
        "titre": brut.get("titre", dossier.name), "marque": brut.get("marque"), "format": brut.get("format", "9:16"),
        "ips": int(brut.get("ips", 30)), "dossier": dossier,
    }
    if montage["ips"] not in (24, 25, 30, 50, 60):
        raise Erreur("ips : 24, 25, 30, 50 ou 60.")
    charte_ = charte.charger_marque(montage["marque"], dossier)  # couleurs et noms vérifiés avant d'aller plus loin
    sources = _plans(brut)
    a_des_scenes = any(s.get("type") == "scene" for s in sources)
    montage["style"] = styles.style(surmesure.traduire(dossier, brut).get("style"))["id"] if a_des_scenes or brut.get("style") else None
    perso = surmesure.pour(dossier, montage["style"]) if montage["style"] else None
    montage["ambiance"] = styles.ambiance(montage["style"], brut.get("ambiance"), charte_["_couleurs"], perso and perso["ambiances"]) if montage["style"] else None
    if perso:
        montage["moteur_style"], montage["style_sur_mesure"] = perso["moteur"], perso["nom"] or surmesure.NOM
    surmesure.controler_dessins([s for s in sources if s.get("type") == "scene"], perso)

    fin_principal = 0.0
    montage["principal"] = None
    if brut.get("principal"):
        p = dict(brut["principal"])
        p["chemin"] = resoudre(p.get("fichier", ""), dossier)
        info = sonder(p["chemin"])
        p["depuis"] = _nombre(p.get("depuis", 0), "principal.depuis")
        disponible = info["duree"] - p["depuis"]
        if disponible <= 0:
            raise Erreur("principal.depuis dépasse la durée du rush.")
        p["duree"] = round(min(_nombre(p.get("duree", disponible), "principal.duree", 0.1), disponible), 3)
        p["son"] = bool(p.get("son", True)) and info["son"]
        voisin = p["chemin"].with_name(p["chemin"].stem + ".coupes.json")
        coupes = p.get("coupes", str(voisin) if voisin.is_file() else [])
        if isinstance(coupes, str):
            segments = lire_json(dossier / coupes).get("segments", [])
            coupes = [s["debut_final"] for s in segments]
        # les coupes sont exprimées dans le temps du fichier : on retire le point de départ choisi
        decalees = (round(float(c) - p["depuis"], 3) for c in coupes)
        p["coupes"] = sorted({c for c in decalees if 0 < c < p["duree"]})
        montage["principal"], fin_principal = p, p["duree"]

    montage["voix"] = None
    fin_voix = 0.0
    if brut.get("voix"):
        v = dict(brut["voix"])
        v["chemin"] = resoudre(v.get("fichier", ""), dossier)
        v["duree"] = fin_voix = round(sonder(v["chemin"])["duree"], 3)
        montage["voix"] = v

    mots = _charger_mots(brut, dossier, montage, avis)
    montage["mots"] = mots
    reperes = Reperes(mots, _charger_temps_forts(brut, dossier))

    plans, curseur, apres_mot = [], 0.0, 0.0
    for n, source in enumerate(sources):
        p, quoi = dict(source), f"plan {n + 1}"
        genre = p.get("type")
        if genre not in TYPES_PLANS:
            raise Erreur(f"{quoi} : type {genre!r} inconnu. Choix : {', '.join(sorted(TYPES_PLANS))}")
        if genre == "scene":
            styles.controler_scene(p, quoi, avis)
        _champs_inconnus(p, quoi, "plan", avis)
        if "debut" in p:
            debut = reperes.instant(p["debut"], f"{quoi}.debut", apres_mot)
            if isinstance(p["debut"], dict) and "sur" in p["debut"]:
                apres_mot = debut + 0.01
        else:
            debut = max(curseur, fin_principal) if genre == "fin" else curseur
        p["debut"] = debut
        p["_n"] = n
        _preparer_medias(p, dossier, quoi)
        plans.append(p)
        curseur = debut + float(p["duree"]) if isinstance(p.get("duree"), (int, float)) else debut + _duree_par_defaut(p, montage)

    for i, p in enumerate(plans):
        quoi = f"plan {i + 1}"
        suivant = plans[i + 1]["debut"] if i + 1 < len(plans) else None
        if "fin" in p:
            p["duree"] = reperes.instant(p.pop("fin"), f"{quoi}.fin", p["debut"], fin=True) - p["debut"]
        elif "duree" not in p:
            if suivant is not None and suivant > p["debut"]:
                p["duree"] = suivant - p["debut"]
            else:
                p["duree"] = _duree_par_defaut(p, montage)
        p["duree"] = round(_nombre(p["duree"], f"{quoi}.duree", 0.1), 3)
        if p["type"] == "scene":
            styles.controler_lecture(p, montage["style"], quoi, avis)
        if p["type"] == "video" and p.get("_info"):
            reste = p["_info"]["duree"] - float(p.get("depuis", 0))
            if p["duree"] > reste + 0.05:
                avis.append(f"{quoi} : la source ne dure plus que {reste:.2f} s pour {p['duree']:.2f} s demandées ; "
                            "la dernière image restera figée.")
    for a, b in zip(sorted(plans, key=lambda x: x["debut"]), sorted(plans, key=lambda x: x["debut"])[1:]):
        if b["debut"] < a["debut"] + a["duree"] - 0.02:
            avis.append(f"Les plans {a['_n'] + 1} et {b['_n'] + 1} se chevauchent : le plan {max(a, b, key=lambda x: x['_n'])['_n'] + 1} passe devant.")

    total = max([fin_principal, fin_voix] + [p["debut"] + p["duree"] for p in plans])
    if "duree" in brut:
        total = _nombre(brut["duree"], "duree", 0.5)
    if total <= 0:
        raise Erreur("Montage vide : ajoute un rush principal, une voix ou des plans.")
    if total > 900:
        raise Erreur(f"Durée de {total:.0f} s : la limite est de 15 minutes par montage.")
    montage["duree"] = round(total, 3)
    montage["plans"] = plans

    if not montage["principal"]:
        bord = 0.0
        for p in sorted(plans, key=lambda x: x["debut"]):
            if p["debut"] > bord + 0.1:
                avis.append(f"Trou sans image de {bord:.2f} s à {p['debut']:.2f} s (fond de marque affiché).")
            bord = max(bord, p["debut"] + p["duree"])

    calques = []
    for n, source in enumerate(brut.get("calques", [])):
        c, quoi = dict(source), f"calque {n + 1}"
        if c.get("type") not in TYPES_CALQUES:
            raise Erreur(f"{quoi} : type {c.get('type')!r} inconnu. Choix : {', '.join(sorted(TYPES_CALQUES))}")
        _champs_inconnus(c, quoi, "calque", avis)
        c["debut"] = reperes.instant(c.get("debut", 0), f"{quoi}.debut")
        if "fin" in c:
            c["duree"] = reperes.instant(c.pop("fin"), f"{quoi}.fin", c["debut"], fin=True) - c["debut"]
        c["duree"] = _nombre(c.get("duree", 3.0), f"{quoi}.duree", 0.1)
        if c["debut"] >= total:
            avis.append(f"{quoi} commence après la fin de la vidéo : il est ignoré.")
            continue
        c["duree"] = round(min(c["duree"], total - c["debut"]), 3)
        _preparer_medias(c, dossier, quoi)
        calques.append(c)
    montage["calques"] = calques

    habillage = dict(brut.get("habillage", {}))
    for bloc in ("filigrane", "contact"):
        if isinstance(habillage.get(bloc), dict) and habillage[bloc].get("logo"):
            habillage[bloc] = {**habillage[bloc], "logo_chemin": resoudre(habillage[bloc]["logo"], dossier)}
    if isinstance(habillage.get("cadre_image"), str):
        habillage["cadre_chemin"] = resoudre(habillage["cadre_image"], dossier)
    montage["habillage"] = habillage

    st = brut.get("sous_titres")
    montage["sous_titres"] = None if st is False or (st or {}).get("actif") is False else dict(st or {})
    if st and montage["sous_titres"] is not None and not mots:
        raise Erreur("Sous-titres demandés mais aucune transcription : lance « imprvd.py transcrire » d'abord.")

    montage["sons"] = []
    for n, source in enumerate(brut.get("sons", [])):
        s = dict(source)
        s["chemin"] = resoudre(s.get("fichier", ""), dossier)
        s["debut"] = reperes.instant(s.get("a", 0), f"son {n + 1}.a")
        if s["debut"] < total:
            s["duree"] = round(min(sonder(s["chemin"])["duree"], total - s["debut"]), 3)
            montage["sons"].append(s)

    montage["musique"] = None
    musique = brut.get("musique")
    # un film en scènes a la musique et les bruitages de son style, sauf « false » ; sur un rush parlé, il faut les demander
    montage["musique_du_style"] = a_des_scenes and (musique == "style" or (musique is None and not montage["principal"]))
    montage["bruitages"] = a_des_scenes and bool(brut.get("bruitages", not montage["principal"]))
    if musique == "style" and not a_des_scenes:
        raise Erreur("musique « style » : ce montage n'a aucune scène.")
    if isinstance(musique, dict):
        m = dict(musique)
        m["chemin"] = resoudre(m.get("fichier", ""), dossier)
        m["volume"] = _nombre(m.get("volume", 0.5), "musique.volume")
        m["depuis"] = _nombre(m.get("depuis", 0), "musique.depuis")
        m["sous_voix"] = bool(m.get("sous_voix", True))
        montage["musique"] = m
    return montage, avis


def _plans(brut):
    """« scenes » est l'écriture courte d'un film en motion design : une liste de scènes sans « type »."""
    if brut.get("scenes") is None:
        return brut.get("plans", [])
    if brut.get("plans"):
        raise Erreur("Utilise « scenes » (film en motion design) ou « plans » (montage), pas les deux. Dans « plans », une scène s'écrit {\"type\": \"scene\", \"modele\": ...}.")
    if not isinstance(brut["scenes"], list) or not all(isinstance(s, dict) for s in brut["scenes"]):
        raise Erreur("« scenes » doit être une liste d'objets {\"modele\": ...}.")
    return [{**s, "type": "scene"} for s in brut["scenes"]]


def _duree_par_defaut(plan, montage):
    return styles.duree_scene(plan, montage["style"]) if plan["type"] == "scene" else DUREE_PAR_DEFAUT.get(plan["type"], 3.0)


def _voisin(media, suffixe):
    """Fichier rangé à côté d'un média par les outils : « rush.mots.json », sinon « mots.json »."""
    candidats = (media.with_name(f"{media.stem}.{suffixe}"), media.with_name(suffixe))
    return next((c for c in candidats if c.is_file()), None)


def _charger_mots(brut, dossier, montage, avis):
    """Transcription calée sur le temps de la vidéo finale.

    Cherchée dans « mots », puis à la racine du projet, puis à côté du média parlé.
    """
    principal, voix = montage["principal"], montage["voix"]
    parle = principal if principal and principal["son"] else voix
    if "mots" in brut:
        fichier = dossier / brut["mots"]
        if not fichier.is_file():
            raise Erreur(f"Transcription introuvable : {fichier}")
    else:
        fichier = dossier / "mots.json"
        if not fichier.is_file():
            fichier = _voisin(parle["chemin"], "mots.json") if parle else None
    if fichier is None:
        if parle and brut.get("sous_titres") is not False:
            avis.append("Aucune transcription trouvée : la vidéo n'aura pas de sous-titres. "
                        "Lance « transcrire » sur le média parlé, ou mets « sous_titres »: false.")
        return []
    mots = aplatir(lire_json(fichier))
    if parle is not None and parle is principal:
        debut, duree = principal["depuis"], principal["duree"]
        mots = [{**m, "s": round(max(m["s"] - debut, 0.0), 3), "e": round(min(m["e"] - debut, duree), 3)}
                for m in mots if debut - 0.05 <= m["s"] < debut + duree - 0.05]
    return mots


def _charger_temps_forts(brut, dossier):
    musique = brut["musique"] if isinstance(brut.get("musique"), dict) else {}
    fichier = dossier / "rythme.json"
    if not fichier.is_file() and musique.get("fichier"):
        fichier = _voisin(resoudre(musique["fichier"], dossier), "rythme.json")
    if fichier is None or not fichier.is_file():
        return []
    depart = float(musique.get("depuis", 0))  # les temps sont ceux du fichier musical
    return [round(t - depart, 3) for t in lire_json(fichier).get("temps_forts", []) if t >= depart]


def _preparer_medias(element, dossier, quoi):
    """Résout les chemins de médias cités par un plan ou un calque."""
    genre = element["type"]
    if genre in ("video", "image", "vignette", "decoupe") and not element.get("fichier"):
        raise Erreur(f"{quoi} ({genre}) : « fichier » est obligatoire.")
    for champ in ("fichier", "fond_media", "image", "photo", "logo", "personnage"):
        valeur = element.get(champ)
        if isinstance(valeur, str) and valeur:
            element[f"{champ}_chemin"] = resoudre(valeur, dossier)
    if genre == "trois_bandes":
        fichiers = element.get("fichiers", [])
        if not 2 <= len(fichiers) <= 3:
            raise Erreur(f"{quoi} : « fichiers » doit contenir 2 ou 3 médias.")
        element["chemins"] = [resoudre(f, dossier) for f in fichiers]
    chemin = element.get("fichier_chemin")
    if chemin and chemin.suffix.lower() in EXT_VIDEO:
        element["_info"] = sonder(chemin)
