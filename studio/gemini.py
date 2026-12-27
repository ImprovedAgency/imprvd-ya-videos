"""Client Gemini direct (bibliothèque standard) : la même interface que openrouter.Client, avec une clé Google AI Studio.

Écrit d'après la documentation de l'API Interactions lue le 27 décembre 2026 (aistudio.google.com/docs). Veo n'y est plus servi depuis
octobre 2026 : les vidéos passent par Gemini Omni. La clé n'est jamais affichée et n'est envoyée qu'à l'hôte de l'API.
"""
import base64
import json
import mimetypes
import pathlib
import re
import time
import urllib.error
import urllib.parse
import urllib.request

from moteur.commun import Erreur

from .openrouter import EchecVideo

BASE = "https://generativelanguage.googleapis.com/v1beta"
RELEVE = "27/12/2026"
DEFAUTS = {"GEMINI_MODELE_TEXTE": "gemini-3.8-flash", "GEMINI_MODELE_IMAGE": "gemini-nano-banana-3", "GEMINI_MODELE_VIDEO": "gemini-omni-1.2-flash", "GEMINI_MODELE_VOIX": "", "GEMINI_VOIX": ""}
# Équivalents publiés par Google (page des tarifs, à la date de RELEVE) : une image en 1K, une seconde de vidéo.
IMAGES = {"gemini-nano-banana-3": 0.0336, "gemini-nano-banana-2.1": 0.0336, "gemini-3.1-flash-image": 0.067, "gemini-3.1-flash-lite-image": 0.0336, "gemini-3-pro-image": 0.134}
VIDEOS = {"gemini-omni-1.2-flash": {"360p": 0.0232, "720p": 0.0696, "1080p": 0.1043, "4k": 0.2086}}


def _image(chemin):
    chemin = pathlib.Path(chemin)
    return {"type": "image", "mime_type": mimetypes.guess_type(chemin.name)[0] or "image/png", "data": base64.b64encode(chemin.read_bytes()).decode()}


class Client:
    NOM, PREFIXE = "Gemini", "GEMINI"

    def __init__(self, cle=None, base=None, attente=10.0):
        self.cle = cle
        self.base = (base or BASE).rstrip("/")  # modifiable par le code seulement (tests) : aucun fichier de projet ne détourne la clé
        self.attente = attente

    def _requete(self, methode, url, corps=None, brut=False):
        url = f"{self.base}/{url}" if "://" not in url else url
        interne = urllib.parse.urlsplit(url).netloc == urllib.parse.urlsplit(self.base).netloc
        requete = urllib.request.Request(url, data=json.dumps(corps).encode() if corps is not None else None, method=methode)
        requete.add_header("User-Agent", "generic-client/1.0")
        if corps is not None:
            requete.add_header("Content-Type", "application/json")
        if self.cle and interne:
            requete.add_unredirected_header("x-goog-api-key", self.cle)
        try:
            with urllib.request.urlopen(requete, timeout=900) as reponse:
                contenu = reponse.read()
        except urllib.error.HTTPError as e:
            detail = e.read().decode("utf8", "replace")
            try:
                lu = json.loads(detail)
                detail = (lu[0] if isinstance(lu, list) else lu)["error"]["message"]
            except Exception:
                detail = detail[:600]
            aide = " Une clé toute neuve met parfois une minute à fonctionner." if e.code == 401 else ""
            raise Erreur(f"Gemini a répondu {e.code} : {detail}{aide}") from None
        except urllib.error.URLError as e:
            raise Erreur(f"Connexion à Gemini impossible : {e.reason}") from None
        return contenu if brut else json.loads(contenu)

    def exiger_cle(self):
        if not self.cle:
            raise Erreur("Aucune clé Gemini. Lance « python imprvd.py cle connecter --fournisseur gemini » (ou l'outil connecter_gemini) : "
                         "la personne colle sa clé dans une page ouverte sur son ordinateur. Ne jamais demander ni coller la clé dans une conversation.")

    def verifier(self):
        """Lit la liste des modèles : ne coûte rien, refuse une clé invalide."""
        self.exiger_cle()
        self._requete("GET", "models?pageSize=1")

    # ---- catalogue et tarifs (relevés à la main : l'API ne les publie pas)
    def modeles(self, genre):
        if genre == "image":
            return [{"id": m} for m in IMAGES]
        if genre == "video":
            return [{"id": m, "supported_durations": list(range(3, 16)), "supported_aspect_ratios": ["9:16", "16:9"],
                     "pricing_skus": {f"duration_seconds_with_audio_{r}": p for r, p in prix.items()}} for m, prix in VIDEOS.items()]
        if genre == "texte":
            self.exiger_cle()
            return [{"id": m["name"].removeprefix("models/")} for m in self._requete("GET", "models?pageSize=200").get("models", [])]
        return []

    def tarifs_image(self, modele):
        return [{"pricing": [{"billable": "output_image", "unit": "image", "cost_usd": IMAGES[modele]}]}] if modele in IMAGES else []

    # ---- générations (payantes)
    def _demander(self, modele, entree, forme, **reste):
        self.exiger_cle()
        reponse = self._requete("POST", "interactions", {"model": modele, "input": entree, "response_format": forme, **reste})
        blocs = [b for etape in reponse.get("steps") or [] if etape.get("type") == "model_output" for b in etape.get("content") or []]
        trouve = next((b for b in blocs if b.get("type") == forme["type"]), None)
        if not trouve:
            dit = " ".join(b["text"] for b in blocs if b.get("type") == "text" and b.get("text"))[:400]
            raise EchecVideo(f"Gemini n'a rien généré ({reponse.get('status', 'sans statut')}) : {dit or 'demande peut-être refusée par ses règles. Reformuler le plan.'}")
        return trouve

    def structurer(self, modele, consigne, demande, nom, schema, images=()):
        entree = [{"type": "text", "text": f"{consigne}\n\n{demande}"}, *(_image(i) for i in images)]
        try:
            return json.loads(self._demander(modele, entree, {"type": "text", "mime_type": "application/json", "schema": schema})["text"])
        except (KeyError, json.JSONDecodeError):
            raise Erreur("Gemini n'a pas renvoyé le JSON attendu. Réessaie ou change GEMINI_MODELE_TEXTE.") from None

    def image(self, modele, prompt, sortie, format_image="9:16", references=()):
        bloc = self._demander(modele, [{"type": "text", "text": prompt}, *(_image(r) for r in references)], {"type": "image", "aspect_ratio": format_image, "image_size": "1K"})
        sortie = pathlib.Path(sortie).with_suffix({"image/jpeg": ".jpg", "image/webp": ".webp"}.get(bloc.get("mime_type"), ".png"))
        sortie.write_bytes(base64.b64decode(bloc["data"]))
        return sortie

    def lancer_video(self, modele, prompt, duree, format_video="9:16", premiere_image=None, son=False, resolution="720p"):
        """Renvoie le nom du fichier que Google prépare. Omni ajoute toujours une piste sonore ; le montage ne la garde pas."""
        entree = [*([_image(premiere_image)] if premiere_image else []), {"type": "text", "text": prompt}]
        bloc = self._demander(modele, entree, {"type": "video", "aspect_ratio": format_video, "duration": f"{int(duree)}s", "resolution": resolution, "delivery": "uri"})
        fichier = re.search(r"files/([\w-]+)", bloc.get("uri") or "")
        if not fichier:
            raise EchecVideo("Gemini a répondu sans adresse de vidéo.")
        return fichier.group(1)

    def attendre_video(self, travail, sortie, delai_max=1800, suivi=print):
        self.exiger_cle()
        fin = time.monotonic() + delai_max
        while True:
            etat = self._requete("GET", f"files/{urllib.parse.quote(travail)}").get("state")
            if etat == "ACTIVE":
                break
            if etat == "FAILED":
                raise EchecVideo("Génération vidéo refusée ou échouée chez Google.")
            if time.monotonic() > fin:
                raise Erreur(f"Toujours en cours après {delai_max // 60} min. Relance la même commande : le travail {travail} sera repris sans repayer.")
            suivi(f"  vidéo en préparation ({etat})...")
            time.sleep(self.attente)
        pathlib.Path(sortie).write_bytes(self._requete("GET", f"files/{urllib.parse.quote(travail)}:download?alt=media", brut=True))
        return pathlib.Path(sortie), None

    def voix(self, modele, voix, texte, sortie):
        raise Erreur("La voix off n'est pas branchée sur la clé Gemini. Enregistrer la voix de la personne (le mieux), ou passer par OpenRouter.")
