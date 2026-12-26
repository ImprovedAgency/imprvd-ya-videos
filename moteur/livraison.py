"""Livraison : un dossier prêt à envoyer (vidéo, couverture, sous-titres, rapport de contrôle).

Le rapport distingue ce qui a été contrôlé par la machine de ce qui reste à vérifier par une personne.
"""
import datetime
import os
import pathlib
import re
import shutil

from .commun import Erreur, ecrire_json, lancer
from .composer import monter
from .rendu import controler, controler_voix

PLANS_DE_COUVERTURE = ("titre", "mots", "citation", "motion", "scene")
VERSION = re.compile(r"_v(\d+)$")


def dernier_rendu(base):
    """Le MP4 le plus récent de rendus/ (les fichiers intermédiaires .brut et .partiel sont ignorés)."""
    rendus = [p for p in (base / "rendus").glob("*.mp4") if not p.stem.endswith((".brut", ".partiel"))]
    if not rendus:
        raise Erreur(f"Aucun rendu dans {base / 'rendus'}. Lance d'abord « rendre ».")
    return max(rendus, key=lambda p: p.stat().st_mtime)


def instant_de_couverture(montage):
    """Milieu du premier plan de texte (titre, mots, citation, motion, scène), sinon 1 s ; jamais la carte de fin."""
    for p in sorted(montage["plans"], key=lambda x: x["debut"]):
        if p["type"] in PLANS_DE_COUVERTURE:
            return round(p["debut"] + p["duree"] / 2, 2)
    return round(min(1.0, montage["duree"] / 2), 2)


def extraire_image(video, instant, sortie):
    lancer(["ffmpeg", "-v", "error", "-y", "-ss", f"{instant:.3f}", "-i", str(video), "-frames:v", "1", "-q:v", "2", str(sortie)])
    return sortie


def _placer(source, cible):
    try:
        os.link(source, cible)
    except OSError:
        shutil.copy2(source, cible)


def livrer(dossier, video=None, couverture_a=None, voix=False):
    from . import films
    filme = films.est_un_film(dossier)
    montage, avis = films.pour_livraison(dossier) if filme else monter(dossier)
    base = montage["dossier"]
    video = pathlib.Path(video).resolve() if video else dernier_rendu(base)
    if not video.is_file():
        raise Erreur(f"Vidéo introuvable : {video}")

    rapport_controle = controler(video)
    if couverture_a is None:
        couverture_a = montage["couverture"] if filme else instant_de_couverture(montage)
    if not 0 <= couverture_a < rapport_controle["duree"]:
        raise Erreur(f"Instant de couverture hors de la vidéo : {couverture_a} s (durée {rapport_controle['duree']} s).")

    nom = video.stem
    cible = base / "livraison" / nom
    if cible.exists():
        shutil.rmtree(cible)
    cible.mkdir(parents=True)
    fichiers = {"video": cible / video.name, "couverture": cible / f"{nom}_couverture.jpg"}
    _placer(video, fichiers["video"])
    extraire_image(video, couverture_a, fichiers["couverture"])
    srt = base / "sous_titres.srt"
    if srt.is_file() and srt.stat().st_size:
        fichiers["sous_titres"] = cible / f"{nom}.srt"
        shutil.copy2(srt, fichiers["sous_titres"])

    a_verifier = ["Regarder la vidéo en entier, avec le son, sur un téléphone.",
                  "Relire chaque texte à l'écran : noms propres, chiffres, numéros, prix."]
    if montage["mots"]:
        a_verifier.append("Relire les sous-titres : la transcription automatique peut se tromper.")
    if voix:
        if montage["mots"]:
            rapport_controle["voix"] = controler_voix(video, dossier, attendus=[m for m in montage["mots"] if m["s"] < montage["duree"]])
        else:
            avis.append("Contrôle de la voix demandé, mais le montage n'a pas de transcription.")
    elif montage["mots"] and montage["musique"]:
        a_verifier.append("Voix sous la musique non contrôlée par la machine (relancer avec le contrôle de la voix).")

    problemes = list(rapport_controle["problemes"])
    voix_controlee = rapport_controle.get("voix")
    if voix_controlee and voix_controlee["part_retrouvee"] < 0.9:
        problemes.append(f"voix : {round(voix_controlee['part_retrouvee'] * 100)} % des mots retrouvés, réécouter les passages signalés")

    rapport = {
        "titre": montage.get("titre") or base.name,
        "marque": montage["marque"]["nom"] if isinstance(montage.get("marque"), dict) else montage.get("marque"),
        "format": montage["format"],
        "livre_le": datetime.datetime.now().isoformat(timespec="seconds"),
        "fichiers": {k: v.name for k, v in fichiers.items()},
        "couverture_a": couverture_a,
        "controle": rapport_controle,
        "avertissements_du_montage": avis,
        "problemes": problemes,
        "pret": not problemes,
        "a_verifier_par_une_personne": a_verifier,
    }
    ecrire_json(cible / "rapport.json", rapport)
    (cible / "LISEZMOI.txt").write_text(_resume(rapport), encoding="utf8")
    return {"dossier": str(cible), **{k: str(v) for k, v in fichiers.items()}, "pret": rapport["pret"],
            "problemes": problemes, "a_verifier_par_une_personne": a_verifier,
            "suite": "Textes de publication : skill imprvd-reseaux, puis publications.md dans ce dossier."}


def _resume(r):
    c = r["controle"]
    lignes = [f"{r['titre']} ({r['format']}, {c['duree']} s, {c['dimensions']}, {c['ips']} i/s)", ""]
    lignes += [f"- {role} : {nom}" for role, nom in r["fichiers"].items()]
    if "volume_lufs" in c:
        lignes += ["", f"Volume : {c['volume_lufs']} LUFS (cible -14), crête {c.get('crete_dbfs')} dBFS."]
    lignes += ["", "Problèmes détectés : aucun" if not r["problemes"] else "Problèmes détectés :"]
    lignes += [f"- {p}" for p in r["problemes"]]
    lignes += ["", "À vérifier par une personne avant publication :"]
    lignes += [f"- {a}" for a in r["a_verifier_par_une_personne"]]
    return "\n".join(lignes) + "\n"
