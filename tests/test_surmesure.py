"""Styles écrits pour un film, et clé Gemini directe : tests sans rendu vidéo, sans vraie clé et sans dépense."""
import base64
import json
import os
import pathlib
import re
import shutil
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from unittest import mock

RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE))

from moteur import films, styles, surmesure  # noqa: E402
from moteur.commun import Erreur, ecrire_json  # noqa: E402
from serveur_mcp import enligne, serveur  # noqa: E402
from studio import connexion, fournisseur, gemini, realisation  # noqa: E402

CLE = "cle-gemini-de-test-0123456789"


class Temporaire(unittest.TestCase):
    def setUp(self):
        self.dossier = pathlib.Path(tempfile.mkdtemp(prefix="imprvd-"))
        self.addCleanup(shutil.rmtree, self.dossier, True)

    def reecrire(self, *paires):
        fichier = self.dossier / "style.js"
        code = fichier.read_text(encoding="utf8")
        for avant, apres in paires:
            self.assertIn(avant, code)
            code = code.replace(avant, apres, 1)
        fichier.write_text(code, encoding="utf8")


class StyleSurMesure(Temporaire):
    def test_exemple_livre_complet(self):
        for f in (RACINE / "exemples" / "style-sur-mesure").iterdir():
            shutil.copy(f, self.dossier)
        texte = (self.dossier / "film.txt").read_text(encoding="utf8")
        res = styles.creer(self.dossier, texte, None)
        self.assertEqual((res["style_sur_mesure"], [s["modele"] for s in res["scenes"]]), ("Le bordereau", ["accroche", "chiffre", "etapes", "fin"]))
        self.assertTrue(pathlib.Path(res["image"]).is_file())
        with self.assertRaisesRegex(Erreur, "dessin « camion » introuvable"):
            styles.creer(self.dossier, texte.replace("dessin: trajet", "dessin: camion"), None)

    def test_copie_de_chaque_style_valable(self):
        """Un style du projet copié dans un film reste valable : les adresses d'import sont réécrites."""
        for ident in [s["id"] for s in styles.catalogue()["styles"]][::4] + [s["id"] for s in films.catalogue()["styles"]][::3] + ["vierge-filme"]:
            with self.subTest(ident):
                surmesure.copier(self.dossier, ident, remplacer=True)
                f = surmesure.fiche(self.dossier, exiger=True)
                self.assertTrue(ident == "vierge-filme" or f["id"] == ident)
        self.assertTrue((self.dossier / "style.precedent.js").is_file())
        with self.assertRaisesRegex(Erreur, "existe déjà"):
            surmesure.copier(self.dossier, "vierge")

    def test_fautes_expliquees_et_imports_bornes(self):
        surmesure.copier(self.dossier, "vierge")
        depart = (self.dossier / "style.js").read_text(encoding="utf8")
        self.reecrire(("export default {", "export default { "), ("ambiances:", "ambiance:"))
        with self.assertRaisesRegex(Erreur, "ambiance"):
            surmesure.fiche(self.dossier, exiger=True)
        for interdit in ("node:fs", "../../secret.js", "https://exemple.test/x.js", "imprvd/../../studio/connexion.py"):
            (self.dossier / "style.js").write_text(f"import x from '{interdit}';\n{depart}", encoding="utf8")
            with self.subTest(interdit), self.assertRaises(Erreur):
                surmesure.fiche(self.dossier, exiger=True)

    def test_sans_style_js_rien_ne_change(self):
        film = "style: affiche-suisse\naccroche: Bonjour"
        self.assertEqual(surmesure.traduire(self.dossier, film), film)
        with self.assertRaisesRegex(Erreur, "styles copier"):
            surmesure.traduire(self.dossier, "style: sur-mesure\naccroche: Bonjour")

    def test_connecteur_local_copie_puis_recoit_le_code(self):
        appeler = lambda **a: json.loads(serveur.traiter({"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {
            "name": "style_sur_mesure", "arguments": {"dossier": str(self.dossier), **a}}})["result"]["content"][0]["text"])
        recu = appeler(depuis="papier-dechire")
        self.assertIn("imprvd/styles/", recu["code"])
        self.assertIn("suite", appeler(code=re.sub(r"nom: '[^']*'", "nom: 'À nous'", recu["code"], count=1)))
        self.assertEqual(surmesure.fiche(self.dossier)["nom"], "À nous")
        guide = serveur.traiter({"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": "guide", "arguments": {"sujet": "style"}}})
        self.assertIn("dessins", guide["result"]["content"][0]["text"])

    def test_jamais_en_ligne(self):
        """Un style est du code : le connecteur public ne le propose pas et refuse d'en recevoir un."""
        self.assertNotIn("style_sur_mesure", enligne.PERMIS)
        self.assertNotIn(".js", enligne.RECUS)


class FauxGemini(BaseHTTPRequestHandler):
    appels, reponse = [], None

    def log_message(self, *a):
        pass

    def repondre(self, corps, code=200):
        octets = corps if isinstance(corps, bytes) else json.dumps(corps).encode()
        self.send_response(code)
        self.send_header("Content-Length", str(len(octets)))
        self.end_headers()
        self.wfile.write(octets)

    def do_GET(self):
        self.appels.append(("GET", self.path, self.headers.get("x-goog-api-key")))
        if self.path.startswith("/v1beta/models"):
            juste = self.headers.get("x-goog-api-key") == CLE
            self.repondre({"models": [{"name": "models/gemini-3.8-flash"}]} if juste else {"error": {"message": "API key not valid."}}, 200 if juste else 400)
        elif ":download" in self.path:
            self.repondre(b"MP4")
        else:
            etats = sum(1 for a in self.appels if a[1] == self.path)
            self.repondre({"state": "PROCESSING" if etats < 2 else "ACTIVE"})

    def do_POST(self):
        corps = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self.appels.append(("POST", self.path, corps))
        genre = corps["response_format"]["type"]
        bloc = {"image": {"type": "image", "mime_type": "image/jpeg", "data": base64.b64encode(b"JPG").decode()},
                "video": {"type": "video", "mime_type": "video/mp4", "uri": "https://generativelanguage.googleapis.com/v1beta/files/abc-1:download?alt=media"},
                "text": {"type": "text", "text": '{"titre": "Essai"}'}}[genre]
        self.repondre(FauxGemini.reponse or {"status": "completed", "steps": [{"type": "thought"}, {"type": "model_output", "content": [bloc]}]})


class Gemini(Temporaire):
    def setUp(self):
        super().setUp()
        FauxGemini.appels, FauxGemini.reponse = [], None
        serveur_ = ThreadingHTTPServer(("127.0.0.1", 0), FauxGemini)
        threading.Thread(target=serveur_.serve_forever, daemon=True).start()
        self.addCleanup(serveur_.server_close)
        self.addCleanup(serveur_.shutdown)
        self.base = f"http://127.0.0.1:{serveur_.server_port}/v1beta"
        ouvert = dict.fromkeys(("OPENROUTER_API_KEY", "GEMINI_API_KEY", "STUDIO_FOURNISSEUR"), "")
        for rustine in (mock.patch.object(gemini, "BASE", self.base),
                        mock.patch.dict("os.environ", {"XDG_CONFIG_HOME": str(self.dossier / "config"), "APPDATA": str(self.dossier / "config"), **ouvert})):
            rustine.start()
            self.addCleanup(rustine.stop)
        self.client = gemini.Client(CLE, attente=0)
        self.projet({"genre": "spot_immobilier", "plans": [{"image": "a plot of land", "duree": 3, "texte_ecran": "Douala"}]})

    def projet(self, donnees):
        ecrire_json(self.dossier / "studio.json", donnees)

    def produire(self, quoi, **options):
        return realisation.produire(self.dossier, quoi, self.client, fournisseur.reglages(self.dossier), suivi=lambda m: None, **options)

    def payants(self):
        return [a for a in FauxGemini.appels if a[0] == "POST"]

    def test_devis_puis_generation_sans_repayer(self):
        devis = self.produire(["images", "videos"])["devis"]
        self.assertEqual((devis["service"], devis["elements_au_cout_inconnu"]), ("Gemini", 0))
        self.assertAlmostEqual(devis["total_connu_usd"], 0.0336 + 3 * 0.0696, 2)
        with self.assertRaisesRegex(Erreur, "supérieur au budget"):
            self.produire(["images", "videos"], confirmer=True, budget=0.1)
        self.assertFalse(self.payants())
        self.produire(["images", "videos"], confirmer=True, budget=1)
        self.assertEqual((self.dossier / "studio" / "plan01.jpg").read_bytes(), b"JPG")
        self.assertEqual((self.dossier / "studio" / "plan01.mp4").read_bytes(), b"MP4")
        image, video = (a[2] for a in self.payants())
        self.assertEqual((image["response_format"]["type"], image["response_format"]["aspect_ratio"]), ("image", "9:16"))
        self.assertEqual((video["response_format"]["duration"], [b["type"] for b in video["input"]]), ("3s", ["image", "text"]))
        self.assertEqual(self.produire(["images", "videos"], confirmer=True)["message"], "Tout est déjà généré.")
        self.assertEqual(len(self.payants()), 2)

    def test_les_plans_generes_servent_dans_un_style_filme(self):
        (self.dossier / "studio").mkdir()
        for nom in ("plan01.png", "plan01.mp4", "plan02.jpg", "voix.mp3", "travaux.json"):
            (self.dossier / "studio" / nom).write_bytes(b"x")
        self.assertEqual({k: p.name for k, p in films.inventaire(self.dossier).items()}, {"plan01": "plan01.mp4", "plan02": "plan02.jpg"})

    def test_format_impossible_dit_avant_de_payer(self):
        self.projet({"format": "4:5", "plans": [{"image": "a plot of land"}]})
        with self.assertRaisesRegex(Erreur, "4:5"):
            self.produire(["videos"], confirmer=True)
        self.assertFalse(self.payants())

    def test_refus_explique(self):
        FauxGemini.reponse = {"status": "completed", "steps": [{"type": "model_output", "content": [{"type": "text", "text": "Je ne peux pas."}]}]}
        with self.assertRaisesRegex(Erreur, "Je ne peux pas"):
            self.produire(["images"], confirmer=True)

    def test_decoupage_structure(self):
        self.assertEqual(self.client.structurer("gemini-3.8-flash", "Consigne", "Brief", "x", {"type": "object"}), {"titre": "Essai"})

    def test_cle_jamais_envoyee_a_un_autre_hote(self):
        self.client._requete("GET", self.base.replace("127.0.0.1", "localhost") + "/files/x")
        self.assertIsNone(FauxGemini.appels[-1][2])

    def test_formulaire_local_garde_les_deux_cles(self):
        connexion.enregistrer("sk-or-v1-autre")
        page = connexion.Saisie("gemini").demarrer(delai=30)
        self.assertIn('type="password"', urllib.request.urlopen(page.lien, timeout=10).read().decode())
        envoyer = lambda lien, cle: urllib.request.urlopen(lien, urllib.parse.urlencode({"cle": cle}).encode(), timeout=10).read().decode()
        for lien, cle in ((page.lien.rsplit("/", 1)[0] + "/autre", CLE), (page.lien, "mauvaise-cle-mais-assez-longue")):
            with self.assertRaises(urllib.error.HTTPError):
                envoyer(lien, cle)
        self.assertIsNone(connexion.trouver_cle(None, "gemini")[0])
        self.assertIn("Clé enregistrée", envoyer(page.lien, CLE))
        self.assertNotIn(CLE, json.dumps(page.attendre()))
        self.assertEqual((connexion.trouver_cle(None, "gemini")[0], connexion.trouver_cle()[0]), (CLE, "sk-or-v1-autre"))
        if os.name != "nt":
            self.assertEqual(connexion.fichier_cle().stat().st_mode & 0o777, 0o600)
        connexion.oublier("openrouter")
        self.assertEqual(connexion.trouver_cle(None, "gemini")[0], CLE)
        client, _ = fournisseur.ouvrir(self.dossier)
        self.assertEqual(client.NOM, "Gemini")  # la seule clé présente choisit le service
        self.assertNotIn(CLE, json.dumps(connexion.etat(self.dossier)))

    def test_choix_du_service(self):
        self.assertEqual(fournisseur.ouvrir(self.dossier)[0].NOM, "OpenRouter")
        self.assertEqual(fournisseur.ouvrir(self.dossier, "gemini")[0].NOM, "Gemini")
        with self.assertRaisesRegex(Erreur, "inconnu"):
            fournisseur.ouvrir(self.dossier, "autre")


class Tarifs(unittest.TestCase):
    def test_noms_de_tarifs(self):
        for sku, attendu in (({"duration_seconds_with_audio": "0.1", "duration_seconds_with_audio_720p": "0.07"}, 0.07), ({"duration_seconds_without_audio_720p": "0.08", "duration_seconds": "1"}, 0.08),
                             ({"cents_per_video_output_second_720p": "7"}, 0.07), ({"cents_per_second_output": "5"}, 0.05), ({"tokens": "3"}, None)):
            self.assertEqual(realisation._tarif_seconde(sku, "720p"), attendu)


if __name__ == "__main__":
    unittest.main()
