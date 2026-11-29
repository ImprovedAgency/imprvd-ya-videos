"""Connexion à OpenRouter sans jamais coller la clé dans une conversation.

Trois façons, de la plus simple à la plus manuelle :
1. connecter() : la personne se connecte sur openrouter.ai et clique « Autoriser » (OAuth PKCE). La clé est créée
   pour cet ordinateur, avec le plafond de dépense choisi, et arrive directement dans le fichier de clé.
2. connecter(navigateur=False) : sans navigateur sur cette machine (SSH, conteneur) ; la page OpenRouter affiche
   un code à usage unique, valable 10 minutes et inutilisable sans cet ordinateur, à saisir dans le terminal.
3. saisir() : saisie masquée de la clé dans le terminal.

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
NOM_VARIABLE = "OPENROUTER_API_KEY"
LIBELLE = "imprvd-ya-videos"


def fichier_cle():
    """Fichier de clé de la personne : hors du dépôt, donc jamais publié ni écrasé par une mise à jour."""
    if os.name == "nt":
        base = pathlib.Path(os.environ.get("APPDATA") or pathlib.Path.home() / "AppData" / "Roaming")
    else:
        base = pathlib.Path(os.environ.get("XDG_CONFIG_HOME") or pathlib.Path.home() / ".config")
    return base / "imprvd-ya-videos" / "cle.env"


def enregistrer(cle):
    cle = cle.strip()
    if not cle.startswith("sk-or-"):
        raise Erreur("Ce n'est pas une clé OpenRouter (elle commence par « sk-or- »).")
    fichier = fichier_cle()
    fichier.parent.mkdir(parents=True, exist_ok=True)
    temporaire = fichier.with_suffix(".tmp")
    descripteur = os.open(temporaire, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)  # lisible par la personne seule
    with os.fdopen(descripteur, "w", encoding="utf8") as flux:
        flux.write(f"{NOM_VARIABLE}={cle}\n")
    os.replace(temporaire, fichier)
    return fichier


def oublier():
    fichier = fichier_cle()
    existait = fichier.is_file()
    fichier.unlink(missing_ok=True)
    return {"cle_supprimee": existait, "fichier": str(fichier),
            "rappel": "La clé reste valable chez OpenRouter : la révoquer sur https://openrouter.ai/settings/keys si besoin."}


def _lire(chemin):
    if chemin.is_file():
        for ligne in chemin.read_text(encoding="utf-8-sig").splitlines():
            nom, signe, valeur = ligne.strip().partition("=")
            if signe and nom.strip() == NOM_VARIABLE and valeur.strip().strip("\"'"):
                return valeur.strip().strip("\"'")
    return None


def trouver_cle(dossier=None):
    """(clé, origine), dans l'ordre : variable d'environnement, .env du projet vidéo, .env de l'application, fichier de la personne."""
    if os.environ.get(NOM_VARIABLE):
        return os.environ[NOM_VARIABLE], "variable d'environnement"
    sources = [(RACINE / ".env", "application"), (fichier_cle(), "compte de la personne")]
    if dossier:
        sources.insert(0, (pathlib.Path(dossier) / ".env", "projet vidéo"))
    for chemin, origine in sources:
        cle = _lire(chemin)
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


def etat(dossier=None, verifier=True):
    cle, origine = trouver_cle(dossier)
    if not cle:
        return {"cle": "absente", "solution": "python imprvd.py cle connecter (ou l'outil MCP connecter_openrouter)"}
    resultat = {"cle": "présente", "origine": origine}
    if verifier:
        try:
            resultat.update(valide=True, **infos(cle))
        except Erreur as e:
            resultat.update(valide=False, erreur=str(e))
    return resultat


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


def connecter(limite=5, expiration="90-days", navigateur=True, delai=600, afficher=print):
    """Connexion interactive depuis un terminal."""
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


def saisir():
    """Saisie masquée : la clé ne s'affiche pas et ne passe par aucune conversation."""
    cle = getpass.getpass("Clé OpenRouter (masquée, commence par sk-or-) : ")
    infos_cle = infos(cle.strip())  # refuse une clé invalide avant de l'enregistrer
    enregistrer(cle)
    return {"connecte": True, "fichier_cle": str(fichier_cle()), **infos_cle}
