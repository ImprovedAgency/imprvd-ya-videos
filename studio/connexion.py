"""Connexion à OpenRouter ou à Gemini sans jamais coller la clé dans une conversation.

Trois façons, de la plus simple à la plus manuelle :
1. connecter() : la personne se connecte sur openrouter.ai et clique « Autoriser » (OAuth PKCE). La clé est créée
   pour cet ordinateur, avec le plafond de dépense choisi, et arrive directement dans le fichier de clé.
2. connecter(navigateur=False) : sans navigateur sur cette machine (SSH, conteneur) ; la page OpenRouter affiche
   un code à usage unique, valable 10 minutes et inutilisable sans cet ordinateur, à saisir dans le terminal.
3. saisir() : saisie masquée de la clé dans le terminal.

Gemini n'a pas de bouton « Autoriser » : Page() ouvre sur cet ordinateur un petit formulaire où la personne colle sa clé AI Studio.

La clé est rangée hors du dépôt, dans le dossier de configuration de la personne, lisible par elle seule.
Elle n'est jamais affichée ni renvoyée à une IA : seuls son libellé, son plafond et sa consommation le sont.
"""
import base64
import contextlib
import getpass
import hashlib
import html
import http.server
import json
import os
import pathlib
import secrets
import threading
import urllib.error
import urllib.parse
import urllib.request
import webbrowser

from moteur.commun import RACINE, Erreur

AUTORISATION = "https://openrouter.ai/auth"
ECHANGE = "https://openrouter.ai/api/v1/auth/keys"
INFOS = "https://openrouter.ai/api/v1/key"
EXPIRATIONS = ("1-hour", "1-day", "7-days", "30-days", "90-days", "180-days", "1-year", "never")
NOMS = {"openrouter": "OPENROUTER_API_KEY", "gemini": "GEMINI_API_KEY"}
NOM_VARIABLE = NOMS["openrouter"]
CLES_GEMINI = "https://aistudio.google.com/apikey"
LIBELLE = "imprvd-ya-videos"


def fichier_cle():
    """Fichier de clé de la personne : hors du dépôt, donc jamais publié ni écrasé par une mise à jour."""
    if os.name == "nt":
        base = pathlib.Path(os.environ.get("APPDATA") or pathlib.Path.home() / "AppData" / "Roaming")
    else:
        base = pathlib.Path(os.environ.get("XDG_CONFIG_HOME") or pathlib.Path.home() / ".config")
    return base / "imprvd-ya-videos" / "cle.env"


def enregistrer(cle, fournisseur="openrouter"):
    cle = cle.strip()
    if fournisseur == "openrouter" and not cle.startswith("sk-or-"):
        raise Erreur("Ce n'est pas une clé OpenRouter (elle commence par « sk-or- »).")
    if fournisseur == "gemini" and (len(cle) < 20 or any(c.isspace() for c in cle) or cle.startswith("sk-")):
        raise Erreur("Ce n'est pas une clé Gemini. Elle se crée sur aistudio.google.com/apikey.")
    return _ecrire({**_lire_tout(fichier_cle()), NOMS[fournisseur]: cle})


def _ecrire(cles):
    fichier = fichier_cle()
    fichier.parent.mkdir(parents=True, exist_ok=True)
    temporaire = fichier.with_suffix(".tmp")
    descripteur = os.open(temporaire, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)  # lisible par la personne seule
    with os.fdopen(descripteur, "w", encoding="utf8") as flux:
        flux.writelines(f"{nom}={cle}\n" for nom, cle in cles.items())
    os.replace(temporaire, fichier)
    return fichier


def oublier(fournisseur="openrouter"):
    fichier, cles = fichier_cle(), _lire_tout(fichier_cle())
    existait = cles.pop(NOMS[fournisseur], None) is not None
    if cles:
        _ecrire(cles)
    else:
        fichier.unlink(missing_ok=True)
    ou = ("OpenRouter", "https://openrouter.ai/settings/keys") if fournisseur == "openrouter" else ("Google", CLES_GEMINI)
    return {"cle_supprimee": existait, "fichier": str(fichier), "rappel": f"La clé reste valable chez {ou[0]} : la révoquer sur {ou[1]} si besoin."}


def _lire_tout(chemin):
    lignes = chemin.read_text(encoding="utf-8-sig").splitlines() if chemin.is_file() else []
    lu = {n.strip(): v.strip().strip("\"'") for n, _, v in (ligne.strip().partition("=") for ligne in lignes)}
    return {n: lu[n] for n in NOMS.values() if lu.get(n)}


def trouver_cle(dossier=None, fournisseur="openrouter"):
    """(clé, origine), dans l'ordre : variable d'environnement, .env du projet vidéo, .env de l'application, fichier de la personne."""
    nom = NOMS[fournisseur]
    if os.environ.get(nom):
        return os.environ[nom], "variable d'environnement"
    sources = [(RACINE / ".env", "application"), (fichier_cle(), "compte de la personne")]
    if dossier:
        sources.insert(0, (pathlib.Path(dossier) / ".env", "projet vidéo"))
    for chemin, origine in sources:
        cle = _lire_tout(chemin).get(nom)
        if cle:
            return cle, origine
    return None, None


def _json(url, corps=None, cle=None):
    requete = urllib.request.Request(url, data=json.dumps(corps).encode() if corps is not None else None,
                                     method="POST" if corps is not None else "GET")
    requete.add_header("User-Agent", "generic-client/1.0")
    if corps is not None:
        requete.add_header("Content-Type", "application/json")
    if cle:
        requete.add_header("Authorization", f"Bearer {cle}")
    try:
        with urllib.request.urlopen(requete, timeout=60) as reponse:
            return json.loads(reponse.read())
    except urllib.error.HTTPError as e:
        try:
            detail = json.loads(e.read())["error"]["message"]
        except Exception:
            detail = f"code {e.code}"
        raise Erreur(f"OpenRouter a refusé : {detail}") from None
    except urllib.error.URLError as e:
        raise Erreur(f"Connexion à OpenRouter impossible : {e.reason}") from None


def infos(cle):
    """Libellé, plafond et consommation de la clé ; jamais la clé elle-même."""
    d = _json(INFOS, cle=cle).get("data", {})
    return {"libelle": d.get("label"), "plafond_usd": d.get("limit"), "reste_usd": d.get("limit_remaining"),
            "depense_usd": d.get("usage"), "expire_le": d.get("expires_at")}


def _essayer(fournisseur, cle):
    """Refuse une clé invalide sans rien dépenser."""
    if fournisseur == "openrouter":
        return infos(cle)
    from .gemini import Client
    Client(cle).verifier()
    return {"plafond": "aucun plafond sur cette clé : ici, c'est le budget accepté avant chaque génération qui protège. Suivre la dépense sur aistudio.google.com."}


def etat(dossier=None, verifier=True):
    """L'état des deux clés possibles ; « cle » dit s'il y en a au moins une."""
    resultat = {}
    for fournisseur in NOMS:
        cle, origine = trouver_cle(dossier, fournisseur)
        if not cle:
            continue
        lu = {"cle": "présente", "service": fournisseur, "origine": origine}
        if verifier:
            try:
                lu.update(valide=True, **_essayer(fournisseur, cle))
            except Erreur as e:
                lu.update(valide=False, erreur=str(e))
        resultat = {**resultat, "autre": lu} if resultat else lu
    return resultat or {"cle": "absente", "solution": "python imprvd.py cle connecter (OpenRouter), ou --fournisseur gemini. Outils MCP : connecter_openrouter, connecter_gemini"}


def _pkce():
    verificateur = secrets.token_urlsafe(64)
    defi = base64.urlsafe_b64encode(hashlib.sha256(verificateur.encode()).digest()).rstrip(b"=").decode()
    return verificateur, defi


def _lien(defi, limite, expiration, rappel=None, etat_csrf=None):
    if expiration not in EXPIRATIONS:
        raise Erreur(f"Expiration : {', '.join(EXPIRATIONS)}.")
    parametres = {"code_challenge": defi, "code_challenge_method": "S256", "key_label": LIBELLE, "expiration": expiration}
    if limite is not None:
        if not 0 < float(limite) < 1_000_000:
            raise Erreur("Le plafond doit être un montant positif en dollars, ex. 5.")
        parametres["limit"] = f"{float(limite):.2f}".rstrip("0").rstrip(".")
    if rappel:
        parametres.update(callback_url=rappel, state=etat_csrf)
    return f"{AUTORISATION}?{urllib.parse.urlencode(parametres)}"


def _echanger(code, verificateur):
    cle = _json(ECHANGE, {"code": code.strip(), "code_verifier": verificateur, "code_challenge_method": "S256"}).get("key")
    if not cle:
        raise Erreur("OpenRouter n'a pas renvoyé de clé.")
    enregistrer(cle)
    return {"connecte": True, "fichier_cle": str(fichier_cle()), **infos(cle)}


PAGE = """<!doctype html><meta charset="utf-8"><title>imprvd-ya-videos</title>
<body style="font:18px system-ui;max-width:520px;margin:80px auto;padding:0 16px;color:#141414">
<h1 style="font-size:24px">{titre}</h1><p>{texte}</p></body>"""


class Connexion:
    """Attend le retour d'OpenRouter sur http://localhost:<port>/callback, échange le code, range la clé."""

    def __init__(self, limite=5, expiration="90-days"):
        self.verificateur, defi = _pkce()
        self.etat_csrf = secrets.token_urlsafe(24)
        self.resultat, self.erreur = None, None
        self.fini = threading.Event()
        connexion = self

        class Retour(http.server.BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def do_GET(self):
                url = urllib.parse.urlsplit(self.path)
                if url.path != "/callback":
                    self.send_error(404)
                    return
                q = dict(urllib.parse.parse_qsl(url.query))
                if not q.get("code"):
                    connexion._terminer(erreur="Autorisation refusée ou annulée sur OpenRouter.")
                elif not secrets.compare_digest(q.get("state", ""), connexion.etat_csrf):
                    connexion._terminer(erreur="Retour inattendu (état différent) : connexion ignorée par sécurité.")
                else:
                    try:
                        connexion._terminer(resultat=_echanger(q["code"], connexion.verificateur))
                    except Erreur as e:
                        connexion._terminer(erreur=str(e))
                ok = connexion.erreur is None
                corps = PAGE.format(titre="Connexion réussie" if ok else "Connexion impossible",
                                    texte="La clé est enregistrée sur cet ordinateur. Vous pouvez fermer cette page et revenir à votre IA."
                                    if ok else html.escape(connexion.erreur)).encode()
                self.send_response(200 if ok else 400)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.end_headers()
                self.wfile.write(corps)

        self.serveur = http.server.HTTPServer(("127.0.0.1", 0), Retour)
        port = self.serveur.server_address[1]
        self.lien = _lien(defi, limite, expiration, f"http://localhost:{port}/callback", self.etat_csrf)

    def _terminer(self, resultat=None, erreur=None):
        self.resultat, self.erreur = resultat, erreur
        self.fini.set()

    def demarrer(self, delai=600):
        """Écoute en arrière-plan ; le serveur s'arrête au premier retour ou après `delai` secondes."""
        def ecouter():
            self.serveur.timeout = 1
            fin = threading.Timer(delai, lambda: self._terminer(erreur="Délai dépassé : relancer la connexion."))
            fin.daemon = True
            fin.start()
            while not self.fini.is_set():
                self.serveur.handle_request()
            fin.cancel()
            self.serveur.server_close()
        threading.Thread(target=ecouter, daemon=True).start()
        return self

    def attendre(self):
        self.fini.wait()
        if self.erreur:
            raise Erreur(self.erreur)
        return self.resultat


FORMULAIRE = """<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Clé Gemini</title>
<body style="font:18px/1.5 system-ui;max-width:520px;margin:64px auto;padding:0 16px;color:#141414">
<h1 style="font-size:26px;margin:0 0 8px">Connecter votre clé Gemini</h1>
<p>Cette page est servie par votre ordinateur. La clé reste dessus ; votre IA ne la voit pas.</p>
<p><a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Créer ou copier la clé chez Google</a>, puis la coller ici. Les images et les vidéos demandent un compte avec facturation.</p>
<form method="post"><label for="cle">Clé</label><br><input id="cle" name="cle" type="password" autocomplete="off" required autofocus style="font:inherit;width:100%;box-sizing:border-box;padding:12px;margin:6px 0 14px">
<button style="font:inherit;font-weight:600;padding:12px 22px;background:#141414;color:#fff;border:0;border-radius:8px">Enregistrer</button></form>{note}</body></html>"""


class Saisie:
    """Formulaire local, à adresse secrète et à usage unique, pour une clé qui n'a pas de bouton « Autoriser »."""

    def __init__(self, fournisseur="gemini"):
        self.fini, self.resultat, self.erreur = threading.Event(), None, None
        jeton, saisie = secrets.token_urlsafe(24), self

        class Page(http.server.BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def _rendre(self, code, corps):
                self.send_response(code)
                for k, v in (("Content-Type", "text/html; charset=utf-8"), ("Cache-Control", "no-store"), ("Referrer-Policy", "no-referrer"), ("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'")):
                    self.send_header(k, v)
                self.end_headers()
                self.wfile.write(corps.encode())

            def _permis(self):
                port = self.server.server_address[1]
                hote = self.headers.get("Host") in (f"127.0.0.1:{port}", f"localhost:{port}")
                return hote and secrets.compare_digest(self.path.encode(), f"/{jeton}".encode())

            def do_GET(self):
                self._rendre(200, FORMULAIRE.replace("{note}", "")) if self._permis() else self.send_error(404)

            def do_POST(self):
                if not self._permis():
                    self.send_error(404)
                    return
                recu = self.rfile.read(min(int(self.headers.get("Content-Length") or 0), 4096)).decode("utf8", "replace")
                cle = (urllib.parse.parse_qs(recu).get("cle") or [""])[0].strip()
                try:
                    lu = _essayer(fournisseur, cle)
                    enregistrer(cle, fournisseur)
                except Erreur as e:  # la page reste ouverte : la personne corrige
                    self._rendre(400, FORMULAIRE.replace("{note}", f'<p role="alert" style="color:#b3261e">{html.escape(str(e))}</p>'))
                    return
                self._rendre(200, PAGE.format(titre="Clé enregistrée", texte="Vous pouvez fermer cette page et revenir à votre IA."))
                saisie.resultat = {"connecte": True, "service": fournisseur, "fichier_cle": str(fichier_cle()), **lu}
                saisie.fini.set()

        self.serveur = http.server.HTTPServer(("127.0.0.1", 0), Page)
        self.lien = f"http://127.0.0.1:{self.serveur.server_address[1]}/{jeton}"

    def _terminer(self, resultat=None, erreur=None):
        self.resultat, self.erreur = resultat, erreur
        self.fini.set()

    demarrer, attendre = Connexion.demarrer, Connexion.attendre


def connecter(limite=5, expiration="90-days", navigateur=True, delai=600, afficher=print, fournisseur="openrouter"):
    """Connexion interactive depuis un terminal."""
    if fournisseur == "gemini":
        if not navigateur:
            return saisir("gemini")
        page = Saisie("gemini").demarrer(delai)
        afficher(f"Coller la clé Gemini dans la page qui s'ouvre sur cet ordinateur. Si rien ne s'ouvre : {page.lien}")
        with contextlib.suppress(Exception):
            webbrowser.open(page.lien)
        return page.attendre()
    if not navigateur:
        verificateur, defi = _pkce()
        afficher("1. Ouvrir ce lien dans un navigateur (sur n'importe quel appareil) et cliquer « Autoriser » :")
        afficher(_lien(defi, limite, expiration))
        code = getpass.getpass("2. Saisir ici le code affiché par OpenRouter (masqué, valable 10 min) : ")
        if not code.strip():
            raise Erreur("Aucun code saisi.")
        return _echanger(code, verificateur)
    connexion = Connexion(limite, expiration).demarrer(delai)
    afficher("Connexion à OpenRouter : se connecter puis cliquer « Autoriser » dans le navigateur.")
    afficher(f"Si rien ne s'ouvre, ouvrir ce lien : {connexion.lien}")
    with contextlib.suppress(Exception):
        webbrowser.open(connexion.lien)
    return connexion.attendre()


def saisir(fournisseur="openrouter"):
    """Saisie masquée : la clé ne s'affiche pas et ne passe par aucune conversation."""
    cle = getpass.getpass("Clé OpenRouter (masquée, commence par sk-or-) : " if fournisseur == "openrouter" else "Clé Gemini (masquée) : ")
    infos_cle = _essayer(fournisseur, cle.strip())  # refuse une clé invalide avant de l'enregistrer
    enregistrer(cle, fournisseur)
    return {"connecte": True, "fichier_cle": str(fichier_cle()), **infos_cle}
