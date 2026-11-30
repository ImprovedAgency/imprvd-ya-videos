"""Texte français : comparaison souple, calage sur les mots dits, groupes de sous-titres."""
import re
import unicodedata

from .commun import Erreur


def cle(mot):
    """Forme de comparaison : minuscules, sans accents ni ponctuation. L'affichage garde les accents."""
    s = unicodedata.normalize("NFKD", str(mot).casefold().replace("œ", "oe").replace("æ", "ae"))
    return re.sub(r"[^a-z0-9]", "", "".join(c for c in s if not unicodedata.combining(c)))


def aplatir(transcription):
    """Accepte la sortie de transcrire.py (segments) ou une simple liste de mots."""
    mots = []
    for element in transcription:
        mots.extend(element["words"] if "words" in element else [element])
    res = []
    for m in mots:
        mot = str(m.get("w", "")).strip()
        if not mot:
            continue
        if res and not any(c.isalnum() for c in mot):
            # ponctuation détachée par Whisper (« pénible » puis « ? ») : rattachée au mot, espace insécable à la française
            res[-1]["w"] += ("\u00a0" if mot[0] in "?!:;»" else "") + mot
            continue
        # Whisper coupe « qu'au » en « qu » + « 'au » et « imaginez-vous » en « imaginez » + « -vous » : on recolle.
        colle = res and ((mot[0] in "'’-" and len(mot) > 1) or res[-1]["w"][-1] in "'’") and float(m["s"]) - res[-1]["e"] < 0.6
        if colle:
            res[-1]["w"] += mot
            res[-1]["e"] = float(m["e"])
        else:
            res.append({"w": mot, "s": float(m["s"]), "e": float(m["e"])})
    return res


def trouver(phrase, mots, apres=0.0):
    """(début, fin) en secondes de la phrase dite, à partir de l'instant `apres`."""
    cible = cle(phrase.replace("'", " ").replace("’", " "))
    if not cible:
        raise Erreur(f"Phrase vide : {phrase!r}")
    cles = [cle(m["w"]) for m in mots]
    for i, m in enumerate(mots):
        if m["s"] < apres - 0.01 or not cles[i]:
            continue
        acc = ""
        for j in range(i, len(mots)):
            acc += cles[j]
            if acc == cible:
                return m["s"], mots[j]["e"]
            if not cible.startswith(acc):
                break
    raise Erreur(f"Phrase introuvable dans la transcription après {apres:.1f} s : « {phrase} ». "
                 "Copie-la telle qu'elle apparaît dans mots.json.")


def grouper(mots, max_caracteres=24, max_mots=5, silence=0.35):
    groupes, courant = [], []
    for m in mots:
        if courant and (len(" ".join(x["w"] for x in courant + [m])) > max_caracteres
                        or len(courant) >= max_mots or m["s"] - courant[-1]["e"] >= silence):
            groupes.append(courant)
            courant = []
        courant.append(m)
        if m["w"].rstrip("»\"')")[-1:] in ".?!…:;":
            groupes.append(courant)
            courant = []
    if courant:
        groupes.append(courant)
    return groupes


def fenetres(groupes, maintien=0.45):
    """Début et fin d'affichage de chaque groupe, sans chevauchement."""
    res = []
    for i, g in enumerate(groupes):
        debut = max(0.0, g[0]["s"] - 0.04, res[-1][1] if res else 0.0)
        suivant = groupes[i + 1][0]["s"] - 0.04 if i + 1 < len(groupes) else float("inf")
        fin = max(debut + 0.12, min(suivant, g[-1]["e"] + maintien))
        res.append((round(debut, 3), round(fin, 3)))
    return res


def _horodatage(t, srt=True):
    ms = int(round(max(0.0, t) * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}" if srt else f"{h}:{m:02d}:{s:02d}.{ms // 10:02d}"


def vers_srt(mots, **options):
    groupes = grouper(mots, **options)
    blocs = [f"{i + 1}\n{_horodatage(a)} --> {_horodatage(b)}\n{' '.join(m['w'] for m in g)}\n"
             for i, (g, (a, b)) in enumerate(zip(groupes, fenetres(groupes)))]
    return "\n".join(blocs)
