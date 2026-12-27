"""Compile un montage résolu en une composition HyperFrames unique (projet/index.html).

Une seule composition et une seule timeline : pas de sous-compositions, donc aucun identifiant à faire
correspondre entre fichiers. GSAP, polices et motion sont copiés dans le projet (rendu hors ligne).
"""
import html
import json
import shutil

from . import cameras, charte, montage as lecture, styles, texte
from .commun import EXT_IMAGE, EXT_VIDEO, RACINE, Erreur, deposer_media, gif_en_video

E = lambda v: html.escape(str(v), quote=True)

COMBINE = ('<svg viewBox="0 0 24 24"><path d="M6.6 10.8c1.4 2.8 3.8 5.2 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20'
           'c0 .6-.4 1-1 1C10.600 21 3 13.400 3 4c0-.6.4-1 1-1h3.500c.6 0 1 .4 1 1 0 1.3.2 2.500.6 3.600.1.3 0 .7-.2 1z"/></svg>')

POSITIONS = {
    "haut": ("flex-start", "center"), "haut_gauche": ("flex-start", "flex-start"), "haut_droite": ("flex-start", "flex-end"),
    "centre": ("center", "center"), "gauche": ("center", "flex-start"), "droite": ("center", "flex-end"),
    "bas": ("flex-end", "center"), "bas_gauche": ("flex-end", "flex-start"), "bas_droite": ("flex-end", "flex-end"),
}


class Compositeur:
    def __init__(self, montage, projet):
        self.m = montage
        self.projet = projet
        self.fmt = charte.format_video(montage["format"])
        self.L, self.H = self.fmt["largeur"], self.fmt["hauteur"]
        self.marges = self.fmt["marges"]
        self.marque = charte.charger_marque(montage["marque"], montage["dossier"])
        self.html, self.js = [], []
        self._ids = 0
        self._piste = 0

    # ---- petits outils
    def uid(self, prefixe):
        self._ids += 1
        return f"{prefixe}{self._ids}"

    def media(self, chemin):
        return "medias/" + deposer_media(chemin, self.projet / "medias").name

    def minutage(self, debut, duree):
        self._piste += 1
        return f'data-start="{debut:.3f}" data-duration="{duree:.3f}" data-track-index="{self._piste}"'

    def tw(self, methode, cible, *args, a=None):
        """Ajoute une instruction GSAP : tw('fromTo', '#x', {...}, {...}, a=1.2)."""
        morceaux = [json.dumps(cible)] + [json.dumps(x, ensure_ascii=False) for x in args]
        if a is not None:
            morceaux.append(f"{max(0.0, a):.3f}")
        self.js.append(f"tl.{methode}({','.join(morceaux)});")

    def clip(self, ident, debut, duree, z, contenu, classe="couche"):
        self.html.append(f'<div id="{ident}" class="clip {classe}" {self.minutage(debut, duree)} style="z-index:{z}">{contenu}</div>')

    def video(self, ident, chemin, debut, duree, depuis=0.0, cadrage=None, ajustement=None):
        style = []
        if cadrage:
            style.append(f"object-position:{E(cadrage)}")
        if ajustement == "contenir":
            style.append("object-fit:contain")
        return (f'<video id="{ident}" class="clip" src="{self.media(chemin)}" muted playsinline {self.minutage(debut, duree)} '
                f'data-media-start="{float(depuis):.3f}" style="{";".join(style)}"></video>')

    def audio(self, chemin, debut, duree, depuis=0.0, volume=1.0):
        ident = self.uid("son")
        self.html.append(f'<audio id="{ident}" src="{self.media(chemin)}" {self.minutage(debut, duree)} '
                         f'data-media-start="{float(depuis):.3f}" data-volume="{float(volume):.3f}"></audio>')

    def visuel(self, chemin, debut, duree, depuis=0.0, cadrage=None, ajustement=None):
        """Image ou vidéo remplissant son conteneur."""
        if chemin.suffix.lower() == ".gif":
            chemin, depuis = gif_en_video(chemin, duree + depuis, self.projet / "medias", self.marque["couleurs"]["fond"]), depuis
        ext = chemin.suffix.lower()
        if ext in EXT_VIDEO:
            return self.video(self.uid("v"), chemin, debut, duree, depuis, cadrage, ajustement)
        if ext not in EXT_IMAGE:
            raise Erreur(f"Format visuel non pris en charge : {chemin.name}")
        style = (f"object-position:{E(cadrage)};" if cadrage else "") + ("object-fit:contain" if ajustement == "contenir" else "")
        ident = self.uid("i")
        return f'<img id="{ident}" class="clip media" src="{self.media(chemin)}" alt="" {self.minutage(debut, duree)} style="{style}">'

    def zone(self, plein=False):
        h, d, b, g = self.marges
        return "inset:0" if plein else f"top:{h}px;right:{d}px;bottom:{b}px;left:{g}px"

    def apparition(self, cible, debut, y=60, retard=0.0):
        if debut + retard < 0.05:
            # la première image sert de miniature sur les réseaux : le texte d'ouverture y est déjà lisible
            self.tw("fromTo", cible, {"scale": 1.04}, {"scale": 1, "duration": 0.6, "ease": "power2.out"}, a=0)
            return
        self.tw("fromTo", cible, {"opacity": 0, "y": y}, {"opacity": 1, "y": 0, "duration": 0.42, "ease": "power3.out"}, a=debut + retard)

    def accentuer(self, phrase, accents):
        cibles = {texte.cle(a) for mot in accents or [] for a in str(mot).split()}
        return " ".join(f'<span class="acc">{E(w)}</span>' if texte.cle(w) in cibles else E(w) for w in str(phrase).split())

    # ---- rush principal : image + son qui continue sous les B-rolls
    def principal(self):
        p = self.m["principal"]
        if not p:
            return
        duree = p["duree"]
        self.html.append(f'<div id="principal" class="enveloppe" data-layout-allow-overflow style="z-index:5">'
                         f'{self.video("principal-video", p["chemin"], 0, duree, p["depuis"], p.get("cadrage"))}</div>')
        if p["son"]:
            self.audio(p["chemin"], 0, duree, p["depuis"], p.get("volume", 1.0))
        zoom = float(p.get("zoom", 1.08))
        origine = p.get("cadrage") or "50% 35%"
        self.js.append(f'gsap.set("#principal",{{transformOrigin:{json.dumps(origine)}}});')
        for i, instant in enumerate([0.0] + p["coupes"]):
            self.tw("set", "#principal", {"scale": zoom if i % 2 else 1.0}, a=instant)

    # ---- plans (B-roll, cartes, fin)
    def plan(self, p, rang):
        ident, debut, duree, genre = f"plan{rang}", p["debut"], p["duree"], p["type"]
        z = 10 + rang
        getattr(self, f"plan_{genre}")(ident, p, debut, duree, z)
        self.transition(ident, p.get("transition", "coupe"), debut, z)
        if p.get("son") and p.get("_info", {}).get("son"):
            self.audio(p["fichier_chemin"], debut, duree, p.get("depuis", 0), p.get("volume", 1.0))

    def transition(self, ident, genre, a, z):
        if genre == "coupe":
            return
        if genre not in cameras.TRANSITIONS:
            raise Erreur(f"Transition inconnue : {genre}. Choix : {', '.join(cameras.TRANSITIONS)}.")
        if genre in cameras.MOUVEMENTS_TRANSITION:
            depart, arrivee, duree, ease = cameras.MOUVEMENTS_TRANSITION[genre]
            self.tw("fromTo", f"#{ident}", depart, {**arrivee, "duration": duree, "ease": ease}, a=a)
        if genre in cameras.ECLATS_TRANSITION:
            fond, depart, arrivee, duree = cameras.ECLATS_TRANSITION[genre]
            eclair = self.uid("eclat")
            self.html.append(f'<div id="{eclair}" class="flash" data-layout-allow-overflow style="z-index:{z};background:{fond}"></div>')
            self.tw("fromTo", f"#{eclair}", depart, {**arrivee, "duration": duree, "ease": "power2.out", "immediateRender": False}, a=a)

    # ---- scènes en motion design : une seule toile pour tout le film, repeinte à chaque image
    def scenes(self):
        scenes = [p for p in self.m["plans"] if p["type"] == "scene"]
        if not scenes:
            return
        chemins = styles.images_de(self.m, self.marque, scenes)
        images = {nom: f"scene-image{i}" for i, nom in enumerate(chemins)}
        for nom, chemin in chemins.items():
            self.html.append(f'<img id="{images[nom]}" class="source-scene" src="{self.media(chemin)}" alt="">')
        film = []
        for s in scenes:
            nomme = {c: str(s[f"{c}_chemin"]) for c in styles.CHAMPS_IMAGE if s.get(f"{c}_chemin")}
            tenue = 0 if s.get("transparent") else round(self.duree_a_l_ecran(s) - s["duree"], 3)  # sous l'entrée du plan suivant
            film.append({**s, **nomme, **({"tenue": tenue} if tenue > 0 else {})})
        # une scène transparente passe devant les plans ; sinon la toile reste dessous, pour que les transitions la recouvrent
        z = 200 if any(s.get("transparent") for s in scenes) else 9
        self.html.append(f'<canvas id="scenes" width="{self.L}" height="{self.H}" data-layout-ignore style="position:absolute;inset:0;width:{self.L}px;height:{self.H}px;z-index:{z}"></canvas>')
        donnees = json.dumps(styles.donnees_film(self.m, self.marque, film), ensure_ascii=False)
        self.js.append(f'IMPRVD_STYLES.brancher(tl,{{toile:document.getElementById("scenes"),donnees:{donnees},images:{json.dumps(images, ensure_ascii=False)},duree:{self.m["duree"]:.3f}}});')

    def mouvement(self, cible, genre, debut, duree):
        etats = {"avant": (1.0, 1.1), "arriere": (1.1, 1.0), "aucun": None}
        if genre not in etats:
            raise Erreur(f"Zoom inconnu : {genre}. Choix : avant, arriere, aucun.")
        if etats[genre]:
            self.tw("fromTo", cible, {"scale": etats[genre][0]}, {"scale": etats[genre][1], "duration": duree, "ease": "none", "immediateRender": False}, a=debut)

    def plan_video(self, ident, p, debut, duree, z):
        interne = f"{ident}-m"
        media = self.visuel(p["fichier_chemin"], debut, duree, p.get("depuis", 0), p.get("cadrage"), p.get("ajustement"))
        self.html.append(f'<div id="{ident}" class="enveloppe" data-layout-allow-overflow style="z-index:{z}"><div id="{interne}" class="enveloppe" data-layout-allow-overflow>{media}</div></div>')
        if p.get("camera"):
            cameras.animer(self.tw, f"#{interne}", p["camera"], debut, duree)
        else:
            self.mouvement(f"#{interne}", p.get("zoom", "avant"), debut, duree)
        if p.get("optique"):
            self.clip(f"{ident}-optique", debut, duree, z, cameras.voiles_html(p["optique"]))

    plan_image = plan_video

    def _fond(self, ident, p, debut, duree, z, voile=True):
        """Fond d'une carte : média assombri ou couleur de marque. Renvoie True si un média est utilisé."""
        if not p.get("fond_media_chemin"):
            return False
        media = self.visuel(p["fond_media_chemin"], debut, duree, p.get("depuis", 0))
        self.html.append(f'<div id="{ident}-fond" class="enveloppe" data-layout-allow-overflow style="z-index:{z}">{media}</div>')
        if voile:
            self.clip(f"{ident}-voile", debut, duree, z, '<div class="voile"></div>')
        return True

    def plan_titre(self, ident, p, debut, duree, z):
        sur_media = self._fond(ident, p, debut, duree, z)
        morceaux = []
        if p.get("surtitre"):
            morceaux.append(f'<div class="surtitre">{E(p["surtitre"])}</div>')
        morceaux.append(f'<div class="gros-titre">{self.accentuer(p.get("texte", ""), p.get("accents"))}</div>')
        if p.get("sous_titre"):
            morceaux.append(f'<div class="sous-titre-carte">{E(p["sous_titre"])}</div>')
        classe = "couche sur-media" if sur_media else "couche fond-marque"
        self.clip(ident, debut, duree, z, f'<div id="{ident}-c" class="dedans" style="{self.zone()}">{"".join(morceaux)}</div>', classe)
        self.apparition(f"#{ident}-c", debut)

    def plan_citation(self, ident, p, debut, duree, z):
        sur_media = self._fond(ident, p, debut, duree, z)
        auteur = f'<div class="auteur">— {E(p["auteur"])}</div>' if p.get("auteur") else ""
        corps = (f'<div id="{ident}-c" class="dedans" style="{self.zone()}"><div class="guillemet">“</div>'
                 f'<div class="citation">{self.accentuer(p.get("texte", ""), p.get("accents"))}</div>{auteur}</div>')
        self.clip(ident, debut, duree, z, corps, "couche sur-media" if sur_media else "couche fond-marque")
        self.apparition(f"#{ident}-c", debut)

    def plan_mots(self, ident, p, debut, duree, z):
        """Très gros mots, chacun apparaissant au moment où il est dit."""
        sur_media = self._fond(ident, p, debut, duree, z)
        self.clip(ident, debut, duree, z, "", "couche" if sur_media else "couche fond-marque")
        fin = debut + p.get("duree_prevue", duree)
        dits = [m for m in self.m["mots"] if debut - 0.05 <= m["s"] < fin - 0.05]
        if not dits:
            raise Erreur(f"Plan « mots » à {debut:.2f} s : aucun mot n'est dit pendant ce plan (vérifie la transcription).")
        groupes = texte.grouper(dits, max_caracteres=int(p.get("max_caracteres", 18)), max_mots=int(p.get("par_ecran", 3)))
        accents = {texte.cle(a) for a in p.get("accents", [])}
        classe = "couche sur-media" if sur_media else "couche"
        for i, (groupe, (a, b)) in enumerate(zip(groupes, texte.fenetres(groupes, maintien=duree))):
            a, b = max(a, debut), min(b if i + 1 < len(groupes) else debut + duree, debut + duree)
            spans = []
            for j, mot in enumerate(groupe):
                cible = f"{ident}-g{i}-{j}"
                accent = " acc" if texte.cle(mot["w"]) in accents else ""
                spans.append(f'<span class="mot-geant{accent}" id="{cible}">{E(mot["w"].upper())}</span>')
                self.tw("fromTo", f"#{cible}", {"opacity": 0, "y": 70}, {"opacity": 1, "y": 0, "duration": 0.2, "ease": "back.out(1.7)"},
                        a=max(a, mot["s"]))
            self.clip(f"{ident}-g{i}", a, b - a, z,
                      f'<div class="dedans" style="{self.zone()}"><div class="gros-titre">{" ".join(spans)}</div></div>', classe)

    def plan_trois_bandes(self, ident, p, debut, duree, z):
        sens = "column" if self.H >= self.L else "row"
        depuis = p.get("depuis") if isinstance(p.get("depuis"), list) else []
        bandes = "".join(
            f'<div class="bande" id="{ident}-b{i}">{self.visuel(c, debut, duree, depuis[i] if i < len(depuis) else 0)}</div>'
            for i, c in enumerate(p["chemins"]))
        self.html.append(f'<div id="{ident}" class="enveloppe" data-layout-allow-overflow style="z-index:{z}"><div class="bandes" id="{ident}-fb" style="flex-direction:{sens};opacity:0">{bandes}</div></div>')
        self.tw("set", f"#{ident}-fb", {"opacity": 1}, a=debut)
        self.tw("set", f"#{ident}-fb", {"opacity": 0}, a=debut + duree)
        for i in range(len(p["chemins"])):
            self.tw("fromTo", f"#{ident}-b{i}", {"xPercent": 100 if i % 2 == 0 else -100},
                    {"xPercent": 0, "duration": 0.35, "ease": "power3.out", "immediateRender": False}, a=debut + i * 0.09)

    def plan_motion(self, ident, p, debut, duree, z):
        sur_media = self._fond(ident, p, debut, duree, z, voile=bool(p.get("voile", False)))
        fond = "" if sur_media or p.get("fond") == "transparent" else " fond-marque"
        self.clip(ident, debut, duree, z, f'<div id="{ident}-mo" class="couche"></div>', "couche" + fond)
        self.brancher_motion(f"{ident}-mo", p, debut, duree)

    def brancher_motion(self, ident, p, debut, duree):
        options = {"nom": p.get("composant", ""), "props": p.get("props", {}), "debut": debut, "duree": duree,
                   "fps": self.m["ips"], "largeur": self.L, "hauteur": self.H}
        self.js.append(f'IMPRVD.brancher(tl,{{el:document.getElementById({json.dumps(ident)}),...{json.dumps(options, ensure_ascii=False)}}});')

    def plan_fin(self, ident, p, debut, duree, z):
        contact = self.marque.get("contact", {})
        blocs = []
        logo = p.get("logo_chemin") or (self.marque["_dossier"] / self.marque["logo"] if self.marque.get("logo") else None)
        if logo:
            blocs.append(f'<img class="fin-logo" src="{self.media(logo)}" alt="">')
        else:
            blocs.append(f'<div class="fin-nom">{E(self.marque["nom"])}</div>')
        if p.get("accroche") or p.get("accroche_accent"):
            blocs.append(f'<div class="fin-accroche">{E(p.get("accroche", ""))} <span>{E(p.get("accroche_accent", ""))}</span></div>')
        if p.get("chapeau"):
            blocs.append(f'<div class="fin-chapeau">{E(p["chapeau"])}</div>')
        if p.get("prix"):
            prix = str(p["prix"])
            corps = min(148, int((self.L - 160) / max(len(prix), 1) / 0.66))
            blocs.append(f'<div class="fin-prix" style="font-size:{corps}px">{E(prix)}</div><div class="fin-devise">{E(p.get("devise", "FCFA"))}</div>')
        if p.get("encadre"):
            etapes = "".join(f"<div>{E(x)}</div>" for x in p["encadre"].get("etapes", [])[:4])
            blocs.append(f'<div class="fin-encadre"><strong>{E(p["encadre"].get("texte", ""))}</strong>'
                         + (f'<div class="fin-etapes">{etapes}</div>' if etapes else "") + "</div>")
        if p.get("avantages"):
            blocs.append('<div class="fin-avantages">' + "".join(f"<div>{E(x)}</div>" for x in p["avantages"][:4]) + "</div>")
        if p.get("lieu"):
            blocs.append(f'<div class="fin-lieu">{E(p["lieu"])}</div>')
        numero = p.get("telephone", contact.get("telephone", ""))
        bouton = ""
        if numero or p.get("bouton"):
            bouton = (f'<div class="fin-bas"><div class="fin-bouton" id="{ident}-bt"><small>{E(p.get("bouton", "Contactez-nous"))}</small>'
                      + (f"<b>{E(numero)}</b>" if numero else "") + "</div></div>")
        # En format court, les blocs sont réduits pour tenir au-dessus du bouton.
        echelle = {"9:16": 1.0, "4:5": 0.68, "1:1": 0.56, "16:9": 0.56}[self.m["format"]]
        pied = ""
        if p.get("image_chemin") and echelle == 1.0:
            pied = f'<div class="fin-pied"><img src="{self.media(p["image_chemin"])}" alt=""></div>'
        elements = "".join(f'<div class="{ident}-l" style="display:flex;flex-direction:column;align-items:center;width:100%">{b}</div>' for b in blocs)
        style_corps = "" if echelle == 1.0 else f"zoom:{echelle};top:60px"
        self.clip(ident, debut, duree, z, f'<div class="fin" data-layout-allow-safe-zone>{pied}<div class="fin-corps" style="{style_corps}">{elements}</div>{bouton}</div>')
        self.tw("fromTo", f".{ident}-l", {"opacity": 0, "y": 46},
                {"opacity": 1, "y": 0, "duration": 0.4, "ease": "power3.out", "stagger": 0.1}, a=debut + 0.05)
        if bouton:
            self.tw("fromTo", f"#{ident}-bt", {"scale": 0}, {"scale": 1, "duration": 0.5, "ease": "back.out(1.8)"}, a=debut + 0.7)
            battements = max(0, int((duree - 1.5) / 0.9) * 2 - 1)
            if battements > 0:
                self.tw("to", f"#{ident}-bt", {"scale": 1.06, "duration": 0.45, "yoyo": True, "repeat": battements, "ease": "sine.inOut"}, a=debut + 1.4)

    # ---- calques par-dessus les plans
    def calque(self, c, rang):
        ident, debut, duree, genre = f"calque{rang}", c["debut"], c["duree"], c["type"]
        z = 300 + rang
        if genre == "motion":
            self.clip(ident, debut, duree, z, f'<div id="{ident}-mo" class="couche"></div>')
            self.brancher_motion(f"{ident}-mo", c, debut, duree)
            return
        position = c.get("position", {"appel": "centre", "notification": "haut", "vignette": "bas_droite",
                                      "badge": "haut", "decoupe": "bas", "texte": "centre"}[genre])
        if position not in POSITIONS:
            raise Erreur(f"Position inconnue : {position}. Choix : {', '.join(POSITIONS)}")
        vertical, horizontal = POSITIONS[position]
        h, d, b, g = self.marges
        cote = max(d, g) if horizontal == "center" else None
        zone = f"top:{h}px;bottom:{b}px;left:{cote or g}px;right:{cote or d}px"
        cadre = f'class="place" style="{zone};flex-direction:column;justify-content:{vertical};align-items:{horizontal}"'
        corps = getattr(self, f"calque_{genre}")(ident, c, debut, duree)
        enveloppe = f'<div {cadre}><div id="{ident}-c" style="max-width:100%">{corps}</div></div>'
        if genre == "vignette":
            # la vidéo porte son propre minutage : son conteneur ne doit pas être minuté
            self.html.append(f'<div id="{ident}" class="couche" style="z-index:{z};pointer-events:none">{enveloppe}</div>')
            self.tw("set", f"#{ident}", {"opacity": 0}, a=0)
            self.tw("set", f"#{ident}", {"opacity": 1}, a=debut)
            self.tw("set", f"#{ident}", {"opacity": 0}, a=debut + duree)
        else:
            self.clip(ident, debut, duree, z, enveloppe)
        depart = {"notification": {"opacity": 0, "y": -140}, "appel": {"opacity": 0, "scale": 0.75},
                  "decoupe": {"opacity": 0, "scale": 0.4, "rotation": -7}}.get(genre, {"opacity": 0, "scale": 0.82})
        arrivee = {k: (1 if k in ("opacity", "scale") else 0) for k in depart}
        self.tw("fromTo", f"#{ident}-c", depart, {**arrivee, "duration": 0.4, "ease": "back.out(1.6)", "immediateRender": False}, a=debut)
        if duree > 0.9:
            self.tw("to", f"#{ident}-c", {"opacity": 0, "duration": 0.18}, a=debut + duree - 0.18)

    def calque_appel(self, ident, c, debut, duree):
        nom = c.get("nom", "Appel entrant")
        photo = (f'<img class="appel-photo" src="{self.media(c["photo_chemin"])}" alt="">' if c.get("photo_chemin")
                 else f'<div class="appel-photo">{E(nom[:1].upper())}</div>')
        secousses = max(0, int(duree / 0.14) - 4)
        self.tw("fromTo", f"#{ident}-ok", {"rotation": -9}, {"rotation": 9, "duration": 0.07, "yoyo": True, "repeat": secousses, "immediateRender": False}, a=debut + 0.45)
        return (f'<div class="appel">{photo}<b>{E(nom)}</b><small>{E(c.get("sous_titre", "mobile"))}</small>'
                f'<div class="appel-actions"><div><span class="rond non">{COMBINE}</span>Refuser</div>'
                f'<div><span class="rond oui" id="{ident}-ok">{COMBINE}</span>Répondre</div></div></div>')

    def calque_notification(self, ident, c, debut, duree):
        application = c.get("application", "Message")
        icone = f'<img src="{self.media(c["image_chemin"])}" alt="">' if c.get("image_chemin") else E(application[:1].upper())
        return (f'<div class="notif"><div class="notif-icone">{icone}</div><div class="notif-texte">'
                f'<div class="notif-tete"><span>{E(application)}</span><span>{E(c.get("heure", "maintenant"))}</span></div>'
                f'<b>{E(c.get("titre", ""))}</b><p>{E(c.get("message", ""))}</p></div></div>')

    def calque_vignette(self, ident, c, debut, duree):
        largeur = round(self.L * min(max(float(c.get("largeur", 0.36)), 0.15), 0.9))
        info = c.get("_info")
        ratio = info["hauteur"] / info["largeur"] if info and info["largeur"] else 16 / 9
        hauteur = round(min(largeur * ratio, self.H * 0.55))
        media = self.visuel(c["fichier_chemin"], debut, duree, c.get("depuis", 0), c.get("cadrage"))
        if c.get("son") and info and info["son"]:
            self.audio(c["fichier_chemin"], debut, duree, c.get("depuis", 0), c.get("volume", 1.0))
        return f'<div class="vignette" style="width:{largeur}px;height:{hauteur}px">{media}</div>'

    def calque_badge(self, ident, c, debut, duree):
        return f'<div class="badge">{E(c.get("texte", ""))}</div>'

    def calque_texte(self, ident, c, debut, duree):
        taille = f' style="font-size:{int(c["taille"])}px"' if c.get("taille") else ""
        return f'<div class="texte-libre"{taille}>{self.accentuer(c.get("texte", ""), c.get("accents"))}</div>'

    def calque_decoupe(self, ident, c, debut, duree):
        largeur = round(self.L * min(max(float(c.get("largeur", 0.7)), 0.15), 1.0))
        return f'<div class="decoupe" style="width:{largeur}px"><img src="{self.media(c["fichier_chemin"])}" alt=""></div>'

    # ---- habillage permanent
    def habillage(self):
        hab, total = self.m["habillage"], self.m["duree"]
        fins = [p["debut"] for p in self.m["plans"] if p["type"] == "fin"]
        jusqua = min(fins) if fins else total  # la carte de fin porte déjà la marque et le contact
        h, d, b, g = self.fmt["habillage"]
        if hab.get("cadre_image"):
            self.clip("cadre-image", 0, jusqua, 600, f'<img class="media" src="{self.media(hab["cadre_chemin"])}" alt="">')
        if hab.get("cadre_rec"):
            options = hab["cadre_rec"] if isinstance(hab["cadre_rec"], dict) else {}
            self.clip("cadre-rec", 0, jusqua, 601,
                      f'<div class="rec" style="top:{max(34, h - 50)}px;left:34px;right:34px;bottom:{max(34, b - 140)}px">'
                      f'<div class="rec-etat"><i id="rec-point"></i>{E(options.get("texte", "REC"))}</div>'
                      f'<div class="rec-pile"><i></i></div></div>')
            fois = max(0, int(jusqua / 0.6) - 1)
            self.tw("to", "#rec-point", {"opacity": 0.15, "duration": 0.6, "yoyo": True, "repeat": fois, "ease": "steps(1)"}, a=0)
        filigrane = hab.get("filigrane")
        if filigrane:
            options = filigrane if isinstance(filigrane, dict) else {}
            logo = options.get("logo_chemin") or (self.marque["_dossier"] / self.marque["logo"] if self.marque.get("logo") else None)
            interieur = f'<img src="{self.media(logo)}" alt="">' if logo else f'<span>{E(options.get("texte", self.marque["nom"]))}</span>'
            gauche = options.get("position") == "haut_gauche"
            cote = f"left:{g}px" if gauche else f"right:{d}px"
            self.clip("filigrane", 0, jusqua, 602,
                      f'<div class="place filigrane" data-layout-allow-safe-zone style="top:{h}px;{cote};opacity:{float(options.get("opacite", 0.9))}">{interieur}</div>')
        contact = hab.get("contact")
        if contact:
            options = contact if isinstance(contact, dict) else {}
            numero = options.get("numero") or self.marque.get("contact", {}).get("whatsapp") or self.marque.get("contact", {}).get("telephone")
            if not numero:
                raise Erreur("habillage.contact : aucun numéro (ni dans montage.json ni dans la marque).")
            self.clip("contact", 0, jusqua, 603,
                      f'<div class="place" data-layout-allow-safe-zone style="left:{g}px;bottom:{b}px"><div class="contact"><div class="contact-fleche" id="contact-fleche">↓</div>'
                      f'<div><small>{E(options.get("etiquette", "Contact"))}</small><b>{E(numero)}</b></div></div></div>')
            fois = max(0, int(jusqua / 0.5) - 1)
            self.tw("fromTo", "#contact-fleche", {"y": -6}, {"y": 8, "duration": 0.5, "yoyo": True, "repeat": fois, "ease": "sine.inOut"}, a=0)
        if hab.get("progression"):
            self.html.append('<div id="progression" class="progression" style="z-index:604"></div>')
            self.tw("fromTo", "#progression", {"scaleX": 0}, {"scaleX": 1, "duration": total, "ease": "none"}, a=0)

    # ---- sous-titres karaoké
    def sous_titres(self):
        options = self.m["sous_titres"]
        if options is None or not self.m["mots"]:
            return
        reglage = {**self.marque["sous_titres"], **options}
        style = reglage.get("style", "boite")
        if style not in ("progressif", "boite", "couleur"):
            raise Erreur("sous_titres.style : progressif, boite ou couleur.")
        position = reglage.get("position", "bas")
        h, d, b, g = self.marges
        bandes = {"haut": (h + 40, 300), "milieu": (int((h + self.H - b) / 2) - 60, 300), "bas": (self.H - b - 290, 290)}
        if position not in bandes:
            raise Erreur("sous_titres.position : haut, milieu ou bas.")
        haut, hauteur = bandes[position]
        taille = int(reglage.get("taille", 60) * (1.0 if self.L == 1080 else 0.95))
        masquer = set(reglage.get("masquer_pendant", ["fin", "titre", "citation", "motion", "mots", "scene"]))
        caches = [(p["debut"], p["debut"] + p["duree"]) for p in self.m["plans"] if p["type"] in masquer]
        # un calque motion (compteur, titre...) occupe le centre : les sous-titres s'effacent sauf demande contraire
        caches += [(c["debut"], c["debut"] + c["duree"]) for c in self.m["calques"] if c["type"] == "motion" and c.get("masquer_sous_titres", True)]
        mots = [m for m in self.m["mots"]
                if m["s"] < self.m["duree"] and not any(a - 0.05 <= m["s"] < z - 0.05 for a, z in caches)]
        groupes = texte.grouper(mots, max_caracteres=int(reglage.get("max_caracteres", 20)))
        cote = max(d, g)
        for i, (groupe, (a, z)) in enumerate(zip(groupes, texte.fenetres(groupes))):
            z = min([z, self.m["duree"]] + [c for c, _ in caches if c > a])
            if z - a < 0.05:
                continue
            spans = []
            for j, mot in enumerate(groupe):
                affiche = mot["w"].upper() if reglage.get("majuscules", True) else mot["w"]
                spans.append(f'<span id="st{i}-{j}">{E(affiche)}</span>')
                cible, quand = f"#st{i}-{j}", max(a, mot["s"])
                suivant = max(a, groupe[j + 1]["s"]) if j + 1 < len(groupe) else None
                if style == "progressif":
                    self.tw("set", cible, {"opacity": 0.42}, a=a)
                    self.tw("set", cible, {"opacity": 1}, a=quand)
                else:
                    actif = ({"backgroundColor": "var(--accent)", "color": "var(--sur-accent)", "scale": 1.07} if style == "boite"
                             else {"color": "var(--accent)", "scale": 1.07})
                    repos = {"backgroundColor": "transparent", "color": "#ffffff", "scale": 1}
                    self.tw("set", cible, actif, a=quand)
                    if suivant is not None:
                        self.tw("set", cible, repos, a=suivant)
            contour = ";-webkit-text-stroke:0" if style == "boite" else ""
            self.clip(f"st{i}", a, z - a, 500, f'<p style="font-size:{taille}px{contour}">{" ".join(spans)}</p>', "legende")
            self.html[-1] = self.html[-1].replace('style="z-index:500"',
                                                  f'style="z-index:500;top:{haut}px;height:{hauteur}px;left:{cote}px;right:{cote}px"')

    def duree_a_l_ecran(self, plan):
        """Prolonge un plan sous la transition du suivant, pour ne jamais montrer un fond vide entre les deux."""
        fin = plan["debut"] + plan["duree"]
        queue = max((cameras.duree_entree(s.get("transition", "coupe")) for s in self.m["plans"]
                     if s is not plan and abs(s["debut"] - fin) < 0.05), default=0.0)
        return round(min(plan["duree"] + queue, self.m["duree"] - plan["debut"]), 3)

    # ---- assemblage
    def ecrire(self):
        self.principal()
        self.scenes()
        for rang, p in enumerate(self.m["plans"]):
            if p["type"] == "scene":
                continue
            self.plan({**p, "duree": self.duree_a_l_ecran(p), "duree_prevue": p["duree"]}, rang)
        for rang, c in enumerate(self.m["calques"]):
            self.calque(c, rang)
        self.habillage()
        self.sous_titres()
        if self.m["voix"]:
            self.audio(self.m["voix"]["chemin"], 0, min(self.m["voix"]["duree"], self.m["duree"]), 0, self.m["voix"].get("volume", 1.0))
        for s in self.m["sons"]:
            self.audio(s["chemin"], s["debut"], s["duree"], 0, s.get("volume", 0.8))

        polices = charte.installer_polices(self.marque, self.projet)
        moteurs = [RACINE / "node_modules" / "gsap" / "dist" / "gsap.min.js", RACINE / "motion" / "dist" / "imprvd-motion.js"]
        if self.m["style"]:
            moteurs.append(styles.DIST / "imprvd-styles.js")
        for source in moteurs:
            if not source.is_file():
                raise Erreur(f"Fichier moteur absent : {source.name}. Lance « python imprvd.py installer ».")
            shutil.copy2(source, self.projet / source.name)
        if self.m.get("moteur_style"):  # style sur mesure : le même moteur, avec style.js assemblé dedans
            shutil.copy2(self.m["moteur_style"], self.projet / "imprvd-styles.js")
        css = (RACINE / "moteur" / "style.css").read_text(encoding="utf8")
        page = f"""<!doctype html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width={self.L}, height={self.H}">
<title>{E(self.m["titre"])}</title>
<script src="gsap.min.js"></script>
<script src="imprvd-motion.js"></script>{chr(10) + '<script src="imprvd-styles.js"></script>' if self.m["style"] else ""}
<style>
{polices}
{charte.variables_css(self.marque)}
{css}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-width="{self.L}" data-height="{self.H}" data-duration="{self.m["duree"]:.3f}" data-fps="{self.m["ips"]}">
{chr(10).join(self.html)}
</div>
<script>
const tl = gsap.timeline({{ paused: true }});
{chr(10).join(self.js).replace("</", "<" + chr(92) + "/")}
window.__timelines["main"] = tl;
</script>
</body>
</html>
"""
        (self.projet / "index.html").write_text(page, encoding="utf8")
        (self.projet / "hyperframes.json").write_text(json.dumps({"paths": {"blocks": "compositions", "components": "compositions/components", "assets": "medias"}}, indent=2), encoding="utf8")


def monter(dossier):
    """montage.json -> projet/index.html. Renvoie (montage, avertissements)."""
    montage, avis = lecture.charger(dossier)
    projet = montage["dossier"] / "projet"
    projet.mkdir(exist_ok=True)
    styles.preparer_sons(montage, charte.charger_marque(montage["marque"], montage["dossier"]))
    Compositeur(montage, projet).ecrire()
    if montage["sous_titres"] is not None and montage["mots"]:
        (montage["dossier"] / "sous_titres.srt").write_text(texte.vers_srt(montage["mots"]), encoding="utf8")
    return montage, avis
