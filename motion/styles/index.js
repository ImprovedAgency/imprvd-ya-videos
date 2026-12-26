// Point d'entrée du moteur de styles : window.IMPRVD_STYLES (navigateur, atelier, rendu HyperFrames).
import catalogue from './catalogue.json';
import { creerFilm, FORMATS } from './film.js';
import { minuter } from './minutage.js';
import { installerPolices } from './polices.js';
import * as recette from './recette.js';
import papierDechire from './papier-dechire.js';
import papierDecoupe from './papier-decoupe.js';
import compteARebours from './compte-a-rebours.js';
import demoApplication from './demo-application.js';
import afficheSuisse from './affiche-suisse.js';
import interfaceVerre from './interface-verre.js';
import neonNuit from './neon-nuit.js';
import planArchitecte from './plan-architecte.js';
import pagneGeometrique from './pagne-geometrique.js';
import tableauDeparts from './tableau-departs.js';
import citeIsometrique from './cite-isometrique.js';
import craieTableau from './craie-tableau.js';

const STYLES = Object.fromEntries([papierDechire, papierDecoupe, compteARebours, demoApplication, afficheSuisse, interfaceVerre, neonNuit, planArchitecte, pagneGeometrique, tableauDeparts, citeIsometrique, craieTableau].map((s) => [s.id, s]));

/** Crée un film prêt à dessiner. `images` : { nom: HTMLImageElement } déjà chargées. */
function film(donnees, images = {}) { installerPolices(); return creerFilm(donnees, STYLES, images); }

/** Branche un film sur la timeline GSAP de HyperFrames : une image est repeinte à chaque positionnement. */
function brancher(tl, { toile, donnees, images = {}, duree }) {
  installerPolices();
  const c = toile.getContext('2d'), charges = {};
  for (const [nom, id] of Object.entries(images)) charges[nom] = document.getElementById(id);
  let f = null, dernier = 0;
  const peindre = (t) => { dernier = t; f ??= creerFilm(donnees, STYLES, charges); f.dessiner(c, t); };
  const sonde = { get t() { return dernier; }, set t(v) { peindre(Math.round(v * 10000) / 10000); } };
  const attente = Object.values(charges).filter((im) => im && !im.complete);
  // une image encore en chargement change la mise en page : le film est refait quand elle arrive
  attente.forEach((im) => im.addEventListener('load', () => { f = null; peindre(dernier); }));
  peindre(0);
  tl.fromTo(sonde, { t: 0 }, { t: duree, duration: duree, ease: 'none', immediateRender: false }, 0);
}

window.IMPRVD_STYLES = { catalogue, film, brancher, minuter, recette, FORMATS, polices: installerPolices, liste: () => Object.keys(STYLES), styles: STYLES };
