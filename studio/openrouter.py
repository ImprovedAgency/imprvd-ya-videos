"""Client OpenRouter minimal (bibliothèque standard) : texte structuré, images, vidéos, voix.

La clé vient de la variable OPENROUTER_API_KEY ou d'un fichier .env. Elle n'est jamais affichée,
et n'est envoyée qu'à l'hôte de l'API (jamais vers les liens de téléchargement).
"""
import base64
import json
import mimetypes
import os
import pathlib
import time
import urllib.error
import urllib.parse
import urllib.request

from moteur.commun import RACINE, Erreur

BASE = "https://openrouter.ai/api/v1"
DEFAUTS = {
    "OPENROUTER_MODELE_TEXTE": "~google/gemini-flash-latest",
    "OPENROUTER_MODELE_IMAGE": "bytedance-seed/seedream-4.5",
    "OPENROUTER_MODELE_VIDEO": "google/veo-3.1-fast",
    "OPENROUTER_MODELE_VOIX": "",
    "OPENROUTER_VOIX": "",
}


def reglages(dossier=None):
    valeurs = dict(DEFAUTS)
    fichiers = [RACINE / ".env"] + ([pathlib.Path(dossier) / ".env"] if dossier else [])
    for fichier in fichiers:
        if fichier.is_file():
            for ligne in fichier.read_text(encoding="utf-8-sig").splitlines():
                nom, signe, valeur = ligne.strip().partition("=")
                if signe and nom.startswith("OPENROUTER_"):
                    valeurs[nom.strip()] = valeur.strip().strip("\"'")
    valeurs.update({k: v for k, v in os.environ.items() if k.startswith("OPENROUTER_") and v})
    from .connexion import trouver_cle
    valeurs["OPENROUTER_API_KEY"] = trouver_cle(dossier)[0] or ""
    return valeurs


def en_data_url(chemin):
    chemin = pathlib.Path(chemin)
    type_mime = mimetypes.guess_type(chemin.name)[0] or "image/png"
    return f"data:{type_mime};base64,{base64.b64encode(chemin.read_bytes()).decode()}"


class Client:
    def __init__(self, cle=None, base=None, attente=10.0):
        self.cle = cle
        # l'adresse n'est modifiable que par le code (tests) : aucun fichier de projet ne peut détourner la clé
        self.base = (base or BASE).rstrip("/")
        self.attente = attente

    def _requete(self, methode, url, corps=None, brut=False):
        url = urllib.parse.urljoin(self.base + "/", url) if "://" not in url else url
        interne = urllib.parse.urlsplit(url).netloc == urllib.parse.urlsplit(self.base).netloc
        donnees = json.dumps(corps).encode() if corps is not None else None
        requete = urllib.request.Request(url, data=donnees, method=methode)
        requete.add_header("User-Agent", "generic-client/1.0")
        if corps is not None:
            requete.add_header("Content-Type", "application/json")
        if self.cle and interne:
            requete.add_unredirected_header("Authorization", f"Bearer {self.cle}")
        try:
            with urllib.request.urlopen(requete, timeout=600) as reponse:
                contenu = reponse.read()
        except urllib.error.HTTPError as e:
            detail = e.read().decode("utf8", "replace")
            try:
                detail = json.loads(detail)["error"]["message"]
            except Exception:
                detail = detail[:600]
            raise Erreur(f"OpenRouter a répondu {e.code} : {detail}") from None
        except urllib.error.URLError as e:
            raise Erreur(f"Connexion à OpenRouter impossible : {e.reason}") from None
        return contenu if brut else json.loads(contenu)

    def exiger_cle(self):
        if not self.cle:
            raise Erreur("Aucune clé OpenRouter. Lance « python imprvd.py cle connecter » (ou l'outil connecter_openrouter) : "
                         "la personne clique « Autoriser » sur OpenRouter et la clé arrive sur l'ordinateur. "
                         "Ne jamais demander ni coller la clé dans une conversation.")

    # ---- catalogues (publics)
    def modeles(self, genre):
        chemins = {"texte": "models", "image": "images/models", "video": "videos/models", "voix": "audio/speech/models"}
        return self._requete("GET", chemins[genre]).get("data", [])

    def tarifs_image(self, modele):
        return self._requete("GET", f"images/models/{modele}/endpoints").get("endpoints", [])

    # ---- générations (payantes)
    def structurer(self, modele, consigne, demande, nom, schema, images=()):
        self.exiger_cle()
        contenu = [{"type": "text", "text": demande}] + [{"type": "image_url", "image_url": {"url": en_data_url(i)}} for i in images]
        reponse = self._requete("POST", "chat/completions", {
            "model": modele,
            "messages": [{"role": "system", "content": consigne}, {"role": "user", "content": contenu}],
            "response_format": {"type": "json_schema", "json_schema": {"name": nom, "strict": True, "schema": schema}},
            "provider": {"require_parameters": True},
        })
        try:
            return json.loads(reponse["choices"][0]["message"]["content"])
        except (KeyError, IndexError, TypeError, json.JSONDecodeError):
            raise Erreur("Le modèle n'a pas renvoyé le JSON attendu. Réessaie ou change OPENROUTER_MODELE_TEXTE.") from None

    def image(self, modele, prompt, sortie, format_image="9:16", references=()):
        self.exiger_cle()
        corps = {"model": modele, "prompt": prompt, "aspect_ratio": format_image}
        if references:
            corps["input_references"] = [{"type": "image_url", "image_url": {"url": en_data_url(r)}} for r in references]
        element = self._requete("POST", "images", corps)["data"][0]
        if element.get("b64_json"):
            octets = base64.b64decode(element["b64_json"])
        else:
            octets = self._requete("GET", element["url"], brut=True)
        extension = {"image/jpeg": ".jpg", "image/webp": ".webp"}.get(element.get("media_type"), ".png")
        sortie = pathlib.Path(sortie).with_suffix(extension)
        sortie.write_bytes(octets)
        return sortie

    def lancer_video(self, modele, prompt, duree, format_video="9:16", premiere_image=None, son=False, resolution="720p"):
        self.exiger_cle()
        corps = {"model": modele, "prompt": prompt, "duration": int(duree), "aspect_ratio": format_video,
                 "resolution": resolution, "generate_audio": bool(son)}
        if premiere_image:
            corps["frame_images"] = [{"type": "image_url", "image_url": {"url": en_data_url(premiere_image)}, "frame_type": "first_frame"}]
        return self._requete("POST", "videos", corps)["id"]

    def attendre_video(self, travail, sortie, delai_max=1800, suivi=print):
        self.exiger_cle()
        fin = time.monotonic() + delai_max
        while True:
            etat = self._requete("GET", f"videos/{urllib.parse.quote(travail)}")
            if etat["status"] == "completed":
                break
            if etat["status"] in ("failed", "cancelled", "expired"):
                raise EchecVideo(f"Génération vidéo {etat['status']} : {etat.get('error', 'sans détail')}")
            if time.monotonic() > fin:
                raise Erreur(f"Toujours en cours après {delai_max // 60} min. Relance la même commande : le travail {travail} sera repris sans repayer.")
            suivi(f"  vidéo en cours ({etat['status']})...")
            time.sleep(self.attente)
        octets = self._requete("GET", f"videos/{urllib.parse.quote(travail)}/content?index=0", brut=True)
        pathlib.Path(sortie).write_bytes(octets)
        return pathlib.Path(sortie), (etat.get("usage") or {}).get("cost")

    def voix(self, modele, voix, texte, sortie):
        self.exiger_cle()
        corps = {"model": modele, "input": texte, "response_format": "mp3"}
        if voix:
            corps["voice"] = voix
        pathlib.Path(sortie).write_bytes(self._requete("POST", "audio/speech", corps, brut=True))
        return pathlib.Path(sortie)


class EchecVideo(Erreur):
    """Travail terminé sans vidéo : on peut en relancer un nouveau."""
