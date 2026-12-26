"""Vérification, aperçu, rendu et mixage final (musique baissée sous la voix, -14 LUFS)."""
import difflib
import os
import pathlib
import shutil
import subprocess
import tempfile

from . import controles
from .commun import RACINE, Erreur, lancer, lire_json, sonder
from .composer import monter
from .texte import aplatir, cle


def _hyperframes(projet, *arguments, capturer=False):
    cli = RACINE / "node_modules" / "hyperframes"
    if not cli.is_dir():
        raise Erreur("HyperFrames n'est pas installé. Lance « python imprvd.py installer ».")
    npx = shutil.which("npx")
    if not npx:
        raise Erreur("Node.js (npx) est introuvable dans le PATH.")
    lanceur = RACINE / "node_modules" / ".bin" / ("hyperframes.cmd" if os.name == "nt" else "hyperframes")
    res = subprocess.run([str(lanceur), *arguments], cwd=projet, capture_output=capturer, stdin=subprocess.DEVNULL,
                         text=True, encoding="utf8", errors="replace")
    sortie = (res.stdout or "") + (res.stderr or "")
    if res.returncode != 0:
        raise Erreur(f"hyperframes {arguments[0]} a échoué.\n{sortie[-4000:]}")
    return sortie


def _controler_composition(montage, capturer):
    """Lance « hyperframes check » et renvoie (sortie brute, problèmes traduits).

    Un échec du contrôle n'est pas une erreur du moteur : ses problèmes sont rendus à la personne ou à l'IA.
    """
    projet = montage["dossier"] / "projet"
    try:
        sortie = _hyperframes(projet, "check", ".", capturer=capturer)
    except Erreur as e:
        sortie = str(e)
    rapport = controles.dernier_rapport(projet)
    if rapport is None:
        raise Erreur(f"Le contrôle n'a produit aucun rapport.\n{sortie[-3000:]}")
    return sortie, controles.traduire(rapport, montage)


def verifier(dossier, capturer=False):
    """Compile puis contrôle. Renvoie (avertissements, sortie brute, problèmes)."""
    montage, avis = monter(dossier)
    sortie, problemes = _controler_composition(montage, capturer)
    return avis, sortie, problemes


def apercu(dossier, instants=None, capturer=False, controle=True):
    """Images fixes aux instants demandés (par défaut : milieu de chaque plan et calque), et contrôles automatiques.

    Renvoie (avertissements, dossier des images, sortie brute, problèmes).
    """
    montage, avis = monter(dossier)
    problemes = _controler_composition(montage, capturer)[1] if controle else []
    if not instants:
        elements = montage["plans"] + montage["calques"]
        instants = sorted({round(e["debut"] + min(e["duree"] * 0.7, e["duree"] - 0.05), 2) for e in elements})[:16]
        instants = instants or [round(montage["duree"] * k / 6, 2) for k in range(1, 6)]
    projet = montage["dossier"] / "projet"
    sortie = _hyperframes(projet, "snapshot", ".", "--at", ",".join(str(t) for t in instants), capturer=capturer)
    # HyperFrames range les images dans un dossier au nom aléatoire : on les recopie à un endroit stable.
    series = sorted((projet / ".hyperframes" / "artifacts" / "snapshots").glob("*"), key=lambda p: p.stat().st_mtime)
    if not series:
        raise Erreur(f"Aucune image d'aperçu produite.{chr(10)}{(sortie or '')[-2000:]}")
    destination = montage["dossier"] / "apercus"
    shutil.rmtree(destination, ignore_errors=True)
    shutil.copytree(series[-1], destination)
    return avis, destination, sortie, problemes


def mixer(video, montage, sortie):
    """Ajoute la musique (baissée automatiquement quand la voix parle) et normalise le volume."""
    info = sonder(video)
    duree = info["duree"]
    entrees, filtres = ["-i", str(video)], []
    musique = montage["musique"]
    a_une_voix = bool(montage["voix"] or (montage["principal"] and montage["principal"]["son"]))
    if musique:
        entrees += ["-stream_loop", "-1", "-ss", f"{musique['depuis']:.3f}", "-i", str(musique["chemin"])]
        fondu = max(0.0, duree - 1.2)
        filtres.append(f"[1:a]aresample=48000,atrim=0:{duree:.3f},asetpts=PTS-STARTPTS,volume={musique['volume']:.3f},"
                       f"afade=t=in:d=0.4,afade=t=out:st={fondu:.3f}:d=1.2[mus]")
        if info["son"]:
            if musique["sous_voix"] and a_une_voix:
                filtres.append("[0:a]aresample=48000,asplit=2[voix][cle]")
                filtres.append("[mus][cle]sidechaincompress=threshold=0.025:ratio=9:attack=20:release=450[basse]")
                filtres.append("[voix][basse]amix=inputs=2:duration=first:normalize=0[mix]")
            else:
                filtres.append("[0:a][mus]amix=inputs=2:duration=first:normalize=0[mix]")
        else:
            filtres.append("[mus]anull[mix]")
    elif info["son"]:
        filtres.append("[0:a]anull[mix]")
    else:
        shutil.move(video, sortie)
        return
    filtres.append("[mix]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[son]")
    lancer(["ffmpeg", "-v", "error", "-y", *entrees, "-filter_complex", ";".join(filtres), "-map", "0:v", "-map", "[son]",
            "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", f"{duree:.3f}", "-movflags", "+faststart", str(sortie)])


def rendre(dossier, sortie=None, qualite="standard", capturer=False):
    montage, avis = monter(dossier)
    base = montage["dossier"]
    rendus = base / "rendus"
    rendus.mkdir(exist_ok=True)
    if sortie:
        sortie = pathlib.Path(sortie).resolve()
    else:
        n = 1
        while (rendus / f"{base.name}_v{n:02d}.mp4").exists():
            n += 1
        sortie = rendus / f"{base.name}_v{n:02d}.mp4"
    brut = sortie.with_name(sortie.stem + ".brut.mp4")
    _hyperframes(base / "projet", "render", ".", "-o", str(brut), "--fps", str(montage["ips"]), "--quality", qualite, capturer=capturer)
    mixer(brut, montage, sortie)
    brut.unlink(missing_ok=True)
    return avis, sortie


def comparer_paroles(attendus, entendus):
    """Part des mots attendus retrouvés dans le MP4, et passages à réécouter."""
    a, b = [cle(m["w"]) for m in attendus], [cle(m["w"]) for m in entendus]
    blocs = difflib.SequenceMatcher(None, a, b, autojunk=False)
    retrouves = sum(bloc.size for bloc in blocs.get_matching_blocks())
    doutes = [{"a": round(attendus[i]["s"], 2), "attendu": " ".join(m["w"] for m in attendus[i:j])}
              for operation, i, j, _, _ in blocs.get_opcodes() if operation in ("delete", "replace")]
    return {"mots_attendus": len(a), "part_retrouvee": round(retrouves / len(a), 3) if a else 1.0, "a_reecouter": doutes[:20]}


def controler_voix(video, dossier, modele="small", attendus=None):
    """Retranscrit le MP4 final et le compare à la transcription du montage.

    Un écart peut venir de la musique trop forte comme d'une erreur de transcription : il faut réécouter.
    """
    from outils.transcrire import transcrire
    if attendus is None:
        from .montage import charger
        montage, _ = charger(dossier)
        attendus = [m for m in montage["mots"] if m["s"] < montage["duree"]]
    if not attendus:
        raise Erreur("Ce montage n'a pas de transcription : impossible de contrôler la voix.")
    with tempfile.TemporaryDirectory() as temporaire:
        sortie = pathlib.Path(temporaire) / "entendu.json"
        transcrire(video, sortie, modele=modele)
        entendus = aplatir(lire_json(sortie))
    return comparer_paroles(attendus, entendus)


def controler(chemin):
    """Contrôle du MP4 final : image, son, volume, longs noirs et longs silences."""
    chemin = pathlib.Path(chemin)
    if not chemin.is_file():
        raise Erreur(f"Fichier introuvable : {chemin}")
    info = sonder(chemin)
    rapport = {"fichier": str(chemin), "duree": round(info["duree"], 2), "dimensions": f"{info['largeur']}x{info['hauteur']}",
               "ips": info["ips"], "son": info["son"], "problemes": []}
    journal = lancer(["ffmpeg", "-hide_banner", "-i", str(chemin), "-vf", "blackdetect=d=0.5:pix_th=0.08", "-an", "-f", "null", "-"]).stderr.decode("utf8", "replace")
    rapport["problemes"] += [f"image noire : {ligne.split('black_start:')[1].split()[0]} s" for ligne in journal.splitlines() if "black_start:" in ligne]
    if not info["son"]:
        rapport["problemes"].append("aucune piste audio")
        return rapport
    journal = lancer(["ffmpeg", "-hide_banner", "-i", str(chemin), "-vn", "-af", "ebur128=peak=true,silencedetect=n=-45dB:d=2", "-f", "null", "-"]).stderr.decode("utf8", "replace")
    resume = journal.split("Summary:")[-1]
    for ligne in resume.splitlines():
        if ligne.strip().startswith("I:"):
            rapport["volume_lufs"] = float(ligne.split()[1])
        if ligne.strip().startswith("Peak:"):
            rapport["crete_dbfs"] = float(ligne.split()[1])
    rapport["problemes"] += [f"silence de plus de 2 s à {ligne.split('silence_start:')[1].split()[0]} s"
                             for ligne in journal.splitlines() if "silence_start:" in ligne]
    if "volume_lufs" in rapport and not -17 <= rapport["volume_lufs"] <= -11:
        rapport["problemes"].append(f"volume à {rapport['volume_lufs']} LUFS (cible -14)")
    return rapport
