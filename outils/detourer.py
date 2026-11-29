"""Détourage d'une personne (rembg, en local) : net, autocollant à liseré blanc, ou trame journal."""
import io
import pathlib

import numpy as np
from PIL import Image, ImageFilter, ImageOps

from moteur.commun import Erreur, lancer


def contour(rgba_img, stroke_px=14, stroke_color=(255, 255, 255, 255), inner_dark_px=0):
    alpha = rgba_img.split()[3]
    # Smooth alpha mask
    alpha_bin = alpha.point(lambda p: 255 if p > 90 else 0)
    out = Image.new("RGBA", rgba_img.size, (0, 0, 0, 0))
    if stroke_px > 0:
        dilated = alpha_bin.filter(ImageFilter.MaxFilter(stroke_px * 2 + 1))
        dilated = dilated.filter(ImageFilter.GaussianBlur(1.5)).point(lambda p: 255 if p > 80 else 0)
        stroke_layer = Image.new("RGBA", rgba_img.size, stroke_color)
        stroke_layer.putalpha(dilated)
        out = Image.alpha_composite(out, stroke_layer)
    if inner_dark_px > 0:
        dark_dil = alpha_bin.filter(ImageFilter.MaxFilter(inner_dark_px * 2 + 1))
        dark_layer = Image.new("RGBA", rgba_img.size, (20, 20, 22, 255))
        dark_layer.putalpha(dark_dil)
        out = Image.alpha_composite(out, dark_layer)
    clean_fg = rgba_img.copy()
    clean_fg.putalpha(alpha_bin)
    return Image.alpha_composite(out, clean_fg)


def trame_journal(rgba_img, dot_spacing=12, stroke_px=10):
    """Creates a crisp newspaper dot-screen halftone cutout with dark border + white outer sticker rim."""
    w, h = rgba_img.size
    alpha = rgba_img.split()[3].point(lambda p: 255 if p > 100 else 0)
    gray = ImageOps.autocontrast(rgba_img.convert("L"), cutoff=2)
    arr = np.asarray(gray, dtype=np.float32) / 255.0

    # Build rotated 45-degree halftone dot screen
    yy, xx = np.mgrid[0:h, 0:w]
    angle = np.deg2rad(45.0)
    u = (xx * np.cos(angle) + yy * np.sin(angle)) / dot_spacing
    v = (-xx * np.sin(angle) + yy * np.cos(angle)) / dot_spacing
    du = u - np.round(u)
    dv = v - np.round(v)
    dist = np.sqrt(du * du + dv * dv) * np.sqrt(2.0)  # normalized 0..1 from dot center

    # Paper base (off-white) with dark ink dots proportional to shadow darkness, biased bright like comic print
    darkness = np.clip((1.0 - arr) * 0.72 + 0.16, 0.12, 0.82)
    dots = (dist < darkness * 0.68).astype(np.uint8)
    paper = np.full((h, w, 3), (246, 246, 244), dtype=np.uint8)
    ink = np.array([28, 30, 34], dtype=np.uint8)
    rgb = np.where(dots[..., None] == 1, ink, paper)

    ht_rgba = Image.fromarray(rgb, "RGB").convert("RGBA")
    ht_rgba.putalpha(alpha)
    # Comic dark contour + crisp white outer sticker edge
    return contour(ht_rgba, stroke_px=stroke_px, stroke_color=(248, 248, 246, 255), inner_dark_px=max(4, stroke_px // 2))


def detourer(source, sortie, a=0.0, mode="trame", lisere=12, points=12):
    source = pathlib.Path(source)
    if not source.is_file():
        raise Erreur(f"Fichier introuvable : {source}")
    if mode not in ("net", "autocollant", "trame"):
        raise Erreur("mode : net, autocollant ou trame.")
    try:
        from rembg import remove
    except ImportError:
        raise Erreur("rembg n'est pas installé : pip install -r requirements.txt") from None
    if source.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp"):
        image = Image.open(source).convert("RGBA")
    else:
        brut = lancer(["ffmpeg", "-v", "error", "-ss", f"{a:.3f}", "-i", str(source), "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-"]).stdout
        image = Image.open(io.BytesIO(brut)).convert("RGBA")
    res = remove(image)
    if mode == "autocollant":
        res = contour(res, stroke_px=lisere)
    elif mode == "trame":
        res = trame_journal(res, dot_spacing=points, stroke_px=lisere)
    # recadrage sur le sujet : le calque se place alors à la bonne taille
    boite = res.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()
    if boite:
        res = res.crop(boite)
    sortie = pathlib.Path(sortie)
    sortie.parent.mkdir(parents=True, exist_ok=True)
    res.save(sortie, "PNG")
    return {"sortie": str(sortie), "largeur": res.width, "hauteur": res.height}
