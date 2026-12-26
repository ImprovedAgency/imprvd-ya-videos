"""Films filmés, faits vérifiés et connecteur en ligne : tests rapides, sans rendu vidéo ni téléchargement."""
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request

RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE))

from moteur import brief, films, styles  # noqa: E402
from moteur.commun import Erreur, ecrire_json  # noqa: E402
from serveur_mcp import enligne, serveur  # noqa: E402

JETON = "jeton-de-test-0123456789abcdef"


class Temporaire(unittest.TestCase):
    def setUp(self):
        self.dossier = pathlib.Path(tempfile.mkdtemp(prefix="imprvd-"))
        self.addCleanup(shutil.rmtree, self.dossier, True)

    def images(self, *noms):
        from PIL import Image
        (self.dossier / "images").mkdir(exist_ok=True)
        for i, n in enumerate(noms):
            Image.effect_mandelbrot((720, 900), (-2 + i * 0.1, -1.2, 1, 1.2), 40).convert("RGB").save(self.dossier / "images" / f"{n}.jpg")


class Faits(unittest.TestCase):
    def absents(self, scene, faits):
        return [p["inconnu"] for p in brief.a_confirmer({"scenes": [scene]}, faits)]

    def test_un_prix_invente_est_demande(self):
        points = brief.a_confirmer({"scenes": [{"modele": "prix", "billets": [{"nom": "Atelier", "prix": "15 000", "unite": "F"}]}]}, "un atelier pour enfants")
        self.assertEqual([p["question"] for p in points], ["Quel est le prix exact ?"])

    def test_nombres_en_lettres_ou_en_chiffres(self):
        scene = {"modele": "texte", "texte": "25 000 F"}
        self.assertEqual(self.absents(scene, "vingt-cinq mille francs"), [])
        self.assertEqual(self.absents(scene, "25000 francs"), [])
        self.assertEqual(self.absents(scene, "25.000 francs"), [])
        self.assertEqual(self.absents(scene, "25 euros"), ["25 000"])
        self.assertEqual(self.absents(scene, "25 000 euros"), ["f"], "la monnaie aussi se demande")
        self.assertEqual(self.absents({"modele": "chiffre", "valeur": "15 000", "unite": "F"}, "15 000 FCFA"), [])
        self.assertEqual(self.absents({"modele": "chiffre", "valeur": "4", "unite": "fournées"}, "4 fournées"), [])
        self.assertIn("297", brief.nombres("deux cent quatre-vingt-dix-sept"))
        self.assertEqual(self.absents({"modele": "texte", "texte": "15 ans"}, "15 000 francs"), ["15"])

    def test_dates_liens_numeros_noms_et_citations(self):
        self.assertEqual(self.absents({"modele": "texte", "texte": "Dès janvier"}, "bientôt"), ["janvier"])
        self.assertEqual(self.absents({"modele": "fin", "contact": "exemple.com"}, "mon site"), ["exemple.com"])
        self.assertEqual(self.absents({"modele": "fin", "contact": "https://www.exemple.com/a"}, "www.exemple.com/a"), [])
        self.assertEqual(self.absents({"modele": "fin", "contact": "+237 6 00 11 22 33"}, "600112233"), ["+237 6 00 11 22 33"])
        self.assertEqual(self.absents({"modele": "fin", "contact": "6 00 11 22 33"}, "appelez le 600112233"), [])
        self.assertEqual(self.absents({"modele": "lieu", "nom": "Salle Horizon"}, "la salle horizon"), [])
        self.assertEqual(self.absents({"modele": "lieu", "nom": "Salle Horizon"}, "notre salle"), ["Horizon"])
        self.assertEqual(self.absents({"modele": "citation", "texte": "Un travail parfait"}, "elle est contente"), ["Un travail parfait"])
        self.assertEqual(self.absents({"modele": "citation", "texte": "Un travail *parfait*"}, "elle dit : un travail parfait !"), [])

    def test_une_phrase_ordinaire_passe(self):
        self.assertEqual(self.absents({"modele": "accroche", "texte": "Du feu. Du grain. *Du temps.*"}, ""), [])
        self.assertEqual(self.absents({"modele": "accroche", "bandes": ["Votre enfant", "aime dessiner ?"]}, ""), [])

    def test_questions_quatre_au_plus_et_rien_si_tout_est_dit(self):
        r = brief.questions({})
        self.assertEqual((len(r["questions"]), r["questions"][0]["champ"], r["encore"]), (4, "sujet", 2))
        self.assertEqual(brief.questions({k: "x" for k in ("sujet", "objectif", "public", "style", "marque", "contact")})["questions"], [])


class Catalogue(unittest.TestCase):
    def test_chaque_style_est_complet_et_son_exemple_est_valable(self):
        c = films.catalogue()
        self.assertEqual(len(c["styles"]), 6)
        for s in c["styles"]:
            with self.subTest(s["id"]):
                self.assertGreaterEqual(len(s["ambiances"]), 3)
                for champ in ("phrase", "pour", "eviter", "musique", "besoins", "bpm"):
                    self.assertTrue(s[champ])
                self.assertIn(s["id"], films.CONTROLES)
                self.assertTrue(set(s["modeles"]) <= set(c["modeles"]))
                self.assertTrue((RACINE / "skills" / f"style-{s['id']}" / "SKILL.md").is_file())
                self.assertTrue((RACINE / "motion" / "films" / f"{s['id']}.js").is_file())
                film = films.lire_texte(films.exemple_texte(s["id"]))
                self.assertEqual(film["style"], s["id"])
                self.assertEqual(films._controler(s, film["scenes"], film["medias"], None), [])
                self.assertEqual(brief.a_confirmer(film, film["faits"], [film["marque"]]), [])
                self.assertIsNone(films.medias_manquants(s, film["medias"], film.get("rush")))

    def test_l_atelier_web_lit_les_films_comme_python(self):
        textes = [films.exemple_texte(s["id"]) for s in films.catalogue()["styles"]]
        textes.append("style: F3\nmedia: rushes/a.b.mp4 | c = d.mp4\nmarque: Un\nmarque: Deux | contact = x.example\n# note\npersonnage: Lina | Médecin | 3 | media = c | gel = 2.8\ninconnu: rien\nfaits: a\nfaits: b")
        code = ("import {lire} from './motion/atelier/recette-film.js'; import fs from 'node:fs'; const c=JSON.parse(fs.readFileSync('motion/films/catalogue.json','utf8'));"
                "console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map((t)=>lire(c,t))))")
        r = subprocess.run(["node", "--input-type=module", "-e", code], input=json.dumps(textes), capture_output=True, text=True, encoding="utf8", cwd=RACINE)
        self.assertEqual(r.returncode, 0, r.stderr)
        for texte, web in zip(textes, json.loads(r.stdout)):
            with self.subTest(texte[:30]):
                self.assertEqual(web, films.lire_texte(texte))

    def test_l_atelier_a_tous_ses_elements(self):
        page, code = ((RACINE / f).read_text(encoding="utf8") for f in ("docs/index.html", "motion/atelier/page.js"))
        voulus, presents = set(re.findall(r"\$\('([\w-]+)'\)", code)), set(re.findall(r'\bid="([\w-]+)"', page))
        self.assertEqual(voulus - presents, set())
        for s in films.catalogue()["styles"] + styles.catalogue()["styles"]:
            for ext in ("jpg", "mp4"):
                self.assertTrue((RACINE / "docs" / "galerie" / f"{s['id']}.{ext}").is_file(), s["id"])

    def test_documents_et_paquets_a_jour(self):
        r = subprocess.run([sys.executable, str(RACINE / "scripts" / "documenter.py"), "--verifier"], capture_output=True, text=True, encoding="utf8")
        self.assertEqual(r.returncode, 0, r.stderr)
        sys.path.insert(0, str(RACINE / "scripts"))
        import empaqueter
        m = empaqueter.manifeste()
        self.assertEqual({m["version"]}, {json.loads((RACINE / f).read_text(encoding="utf8"))["version"] for f in ("plugin.json", "gemini-extension.json", ".claude-plugin/plugin.json")})
        noms = {r for _, r in empaqueter.fichiers()}
        self.assertTrue({"llms.txt", "scripts/rendre-film.mjs", "motion/films/catalogue.json", "serveur_mcp/serveur.py"} <= noms)
        self.assertFalse([n for n in noms if "node_modules" in n or n.endswith(".env")])

    def test_l_image_figee_est_celle_que_la_personne_choisit(self):
        fiche = {"n": 100, "ips": 15, "L": 1080, "H": 1920, "detoure": True}
        personne = {"modele": "personnage", "titre": "Lina", "media": "a"}
        film = {"style": "arret-heros", "format": "9:16", "marque": {"nom": "X"}, "scenes": [{**personne, "gel": 2.8}]}
        choisi = films._node({"film": film, "fiches": {"a": fiche}, "infos": True})["detourage"]["a"]
        seul = films._node({"film": {**film, "scenes": [personne]}, "fiches": {"a": fiche}, "infos": True})["detourage"]["a"]
        self.assertTrue(choisi[0][0] <= 2.8 <= choisi[0][1], choisi)
        self.assertLess(seul[0][1], 2)

    def test_l_apercu_decoupe_aussi_les_poses_figees(self):
        from unittest import mock
        from moteur import medias_film
        infos = {"detourage": {"rush": [[2.9, 3.1], [5.0, 8.0]]}}
        with mock.patch.object(medias_film, "detourer") as decoupe:
            films._detourer({"rush": {}}, infos, [1.0, 6.0])
            self.assertEqual(decoupe.call_args.args[1], [[2.9, 3.1], [6.0, 6.0]])
            films._detourer({"rush": {}}, infos)
            self.assertEqual(decoupe.call_args.args[1], [[2.9, 3.1], [5.0, 8.0]])

    def test_objets_annonces_et_dessines(self):
        source = (RACINE / "motion" / "films" / "papier.js").read_text(encoding="utf8")
        source = source[source.index("OBJETS"):]
        self.assertEqual([o for o in films.catalogue()["objets"] if not re.search(rf"^\s+{o}[:(]", source, re.M)], [])

    def test_choix_par_nom_ou_numero(self):
        self.assertEqual(films.trouver("F2")["id"], "pulsation-cinema")
        self.assertEqual(films.trouver("Arrêt héros")["id"], "arret-heros")
        self.assertIsNone(films.trouver("1"))
        self.assertIsNone(films.trouver(None))
        self.assertIn("F6.", styles.question())
        self.assertIn("12.", styles.question())


class Creation(Temporaire):
    FILM = "style: galerie-elegance\nmarque: Maison Alba\naccroche: On *respire* | media = a\nchiffre: 180 | m²\nfin: Visites | contact = maison-alba.example"

    def test_images_manquantes_puis_faits_manquants(self):
        self.images("a")
        r = films.creer(self.dossier, self.FILM, lambda _: None)
        self.assertEqual(r["etat"], "questions")
        self.assertIn("au moins 3", r["questions"][0])
        self.images("a", "b", "c")
        r = films.creer(self.dossier, self.FILM, lambda _: None)
        self.assertEqual((r["etat"], len(r["questions"])), ("questions", 2))
        self.assertFalse((self.dossier / "film.json").exists(), "rien n'est écrit tant qu'une information manque")

    def test_erreurs_claires(self):
        self.images("a", "b", "c")
        for film, attendu in (("style: galerie-elegance\nprix: Un, 5", "n'existe pas"), ("style: galerie-elegance\naccroche: Oui | media = z", "inconnu"),
                              ("style: galerie-elegance\nambiance: fluo\nfin: Oui", "Ambiance inconnue"), ("style: galerie-elegance\nchiffre: unite = m²", "il manque valeur")):
            with self.assertRaisesRegex(Erreur, attendu):
                films.creer(self.dossier, film, lambda _: None)

    def test_apercu_mixage_et_livraison(self):
        self.images("a", "b", "c")
        r = films.creer(self.dossier, self.FILM + "\nfaits: maison de 180 m², maison-alba.example", lambda _: None)
        self.assertTrue(pathlib.Path(r["image"]).is_file())
        self.assertEqual([s["modele"] for s in r["scenes"]], ["accroche", "chiffre", "fin"])
        film, _ = films.lire(self.dossier)
        infos = {"duree": 4.0, "scenes": [{"modele": "accroche", "debut": 0, "fin": 2}, {"modele": "fin", "debut": 2, "fin": 4}], "sons": [{"t": 0.2, "effet": "souffle", "gain": 0.4, "pan": 0}]}
        muet, sortie = self.dossier / "muet.mp4", self.dossier / "rendus" / "essai_v01.mp4"
        sortie.parent.mkdir()
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=s=270x480:d=4:r=30", "-pix_fmt", "yuv420p", str(muet)], check=True, stdin=subprocess.DEVNULL)
        films.mixer(film, infos, muet, sortie)
        from moteur.livraison import livrer
        rapport = livrer(self.dossier, couverture_a=1)
        self.assertTrue(rapport["pret"], rapport)

    def test_style_simple_refuse_aussi_l_invention(self):
        film = "style: affiche-suisse\naccroche: Dès 5 000 F\nfin: Commandez"
        r = styles.creer(self.dossier, film)
        self.assertEqual(r["etat"], "questions")
        self.assertFalse((self.dossier / "montage.json").exists())
        self.assertIn("image", styles.creer(self.dossier, film, "le menu est à 5000 francs"))


class Connecteur(Temporaire):
    def setUp(self):
        super().setUp()
        self.http = enligne.demarrer(JETON, self.dossier, 0, "127.0.0.1")
        threading.Thread(target=self.http.serve_forever, daemon=True).start()
        self.addCleanup(self.http.server_close)
        self.addCleanup(self.http.shutdown)
        self.base = f"http://127.0.0.1:{self.http.server_address[1]}"

    def requete(self, chemin, donnees=None, methode=None, **entetes):
        try:
            with urllib.request.urlopen(urllib.request.Request(self.base + chemin, data=donnees, method=methode, headers=entetes), timeout=60) as r:
                return r.status, r.read(), r.headers
        except urllib.error.HTTPError as e:
            return e.code, e.read(), e.headers

    def outil(self, nom, **arguments):
        corps = json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": nom, "arguments": arguments}}).encode()
        r = json.loads(self.requete(f"/{JETON}/mcp", corps, **{"Content-Type": "application/json"})[1])
        return r.get("result") or r

    def test_jeton_exige_et_outils_limites(self):
        self.assertEqual(self.requete("/mcp", b"{}")[0], 404)
        self.assertEqual(self.requete("/mauvais-jeton/mcp", b"{}")[0], 404)
        self.assertEqual(self.requete(f"/{JETON}/mcp")[0], 405)
        corps = json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/list"}).encode()
        for chemin, entetes in ((f"/{JETON}/mcp", {}), ("/mcp", {"Authorization": f"Bearer {JETON}"})):
            noms = {o["name"] for o in json.loads(self.requete(chemin, corps, **entetes)[1])["result"]["tools"]}
            self.assertEqual(noms, set(enligne.PERMIS))
        self.assertEqual(self.requete(f"/{JETON}/mcp", json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}).encode())[0], 202)
        self.assertIn("error", self.outil("produire_studio", dossier="a", accord_de_la_personne=True, budget_max_usd=5))
        with self.assertRaises(Erreur):
            enligne.demarrer("court", self.dossier, 0)

    def test_dossiers_et_chemins_enfermes(self):
        for nom in ("../x", "/etc", "A B", ""):
            self.assertTrue(self.outil("page_depot", dossier=nom)["isError"], nom)
        for chemin in ("/etc/passwd", "../../secret.jpg", "~/cle.png", "C:\\secret.jpg", "file:///etc/passwd"):
            r = self.outil("creer_film", dossier="essai", film=f"style: F6\nmedia: a = {chemin}\nfin: Oui", faits="")
            self.assertIn("Chemin refusé", r["content"][0]["text"], chemin)

    def test_depot_puis_telechargement(self):
        self.outil("page_depot", dossier="essai")
        self.images("photo")
        jpg = (self.dossier / "images" / "photo.jpg").read_bytes()
        code, corps, _ = self.requete(f"/{JETON}/films/essai/envoi/Ma%20Photo%C3%A9.jpg", jpg, "PUT")
        self.assertEqual((code, json.loads(corps)), (201, {"fichier": "images/ma-photoe.jpg"}))
        self.assertEqual(self.requete(f"/{JETON}/films/essai/envoi/x.mp4", b"#EXTM3U\n/etc/passwd\n", "PUT")[0], 415)
        self.assertEqual(self.requete(f"/{JETON}/films/essai/envoi/x.py", b"print()", "PUT")[0], 415)
        self.assertEqual(self.requete(f"/{JETON}/films/absent/envoi/x.jpg", jpg, "PUT")[0], 404)
        self.assertIn("images/ma-photoe.jpg", self.outil("medias", dossier="essai")["content"][0]["text"])
        livraison = self.dossier / "essai" / "livraison" / "v1"
        livraison.mkdir(parents=True)
        (livraison / "v1.mp4").write_bytes(bytes(range(200)))
        code, corps, entetes = self.requete(f"/{JETON}/films/essai/resultat/v1.mp4", Range="bytes=10-19")
        self.assertEqual((code, corps, entetes["Content-Range"]), (206, bytes(range(10, 20)), "bytes 10-19/200"))
        page = self.requete(f"/{JETON}/films/essai/")[1].decode()
        self.assertIn("resultat/v1.mp4", page)
        ecrire_json(self.dossier / "essai" / "film.json", {})
        for chemin in ("film.json", "..%2f..%2ffilm.json"):
            self.assertEqual(self.requete(f"/{JETON}/films/essai/resultat/{chemin}")[0], 404)

    def test_questions_et_exemple(self):
        texte = self.outil("questions", sujet="un café", style="F2")["content"][0]["text"]
        self.assertIn("au moins 3", texte)
        self.assertIn("style: pulsation-cinema", self.outil("exemple_film", style="F2")["content"][0]["text"])


class Travaux(unittest.TestCase):
    def test_travail_long_rendu_en_deux_fois(self):
        fini = threading.Event()
        ancien, serveur.ATTENTE = serveur.ATTENTE, 0.05
        self.addCleanup(setattr, serveur, "ATTENTE", ancien)
        r = serveur.patienter(lambda: fini.wait(5) and {"ok": True})
        self.assertEqual(r["etat"], "en cours")
        fini.set()
        serveur.ATTENTE = 5
        self.assertEqual(serveur.etat_travail(r["travail"]), {"ok": True})
        with self.assertRaises(Erreur):
            serveur.etat_travail("absent")

    def test_champ_oublie_ou_inconnu_explique(self):
        def appeler(**arguments):
            r = serveur.traiter({"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "etat_travail", "arguments": arguments}})["result"]
            self.assertTrue(r["isError"])
            return r["content"][0]["text"]
        self.assertIn("Il manque « travail »", appeler())
        self.assertIn("Champ inconnu : « id »", appeler(travail="x", id="y"))


if __name__ == "__main__":
    unittest.main()
