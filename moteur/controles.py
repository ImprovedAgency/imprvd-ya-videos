"""Contrôles automatiques de la composition (débordements, marges sûres, contraste, temps de lecture, image 0).

HyperFrames mesure la page dans Chrome et écrit un rapport JSON en anglais. Ce module le traduit en
problèmes courts, en français, rattachés au plan ou au calque du montage, avec la correction à faire.
"""
import json
import re

# code HyperFrames -> (problème, correction). {n} = nombre utile tiré du rapport.
TRADUCTIONS = {
    "text_box_overflow": ("texte qui déborde de son cadre", "raccourcir le texte ou réduire « taille »"),
    "clipped_text": ("texte coupé", "raccourcir le texte ou réduire « taille »"),
    "container_overflow": ("contenu qui dépasse de son bloc", "réduire le contenu ou sa taille"),
    "canvas_overflow": ("élément qui sort de l'image", "réduire la taille ou changer « position »"),
    "canvas_content_at_edge": ("élément collé au bord de l'image", "changer « position » ou réduire la taille"),
    "outside_safe_zone": ("texte hors des marges sûres (caché par l'interface des réseaux)", "réduire le texte ou changer « position »"),
    "content_overlap": ("deux textes se chevauchent", "décaler un des éléments dans le temps ou changer sa « position »"),
    "caption_zone_collision": ("les sous-titres chevauchent un autre texte", "changer sous_titres.position ou la position du calque"),
    "contrast_aa_failure": ("contraste insuffisant entre le texte et le fond", "fond plus sombre (fond_media avec voile) ou couleurs de marque plus contrastées"),
    "line_unread": ("texte trop court à l'écran pour être lu", "le laisser au moins {n} s ou raccourcir le texte"),
    "first_frame_empty": ("la première image est vide alors qu'elle sert de miniature", "commencer par un plan déjà visible à 0 s (titre ou image)"),
    "text_occluded": ("texte caché sous un autre élément", "décaler le texte ou l'élément qui le recouvre, dans le temps ou en position"),
    "console_error": ("erreur JavaScript dans la composition", "vérifier les props des composants motion"),
    "missing_asset": ("média introuvable au rendu", "vérifier le chemin du média"),
    "audio_clip_silent": ("piste audio muette", "vérifier le son de la source"),
}
# structure voulue du moteur (une seule composition), vidéo muette assumée, diagnostics internes de mesure
IGNORES = {"nested_structure_needs_subcomposition", "timeline_track_too_dense", "audio_none", "video_alpha_unread"}
SECTIONS = ("runtime", "layout", "contrast", "craft", "audio", "motion", "lint")


def dernier_rapport(projet):
    rapports = sorted((projet / ".hyperframes" / "artifacts" / "checks").glob("*.json"), key=lambda p: p.stat().st_mtime)
    if not rapports:
        return None
    return json.loads(rapports[-1].read_text(encoding="utf8"))


def _textes(element):
    return " ".join(str(element.get(k, "")) for k in ("texte", "surtitre", "sous_titre", "accroche", "accroche_accent", "nom", "titre", "message"))


def _element(montage, instant, texte):
    """Plan ou calque visible à cet instant ; celui dont le texte correspond en priorité."""
    candidats = [(f"plan {p['_n'] + 1} ({p['type']})", p) for p in montage["plans"]]
    candidats += [(f"calque {n + 1} ({c['type']})", c) for n, c in enumerate(montage["calques"])]
    actifs = [(nom, e) for nom, e in candidats if e["debut"] - 0.05 <= instant <= e["debut"] + e["duree"] + 0.05]
    if texte:
        debut = texte[:25].lower()
        for nom, e in actifs:
            if debut and debut in _textes(e).lower():
                return nom
    calques = [nom for nom, _ in actifs if nom.startswith("calque")]
    if len(calques) == 1:
        return calques[0]  # un calque passe toujours devant les plans
    return actifs[0][0] if len(actifs) == 1 else None


def traduire(rapport, montage):
    """Liste de problèmes, les erreurs d'abord. Un même défaut vu à plusieurs instants n'est donné qu'une fois."""
    problemes, vus = [], set()
    for section in SECTIONS:
        for f in (rapport.get(section) or {}).get("findings", []):
            code = f.get("code", "")
            if code in IGNORES or f.get("severity") == "info":
                continue
            if code == "line_unread" and re.match(r"#st\d+\b", f.get("selector") or ""):
                continue  # un sous-titre suit la parole : sa durée est celle des mots dits
            instant = float(f.get("time") or f.get("firstSeen") or 0)
            texte = f.get("text") or ""
            if not texte:
                trouve = re.search(r'"([^"]{3,})"', f.get("message", ""))
                texte = trouve.group(1).rstrip(".") if trouve else ""
            element = _element(montage, instant, texte)
            if len(texte.strip()) <= 2:
                # composant animé lettre par lettre : une seule alerte pour tout le texte
                cle = (code, element, "lettres")
                if cle in vus:
                    deja = next(p for p in problemes if (p["code"], p["element"], p.get("_lettres")) == (code, element, True))
                    deja["texte"] = ((deja["texte"] or "") + texte.strip())[:80]
                    continue
                vus.add(cle)
            else:
                cle = (code, element, texte[:40])
                if cle in vus:
                    continue
                vus.add(cle)
            probleme, correction = TRADUCTIONS.get(code, (f.get("message", code), f.get("fixHint", "")))
            if "{n}" in correction:
                n = re.search(r"\(([\d.]+) s here\)", f.get("message", ""))
                correction = correction.format(n=n.group(1) if n else "plus longtemps")
            problemes.append({
                "gravite": "erreur" if f.get("severity") == "error" else "attention",
                "a": round(instant, 2), "element": element, "texte": texte[:80].strip() or None,
                "probleme": probleme, "correction": correction, "code": code,
                **({"_lettres": True} if len(texte.strip()) <= 2 else {}),
            })
    for p in problemes:
        p.pop("_lettres", None)
    problemes.sort(key=lambda p: (p["gravite"] != "erreur", p["a"]))
    return problemes


def resume(problemes):
    if not problemes:
        return ["Contrôles automatiques : rien à signaler."]
    lignes = []
    for p in problemes:
        ou = f"{p['element']}, " if p["element"] else ""
        quoi = f" « {p['texte']} »" if p["texte"] else ""
        lignes.append(f"[{p['gravite']}] {ou}{p['a']} s :{quoi} {p['probleme']}. Correction : {p['correction']}.")
    return lignes
