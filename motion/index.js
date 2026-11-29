// Point d'entrée du bundle navigateur : window.IMPRVD
import { evolvePath, getLength, getPointAtLength, interpolatePath } from '@remotion/paths';
import { noise2D, noise3D } from '@remotion/noise';
import { makeCircle } from '../node_modules/@remotion/shapes/dist/utils/make-circle.js';
import { makeRect } from '../node_modules/@remotion/shapes/dist/utils/make-rect.js';
import { makeStar } from '../node_modules/@remotion/shapes/dist/utils/make-star.js';
import { makeTriangle } from '../node_modules/@remotion/shapes/dist/utils/make-triangle.js';
import { makePie } from '../node_modules/@remotion/shapes/dist/utils/make-pie.js';
import { Easing, interpolate, spring, mesurerRessort, sequence, graine } from './base.js';
import { composants } from './composants.js';

const registre = { ...composants };

// Déclare un composant de motion : rendu(frame, ctx) où ctx = { el, props, fps, duree, largeur, hauteur }.
function composant(nom, fabrique) { registre[nom] = fabrique; }

// Branche un composant sur la timeline GSAP de HyperFrames.
// Un setter est appelé à chaque positionnement de la timeline, y compris en recherche image par image.
function brancher(tl, { el, nom, props = {}, debut, duree, fps, largeur, hauteur }) {
  if (!registre[nom]) throw new Error(`Composant motion inconnu : ${nom}`);
  const ctx = { el, props, fps, duree: Math.max(1, Math.round(duree * fps)), largeur, hauteur };
  const rendu = registre[nom](ctx);
  let courant = 0;
  const sonde = {
    get image() { return courant; },
    set image(v) { courant = v; rendu(Math.round(v * 1000) / 1000); },
  };
  rendu(0);
  tl.fromTo(sonde, { image: 0 }, { image: ctx.duree, duration: duree, ease: 'none', immediateRender: false }, debut);
}

window.IMPRVD = {
  Easing, interpolate, spring, mesurerRessort, sequence, graine,
  chemins: { evolvePath, getLength, getPointAtLength, interpolatePath },
  bruit: { noise2D, noise3D },
  formes: { makeCircle, makeRect, makeStar, makeTriangle, makePie },
  composant, brancher,
  liste: () => Object.keys(registre),
};
