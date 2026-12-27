"""Du brief au montage : découpage (studio.json), devis, génération reprenable et assemblage."""
import pathlib

from moteur.commun import Erreur, ecrire_json, lire_json, resoudre, sonder
from moteur import charte

from . import catalogue
from .openrouter import EchecVideo

CHAMPS_PLAN = ("titre", "image", "mouvement", "camera", "optique", "lumiere", "duree", "texte_ecran", "voix_off", "personnages")


def schema_decoupage():
    texte = {"type": "string"}
    objet = lambda props: {"type": "object", "properties": props, "required": list(props), "additionalProperties": False}
    plan = objet({
        "titre": texte, "image": texte, "mouvement": texte,
        "camera": {"type": "string", "enum": list(catalogue.CAMERAS)},
        "optique": {"type": "string", "enum": list(catalogue.OPTIQUES)},
        "lumiere": {"type": "string", "enum": list(catalogue.LUMIERES)},
        "duree": {"type": "number"}, "texte_ecran": texte, "voix_off": texte,
        "personnages": {"type": "array", "items": texte},
    })
    return objet({
        "titre": texte, "accroche": texte,
        "personnages": {"type": "array", "items": objet({"id": texte, "description": texte})},
        "plans": {"type": "array", "items": plan},
        "fin": objet({"accroche": texte, "accroche_accent": texte, "bouton": texte}),
    })


def consigne(genre, nombre, format_video, marque):
    g = catalogue.GENRES[genre]
    return (
        "Tu es réalisateur et directeur de la photographie pour une agence de Douala. "
        f"Prépare le découpage d'une vidéo « {g['nom']} » au format {format_video}, en {nombre} plans. "
        f"Structure attendue : {g['structure']}. "
        "Champs « image » et « mouvement » : en anglais, concrets, une seule action par plan ; « image » décrit la première image, "
        "« mouvement » ce qui bouge ensuite. Champs « texte_ecran », « voix_off », « titre », « accroche » et « fin » : "
        "en français clair, sans argot. « texte_ecran » tient en 6 mots au plus (vide si inutile). "
        "N'invente aucun prix, numéro, lieu, délai ou garantie absent du brief. "
        "Chaque personnage récurrent a un identifiant court et une description physique et vestimentaire précise en anglais. "
        f"Optique conseillée : {g['optique']} ; lumière conseillée : {g['lumiere']}. Marque : {marque}."
    )


def normaliser(projet):
    """Complète et vérifie un studio.json, qu'il vienne d'OpenRouter, d'une autre IA ou d'une personne."""
    genre = projet.get("genre", "pub_produit")
    if genre not in catalogue.GENRES:
        raise Erreur(f"Genre inconnu : {genre}. Choix : {', '.join(catalogue.GENRES)}")
    defauts = catalogue.GENRES[genre]
    if not projet.get("plans"):
        raise Erreur("studio.json ne contient aucun plan.")
    if len(projet["plans"]) > 20:
        raise Erreur("20 plans au maximum par projet.")
    for n, plan in enumerate(projet["plans"], 1):
        plan.setdefault("titre", f"Plan {n}")
        plan.setdefault("mouvement", "subtle natural motion")
        plan.setdefault("camera", "travelling_avant")
        plan.setdefault("optique", defauts["optique"])
        plan.setdefault("lumiere", defauts["lumiere"])
        plan.setdefault("duree", 4)
        plan.setdefault("texte_ecran", "")
        plan.setdefault("voix_off", "")
        plan.setdefault("personnages", [])
        if not str(plan.get("image", "")).strip():
            raise Erreur(f"Plan {n} : la description « image » est vide.")
        for champ, table in (("camera", catalogue.CAMERAS), ("optique", catalogue.OPTIQUES), ("lumiere", catalogue.LUMIERES)):
            if plan[champ] not in table:
                raise Erreur(f"Plan {n} : {champ} « {plan[champ]} » inconnu. Choix : {', '.join(table)}")
        plan["duree"] = min(max(float(plan["duree"]), 1.0), 15.0)
    projet.setdefault("genre", genre)
    projet.setdefault("format", "9:16")
    charte.format_video(projet["format"])
    return projet


def charger(dossier):
    return normaliser(lire_json(pathlib.Path(dossier) / "studio.json"))


def realiser(dossier, client, modele, brief, genre, nombre, format_video, marque=None, references=()):
    nom_marque = charte.charger_marque(marque, dossier)["nom"] if marque else "non précisée"
    images = [resoudre(r, dossier) for r in references]
    projet = client.structurer(modele, consigne(genre, nombre, format_video, nom_marque), f"Brief :\n{brief}",
                               "decoupage", schema_decoupage(), images=images)
    projet.update(genre=genre, format=format_video, marque=marque, brief=brief, references=[str(i) for i in images])
    normaliser(projet)
    ecrire_json(pathlib.Path(dossier) / "studio.json", projet)
    return projet


def fiches(dossier):
    """Fiches de prompts à copier dans Higgsfield ou tout autre générateur (aucune clé nécessaire)."""
    projet = charger(dossier)
    lignes = [f"# {projet.get('titre', 'Découpage')} ({projet['format']})", ""]
    for n, plan in enumerate(projet["plans"], 1):
        lignes += [f"## Plan {n} : {plan['titre']} ({plan['duree']:g} s)",
                   f"Caméra : {catalogue.CAMERAS[plan['camera']][0]} · {catalogue.OPTIQUES[plan['optique']][0]} · {catalogue.LUMIERES[plan['lumiere']][0]}",
                   "", "Première image :", "```", catalogue.prompt_image(plan, projet), "```",
                   "Animation :", "```", catalogue.prompt_video(plan, projet), "```"]
        if plan["voix_off"]:
            lignes.append(f"Voix off : {plan['voix_off']}")
        if plan["texte_ecran"]:
            lignes.append(f"Texte à l'écran : {plan['texte_ecran']}")
        lignes.append(f"Fichier attendu : studio/plan{n:02d}.png puis studio/plan{n:02d}.mp4")
        lignes.append("")
    sortie = pathlib.Path(dossier) / "fiches.md"
    sortie.write_text("\n".join(lignes), encoding="utf8")
    return sortie


def _fichier(sorties, n, extensions):
    return next((sorties / f"plan{n:02d}{e}" for e in extensions if (sorties / f"plan{n:02d}{e}").is_file()), None)


def duree_acceptee(voulue, permises):
    permises = sorted(d for d in permises or [] if d > 0)
    if not permises:
        return int(round(voulue))
    return next((d for d in permises if d >= voulue), permises[-1])


def travaux(dossier, quoi):
    """Liste de ce qui reste à générer (les fichiers déjà présents ne sont jamais repayés)."""
    projet = charger(dossier)
    sorties = pathlib.Path(dossier) / "studio"
    restants = []
    for n, plan in enumerate(projet["plans"], 1):
        if "images" in quoi and not _fichier(sorties, n, (".png", ".jpg", ".webp")):
            restants.append(("image", n, plan))
        if "videos" in quoi and not _fichier(sorties, n, (".mp4",)):
            restants.append(("video", n, plan))
    if "voix" in quoi and not (sorties / "voix.mp3").is_file() and any(p["voix_off"] for p in projet["plans"]):
        restants.append(("voix", 0, None))
    return projet, restants


def _tarif_seconde(sku, resolution):
    """Dollars par seconde. Les services nomment leurs tarifs chacun à leur façon ; un tarif au token reste inconnu."""
    dollars = [f"duration_seconds_without_audio_{resolution}", f"duration_seconds_{resolution}", f"duration_seconds_with_audio_{resolution}",
               "duration_seconds_without_audio", "duration_seconds", "duration_seconds_with_audio"]
    cents = [f"cents_per_video_output_second_{resolution}", f"cents_per_second_output_{resolution}", "cents_per_second_output"]
    return next((float(sku[k]) / d for d, cles in ((1, dollars), (100, cents)) for k in cles if k in sku), None)


def devis(restants, client, reglages, resolution="720p", format_video="9:16"):
    """Estimation d'après les tarifs publiés. Un tarif au token ou non reconnu est déclaré inconnu."""
    lignes, total, inconnus = [], 0.0, 0
    tarif_image, videos = None, None
    for genre, n, plan in restants:
        cout, detail = None, ""
        if genre == "image":
            if tarif_image is None:
                points = client.tarifs_image(reglages[f"{client.PREFIXE}_MODELE_IMAGE"])
                prix = [t["cost_usd"] for p in points for t in p.get("pricing", []) if t.get("billable") == "output_image" and t.get("unit") == "image"]
                tarif_image = max(prix) if prix else -1
            cout = tarif_image if tarif_image >= 0 else None
            detail = reglages[f"{client.PREFIXE}_MODELE_IMAGE"]
        elif genre == "video":
            if videos is None:
                videos = {m["id"]: m for m in client.modeles("video")}
            modele = videos.get(reglages[f"{client.PREFIXE}_MODELE_VIDEO"])
            if modele is None:
                raise Erreur(f"Modèle vidéo inconnu chez {client.NOM} : {reglages[client.PREFIXE + '_MODELE_VIDEO']}. Voir « studio modeles --type video ».")
            secondes = duree_acceptee(plan["duree"], modele.get("supported_durations"))
            sku = modele.get("pricing_skus") or {}
            permis = modele.get("supported_aspect_ratios")
            if permis and format_video not in permis:
                raise Erreur(f"{modele['id']} ne fait pas de vidéo en {format_video}. Formats : {', '.join(permis)}. Garder les images fixes animées au montage, ou changer de format.")
            tarif = _tarif_seconde(sku, resolution)
            if tarif is not None:
                cout = tarif * secondes + float(sku.get("cents_per_image_input", 0)) / 100
            detail = f"{modele['id']}, {secondes} s"
        else:
            detail = reglages[f"{client.PREFIXE}_MODELE_VOIX"] or "modèle voix non réglé"
        lignes.append({"type": genre, "plan": n or None, "modele": detail, "usd": None if cout is None else round(cout, 3)})
        if cout is None:
            inconnus += 1
        else:
            total += cout
    return {"service": client.NOM, "lignes": lignes, "total_connu_usd": round(total, 3), "elements_au_cout_inconnu": inconnus}


def produire(dossier, quoi, client, reglages, confirmer=False, budget=None, resolution="720p", suivi=print):
    dossier = pathlib.Path(dossier).resolve()
    projet, restants = travaux(dossier, quoi)
    if not restants:
        return {"message": "Tout est déjà généré.", "devis": None}
    estimation = devis(restants, client, reglages, resolution, projet["format"])
    if not confirmer:
        return {"message": "Devis seulement : rien n'a été généré. Relance avec --confirmer pour dépenser des crédits.", "devis": estimation}
    if budget is not None:
        if estimation["elements_au_cout_inconnu"]:
            raise Erreur("Budget impossible à garantir : certains coûts sont inconnus. Retire --budget ou change de modèle.")
        if estimation["total_connu_usd"] > budget:
            raise Erreur(f"Devis de {estimation['total_connu_usd']} $ supérieur au budget de {budget} $.")
    client.exiger_cle()
    sorties = dossier / "studio"
    sorties.mkdir(exist_ok=True)
    journal = sorties / "travaux.json"
    en_cours = lire_json(journal) if journal.is_file() else {}
    faits = []
    modeles_video = {m["id"]: m for m in client.modeles("video")} if any(g == "video" for g, _, _ in restants) else {}
    for genre, n, plan in sorted(restants, key=lambda t: ("image", "video", "voix").index(t[0])):
        if genre == "image":
            suivi(f"Image du plan {n}...")
            references = [pathlib.Path(r) for r in projet.get("references", []) if pathlib.Path(r).is_file()]
            premiere = _fichier(sorties, 1, (".png", ".jpg", ".webp"))
            if premiere and n > 1 and plan["personnages"]:
                references.append(premiere)  # ancre visuelle pour garder les mêmes personnages
            faits.append(str(client.image(reglages[f"{client.PREFIXE}_MODELE_IMAGE"], catalogue.prompt_image(plan, projet),
                                          sorties / f"plan{n:02d}", projet["format"], references[:3])))
        elif genre == "video":
            suivi(f"Vidéo du plan {n}...")
            nom = f"plan{n:02d}"
            if nom not in en_cours:  # un travail déjà lancé est repris, jamais relancé
                modele = modeles_video.get(reglages[f"{client.PREFIXE}_MODELE_VIDEO"], {})
                en_cours[nom] = client.lancer_video(
                    reglages[f"{client.PREFIXE}_MODELE_VIDEO"], catalogue.prompt_video(plan, projet),
                    duree_acceptee(plan["duree"], modele.get("supported_durations")), projet["format"],
                    _fichier(sorties, n, (".png", ".jpg", ".webp")), resolution=resolution)
                ecrire_json(journal, en_cours)
            try:
                chemin, cout = client.attendre_video(en_cours[nom], sorties / f"{nom}.mp4", suivi=suivi)
            except EchecVideo:
                en_cours.pop(nom)
                ecrire_json(journal, en_cours)
                raise
            faits.append(str(chemin))
        else:
            if not reglages[f"{client.PREFIXE}_MODELE_VOIX"]:
                if client.PREFIXE == "GEMINI":
                    client.voix("", "", "", "")  # dit pourquoi et quoi faire
                raise Erreur("Règle OPENROUTER_MODELE_VOIX (et OPENROUTER_VOIX) dans .env. Voir « studio modeles --type voix ».")
            suivi("Voix off...")
            texte = " ".join(p["voix_off"] for p in projet["plans"] if p["voix_off"])
            faits.append(str(client.voix(reglages[f"{client.PREFIXE}_MODELE_VOIX"], reglages[f"{client.PREFIXE}_VOIX"], texte, sorties / "voix.mp3")))
    return {"message": f"{len(faits)} fichier(s) généré(s).", "fichiers": faits, "devis": estimation}


def assembler(dossier):
    """Construit montage.json à partir des médias du studio (générés ici ou importés d'ailleurs)."""
    dossier = pathlib.Path(dossier).resolve()
    projet = charger(dossier)
    sorties = dossier / "studio"
    plans, calques, manquants, t = [], [], [], 0.0
    for n, plan in enumerate(projet["plans"], 1):
        media = _fichier(sorties, n, (".mp4", ".png", ".jpg", ".webp"))
        duree = plan["duree"]
        if media is None:
            manquants.append(n)
            plans.append({"type": "titre", "surtitre": f"Plan {n} à générer", "texte": plan["titre"], "debut": round(t, 3), "duree": duree})
        else:
            element = {"type": "video" if media.suffix == ".mp4" else "image", "fichier": f"studio/{media.name}",
                       "debut": round(t, 3), "duree": duree, "transition": "coupe" if n == 1 else "fondu"}
            if media.suffix == ".mp4":
                element["duree"] = duree = round(min(duree, sonder(media)["duree"]), 3)
                element["zoom"] = "aucun"
            else:
                element["camera"] = plan["camera"]  # image fixe : le mouvement est simulé au montage
            plans.append(element)
        if plan["texte_ecran"]:
            calques.append({"type": "texte", "texte": plan["texte_ecran"], "position": "haut",
                            "debut": round(t + 0.15, 3), "duree": round(max(duree - 0.3, 0.5), 3)})
        t += duree
    fin = {k: v for k, v in (projet.get("fin") or {}).items() if v}
    if fin:
        plans.append({"type": "fin", "debut": round(t, 3), "duree": 4.0, **fin})
    montage = {"titre": projet.get("titre", dossier.name), "marque": projet.get("marque"), "format": projet["format"],
               "ips": 30, "plans": plans, "calques": calques}
    if (sorties / "voix.mp3").is_file():
        montage["voix"] = {"fichier": "studio/voix.mp3"}
    cible = dossier / "montage.json"
    if cible.is_file():
        cible.replace(dossier / "montage.precedent.json")
    ecrire_json(cible, montage)
    return {"montage": str(cible), "plans_sans_media": manquants}
