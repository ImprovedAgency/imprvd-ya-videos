// Composants de motion prêts à l'emploi. Chacun : (ctx) => (frame) => mise à jour du DOM.
import { evolvePath, getPointAtLength, getLength } from '@remotion/paths';
import { noise2D } from '@remotion/noise';
import { makeStar } from '../node_modules/@remotion/shapes/dist/utils/make-star.js';
import { interpolate, spring, graine, Easing } from './base.js';

const NS = 'http://www.w3.org/2000/svg';
const borne = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };

function creer(parent, balise, attributs = {}, texte) {
  const n = balise.startsWith('svg:') ? document.createElementNS(NS, balise.slice(4)) : document.createElement(balise);
  for (const [k, v] of Object.entries(attributs)) n.setAttribute(k, v);
  if (texte !== undefined) n.textContent = texte;
  parent.appendChild(n);
  return n;
}

const espacer = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export const composants = {
  // Compteur animé, ex. prix en FCFA. props : { de, a, suffixe, legende }
  compteur({ el, props, fps, duree }) {
    const bloc = creer(el, 'div', { class: 'mo-compteur' });
    const nombre = creer(bloc, 'div', { class: 'mo-nombre' });
    if (props.legende) creer(bloc, 'div', { class: 'mo-legende' }, props.legende);
    const { de = 0, a = 1000000, suffixe = 'FCFA' } = props;
    return (f) => {
      const p = interpolate(f, [0, Math.min(duree * 0.7, fps * 1.6)], [0, 1], { ...borne, easing: Easing.out(Easing.cubic) });
      nombre.textContent = `${espacer(de + (a - de) * p)} ${suffixe}`.trim();
      const s = spring({ frame: f, fps, config: { damping: 12 } });
      bloc.style.transform = `scale(${0.8 + 0.2 * s})`;
      bloc.style.opacity = String(Math.min(1, f / 6));
    };
  },

  // Titre mot par mot sur ressort. props : { texte, accents: [mots] }
  titre_ressort({ el, props, fps }) {
    const bloc = creer(el, 'div', { class: 'mo-titre' });
    const accents = new Set((props.accents || []).map((m) => m.toLocaleLowerCase('fr')));
    const mots = String(props.texte || '').split(/\s+/).filter(Boolean).map((m) => {
      const accent = accents.has(m.toLocaleLowerCase('fr').replace(/[.,!?;:]/g, ''));
      return creer(bloc, 'span', { class: accent ? 'mo-mot mo-accent' : 'mo-mot' }, m);
    });
    return (f) => mots.forEach((n, i) => {
      const s = spring({ frame: f, fps, delay: i * 3, config: { damping: 13, stiffness: 140 } });
      n.style.transform = `translateY(${(1 - s) * 70}px)`;
      n.style.opacity = String(Math.max(0, Math.min(1, s * 1.4)));
    });
  },

  // Tracé qui se dessine, ex. route ou limites d'un lotissement sur une vue drone.
  // props : { d (chemin SVG en coordonnées du cadre), epaisseur, repere: texte }
  trace({ el, props, largeur, hauteur, duree }) {
    const svg = creer(el, 'svg:svg', { viewBox: `0 0 ${largeur} ${hauteur}`, class: 'mo-plein' });
    const d = props.d || `M ${largeur * 0.12} ${hauteur * 0.78} C ${largeur * 0.4} ${hauteur * 0.6}, ${largeur * 0.5} ${hauteur * 0.52}, ${largeur * 0.82} ${hauteur * 0.34}`;
    const ligne = creer(svg, 'svg:path', { d, class: 'mo-chemin', 'stroke-width': props.epaisseur || 14 });
    const point = creer(svg, 'svg:circle', { r: (props.epaisseur || 14) * 1.5, class: 'mo-point' });
    const total = getLength(d);
    const repere = props.repere ? creer(el, 'div', { class: 'mo-repere' }, props.repere) : null;
    return (f) => {
      const p = interpolate(f, [0, duree * 0.75], [0, 1], { ...borne, easing: Easing.inOut(Easing.cubic) });
      const { strokeDasharray, strokeDashoffset } = evolvePath(Math.max(p, 0.001), d);
      ligne.setAttribute('stroke-dasharray', strokeDasharray);
      ligne.setAttribute('stroke-dashoffset', strokeDashoffset);
      const { x, y } = getPointAtLength(d, total * p);
      point.setAttribute('cx', x);
      point.setAttribute('cy', y);
      if (repere) {
        repere.style.left = `${Math.min(x, largeur * 0.62)}px`;
        repere.style.top = `${y - 130}px`;
        repere.style.opacity = String(interpolate(f, [duree * 0.7, duree * 0.82], [0, 1], borne));
      }
    };
  },

  // Particules flottantes reproductibles (bruit de Perlin). props : { nombre, vitesse }
  particules({ el, props, largeur, hauteur }) {
    const alea = graine(props.graine || 'imprvd');
    const points = Array.from({ length: props.nombre || 40 }, (_, i) => {
      const n = creer(el, 'div', { class: 'mo-particule' });
      const taille = 4 + alea() * 14;
      n.style.width = n.style.height = `${taille}px`;
      return { n, x: alea() * largeur, y: alea() * hauteur, i };
    });
    return (f) => points.forEach(({ n, x, y, i }) => {
      const t = f * (props.vitesse || 0.008);
      n.style.transform = `translate(${x + noise2D('x', i, t) * 90}px, ${y + noise2D('y', i, t) * 90}px)`;
      n.style.opacity = String(0.25 + 0.35 * (noise2D('o', i, t * 2) + 1) / 2);
    });
  },

  // Étoile « nouveau / promo » qui tourne. props : { texte }
  eclat({ el, props, fps }) {
    const forme = makeStar({ points: 14, innerRadius: 150, outerRadius: 190 });
    const bloc = creer(el, 'div', { class: 'mo-eclat' });
    const svg = creer(bloc, 'svg:svg', { viewBox: `0 0 ${forme.width} ${forme.height}`, width: forme.width, height: forme.height });
    creer(svg, 'svg:path', { d: forme.path, class: 'mo-etoile' });
    const texte = creer(bloc, 'div', { class: 'mo-eclat-texte' }, props.texte || 'PROMO');
    return (f) => {
      const s = spring({ frame: f, fps, config: { damping: 9 } });
      bloc.style.transform = `scale(${s})`;
      svg.style.transform = `rotate(${f * 0.6}deg)`;
      texte.style.transform = 'rotate(-8deg)';
    };
  },
};
