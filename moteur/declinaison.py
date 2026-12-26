"""Déclinaisons d'un montage dans d'autres formats (seulement quand la personne le demande).

Chaque déclinaison est un dossier de montage complet : declinaisons/<format>/montage.json, avec les chemins
des médias rendus absolus. Les originaux ne sont ni copiés ni modifiés. Une déclinaison se relit à
l'aperçu comme un montage neuf : un cadrage pensé en vertical se coupe souvent mal en horizontal.
"""
import pathlib
import shutil

from . import charte
from .commun import Erreur, ecrire_json, lire_json
from .composer import monter

CHAMPS_CHEMIN = {"fichier", "fond_media", "image", "photo", "logo", "cadre_image", "mots", "coupes", "personnage"}
VOISINS = ("mots.json", "rythme.json")


def nom_dossier(format_):
    return format_.replace(":", "x")


def _absolus(valeur, base, cle=None):
    """Rend absolus les chemins de médias qui existent, en parcourant tout le montage."""
    if isinstance(valeur, dict):
        return {k: _absolus(v, base, k) for k, v in valeur.items()}
    if isinstance(valeur, list):
        return [_absolus(v, base, cle) for v in valeur]
    if isinstance(valeur, str) and (cle in CHAMPS_CHEMIN or cle == "fichiers"):
        chemin = pathlib.Path(valeur).expanduser()
        chemin = chemin if chemin.is_absolute() else base / chemin
        if chemin.is_file():
            return str(chemin.resolve())
    return valeur


def decliner(dossier, formats):
    base = pathlib.Path(dossier).resolve()
    brut = lire_json(base / "montage.json")
    origine = brut.get("format", "9:16")
    demandes = [f.strip() for f in formats if f.strip()]
    if not demandes:
        raise Erreur("Indique au moins un format, ex. 1:1,16:9.")
    for f in demandes:
        charte.format_video(f)  # refuse un format inconnu avant d'écrire quoi que ce soit
        if f == origine:
            raise Erreur(f"Le montage est déjà en {f}.")

    resultats = []
    for f in demandes:
        cible = base / "declinaisons" / nom_dossier(f)
        cible.mkdir(parents=True, exist_ok=True)
        for voisin in VOISINS:
            if (base / voisin).is_file():
                shutil.copy2(base / voisin, cible / voisin)
        if (base / "marques").is_dir():
            shutil.copytree(base / "marques", cible / "marques", dirs_exist_ok=True)
        montage = _absolus(brut, base)
        montage["format"] = f
        montage["titre"] = f"{brut.get('titre') or base.name}_{nom_dossier(f)}"
        montage["_declinaison_de"] = str(base / "montage.json")
        ecrire_json(cible / "montage.json", montage)
        resolu, avis = monter(cible)
        if brut.get("habillage", {}).get("cadre_image"):
            avis.append("cadre_image est dessiné pour le format d'origine : le remplacer ou le retirer.")
        if origine == "9:16" and f == "16:9":
            avis.append("Passage du vertical à l'horizontal : vérifier le cadrage de chaque plan (« cadrage », « ajustement »).")
        resultats.append({"format": f, "dossier": str(cible), "duree": resolu["duree"], "avertissements": avis})
    return {"declinaisons": resultats,
            "suite": "Pour chaque dossier : apercu (relire la planche), corriger son montage.json, puis rendre et livrer."}
