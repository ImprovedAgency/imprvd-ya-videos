// Style filmé vierge : le minimum qui marche avec des vidéos ou des photos. Un point de départ à réinventer.
import { courbes, lisible, melange, prog, voile } from '../styles/noyau.js';
import { couvrir, grain } from '../styles/matieres.js';
import { composer, ecrire } from '../styles/texte.js';
import { police } from '../styles/polices.js';
import { peindre, sousTitres } from './commun.js';

const gros = police('V Bricolage', 800), petit = police('V Bricolage', 600);
const phrase = (S) => String(S.valeur ? [S.valeur, S.unite].filter(Boolean).join(' ') : S.texte || S.titre || S.nom || S.mot || '');
const accents = (x) => [...x.matchAll(/\*([^*]+)\*/g)].map((m) => m[1]);

/** Appelé une fois : choisir le média de chaque scène, noter les bruitages. S.debut et S.fin sont déjà calés sur la voix. */
function preparer(film) {
  const medias = Object.keys(film.fiches).filter((k) => k !== 'logo');
  film.scenes.forEach((S, i) => {
    S.plan = S.media || medias[i % medias.length];
    film.son(S.debut, i ? 'coup' : 'impact', 0.6); // son(instant, effet, volume, gauche -1 à droite 1)
  });
  film.duree = Math.max(...film.scenes.map((S) => S.fin));
}

/** Appelé pour chaque image. t : secondes depuis le début du film. Tout se calcule depuis t, sans hasard ni horloge. */
function dessiner(ctx, film, t) {
  const { L, H, u, p, large } = film, S = film.scenes.findLast((x) => t >= x.debut - 1e-4) || film.scenes[0], k = t - S.debut, d = S.fin - S.debut;
  ctx.fillStyle = p.encre; ctx.fillRect(0, 0, L, H);
  const im = film.image(S.plan, k); if (im) couvrir(ctx, im, 0, 0, L, H, 1.04 + 0.05 * (k / d)); // lente avancée dans le plan
  const g = ctx.createLinearGradient(0, H * 0.35, 0, H); g.addColorStop(0, voile(p.encre, 0)); g.addColorStop(1, voile(p.encre, 0.86)); ctx.fillStyle = g; ctx.fillRect(0, 0, L, H);
  const brut = phrase(S), fin = S.modele === 'fin', x = L * 0.08;
  if (brut) {
    const b = composer(brut.replaceAll('*', ''), { police: gros, largeur: L * (large ? 0.6 : 0.84), hauteur: H * 0.36, max: 150 * u, min: 40 * u, interligne: 1, inter: -0.03, accents: accents(brut) });
    const y = H * (large ? 0.86 : 0.72) - b.h, clair = lisible(p.encre, ['#FFFFFF']), vif = lisible(p.encre, [p.vif || p.c, clair], 3);
    ecrire(ctx, b, x, y, 0, (c, m, mx, my, taille) => { const q = prog(k, 0.1 + m.i * 0.06, 0.45, courbes.sortie); if (q <= 0) return; c.save(); c.globalAlpha *= q; c.fillStyle = m.accent ? vif : clair; c.fillText(m.texte, mx, my + (1 - q) * taille * 0.4); c.restore(); });
    const suite = fin ? [S.action, S.contact].filter(Boolean).join('  ') : (S.valeur && S.texte) || S.legende || S.auteur || S.adresse || '';
    if (suite) { const q = prog(k, 0.6, 0.4), c = composer(suite, { police: petit, largeur: L * 0.84, max: 56 * u, min: 26 * u, lignesMax: 2 }); ctx.save(); ctx.globalAlpha *= q; ctx.fillStyle = melange(p.encre, '#FFFFFF', 0.86); ecrire(ctx, c, x, y + b.h + 34 * u, 0); ctx.restore(); }
  }
  grain(ctx, L, H, t, 0.1);
}

export default {
  id: 'pulsation-cinema', // ne pas changer : règle les scènes permises, la musique et la préparation des images
  nom: 'Style filmé vierge',
  // ambiances: { nuit: { vif: '#FF5A1F', encre: '#0A0A0B', b: '#FF5A1F', c: '#FF5A1F', fonds: [] } }, // sans cette ligne : celles du style de départ
  preparer,
  dessiner: (ctx, film, t) => peindre(film, ctx, () => { ctx.save(); dessiner(ctx, film, t); ctx.restore(); sousTitres(ctx, film, t, { police: petit, fond: film.p.vif }); }),
  dessins: {}, // un dessin propre à ce film : carte(S) { return (ctx, t) => { … S.media('moto', t) … }; }, appelé par « dessin = carte » dans la scène
};
