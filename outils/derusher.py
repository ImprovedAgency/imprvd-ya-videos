"""Dérushage : coupe les blancs d'un rush face caméra (image et son ensemble) et recale les mots."""
import pathlib
import re

from moteur.commun import EXT_VIDEO, Erreur, ecrire_json, lancer, lire_json, option_filtres_fichier, sonder
from moteur.texte import aplatir


def blancs_depuis_mots(mots, duree, blanc_max):
    """Intervalles sans parole, d'après la transcription (fiable même sur un chantier bruyant)."""
    blancs, precedent = [], 0.0
    for m in mots:
        if m["s"] - precedent > blanc_max:
            blancs.append((precedent, m["s"]))
        precedent = max(precedent, m["e"])
    if duree - precedent > blanc_max:
        blancs.append((precedent, duree))
    return blancs


def blancs_depuis_son(source, duree, blanc_max, seuil):
    journal = lancer(["ffmpeg", "-hide_banner", "-i", str(source), "-vn", "-af", f"silencedetect=n={seuil}:d={blanc_max}", "-f", "null", "-"]).stderr.decode("utf8", "replace")
    debuts = [max(0.0, float(x)) for x in re.findall(r"silence_start: (-?[\d.]+)", journal)]
    fins = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", journal)]
    fins += [duree] * (len(debuts) - len(fins))
    return list(zip(debuts, fins))


def segments_gardes(blancs, duree, marge):
    """Ce qu'on garde : tout sauf l'intérieur des blancs, avec `marge` secondes de respiration."""
    gardes, curseur = [], 0.0
    for a, b in blancs:
        coupe_debut = a + (marge / 2 if a > 0.05 else 0.0)
        coupe_fin = b - (marge / 2 if b < duree - 0.05 else 0.0)
        if coupe_fin - coupe_debut < 0.06:
            continue
        if coupe_debut - curseur >= 0.1:
            gardes.append((round(curseur, 3), round(coupe_debut, 3)))
        curseur = coupe_fin
    if duree - curseur >= 0.1:
        gardes.append((round(curseur, 3), round(duree, 3)))
    return gardes or [(0.0, round(duree, 3))]


def table_des_coupes(gardes):
    table, total = [], 0.0
    for a, b in gardes:
        table.append({"debut_source": a, "fin_source": b, "debut_final": round(total, 3), "fin_finale": round(total + b - a, 3)})
        total += b - a
    return table, round(total, 3)


def recaler(mots, table):
    res = []
    for m in mots:
        milieu = (m["s"] + m["e"]) / 2
        segment = next((x for x in table if x["debut_source"] - 0.05 <= milieu <= x["fin_source"] + 0.05), None)
        if segment is None:
            continue  # le mot était dans un passage coupé
        placer = lambda t: round(segment["debut_final"] + min(max(t - segment["debut_source"], 0.0), segment["fin_source"] - segment["debut_source"]), 3)
        res.append({**m, "s": placer(m["s"]), "e": max(placer(m["s"]) + 0.04, placer(m["e"]))})
    return res


def derusher(source, mots=None, sortie=None, blanc_max=0.35, marge=0.18, seuil="-34dB"):
    source = pathlib.Path(source)
    if not source.is_file():
        raise Erreur(f"Fichier introuvable : {source}")
    info = sonder(source)
    if not info["son"]:
        raise Erreur("Ce rush n'a pas de piste audio : rien à dérusher.")
    video = source.suffix.lower() in EXT_VIDEO and info["video"]
    sortie = pathlib.Path(sortie) if sortie else source.with_name(source.stem + ("_net.mp4" if video else "_net.wav"))
    if sortie.resolve() == source.resolve():
        raise Erreur("La sortie ne peut pas écraser le rush original.")
    liste = aplatir(lire_json(mots)) if mots else []
    blancs = blancs_depuis_mots(liste, info["duree"], blanc_max) if liste else blancs_depuis_son(source, info["duree"], blanc_max, seuil)
    gardes = segments_gardes(blancs, info["duree"], marge)
    table, total = table_des_coupes(gardes)

    lignes, etiquettes = [], []
    for i, (a, b) in enumerate(gardes):
        fondu = min(0.012, (b - a) / 4)
        if video:
            lignes.append(f"[0:v]trim=start={a:.3f}:end={b:.3f},setpts=PTS-STARTPTS[v{i}]")
        lignes.append(f"[0:a]atrim=start={a:.3f}:end={b:.3f},asetpts=PTS-STARTPTS,afade=t=in:d={fondu:.3f},"
                      f"afade=t=out:st={b - a - fondu:.3f}:d={fondu:.3f}[a{i}]")
        etiquettes.append((f"[v{i}]" if video else "") + f"[a{i}]")
    lignes.append("".join(etiquettes) + f"concat=n={len(gardes)}:v={int(video)}:a=1" + ("[vc]" if video else "") + "[ac]")
    lignes.append("[ac]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[ao]")
    script = sortie.with_name(sortie.stem + ".filtres.txt")
    script.write_text(";\n".join(lignes), encoding="utf8")
    sorties = ["-map", "[ao]"]
    if video:
        if info["hdr"]:
            print("  attention : rush HDR. Le résultat est encodé en 10 bits d'origine puis converti au montage.")
        sorties = ["-map", "[vc]", "-map", "[ao]", "-c:v", "libx264", "-preset", "fast", "-crf", "18",
                   "-pix_fmt", "yuv420p10le" if info["hdr"] else "yuv420p",
                   *(["-color_trc", "arib-std-b67", "-color_primaries", "bt2020", "-colorspace", "bt2020nc"] if info["hdr"] else []),
                   "-g", "30", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart"]
    try:
        lancer(["ffmpeg", "-v", "error", "-y", "-i", str(source), option_filtres_fichier(), str(script), *sorties, str(sortie)])
    finally:
        script.unlink(missing_ok=True)

    resultat = {"sortie": str(sortie), "duree_avant": round(info["duree"], 2), "duree_apres": round(total, 2),
                "coupes": len(gardes) - 1, "methode": "mots transcrits" if liste else "niveau sonore"}
    ecrire_json(sortie.with_name(sortie.stem + ".coupes.json"), {"segments": table})
    resultat["fichier_coupes"] = str(sortie.with_name(sortie.stem + ".coupes.json"))
    if liste:
        chemin_mots = sortie.with_name(sortie.stem + ".mots.json")
        ecrire_json(chemin_mots, recaler(liste, table))
        resultat["fichier_mots"] = str(chemin_mots)
    return resultat
