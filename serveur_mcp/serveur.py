#!/usr/bin/env python
"""Serveur MCP d'imprvd-ya-videos.

Sur l'ordinateur : python serveur_mcp/serveur.py (stdio). En ligne : python serveur_mcp/enligne.py (HTTP, voir docs/connecteur.md).
"""
import base64
import contextlib
import io
import json
import pathlib
import subprocess
import sys
import threading
import uuid

RACINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RACINE))

from moteur import charte  # noqa: E402
from moteur.commun import Erreur, ecrire_json, sonder  # noqa: E402

VERSION = "2.0.0"
PROTOCOLE = "2025-06-18"
RENDUS = {}

ATTENTE = 45  # secondes avant de rendre la main : beaucoup de clients coupent un appel vers 60 s
TRAVAUX = {}

T = {"type": "string"}
B = {"type": "boolean"}
N = {"type": "number"}
OBJET = {"type": "object"}
OUTILS = {}


def D(texte, base=T):
    """Paramètre décrit : l'IA voit à quoi sert chaque champ sans lire la documentation."""
    return {**base, "description": texte}


DOSSIER = D("Chemin absolu du dossier de la vidéo (celui qui contient montage.json).")


def outil(nom, description, requis=(), **proprietes):
    def enregistrer(fonction):
        OUTILS[nom] = (fonction, {"name": nom, "description": description, "inputSchema": {
            "type": "object", "properties": proprietes, "required": list(requis), "additionalProperties": False}})
        return fonction
    return enregistrer


def image(chemin, cote=1500, poids=650_000):
    """Image jointe à la réponse : l'IA et la personne la voient directement."""
    from PIL import Image
    im = Image.open(chemin).convert("RGB")
    im.thumbnail((cote, cote * 2))
    for qualite in (84, 72, 60, 45):
        tampon = io.BytesIO()
        im.save(tampon, "JPEG", quality=qualite)
        if tampon.tell() < poids:
            break
    return {"type": "image", "data": base64.b64encode(tampon.getvalue()).decode("ascii"), "mimeType": "image/jpeg"}


def patienter(fonction, *arguments):
    """Lance un travail long ; rend son résultat s'il finit vite, sinon un identifiant à suivre avec etat_travail."""
    ident, boite, fini = uuid.uuid4().hex[:8], {}, threading.Event()

    def faire():
        try:
            boite["resultat"] = fonction(*arguments)
        except Exception as e:  # rendu à l'IA par etat_travail
            boite["erreur"] = e
        fini.set()
    threading.Thread(target=faire, daemon=True).start()
    TRAVAUX[ident] = (boite, fini)
    return _suivre(ident)


def _suivre(ident):
    boite, fini = TRAVAUX[ident]
    if not fini.wait(ATTENTE):
        return {"etat": "en cours", "travail": ident, "suite": "Rappeler etat_travail avec cet identifiant. Le calcul continue, ne pas le relancer."}
    if "erreur" in boite:
        raise boite["erreur"]
    return boite["resultat"]


@outil("styles", "Les styles à PROPOSER à la personne avant tout film : six styles filmés (F1 à F6, avec ses vidéos ou photos, le meilleur rendu) et douze styles simples "
       "(1 à 12, texte seulement). Donne pour chacun ce qu'il faut fournir, les ambiances et les scènes permises. C'est la personne qui choisit.",
       detail=D("Vrai : fiche complète avec les scènes et leurs champs. Faux (défaut) : la liste courte à montrer.", B), style=D("Une seule fiche : identifiant, nom ou numéro."))
def styles(detail=False, style=None):
    from moteur import films, styles as st
    if style:
        f = films.trouver(style)
        if f:
            return next(x for x in films.liste() if x["style"] == f["id"])
        ident = st.style(style)["id"]
        tout = st.liste()
        return {**next(x for x in tout["styles"] if x["style"] == ident), "scenes": tout["modeles_de_scene"]}
    return st.liste() if detail else st.question() + "\n\nMontrer trois choix adaptés au sujet, puis demander à la personne lequel elle préfère."


@outil("exemple_film", "Un film complet en texte simple dans le style voulu, à recopier puis adapter. Le plus sûr pour écrire un film du premier coup.", ["style"],
       style=D("Identifiant, nom ou numéro (F1 à F6, 1 à 12)."))
def exemple_film(style):
    from moteur import films, styles as st
    return films.exemple_texte(style) if films.est_filme(style) else st.ecrire_recette({**st.exemple(), "style": st.style(style)["id"]})


@outil("questions", "À appeler AVANT d'écrire un film : donne ce que la personne a déjà dit, renvoie les questions qui restent à lui poser (quatre au plus). "
       "Ne jamais répondre à sa place.", sujet=T, objectif=T, public=T, style=T, marque=D("Nom à afficher, ou « aucun »."), contact=D("Numéro, site ou adresse à afficher, ou « aucun »."),
       dossier=DOSSIER, rush=D("Vidéo où la personne parle."))
def questions(dossier=None, rush=None, **donnees):
    from moteur import brief, films
    fiche = films.trouver(donnees.get("style"))
    medias = films.medias_manquants(fiche, films.inventaire(pathlib.Path(dossier)) if dossier else {}, rush) if fiche else None
    return brief.questions(donnees, medias=medias)


@outil("comparer_styles", "Image : la même phrase dans les douze styles simples, numérotés. À montrer à la personne pour qu'elle choisisse.",
       texte=D("Première phrase de sa vidéo."), format=D("9:16, 4:5, 1:1 ou 16:9."), dossier=DOSSIER)
def comparer_styles(texte=None, format="9:16", dossier=None):
    from moteur import styles as st
    return patienter(lambda: _avec_image(st.comparer(dossier, texte, None, None, format)))


@outil("comparer_ambiances", "Image : les ambiances de couleur d'un style simple, côte à côte.", ["style"], style=T, texte=T, dossier=DOSSIER)
def comparer_ambiances(style, texte=None, dossier=None):
    from moteur import styles as st
    return patienter(lambda: _avec_image(st.comparer_ambiances(style, dossier, texte)))


@outil("creer_film", "Crée le film et renvoie une planche d'images à montrer. Écrire le film comme dans exemple_film. "
       "REFUSE toute information absente de « faits » ou de la voix (prix, date, chiffre, nom, lien, citation) et renvoie alors les questions à poser : les poser, ne rien inventer. "
       "Refaire l'appel avec le film corrigé pour modifier.", ["dossier", "film", "faits"], dossier=DOSSIER,
       film=D("Film en texte simple, une scène par ligne (voir exemple_film), ou en JSON."),
       faits=D("Les mots EXACTS de la personne : son message, son brief, ses réponses. Ne rien y ajouter soi-même."))
def creer_film(dossier, film, faits):
    from moteur import films, styles as st, surmesure

    def faire():
        lu = surmesure.traduire(dossier, film)
        donnees = lu if isinstance(lu, dict) else json.loads(lu) if lu.lstrip().startswith("{") else films.lire_texte(lu)
        if films.est_filme(donnees.get("style")):
            return _avec_image(films.creer(dossier, {**donnees, "faits": "\n".join(filter(None, [donnees.get("faits"), faits]))}))
        return _avec_image(st.creer(dossier, lu if isinstance(lu, str) else json.dumps(lu, ensure_ascii=False), faits))
    return patienter(faire)


@outil("changer_film", "Le même film dans un autre style, une autre ambiance ou un autre format, au choix de la personne. Renvoie la nouvelle planche.", ["dossier"], dossier=DOSSIER,
       style=T, ambiance=T, format=D("Format de l'image.", {"type": "string", "enum": ["9:16", "4:5", "1:1", "16:9"]}))
def changer_film(dossier, style=None, ambiance=None, format=None):
    from moteur import films, styles as st
    return patienter(lambda: _avec_image((films if films.est_un_film(dossier) else st).changer(dossier, style, ambiance, format)))


@outil("style_sur_mesure", "Modifier un style ou en CRÉER un pour ce film, quand aucun des dix-huit ne raconte vraiment le sujet. Sans « code » : copie le style « depuis » "
       "(ou « vierge », « vierge-filme ») dans style.js et renvoie son code, à modifier. Avec « code » : enregistre le nouveau style.js entier, le contrôle et renvoie une image "
       "de toutes ses scènes. Ensuite, dans le film : « style: sur-mesure ». Lire d'abord guide, sujet style.", ["dossier"], dossier=DOSSIER,
       depuis=D("Style de départ : identifiant, nom ou numéro, « vierge » (texte), « vierge-filme » (images filmées), ou le dossier d'un autre film."),
       code=D("Contenu complet du nouveau style.js."), remplacer=D("true : repartir d'une nouvelle copie même si style.js existe (l'ancien est gardé).", B))
def style_sur_mesure(dossier, depuis=None, code=None, remplacer=False):
    from moteur import surmesure as sm
    if code:
        return patienter(lambda: _avec_image(sm.ecrire(dossier, code)))
    fichier = pathlib.Path(dossier) / sm.NOM
    fait = sm.copier(dossier, depuis or "vierge", remplacer) if depuis or remplacer or not fichier.is_file() else {"style": str(fichier)}
    return {**fait, "code": fichier.read_text(encoding="utf8"), "suite": "Modifier ce code, puis rappeler style_sur_mesure avec « code » : l'image montre toutes les scènes."}


@outil("etat_travail", "Suivre un travail long (creer_film, changer_film, comparer_styles, apercu, rendre). Attend jusqu'à 45 s, puis donne le résultat ou « en cours » : "
       "dans ce cas, le rappeler avec le même identifiant.", ["travail"], travail=T, dossier=D("Dossier de la vidéo, utile seulement si le serveur a redémarré pendant un rendu."))
def etat_travail(travail, dossier=None):
    if travail in TRAVAUX:
        return _suivre(travail)
    if travail in RENDUS:
        with contextlib.suppress(subprocess.TimeoutExpired):
            RENDUS[travail][0].wait(ATTENTE)
    return etat_rendu(travail, dossier)


def _avec_image(resultat):
    chemin = resultat.get("image")
    return {**resultat, "_images": [chemin]} if chemin else resultat


@outil("installation", "Dit ce qui manque sur cette machine pour fabriquer des vidéos. Avec installer=true, télécharge et installe les dépendances du projet "
       "(plusieurs minutes, à suivre avec etat_travail) : demander l'accord de la personne d'abord.", installer=D("true seulement après l'accord de la personne.", B))
def installation(installer=False):
    from moteur import installation as i
    return patienter(_installer) if installer else i.etat()


def _installer():
    from moteur import installation as i
    # la sortie est gardée : écrite sur la sortie standard, elle casserait le protocole
    r = subprocess.run([sys.executable, str(RACINE / "imprvd.py"), "installer", "--python"], stdin=subprocess.DEVNULL, capture_output=True, text=True, encoding="utf8", errors="replace")
    if r.returncode:
        raise Erreur(f"L'installation a échoué :\n{(r.stdout + r.stderr)[-1500:]}")
    return i.etat()


@outil("guide", "Mode d'emploi. À lire une fois avant d'écrire un montage.json (sujet montage), un studio.json (sujet studio) "
       "ou des textes de publication (sujet reseaux : ce que les algorithmes récompensent, sources datées). "
       "Le sujet style explique comment modifier un style ou en créer un. Le sujet schema donne le schéma JSON exact de montage.json (champs permis par type de plan et de calque, valeurs possibles).",
       sujet=D("montage, studio, reseaux, style ou schema", {"type": "string", "enum": ["montage", "studio", "reseaux", "style", "schema"]}))
def guide(sujet="montage"):
    if sujet == "schema":
        from moteur import schema
        return schema.texte(compact=True)
    return (RACINE / "skills" / "creer-style" / "SKILL.md" if sujet == "style" else RACINE / "docs" / f"{sujet}.md").read_text(encoding="utf8")


@outil("marques", "Liste les chartes de marque.", dossier=T)
def marques(dossier=None):
    return {n: charte.charger_marque(n, dossier)["nom"] for n in charte.lister_marques(dossier)}


@outil("analyser_media", "Durée, dimensions, son et codec d'un média.", ["chemin"], chemin=T)
def analyser_media(chemin):
    return sonder(chemin)


@outil("creer_projet", "Crée un dossier de montage avec ses sous-dossiers (rushes, audio, images).", ["dossier"], dossier=DOSSIER,
       marque=D("Nom d'une charte listée par l'outil marques."), format=D("Format de l'image.", {"type": "string", "enum": ["9:16", "4:5", "1:1", "16:9"]}))
def creer_projet(dossier, marque=None, format="9:16"):
    base = pathlib.Path(dossier).resolve()
    charte.format_video(format)
    if marque:
        charte.charger_marque(marque, base)
    if (base / "montage.json").exists():
        raise Erreur("Ce dossier contient déjà un montage.json.")
    for sous in ("rushes", "audio", "images"):
        (base / sous).mkdir(parents=True, exist_ok=True)
    return {"dossier": str(base), "marque": marque, "format": format}


@outil("transcrire", "Transcrit un rush au mot près (français par défaut). Relire ensuite le texte : noms propres et chiffres sortent parfois faux.",
       ["source"], source=D("Chemin du rush parlé."), sortie=D("Chemin du JSON des mots (défaut : à côté du rush)."),
       marque=D("Charte dont le vocabulaire aide la transcription."), langue=D("Code de langue, fr par défaut."),
       modele=D("small (défaut), medium ou large-v3-turbo (meilleur, téléchargé au premier usage)."))
def transcrire(source, sortie=None, marque=None, langue="fr", modele="small"):
    from outils.transcrire import transcrire as faire
    return faire(source, sortie, langue, modele, charte.charger_marque(marque)["vocabulaire"] if marque else [])


@outil("derusher", "Coupe les blancs d'un rush (image et son) sans toucher à l'original. Travailler ensuite avec le rush net, ses mots et ses coupes.",
       ["source"], source=D("Chemin du rush."), mots=D("JSON des mots : coupe sur la parole (plus fiable qu'au niveau sonore)."), sortie=T,
       blanc_max=D("Blanc toléré en secondes (0.35).", N), marge=D("Respiration gardée autour des coupes en secondes (0.18).", N))
def derusher(source, mots=None, sortie=None, blanc_max=0.35, marge=0.18):
    from outils.derusher import derusher as faire
    return faire(source, mots, sortie, blanc_max, marge)


@outil("rythme", "Détecte les temps forts d'une musique.", ["source"], source=T, sortie=T)
def rythme(source, sortie=None):
    from outils.rythme import rythme as faire
    media = pathlib.Path(source)
    return faire(source, sortie or str(media.with_name(media.stem + ".rythme.json")))


@outil("detourer", "Détoure une personne : net, autocollant ou trame journal.", ["source", "sortie"], source=T, sortie=T, a=N, mode=T)
def detourer(source, sortie, a=0.0, mode="trame"):
    from outils.detourer import detourer as faire
    return faire(source, sortie, a, mode)


@outil("ecrire_montage", "Écrit montage.json puis le compile. Un montage invalide est refusé avec un message précis et l'ancien est conservé "
       "(copie dans montage.precedent.json). Lire l'outil guide avant le premier montage.", ["dossier", "montage"], dossier=DOSSIER,
       montage=D("Contenu complet de montage.json : titre, marque, format, principal, plans, calques, habillage, sous_titres, musique.", OBJET))
def ecrire_montage(dossier, montage):
    from moteur.composer import monter
    base = pathlib.Path(dossier).resolve()
    cible, ancien = base / "montage.json", None
    if cible.is_file():
        ancien = cible.read_bytes()
        (base / "montage.precedent.json").write_bytes(ancien)
    ecrire_json(cible, montage)
    try:
        resolu, avis = monter(base)
    except Exception:
        if ancien is not None:
            cible.write_bytes(ancien)  # un montage invalide ne remplace jamais un montage valide
        raise
    return {"duree": resolu["duree"], "format": resolu["format"], "avertissements": avis}


@outil("verifier", "Contrôles automatiques sans images : textes qui débordent ou sortent des marges sûres, chevauchements, "
       "contraste, temps de lecture, première image vide. Chaque problème donne le plan concerné et la correction.", ["dossier"], dossier=DOSSIER)
def verifier(dossier):
    from moteur.rendu import verifier as faire
    avis, _, problemes = faire(dossier, capturer=True)
    return {"avertissements": avis, "problemes": problemes, "pret_pour_le_rendu": not any(p["gravite"] == "erreur" for p in problemes)}


@outil("apercu", "Produit des images fixes à relire avant le rendu, et une planche qui les réunit (une seule image à ouvrir). "
       "Lance aussi les contrôles automatiques (problemes : plan concerné et correction). "
       "Corriger les erreurs, ouvrir la planche, puis les images en détail en cas de doute.", ["dossier"], dossier=DOSSIER,
       instants=D("Instants en secondes ; par défaut le milieu de chaque plan et calque.", {"type": "array", "items": N}))
def apercu(dossier, instants=None):
    from moteur import films
    if films.est_un_film(dossier):
        return patienter(lambda: _avec_image(films.apercu(dossier, instants)))
    from moteur.rendu import apercu as faire
    avis, images, _, problemes = faire(dossier, instants, capturer=True)
    planche = next((p for p in images.glob("contact-sheet.*")), None)
    return {"avertissements": avis, "problemes": problemes, "planche": str(planche) if planche else None, "_images": [str(planche)] if planche else [],
            "images": [str(p) for p in sorted(images.glob("frame-*")) if p.is_file()]}


@outil("rendre", "Démarre le rendu MP4 en arrière-plan. Suivre avec etat_travail, puis livrer.", ["dossier"], dossier=DOSSIER,
       qualite=D("draft pour valider, standard pour livrer, high pour un grand écran.", {"type": "string", "enum": ["draft", "standard", "high"]}))
def rendre(dossier, qualite="standard"):
    from moteur import films
    if films.est_un_film(dossier):
        films.lire(dossier)
    else:
        from moteur.montage import charger
        charger(dossier)  # signale tout de suite un montage invalide
    base = pathlib.Path(dossier).resolve()
    identifiant = uuid.uuid4().hex[:8]
    journal = base / f"rendu-{identifiant}.log"
    with journal.open("wb") as flux:
        processus = subprocess.Popen([sys.executable, str(RACINE / "imprvd.py"), "rendre", str(base), "--qualite", qualite],
                                     stdin=subprocess.DEVNULL, stdout=flux, stderr=subprocess.STDOUT)
    RENDUS[identifiant] = (processus, journal)
    return {"etat": "en cours", "travail": identifiant, "journal": str(journal), "suite": "Appeler etat_travail avec cet identifiant jusqu'à « terminé », puis livrer."}


@outil("etat_rendu", "État d'un rendu lancé par rendre ; donne le chemin du MP4 une fois terminé.", ["travail"], travail=D("Identifiant renvoyé par rendre."),
       dossier=D("Dossier de la vidéo : permet de retrouver le journal si le serveur a redémarré."))
def etat_rendu(travail, dossier=None):
    if travail in RENDUS:
        processus, journal = RENDUS[travail]
        code = processus.poll()
        etat = "en cours" if code is None else "terminé" if code == 0 else "échec"
    elif dossier and (pathlib.Path(dossier).resolve() / f"rendu-{travail}.log").is_file():
        journal, etat = pathlib.Path(dossier).resolve() / f"rendu-{travail}.log", None
    else:
        raise Erreur("Travail inconnu. Si le serveur a redémarré, redonner le dossier de la vidéo.")
    texte = journal.read_text(encoding="utf8", errors="replace")
    controle = _rapport_final(texte)
    if etat is None:  # serveur redémarré : on ne voit plus le processus, on lit le journal
        etat = "terminé" if controle else "échec" if "Erreur" in texte else "inconnu (serveur redémarré, relire le journal)"
    resultat = {"etat": etat, "journal": texte[-2500:]}
    if etat == "terminé" and controle:
        resultat.update(video=controle.get("fichier"), controle=controle, suite="Appeler livrer, puis transmettre son rapport à la personne.")
    elif etat == "en cours":
        resultat["suite"] = "Rappeler etat_travail avec cet identifiant. Ne pas relancer le rendu."
    return resultat


def _rapport_final(journal):
    """Le rapport de contrôle que « imprvd.py rendre » affiche en JSON à la toute fin du journal."""
    debut = journal.rfind("\n{\n")
    try:
        return json.loads(journal[debut + 1:]) if debut >= 0 else None
    except json.JSONDecodeError:
        return None


@outil("decliner", "Décline un montage validé dans d'autres formats (dossiers declinaisons/<format>/). "
       "À utiliser SEULEMENT si la personne demande d'autres formats. Chaque déclinaison se relit à l'aperçu avant rendu.",
       ["dossier", "formats"], dossier=DOSSIER,
       formats=D("Formats voulus.", {"type": "array", "items": {"type": "string", "enum": ["9:16", "4:5", "1:1", "16:9"]}, "minItems": 1}))
def decliner(dossier, formats):
    from moteur.declinaison import decliner as faire
    return faire(dossier, formats)


@outil("livrer", "Prépare le dossier à envoyer après un rendu : vidéo, couverture JPG, sous-titres SRT, rapport.json et LISEZMOI.txt. "
       "Dit si la vidéo est prête et ce qu'une personne doit encore vérifier : le transmettre tel quel.", ["dossier"], dossier=DOSSIER,
       video=D("MP4 à livrer (défaut : le rendu le plus récent)."), couverture_a=D("Instant de la couverture en secondes (défaut : premier titre).", N),
       voix=D("Réécoute aussi la voix du MP4 (plus lent) : conseillé s'il y a parole et musique.", B))
def livrer(dossier, video=None, couverture_a=None, voix=False):
    from moteur.livraison import livrer as faire
    return faire(dossier, video, couverture_a, voix)


@outil("controler", "Contrôle un MP4 final (noirs, silences, volume) ; avec dossier_montage, réécoute aussi la voix.", ["video"],
       video=D("Chemin du MP4."), dossier_montage=D("Dossier du montage, pour comparer la voix entendue à la transcription."))
def controler(video, dossier_montage=None):
    from moteur.rendu import controler as faire, controler_voix
    rapport = faire(video)
    if dossier_montage:
        rapport["voix"] = controler_voix(video, dossier_montage)
    return rapport


@outil("verifier_publication", "Vérifie un texte de publication avant de le proposer : longueur, partie visible avant « plus », "
       "hashtags, appâts à réactions, liens, chiffres absents du brief. Lire d'abord le skill imprvd-reseaux.",
       ["plateforme", "texte"], plateforme=D("Réseau visé.", {"type": "string", "enum": ["facebook", "instagram", "linkedin", "tiktok"]}),
       texte=D("Texte complet, hashtags compris."),
       faits=D("Brief, transcription ou fiche produit : un chiffre absent de ces textes est signalé.", {"type": "array", "items": T}))
def verifier_publication(plateforme, texte, faits=None):
    from outils.publication import verifier_publication as faire
    return faire(plateforme, texte, faits)


@outil("catalogue_studio", "Genres, mouvements de caméra, optiques et lumières du studio IA.")
def catalogue_studio():
    from studio import catalogue
    return catalogue.liste()


@outil("ecrire_studio", "Écrit un découpage studio.json que tu as rédigé (aucun coût), puis exporte les fiches de prompts.",
       ["dossier", "projet"], dossier=T, projet=OBJET)
def ecrire_studio(dossier, projet):
    from studio import realisation
    realisation.normaliser(projet)
    base = pathlib.Path(dossier).resolve()
    base.mkdir(parents=True, exist_ok=True)
    ecrire_json(base / "studio.json", projet)
    return {"studio": str(base / "studio.json"), "fiches": str(realisation.fiches(base))}


CONNEXIONS = []


@outil("connecter_openrouter", "Connecte le compte OpenRouter de la personne SANS qu'elle colle sa clé : renvoie un lien à lui donner. "
       "Elle se connecte sur openrouter.ai, règle le plafond de dépense et clique « Autoriser » ; la clé est enregistrée "
       "sur son ordinateur, hors du dépôt, et n'est jamais montrée à l'IA. Suivre avec etat_cle. "
       "Ne JAMAIS demander la clé dans la conversation.", limite_usd=D("Plafond de dépense proposé pour la clé (5 $ par défaut).", N),
       expiration=D("Durée de vie de la clé.", {"type": "string", "enum": ["1-day", "7-days", "30-days", "90-days", "1-year", "never"]}))
def connecter_openrouter(limite_usd=5, expiration="90-days"):
    import webbrowser
    from studio.connexion import Connexion
    connexion = Connexion(limite_usd, expiration).demarrer(delai=900)
    CONNEXIONS.append(connexion)
    with contextlib.suppress(Exception):
        webbrowser.open(connexion.lien)
    return {"lien": connexion.lien,
            "a_dire": "Ouvrez ce lien (il s'est peut-être déjà ouvert), connectez-vous à OpenRouter, vérifiez le plafond "
                      "puis cliquez « Autoriser ». Revenez ici ensuite : je vérifierai la connexion.",
            "valable_minutes": 15}


@outil("connecter_gemini", "Connecte une clé Gemini (Google AI Studio), à la place d'OpenRouter, SANS qu'elle passe par la conversation : renvoie le lien d'une page servie par "
       "l'ordinateur de la personne, où elle colle sa clé. Suivre avec etat_cle. Ne JAMAIS demander la clé dans la conversation.")
def connecter_gemini():
    import webbrowser
    from studio.connexion import Saisie
    page = Saisie("gemini").demarrer(delai=900)
    CONNEXIONS.append(page)
    with contextlib.suppress(Exception):
        webbrowser.open(page.lien)
    return {"lien": page.lien, "a_dire": "Ouvrez ce lien sur cet ordinateur (il s'est peut-être déjà ouvert), collez-y votre clé Google AI Studio et validez. Revenez ici ensuite.", "valable_minutes": 15}


@outil("etat_cle", "Dit si une clé OpenRouter ou Gemini est disponible et valide. Ne montre jamais la clé.",
       dossier=D("Dossier de vidéo qui aurait son propre .env (facultatif)."))
def etat_cle(dossier=None):
    from studio.connexion import etat
    en_attente = [c for c in CONNEXIONS if not c.fini.is_set()]
    echec = next((c.erreur for c in reversed(CONNEXIONS) if c.fini.is_set() and c.erreur), None)
    resultat = etat(dossier)
    if resultat["cle"] == "absente" and en_attente:
        resultat["connexion"] = "en attente : la personne n'a pas encore cliqué « Autoriser »"
    elif resultat["cle"] == "absente" and echec:
        resultat["connexion"] = f"échec : {echec}"
    return resultat


def _quoi(images, videos, voix):
    quoi = [n for n, oui in (("images", images), ("videos", videos), ("voix", voix)) if oui]
    if not quoi:
        raise Erreur("Choisis images, videos et/ou voix.")
    return quoi


def _studio(dossier, service):
    from studio.fournisseur import ouvrir
    return ouvrir(dossier, service)


SERVICE = D("openrouter ou gemini. Sans choix : celui dont la clé est connectée.", {"type": "string", "enum": ["openrouter", "gemini"]})


@outil("devis_studio", "Estime le coût d'une génération. Ne dépense rien.", ["dossier"], dossier=T, images=B, videos=B, voix=B, service=SERVICE)
def devis_studio(dossier, images=False, videos=False, voix=False, service=None):
    from studio import realisation
    client, conf = _studio(dossier, service)
    return realisation.produire(dossier, _quoi(images, videos, voix), client, conf, confirmer=False)


@outil("produire_studio", "DÉPENSE de l'argent (OpenRouter ou Gemini). Seulement après avoir montré le devis et reçu l'accord explicite de la personne, avec le plafond qu'elle a accepté.",
       ["dossier", "accord_de_la_personne", "budget_max_usd"], dossier=T, images=B, videos=B, voix=B, accord_de_la_personne=B, budget_max_usd=N, service=SERVICE)
def produire_studio(dossier, accord_de_la_personne, budget_max_usd, images=False, videos=False, voix=False, service=None):
    from studio import realisation
    if accord_de_la_personne is not True:
        raise Erreur("Aucun accord : montre d'abord le devis et demande à la personne.")
    if budget_max_usd <= 0:
        raise Erreur("Le plafond doit être positif.")
    client, conf = _studio(dossier, service)
    return realisation.produire(dossier, _quoi(images, videos, voix), client, conf,
                                confirmer=True, budget=float(budget_max_usd), suivi=lambda m: print(m, file=sys.stderr))


@outil("assembler_studio", "Construit montage.json avec les médias du studio.", ["dossier"], dossier=T)
def assembler_studio(dossier):
    from studio import realisation
    return realisation.assembler(dossier)


INSTRUCTIONS = (
    "Fabrique des vidéos : films dans un style choisi, montage de rushs, motion design, contenus IA. "
    "POUR UN FILM : 1) questions, puis poser à la personne ce qui manque ; 2) styles, lui proposer trois styles et la laisser choisir ; 3) exemple_film ; "
    "4) creer_film avec ses mots exacts dans « faits », montrer la planche reçue, corriger ; 5) rendre, etat_travail jusqu'à « terminé », livrer, transmettre le rapport. "
    "Pour un résultat qui ne ressemble à aucun autre : style_sur_mesure (partir d'un style et le changer, ou en écrire un), après avoir lu guide, sujet style. "
    "S'il manque une information, la DEMANDER : ne jamais inventer un prix, une date, un chiffre, un nom, un lien ou un témoignage, et ne jamais compléter « faits » soi-même. "
    "POUR MONTER UN RUSH en détail : guide, analyser_media, transcrire (relire), derusher, ecrire_montage, apercu, rendre, etat_travail, livrer. "
    "Ne jamais lancer une génération payante sans devis montré et accord explicite avec un plafond. "
    "Style toujours professionnel : faits concrets, phrases courtes, aucune formule creuse (guide reseaux pour les publications ; vérifier chaque texte avec verifier_publication). "
    "Dire à la personne ce qui n'a pas été contrôlé.")


def _arguments(nom, recus):
    """Champs reçus, contrôlés : un oubli se corrige en lisant le message."""
    schema, recus = OUTILS[nom][1]["inputSchema"], {k: v for k, v in (recus or {}).items() if v is not None}
    champs = ", ".join(f"{k} (obligatoire)" if k in schema.get("required", []) else k for k in schema["properties"]) or "aucun"
    manque, inconnus = [k for k in schema.get("required", []) if k not in recus], [k for k in recus if k not in schema["properties"]]
    if manque or inconnus:
        raise Erreur(" ".join([*(f"Il manque « {k} »." for k in manque), *(f"Champ inconnu : « {k} »." for k in inconnus), f"Champs de {nom} : {champs}."]))
    return recus


def traiter(message):
    """Renvoie la réponse JSON-RPC, ou None pour une notification."""
    methode, ident = message.get("method"), message.get("id")
    if ident is None:
        return None
    repondre = lambda resultat: {"jsonrpc": "2.0", "id": ident, "result": resultat}
    if methode == "initialize":
        return repondre({"protocolVersion": message.get("params", {}).get("protocolVersion", PROTOCOLE),
                         "capabilities": {"tools": {}}, "serverInfo": {"name": "imprvd-ya-videos", "version": VERSION},
                         "instructions": INSTRUCTIONS})
    if methode == "ping":
        return repondre({})
    if methode == "tools/list":
        return repondre({"tools": [schema for _, schema in OUTILS.values()]})
    if methode == "tools/call":
        params = message.get("params", {})
        if params.get("name") not in OUTILS:
            return {"jsonrpc": "2.0", "id": ident, "error": {"code": -32602, "message": "Outil inconnu"}}
        try:
            # la sortie standard est réservée au protocole : tout affichage part sur la sortie d'erreur
            with contextlib.redirect_stdout(sys.stderr):
                resultat = OUTILS[params["name"]][0](**_arguments(params["name"], params.get("arguments")))
            images = resultat.pop("_images", []) if isinstance(resultat, dict) else []
            texte = resultat if isinstance(resultat, str) else json.dumps(resultat, ensure_ascii=False, indent=2, default=str)
            return repondre({"content": [{"type": "text", "text": texte}, *(image(c) for c in images)], "isError": False})
        except Exception as e:  # toute erreur d'outil est renvoyée à l'IA sans arrêter le serveur
            texte = str(e) if isinstance(e, Erreur) else f"{type(e).__name__} : {e}"
            return repondre({"content": [{"type": "text", "text": texte}], "isError": True})
    return {"jsonrpc": "2.0", "id": ident, "error": {"code": -32601, "message": f"Méthode inconnue : {methode}"}}


def main():
    protocole = sys.stdout
    protocole.reconfigure(encoding="utf-8", newline="\n")
    sys.stdout = sys.stderr  # un travail en arrière-plan ne doit jamais écrire dans le protocole
    sys.stdin.reconfigure(encoding="utf-8")
    for ligne in sys.stdin:
        if not ligne.strip():
            continue
        try:
            reponse = traiter(json.loads(ligne))
        except (json.JSONDecodeError, AttributeError):
            reponse = {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "JSON illisible"}}
        if reponse is not None:
            protocole.write(json.dumps(reponse, ensure_ascii=False) + "\n")
            protocole.flush()


if __name__ == "__main__":
    main()
