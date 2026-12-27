"""Schéma JSON de montage.json, construit à partir des constantes du moteur (il ne peut donc pas diverger).

Sert aux IA (outil MCP ecrire_montage, fichier docs/montage.schema.json) et aux éditeurs de texte.
Le moteur reste l'arbitre final : il vérifie aussi ce qu'un schéma ne sait pas dire (médias présents,
phrase trouvée dans la transcription, temps fort existant).
"""
import json

from . import cameras, charte, styles
from .composer import POSITIONS
from .montage import TYPES_CALQUES, TYPES_PLANS

COMPOSANTS = ("compteur", "titre_ressort", "trace", "particules", "eclat")
FICHIER = "Chemin du média, relatif au dossier de la vidéo ou absolu."


def _s(type_, description, **autres):
    return {"type": type_, "description": description, **autres}


def _enum(valeurs, description):
    return {"enum": list(valeurs), "description": description}


REF = lambda nom: {"$ref": f"#/$defs/{nom}"}

INSTANT_DEF = {
    "description": "Instant en secondes, ou calé sur des mots dits, ou sur un temps fort de la musique.",
    "oneOf": [
        {"type": "number", "minimum": 0},
        {"type": "object", "required": ["sur"], "additionalProperties": False, "properties": {
            "sur": _s("string", "Phrase copiée de la transcription (accents et ponctuation ignorés)."),
            "decalage": _s("number", "Décalage en secondes, ex. -0.1.")}},
        {"type": "object", "required": ["temps_fort"], "additionalProperties": False, "properties": {
            "temps_fort": _s("integer", "Numéro du temps fort dans rythme.json (à partir de 0).", minimum=0),
            "decalage": _s("number", "Décalage en secondes.")}},
    ],
}

DEFS = {
    "instant": INSTANT_DEF,
    "texte": _s("string", "Texte affiché : mots du rush ou du brief uniquement, jamais un fait inventé."),
    "accents": {"type": "array", "items": {"type": "string"}, "description": "Mots du texte mis en couleur d'accent."},
    "fichier": _s("string", "Chemin du média, relatif au dossier de la vidéo ou absolu."),
    "camera": _enum(cameras.CAMERAS, "Mouvement simulé sur le cadrage (pas de vraie 3D)."),
    "optique": REF("optique"),
    "composant": _enum(COMPOSANTS, "Composant animé (props : voir le guide)."),
}
INSTANT, TEXTE, ACCENTS = REF("instant"), REF("texte"), REF("accents")
MINUTAGE = {
    "debut": INSTANT,
    "duree": _s("number", "Durée en secondes.", exclusiveMinimum=0),
    "fin": {**INSTANT, "description": "À la place de duree ; avec « sur », c'est la fin de la phrase."},
}

CHAMPS_PLANS = {
    "video": {"fichier": REF("fichier"), "depuis": _s("number", "Point d'entrée dans la source (s).", minimum=0),
              "zoom": _enum(["avant", "arriere", "aucun"], "Zoom lent (ignoré si camera)."),
              "camera": REF("camera"),
              "optique": REF("optique"),
              "cadrage": _s("string", "Point d'intérêt CSS, ex. « 50% 35% »."),
              "ajustement": _enum(["contenir"], "Montrer l'image entière (bandes de fond)."),
              "son": _s("boolean", "Garder le son de la source."), "volume": _s("number", "Volume du son (1 = original).", minimum=0)},
    "titre": {"texte": TEXTE, "accents": ACCENTS, "surtitre": TEXTE, "sous_titre": TEXTE, "fond_media": REF("fichier")},
    "citation": {"texte": TEXTE, "accents": ACCENTS, "auteur": _s("string", "Auteur réel de la citation."), "fond_media": REF("fichier")},
    "trois_bandes": {"fichiers": {"type": "array", "items": {"type": "string"}, "minItems": 2, "maxItems": 3, "description": FICHIER},
                     "depuis": {"type": "array", "items": {"type": "number"}}},
    "mots": {"accents": ACCENTS, "par_ecran": _s("integer", "Mots par écran (3).", minimum=1),
             "max_caracteres": _s("integer", "Caractères par écran (18).", minimum=4), "fond_media": REF("fichier")},
    "fin": {"accroche": TEXTE, "accroche_accent": TEXTE, "chapeau": TEXTE,
            "prix": _s("string", "Prix exact du brief, jamais estimé."), "devise": _s("string", "FCFA par défaut."),
            "encadre": {"type": "object", "properties": {"texte": TEXTE, "etapes": {"type": "array", "items": {"type": "string"}, "maxItems": 4}}},
            "avantages": {"type": "array", "items": {"type": "string"}, "maxItems": 4}, "lieu": TEXTE,
            "image": REF("fichier"), "bouton": _s("string", "Appel à l'action, ex. « Écrivez-nous »."),
            "telephone": _s("string", "Numéro exact ; par défaut celui de la marque."), "logo": REF("fichier")},
    "motion": {"composant": REF("composant"), "props": _s("object", "Réglages du composant (voir guide)."),
               "fond_media": REF("fichier"), "voile": _s("boolean", "Assombrir le fond média."),
               "fond": _enum(["transparent"], "Laisser voir ce qui est dessous.")},
}
CHAMPS_PLANS["image"] = CHAMPS_PLANS["video"]

PHRASE = {"oneOf": [TEXTE, {"type": "object", "required": ["texte"], "properties": {"titre": TEXTE, "texte": TEXTE}}]}
TYPES_DE_SCENE = {
    "accents": ACCENTS, "fichier": REF("fichier"), "image": REF("fichier"), "logo": REF("fichier"), "personnage": REF("fichier"),
    "valeur": {"type": ["number", "string"]}, "de": {"type": "number"}, "avant": PHRASE, "apres": PHRASE,
    "messages": {"type": "array", "minItems": 1, "items": {"type": "object", "required": ["texte"], "properties": {
        "de": _enum(["client", "nous"], "Qui parle."), "texte": TEXTE, "heure": _s("string", "ex. 08:12")}}},
    "elements": {"type": "array", "items": {"type": "string"}, "minItems": 1}, "lignes": {"type": "array", "items": {"type": "string"}},
}


def _champs_de_scene(modele):
    champs = {}
    for nom, aide in modele["champs"].items():
        forme = TYPES_DE_SCENE.get(nom, {"type": "string"})
        limite = {"maxItems": modele["max"]} if forme.get("type") == "array" and nom != "accents" and "max" in modele else {}
        champs[nom] = {**(forme if "$ref" not in forme else {"allOf": [forme]}), **limite, "description": aide[0].upper() + aide[1:] + "."}
    return {**champs, "transparent": _s("boolean", "Scène posée sur la vidéo qui est dessous (sans fond)."),
            "voile": _s("boolean", "false : ne pas assombrir la vidéo sous une scène transparente."),
            "dessin": _s("string", "Dessin propre à cette scène, écrit dans style.js (skills/creer-style).")}


CHAMPS_SCENES = {nom: {"modele": _s("string", "Modèle de scène."), **_champs_de_scene(m)} for nom, m in styles.modeles().items()}
CHAMPS_PLANS["scene"] = {"modele": _enum(styles.modeles(), "Modèle de scène (motion design dans le style choisi).")}

CHAMPS_CALQUES = {
    "appel": {"nom": TEXTE, "sous_titre": TEXTE, "photo": REF("fichier")},
    "notification": {"application": TEXTE, "titre": TEXTE, "message": TEXTE, "heure": _s("string", "ex. 09:41"), "image": REF("fichier")},
    "vignette": {"fichier": REF("fichier"), "largeur": _s("number", "Part de la largeur de l'écran (0.36).", exclusiveMinimum=0, maximum=1),
                 "depuis": _s("number", "Point d'entrée (s).", minimum=0), "son": _s("boolean", "Garder le son.")},
    "badge": {"texte": TEXTE},
    "texte": {"texte": TEXTE, "accents": ACCENTS, "taille": _s("number", "Taille en pixels.", exclusiveMinimum=0)},
    "decoupe": {"fichier": _s("string", "PNG issu de « detourer »."), "largeur": _s("number", "Largeur en pixels.", exclusiveMinimum=0)},
    "motion": {"composant": REF("composant"), "props": _s("object", "Réglages du composant."),
               "masquer_sous_titres": _s("boolean", "Masquer les sous-titres pendant le calque (true).")},
}

OBLIGATOIRES = {"video": ["fichier"], "image": ["fichier"], "trois_bandes": ["fichiers"], "motion": ["composant"],
                "vignette": ["fichier"], "decoupe": ["fichier"]}


def _scenes():
    """Une variante par modèle de scène ; « type » n'est utile que dans « plans »."""
    return {"description": "Scène de motion design, dessinée dans le style choisi.", "oneOf": [{
        "title": f"scène {nom}", "type": "object", "required": ["modele", *m["requis"]],
        "properties": {"type": {"const": "scene"}, **CHAMPS_SCENES[nom], "modele": {"const": nom, "description": m["role"]}, **MINUTAGE},
        "additionalProperties": False} for nom, m in styles.modeles().items()]}


def _variantes(champs, communs, nom):
    variantes = []
    for genre, propres in champs.items():
        if genre == "scene":
            variantes.append({"title": "plan scene", "allOf": [{"required": ["type"], "properties": {"type": {"const": "scene"}}}, REF("scene")]})
            continue
        variantes.append({
            "title": f"{nom} {genre}", "type": "object",
            "required": ["type", *OBLIGATOIRES.get(genre, [])],
            "properties": {"type": {"const": genre}, **communs, **propres},
            "additionalProperties": False,
        })
    return {"oneOf": variantes}


def construire():
    assert set(CHAMPS_PLANS) == TYPES_PLANS and set(CHAMPS_CALQUES) == TYPES_CALQUES
    plan = _variantes(CHAMPS_PLANS, {**MINUTAGE, "transition": _enum(cameras.TRANSITIONS, "Entrée du plan (coupe par défaut).")}, "plan")
    calque = _variantes(CHAMPS_CALQUES, {**MINUTAGE, "position": _enum(POSITIONS, "Place à l'écran, dans les marges sûres.")}, "calque")
    media = lambda description, **autres: {"type": "object", "required": ["fichier"], "description": description,
                                            "properties": {"fichier": REF("fichier"), **autres}}
    return {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        "title": "montage.json (imprvd-ya-videos)",
        "description": "Montage vidéo : temps en secondes, médias relatifs au dossier de la vidéo. "
                       "Le texte à l'écran reprend les mots du rush ou du brief.",
        "type": "object",
        "$defs": {**DEFS, "scene": _scenes()},
        "additionalProperties": False,
        "patternProperties": {"^_": {"description": "Commentaire libre, ignoré par le moteur."}},
        "properties": {
            "$schema": _s("string", "Chemin de ce schéma, pour l'éditeur."),
            "titre": _s("string", "Nom de la vidéo (fichiers de rendu)."),
            "marque": {"description": "Nom d'un fichier de marques/ (outil marques), ou la marque écrite ici.", "oneOf": [{"type": "string"}, {
                "type": "object", "properties": {"nom": _s("string", "Nom affiché."), "slogan": TEXTE, "logo": REF("fichier"),
                    "couleurs": {"type": "object", "description": "#RRGGBB : fond, texte, accent, accent2, sur_accent.", "additionalProperties": {"type": "string", "pattern": "^#[0-9A-Fa-f]{6}$"}},
                    "contact": {"type": "object", "properties": {"whatsapp": _s("string", "Numéro exact."), "telephone": _s("string", "Numéro exact.")}}}}]},
            "style": _enum(styles.noms(), "Style de motion design des scènes, choisi par la personne (outil styles)."),
            "ambiance": _s("string", "Couleurs : une ambiance du style, ou « marque » pour celles de la charte."),
            "scenes": {"type": "array", "minItems": 1, "description": "Écriture courte d'un film en motion design : à la place de « plans ». Sans duree, une scène dure le temps de la lire.",
                       "items": REF("scene")},
            "bruitages": _s("boolean", "Bruitages du style (true pour un film en scènes sans rush)."),
            "format": _enum(charte.FORMATS, "Format de l'image (9:16 par défaut)."),
            "ips": _enum([24, 25, 30, 50, 60], "Images par seconde (30)."),
            "mots": _s("string", "Transcription (défaut : mots.json, puis <rush>.mots.json)."),
            "principal": media("Rush face caméra : son son continue sous les B-rolls.",
                               depuis=_s("number", "Point d'entrée (s).", minimum=0), duree=_s("number", "Durée gardée (s).", exclusiveMinimum=0),
                               son=_s("boolean", "Garder le son (true)."),
                               coupes={"description": "Fichier <rush>_net.coupes.json ou liste d'instants (temps du fichier).",
                                       "oneOf": [{"type": "string"}, {"type": "array", "items": {"type": "number"}}]},
                               zoom=_s("number", "Zoom alterné à chaque coupe (1.08 ; 1 pour aucun).", minimum=1),
                               cadrage=_s("string", "Point d'intérêt CSS (« 50% 35% »)."),
                               volume=_s("number", "Volume de la voix (1).", minimum=0)),
            "voix": media("Voix off seule (sans image)."),
            "plans": {"type": "array", "description": "B-rolls et cartes plein écran, par-dessus le principal. "
                      "Sans debut, un plan suit le précédent.", "items": plan},
            "calques": {"type": "array", "description": "Incrustations flottantes par-dessus les plans.", "items": calque},
            "habillage": {"type": "object", "additionalProperties": False, "description": "Éléments permanents, masqués pendant la carte de fin.",
                          "properties": {
                              "filigrane": {"description": "true ou réglages.", "oneOf": [{"type": "boolean"}, {"type": "object", "properties": {
                                  "texte": TEXTE, "logo": REF("fichier"), "position": _enum(["haut_droite", "haut_gauche"], "Coin."),
                                  "opacite": _s("number", "0 à 1.", minimum=0, maximum=1)}}]},
                              "cadre_rec": {"oneOf": [{"type": "boolean"}, {"type": "object", "properties": {"texte": TEXTE}}]},
                              "cadre_image": _s("string", "PNG transparent plein écran."),
                              "contact": {"oneOf": [{"type": "boolean"}, {"type": "object", "properties": {
                                  "etiquette": TEXTE, "numero": _s("string", "Numéro exact ; par défaut celui de la marque.")}}]},
                              "progression": _s("boolean", "Barre de progression.")}},
            "sous_titres": {"description": "false pour aucun ; absent = style de la marque.", "oneOf": [{"const": False}, {
                "type": "object", "additionalProperties": False, "properties": {
                    "actif": _s("boolean", "false pour aucun."),
                    "style": _enum(["progressif", "boite", "couleur"], "Style karaoké."),
                    "position": _enum(["haut", "milieu", "bas"], "Bande verticale."),
                    "taille": _s("number", "Taille en pixels (60).", exclusiveMinimum=0),
                    "majuscules": _s("boolean", "Tout en majuscules (true)."),
                    "max_caracteres": _s("integer", "Caractères par ligne (20).", minimum=8),
                    "masquer_pendant": {"type": "array", "items": {"enum": sorted(TYPES_PLANS)},
                                        "description": "Types de plans sans sous-titres."}}}]},
            "musique": {"description": "Absent : musique du style pour un film en scènes. false : aucune. « style » : la demander sur un rush.",
                        "oneOf": [{"const": False}, {"const": "style"}, media("Musique de fond, bouclée et baissée sous la voix.",
                             volume=_s("number", "0 à 1 (0.5).", minimum=0), sous_voix=_s("boolean", "Baisser sous la voix (true)."),
                             depuis=_s("number", "Point d'entrée dans la musique (s).", minimum=0))]},
            "sons": {"type": "array", "description": "Bruitages.", "items": media("Bruitage.", a=INSTANT,
                     volume=_s("number", "Volume (1).", minimum=0))},
            "duree": _s("number", "Force la durée totale (s).", minimum=0.5, maximum=900),
        },
    }


def texte(compact=False):
    if compact:
        return json.dumps(construire(), ensure_ascii=False, separators=(",", ":"))
    return json.dumps(construire(), ensure_ascii=False, indent=1) + "\n"
