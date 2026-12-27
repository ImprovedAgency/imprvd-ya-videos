// Style vierge : le minimum qui marche dans tous les formats. Un point de départ, pas un résultat : remplacer la matière,
// le lettrage, les arrivées et les scènes jusqu'à ce qu'on ne puisse plus confondre ce film avec un autre.
import { courbes, franc, lisible, melange, prog, TAU } from './noyau.js';
import { composer, ecrire } from './texte.js';
import { arrondi } from './matieres.js';
import { police } from './polices.js';
import { habiller, lettrages } from './base.js';

const gros = police('V Bricolage', 800), texte = police('V Bricolage', 600);

/** Les couleurs d'une scène : fond, encre (texte), vif (accent). Ici, une scène sur trois passe sur la couleur vive. */
function tons(S) {
  const p = S.pal, fond = S.i % 3 === 1 ? p.vif : p.fond, encre = lisible(fond, [p.texte, p.fond]);
  return { fond, encre, vif: fond === p.vif ? encre : p.vif, doux: encre, plan: melange(fond, encre, 0.1) };
}

const habit = habiller({
  police: gros, texte, tons,
  mots: lettrages.masque, // comment arrivent les mots : masque, coup, fondu, ou votre fonction (voir base.js)
  entree: (t) => { const p = prog(t, 0, 0.55, courbes.sortie); return { dy: (1 - p) * 120, alpha: p }; }, // comment arrivent les objets
  encreCarte: (S, role) => (['bouton', 'nous', 'apres'].includes(role) ? lisible(tons(S).vif, [S.pal.fond, S.pal.texte]) : tons(S).encre),
  /** La matière des rangées, panneaux, bulles et boutons. role : rangee, avant, apres, client, nous, photo, bouton. */
  carte(ctx, S, r, { role }) {
    const c = tons(S); ctx.fillStyle = ['bouton', 'nous', 'apres'].includes(role) ? c.vif : c.plan;
    arrondi(ctx, r.x, r.y, r.l, r.h, 18 * S.u); ctx.fill();
  },
  /** Le repère devant chaque point d'une liste ; un numéro dans « etapes ». */
  puce(ctx, S, r, { numero, texte: n }) {
    const c = tons(S); ctx.fillStyle = c.vif; ctx.beginPath(); ctx.arc(r.cx, r.cy, r.h * 0.3, 0, TAU); ctx.fill();
    if (numero) { const b = composer(n, { police: gros, largeur: r.l, max: r.h * 0.4, lignesMax: 1 }); ctx.fillStyle = lisible(c.vif, [S.pal.fond, S.pal.texte]); ecrire(ctx, b, r.cx, r.cy - b.h / 2, 0.5); }
  },
  /** Les couleurs de l'écran dessiné dans le téléphone (scène « ecran »). */
  app: (S) => ({ fond: S.pal.fond, texte: S.pal.texte, carte: melange(S.pal.fond, S.pal.texte, 0.08), a: S.pal.vif, b: S.pal.texte, surA: lisible(S.pal.vif, [S.pal.fond, S.pal.texte]), fort: gros, normal: texte }),
});

export default {
  id: 'affiche-suisse', // ne pas changer : règle les scènes permises, le rythme, la musique et les bruitages
  nom: 'Style vierge',
  ambiances: { principale: { fond: '#F6F1E7', texte: '#16181D', vif: '#1F6B4F' } }, // fond et texte sont obligatoires
  /** Les couleurs de la marque, quand le film en donne (couleurs: #112233 #FFAA00). */
  marque: (m) => ({ vif: franc(m.accent, m.fond || '#F6F1E7'), ...(m.fond && { fond: m.fond }), ...(m.texte && { texte: m.texte }) }),
  /** Le décor derrière tout. t : secondes depuis le début de la scène. */
  fond(ctx, S, t) {
    const c = tons(S); ctx.fillStyle = c.fond; ctx.fillRect(0, 0, S.L, S.H);
    ctx.fillStyle = c.plan; ctx.beginPath(); ctx.arc(S.L * 0.88, S.H * 0.94, Math.min(S.L, S.H) * (0.3 + 0.02 * t), 0, TAU); ctx.fill();
  },
  trousse: habit.trousse,
  scenes: { ...habit.scenes }, // redessiner une scène : mot(S) { …calculs…; return (ctx, t) => { …dessin… }; }
  dessins: {}, // un dessin propre à ce film : moto(S) { return (ctx, t) => { … }; }, appelé par « dessin: moto » sous la scène
  transition: { duree: 0.5, dessiner(ctx, avant, apres, p, S) { const k = courbes.doux(p) * S.H; ctx.save(); ctx.translate(0, -k); avant(ctx); ctx.restore(); ctx.save(); ctx.translate(0, S.H - k); apres(ctx); ctx.restore(); } },
};
