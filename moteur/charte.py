"""Formats (avec zones sûres) et chartes de marque traduites en variables CSS."""
import pathlib
import re
import shutil

from .commun import RACINE, Erreur, lire_json

# « marges » (haut, droite, bas, gauche) : zone des textes à lire. En 9:16, c'est la zone commune à TikTok,
# Reels et Shorts (288 à 1248 px en hauteur, 120 à 888 px en largeur).
# « habillage » : le logo et le bouton contact peuvent aller plus près des bords.
FORMATS = {
    "9:16": {"largeur": 1080, "hauteur": 1920, "marges": (290, 192, 672, 120), "habillage": (150, 54, 470, 70)},
    "4:5": {"largeur": 1080, "hauteur": 1350, "marges": (90, 70, 150, 70), "habillage": (60, 54, 60, 54)},
    "1:1": {"largeur": 1080, "hauteur": 1080, "marges": (70, 70, 110, 70), "habillage": (50, 54, 40, 54)},
    "16:9": {"largeur": 1920, "hauteur": 1080, "marges": (80, 110, 110, 110), "habillage": (50, 70, 50, 70)},
}

POLICES = {
    "Montserrat": ("montserrat", (500, 700, 900)),
    "Inter": ("inter", (500, 700, 900)),
    "Outfit": ("outfit", (500, 700, 900)),
    "Playfair Display": ("playfair-display", (500, 700, 900)),
    "JetBrains Mono": ("jetbrains-mono", (500, 700)),
}

NEUTRE = {
    "nom": "Neutre",
    "couleurs": {"fond": "#101114", "texte": "#F5F5F2", "accent": "#F2B705", "accent2": "#FFFFFF", "sur_accent": "#141414"},
    "polices": {"titre": "Montserrat", "texte": "Inter"},
    "logo": None, "contact": {}, "slogan": "",
    "sous_titres": {"style": "boite", "taille": 60, "position": "bas", "majuscules": True},
    "vocabulaire": [],
}


def format_video(nom):
    if nom not in FORMATS:
        raise Erreur(f"Format inconnu : {nom}. Choix : {', '.join(FORMATS)}")
    return FORMATS[nom]


def lister_marques(dossier_video=None):
    noms = {p.stem for p in (RACINE / "marques").glob("*.json")}
    if dossier_video:
        noms |= {p.stem for p in (pathlib.Path(dossier_video) / "marques").glob("*.json")}
    return sorted(noms)


def charger_marque(nom=None, dossier_video=None):
    """Charge marques/<nom>.json (ou une marque écrite dans le montage) : d'abord celles du dossier vidéo, puis celles livrées avec l'application."""
    if not nom:
        return {**NEUTRE, "_dossier": RACINE, "_couleurs": False}
    if isinstance(nom, dict):  # marque écrite directement dans le montage
        return _completer(nom, "la marque du montage", pathlib.Path(dossier_video or "."))
    if not re.fullmatch(r"[A-Za-z0-9_-]+", str(nom)):
        raise Erreur(f"Nom de marque invalide : {nom!r}")
    candidats = ([pathlib.Path(dossier_video) / "marques" / f"{nom}.json"] if dossier_video else []) + [RACINE / "marques" / f"{nom}.json"]
    chemin = next((c for c in candidats if c.is_file()), None)
    if chemin is None:
        raise Erreur(f"Marque inconnue : {nom}. Disponibles : {', '.join(lister_marques(dossier_video))}")
    return _completer(lire_json(chemin), chemin.name, chemin.parent)


def _completer(brut, source, dossier):
    marque = {**NEUTRE, **brut}
    for bloc in ("couleurs", "polices", "sous_titres"):
        marque[bloc] = {**NEUTRE[bloc], **brut.get(bloc, {})}
    for cle_couleur, valeur in marque["couleurs"].items():
        if not re.fullmatch(r"#[0-9A-Fa-f]{6}", str(valeur)):
            raise Erreur(f"Couleur « {cle_couleur} » invalide dans {source} : {valeur} (attendu #RRGGBB)")
    marque["_dossier"] = dossier
    marque["_couleurs"] = bool(brut.get("couleurs"))  # sinon, le style garde ses propres couleurs
    return marque


def variables_css(marque):
    c = marque["couleurs"]
    return (":root{" + "".join(f"--{k.replace('_', '-')}:{v};" for k, v in c.items())
            + f"--police-titre:'{marque['polices']['titre']}',sans-serif;"
            + f"--police-texte:'{marque['polices']['texte']}',sans-serif;}}")


def installer_polices(marque, projet):
    """Copie les polices (paquets @fontsource) dans le projet : aucun appel réseau pendant le rendu."""
    css = []
    destination = projet / "polices"
    destination.mkdir(parents=True, exist_ok=True)
    for famille in sorted({marque["polices"]["titre"], marque["polices"]["texte"], "Inter"}):
        if famille not in POLICES:
            raise Erreur(f"Police non livrée : {famille}. Choix : {', '.join(POLICES)}")
        paquet, graisses = POLICES[famille]
        source = RACINE / "node_modules" / "@fontsource" / paquet / "files"
        for graisse in graisses:
            for sous_ensemble, plage in (("latin", "U+0000-00FF,U+0152-0153,U+2000-206F,U+20AC,U+2122,U+2191,U+2193"),
                                         ("latin-ext", "U+0100-024F,U+0259,U+1E00-1EFF,U+2020,U+20A0-20AB,U+20AD-20CF")):
                fichier = source / f"{paquet}-{sous_ensemble}-{graisse}-normal.woff2"
                if not fichier.is_file():
                    raise Erreur(f"Police absente : {fichier.name}. Lance « python imprvd.py installer ».")
                shutil.copy2(fichier, destination / fichier.name)
                css.append(f"@font-face{{font-family:'{famille}';font-weight:{graisse};font-display:block;"
                           f"src:url('polices/{fichier.name}') format('woff2');unicode-range:{plage};}}")
    return "".join(css)
