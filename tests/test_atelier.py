"""Atelier du navigateur : un texte ordinaire devient des scènes, sans perdre ni ajouter un mot."""
import json
import pathlib
import re
import subprocess
import sys
import unittest

RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE))

from moteur import films, styles  # noqa: E402


def cartes(*demandes):
    r = subprocess.run(["node", str(RACINE / "tests" / "cartes.mjs")], input=json.dumps(demandes), capture_output=True, text=True, encoding="utf8", cwd=RACINE)
    if r.returncode:
        raise AssertionError(r.stderr)
    return json.loads(r.stdout)


class Cartes(unittest.TestCase):
    def test_phrases_ordinaires(self):
        demande = "Fais-moi une vidéo pour mon restaurant à Bonapriso. Le poisson braisé est à 2 500 F, on livre dans tout Douala. Appelez le 677 00 00 00."
        prix = "Terrain à Yassa. Prix : 25 000 000 FCFA. Rendez-vous dès 9 h. À partir de 15 000 F par mois."
        simple, filme, terrain, vide = cartes({"op": "ranger", "texte": demande, "filme": False}, {"op": "ranger", "texte": demande, "filme": True},
                                              {"op": "ranger", "texte": prix, "filme": False}, {"op": "ranger", "texte": "Fais-moi une vidéo.", "filme": False})
        self.assertEqual(simple["texte"], "accroche: Mon restaurant à Bonapriso\nchiffre: 2500 | F | Le poisson braisé\naccroche: On livre dans tout Douala\nfin: Appelez |  | 677 00 00 00")
        self.assertEqual(filme["texte"].splitlines()[-1], "fin: Appelez | contact = 677 00 00 00")
        self.assertIn("chiffre: 25000000 | FCFA | Prix", terrain["texte"])  # un prix n'est pas un numéro de téléphone
        self.assertIn("À partir de 15 000 F par mois", terrain["texte"])  # « à partir de » reste avec son prix
        self.assertNotIn("chiffre: 9", terrain["texte"])
        self.assertEqual(vide["texte"], "")

    def test_aucun_mot_ajoute(self):
        texte = "Je vends des chaussures à Akwa. Cuir véritable. Fait main. Réparation gratuite. Ouvert de 8h à 18h. Écrivez-nous au +237 6 77 00 00 00."
        [r] = cartes({"op": "ranger", "texte": texte, "filme": False})
        mots = lambda x: set(re.findall(r"[\w']+", x.lower()))
        self.assertLessEqual(mots(re.sub(r"^\w+:", "", r["texte"], flags=re.M)), mots(texte))

    def test_reponse_d_une_ia_reprise_telle_quelle(self):
        film = "style: craie-tableau\naccroche: Apprendre *dehors*\nfin: Venez voir"
        r = cartes(*({"op": "ranger", "texte": t, "filme": False} for t in (film, f"Voici ton film :\n```\n{film}\n```\nBonne chance.", "**accroche:** Apprendre")))
        self.assertEqual([x["devine"] for x in r], [False] * 3)
        self.assertEqual(r[1]["texte"], film)

    def test_aller_retour_sans_perte(self):
        simple = styles.ecrire_recette({**styles.exemple(), "titre": None, "format": None})
        [un] = cartes({"op": "retour", "texte": simple, "filme": False})
        [deux] = cartes({"op": "retour", "texte": un, "filme": False})
        self.assertEqual(un, deux)
        avant, apres = (styles.lire_film(t)[0]["scenes"] for t in (simple, un))
        self.assertEqual(apres[-1].pop("contact"), "+237 6 00 00 00 00")  # le contact de la marque se corrige dans la scène de fin
        self.assertEqual(apres, avant)
        for s in films.catalogue()["styles"]:
            texte = films.exemple_texte(s["id"])
            [r] = cartes({"op": "retour", "texte": texte, "filme": True})
            with self.subTest(s["id"]):
                self.assertEqual(films.lire_texte(r)["scenes"], films.lire_texte(texte)["scenes"])

    def test_changer_de_famille_garde_le_texte(self):
        [r] = cartes({"op": "convertir", "texte": "accroche: Un\nliste: Titre | A | B\nchiffre: 45 | min | par trajet\nfin: Au revoir | | 677 00 00 00", "filme": False})
        self.assertEqual(r.splitlines(), ["accroche: Un", "texte: Titre", "texte: A", "texte: B", "chiffre: 45 | min | par trajet", "fin: Au revoir | contact = 677 00 00 00"])


if __name__ == "__main__":
    unittest.main()
