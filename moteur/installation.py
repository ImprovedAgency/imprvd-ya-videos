"""État de la machine : ce qui est prêt, ce qui manque, la commande à lancer."""
import importlib.util
import shutil
import subprocess

from .commun import RACINE

PAQUETS = {"numpy": "numpy", "scipy": "scipy", "pillow": "PIL", "onnxruntime": "onnxruntime", "faster-whisper": "faster_whisper"}


def etat():
    outils = {n: bool(shutil.which(n)) for n in ("node", "npm", "ffmpeg", "ffprobe")}
    modules = (RACINE / "node_modules" / "puppeteer-core").is_dir()
    moteur = all((RACINE / "motion" / "dist" / n).is_file() for n in ("imprvd-styles.js", "imprvd-films.js", "imprvd-sons.mjs"))
    chrome = False
    if outils["node"] and modules:
        code = f"import({str(RACINE / 'scripts' / 'navigateur.mjs')!r}).then((m) => console.log(m.trouverChrome())).catch(() => process.exit(1))"
        chrome = subprocess.run(["node", "-e", code], capture_output=True, stdin=subprocess.DEVNULL, timeout=30).returncode == 0
    python = {n: importlib.util.find_spec(m) is not None for n, m in PAQUETS.items()}
    manque = []
    if not (outils["node"] and outils["npm"]):
        manque.append("Installer Node.js 22 ou plus : https://nodejs.org")
    if not (outils["ffmpeg"] and outils["ffprobe"]):
        manque.append("Installer FFmpeg : https://ffmpeg.org/download.html")
    if not (modules and moteur):
        manque.append("Lancer : python imprvd.py installer --python")
    elif not chrome:
        manque.append("Installer Google Chrome, ou indiquer son chemin dans CHROME_PATH")
    if not all(python.values()):
        manque.append("Lancer : python -m pip install -r requirements.txt")
    return {"pret": not manque, "a_faire": manque, "outils": outils, "chrome": chrome, "moteur": moteur, "python": python}
