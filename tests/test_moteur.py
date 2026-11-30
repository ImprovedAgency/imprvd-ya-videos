"""Tests sans rendu ni dépense : texte, montage, dérushage, studio (faux OpenRouter) et serveur MCP."""
import base64
import hashlib
import os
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
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE))

from moteur import cameras, texte  # noqa: E402
from moteur.commun import Erreur, ecrire_json, sonder  # noqa: E402
from moteur.composer import monter  # noqa: E402
from moteur.montage import charger  # noqa: E402
from moteur.rendu import comparer_paroles, mixer  # noqa: E402
from outils.derusher import derusher, recaler, segments_gardes, table_des_coupes  # noqa: E402
from studio import catalogue, realisation  # noqa: E402
from studio.openrouter import DEFAUTS, Client  # noqa: E402


def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *args], check=True, stdin=subprocess.DEVNULL)


def mots(*triplets):
    return [{"w": w, "s": s, "e": e} for w, s, e in triplets]


class Temporaire(unittest.TestCase):
    def setUp(self):
        self.dossier = pathlib.Path(tempfile.mkdtemp(prefix="imprvd-"))
        self.addCleanup(shutil.rmtree, self.dossier, True)


class Texte(unittest.TestCase):
    def test_calage_ignore_accents_et_ponctuation(self):
        liste = mots(("Devenir", 1, 1.4), ("propriétaire,", 1.4, 2), ("à", 2, 2.1), ("Douala.", 2.1, 2.8))
        self.assertEqual(texte.trouver("devenir proprietaire", liste), (1, 2))
        with self.assertRaises(Erreur):
            texte.trouver("devenir locataire", liste)

    def test_recolle_les_mots_coupes_par_whisper(self):
        res = texte.aplatir(mots(("Imaginez", 0, .4), ("-vous", .4, .6), ("qu", .6, .7), ("'au", .7, .9), ("l'", 1, 1.1), ("État", 1.1, 1.5)))
        self.assertEqual([m["w"] for m in res], ["Imaginez-vous", "qu'au", "l'État"])
        res = texte.aplatir(mots(("pénible", 0, .5), ("?", .5, .6), ("vidéo", 1, 1.4), (".", 1.4, 1.4)))
        self.assertEqual([m["w"] for m in res], ["pénible\u00a0?", "vidéo."])

    def test_sous_titres_sans_chevauchement(self):
        liste = mots(*[(f"mot{i}", i * .3, i * .3 + .25) for i in range(20)])
        fen = texte.fenetres(texte.grouper(liste))
        self.assertTrue(all(a < b for a, b in fen))
        self.assertTrue(all(fen[i][1] <= fen[i + 1][0] + 1e-9 for i in range(len(fen) - 1)))
        self.assertIn("-->", texte.vers_srt(liste))


class Derushage(Temporaire):
    def test_coupes_et_recalage(self):
        gardes = segments_gardes([(2.0, 4.0)], 6.0, 0.2)
        self.assertEqual(gardes, [(0.0, 2.1), (3.9, 6.0)])
        table, total = table_des_coupes(gardes)
        self.assertAlmostEqual(total, 4.2)
        res = recaler(mots(("a", 1, 1.5), ("b", 4.0, 4.5)), table)
        self.assertAlmostEqual(res[1]["s"], 2.2)

    def test_rush_reel_image_et_son(self):
        source = self.dossier / "rush.mp4"
        ffmpeg("-f", "lavfi", "-i", "testsrc=s=270x480:r=30:d=6", "-f", "lavfi", "-i", "sine=f=300:d=6",
               "-af", "volume=0:enable='between(t,2,4)'", "-c:v", "libx264", "-c:a", "aac", "-shortest", str(source))
        res = derusher(source)
        info = sonder(res["sortie"])
        self.assertTrue(info["son"] and info["video"])
        self.assertAlmostEqual(info["duree"], res["duree_apres"], delta=0.15)
        self.assertLess(info["duree"], 4.6)
        self.assertTrue(source.is_file())


class Montage(Temporaire):
    def preparer(self, montage):
        ffmpeg("-f", "lavfi", "-i", "testsrc=s=270x480:r=30:d=8", "-f", "lavfi", "-i", "sine=f=300:d=8",
               "-c:v", "libx264", "-c:a", "aac", "-shortest", str(self.dossier / "rush.mp4"))
        ecrire_json(self.dossier / "mots.json", mots(("Fuyez", .2, .6), ("les", .6, .8), ("bailleurs", .8, 1.5), ("dès", 5, 5.3), ("aujourd'hui", 5.3, 6)))
        ecrire_json(self.dossier / "montage.json", montage)

    def test_composition_complete(self):
        self.preparer({"marque": "exemple", "principal": {"fichier": "rush.mp4", "coupes": [3.0]},
                       "plans": [{"type": "video", "fichier": "rush.mp4", "debut": {"sur": "les bailleurs"}, "duree": 2},
                                 {"type": "fin", "prix": "1 000 000"}],
                       "calques": [{"type": "appel", "nom": "<script>x</script>", "debut": 1},
                                   {"type": "motion", "composant": "compteur", "debut": 2.5, "duree": 2}],
                       "habillage": {"filigrane": True, "contact": True, "cadre_rec": True}})
        resolu, _ = monter(self.dossier)
        self.assertEqual(resolu["plans"][0]["debut"], 0.6)
        self.assertEqual(resolu["plans"][1]["debut"], 8.0)  # la carte de fin attend la fin du rush
        self.assertEqual(resolu["duree"], 12.5)
        page = (self.dossier / "projet" / "index.html").read_text(encoding="utf8")
        self.assertNotIn("<script>x</script>", page)  # le texte du montage est échappé
        self.assertNotIn("https://", page)  # rendu hors ligne
        self.assertIn('data-composition-id="main"', page)
        self.assertIn("AUJOURD", page)
        self.assertIn("1 000 000", page)
        self.assertTrue((self.dossier / "sous_titres.srt").is_file())

    def test_erreurs_claires_et_marque_protegee(self):
        for montage, attendu in (({"plans": [{"type": "magie"}]}, "inconnu"),
                                 ({"plans": [{"type": "video", "fichier": "absent.mp4"}]}, "introuvable"),
                                 ({"marque": "../../x", "plans": [{"type": "titre", "texte": "a"}]}, "invalide"),
                                 ({}, "vide")):
            ecrire_json(self.dossier / "montage.json", montage)
            with self.assertRaisesRegex(Erreur, attendu):
                monter(self.dossier)

    def test_musique_baisse_sous_la_voix(self):
        video, musique = self.dossier / "v.mp4", self.dossier / "m.wav"
        # « voix » présente de 0 à 3 s, puis silence ; musique constante à une autre fréquence
        ffmpeg("-f", "lavfi", "-i", "color=c=black:s=64x64:d=6", "-f", "lavfi", "-i", "sine=f=300:d=6",
               "-af", "volume=0:enable='gt(t,3)'", "-c:v", "libx264", "-c:a", "aac", "-shortest", str(video))
        ffmpeg("-f", "lavfi", "-i", "sine=f=3000:d=6", str(musique))
        sortie = self.dossier / "s.mp4"
        mixer(video, {"voix": {"x": 1}, "principal": None,
                      "musique": {"chemin": musique, "volume": 0.8, "depuis": 0, "sous_voix": True}}, sortie)

        def niveau(debut):
            r = subprocess.run(["ffmpeg", "-hide_banner", "-ss", str(debut), "-t", "1", "-i", str(sortie), "-af",
                                "highpass=f=2000,highpass=f=2000,volumedetect", "-f", "null", "-"],
                               capture_output=True, text=True, stdin=subprocess.DEVNULL)
            return float(r.stderr.split("mean_volume:")[1].split()[0])

        self.assertGreater(niveau(4.0) - niveau(1.5), 4.0)


class Schema(Temporaire):
    def test_schema_a_jour_et_conforme_au_moteur(self):
        from moteur import schema
        self.assertEqual((RACINE / "docs" / "montage.schema.json").read_text(encoding="utf8"), schema.texte(),
                         "Régénérer : python imprvd.py schema > docs/montage.schema.json")
        js = (RACINE / "motion" / "composants.js").read_text(encoding="utf8")
        self.assertEqual(sorted(re.findall(r"^  ([a-z_]+)\(\{", js, re.M)), sorted(schema.COMPOSANTS))

    def test_exemples_valides_et_faute_refusee(self):
        try:
            import jsonschema
        except ImportError:
            self.skipTest("jsonschema absent")
        from moteur import schema
        valideur = jsonschema.Draft202012Validator(schema.construire())
        bon = {"marque": "exemple", "principal": {"fichier": "rush.mp4", "coupes": [3.0]},
               "plans": [{"type": "video", "fichier": "rush.mp4", "debut": {"sur": "les bailleurs"}, "duree": 2, "camera": "drone_fpv"},
                         {"type": "titre", "texte": "Bonjour", "accents": ["Bonjour"], "transition": "flash"},
                         {"type": "fin", "prix": "1 000 000", "fin": {"temps_fort": 3}}],
               "calques": [{"type": "motion", "composant": "compteur", "debut": 2.5, "duree": 2, "position": "centre"}],
               "habillage": {"filigrane": True, "contact": {"numero": "+237"}}, "sous_titres": {"style": "boite"},
               "musique": {"fichier": "m.mp3", "volume": 0.3}, "_note": "libre"}
        self.assertEqual(list(valideur.iter_errors(bon)), [])
        for faux in ({"plans": [{"type": "titre", "text": "x"}]}, {"plans": [{"type": "video"}]},
                     {"format": "21:9"}, {"plans": [{"type": "video", "fichier": "a", "camera": "travelling"}]}):
            self.assertTrue(list(valideur.iter_errors(faux)), faux)

    def test_champ_inconnu_signale(self):
        ecrire_json(self.dossier / "montage.json", {"plans": [{"type": "titre", "text": "Bonjour", "duree": 2}],
                                                    "calques": [{"type": "badge", "texte": "x", "couleur": "rouge"}]})
        _, avis = charger(self.dossier)
        self.assertTrue(any("text" in a and "texte" in a for a in avis), avis)
        self.assertTrue(any("couleur" in a for a in avis), avis)


class Declinaison(Temporaire):
    preparer = Montage.preparer

    def test_formats_sur_demande(self):
        from moteur.declinaison import decliner
        self.preparer({"marque": "exemple", "principal": {"fichier": "rush.mp4"},
                       "plans": [{"type": "video", "fichier": "rush.mp4", "debut": {"sur": "les bailleurs"}, "duree": 2}]})
        avant = (self.dossier / "montage.json").read_text(encoding="utf8")
        res = decliner(self.dossier, ["1:1", "16:9"])
        self.assertEqual([d["format"] for d in res["declinaisons"]], ["1:1", "16:9"])
        carre = json.loads((self.dossier / "declinaisons" / "1x1" / "montage.json").read_text(encoding="utf8"))
        self.assertEqual(carre["format"], "1:1")
        self.assertTrue(pathlib.Path(carre["principal"]["fichier"]).is_absolute())
        self.assertTrue((self.dossier / "declinaisons" / "16x9" / "projet" / "index.html").is_file())
        self.assertEqual((self.dossier / "montage.json").read_text(encoding="utf8"), avant)  # l'original est intact
        with self.assertRaises(Erreur):
            decliner(self.dossier, ["9:16"])
        with self.assertRaises(Erreur):
            decliner(self.dossier, ["21:9"])


class MotionAvance(Temporaire):
    def test_camera_sur_motion_et_composants_du_projet(self):
        (self.dossier / "local.js").write_text("IMPRVD.composant('balle', ({ el }) => (f) => { el.textContent = String(f); });",
                                               encoding="utf8")
        ecrire_json(self.dossier / "montage.json", {"composants": "local.js", "plans": [
            {"type": "motion", "composant": "balle", "duree": 2, "camera": "drone_fpv", "optique": "pellicule"},
            {"type": "titre", "texte": "Bonjour", "duree": 2, "camera": "zoom_brusque"}]})
        monter(self.dossier)
        page = (self.dossier / "projet" / "index.html").read_text(encoding="utf8")
        self.assertIn('<script src="composants-1.js"></script>', page)
        self.assertTrue((self.dossier / "projet" / "composants-1.js").is_file())
        self.assertIn('id="plan0-cam"', page)
        self.assertIn('"#plan0-cam"', page)
        self.assertIn('id="plan1-cam"', page)
        self.assertIn("plan0-optique", page)
        (self.dossier / "local.js").write_text("IMPRVD.composant('x', () => () => Math.random());", encoding="utf8")
        with self.assertRaises(Erreur):
            monter(self.dossier)


class Controles(unittest.TestCase):
    def test_rapport_traduit_et_rattache(self):
        from moteur import controles
        montage = {"plans": [{"_n": 0, "type": "titre", "texte": "Fuyez les bailleurs", "debut": 0, "duree": 2.5},
                             {"_n": 1, "type": "video", "debut": 2.5, "duree": 3}],
                   "calques": [{"type": "texte", "texte": "Offre limitée", "debut": 3, "duree": 1}]}
        rapport = {
            "lint": {"findings": [{"code": "nested_structure_needs_subcomposition", "severity": "warning", "time": 0}]},
            "layout": {"findings": [{"code": "text_box_overflow", "severity": "error", "time": 3.2, "text": "Offre limitée"},
                                    {"code": "text_box_overflow", "severity": "error", "time": 3.5, "text": "Offre limitée"}]},
            "craft": {"findings": [{"code": "line_unread", "severity": "warning", "time": 0.2, "selector": "#st4 > p", "text": "SOUS-TITRE"},
                                   {"code": "line_unread", "severity": "warning", "time": 0.1,
                                    "message": '"Fuyez les bailleurs" (3 words) ... (1.40 s here) before it leaves'}]},
        }
        res = controles.traduire(rapport, montage)
        self.assertEqual(len(res), 2)  # structure ignorée, doublon fusionné
        self.assertEqual((res[0]["gravite"], res[0]["element"]), ("erreur", "calque 1 (texte)"))
        self.assertEqual(res[1]["element"], "plan 1 (titre)")
        self.assertIn("1.40 s", res[1]["correction"])
        self.assertIn("Correction", controles.resume(res)[0])
        self.assertEqual(controles.resume([]), ["Contrôles automatiques : rien à signaler."])


class Publication(unittest.TestCase):
    def test_appats_hashtags_chiffres(self):
        from outils.publication import verifier_publication
        mauvais = ("OFFRE À NE PAS RATER MAINTENANT !!!! Terrain à 1 500 000 FCFA. Commentez OUI ! Tague un ami. "
                   "N'hésitez pas. https://exemple.cm #a #b #c #d #e #f")
        res = verifier_publication("instagram", mauvais)
        texte = " ".join(res["problemes"] + res["conseils"])
        for attendu in ("hashtags", "commentez oui", "tague un", "Lien", "majuscules", "exclamation", "n'hesitez pas"):
            self.assertIn(attendu, texte)
        self.assertEqual(res["chiffres_a_confirmer"], ["1 500 000 FCFA"])
        self.assertFalse(res["pret"])
        bon = "Avant d'acheter à Douala, vérifiez le titre foncier.\n\nPrix : 1 500 000 FCFA.\n#immobilier #cameroun #douala"
        res = verifier_publication("instagram", bon, ["Lot à 1 500 000 FCFA, titre foncier en cours"])
        self.assertEqual((res["problemes"], res["chiffres_a_confirmer"], res["pret"]), ([], [], True))
        with self.assertRaises(Erreur):
            verifier_publication("myspace", "x")


class Livraison(Temporaire):
    def test_dossier_livre_avec_rapport(self):
        from moteur.livraison import livrer
        ecrire_json(self.dossier / "montage.json", {"marque": "improved", "plans": [
            {"type": "image", "fichier": "fond.png", "duree": 1}, {"type": "titre", "texte": "Bonjour", "duree": 2}]})
        ffmpeg("-f", "lavfi", "-i", "color=c=red:s=108x192:d=1", "-frames:v", "1", str(self.dossier / "fond.png"))
        with self.assertRaises(Erreur):
            livrer(self.dossier)  # pas encore de rendu
        (self.dossier / "rendus").mkdir()
        video = self.dossier / "rendus" / "essai_v01.mp4"
        ffmpeg("-f", "lavfi", "-i", "testsrc=s=108x192:r=30:d=3", "-f", "lavfi", "-i", "sine=f=300:d=3",
               "-c:v", "libx264", "-c:a", "aac", "-shortest", str(video))
        res = livrer(self.dossier)
        dossier = pathlib.Path(res["dossier"])
        self.assertEqual(dossier.name, "essai_v01")
        rapport = json.loads((dossier / "rapport.json").read_text(encoding="utf8"))
        self.assertEqual(rapport["couverture_a"], 2.0)  # milieu du titre, pas la première image
        self.assertTrue(pathlib.Path(res["couverture"]).stat().st_size > 0)
        self.assertTrue(pathlib.Path(res["video"]).is_file() and video.is_file())
        self.assertIn("volume", " ".join(res["problemes"]))  # sinusoïde non normalisée : signalée, donc pas prête
        self.assertFalse(res["pret"])
        self.assertIn("À vérifier", (dossier / "LISEZMOI.txt").read_text(encoding="utf8"))
        with self.assertRaises(Erreur):
            livrer(self.dossier, couverture_a=10)


class Calage(Temporaire):
    def setUp(self):
        super().setUp()
        (self.dossier / "rushes").mkdir()
        self.rush = self.dossier / "rushes" / "face.mp4"
        ffmpeg("-f", "lavfi", "-i", "testsrc=s=270x480:r=30:d=12", "-f", "lavfi", "-i", "sine=d=12",
               "-c:v", "libx264", "-c:a", "aac", "-shortest", str(self.rush))

    def charger(self, montage):
        ecrire_json(self.dossier / "montage.json", montage)
        return charger(self.dossier)

    def test_rush_commence_plus_loin(self):
        ecrire_json(self.dossier / "mots.json", mots(("avant", 1, 1.4), ("bonjour", 6, 6.5), ("apres", 11, 11.5)))
        res, _ = self.charger({"principal": {"fichier": "rushes/face.mp4", "depuis": 5, "duree": 5, "coupes": [2, 7]},
                               "plans": [{"type": "titre", "texte": "a", "debut": {"sur": "bonjour"}, "duree": 1}]})
        self.assertEqual([(m["w"], m["s"]) for m in res["mots"]], [("bonjour", 1.0)])
        self.assertEqual(res["plans"][0]["debut"], 1.0)
        self.assertEqual(res["principal"]["coupes"], [2.0])

    def test_transcription_et_coupes_a_cote_du_rush(self):
        ecrire_json(self.rush.with_name("face.mots.json"), mots(("bonjour", 1, 1.5)))
        ecrire_json(self.rush.with_name("face.coupes.json"), {"segments": [{"debut_final": 0}, {"debut_final": 3}]})
        res, avis = self.charger({"principal": {"fichier": "rushes/face.mp4"}})
        self.assertEqual(len(res["mots"]), 1)
        self.assertEqual(res["principal"]["coupes"], [3.0])
        self.assertFalse([a for a in avis if "transcription" in a])

    def test_absence_de_transcription_signalee(self):
        _, avis = self.charger({"principal": {"fichier": "rushes/face.mp4"}})
        self.assertTrue([a for a in avis if "pas de sous-titres" in a])
        _, avis = self.charger({"principal": {"fichier": "rushes/face.mp4"}, "sous_titres": False})
        self.assertFalse([a for a in avis if "transcription" in a])

    def test_rythme_a_cote_de_la_musique(self):
        ffmpeg("-f", "lavfi", "-i", "sine=d=12", str(self.dossier / "rushes" / "son.wav"))
        ecrire_json(self.dossier / "rushes" / "son.rythme.json", {"temps_forts": [1.0, 4.0, 6.0]})
        res, _ = self.charger({"musique": {"fichier": "rushes/son.wav", "depuis": 3},
                               "plans": [{"type": "titre", "texte": "a", "debut": {"temps_fort": 1}}]})
        self.assertEqual(res["plans"][0]["debut"], 3.0)


class CamerasEtTransitions(Temporaire):
    def test_chaque_mouvement_et_transition_se_compile(self):
        ffmpeg("-f", "lavfi", "-i", "color=c=gray:s=270x480", "-frames:v", "1", str(self.dossier / "i.png"))
        plans = [{"type": "image", "fichier": "i.png", "camera": c, "duree": 1.5,
                  "transition": cameras.TRANSITIONS[n % len(cameras.TRANSITIONS)],
                  "optique": list(cameras.OPTIQUES)[n % len(cameras.OPTIQUES)]} for n, c in enumerate(cameras.CAMERAS)]
        ecrire_json(self.dossier / "montage.json", {"plans": plans})
        monter(self.dossier)

    def test_nom_inconnu_refuse(self):
        ffmpeg("-f", "lavfi", "-i", "color=c=gray:s=270x480", "-frames:v", "1", str(self.dossier / "i.png"))
        for champ in ("camera", "optique", "transition"):
            ecrire_json(self.dossier / "montage.json", {"plans": [{"type": "image", "fichier": "i.png", champ: "magie"}]})
            with self.assertRaisesRegex(Erreur, "inconnu"):
                monter(self.dossier)

    def test_le_studio_et_le_montage_parlent_des_memes_cameras(self):
        self.assertEqual(set(catalogue.CAMERAS), set(cameras.CAMERAS))


class MontageAvance(Temporaire):
    def image(self, nom="i.png"):
        ffmpeg("-f", "lavfi", "-i", "color=c=gray:s=270x480", "-frames:v", "1", str(self.dossier / nom))

    def page(self, montage):
        ecrire_json(self.dossier / "montage.json", montage)
        monter(self.dossier)
        return (self.dossier / "projet" / "index.html").read_text(encoding="utf8")

    def test_pas_de_fond_vide_pendant_une_transition(self):
        self.image()
        page = self.page({"plans": [{"type": "image", "fichier": "i.png", "duree": 2},
                                    {"type": "image", "fichier": "i.png", "duree": 2, "transition": "glisse_gauche"},
                                    {"type": "image", "fichier": "i.png", "duree": 2}]})
        durees = re.findall(r'<img id="i\d+" class="clip media" [^>]*data-start="([\d.]+)" data-duration="([\d.]+)"', page)
        self.assertEqual([(float(a), float(b)) for a, b in durees], [(0.0, 2.34), (2.0, 2.0), (4.0, 2.0)])

    def test_mots_geants_sur_la_voix(self):
        ecrire_json(self.dossier / "mots.json", mots(("Un", .5, .8), ("million", .8, 1.4), ("seulement", 1.5, 2.2), ("après", 5, 5.4)))
        page = self.page({"plans": [{"type": "mots", "debut": 0, "duree": 3, "accents": ["million"]}], "duree": 6})
        self.assertIn('class="mot-geant acc" id="plan0-g0-1">MILLION', page)
        self.assertNotIn(">UN</span> <span id=\"st", page)  # pas de sous-titre en double pendant le plan
        self.assertIn("APRÈS", page)
        ecrire_json(self.dossier / "montage.json", {"plans": [{"type": "mots", "debut": 3, "duree": 1}]})
        with self.assertRaisesRegex(Erreur, "aucun mot"):
            monter(self.dossier)

    def test_gif_converti_et_boucle(self):
        ffmpeg("-f", "lavfi", "-i", "testsrc=s=120x90:r=10:d=1", str(self.dossier / "a.gif"))
        page = self.page({"plans": [{"type": "video", "fichier": "a.gif", "duree": 3}]})
        nom = re.search(r'medias/(gif-[^"]+\.mp4)', page).group(1)
        self.assertAlmostEqual(sonder(self.dossier / "projet" / "medias" / nom)["duree"], 3, delta=0.15)

    def test_comparaison_des_paroles(self):
        res = comparer_paroles(mots(("Fuyez", 0, 1), ("les", 1, 2), ("bailleurs", 2, 3)), mots(("Tu es", 0, 1), ("les", 1, 2), ("bailleurs", 2, 3)))
        self.assertEqual(res["part_retrouvee"], 0.667)
        self.assertEqual(res["a_reecouter"][0]["attendu"], "Fuyez")


class FauxOpenRouter(BaseHTTPRequestHandler):
    appels = []
    png = base64.b64encode(b"\x89PNG-test").decode()

    def log_message(self, *a):
        pass

    def repondre(self, corps, type_="application/json"):
        octets = corps if isinstance(corps, bytes) else json.dumps(corps).encode()
        self.send_response(200)
        self.send_header("Content-Type", type_)
        self.send_header("Content-Length", str(len(octets)))
        self.end_headers()
        self.wfile.write(octets)

    def do_GET(self):
        self.appels.append(("GET", self.path, self.headers.get("Authorization")))
        if self.path.endswith("/endpoints"):
            self.repondre({"endpoints": [{"pricing": [{"billable": "output_image", "unit": "image", "cost_usd": 0.04}]}]})
        elif self.path.endswith("/videos/models"):
            self.repondre({"data": [{"id": DEFAUTS["OPENROUTER_MODELE_VIDEO"], "supported_durations": [4, 6, 8],
                                     "pricing_skus": {"duration_seconds_without_audio_720p": "0.08"}}]})
        elif "content" in self.path:
            self.repondre(b"MP4", "video/mp4")
        else:
            self.repondre({"status": "completed", "usage": {"cost": 0.32}})

    def do_POST(self):
        corps = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self.appels.append(("POST", self.path, corps))
        if self.path.endswith("/images"):
            self.repondre({"data": [{"b64_json": self.png, "media_type": "image/png"}]})
        else:
            self.repondre({"id": "travail-1", "status": "pending"})


class FauxAuth(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def repondre(self, code, corps):
        octets = json.dumps(corps).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(octets)))
        self.end_headers()
        self.wfile.write(octets)

    def do_POST(self):
        corps = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        attendu = base64.urlsafe_b64encode(hashlib.sha256(corps["code_verifier"].encode()).digest()).rstrip(b"=").decode()
        if corps["code"] == "bon-code" and attendu == FauxAuth.defi:
            self.repondre(200, {"key": "sk-or-v1-secrete"})
        else:
            self.repondre(403, {"error": {"message": "Invalid code or code_verifier"}})

    def do_GET(self):
        if self.headers.get("Authorization") == "Bearer sk-or-v1-secrete":
            self.repondre(200, {"data": {"label": "imprvd-ya-videos", "limit": 5, "limit_remaining": 5, "usage": 0}})
        else:
            self.repondre(401, {"error": {"message": "Missing Authentication header"}})


class ConnexionOpenRouter(Temporaire):
    def setUp(self):
        super().setUp()
        from unittest import mock
        from studio import connexion
        self.connexion = connexion
        serveur = ThreadingHTTPServer(("127.0.0.1", 0), FauxAuth)
        threading.Thread(target=serveur.serve_forever, daemon=True).start()
        self.addCleanup(serveur.server_close)
        self.addCleanup(serveur.shutdown)
        base = f"http://127.0.0.1:{serveur.server_port}"
        for cible, valeur in (("ECHANGE", base + "/auth/keys"), ("INFOS", base + "/key"), ("RACINE", self.dossier)):
            rustine = mock.patch.object(connexion, cible, valeur)
            rustine.start()
            self.addCleanup(rustine.stop)
        environnement = mock.patch.dict("os.environ", {"XDG_CONFIG_HOME": str(self.dossier / "config"),
                                                       "APPDATA": str(self.dossier / "config"), "OPENROUTER_API_KEY": ""})
        environnement.start()
        self.addCleanup(environnement.stop)

    def retour(self, connexion, **parametres):
        port = connexion.serveur.server_address[1]
        url = f"http://127.0.0.1:{port}/callback?" + urllib.parse.urlencode(parametres)
        try:
            return urllib.request.urlopen(url, timeout=10).read().decode()
        except urllib.error.HTTPError as e:
            return e.read().decode()

    def test_autorisation_sans_coller_la_cle(self):
        c = self.connexion.Connexion(limite=5, expiration="30-days")
        lien = urllib.parse.parse_qs(urllib.parse.urlsplit(c.lien).query)
        FauxAuth.defi = lien["code_challenge"][0]
        self.assertEqual((lien["limit"], lien["code_challenge_method"]), (["5"], ["S256"]))
        self.assertTrue(lien["callback_url"][0].startswith("http://localhost:"))
        c.demarrer(delai=20)
        page = self.retour(c, code="bon-code", state=lien["state"][0])
        self.assertIn("Connexion réussie", page)
        resultat = c.attendre()
        self.assertNotIn("sk-or", json.dumps(resultat))  # la clé n'est jamais renvoyée
        self.assertEqual(resultat["plafond_usd"], 5)
        fichier = self.connexion.fichier_cle()
        self.assertTrue(fichier.is_file() and not str(fichier).startswith(str(RACINE)))
        if os.name != "nt":
            self.assertEqual(fichier.stat().st_mode & 0o777, 0o600)
        self.assertEqual(self.connexion.trouver_cle(), ("sk-or-v1-secrete", "compte de la personne"))
        etat = self.connexion.etat()
        self.assertTrue(etat["valide"])
        self.assertNotIn("sk-or", json.dumps(etat))
        self.assertTrue(self.connexion.oublier()["cle_supprimee"])
        self.assertEqual(self.connexion.etat()["cle"], "absente")

    def test_retour_falsifie_ou_refuse(self):
        c = self.connexion.Connexion().demarrer(delai=20)
        self.assertIn("impossible", self.retour(c, code="bon-code", state="autre"))
        with self.assertRaises(Erreur):
            c.attendre()
        c = self.connexion.Connexion().demarrer(delai=20)
        self.retour(c, error="access_denied")
        with self.assertRaises(Erreur):
            c.attendre()
        self.assertFalse(self.connexion.fichier_cle().exists())
        with self.assertRaises(Erreur):
            self.connexion.enregistrer("pas-une-cle")


class Studio(Temporaire):
    def setUp(self):
        super().setUp()
        FauxOpenRouter.appels = []
        serveur = ThreadingHTTPServer(("127.0.0.1", 0), FauxOpenRouter)
        threading.Thread(target=serveur.serve_forever, daemon=True).start()
        self.addCleanup(serveur.server_close)
        self.addCleanup(serveur.shutdown)
        self.client = Client("cle-de-test", f"http://127.0.0.1:{serveur.server_port}/api/v1", attente=0)
        ecrire_json(self.dossier / "studio.json", {"genre": "spot_immobilier", "plans": [{"image": "a plot of land", "duree": 3, "texte_ecran": "Douala"}]})

    def produire(self, quoi, **options):
        return realisation.produire(self.dossier, quoi, self.client, dict(DEFAUTS), suivi=lambda m: None, **options)

    def test_devis_sans_depense(self):
        res = self.produire(["images", "videos"])
        self.assertEqual(res["devis"]["total_connu_usd"], 0.36)
        self.assertFalse([a for a in FauxOpenRouter.appels if a[0] == "POST"])

    def test_budget_respecte(self):
        with self.assertRaisesRegex(Erreur, "supérieur au budget"):
            self.produire(["videos"], confirmer=True, budget=0.1)
        self.assertFalse([a for a in FauxOpenRouter.appels if a[0] == "POST"])

    def test_generation_puis_aucun_repaiement(self):
        self.produire(["images", "videos"], confirmer=True, budget=1)
        envois = [a for a in FauxOpenRouter.appels if a[0] == "POST"]
        self.assertEqual(len(envois), 2)
        video = envois[1][2]
        self.assertEqual((video["duration"], video["aspect_ratio"], video["frame_images"][0]["frame_type"]), (4, "9:16", "first_frame"))
        self.assertEqual(self.produire(["images", "videos"], confirmer=True)["message"], "Tout est déjà généré.")
        self.assertEqual(len([a for a in FauxOpenRouter.appels if a[0] == "POST"]), 2)

    def test_travail_video_repris(self):
        (self.dossier / "studio").mkdir()
        ecrire_json(self.dossier / "studio" / "travaux.json", {"plan01": "deja-lance"})
        self.produire(["videos"], confirmer=True)
        self.assertFalse([a for a in FauxOpenRouter.appels if a[0] == "POST"])

    def test_cle_jamais_envoyee_a_un_autre_hote(self):
        autre = self.client.base.replace("127.0.0.1", "localhost")
        self.client._requete("GET", autre + "/videos/x")
        self.assertIsNone(FauxOpenRouter.appels[-1][2])

    def test_fiches_et_assemblage_sans_cle(self):
        self.assertIn("Cameroon", realisation.fiches(self.dossier).read_text(encoding="utf8"))
        res = realisation.assembler(self.dossier)
        self.assertEqual(res["plans_sans_media"], [1])
        monter(self.dossier)


class ServeurMCP(Temporaire):
    def test_protocole_et_garde_fou_de_depense(self):
        messages = [
            {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-06-18"}},
            {"jsonrpc": "2.0", "method": "notifications/initialized"},
            {"jsonrpc": "2.0", "id": 2, "method": "tools/list"},
            {"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": "marques", "arguments": {}}},
            {"jsonrpc": "2.0", "id": 4, "method": "tools/call", "params": {"name": "produire_studio", "arguments": {
                "dossier": str(self.dossier), "accord_de_la_personne": False, "budget_max_usd": 5, "images": True}}},
            {"jsonrpc": "2.0", "id": 5, "method": "tools/call", "params": {"name": "ecrire_montage", "arguments": {
                "dossier": str(self.dossier), "montage": {"plans": [{"type": "titre", "texte": "Éléphant"}]}}}},
        ]
        res = subprocess.run([sys.executable, str(RACINE / "serveur_mcp" / "serveur.py")],
                             input="".join(json.dumps(m, ensure_ascii=False) + "\n" for m in messages),
                             capture_output=True, text=True, encoding="utf8", timeout=120)
        reponses = {r["id"]: r for r in map(json.loads, res.stdout.splitlines())}
        self.assertEqual(sorted(reponses), [1, 2, 3, 4, 5])
        outils = {o["name"]: o for o in reponses[2]["result"]["tools"]}
        self.assertGreater(len(outils), 15)
        self.assertIn("livrer", outils)
        self.assertIn("verifier_publication", outils)
        self.assertIn("connecter_openrouter", outils)
        self.assertIn("reseaux", outils["guide"]["inputSchema"]["properties"]["sujet"]["enum"])
        self.assertIn("description", outils["ecrire_montage"]["inputSchema"]["properties"]["montage"])
        self.assertIn("livrer", reponses[1]["result"]["instructions"])
        self.assertIn("Domaine Exemple", reponses[3]["result"]["content"][0]["text"])
        self.assertTrue(reponses[4]["result"]["isError"])
        self.assertFalse(reponses[5]["result"]["isError"], reponses[5])


class Manifestes(unittest.TestCase):
    def test_json_et_skills(self):
        for nom in (".mcp.json", "plugin.json", "gemini-extension.json", ".claude-plugin/plugin.json",
                    ".claude-plugin/marketplace.json", ".agents/plugins/marketplace.json", "package.json"):
            json.loads((RACINE / nom).read_text(encoding="utf8"))
        for skill in (RACINE / "skills").glob("*/SKILL.md"):
            entete = skill.read_text(encoding="utf8").split("---")[1]
            champs = dict(ligne.split(": ", 1) for ligne in entete.strip().splitlines())
            self.assertEqual(sorted(champs), ["description", "name"])
            self.assertEqual(champs["name"], skill.parent.name)
            self.assertLessEqual(len(champs["description"]), 1024)


if __name__ == "__main__":
    unittest.main()
