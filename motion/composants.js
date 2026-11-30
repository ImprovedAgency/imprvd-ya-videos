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

const accentue = (accents) => {
  const liste = new Set((accents || []).map((m) => m.toLocaleLowerCase('fr').replace(/[.,!?;:«»"]/g, '')));
  return (mot) => liste.has(mot.toLocaleLowerCase('fr').replace(/[.,!?;:«»"\u00a0]/g, ''));
};

// Ligne d'un terminal : commande tapée, sortie, résultat coloré.
const PROMPTS = { commande: '$ ', ia: '› ' };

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

  // Lettres animées une à une. props : { texte, accents, taille (px, 130), mode (ressort | chute | vague | machine),
  // haut (centre vertical, part de la hauteur, 0.45), sortie (true : les lettres s'envolent à la fin), pas (images entre lettres) }
  lettres({ el, props, fps, duree, largeur, hauteur }) {
    const mode = props.mode || 'ressort';
    const taille = props.taille || 130;
    const bloc = creer(el, 'div', { class: `mo-lettres mo-${mode}` });
    bloc.style.fontSize = `${taille}px`;
    bloc.style.top = `${(props.haut ?? 0.45) * hauteur}px`;
    const [gauche, droite] = props.marges || (props.marge !== undefined ? [props.marge, props.marge] : hauteur > largeur ? [120, 192] : [110, 110]);
    bloc.style.left = `${gauche}px`;
    bloc.style.right = `${droite}px`;
    const estAccent = accentue(props.accents);
    const lettres = [], mots = [];
    String(props.texte || '').split(/\s+/).filter(Boolean).forEach((mot) => {
      const n = creer(bloc, 'span', { class: estAccent(mot) ? 'mo-mot-l mo-accent' : 'mo-mot-l' });
      mots.push(n);
      for (const c of mot) lettres.push(creer(n, 'span', { class: 'mo-lettre' }, c));
    });
    const pas = props.pas ?? (mode === 'machine' ? 2 : 1.2);
    const curseur = mode === 'machine' ? creer(bloc, 'span', { class: 'mo-curseur' }, '|') : null;
    const fin = props.sortie === false ? Infinity : duree - Math.min(14, duree * 0.25);
    return (f) => {
      lettres.forEach((n, i) => {
        const depart = f - i * pas;
        let y = 0, r = 0, e = 1, o = 1, flou = 0;
        if (mode === 'machine') {
          n.style.display = depart >= 0 ? 'inline-block' : 'none';
        } else {
          const s = spring({ frame: depart, fps, config: mode === 'chute' ? { damping: 9, stiffness: 120 } : { damping: 12, stiffness: 160 } });
          y = (1 - s) * (mode === 'chute' ? -1.1 : 0.9) * taille;
          r = (1 - s) * (mode === 'chute' ? 18 : -22) * (i % 2 ? 1 : -1);
          e = 0.55 + 0.45 * s;
          o = Math.max(0, Math.min(1, s * 1.6));
          flou = (1 - Math.min(1, s)) * 12;
          if (mode === 'vague' && depart > 0) y += Math.sin((f - i * 4) / fps * Math.PI * 1.6) * taille * 0.06;
        }
        const sortie = f - fin - (lettres.length - i) * 0.6;
        if (sortie > 0) {
          const q = interpolate(sortie, [0, 10], [0, 1], { ...borne, easing: Easing.in(Easing.cubic) });
          y -= q * taille * 1.4;
          o *= 1 - q;
          flou += q * 14;
        }
        n.style.transform = `translateY(${y.toFixed(2)}px) rotate(${r.toFixed(2)}deg) scale(${e.toFixed(3)})`;
        n.style.opacity = o.toFixed(3);
        n.style.filter = flou > 0.2 ? `blur(${flou.toFixed(1)}px)` : 'none';
      });
      if (curseur) {
        const tape = Math.min(lettres.length, Math.floor(f / pas) + 1);
        mots.forEach((m) => { m.style.display = m.firstChild && m.firstChild.style.display === 'none' ? 'none' : 'inline-flex'; });
        lettres[Math.max(0, tape - 1)].after(curseur);
        curseur.style.opacity = tape < lettres.length || Math.floor(f / (fps * 0.5)) % 2 === 0 ? '1' : '0';
      }
    };
  },

  // Terminal qui tape des commandes et affiche leurs sorties.
  // props : { titre, lignes: [{ texte, type: commande | ia | sortie | ok | erreur | attention | note, a (s, facultatif) }],
  //           vitesse (caractères/s, 32), largeur (px), haut (part de la hauteur, 0.42), max_lignes (12), taille (px, 34) }
  terminal({ el, props, fps, largeur, hauteur }) {
    const taille = props.taille || 27;
    const fenetre = creer(el, 'div', { class: 'mo-terminal' });
    // marges sûres : en vertical, l'interface des réseaux couvre davantage le bord droit
    const [gauche, droite] = props.marges || (hauteur > largeur ? [120, 192] : [110, 110]);
    fenetre.style.width = `${props.largeur || largeur - gauche - droite}px`;
    fenetre.style.left = `${gauche + ((largeur - gauche - droite) - (props.largeur || largeur - gauche - droite)) / 2}px`;
    fenetre.style.top = `${(props.haut ?? 0.42) * hauteur}px`;
    fenetre.style.fontSize = `${taille}px`;
    const barre = creer(fenetre, 'div', { class: 'mo-terminal-barre' });
    for (const c of ['#FF5F57', '#FEBC2E', '#28C840']) creer(barre, 'i').style.background = c;
    creer(barre, 'span', {}, props.titre || 'terminal');
    const max = Math.min(props.max_lignes || 12, Math.max(3, (props.lignes || []).length));
    const ecran = creer(fenetre, 'div', { class: 'mo-terminal-ecran' });
    ecran.style.height = `${max * taille * 1.5}px`;
    const rouleau = creer(ecran, 'div', { class: 'mo-terminal-rouleau' });
    const vitesse = props.vitesse || 32;
    let t = 0.2;
    const lignes = (props.lignes || []).map((l) => {
      const type = l.type || 'sortie';
      const tape = type === 'commande' || type === 'ia';
      const debut = l.a ?? t;
      const longueur = tape ? String(l.texte).length / vitesse : 0;
      t = debut + longueur + (tape ? 0.35 : 0.12);
      const n = creer(rouleau, 'div', { class: `mo-ligne mo-${type}` });
      const invite = PROMPTS[type] ? creer(n, 'span', { class: 'mo-invite' }, PROMPTS[type]) : null;
      const corps = creer(n, 'span', {}, '');
      return { n, corps, invite, texte: String(l.texte), debut, longueur, tape };
    });
    const curseur = creer(rouleau, 'span', { class: 'mo-curseur' }, '▌');
    return (f) => {
      const s = f / fps;
      let visibles = 0, active = null;
      fenetre.style.opacity = String(interpolate(f, [0, 8], [0, 1], borne));
      fenetre.style.transform = `translateY(${interpolate(f, [0, 12], [40, 0], { ...borne, easing: Easing.out(Easing.cubic) })}px)`;
      for (const l of lignes) {
        if (s < l.debut) { l.n.style.display = 'none'; continue; }
        l.n.style.display = 'block';
        visibles++;
        const p = l.tape ? Math.min(1, (s - l.debut) / Math.max(l.longueur, 0.01)) : 1;
        l.corps.textContent = l.texte.slice(0, Math.round(l.texte.length * p));
        l.n.style.opacity = l.tape ? '1' : String(Math.min(1, (s - l.debut) * 8));
        if (p < 1 || l.tape) active = l;
      }
      const haut = Math.max(0, visibles - max) * taille * 1.5;
      rouleau.style.transform = `translateY(${-haut}px)`;
      const cible = active && (s - active.debut) < active.longueur + 0.35 ? active.n : null;
      curseur.style.display = cible ? 'inline' : 'none';
      if (cible) cible.appendChild(curseur);
      curseur.style.opacity = Math.floor(f / (fps * 0.45)) % 2 === 0 ? '1' : '0.15';
    };
  },

  // Horloge numérique. props : { heure: "01:00", legende, haut (part de la hauteur, 0.4) }
  horloge({ el, props, fps, hauteur }) {
    const bloc = creer(el, 'div', { class: 'mo-horloge' });
    bloc.style.top = `${(props.haut ?? 0.4) * hauteur}px`;
    const [h, m] = String(props.heure || '01:00').split(':');
    const chiffres = creer(bloc, 'div', { class: 'mo-chiffres' });
    creer(chiffres, 'span', {}, h);
    const deux = creer(chiffres, 'span', { class: 'mo-deux-points' }, ':');
    creer(chiffres, 'span', {}, m || '00');
    const legende = props.legende ? creer(bloc, 'div', { class: 'mo-horloge-legende' }, props.legende) : null;
    return (f) => {
      const s = spring({ frame: f, fps, config: { damping: 15, stiffness: 90 } });
      // allumage d'un écran : quelques images d'hésitation, toujours les mêmes
      const allume = f < 10 ? [0, 0.7, 0.1, 0.9, 0.3, 1, 0.6, 1, 1, 1][Math.max(0, Math.floor(f))] : 1;
      chiffres.style.opacity = String(allume);
      chiffres.style.transform = `scale(${0.85 + 0.15 * s})`;
      deux.style.opacity = Math.floor(f / fps) % 2 === 0 ? '1' : '0.15';
      if (legende) legende.style.opacity = String(interpolate(f, [12, 24], [0, 1], borne));
    };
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
