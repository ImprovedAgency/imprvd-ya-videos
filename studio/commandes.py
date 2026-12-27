"""Sous-commandes « imprvd.py studio ... »."""
import pathlib

from moteur import charte
from moteur.commun import Erreur

from . import catalogue, realisation
from .fournisseur import CLIENTS, ouvrir


def declarer(analyseur):
    sous = analyseur.add_subparsers(dest="action", required=True, metavar="action")
    analyseur.add_argument("--fournisseur", choices=list(CLIENTS), help="openrouter ou gemini (défaut : celui dont la clé est connectée)")
    sous.add_parser("catalogue", help="genres, mouvements de caméra, optiques et lumières")
    c = sous.add_parser("modeles", help="modèles disponibles chez OpenRouter ou Gemini"); c.add_argument("--type", default="video", choices=["texte", "image", "video", "voix"]); c.add_argument("--filtre", default="")
    c = sous.add_parser("realiser", help="découpage à partir d'un brief (appel IA payant)")
    c.add_argument("dossier"); c.add_argument("--brief", required=True, help="texte, ou @chemin d'un fichier")
    c.add_argument("--genre", default="pub_produit", choices=list(catalogue.GENRES)); c.add_argument("--plans", type=int, default=5)
    c.add_argument("--format", default="9:16", choices=list(charte.FORMATS)); c.add_argument("--marque"); c.add_argument("--reference", action="append", default=[])
    sous.add_parser("fiches", help="exporte les prompts de studio.json (sans clé)").add_argument("dossier")
    c = sous.add_parser("produire", help="devis, puis génération avec --confirmer")
    c.add_argument("dossier"); c.add_argument("--images", action="store_true"); c.add_argument("--videos", action="store_true"); c.add_argument("--voix", action="store_true")
    c.add_argument("--confirmer", action="store_true"); c.add_argument("--budget", type=float, help="plafond en dollars"); c.add_argument("--resolution", default="720p")
    sous.add_parser("assembler", help="fabrique montage.json avec les médias du studio").add_argument("dossier")


def executer(args):
    action = args.action
    if action == "catalogue":
        return catalogue.liste()
    if action == "fiches":
        return {"fiches": str(realisation.fiches(args.dossier))}
    if action == "assembler":
        return realisation.assembler(args.dossier)
    client, conf = ouvrir(getattr(args, "dossier", None), args.fournisseur)
    if action == "modeles":
        return [m["id"] for m in client.modeles(args.type) if args.filtre.lower() in m["id"].lower()]
    pathlib.Path(args.dossier).mkdir(parents=True, exist_ok=True)
    if action == "realiser":
        brief = args.brief
        if brief.startswith("@"):
            fichier = pathlib.Path(brief[1:])
            if not fichier.is_file():
                raise Erreur(f"Brief introuvable : {fichier}")
            brief = fichier.read_text(encoding="utf-8-sig")
        projet = realisation.realiser(args.dossier, client, conf[f"{client.PREFIXE}_MODELE_TEXTE"], brief, args.genre,
                                      min(max(args.plans, 1), 20), args.format, args.marque, args.reference)
        return {"titre": projet["titre"], "accroche": projet["accroche"], "plans": [p["titre"] for p in projet["plans"]]}
    quoi = [n for n in ("images", "videos", "voix") if getattr(args, n)]
    if not quoi:
        raise Erreur("Précise ce qu'il faut produire : --images, --videos et/ou --voix.")
    return realisation.produire(args.dossier, quoi, client, conf, args.confirmer, args.budget, args.resolution)
