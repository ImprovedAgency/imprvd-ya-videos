#!/usr/bin/env python
"""Fabrique dist/imprvd-ya-videos-skill.zip : un skill unique à importer (claude.ai et outils compatibles SKILL.md)."""
import pathlib
import re
import sys
import zipfile

RACINE = pathlib.Path(__file__).resolve().parent.parent
NOM = "imprvd-ya-videos"
INCLUS = ["imprvd.py", "requirements.txt", "package.json", "package-lock.json", ".env.example", "LICENSE", "moteur", "outils",
          "studio", "motion", "marques", "docs", "serveur_mcp", "scripts/construire-motion.mjs", "skills"]

DESCRIPTION = ("Monter des vidéos (Reels, TikTok, publicités, corporate) en français, faire du motion design façon Remotion "
               "et préparer ou générer des contenus IA façon cinema studio via OpenRouter. À utiliser pour monter une vidéo, "
               "couper les blancs, sous-titrer, créer une carte de fin, écrire un script, une légende Instagram, TikTok, "
               "LinkedIn ou Facebook, un storyboard ou des prompts vidéo.")

SKILL = f"""---
name: {NOM}
description: {DESCRIPTION}
---

# imprvd-ya-videos

Ce dossier contient tout le moteur (`imprvd.py`). Lire selon le besoin :
- montage : `skills/imprvd-montage/SKILL.md` puis `docs/montage.md` ;
- studio IA : `skills/imprvd-studio/SKILL.md` puis `docs/studio.md` ;
- motion : `skills/imprvd-motion/SKILL.md` ;
- nouvelle marque : `skills/imprvd-marque/SKILL.md` ;
- script d'une vidéo : `skills/imprvd-script/SKILL.md` ;
- textes de publication : `skills/imprvd-reseaux/SKILL.md` puis `docs/reseaux.md`.
Toujours appliquer `skills/imprvd-style/SKILL.md` (style professionnel).
Dans ces fichiers, « la racine du plugin » désigne ce dossier.

Le rendu vidéo demande Node.js 22+, FFmpeg et Chrome. Si l'environnement actuel ne les a pas ou n'a pas accès
au réseau (cas courant d'un chat en ligne), ne pas prétendre rendre la vidéo : rédiger `montage.json`, `studio.json`
et les fiches de prompts, puis donner les commandes à lancer sur l'ordinateur de la personne.
"""


def main():
    assert re.fullmatch(r"[a-z0-9-]{1,64}", NOM) and 0 < len(DESCRIPTION) <= 1024 and "<" not in DESCRIPTION
    sortie = RACINE / "dist" / f"{NOM}-skill.zip"
    sortie.parent.mkdir(exist_ok=True)
    with zipfile.ZipFile(sortie, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(f"{NOM}/SKILL.md", SKILL)
        for entree in INCLUS:
            chemin = RACINE / entree
            fichiers = [chemin] if chemin.is_file() else sorted(chemin.rglob("*"))
            for f in fichiers:
                relatif = f.relative_to(RACINE)
                if f.is_file() and not {"__pycache__", "dist"} & set(relatif.parts) and f.name != ".env":
                    archive.write(f, f"{NOM}/{relatif.as_posix()}")
        noms = archive.namelist()
        total = sum(i.file_size for i in archive.infolist())
    assert not any(n.endswith("/.env") for n in noms), "un fichier .env ne doit jamais être empaqueté"
    assert total < 30_000_000
    print(f"{sortie} : {len(noms)} fichiers, {total / 1e6:.2f} Mo décompressés")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
