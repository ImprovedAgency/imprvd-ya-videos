#!/usr/bin/env python
"""Fabrique dist/ : imprvd-ya-videos-skill.zip (un skill unique à importer : claude.ai et outils compatibles SKILL.md)
et imprvd-ya-videos.mcpb (connecteur local à ouvrir avec Claude Desktop)."""
import json
import pathlib
import re
import sys
import zipfile

RACINE = pathlib.Path(__file__).resolve().parent.parent
NOM = "imprvd-ya-videos"
DEPOT = "https://github.com/ImprovedAgency/imprvd-ya-videos"
INCLUS = ["imprvd.py", "requirements.txt", "package.json", "package-lock.json", ".env.example", "LICENSE", "AGENTS.md", "llms.txt", "moteur", "outils",
          "studio", "motion", "marques", "docs", "serveur_mcp", "scripts", "skills", "exemples"]
EXCLUS = ("docs/galerie/", "docs/atelier.js", "docs/index.html")  # l'atelier web s'ouvre en ligne
PUBLIQUES = {"exemple.json", "editorial.json", "improved.json"}  # les autres marques sont privées

DESCRIPTION = ("Fabriquer des vidéos courtes (Reels, TikTok, publicités, YouTube) depuis un texte simple, avec ou sans images filmées : "
               "dix-huit styles au choix, montage face caméra, sous-titres, motion design, scripts, textes de publication et studio IA. "
               "À utiliser pour « fais-moi une vidéo », « une pub pour mon commerce », « monte mes rushs », « quels styles as-tu ? », "
               "écrire un script, une légende Instagram, TikTok, LinkedIn ou Facebook, un storyboard ou des prompts vidéo.")

SKILL = f"""---
name: {NOM}
description: {DESCRIPTION}
---

# imprvd-ya-videos

Ce dossier contient tout le moteur (`imprvd.py`). Lire `llms.txt` d'abord : règles, questions à poser, styles, format d'un film.
Ensuite, selon la demande, le tableau de `AGENTS.md` dit quel skill lire dans `skills/`.
Toujours appliquer `skills/imprvd-style/SKILL.md` (style professionnel).
Dans ces fichiers, « la racine du plugin » désigne ce dossier.

Le rendu vidéo demande Node.js 22+, FFmpeg et Chrome. Si l'environnement actuel ne les a pas ou n'a pas accès
au réseau (cas courant d'un chat en ligne), ne pas prétendre rendre la vidéo : suivre le « Cas 3 » de `llms.txt`
(écrire le film, puis le faire coller dans l'atelier web), ou donner les commandes à lancer sur l'ordinateur de la personne.
"""


def fichiers():
    for entree in INCLUS:
        chemin = RACINE / entree
        for f in [chemin] if chemin.is_file() else sorted(chemin.rglob("*")):
            relatif = f.relative_to(RACINE).as_posix()
            if not f.is_file() or {"__pycache__", "dist"} & set(f.relative_to(RACINE).parts) or f.name == ".env" or relatif.startswith(EXCLUS):
                continue
            if relatif.startswith("marques/") and f.name not in PUBLIQUES:
                continue
            yield f, relatif


def manifeste():
    """Format MCPB : https://github.com/modelcontextprotocol/mcpb"""
    sys.path.insert(0, str(RACINE))
    from serveur_mcp import serveur
    version = json.loads((RACINE / "package.json").read_text(encoding="utf8"))["version"]
    lancer = {"command": "python3", "args": ["${__dirname}/serveur_mcp/serveur.py"], "env": {"PYTHONUTF8": "1"}}
    return {"manifest_version": "0.3", "name": NOM, "display_name": "Imprvd Vidéos", "version": version,
            "description": "Fabriquer des vidéos courtes : dix-huit styles au choix, aperçu, rendu et contrôle.",
            "long_description": "Dites « fais-moi une vidéo ». L'IA pose ses questions, propose des styles, montre un aperçu puis fabrique le MP4 sur votre ordinateur. "
                                "Il faut Python 3.10+, Node.js 22+, FFmpeg et Google Chrome. Première demande : « Vérifie l'installation d'imprvd. »",
            "author": {"name": "Improved Agency", "url": DEPOT}, "repository": {"type": "git", "url": DEPOT}, "license": "MIT",
            "server": {"type": "python", "entry_point": "serveur_mcp/serveur.py", "mcp_config": {**lancer, "platform_overrides": {"win32": {"command": "python"}}}},
            "tools": [{"name": n, "description": s["description"][:300]} for n, (_, s) in serveur.OUTILS.items()],
            "compatibility": {"platforms": ["darwin", "win32", "linux"], "runtimes": {"python": ">=3.10"}}}


def archiver(sortie, prefixe, ajouts):
    sortie.parent.mkdir(exist_ok=True)
    with zipfile.ZipFile(sortie, "w", zipfile.ZIP_DEFLATED) as archive:
        for nom, texte in ajouts.items():
            archive.writestr(prefixe + nom, texte)
        for f, relatif in fichiers():
            archive.write(f, prefixe + relatif)
        noms, total = archive.namelist(), sum(i.file_size for i in archive.infolist())
    assert not any(n.endswith("/.env") for n in noms), "un fichier .env ne doit jamais être empaqueté"
    assert total < 30_000_000
    print(f"{sortie} : {len(noms)} fichiers, {total / 1e6:.2f} Mo décompressés")


def main():
    assert re.fullmatch(r"[a-z0-9-]{1,64}", NOM) and 0 < len(DESCRIPTION) <= 1024 and "<" not in DESCRIPTION
    archiver(RACINE / "dist" / f"{NOM}-skill.zip", f"{NOM}/", {"SKILL.md": SKILL})
    archiver(RACINE / "dist" / f"{NOM}.mcpb", "", {"manifest.json": json.dumps(manifeste(), ensure_ascii=False, indent=2)})


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
