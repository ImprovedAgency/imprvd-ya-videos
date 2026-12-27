"""Demander au lieu d'inventer.

Deux contrôles, communs à tous les styles :
- questions(...) : ce qui manque pour commencer, dans l'ordre d'importance ;
- a_confirmer(...) : chaque chiffre, date, lien, numéro, nom propre ou citation écrit à l'écran doit venir de la personne
  (« faits » : ses mots exacts) ou de sa voix. Sinon le film n'est pas créé et la question à poser est renvoyée.
"""
import pathlib
import re

from .commun import Erreur
from .texte import cle

FICHIERS_FAITS = ("faits.txt", "brief.txt", "brief.md")
# champs qui règlent le film et ne s'affichent pas
REGLAGES = {"modele", "dessin", "type", "media", "image", "fichier", "logo", "personnage", "debut", "duree", "fin", "sur", "surAppareil", "surLien", "surFleches",
            "appareil", "decor", "couleur", "transition", "cadrage", "plan", "traitement", "accents", "depuis", "vitesse", "gel", "icone", "de", "photo"}
MOIS = "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split()
JOURS = "lundi mardi mercredi jeudi vendredi samedi dimanche".split()
UNITES = {"zero": 0, "un": 1, "une": 1, "deux": 2, "trois": 3, "quatre": 4, "cinq": 5, "six": 6, "sept": 7, "huit": 8, "neuf": 9, "dix": 10, "onze": 11,
          "douze": 12, "treize": 13, "quatorze": 14, "quinze": 15, "seize": 16, "vingt": 20, "vingts": 20, "trente": 30, "quarante": 40, "cinquante": 50,
          "soixante": 60, "septante": 70, "huitante": 80, "nonante": 90}
LIEN = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+|(?:https?://|www\.)\S+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?:/\S*)?", re.I)
NOMBRE = re.compile(r"\d+(?:[\s\u00a0\u202f.,]\d{3})+(?!\d)|\d+(?:[.,]\d+)?")
DEVISES = {"franc": r"(?:f|fcfa|cfa|xaf|xof|francs?)\b", "euro": r"(?:€|eur\b|euros?\b)", "dollar": r"(?:\$|usd\b|dollars?\b)", "naira": r"(?:₦|ngn\b|nairas?\b)", "livre": r"(?:£|gbp\b)"}
MOT = re.compile(r"[^\W\d_]+(?:['’-][^\W\d_]+)*")

QUESTIONS = (
    ("sujet", "De quoi parle la vidéo, en une phrase ?"),
    ("objectif", "Que doit faire la personne après l'avoir vue (acheter, réserver, venir, écrire, retenir une idée) ?"),
    ("public", "À qui s'adresse-t-elle ?"),
    ("marque", "Quel nom (et quel logo) doit apparaître ? Répondre « aucun » pour ne rien afficher."),
    ("contact", "Quel moyen de contact afficher à la fin (numéro, site, adresse) ? Répondre « aucun » pour ne rien afficher."),
)


def lire_faits(dossier=None, faits=None):
    """Tout ce que la personne a dit ou fourni par écrit."""
    morceaux = [faits] if isinstance(faits, str) else [str(f) for f in faits or []]
    for nom in FICHIERS_FAITS if dossier else ():
        chemin = pathlib.Path(dossier) / nom
        if chemin.is_file():
            morceaux.append(chemin.read_text(encoding="utf-8-sig"))
    return "\n".join(m for m in morceaux if m.strip())


def questions(donnees, styles=(), medias=None, limite=4):
    """Les informations qui manquent, la plus importante d'abord ; jamais plus de `limite` à la fois."""
    l = []
    for champ, texte in QUESTIONS:
        if not _rempli(donnees.get(champ)):
            l.append({"champ": champ, "question": texte})
    if not _rempli(donnees.get("style")):
        l.insert(min(1, len(l)), {"champ": "style", "question": "Quel style choisissez-vous ?" + (" " + " ; ".join(styles) + "." if styles else "")})
    if medias:
        l.insert(min(2, len(l)), {"champ": "medias", "question": medias})
    return {"questions": l[:limite], "encore": max(0, len(l) - limite)}


def _rempli(v):
    return bool(v) if not isinstance(v, str) else bool(v.strip())


def textes(film):
    """[(où, champ, texte)] de tout ce qui sera lu à l'écran."""
    l = []

    def visiter(ou, champ, v):
        if isinstance(v, dict):
            for k, x in v.items():
                if k not in REGLAGES and not k.startswith("_"):
                    visiter(ou, k, x)
        elif isinstance(v, (list, tuple)):
            for x in v:
                visiter(ou, champ, x)
        elif v not in (None, "", True, False):
            l.append((ou, champ, str(v).replace("*", "")))
    for i, s in enumerate(film.get("scenes") or [], 1):
        visiter(f"scène {i} ({s.get('modele', '?')})", "", {k: v for k, v in s.items() if k not in REGLAGES})
    return l


def nombres(texte):
    """Tous les nombres d'un texte, en chiffres (« 15 000 », « 14,5 ») ou en lettres (« quinze mille »)."""
    vus = set()
    for m in NOMBRE.findall(texte):
        net = re.sub(r"[\s\u00a0\u202f]", "", m)
        if re.fullmatch(r"\d+(?:[.,]\d{3})+", net):
            net = re.sub(r"[.,]", "", net)
        vus.add(net.replace(",", ".").lstrip("0") or "0")
    total = courant = 0
    actif = False
    for mot in re.findall(r"[a-z]+", _plat(texte)):
        if mot in UNITES:
            v = UNITES[mot]
            courant += 76 if v == 20 and courant % 100 == 4 else v
            actif = True
        elif mot in ("cent", "cents"):
            courant, actif = max(1, courant) * 100, True
        elif mot in ("mille", "million", "millions"):
            total, courant, actif = (total + max(1, courant)) * (1000 if mot == "mille" else 1_000_000), 0, True
        elif mot == "et" and actif:
            continue
        else:
            if actif:
                vus.add(str(total + courant))
            total, courant, actif = 0, 0, False
    if actif:
        vus.add(str(total + courant))
    return vus


def _plat(texte):
    import unicodedata
    return "".join(c for c in unicodedata.normalize("NFD", str(texte).lower()) if unicodedata.category(c) != "Mn").replace("œ", "oe")


def _colle(texte):
    return re.sub(r"[^a-z0-9]", "", _plat(texte))


def a_confirmer(film, faits, connus=()):
    """Ce qui est écrit à l'écran sans venir de la personne : [{ou, texte, inconnu, question}]."""
    source = "\n".join([faits or "", *[str(c) for c in connus if c]])
    sus, colle, plat = nombres(source), _colle(source), _plat(source)
    mots_sus = set(re.findall(r"[a-z]+", plat))
    l, vus = [], set()

    def noter(ou, texte, inconnu, question):
        if (inconnu, question) not in vus:
            vus.add((inconnu, question))
            l.append({"ou": ou, "texte": texte, "inconnu": inconnu, "question": question})

    for ou, champ, texte in textes(film):
        reste = texte
        for lien in LIEN.findall(texte):
            reste = reste.replace(lien, " ")
            if _colle(re.sub(r"^https?://", "", lien)) not in colle:
                noter(ou, texte, lien, f"« {lien} » est-elle la bonne adresse ? Sinon, laquelle ?")
        tel = re.sub(r"[^\d+]", "", reste)
        if champ in ("contact", "telephone") and len(tel) >= 8:
            if re.sub(r"\D", "", tel) not in re.sub(r"\D", "", source):
                noter(ou, texte, reste.strip(), "Quel est le numéro exact à afficher ?")
            reste = re.sub(r"\d", " ", reste)
        absents = [n for n in NOMBRE.findall(reste) if not nombres(n) & sus]
        if absents:
            quoi = {"prix": "Quel est le prix exact ?", "jours": "À quelle date exacte ?", "date": "À quelle date exacte ?"}.get(champ)
            noter(ou, texte, " ".join(absents), quoi or f"D'où vient « {' '.join(absents)} » ? Quel est le chiffre exact ?")
        for nom, motif in DEVISES.items():
            devise = re.search(rf"(?:^|\d)\s*{motif}", _plat(texte)) if champ in ("unite", "prix") else re.search(rf"\d\s*{motif}", _plat(texte))
            if devise and not re.search(rf"(?:^|[\s\d]){motif}", plat):
                noter(ou, texte, devise.group().strip("0123456789 "), "Dans quelle monnaie est ce prix ?")
        for m in re.findall(r"[a-z]+", _plat(reste)):
            if m in {_plat(x) for x in MOIS + JOURS if x != "mars"} and m not in mots_sus:
                noter(ou, texte, m, "À quelle date exacte ?")
        if champ == "texte" and "(citation)" in ou and _colle(texte.strip("«»\" ")) not in colle:
            noter(ou, texte, texte, "Qui a dit cette phrase, et avec quels mots exacts ?")
            continue
        for nom in _noms_propres(reste, champ, mots_sus):
            noter(ou, texte, nom, f"« {nom} » est-il exact ? La personne ne l'a pas cité.")
    prix = {p["ou"] for p in l if re.search(r"\d", p["inconnu"])}  # montant inconnu : une seule question, pas deux
    return [p for p in l if not (p["question"].startswith("Dans quelle monnaie") and p["ou"] in prix)]


def _noms_propres(texte, champ, sus):
    """Mots à majuscule au milieu d'une phrase, ou champs réservés aux noms, absents de ce que la personne a dit."""
    trouves, debut = [], True
    if texte.isupper():
        return []
    for morceau in re.split(r"(\s+)", texte):
        for m in MOT.findall(morceau):
            nu = re.sub(r"^(?:[ldnsmtjc]|qu)['’]", "", m, flags=re.I)
            majuscule = len(nu) > 1 and nu[:1].isupper() and not (nu.isupper() and len(nu) > 1 and len(nu) <= 4)
            if majuscule and (not debut or champ in ("adresse", "auteur", "lieu")) and not set(re.findall(r"[a-z]+", _plat(nu))) <= sus:
                trouves.append(nu)
            debut = False
        if re.search(r"[.!?:«]\s*$", morceau):
            debut = True
    return trouves


def refuser(points, limite=6):
    """Message prêt à être transmis : les questions à poser, sans rien inventer."""
    return {"etat": "questions", "pret": False,
            "message": "Film non créé : certaines informations ne viennent pas de la personne. Lui poser ces questions, puis recommencer avec ses réponses dans « faits » (ses mots exacts). Ne rien inventer.",
            "questions": [p["question"] for p in points[:limite]],
            "details": points}


def exiger(film, faits, connus=()):
    points = a_confirmer(film, faits, connus)
    if points:
        raise AConfirmer(points)


class AConfirmer(Erreur):
    """Levée quand le film contient une information que la personne n'a pas donnée."""

    def __init__(self, points):
        self.points = points
        self.reponse = refuser(points)
        super().__init__(self.reponse["message"] + "".join(f"\n- {p['ou']}, « {p['texte']} » : {p['question']}" for p in points[:8]))
