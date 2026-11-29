"""Vérification d'un texte de publication avant envoi (Facebook, Instagram, LinkedIn, TikTok).

Contrôles mécaniques seulement : longueur, partie visible avant « plus », hashtags, appâts à réactions,
liens, chiffres à confirmer. La qualité du texte reste à juger par l'IA et la personne (docs/reseaux.md).
Les limites changent : elles sont datées et sourcées dans docs/reseaux.md.
"""
import re
import unicodedata

from moteur.commun import Erreur

# maximum (caractères), visible (repère prudent avant « plus »), hashtags conseillés (min, max)
PLATEFORMES = {
    "instagram": {"maximum": 2200, "visible": 125, "hashtags": (3, 5)},
    "tiktok": {"maximum": 2200, "visible": 100, "hashtags": (3, 5)},
    "linkedin": {"maximum": 3000, "visible": 140, "hashtags": (0, 3)},
    "facebook": {"maximum": 63206, "visible": 125, "hashtags": (0, 3)},
}

# formules qui demandent une réaction au lieu de la mériter (rétrogradées par Meta et LinkedIn)
APPATS = [
    r"\bcommente[zs]?\s+[«\"']?\s*(oui|non|ok|1|2|moi|go|info)\b",
    r"\b(like|likez|aime[zs]?|réagis(sez)?)\s+(si|pour)\b",
    r"\bpartage[zs]?\s+(si|à|a)\b",
    r"\b(tague|taguez|identifie[zs]?|mentionne[zs]?)\s+(un|une|quelqu|tes|vos|ton|votre)",
    r"\btape[zs]?\s+\d\b",
    r"\b(abonne[- ]toi|abonnez[- ]vous|suis[- ]moi|suivez[- ]nous)\s+pour\b",
    r"\bclique[zs]?\s+sur\s+j'aime\b",
]
# formules creuses (skill imprvd-style) : elles signalent un texte générique
CREUX = ["dans un monde ou", "n'hesitez pas", "plongeons", "sans plus attendre", "revolutionnaire", "incroyable",
         "unique en son genre", "game changer", "booster", "il est important de noter", "en conclusion"]
LIEN = re.compile(r"(?:https?://|www\.)\S+", re.I)
HASHTAG = re.compile(r"(?<!\w)#[\wÀ-ſ]+")
CHIFFRE = re.compile(r"\d[\d\s.,]*\s?(%|fcfa|€|\$|m²|m2|ha|km|ans?|jours?|mois)|\+?\d[\d .-]{7,}\d", re.I)


def _sans_accents(texte):
    return "".join(c for c in unicodedata.normalize("NFD", texte.lower()) if unicodedata.category(c) != "Mn")


def _suite_majuscules(texte):
    """Plus longue suite de mots entièrement en capitales (les sigles isolés comme FCFA ne comptent pas seuls)."""
    meilleure = courante = 0
    for mot in re.findall(r"[^\W\d_]+", texte):
        courante = courante + 1 if mot.isupper() and (len(mot) > 1 or courante) else 0
        meilleure = max(meilleure, courante)
    return meilleure


def verifier_publication(plateforme, texte, faits=None):
    """Renvoie un rapport : longueurs, partie visible, hashtags, problèmes et points à confirmer.

    `faits` : textes du brief ou de la transcription ; un chiffre absent de ces faits est signalé.
    """
    plateforme = plateforme.lower().strip()
    if plateforme not in PLATEFORMES:
        raise Erreur(f"Plateforme inconnue : {plateforme}. Choix : {', '.join(PLATEFORMES)}.")
    regle = PLATEFORMES[plateforme]
    texte = texte.strip()
    if not texte:
        raise Erreur("Texte vide.")
    longueur = len(texte)
    hashtags = HASHTAG.findall(texte)
    problemes, conseils, a_confirmer = [], [], []

    if longueur > regle["maximum"]:
        problemes.append(f"{longueur} caractères : la limite est {regle['maximum']}.")
    visible = texte[:regle["visible"]]
    premiere = texte.splitlines()[0]
    if len(premiere) > regle["visible"]:
        conseils.append(f"La première ligne dépasse les ~{regle['visible']} caractères visibles avant « plus » : "
                        "mettre l'idée principale au début.")
    mini, maxi = regle["hashtags"]
    if len(hashtags) > maxi:
        problemes.append(f"{len(hashtags)} hashtags : {maxi} au plus sur {plateforme}.")
    elif len(hashtags) < mini:
        conseils.append(f"{len(hashtags)} hashtag(s) : {mini} à {maxi} hashtags précis aident la recherche sur {plateforme}.")
    doublons = {h.lower() for h in hashtags if [x.lower() for x in hashtags].count(h.lower()) > 1}
    if doublons:
        problemes.append(f"Hashtags répétés : {', '.join(sorted(doublons))}.")

    plat = _sans_accents(texte)
    for motif in APPATS:
        trouve = re.search(_sans_accents(motif), plat)
        if trouve:
            problemes.append(f"Appât à réactions (« {trouve.group(0)} ») : moins diffusé. Poser une vraie question à la place.")

    creux = [f for f in CREUX if f in plat.replace("’", "'")]
    if creux:
        conseils.append(f"Formules creuses à remplacer par un fait : {', '.join(creux)}.")

    liens = LIEN.findall(texte)
    if liens and plateforme == "linkedin":
        conseils.append("Lien externe dans le texte : la portée LinkedIn serait réduite (ampleur contestée). "
                        "Le garder s'il est l'objet du message, sinon le proposer en réponse.")
    if liens and plateforme in ("instagram", "tiktok"):
        problemes.append(f"Lien dans la légende : non cliquable sur {plateforme}. Renvoyer vers la bio ou un message.")

    lignes_emoji = sum(1 for l in texte.splitlines() if l.strip() and not l.strip()[0].isalnum() and not l.strip().startswith("#"))
    if plateforme == "linkedin" and lignes_emoji >= 4:
        conseils.append("Beaucoup de lignes commencent par un symbole : sur LinkedIn, un texte en phrases fait plus professionnel.")
    if _suite_majuscules(texte) >= 4:
        conseils.append("Plusieurs mots de suite en majuscules : cela se lit comme un cri, garder les capitales pour un mot.")
    if texte.count("!") > 3:
        conseils.append(f"{texte.count('!')} points d'exclamation : en garder un au plus pour un ton professionnel.")

    reference = _sans_accents(" ".join(faits or []))
    for trouve in CHIFFRE.finditer(texte):
        valeur = trouve.group(0).strip()
        chiffres = re.sub(r"\D", "", valeur)
        if not faits or chiffres not in re.sub(r"\D", "", reference):
            a_confirmer.append(valeur)

    return {
        "plateforme": plateforme, "caracteres": longueur, "maximum": regle["maximum"],
        "visible_avant_plus": visible, "hashtags": hashtags, "liens": liens,
        "problemes": problemes, "conseils": conseils,
        "chiffres_a_confirmer": a_confirmer,
        "pret": not problemes and not a_confirmer,
    }
