"""Outils partagés : chemins, ffmpeg/ffprobe, médias sans copie lourde."""
import hashlib
import json
import os
import pathlib
import re
import shutil
import subprocess

RACINE = pathlib.Path(__file__).resolve().parent.parent
EXT_VIDEO = {".mov", ".mp4", ".mkv", ".webm", ".m4v", ".avi"}
EXT_IMAGE = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"}
EXT_AUDIO = {".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac"}
TRANSFERTS_HDR = {"arib-std-b67", "smpte2084"}


class Erreur(Exception):
    """Erreur destinée à l'utilisateur : le message suffit, sans trace Python."""


def lancer(commande, **options):
    options.setdefault("capture_output", True)
    options.setdefault("stdin", subprocess.DEVNULL)
    res = subprocess.run(commande, **options)
    if res.returncode != 0:
        sortie = res.stderr or res.stdout or b""
        if isinstance(sortie, bytes):
            sortie = sortie.decode("utf8", "replace")
        raise Erreur(f"Échec de {pathlib.Path(str(commande[0])).name} :\n{sortie[-2500:]}")
    return res


def option_filtres_fichier():
    """Option FFmpeg qui lit un graphe de filtres depuis un fichier.

    FFmpeg 7 et plus : « -/filter_complex » ; FFmpeg 6 et moins : « -filter_complex_script » (retirée ensuite).
    """
    global _OPTION_FILTRES
    if _OPTION_FILTRES is None:
        version = lancer(["ffmpeg", "-hide_banner", "-version"]).stdout.decode("utf8", "replace")
        trouve = re.search(r"ffmpeg version n?(\d+)\.", version)
        majeure = int(trouve.group(1)) if trouve else 7  # version inconnue (compilation maison) : syntaxe récente
        _OPTION_FILTRES = "-/filter_complex" if majeure >= 7 else "-filter_complex_script"
    return _OPTION_FILTRES


_OPTION_FILTRES = None


def lire_json(chemin):
    try:
        return json.loads(pathlib.Path(chemin).read_text(encoding="utf-8-sig"))
    except FileNotFoundError:
        raise Erreur(f"Fichier introuvable : {chemin}") from None
    except json.JSONDecodeError as e:
        raise Erreur(f"JSON invalide dans {chemin}, ligne {e.lineno} : {e.msg}") from None


def ecrire_json(chemin, donnees):
    chemin = pathlib.Path(chemin)
    chemin.parent.mkdir(parents=True, exist_ok=True)
    chemin.write_text(json.dumps(donnees, ensure_ascii=False, indent=2) + "\n", encoding="utf8")


def sonder(chemin):
    """Durée, dimensions, présence de son et HDR d'un média."""
    brut = lancer(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(chemin)]).stdout
    infos = json.loads(brut)
    video = next((s for s in infos.get("streams", []) if s.get("codec_type") == "video"), None)
    res = {
        "duree": float(infos.get("format", {}).get("duration") or 0),
        "son": any(s.get("codec_type") == "audio" for s in infos.get("streams", [])),
        "video": bool(video),
        "largeur": 0, "hauteur": 0, "ips": 0, "codec": "", "hdr": False,
    }
    if video:
        w, h = int(video.get("width", 0)), int(video.get("height", 0))
        rotation = next((abs(int(d.get("rotation", 0))) for d in video.get("side_data_list", []) if "rotation" in d), 0)
        if rotation in (90, 270):
            w, h = h, w
        num, _, den = str(video.get("avg_frame_rate", "0/1")).partition("/")
        res.update(largeur=w, hauteur=h, codec=video.get("codec_name", ""),
                   ips=round(float(num) / float(den or 1), 2) if float(den or 1) else 0,
                   hdr=video.get("color_transfer") in TRANSFERTS_HDR)
    return res


def _empreinte(chemin):
    st = chemin.stat()
    return hashlib.sha1(f"{chemin}|{st.st_size}|{st.st_mtime_ns}".encode()).hexdigest()[:10]


def deposer_media(source, dossier_medias):
    """Place un média dans le projet : lien physique (instantané, zéro octet en plus), sinon copie.

    L'original n'est jamais modifié. Un rush iPhone HDR est converti en SDR pour garder des couleurs justes.
    """
    source = pathlib.Path(source).resolve()
    if not source.is_file():
        raise Erreur(f"Média introuvable : {source}")
    dossier_medias.mkdir(parents=True, exist_ok=True)
    ext = source.suffix.lower()
    base = "".join(c if c.isascii() and c.isalnum() else "-" for c in source.stem).strip("-").lower() or "media"
    nom = f"{base}-{_empreinte(source)}"
    if ext in EXT_VIDEO and sonder(source)["hdr"]:
        cible = dossier_medias / f"{nom}-sdr.mp4"
        if not cible.exists():
            print(f"  conversion HDR vers SDR : {source.name}")
            filtre = ("zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,"
                      "zscale=t=bt709:m=bt709:r=tv,format=yuv420p")
            temporaire = cible.with_suffix(".part.mp4")
            lancer(["ffmpeg", "-v", "error", "-y", "-i", str(source), "-vf", filtre, "-c:v", "libx264",
                    "-crf", "18", "-preset", "fast", "-c:a", "aac", "-b:a", "192k", str(temporaire)])
            temporaire.replace(cible)
        return cible
    cible = dossier_medias / f"{nom}{ext}"
    if not cible.exists():
        try:
            os.link(source, cible)
        except OSError:
            shutil.copy2(source, cible)
    return cible


def gif_en_video(source, duree, dossier_medias, fond="#000000"):
    """GIF animé -> MP4 bouclé à la durée voulue ; la transparence prend la couleur de fond."""
    source = pathlib.Path(source).resolve()
    dossier_medias.mkdir(parents=True, exist_ok=True)
    cible = dossier_medias / f"gif-{_empreinte(source)}-{round(duree * 1000)}-{fond.lstrip('#')}.mp4"
    if not cible.exists():
        filtre = (f"[0:v]fps=30,split[a][b];[a]drawbox=c=0x{fond.lstrip('#')}:t=fill:replace=1[f];"
                  "[f][b]overlay=format=auto,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p[v]")
        temporaire = cible.with_suffix(".part.mp4")
        lancer(["ffmpeg", "-v", "error", "-y", "-stream_loop", "-1", "-i", str(source), "-filter_complex", filtre,
                "-map", "[v]", "-t", f"{duree:.3f}", "-c:v", "libx264", "-crf", "18", "-g", "30", str(temporaire)])
        temporaire.replace(cible)
    return cible


def resoudre(chemin, base):
    """Chemin d'un média cité dans montage.json (relatif au dossier de la vidéo ou absolu)."""
    p = pathlib.Path(os.path.expanduser(str(chemin)))
    p = p if p.is_absolute() else pathlib.Path(base) / p
    if not p.is_file():
        raise Erreur(f"Média introuvable : {chemin} (cherché ici : {p})")
    return p.resolve()
