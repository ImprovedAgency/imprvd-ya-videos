#!/usr/bin/env python
"""Connecteur en ligne : le serveur MCP en HTTP, pour Claude et ChatGPT sur le web ou le téléphone.

    IMPRVD_JETON=<secret de 24 caractères ou plus> python serveur_mcp/enligne.py --port 8080 --dossier /donnees

Adresse à donner à l'IA : https://<domaine>/<jeton>/mcp. Le jeton fait office de mot de passe : qui a l'adresse peut utiliser le serveur.
Chaque film vit dans un sous-dossier. Une page permet à la personne de déposer ses vidéos et de récupérer le résultat.
Les outils payants (studio IA) et ceux qui lisent n'importe quel chemin ne sont pas exposés.
"""
import argparse
import hmac
import html
import json
import os
import pathlib
import re
import shutil
import sys
import threading
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE))

from moteur.commun import EXT_AUDIO, EXT_IMAGE, EXT_VIDEO, Erreur  # noqa: E402
from serveur_mcp import serveur  # noqa: E402

PERMIS = ("styles", "exemple_film", "questions", "comparer_styles", "comparer_ambiances", "creer_film", "changer_film", "etat_travail", "apercu", "rendre",
          "livrer", "medias", "page_depot", "verifier_publication")
TAILLE_MAX = 800 * 1024 * 1024
MESSAGE_MAX = 2 * 1024 * 1024
RECUS = (EXT_VIDEO | EXT_AUDIO | EXT_IMAGE) - {".svg"}
SIGNATURES = (b"\xff\xd8\xff", b"\x89PNG", b"GIF8", b"RIFF", b"\x1aE\xdf\xa3", b"ID3", b"\xff\xfb", b"\xff\xf3", b"\xff\xf1", b"\xff\xf9", b"OggS", b"fLaC")
BASE = pathlib.Path(".")
ADRESSE = ""  # https://domaine/jeton


def dossier(nom):
    """Sous-dossier d'un film ; jamais un chemin."""
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,59}", str(nom or "")):
        raise Erreur("« dossier » : un nom court en minuscules, chiffres et tirets, par exemple cafe-horizon.")
    return BASE / nom


def _sans_chemin(valeur):
    """Un film reçu en ligne ne cite que les fichiers déposés dans son dossier."""
    if isinstance(valeur, dict):
        for v in valeur.values():
            _sans_chemin(v)
    elif isinstance(valeur, list):
        for v in valeur:
            _sans_chemin(v)
    elif isinstance(valeur, str) and re.search(r"(^|[=|\s])(/|~|[A-Za-z]:\\)\S|\.\./|\.\.\\|file:", valeur):
        raise Erreur("Chemin refusé : citer seulement un fichier déposé, par exemple rushes/plan.mp4 ou images/photo.jpg.")


@serveur.outil("medias", "Les fichiers que la personne a déposés pour ce film.", ["dossier"], dossier=serveur.T)
def medias(dossier):
    base = pathlib.Path(dossier)
    l = [p for p in sorted(base.glob("*/*")) if p.parent.name in ("rushes", "images", "audio") and p.is_file()]
    return {"medias": [{"fichier": f"{p.parent.name}/{p.name}", "Mo": round(p.stat().st_size / 1e6, 1)} for p in l],
            "suite": "Ces noms servent dans « media: ». S'il manque des plans, donner à la personne le lien de page_depot."}


@serveur.outil("page_depot", "Lien d'une page où la personne dépose ses vidéos, photos et musiques pour ce film, et récupère le résultat. À lui donner dès le début.", ["dossier"], dossier=serveur.T)
def page_depot(dossier):
    pathlib.Path(dossier).mkdir(parents=True, exist_ok=True)
    return {"lien": f"{ADRESSE}/films/{pathlib.Path(dossier).name}/", "a_dire": "Déposez ici vos vidéos et vos photos, puis dites-moi quand c'est fait."}


INSTRUCTIONS = (serveur.INSTRUCTIONS + " VERSION EN LIGNE : « dossier » est un nom court (cafe-horizon). Commencer par page_depot et donner le lien à la personne pour qu'elle dépose "
                "ses vidéos ; medias liste ce qui est arrivé. Après livrer, lui redonner le même lien pour télécharger la vidéo.")


def traiter(message):
    """Même protocole que le serveur local, limité aux outils permis et aux dossiers du serveur."""
    methode, params = message.get("method"), message.get("params") or {}
    if methode == "tools/call":
        nom, arguments = params.get("name"), dict(params.get("arguments") or {})
        if nom not in PERMIS:
            return {"jsonrpc": "2.0", "id": message.get("id"), "error": {"code": -32602, "message": "Outil inconnu"}}
        try:
            for cle_ in ("film", "marque", "rush", "video"):
                _sans_chemin(arguments.get(cle_))
            if arguments.get("video"):
                raise Erreur("« video » n'est pas accepté en ligne : le rendu le plus récent est livré.")
            if arguments.get("dossier") is not None:
                arguments["dossier"] = str(dossier(arguments["dossier"]))
            if nom == "creer_film":
                pathlib.Path(arguments["dossier"]).mkdir(parents=True, exist_ok=True)
            if nom == "rendre" and any(p.poll() is None for p, _ in serveur.RENDUS.values()):
                raise Erreur("Un rendu est déjà en cours sur ce serveur. Attendre qu'il se termine (etat_travail).")
        except (Erreur, KeyError) as e:
            texte = str(e) if isinstance(e, Erreur) else f"Il manque {e}."
            return {"jsonrpc": "2.0", "id": message.get("id"), "result": {"content": [{"type": "text", "text": texte}], "isError": True}}
        reponse = serveur.traiter({**message, "params": {**params, "arguments": arguments}})
        return json.loads(json.dumps(reponse).replace(json.dumps(str(BASE))[1:-1] + "/", "")) if reponse else None
    reponse = serveur.traiter(message)
    if reponse and methode == "tools/list":
        reponse["result"]["tools"] = [_en_ligne(t) for t in reponse["result"]["tools"] if t["name"] in PERMIS]
    if reponse and methode == "initialize":
        reponse["result"]["instructions"] = INSTRUCTIONS
    return reponse


def _en_ligne(outil):
    proprietes = {k: ({**v, "description": "Nom court du film : minuscules, chiffres et tirets (cafe-horizon)."} if k == "dossier" else v)
                  for k, v in outil["inputSchema"]["properties"].items() if k != "video"}
    return {**outil, "inputSchema": {**outil["inputSchema"], "properties": proprietes}}


PAGE = """<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>%(nom)s</title>
<style>:root{color-scheme:light dark}body{font:17px/1.5 system-ui,sans-serif;max-width:640px;margin:0 auto;padding:28px 20px 60px}h1{font-size:28px;margin:0 0 6px}
#zone{display:block;border:2px dashed #8887;border-radius:16px;padding:44px 20px;text-align:center;cursor:pointer;margin:22px 0}#zone.sur{border-color:#e8321e;background:#e8321e14}
input{position:absolute;opacity:0;width:1px;height:1px}input:focus-visible+span{outline:3px solid #e8321e;outline-offset:6px;border-radius:4px}li{margin:8px 0;overflow-wrap:anywhere}a{color:#c8280f}video{width:100%%;border-radius:12px;background:#000}
progress{width:100%%;height:8px}h2{font-size:19px;margin:32px 0 6px}ul{padding-left:20px}</style>
<h1>%(nom)s</h1><p>Déposez vos vidéos, photos et musiques. Revenez ensuite à la conversation et dites que c'est fait.</p>
<label id="zone"><input type="file" id="f" multiple accept="video/*,image/*,audio/*"><span>Choisir des fichiers, ou les glisser ici</span></label><div id="etat" role="status"></div>
<h2>Fichiers reçus</h2><ul id="recus">%(recus)s</ul>%(films)s
<script>const z=document.getElementById('zone'),f=document.getElementById('f'),e=document.getElementById('etat'),r=document.getElementById('recus');
const un=x=>new Promise(ok=>{const p=document.createElement('p');p.textContent=x.name;const b=document.createElement('progress');b.max=1;b.value=0;p.append(b);e.append(p);const q=new XMLHttpRequest();
q.open('PUT','envoi/'+encodeURIComponent(x.name));q.upload.onprogress=v=>{if(v.total)b.value=v.loaded/v.total};q.onloadend=()=>{if(q.status===201){const l=document.createElement('li');l.textContent=JSON.parse(q.responseText).fichier;const a=r.querySelector('.vide');if(a)a.remove();r.append(l);p.remove()}else{b.remove();p.textContent=x.name+' : '+(q.responseText||'envoi interrompu, réessayez')}ok()};q.send(x)});
const tous=async l=>{for(const x of l)await un(x)};f.onchange=()=>{tous([...f.files]);};
['dragover','dragleave','drop'].forEach(n=>z.addEventListener(n,v=>{v.preventDefault();z.classList.toggle('sur',n==='dragover');if(n==='drop')tous([...v.dataTransfer.files])}));</script></html>"""


class Requete(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "imprvd"
    sys_version = ""
    jeton = ""

    def log_message(self, format, *args):
        """Journal sans le jeton : l'adresse complète n'y apparaît jamais."""
        sys.stderr.write(f"{self.command} {'/'.join(self.path.split('?')[0].split('/')[2:])[:80]} {args[1] if len(args) > 1 else ''}\n")

    def _repondre(self, code, corps=b"", genre="text/plain; charset=utf-8", **entetes):
        corps = corps.encode("utf8") if isinstance(corps, str) else corps
        self.send_response(code)
        if code != 202 or corps:
            self.send_header("Content-Type", genre)
        self.send_header("Content-Length", str(len(corps)))
        for k, v in {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", **entetes}.items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(corps)

    def _refuser(self, code, texte):
        self.close_connection = True  # le corps de la requête n'a pas été lu
        self._repondre(code, texte, Connection="close")

    def _morceaux(self):
        """Parties du chemin après le jeton, ou None si le jeton est faux."""
        l = [urllib.parse.unquote(x) for x in urllib.parse.urlsplit(self.path).path.split("/")[1:]]
        porteur = self.headers.get("Authorization", "").removeprefix("Bearer ").strip()
        if porteur and l and l[0] == "mcp" and hmac.compare_digest(porteur.encode(), self.jeton.encode()):
            return l
        return l[1:] if l and hmac.compare_digest(l[0].encode(), self.jeton.encode()) else None

    def do_POST(self):
        l = self._morceaux()
        if l is None or l != ["mcp"]:
            return self._refuser(404, "Introuvable")
        taille = int(self.headers.get("Content-Length") or 0)
        if not 0 < taille <= MESSAGE_MAX:
            return self._refuser(413, "Message trop grand")
        try:
            message = json.loads(self.rfile.read(taille))
        except ValueError:
            return self._repondre(400, json.dumps({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "JSON illisible"}}), "application/json")
        l = message if isinstance(message, list) else [message]
        reponses = [r for r in (traiter(m) for m in l if isinstance(m, dict)) if r]
        if not reponses:
            return self._repondre(202)
        self._repondre(200, json.dumps(reponses if isinstance(message, list) else reponses[0], ensure_ascii=False), "application/json")

    def do_GET(self):
        if self.path == "/sante":  # pour l'hébergeur ; ne dit rien d'autre
            return self._repondre(200, "ok")
        l = self._morceaux()
        if l is None:
            return self._refuser(404, "Introuvable")
        if l == ["mcp"]:  # pas de flux ouvert par le serveur : le protocole le permet
            return self._repondre(405, "", Allow="POST")
        try:
            if len(l) == 3 and l[0] == "films" and l[2] == "":
                return self._page(l[1])
            if len(l) == 4 and l[0] == "films" and l[2] == "resultat":
                return self._fichier(dossier(l[1]), l[3])
        except Erreur:
            pass
        self._repondre(404, "Introuvable")

    do_HEAD = do_GET

    def _page(self, nom):
        base = dossier(nom)
        if not base.is_dir():
            return self._repondre(404, "Introuvable")
        recus = "".join(f"<li>{html.escape(f'{p.parent.name}/{p.name}')}</li>" for s in ("rushes", "images", "audio") for p in sorted((base / s).glob("*")) if p.is_file())
        faits = sorted(self._resultats(base).items(), key=lambda x: x[1].stat().st_mtime, reverse=True)
        films = "".join(f'<h2>{html.escape(n)}</h2><video controls playsinline preload="metadata" src="resultat/{urllib.parse.quote(n)}"></video><p><a href="resultat/{urllib.parse.quote(n)}" download>Télécharger</a></p>'
                        for n, _ in faits if n.endswith(".mp4"))
        self._repondre(200, PAGE % {"nom": html.escape(nom.replace("-", " ").capitalize()), "recus": recus or '<li class="vide">Rien pour le moment</li>', "films": films}, "text/html; charset=utf-8",
                       **{"Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; media-src 'self'; frame-ancestors 'none'"})

    @staticmethod
    def _resultats(base):
        return {p.name: p for p in base.glob("livraison/*/*") if p.suffix in (".mp4", ".jpg", ".srt") and p.is_file()}

    def _fichier(self, base, nom):
        p = self._resultats(base).get(nom)
        if not p:
            return self._repondre(404, "Introuvable")
        total, debut, fin, code = p.stat().st_size, 0, p.stat().st_size - 1, 200
        m = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers.get("Range", ""))
        if m and (m[1] or m[2]):
            debut, fin, code = (int(m[1]), min(int(m[2] or fin), fin), 206) if m[1] else (max(0, total - int(m[2])), fin, 206)
            if debut > fin:
                return self._repondre(416, "", **{"Content-Range": f"bytes */{total}"})
        self.send_response(code)
        for k, v in {"Content-Type": {".mp4": "video/mp4", ".jpg": "image/jpeg"}.get(p.suffix, "text/plain; charset=utf-8"), "Content-Length": str(fin - debut + 1), "Accept-Ranges": "bytes",
                     "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", **({"Content-Range": f"bytes {debut}-{fin}/{total}"} if code == 206 else {})}.items():
            self.send_header(k, v)
        self.end_headers()
        if self.command == "HEAD":
            return
        with p.open("rb") as f:
            f.seek(debut)
            reste = fin - debut + 1
            while reste > 0 and (bloc := f.read(min(1 << 20, reste))):
                self.wfile.write(bloc)
                reste -= len(bloc)

    def do_PUT(self):
        l = self._morceaux()
        if l is None or len(l) != 4 or l[0] != "films" or l[2] != "envoi":
            return self._refuser(404, "Introuvable")
        try:
            base = dossier(l[1])
        except Erreur as e:
            return self._refuser(400, str(e))
        ext = pathlib.PurePosixPath(l[3]).suffix.lower()
        taille = int(self.headers.get("Content-Length") or 0)
        if not base.is_dir():
            return self._refuser(404, "Introuvable")
        if ext not in RECUS:
            return self._refuser(415, "ce type de fichier n'est pas accepté")
        if not 0 < taille <= TAILLE_MAX or taille * 3 > shutil.disk_usage(BASE).free:
            return self._refuser(413, "fichier trop lourd (800 Mo au plus)")
        from moteur.brief import _plat
        nom = re.sub(r"[^a-z0-9]+", "-", _plat(pathlib.PurePosixPath(l[3]).stem)).strip("-")[:50] or "fichier"
        sous = base / ("images" if ext in EXT_IMAGE else "audio" if ext in EXT_AUDIO else "rushes")
        sous.mkdir(exist_ok=True)
        cible, n = sous / f"{nom}{ext}", 2
        while cible.exists():
            cible, n = sous / f"{nom}-{n}{ext}", n + 1
        partiel = sous / f".{threading.get_ident()}-{nom}.part"
        try:
            with partiel.open("wb") as f:
                reste = taille
                while reste > 0 and (bloc := self.rfile.read(min(1 << 20, reste))):
                    f.write(bloc)
                    reste -= len(bloc)
            with partiel.open("rb") as f:
                tete = f.read(16)
            if reste or not (tete[4:8] in (b"ftyp", b"moov", b"mdat", b"wide", b"free", b"skip") or tete.startswith(SIGNATURES)):
                return self._refuser(415, "fichier incomplet ou illisible")
            partiel.replace(cible)
        finally:
            partiel.unlink(missing_ok=True)
        self._repondre(201, json.dumps({"fichier": f"{sous.name}/{cible.name}"}), "application/json")


def demarrer(jeton, base, port=8080, hote="0.0.0.0", adresse=None):
    global BASE, ADRESSE
    if len(jeton or "") < 24 or not re.fullmatch(r"[A-Za-z0-9_-]+", jeton):
        raise Erreur("IMPRVD_JETON doit contenir au moins 24 lettres, chiffres, tirets ou _. En créer un : python -c \"import secrets; print(secrets.token_urlsafe(32))\"")
    BASE = pathlib.Path(base).resolve()
    BASE.mkdir(parents=True, exist_ok=True)
    http = ThreadingHTTPServer((hote, port), type("RequeteImprvd", (Requete,), {"jeton": jeton}))
    http.daemon_threads = True
    ADRESSE = f"{(adresse or f'http://127.0.0.1:{http.server_address[1]}').rstrip('/')}/{jeton}"
    return http


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--port", type=int, default=int(os.environ.get("PORT", 8080)))
    p.add_argument("--hote", default="0.0.0.0")
    p.add_argument("--dossier", default=os.environ.get("IMPRVD_DONNEES", str(RACINE / "mes-videos")))
    p.add_argument("--adresse", default=os.environ.get("IMPRVD_ADRESSE"), help="adresse publique, par exemple https://videos.mon-domaine.com")
    a = p.parse_args()
    try:
        http = demarrer(os.environ.get("IMPRVD_JETON", ""), a.dossier, a.port, a.hote, a.adresse)
    except Erreur as e:
        sys.exit(f"Erreur : {e}")
    print(f"Connecteur prêt sur le port {a.port}. Adresse à donner à l'IA : {a.adresse or 'https://<domaine>'}/<IMPRVD_JETON>/mcp", file=sys.stderr)
    sys.stdout = sys.stderr
    http.serve_forever()


if __name__ == "__main__":
    main()
