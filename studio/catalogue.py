"""Direction artistique à la manière d'un « cinema studio » : genres, caméras, optiques, lumières.

Les fragments de prompt sont en anglais (les modèles d'image et de vidéo les suivent mieux) ;
les noms et descriptions restent en français.
"""

CAMERAS = {
    "fixe": ("Plan fixe posé", "locked-off static shot, subtle natural motion in the scene"),
    "travelling_avant": ("Travelling avant lent", "slow cinematic dolly in toward the subject"),
    "travelling_arriere": ("Travelling arrière qui révèle", "slow dolly out revealing the surroundings"),
    "panoramique": ("Panoramique horizontal", "smooth horizontal pan across the scene"),
    "bascule": ("Bascule de bas en haut", "gentle tilt up from the ground to the subject"),
    "orbite": ("Orbite autour du sujet", "smooth 180 degree orbit around the subject, stable horizon"),
    "drone_montant": ("Drone qui s'élève", "drone rising shot, revealing the whole site from above"),
    "drone_survol": ("Survol drone", "fast forward aerial flyover, wide parallax"),
    "suivi": ("Suivi du personnage", "tracking shot following the subject at walking pace"),
    "epaule": ("Caméra épaule documentaire", "handheld documentary camera, natural micro shake"),
    "rampe": ("Rampe de vitesse (ralenti cinématique)", "speed ramp: fast push in, dramatic slow motion, then whip forward"),
    "secousse_impact": ("Secousse d'impact", "camera shake on impact, decaying quickly"),
    "tonneau": ("Tonneau", "barrel roll camera rotation settling into a steady frame"),
    "zoom_brusque": ("Zoom brusque", "sudden crash zoom into the subject, then hold"),
    "temps_suspendu": ("Temps suspendu", "bullet time effect, camera circles a nearly frozen moment"),
    "point_bascule": ("Bascule de mise au point", "rack focus from foreground object to the subject"),
    "contre_plongee": ("Contre-plongée héroïque", "low angle hero shot, slow push in"),
    "panoramique_inverse": ("Panoramique inverse", "smooth horizontal pan from right to left"),
    "grue_descendante": ("Grue qui descend", "crane shot descending toward the subject"),
    "drone_fpv": ("Drone FPV", "dynamic FPV drone dive with a slight roll"),
    "camera_embarquee": ("Caméra embarquée sur le sujet", "body mounted camera, subject steady, background shaking"),
    "dezoom_brusque": ("Dézoom brusque", "sudden crash zoom out revealing the whole scene"),
    "travelling_compense": ("Travelling compensé (vertige)", "dolly zoom vertigo effect"),
    "cadre_penche": ("Cadre penché", "dutch angle, slow drift"),
    "bras_robot": ("Bras robotisé", "fast robotic arm move that stops sharply on the subject"),
}

OPTIQUES = {
    "naturel": ("Rendu naturel", "35mm lens, natural color, realistic skin texture, true-to-life contrast"),
    "pellicule": ("Pellicule chaude", "shot on 35mm film, warm tones, soft halation, fine grain"),
    "anamorphique": ("Cinéma anamorphique", "anamorphic lens, shallow depth of field, oval bokeh, subtle lens flare"),
    "studio_produit": ("Studio produit", "macro product photography, controlled softbox lighting, crisp reflections"),
    "telephone": ("Smartphone authentique", "filmed on a recent smartphone, vertical, unpolished authentic look"),
    "aerien": ("Aérien net", "aerial photography, deep focus, clear atmosphere, rich detail"),
    "contraste": ("Contraste brillant", "high contrast glossy look, deep blacks, 75mm lens"),
    "camescope": ("Caméscope d'époque", "retro DV camcorder footage, soft detail, scan lines"),
}

LUMIERES = {
    "heure_doree": ("Heure dorée", "golden hour sunlight, long soft shadows"),
    "plein_jour": ("Plein jour tropical", "bright tropical daylight, vivid sky, crisp shadows"),
    "ciel_couvert": ("Ciel couvert doux", "soft overcast light, saturated greens, no harsh shadows"),
    "nuit_neon": ("Nuit et néons", "night scene lit by neon signs and street lamps, wet reflections"),
    "fenetre": ("Lumière de fenêtre", "soft window light from the side, gentle falloff"),
    "studio": ("Studio trois points", "three-point studio lighting, clean background separation"),
}

GENRES = {
    "pub_produit": {"nom": "Publicité produit", "optique": "studio_produit", "lumiere": "studio",
                    "structure": "accroche visuelle, produit en gros plan, bénéfice montré en usage, preuve, appel à l'action"},
    "spot_immobilier": {"nom": "Spot immobilier", "optique": "aerien", "lumiere": "heure_doree",
                        "structure": "problème du public, vue du terrain, projection dans le futur logement, prix et facilités, appel à l'action"},
    "temoignage": {"nom": "Témoignage façon UGC", "optique": "telephone", "lumiere": "fenetre",
                   "structure": "accroche face caméra, situation avant, découverte, résultat, recommandation"},
    "court_recit": {"nom": "Court récit", "optique": "anamorphique", "lumiere": "heure_doree",
                    "structure": "situation, élément déclencheur, montée de tension, bascule, chute"},
    "coulisses": {"nom": "Coulisses d'agence", "optique": "pellicule", "lumiere": "plein_jour",
                  "structure": "arrivée, préparation, détails du métier, moment fort, résultat"},
    "recrutement": {"nom": "Annonce de recrutement", "optique": "naturel", "lumiere": "fenetre",
                    "structure": "accroche surprenante, poste, profil attendu, comment postuler"},
}

CONTEXTE_LOCAL = ("Setting and casting must be faithful to contemporary Cameroon (Douala, Yaoundé and their surroundings): "
                  "real architecture, red laterite soil, tropical vegetation, everyday modern clothing, dignified and natural people. "
                  "No stereotypes, no invented brand logos, no text rendered inside the image.")


def liste():
    return {"genres": {k: v["nom"] for k, v in GENRES.items()},
            "cameras": {k: v[0] for k, v in CAMERAS.items()},
            "optiques": {k: v[0] for k, v in OPTIQUES.items()},
            "lumieres": {k: v[0] for k, v in LUMIERES.items()}}


def prompt_image(plan, projet):
    morceaux = [plan["image"].strip().rstrip(".")]
    personnages = {p["id"]: p for p in projet.get("personnages", [])}
    for ident in plan.get("personnages", []):
        if ident in personnages:  # la même description à chaque plan stabilise le personnage
            morceaux.append(f"Character {ident}: {personnages[ident]['description']}")
    morceaux += [OPTIQUES[plan["optique"]][1], LUMIERES[plan["lumiere"]][1]]
    if projet.get("contexte_local", True):
        morceaux.append(CONTEXTE_LOCAL)
    return ". ".join(m.rstrip(".") for m in morceaux) + "."


def prompt_video(plan, projet):
    return (f"{plan['mouvement'].strip().rstrip('.')}. Camera: {CAMERAS[plan['camera']][1]}. "
            f"{OPTIQUES[plan['optique']][1]}. Keep faces, clothing and products identical to the first frame. No on-screen text.")
