---
name: imprvd-motion
description: Faire du motion design déterministe à la manière de Remotion (interpolate, spring, séquences, tracés SVG, bruit, formes) dans imprvd-ya-videos - compteurs de prix, titres à ressort, tracés sur vue drone, particules, ou création d'un nouveau composant animé. À utiliser pour « anime ce chiffre », « fais un motion », « un titre qui rebondit », « dessine le tracé ».
---

# Motion

Le moteur est à la racine du plugin : deux dossiers au-dessus de ce fichier.

## Utiliser un composant
Dans `montage.json` : `{"type": "motion", "composant": "compteur", "props": {"a": 1000000}, "debut": 4, "duree": 2.5}`,
en plan ou en calque. Liste et réglages : `<racine>/docs/montage.md`.

Composants : `compteur`, `titre_ressort`, `trace`, `particules`, `eclat`, `lettres` (lettres animées, machine à écrire),
`terminal` (commandes tapées), `horloge`. Ajouter `"camera": "drone_fpv"` à un plan motion pour le filmer.

## Composant propre à une vidéo
Pour un gag visuel unique, ne pas toucher à la bibliothèque : écrire `<dossier>/composants.js` avec
`IMPRVD.composant("nom", (ctx) => (frame) => { ... })` et déclarer `"composants": "composants.js"` dans `montage.json`.

## Créer un composant
Ajouter une entrée dans `<racine>/motion/composants.js` :

```js
mon_composant({ el, props, fps, duree, largeur, hauteur }) {
  const bloc = creer(el, 'div', { class: 'mo-plein' }, props.texte);   // construire le DOM une seule fois
  return (frame) => {                                                  // puis tout déduire de `frame`
    bloc.style.opacity = String(interpolate(frame, [0, 12], [0, 1], { extrapolateRight: 'clamp' }));
  };
},
```

Disponibles : `interpolate`, `spring`, `Easing`, `sequence`, `graine` (`motion/base.js`), `@remotion/paths`,
`@remotion/noise`, et les formes `make*` de `@remotion/shapes`. Styles dans `moteur/style.css`.
Reconstruire et tester : `npm run motion` puis `npm run test:motion`.

Interdit : horloge, hasard sans graine, `requestAnimationFrame`, réseau. Une image dépend uniquement de `frame`.

## Licence Remotion
Remotion est gratuit pour une personne seule, une association ou une entreprise de 3 employés au plus ;
au-delà, une licence entreprise est demandée. Les paquets utilitaires sont déclarés MIT sur npm alors que la
licence du dépôt ne les distingue pas : vérifier https://www.remotion.dev/docs/license avant un usage commercial.
Pour de vrais projets React Remotion, créer un projet Remotion à part.
