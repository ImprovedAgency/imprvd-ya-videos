"""Mouvements de caméra simulés sur un plan, rendus d'image et transitions.

Un mouvement anime le cadrage d'une image ou d'une vidéo : il ne crée pas de vraie 3D.
"""
import math

from .commun import Erreur


def _trajet(depart, arrivee, ease="sine.inOut"):
    """Un seul mouvement sur toute la durée du plan."""
    return lambda d: [(depart, arrivee, 0.0, d, ease)]


def _impulsion(depart, milieu, arrivee, part, maxi, ease="expo.out"):
    """Un geste vif au début, puis une dérive lente."""
    def etapes(d):
        vif = min(maxi, d * part)
        return [(depart, milieu, 0.0, vif, ease), (milieu, arrivee, vif, max(d - vif, 0.1), "sine.out")]
    return etapes


def _secousses(pas, position, echelle):
    """Suite de petites positions calculées : aucune part de hasard."""
    def etapes(d):
        res, avant, t, i = [], {"scale": echelle, "x": 0, "y": 0, "rotation": 0}, 0.0, 0
        while t < d - 0.05:
            apres = {"scale": echelle, **position(i)}
            duree = min(pas, d - t)
            res.append((avant, apres, t, duree, "sine.inOut"))
            avant, t, i = apres, t + duree, i + 1
        return res
    return etapes


def _epaule(i):
    return {"x": round(math.sin(i * 1.9 + 0.4) * 7, 1), "y": round(math.cos(i * 1.3 + 0.8) * 6, 1),
            "rotation": round(math.sin(i * 1.1) * 0.55, 2)}


def _embarquee(i):
    return {"x": (10, -9, 4)[i % 3], "y": -8 if i % 2 == 0 else 9, "rotation": 1.6 if i % 2 == 0 else -1.5}


CAMERAS = {
    "fixe": _trajet({"scale": 1.0}, {"scale": 1.03}),
    "travelling_avant": _trajet({"scale": 1.0}, {"scale": 1.14}, "none"),
    "travelling_arriere": _trajet({"scale": 1.18}, {"scale": 1.0}, "power1.out"),
    "panoramique": _trajet({"scale": 1.14, "xPercent": 4.5}, {"scale": 1.14, "xPercent": -4.5}, "none"),
    "panoramique_inverse": _trajet({"scale": 1.14, "xPercent": -4.5}, {"scale": 1.14, "xPercent": 4.5}, "none"),
    "bascule": _trajet({"scale": 1.15, "yPercent": -5}, {"scale": 1.15, "yPercent": 5}),
    "orbite": _trajet({"scale": 1.14, "xPercent": -4, "rotation": -1}, {"scale": 1.16, "xPercent": 4, "rotation": 1}),
    "drone_montant": _trajet({"scale": 1.15, "yPercent": 5}, {"scale": 1.06, "yPercent": -4}, "power1.inOut"),
    "grue_descendante": _trajet({"scale": 1.15, "yPercent": -5}, {"scale": 1.06, "yPercent": 4}, "power1.inOut"),
    "drone_survol": _trajet({"scale": 1.06, "yPercent": -4}, {"scale": 1.28, "yPercent": 4}, "power1.in"),
    "drone_fpv": _trajet({"scale": 1.16, "rotation": -3.2, "yPercent": 3}, {"scale": 1.28, "rotation": 1.4, "yPercent": -2}, "power2.inOut"),
    "suivi": _trajet({"scale": 1.12, "xPercent": -3}, {"scale": 1.18, "xPercent": 3}),
    "epaule": _secousses(0.35, _epaule, 1.08),
    "camera_embarquee": _secousses(0.22, _embarquee, 1.14),
    "zoom_brusque": _impulsion({"scale": 1.0}, {"scale": 1.34}, {"scale": 1.38}, 0.35, 0.32, "expo.inOut"),
    "dezoom_brusque": _impulsion({"scale": 1.42}, {"scale": 1.05}, {"scale": 1.0}, 0.35, 0.34),
    "temps_suspendu": _impulsion({"scale": 1.08, "xPercent": -3}, {"scale": 1.2, "xPercent": 0}, {"scale": 1.22, "xPercent": 2.5}, 0.25, 0.28),
    "travelling_compense": _trajet({"scale": 1.05, "yPercent": -2}, {"scale": 1.26, "yPercent": 2}),
    "point_bascule": _impulsion({"scale": 1.1, "filter": "blur(14px)"}, {"scale": 1.08, "filter": "blur(0px)"}, {"scale": 1.12, "filter": "blur(0px)"}, 0.4, 0.9, "power2.out"),
    "contre_plongee": _trajet({"scale": 1.1, "yPercent": -3}, {"scale": 1.2, "yPercent": 3}),
    "cadre_penche": _trajet({"scale": 1.18, "rotation": -5.5}, {"scale": 1.2, "rotation": -3.5}, "none"),
    "rampe": lambda d: [({"scale": 1.0, "rotation": -1.5}, {"scale": 1.22, "rotation": 0.4}, 0.0, min(0.45, d * 0.2), "expo.out"),
                        ({"scale": 1.22, "rotation": 0.4}, {"scale": 1.25, "rotation": 0.6}, min(0.45, d * 0.2), max(d * 0.65, 0.1), "none"),
                        ({"scale": 1.25, "rotation": 0.6}, {"scale": 1.5, "rotation": 2.5}, min(0.45, d * 0.2) + max(d * 0.65, 0.1),
                         max(d - min(0.45, d * 0.2) - max(d * 0.65, 0.1), 0.05), "expo.in")],
    "secousse_impact": _secousses(0.06, lambda i: {"x": round(math.sin(i * 2.3) * 22 * 0.72 ** i, 1),
                                                   "y": round(math.cos(i * 1.7) * 18 * 0.72 ** i, 1),
                                                   "rotation": round(math.sin(i * 1.3) * 1.2 * 0.72 ** i, 2)}, 1.06),
    "tonneau": _impulsion({"scale": 1.35, "rotation": -14}, {"scale": 1.08, "rotation": 0}, {"scale": 1.1, "rotation": 0.8}, 0.4, 0.55, "expo.out"),
    "bras_robot": _impulsion({"scale": 1.24, "rotation": 6, "xPercent": 4}, {"scale": 1.08, "rotation": 0, "xPercent": 0}, {"scale": 1.1, "rotation": 0, "xPercent": 0}, 0.45, 0.45, "back.out(1.2)"),
}


def _voiles(*fonds, bandes=0):
    return tuple(fonds), bandes


OPTIQUES = {
    "naturel": _voiles("radial-gradient(ellipse 85% 85% at 50% 50%,transparent 62%,rgba(0,0,0,.30) 100%)"),
    "pellicule": _voiles("linear-gradient(165deg,rgba(255,190,120,.10),rgba(20,38,52,.16))",
                         "radial-gradient(circle at 82% 18%,rgba(255,110,55,.18),transparent 45%)",
                         "radial-gradient(ellipse 80% 80% at 50% 50%,transparent 55%,rgba(18,12,8,.44) 100%)"),
    "anamorphique": _voiles("linear-gradient(180deg,rgba(18,45,72,.12),rgba(22,16,10,.18))",
                            "linear-gradient(180deg,transparent 46%,rgba(80,175,255,.16) 49.5%,rgba(255,210,140,.12) 50.5%,transparent 54%)",
                            "radial-gradient(ellipse 72% 88% at 50% 50%,transparent 54%,rgba(6,10,18,.52) 100%)", bandes=7),
    "heure_doree": _voiles("linear-gradient(160deg,rgba(255,186,73,.18),rgba(185,78,24,.12))",
                           "radial-gradient(circle at 88% 12%,rgba(255,215,120,.28),transparent 50%)",
                           "radial-gradient(ellipse 82% 82% at 50% 50%,transparent 58%,rgba(32,16,4,.38) 100%)"),
    "contraste": _voiles("linear-gradient(180deg,rgba(0,0,0,.22),rgba(10,12,16,.34))",
                         "radial-gradient(ellipse 76% 76% at 50% 50%,transparent 48%,rgba(0,0,0,.62) 100%)"),
    "camescope": _voiles("repeating-linear-gradient(0deg,rgba(0,0,0,.10) 0px,rgba(0,0,0,.10) 2px,transparent 2px,transparent 5px)",
                         "radial-gradient(ellipse 74% 74% at 50% 50%,transparent 46%,rgba(10,18,12,.52) 100%)"),
}


def animer(tw, cible, nom, debut, duree):
    if nom not in CAMERAS:
        raise Erreur(f"Mouvement de caméra inconnu : {nom}. Choix : {', '.join(CAMERAS)}")
    for rang, (depart, arrivee, decalage, longueur, ease) in enumerate(CAMERAS[nom](duree)):
        tw("fromTo", cible, depart, {**arrivee, "duration": round(longueur, 3), "ease": ease, "immediateRender": rang == 0},
           a=debut + decalage)


def voiles_html(nom):
    if nom not in OPTIQUES:
        raise Erreur(f"Rendu d'image inconnu : {nom}. Choix : {', '.join(OPTIQUES)}")
    fonds, bandes = OPTIQUES[nom]
    res = "".join(f'<div style="position:absolute;inset:0;background:{f}"></div>' for f in fonds)
    if bandes:
        res += "".join(f'<div style="position:absolute;left:0;right:0;{bord}:0;height:{bandes}%;background:#050506"></div>'
                       for bord in ("top", "bottom"))
    return res


TRANSITIONS = ("coupe", "fondu", "balayage", "flou", "flash", "glisse_gauche", "glisse_droite", "glisse_haut",
               "volet", "bascule_3d", "filage", "fuite_lumiere")

# transitions qui déplacent le plan : (état de départ, état d'arrivée, durée, courbe)
MOUVEMENTS_TRANSITION = {
    "fondu": ({"opacity": 0}, {"opacity": 1}, 0.3, "none"),
    "balayage": ({"xPercent": 100, "filter": "blur(26px)"}, {"xPercent": 0, "filter": "blur(0px)"}, 0.28, "power4.out"),
    "flou": ({"opacity": 0, "filter": "blur(30px)"}, {"opacity": 1, "filter": "blur(0px)"}, 0.35, "power2.out"),
    "glisse_gauche": ({"xPercent": 100}, {"xPercent": 0}, 0.34, "expo.out"),
    "glisse_droite": ({"xPercent": -100}, {"xPercent": 0}, 0.34, "expo.out"),
    "glisse_haut": ({"yPercent": 100}, {"yPercent": 0}, 0.34, "expo.out"),
    "volet": ({"clipPath": "polygon(0% 0%,0% 0%,0% 100%,0% 100%)"},
              {"clipPath": "polygon(0% 0%,100% 0%,100% 100%,0% 100%)"}, 0.36, "power3.inOut"),
    "bascule_3d": ({"rotationY": -85, "transformPerspective": 1200, "opacity": 0},
                   {"rotationY": 0, "transformPerspective": 1200, "opacity": 1}, 0.45, "back.out(1.3)"),
    "filage": ({"xPercent": 65, "scaleX": 1.18}, {"xPercent": 0, "scaleX": 1}, 0.22, "expo.out"),
}

def duree_entree(genre):
    """Temps pendant lequel le plan entrant ne couvre pas encore tout l'écran."""
    return MOUVEMENTS_TRANSITION[genre][2] if genre in MOUVEMENTS_TRANSITION else 0.0


# voiles de lumière superposés : (fond, état de départ, état d'arrivée, durée)
ECLATS_TRANSITION = {
    "flash": ("#fff", {"opacity": 0.95}, {"opacity": 0}, 0.24),
    "filage": ("linear-gradient(90deg,transparent,rgba(255,255,255,.45),transparent)",
               {"opacity": 0.85, "xPercent": 40}, {"opacity": 0, "xPercent": -40}, 0.24),
    "fuite_lumiere": ("radial-gradient(circle at 20% 35%,rgba(255,170,60,.92),rgba(235,70,30,.55) 38%,transparent 72%)",
                      {"opacity": 0.95, "scale": 1.25}, {"opacity": 0, "scale": 1}, 0.48),
}
