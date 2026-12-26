"""Prépare les images filmées des grands styles : cadrage, étalonnage, détourage de la personne et repères de son visage.

Chaque extrait devient une suite d'images à la cadence du film (projet/images/<empreinte>/). L'original n'est jamais modifié.
"""
import concurrent.futures
import hashlib
import json
import os
import pathlib
import urllib.request

from .commun import EXT_IMAGE, Erreur, ecrire_json, lancer, lire_json, sonder

MODELE = "https://huggingface.co/Xenova/modnet/resolve/main/onnx/model.onnx"  # MODNet, licence Apache 2.0
TAILLE_MODELE = 25_888_640
LARGEUR_CALCUL = 448

# Étalonnages FFmpeg, appliqués une fois à la préparation. Discrets : ils rapprochent des plans de sources différentes.
ETALONNAGES = {
    "naturel": "eq=contrast=1.04:saturation=1.06:gamma=1.02,unsharp=5:5:0.35",
    "eclatant": "eq=contrast=1.07:saturation=1.16:gamma=1.04,unsharp=5:5:0.45",
    "nuit": "curves=all='0/0 0.18/0.06 0.45/0.33 0.78/0.74 1/0.95',eq=saturation=0.86:contrast=1.1,colorbalance=rs=0.05:bs=0.02:rm=0.03:bm=-0.03:rh=0.05:bh=-0.05",
    "pellicule": "curves=r='0/0.05 0.5/0.53 1/0.97':g='0/0.035 0.5/0.5 1/0.95':b='0/0.06 0.5/0.46 1/0.86',eq=saturation=0.88:contrast=1.04",
    "archive": "hue=s=0.18,curves=all='0/0.05 0.25/0.2 0.75/0.82 1/0.96',colorbalance=rm=0.05:bm=-0.05:rh=0.04:bh=-0.06",
    "doux": "eq=contrast=0.98:saturation=0.94:gamma=1.05,colorbalance=rh=0.02:bh=-0.02,unsharp=5:5:0.3",
}


def dossier_modeles():
    base = os.environ.get("IMPRVD_MODELES") or (pathlib.Path(os.environ.get("LOCALAPPDATA") or pathlib.Path.home() / ".cache") / "imprvd-ya-videos")
    return pathlib.Path(base)


def modele_detourage():
    cible = dossier_modeles() / "modnet.onnx"
    if not (cible.is_file() and cible.stat().st_size == TAILLE_MODELE):
        cible.parent.mkdir(parents=True, exist_ok=True)
        partiel = cible.with_suffix(".partiel")
        try:
            urllib.request.urlretrieve(MODELE, partiel)
        except OSError as e:
            raise Erreur(f"Le modèle de détourage (26 Mo) n'a pas pu être téléchargé : {e}. Réessayer avec une connexion, ou choisir un style sans détourage.") from None
        if partiel.stat().st_size != TAILLE_MODELE:
            raise Erreur("Le modèle de détourage reçu est incomplet. Relancer la commande.")
        partiel.replace(cible)
    return cible


# ---- détourage
_SESSION = None


def _ouvrir_session(chemin):
    global _SESSION
    import onnxruntime as ort
    options = ort.SessionOptions()
    options.intra_op_num_threads = options.inter_op_num_threads = 1
    ort.set_default_logger_severity(3)
    _SESSION = ort.InferenceSession(str(chemin), options, providers=["CPUExecutionProvider"])


def _garder_personne(masque):
    """Ne garde que la plus grande forme (la personne) et ce qui la touche."""
    import numpy as np
    from scipy import ndimage as nd
    etiquettes, n = nd.label(masque > 100)
    if n > 1:
        tailles = nd.sum_labels(np.ones_like(etiquettes), etiquettes, range(1, n + 1))
        principale = nd.binary_dilation(etiquettes == 1 + int(np.argmax(tailles)), iterations=9)
        masque = np.where(principale, masque, 0).astype(np.uint8)
    return masque


def _reperes(masque):
    """Haut de la tête, centre et largeur de la tête, bords du corps ; en part de l'image. None si personne n'est visible."""
    import numpy as np
    plein = masque > 128
    lignes = np.flatnonzero(plein.sum(1) > masque.shape[1] * 0.025)
    if len(lignes) < masque.shape[0] * 0.06:
        return None
    h, l = masque.shape
    haut, bas = int(lignes[0]), int(lignes[-1])
    corps = np.flatnonzero(plein[haut:bas + 1].any(0))
    tete = plein[haut:haut + max(4, int((bas - haut) * 0.16))]
    colonnes = np.flatnonzero(tete.sum(0) > tete.shape[0] * 0.3)
    if not len(colonnes):
        colonnes = corps
    return [round(haut / h, 4), round((colonnes[0] + colonnes[-1]) / 2 / l, 4), round((colonnes[-1] - colonnes[0]) / l, 4), round(corps[0] / l, 4), round(corps[-1] / l, 4), round(bas / h, 4)]


def _ecrire(image, masque, base, numero):
    """Écrit la personne détourée (WebP transparent) et son contour d'autocollant."""
    import numpy as np
    from PIL import Image, ImageFilter
    l, h = image.size
    a = np.clip((np.asarray(Image.fromarray(masque).resize((l, h), Image.BICUBIC), np.float32) - 18) * 255 / 214, 0, 255).astype(np.uint8)
    # couleur des bords reprise vers l'intérieur : pas de liseré de l'ancien fond autour des cheveux
    rvb = np.asarray(image, np.float32)
    plein = (a > 235).astype(np.float32)
    petit = (max(2, l // 6), max(2, h // 6))

    def reduire(x):
        return np.asarray(Image.fromarray(x.astype(np.uint8)).resize(petit, Image.BOX).filter(ImageFilter.GaussianBlur(2.2)).resize((l, h), Image.BILINEAR), np.float32)
    poids = reduire(plein * 255) / 255
    dedans = np.stack([reduire(rvb[..., k] * plein) for k in range(3)], -1) / np.maximum(poids, 0.04)[..., None]
    k = (np.clip((235 - a.astype(np.float32)) / 180, 0, 1) * np.clip(poids * 5, 0, 1) * 0.75)[..., None]
    net = np.clip(rvb * (1 - k) + dedans * k, 0, 255).astype(np.uint8)
    demi = Image.fromarray(a).resize((l // 2, h // 2), Image.BILINEAR)
    rayon = max(3, round(l * 0.0075)) | 1
    large = demi.filter(ImageFilter.GaussianBlur(1.6)).point(lambda v: 255 if v > 70 else 0).filter(ImageFilter.MaxFilter(rayon)).filter(ImageFilter.GaussianBlur(rayon * 0.42)).point(lambda v: max(0, min(255, (v - 96) * 4)))
    Image.merge("LA", (Image.new("L", large.size, 255), large)).save(base / f"c{numero:05d}.webp", quality=70, method=0)
    Image.fromarray(np.dstack([net, a]), "RGBA").save(base / f"p{numero:05d}.webp", quality=88, method=0)


def _suite(tache):
    """Détoure des images qui se suivent. Renvoie leurs repères ; n'écrit que si on le demande."""
    import numpy as np
    from PIL import Image
    base, nom, numeros, taille, ecrire = tache
    precedent, sortie = None, []
    for n in numeros:
        with Image.open(base / (nom or f"f{n:05d}.jpg")) as brute:
            image = brute.convert("RGB")
        x = np.asarray(image.resize(taille, Image.BILINEAR), np.float32).transpose(2, 0, 1)[None] / 127.5 - 1
        masque = _garder_personne((_SESSION.run(None, {_SESSION.get_inputs()[0].name: x})[0][0, 0] * 255).astype(np.uint8))
        if precedent is not None and ecrire:  # une hésitation d'une seule image ne se voit pas
            masque = np.where(np.abs(masque.astype(np.int16) - precedent) < 60, (masque * 0.7 + precedent * 0.3).astype(np.uint8), masque)
        precedent = masque.astype(np.int16)
        if ecrire:
            _ecrire(image, masque, base, n)
        sortie.append((n, _reperes(masque), None if ecrire else masque))
    return sortie


def _plaque(images, masques, sortie):
    """Le décor sans la personne, flouté : il sert de fond quand elle passe devant un texte ou bouge seule."""
    import numpy as np
    from PIL import Image, ImageFilter
    from scipy import ndimage as nd
    l, h = images[0].size
    petit = (max(8, l // 5), max(8, h // 5))
    somme, poids = np.zeros((petit[1], petit[0], 3), np.float64), np.zeros((petit[1], petit[0], 1), np.float64)
    for image, masque in zip(images, masques):
        rvb = np.asarray(image.resize(petit, Image.BOX), np.float64)
        m = np.asarray(Image.fromarray(masque).resize(petit, Image.BILINEAR), np.float64)
        libre = (nd.maximum_filter(m, 7) < 20).astype(np.float64)[..., None]
        somme += rvb * libre
        poids += libre
    image, vu = np.where(poids > 0, somme / np.maximum(poids, 1), 0), np.minimum(poids, 1)
    for sigma in (3, 8, 20, 50):  # le vide laissé par la personne se remplit de proche en proche
        flou = np.stack([nd.gaussian_filter(image[..., k] * vu[..., 0], sigma) for k in range(3)], -1)
        masse = nd.gaussian_filter(vu[..., 0], sigma)[..., None]
        trou = (vu == 0) & (masse > 0.02)
        image, vu = np.where(trou, flou / np.maximum(masse, 1e-6), image), np.where(trou, 1, vu)
    Image.fromarray(np.clip(image, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3.2)).resize((l // 2, h // 2), Image.BICUBIC).save(sortie, quality=90)


# ---- extraits
def _cadre(source, l_max, h_max):
    """Taille d'extraction : couvre le cadre demandé sans agrandir inutilement."""
    infos = sonder(source)
    k = max(l_max / infos["largeur"], h_max / infos["hauteur"])
    k = min(k, 1.0) if min(infos["largeur"], infos["hauteur"]) >= 700 else min(k, 1.6)
    return max(2, round(infos["largeur"] * k / 2) * 2), max(2, round(infos["hauteur"] * k / 2) * 2), infos


def preparer_extrait(source, dossier, ips, cadre, depuis=0.0, duree=None, vitesse=1.0, etalonnage="naturel", personne=False):
    """Images d'un extrait vidéo. Renvoie sa fiche : { dossier, n, ips, l, h, detoure, sujet, plaque }.

    Avec `personne`, repère où elle se tient et prépare le décor sans elle ; `detourer` découpe ensuite les images utiles."""
    source, dossier = pathlib.Path(source), pathlib.Path(dossier)
    l, h, infos = _cadre(source, *cadre)
    duree = min(duree or infos["duree"], max(0.04, (infos["duree"] - depuis) / vitesse))
    etat = source.stat()
    base = dossier / hashlib.sha1(f"{source.resolve()}|{etat.st_size}|{etat.st_mtime_ns}|{ips}|{l}x{h}|{depuis:.3f}|{duree:.3f}|{vitesse}|{etalonnage}|{personne}|4".encode()).hexdigest()[:14]
    if (base / "fiche.json").is_file():
        return lire_json(base / "fiche.json")
    base.mkdir(parents=True, exist_ok=True)
    filtre = f"setpts=(PTS-STARTPTS)/{vitesse},fps={ips},scale={l}:{h}:flags=lanczos,{ETALONNAGES[etalonnage]}"
    lancer(["ffmpeg", "-v", "error", "-y", "-ss", f"{depuis:.3f}", "-i", str(source), "-t", f"{duree:.3f}", "-an", "-vf", filtre, "-q:v", "2", str(base / "f%05d.jpg")], timeout=1800)
    n = len(list(base.glob("f*.jpg")))
    if not n:
        raise Erreur(f"Aucune image lue dans {source.name} à partir de {depuis:.1f} s.")
    fiche = {"dossier": str(base), "n": n, "ips": ips, "l": l, "h": h, "detoure": False, "sujet": None, "plaque": None}
    if personne:
        from PIL import Image
        temoins = sorted({1 + round(i * (n - 1) / max(1, min(n, 40) - 1)) for i in range(min(n, 40))})
        vus = _calculer(fiche, [[k] for k in temoins], ecrire=False)
        fiche["sujet"] = [r for _, r, _ in vus if r] or None
        if fiche["sujet"]:
            choix = vus[::max(1, len(vus) // 20)]
            _plaque([Image.open(base / f"f{k:05d}.jpg").convert("RGB") for k, _, _ in choix], [m for _, _, m in choix], base / "plaque.jpg")
            fiche.update(detoure=True, plaque="plaque.jpg")
    fiche["interet"], fiche["mouvement"] = _interet(base, [f"f{1 + round(i * (n - 1) / 11):05d}.jpg" for i in range(12)])
    ecrire_json(base / "fiche.json", fiche)
    return fiche


def _calculer(fiche, suites, ecrire, dire=None):
    try:
        import onnxruntime  # noqa: F401
        import scipy  # noqa: F401
    except ImportError:
        raise Erreur("Le détourage demande : pip install -r requirements.txt") from None
    chemin, base, l, h = modele_detourage(), pathlib.Path(fiche["dossier"]), fiche["l"], fiche["h"]
    if h >= l:
        taille = (LARGEUR_CALCUL, max(32, round(h / l * LARGEUR_CALCUL / 32) * 32))
    else:  # image large : la personne y est petite, on garde de la finesse
        taille = (round(l / h * 416 / 32) * 32, 416)
    taches = [(base, fiche.get("nom"), suite, taille, ecrire) for suite in suites]
    vus, total = [], sum(len(s) for s in suites)
    with concurrent.futures.ProcessPoolExecutor(max(1, min(4, os.cpu_count() or 1, len(taches))), initializer=_ouvrir_session, initargs=(chemin,)) as calcul:
        for lot in calcul.map(_suite, taches):
            vus += lot
            if dire:
                dire(f"détourage {len(vus)}/{total}")
    return vus


def detourer(fiche, plages=None, dire=None):
    """Découpe la personne sur les images des plages demandées ([[début, fin], …] en secondes), sans refaire celles déjà prêtes."""
    base, n, ips = pathlib.Path(fiche["dossier"]), fiche["n"], fiche["ips"]
    if not fiche.get("detoure") or (fiche.get("photo") and (base / "p00001.webp").is_file()):
        return
    voulues = sorted({min(n, max(1, k)) for a, b in (plages or [[0, n / ips]]) for k in range(round(a * ips), round(b * ips) + 3)})
    manquent = [k for k in voulues if not (base / f"p{k:05d}.webp").is_file()]
    suites = []
    for k in manquent:
        if suites and k == suites[-1][-1] + 1 and len(suites[-1]) < 16:
            suites[-1].append(k)
        else:
            suites.append([k])
    if suites:
        _calculer(fiche, suites, True, dire)


def _interet(base, noms):
    """Où regarder : le point le plus net du plan (part de la largeur et de la hauteur), et le mouvement au fil du temps."""
    import numpy as np
    from PIL import Image, ImageFilter
    somme, avant, mouvement = None, None, []
    for nom in noms:
        with Image.open(base / nom) as im:
            g = np.asarray(im.convert("L").resize((160, 90), Image.BOX), np.float32)
        detail = np.hypot(*np.gradient(g))
        flou = np.asarray(Image.fromarray(np.clip(detail * 6, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9)), np.float32)
        somme = flou if somme is None else somme + flou
        if avant is not None:
            mouvement.append(round(float(np.abs(g - avant).mean()), 2))
        avant = g
    y, x = np.unravel_index(int(np.argmax(somme)), somme.shape)
    return [round(float(x) / 159, 3), round(float(y) / 89, 3)], mouvement


def preparer_photo(source, dossier, cadre, etalonnage="naturel", personne=False):
    """Une photo, à la bonne taille ; détourée si on le demande."""
    source, dossier = pathlib.Path(source), pathlib.Path(dossier)
    if source.suffix.lower() not in EXT_IMAGE:
        raise Erreur(f"Image attendue : {source.name}")
    from PIL import Image, ImageOps
    with Image.open(source) as brute:
        image = ImageOps.exif_transpose(brute)
        transparente = image.mode in ("RGBA", "LA", "PA") and image.getchannel("A").getextrema()[0] < 250
        image = image.convert("RGBA" if transparente else "RGB")
    k = min(1.0, max(cadre[0] / image.width, cadre[1] / image.height))
    if k < 1:
        image = image.resize((max(1, round(image.width * k)), max(1, round(image.height * k))), Image.LANCZOS)
    etat = source.stat()
    base = dossier / hashlib.sha1(f"{source.resolve()}|{etat.st_size}|{etat.st_mtime_ns}|{image.size}|{etalonnage}|{personne}|4".encode()).hexdigest()[:14]
    if (base / "fiche.json").is_file():
        return lire_json(base / "fiche.json")
    base.mkdir(parents=True, exist_ok=True)
    fiche = {"dossier": str(base), "n": 1, "ips": 1, "l": image.width, "h": image.height, "detoure": transparente, "sujet": None, "plaque": None, "photo": True}
    if transparente:
        image.save(base / "p00001.webp", quality=92)
        image.save(base / "f00001.webp", quality=92)
        fiche["nom"] = "f00001.webp"
    else:
        image.save(base / "brute.png")
        lancer(["ffmpeg", "-v", "error", "-y", "-i", str(base / "brute.png"), "-vf", ETALONNAGES[etalonnage], "-q:v", "2", str(base / "f00001.jpg")])
        (base / "brute.png").unlink()
        if personne:
            fiche["nom"] = "f00001.jpg"
            vus = _calculer(fiche, [[1]], ecrire=True)
            fiche.update(detoure=True, sujet=[vus[0][1]] if vus[0][1] else None)
    fiche["interet"] = _interet(base, [fiche.get("nom") or "f00001.jpg"])[0]
    ecrire_json(base / "fiche.json", fiche)
    return fiche
