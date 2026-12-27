"""Quel service génère les images et les vidéos : OpenRouter (un compte, tous les modèles) ou une clé Gemini directe."""
import os
import pathlib

from moteur.commun import RACINE, Erreur

from . import gemini, openrouter
from .connexion import trouver_cle

CLIENTS = {"openrouter": openrouter.Client, "gemini": gemini.Client}


def reglages(dossier=None):
    """Réglages facultatifs : défauts, puis .env de l'application, .env de la vidéo, variables d'environnement. Jamais la clé."""
    valeurs = {**openrouter.DEFAUTS, **gemini.DEFAUTS, "STUDIO_FOURNISSEUR": ""}
    for fichier in [RACINE / ".env"] + ([pathlib.Path(dossier) / ".env"] if dossier else []):
        if fichier.is_file():
            for ligne in fichier.read_text(encoding="utf-8-sig").splitlines():
                nom, signe, valeur = ligne.strip().partition("=")
                if signe and nom.strip() in valeurs:
                    valeurs[nom.strip()] = valeur.strip().strip("\"'")
    valeurs.update({k: os.environ[k] for k in valeurs if os.environ.get(k)})
    return valeurs


def ouvrir(dossier=None, voulu=None):
    """(client, réglages). Sans choix : celui dont la clé est là, OpenRouter d'abord."""
    conf = reglages(dossier)
    nom = (voulu or conf["STUDIO_FOURNISSEUR"]).strip().lower()
    if nom and nom not in CLIENTS:
        raise Erreur(f"Fournisseur inconnu : {nom}. Choix : {', '.join(CLIENTS)}.")
    if not nom:
        nom = "gemini" if not trouver_cle(dossier)[0] and trouver_cle(dossier, "gemini")[0] else "openrouter"
    return CLIENTS[nom](trouver_cle(dossier, nom)[0]), conf
