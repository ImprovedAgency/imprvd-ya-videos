#!/usr/bin/env python
"""imprvd-ya-videos : montage vidéo en code, motion design et studio IA.

    python imprvd.py <commande> --help
"""
import argparse
import json
import pathlib
import shutil
import subprocess
import sys

RACINE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(RACINE))

from moteur import charte  # noqa: E402
from moteur.commun import Erreur, ecrire_json  # noqa: E402

for flux in (sys.stdout, sys.stderr):
    flux.reconfigure(encoding="utf-8", errors="replace")


def afficher(donnees):
    print(json.dumps(donnees, ensure_ascii=False, indent=2))


def avertir(avis):
    for a in avis:
        print(f"  attention : {a}")


def cmd_installer(args):
    for outil in ("node", "npm", "ffmpeg", "ffprobe"):
        if not shutil.which(outil):
            raise Erreur(f"{outil} est introuvable. Installe Node.js 22+ et FFmpeg, puis relance.")
    npm = shutil.which("npm")
    for etape in ([npm, "install", "--no-audit", "--no-fund"], [npm, "run", "motion"]):
        if subprocess.run(etape, cwd=RACINE).returncode:
            raise Erreur("L'installation Node a échoué.")
    if args.python:
        subprocess.run([sys.executable, "-m", "pip", "install", "-r", str(RACINE / "requirements.txt")], check=True)
    print("Installation terminée. Essaie : python imprvd.py nouveau mes-videos/premiere --marque improved")


def cmd_nouveau(args):
    dossier = pathlib.Path(args.dossier).resolve()
    if (dossier / "montage.json").exists():
        raise Erreur(f"{dossier} contient déjà un montage.")
    if args.marque:
        charte.charger_marque(args.marque, dossier)
    for sous in ("rushes", "audio", "images"):
        (dossier / sous).mkdir(parents=True, exist_ok=True)
    ecrire_json(dossier / "montage.json", {
        "$schema": (RACINE / "docs" / "montage.schema.json").as_uri(), "titre": dossier.name, "marque": args.marque, "format": args.format, "ips": 30,
        "plans": [{"type": "titre", "texte": "Votre accroche ici", "accents": ["accroche"], "duree": 2.5},
                  {"type": "fin", "accroche": "Parlons de", "accroche_accent": "votre projet", "bouton": "Écrivez-nous", "duree": 3.5}],
    })
    print(f"Projet créé : {dossier}\nMets tes rushs dans rushes/, puis modifie montage.json.")


def cmd_analyser(args):
    from moteur.commun import EXT_AUDIO, EXT_VIDEO, sonder
    cible = pathlib.Path(args.chemin)
    fichiers = [cible] if cible.is_file() else sorted(p for p in cible.iterdir() if p.suffix.lower() in EXT_VIDEO | EXT_AUDIO)
    if not fichiers:
        raise Erreur(f"Aucun média trouvé dans {cible}")
    afficher([{"fichier": f.name, **sonder(f)} for f in fichiers])


def cmd_transcrire(args):
    from outils.transcrire import transcrire
    vocabulaire = charte.charger_marque(args.marque)["vocabulaire"] if args.marque else []
    vocabulaire += [v.strip() for v in args.vocabulaire.split(",") if v.strip()]
    afficher(transcrire(args.source, args.sortie, args.langue, args.modele, vocabulaire))


def cmd_derusher(args):
    from outils.derusher import derusher
    afficher(derusher(args.source, args.mots, args.sortie, args.blanc_max, args.marge, args.seuil))


def cmd_rythme(args):
    from outils.rythme import rythme
    afficher(rythme(args.source, args.sortie or str(pathlib.Path(args.source).with_name(pathlib.Path(args.source).stem + ".rythme.json")), args.ecart_min))


def cmd_detourer(args):
    from outils.detourer import detourer
    afficher(detourer(args.source, args.sortie, args.a, args.mode, args.lisere, args.points))


def cmd_monter(args):
    from moteur.composer import monter
    montage, avis = monter(args.dossier)
    avertir(avis)
    print(f"Composition prête : {montage['dossier'] / 'projet' / 'index.html'} ({montage['duree']:.1f} s, {montage['format']})")


def cmd_verifier(args):
    from moteur.controles import resume
    from moteur.rendu import verifier
    avis, _, problemes = verifier(args.dossier, capturer=True)
    avertir(avis)
    print("\n".join(resume(problemes)))


def cmd_apercu(args):
    from moteur import films
    from moteur.rendu import apercu
    instants = [float(x) for x in args.a.split(",")] if args.a else None
    if films.est_un_film(args.dossier):
        return afficher(films.apercu(args.dossier, instants))
    from moteur.controles import resume
    avis, dossier, _, problemes = apercu(args.dossier, instants, capturer=True)
    avertir(avis)
    print("\n".join(resume(problemes)))
    print(f"Aperçus : {dossier} (planche : contact-sheet.jpg)")


def cmd_rendre(args):
    from moteur import films
    from moteur.rendu import controler, rendre
    avis, sortie = (films.rendre if films.est_un_film(args.dossier) else rendre)(args.dossier, args.sortie, args.qualite)
    avertir(avis)
    afficher(controler(sortie))


def cmd_controler(args):
    from moteur.rendu import controler, controler_voix
    rapport = controler(args.video)
    if args.voix:
        rapport["voix"] = controler_voix(args.video, args.voix)
    afficher(rapport)


def cmd_livrer(args):
    from moteur.livraison import livrer
    afficher(livrer(args.dossier, args.video, args.couverture_a, args.voix))


def cmd_decliner(args):
    from moteur.declinaison import decliner
    afficher(decliner(args.dossier, args.formats.split(",")))


def cmd_publication(args):
    from outils.publication import verifier_publication
    texte = pathlib.Path(args.fichier).read_text(encoding="utf-8-sig") if args.fichier else args.texte
    if not texte:
        raise Erreur("Donne --texte ou --fichier.")
    faits = [pathlib.Path(f).read_text(encoding="utf-8-sig") for f in args.faits]
    afficher(verifier_publication(args.plateforme, texte, faits))


def cmd_cle(args):
    from studio import connexion
    if args.action == "connecter":
        afficher(connexion.connecter(args.limite, args.expiration, navigateur=not args.sans_navigateur, fournisseur=args.fournisseur))
    elif args.action == "saisir":
        afficher(connexion.saisir(args.fournisseur))
    elif args.action == "etat":
        afficher(connexion.etat(args.dossier))
    else:
        afficher(connexion.oublier(args.fournisseur))


def cmd_schema(args):
    from moteur import schema
    print(schema.texte(), end="")


def cmd_styles(args):
    from moteur import films, styles
    if args.action == "liste":
        if args.json:
            return afficher(styles.liste())
        print("STYLES FILMÉS, avec vos vidéos ou vos photos\n")
        for n, s in enumerate(films.catalogue()["styles"], 1):
            ambiances = ", ".join(f"{k} ({a['nom']})" for k, a in s["ambiances"].items())
            print(f"F{n}. {s['nom']} ({s['id']})\n    {s['phrase']}\n    Pour : {', '.join(s['pour'])}. À éviter pour {s['eviter']}.\n    Il faut : {s['besoins']['conseil']}\n"
                  f"    Ambiances : {ambiances}")
        print("\nSTYLES SIMPLES, avec du texte seulement\n")
        for n, s in enumerate(styles.catalogue()["styles"], 1):
            print(f"{n:2}. {s['nom']} ({s['id']})\n    {s['phrase']}\n    Pour : {', '.join(s['pour'])}. À éviter pour {s['eviter']}.\n"
                  f"    Ambiances : {', '.join(f'{k} ({v})' for k, v in s['ambiances'].items())}, ou marque")
        print("\nExemple à copier : python imprvd.py styles exemple --styles pulsation-cinema\nStyles simples en images : python imprvd.py styles comparer --texte \"Votre accroche\"")
    elif args.action == "comparer":
        afficher(styles.comparer(args.dossier, args.texte, _liste(args.accents), _liste(args.styles), args.format, args.sortie))
    elif args.action in ("copier", "verifier"):
        from moteur import surmesure
        if not args.dossier:
            raise Erreur(f"Indique le dossier du film : styles {args.action} --dossier mes-videos/film")
        afficher(surmesure.copier(args.dossier, args.styles or "vierge", args.remplacer) if args.action == "copier" else surmesure.verifier(args.dossier, args.format))
    elif args.action == "ambiances":
        if not args.styles:
            raise Erreur("Indique le style : styles ambiances --styles affiche-suisse")
        afficher(styles.comparer_ambiances(_liste(args.styles)[0], args.dossier, args.texte, args.format, args.sortie))
    else:
        voulu = (_liste(args.styles) or ["pulsation-cinema"])[0]
        print(films.exemple_texte(voulu) if films.est_filme(voulu) else styles.ecrire_recette({**styles.exemple(), "style": styles.style(voulu)["id"]}))


def _liste(texte):
    return [x.strip() for x in (texte or "").split(",") if x.strip()]


def cmd_film(args):
    from moteur import films, styles
    from moteur import surmesure
    dossier = pathlib.Path(args.dossier)
    faits = "\n".join(pathlib.Path(f).read_text(encoding="utf-8-sig") for f in args.faits)
    if args.fichier:
        texte = surmesure.traduire(dossier, sys.stdin.read() if args.fichier == "-" else pathlib.Path(args.fichier).read_text(encoding="utf-8-sig"))
        donnees = json.loads(texte) if texte.lstrip().startswith("{") else films.lire_texte(texte)
        if films.est_filme(args.style or donnees.get("style")):
            donnees.update({k: v for k, v in (("style", args.style), ("ambiance", args.ambiance), ("format", args.format)) if v})
            donnees["faits"] = "\n".join(filter(None, [donnees.get("faits"), faits]))
            resultat = films.creer(dossier, donnees, _dire)
        else:
            texte, dits = styles._separer_faits(texte) if not texte.lstrip().startswith("{") else (texte, "")
            film, remarques = styles.lire_film(texte, (surmesure.fiche(dossier) or {}).get("ambiances", ()))
            dits = "\n".join(filter(None, [dits, donnees.get("faits") if texte.lstrip().startswith("{") else "", faits]))
            resultat = styles.creer(dossier, styles.regler(film, args.style, args.ambiance, args.format), dits)
            resultat["avertissements"] = remarques + resultat.get("avertissements", [])
    elif films.est_un_film(dossier):
        resultat = films.changer(dossier, args.style, args.ambiance, args.format, _dire)
    else:
        resultat = styles.changer(dossier, args.style, args.ambiance, args.format)
    afficher(resultat)
    if resultat.get("etat") == "questions":
        return 2
    if args.rendre:
        from moteur.livraison import livrer
        from moteur.rendu import rendre
        if films.est_un_film(dossier):
            films.rendre(dossier, None, args.qualite, _dire)
        else:
            rendre(dossier, None, args.qualite)
        afficher(livrer(dossier))


def _dire(texte):
    print(texte, file=sys.stderr)


def cmd_questions(args):
    from moteur import brief, films
    donnees = {k: getattr(args, k) for k in ("sujet", "objectif", "public", "style", "marque", "contact")}
    fiche, medias = films.trouver(args.style), None
    if fiche:
        base = pathlib.Path(args.dossier or ".")
        medias = films.medias_manquants(fiche, films.inventaire(base) if args.dossier else {}, args.rush)
    afficher(brief.questions(donnees, medias=medias))


def cmd_atelier(args):
    import webbrowser
    from moteur import styles
    page = RACINE / "docs" / "index.html"
    film = None
    if args.film:
        source = pathlib.Path(args.film)
        film = styles.film_du_montage(source) if source.is_dir() else styles.lire_film(source.read_text(encoding="utf-8-sig"))[0]
    local = styles.lien_atelier(film, page.as_uri()) if film else page.as_uri()
    afficher({"en_ligne": styles.lien_atelier(film) if film else styles.catalogue()["atelier"], "sur_cet_ordinateur": local})
    if args.ouvrir:
        webbrowser.open(local)


def cmd_marques(args):
    afficher({n: charte.charger_marque(n, args.dossier)["nom"] for n in charte.lister_marques(args.dossier)})


def cmd_studio(args):
    from studio import commandes
    afficher(commandes.executer(args))


def construire_analyseur():
    p = argparse.ArgumentParser(prog="imprvd", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sous = p.add_subparsers(dest="commande", required=True, metavar="commande")

    def ajouter(nom, fonction, aide):
        c = sous.add_parser(nom, help=aide, description=aide)
        c.set_defaults(fonction=fonction)
        return c

    c = ajouter("installer", cmd_installer, "installe les dépendances et construit la bibliothèque de motion")
    c.add_argument("--python", action="store_true", help="installe aussi les paquets Python (transcription, détourage)")
    c = ajouter("nouveau", cmd_nouveau, "crée un dossier de montage")
    c.add_argument("dossier"); c.add_argument("--marque"); c.add_argument("--format", default="9:16", choices=list(charte.FORMATS))
    c = ajouter("analyser", cmd_analyser, "décrit un rush ou un dossier de rushs"); c.add_argument("chemin")
    c = ajouter("transcrire", cmd_transcrire, "transcrit au mot près (français par défaut)")
    c.add_argument("source"); c.add_argument("--sortie"); c.add_argument("--langue", default="fr")
    c.add_argument("--modele", default="small", help="small (défaut), medium ou large-v3-turbo (téléchargé au premier usage)"); c.add_argument("--marque"); c.add_argument("--vocabulaire", default="")
    c = ajouter("derusher", cmd_derusher, "coupe les blancs d'un rush (image et son ensemble)")
    c.add_argument("source"); c.add_argument("--mots"); c.add_argument("--sortie")
    c.add_argument("--blanc-max", type=float, default=0.35); c.add_argument("--marge", type=float, default=0.18); c.add_argument("--seuil", default="-34dB")
    c = ajouter("rythme", cmd_rythme, "détecte les temps d'une musique")
    c.add_argument("source"); c.add_argument("--sortie"); c.add_argument("--ecart-min", type=float, default=0.32)
    c = ajouter("detourer", cmd_detourer, "détoure une personne (net, autocollant ou trame journal)")
    c.add_argument("source"); c.add_argument("--sortie", required=True); c.add_argument("--a", type=float, default=0.0)
    c.add_argument("--mode", default="trame", choices=["net", "autocollant", "trame"])
    c.add_argument("--lisere", type=int, default=12); c.add_argument("--points", type=int, default=12)
    for nom, fonction, aide in (("monter", cmd_monter, "compile montage.json en composition"),
                                ("verifier", cmd_verifier, "compile puis lance les contrôles HyperFrames")):
        ajouter(nom, fonction, aide).add_argument("dossier")
    c = ajouter("apercu", cmd_apercu, "images fixes pour relire le montage"); c.add_argument("dossier"); c.add_argument("--a", help="instants en secondes, ex. 1,4.5,12")
    c = ajouter("rendre", cmd_rendre, "rend le MP4 final avec mixage")
    c.add_argument("dossier"); c.add_argument("--sortie"); c.add_argument("--qualite", default="standard", choices=["draft", "standard", "high"])
    c = ajouter("controler", cmd_controler, "contrôle un MP4 final")
    c.add_argument("video"); c.add_argument("--voix", metavar="DOSSIER", help="réécoute le MP4 et le compare à la transcription du montage")
    c = ajouter("livrer", cmd_livrer, "prépare le dossier à envoyer : vidéo, couverture, sous-titres, rapport de contrôle")
    c.add_argument("dossier"); c.add_argument("--video", help="MP4 à livrer (défaut : le rendu le plus récent)")
    c.add_argument("--couverture-a", type=float, help="instant de la couverture en secondes (défaut : premier titre)")
    c.add_argument("--voix", action="store_true", help="réécoute aussi la voix (transcription, plus lent)")
    c = ajouter("decliner", cmd_decliner, "décline le montage dans d'autres formats (seulement si on le demande)")
    c.add_argument("dossier"); c.add_argument("--formats", required=True, help="ex. 1:1,16:9")
    c = ajouter("publication", cmd_publication, "vérifie un texte de publication (longueur, hashtags, appâts, chiffres)")
    c.add_argument("plateforme", choices=["facebook", "instagram", "linkedin", "tiktok"])
    c.add_argument("--texte"); c.add_argument("--fichier")
    c.add_argument("--faits", action="append", default=[], help="brief ou transcription : les chiffres absents sont signalés")
    c = ajouter("cle", cmd_cle, "connecte OpenRouter ou Gemini sans coller la clé dans une conversation (connecter, saisir, etat, oublier)")
    c.add_argument("--fournisseur", default="openrouter", choices=["openrouter", "gemini"])
    c.add_argument("action", choices=["connecter", "saisir", "etat", "oublier"])
    c.add_argument("--limite", type=float, default=5, help="plafond de dépense de la clé en dollars (5 par défaut, modifiable sur la page)")
    c.add_argument("--expiration", default="90-days", help="1-day, 7-days, 30-days, 90-days (défaut), 1-year, never")
    c.add_argument("--sans-navigateur", action="store_true", help="SSH ou conteneur : saisir le code affiché par OpenRouter")
    c.add_argument("--dossier", help="pour etat : dossier de vidéo qui aurait son propre .env")
    c = ajouter("styles", cmd_styles, "les styles : liste, comparaison en images, ambiances, exemple, copier (partir d'un style et le modifier), verifier")
    c.add_argument("action", nargs="?", default="liste", choices=["liste", "comparer", "ambiances", "exemple", "copier", "verifier"])
    c.add_argument("--texte", help="phrase à montrer dans chaque style"); c.add_argument("--accents", help="mots mis en valeur, séparés par des virgules")
    c.add_argument("--styles", help="identifiants séparés par des virgules (défaut : les douze) ; pour copier : un style, vierge, vierge-filme, ou le style.js d'un autre film")
    c.add_argument("--remplacer", action="store_true", help="copier : remplace un style.js existant (gardé dans style.precedent.js)")
    c.add_argument("--format", default="9:16", choices=list(charte.FORMATS)); c.add_argument("--dossier"); c.add_argument("--sortie", help="image JPG à écrire")
    c.add_argument("--json", action="store_true", help="liste complète en JSON, avec les modèles de scène")
    c = ajouter("film", cmd_film, "crée un film depuis un texte simple (style filmé ou simple), ou change son style")
    c.add_argument("dossier"); c.add_argument("--fichier", help="film.txt ou film.json (« - » : entrée standard) ; sans fichier, reprend le film du dossier")
    c.add_argument("--style"); c.add_argument("--ambiance"); c.add_argument("--format", choices=list(charte.FORMATS))
    c.add_argument("--faits", action="append", default=[], help="fichier avec les mots exacts de la personne ; tout chiffre, nom ou lien absent est demandé, jamais inventé")
    c.add_argument("--rendre", action="store_true", help="rend et livre le MP4 à la suite"); c.add_argument("--qualite", default="standard", choices=["draft", "standard", "high"])
    c = ajouter("questions", cmd_questions, "les questions à poser à la personne avant de commencer, d'après ce qu'elle a déjà donné")
    for champ in ("sujet", "objectif", "public", "style", "marque", "contact"):
        c.add_argument(f"--{champ}")
    c.add_argument("--dossier", help="dossier de la vidéo : ses rushes/ et images/ sont comptés"); c.add_argument("--rush", help="vidéo où la personne parle")
    c = ajouter("atelier", cmd_atelier, "lien vers la page web où choisir un style, corriger le texte et exporter le MP4")
    c.add_argument("--film", help="film.txt, film.json ou dossier d'un film"); c.add_argument("--ouvrir", action="store_true")
    ajouter("schema", cmd_schema, "affiche le schéma JSON de montage.json (aussi dans docs/montage.schema.json)")
    ajouter("marques", cmd_marques, "liste les chartes de marque").add_argument("dossier", nargs="?")

    c = ajouter("studio", cmd_studio, "studio IA : réalisation, images, vidéos, voix (OpenRouter)")
    from studio import commandes
    commandes.declarer(c)
    return p


def main(argv=None):
    args = construire_analyseur().parse_args(argv)
    try:
        return args.fonction(args) or 0
    except Erreur as e:
        print(f"Erreur : {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
