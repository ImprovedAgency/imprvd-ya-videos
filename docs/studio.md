# Studio IA : du brief au plan, du plan au montage

Votre IA (Claude, ChatGPT…) dirige ; une deuxième génère les images et les vidéos réalistes. Même logique qu'un « cinema studio »
(genre, caméra, optique, lumière, personnages constants), branché sur OpenRouter ou sur une clé Gemini. Ce n'est pas Higgsfield et cela n'en utilise ni le code ni les modèles propres.

## Trois façons de s'en servir

1. **L'IA hôte écrit le découpage** (Claude, ChatGPT, Gemini...) : elle rédige `studio.json`, sans coût. C'est le chemin conseillé.
2. **OpenRouter ou Gemini écrit le découpage** : `studio realiser <dossier> --brief "..."` (appel payant, prix selon le modèle).
3. **Sans clé** : `studio fiches <dossier>` exporte les prompts à coller dans Higgsfield ou ailleurs.
   Enregistrer les résultats dans `<dossier>/studio/plan01.png`, `plan01.mp4`, etc., puis `studio assembler`.

## studio.json

```json
{
  "titre": "Terrain à Douala",
  "genre": "spot_immobilier",
  "format": "9:16",
  "marque": "exemple",
  "references": [],
  "contexte_local": true,
  "personnages": [{"id": "awa", "description": "woman in her thirties, short natural hair, orange safety vest, black t-shirt"}],
  "plans": [
    {"titre": "Le déclic", "image": "A young woman reads a rent receipt at a small kitchen table",
     "mouvement": "she sighs and looks up", "camera": "travelling_avant", "optique": "naturel", "lumiere": "fenetre",
     "duree": 4, "texte_ecran": "Encore le loyer ?", "voix_off": "", "personnages": ["awa"]}
  ],
  "fin": {"accroche": "Fuyez les", "accroche_accent": "bailleurs", "bouton": "Inscrivez-vous"}
}
```

`image` et `mouvement` en anglais ; le reste en français. Les valeurs de `camera`, `optique`, `lumiere` et `genre`
viennent de `studio catalogue`. `references` : images (produit, personne consentante, lieu) envoyées au modèle d'image ;
en écriture manuelle, donner des chemins complets.
`contexte_local: false` retire le cadrage camerounais ajouté aux prompts d'image.

## Générer

| | OpenRouter | Gemini direct |
|---|---|---|
| Connecter | `python imprvd.py cle connecter --limite 5` : cliquer « Autoriser », aucune clé à copier | `python imprvd.py cle connecter --fournisseur gemini` : coller la clé dans la page ouverte sur l'ordinateur |
| Outil MCP | `connecter_openrouter` | `connecter_gemini` |
| Images | tout modèle d'image du catalogue | `gemini-nano-banana-3`, environ 0,034 $ l'image en 1K |
| Vidéos | tout modèle vidéo du catalogue ; par défaut Gemini Omni | `gemini-omni-1.2-flash`, 3 à 15 s, environ 0,07 $ la seconde en 720p, en 9:16 ou 16:9 |
| Voix off | oui, modèle à régler | non |
| Plafond | sur la clé, chez OpenRouter | aucun sur la clé : le budget accepté à chaque génération |

Prix relevés le 27/12/2026 ; ceux de Gemini sont écrits dans `studio/gemini.py`, à revoir s'ils changent. Les deux clés connectées : OpenRouter
sert par défaut, `studio --fournisseur gemini …` ou `STUDIO_FOURNISSEUR=gemini` dans `.env` choisit l'autre.

```
python imprvd.py studio produire <dossier> --images                    # devis seulement
python imprvd.py studio produire <dossier> --images --confirmer --budget 1
python imprvd.py studio produire <dossier> --videos                    # devis, après avoir validé les images
python imprvd.py studio produire <dossier> --videos --confirmer --budget 5
python imprvd.py studio assembler <dossier>
```

**Garder un vrai style.** `studio assembler` donne un montage simple. Pour un film dans un des six styles filmés, ou dans un style à vous, ne pas
assembler : écrire `film.txt` dans le même dossier. Les plans générés y portent leur nom, `plan01`, `plan02`… : `accroche: Avant l'aube | media = plan01`.

- Valider les images avant de payer les vidéos : chaque image sert de première image à la vidéo.
- Rien n'est repayé : un fichier présent est sauté, un travail vidéo lancé est repris (`studio/travaux.json`).
  Pour refaire un plan, déplacer son fichier.
- Si un tarif est calculé au « token » ou n'est pas reconnu, le devis le dit « inconnu » et `--budget` refuse de partir.
  Sans `--budget`, la génération part quand même avec `--confirmer`.
- Le devis est une estimation d'après les tarifs publiés ; la facture du service fait foi.
  Pour un plafond absolu, régler aussi une limite sur la clé dans OpenRouter.
- Omni livre toujours une piste sonore ; elle n'est pas gardée au montage.
- Modèles : `studio modeles --type texte|image|video|voix`, réglages dans `.env`.

## Honnêteté et droits

La personne en référence doit avoir donné son accord. Ne pas présenter un visuel généré comme une photo réelle
d'un terrain, d'un produit ou d'un client, ni fabriquer un témoignage attribué à une vraie personne.
Indiquer que le contenu est généré quand la plateforme ou la loi le demande.
