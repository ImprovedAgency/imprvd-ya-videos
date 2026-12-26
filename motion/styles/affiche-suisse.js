// Affiche suisse : une grille, un mot, quatre aplats. Tout glisse sur des rails, rien ne rebondit.
import { borne, contraste, courbes, lisible, melange, mele, prog, TAU, voile, franc } from './noyau.js';
import { composer, ecrire, regler } from './texte.js';
import { arrondi, poser, polygone, surQuad, ICONES, icone } from './matieres.js';
import { police } from './polices.js';
import { rect, rogner } from './modeles.js';
import { TEXTE_SEUL } from './film.js';
import { habiller, lettrages } from './base.js';

const gros = police('V Archivo', 800), texte = police('V Archivo', 600);
function tons(S) {
  const p = S.pal, f = S.modele === 'fin' ? p.vif : [p.papier, p.vif, p.papier, p.noir][S.i % 4], encre = lisible(f, [p.noir, p.papier], 4.4);
  return { fond: f, encre, vif: f === p.papier ? p.vif : f === p.noir ? p.vif : p.papier === encre ? p.noir : p.papier, forme: f === p.papier ? p.vif : f === p.vif ? p.noir : p.vif, forme2: f === p.papier ? p.noir : p.papier, gris: melange(f, encre, 0.14), doux: encre };
}
const glisse = (t, a, d = 0.7) => prog(t, a, d, courbes.sortie);
/** Quatre compositions géométriques, posées sur la grille. */
function formes(ctx, S, t) {
  // en paysage, texte à gauche et contenu à droite : les formes se rangent sur le bord
  if (S.large && !TEXTE_SEUL.includes(S.modele)) { const c = tons(S), n = 6, e = S.H / n; for (let j = 0; j < n; j++) { const p = glisse(S.i ? t : t + 9, 0.05 * j, 0.6), a = ((j * 3 + S.i) % 4) * Math.PI / 2; ctx.save(); ctx.translate(S.L - e / 2 * 0.62 + (1 - p) * e, (j + 0.5) * e); ctx.scale(0.62, 1); ctx.rotate(a); ctx.beginPath(); ctx.rect(-e / 2, -e / 2, e, e); ctx.clip(); ctx.fillStyle = j % 2 ? c.forme2 : c.gris; ctx.fillRect(-e / 2, -e / 2, e, e); ctx.fillStyle = c.forme; ctx.beginPath(); ctx.arc(-e / 2, -e / 2, e, 0, TAU); ctx.fill(); ctx.restore(); } return; }
  const c = tons(S), { L, H } = S, R = Math.min(L, H), g = S.i % 4, q = S.i ? t : t + 9, dv = t * 0.012;
  if (S.modele === 'fin') { ctx.fillStyle = c.forme; const p = glisse(q, 0.1, 0.9); ctx.beginPath(); ctx.arc(L * (S.large ? 0.86 : 0.9), H * 0.98, R * (S.haut || S.large ? 0.52 : 0.17) * p, 0, TAU); ctx.fill(); ctx.fillStyle = c.forme2; ctx.fillRect(0, H * 0.94, L * 0.5 * p, H * 0.06); return; }
  if (g === 0) { const p = glisse(q, 0, 0.9), x = L * (S.large ? 0.82 : 0.72), y = H * (S.large ? 0.62 : S.haut ? 1 : 1.03), r = R * (S.large ? 0.4 : S.haut ? 0.45 : 0.22); ctx.fillStyle = c.forme; ctx.beginPath(); ctx.arc(x, y + (1 - p) * H * 0.6, r, 0, TAU); ctx.fill(); ctx.fillStyle = c.forme2; ctx.fillRect(x - r, y - (S.large ? 0 : r * 0.42) + (1 - glisse(q, 0.12)) * H, r, r * 1.4); }
  if (g === 1) { ctx.save(); ctx.translate(L * (S.haut ? 0.95 : 1), H * (S.haut ? 0.95 : 1.06)); ctx.rotate(-Math.PI / 5.2); if (!S.haut && !S.large) ctx.scale(0.55, 0.55); for (let i = 0; i < 6; i++) { const p = glisse(q, i * 0.05, 0.8), e = R * (0.13 - i * 0.017); ctx.fillStyle = i % 2 ? c.forme2 : c.forme; ctx.fillRect(L * 1.6 * (1 - p) - L * 0.9, -R * 0.3 + i * R * 0.15 + dv * 60, L * 2, e); } ctx.restore(); }
  if (g === 2) { const n = S.large ? 4 : 3, e = S.large ? H / 4 : L / (S.haut ? 6 : 11), x0 = S.large ? L - e * 2 : L - e * 3, y0 = H - e * (S.large ? 4 : 2); let k = 0; for (let j = 0; j < (S.large ? 4 : 2); j++) for (let i = 0; i < (S.large ? 2 : 3); i++, k++) { const p = glisse(q, 0.04 * k, 0.6), a = ((i * 3 + j * 2) % 4) * Math.PI / 2; ctx.save(); ctx.translate(x0 + (i + 0.5) * e, y0 + (j + 0.5) * e); ctx.rotate(a + (1 - p) * Math.PI / 2); ctx.beginPath(); ctx.rect(-e / 2, -e / 2, e, e); ctx.clip(); ctx.fillStyle = (i + j) % 2 ? c.forme2 : c.gris; ctx.globalAlpha = borne(p * 2); ctx.fillRect(-e / 2, -e / 2, e, e); ctx.fillStyle = c.forme; ctx.beginPath(); ctx.arc(-e / 2, -e / 2, e, 0, TAU); ctx.fill(); ctx.restore(); } }
  if (g === 3) { const p = glisse(q, 0, 0.8), h = H * (S.large ? 1 : S.haut ? 0.2 : 0.14); ctx.fillStyle = c.forme; if (S.large) ctx.fillRect(L * 0.78, H * (1 - p), L * 0.22, H); else ctx.fillRect(0, H - h * p, L, h); ctx.fillStyle = c.forme2; const x = S.large ? L * 0.78 : L * 0.62, y = S.large ? H * 0.7 : H - h; ctx.beginPath(); ctx.arc(x, y, R * (S.haut || S.large ? 0.15 : 0.08) * glisse(q, 0.2), 0, TAU); ctx.fill(); }
}
const H0 = habiller({
  police: gros, texte, tons, inter: -0.055, espace: 1.2, interTexte: -0.02, interligne: 0.94, max: { petit: 54, normal: 108, grand: 196, geant: 460 }, maxPanneau: 96, maxChiffre: 640,
  mots: lettrages.masque, pastille: 0.62,
  entree: (t, S, i, role) => { const p = glisse(t, 0, 0.6); return role === 'telephone' ? { dy: (1 - p) * S.H } : { dx: (1 - p) * S.L * 1.1 }; },
  encreCarte: (S, role) => { const c = tons(S); return role === 'bouton' ? lisible(c.encre, [c.fond, S.pal.papier, S.pal.noir]) : role === 'apres' || role === 'nous' ? lisible(c.forme, [S.pal.papier, S.pal.noir], 4) : role === 'client' ? lisible(c.encre, [c.fond]) : c.encre; },
  carte(ctx, S, r, { role, i, n }) {
    const c = tons(S), e = 5 * S.u;
    if (role === 'rangee') { ctx.fillStyle = c.encre; ctx.fillRect(r.x, r.y, r.l, e); if (i === n - 1) ctx.fillRect(r.x, r.y + r.h, r.l, e); return; }
    if (role === 'avant') { ctx.fillStyle = c.fond; ctx.fillRect(r.x, r.y, r.l, r.h); ctx.strokeStyle = c.encre; ctx.lineWidth = e; ctx.strokeRect(r.x + e / 2, r.y + e / 2, r.l - e, r.h - e); return; }
    ctx.fillStyle = role === 'apres' || role === 'nous' ? c.forme : c.encre; ctx.fillRect(r.x, r.y, r.l, r.h);
  },
  puce(ctx, S, r, { i, numero, texte: n, t }) { const c = tons(S), p = prog(t, 0.2, 0.4, courbes.doux); if (numero) { regler(ctx, gros, r.h * 1.1, -0.05); ctx.fillStyle = c.vif; ctx.fillText(n, r.x, r.cy + r.h * 0.39); return; } ctx.fillStyle = c.vif; if (i % 3 === 0) { ctx.beginPath(); ctx.arc(r.x + r.h * 0.42, r.cy, r.h * 0.42 * p, 0, TAU); ctx.fill(); } else if (i % 3 === 1) ctx.fillRect(r.x, r.cy - r.h * 0.4 * p, r.h * 0.8, r.h * 0.8 * p); else { polygone(ctx, [[r.x, r.cy + r.h * 0.4], [r.x + r.h * 0.84 * p, r.cy + r.h * 0.4], [r.x, r.cy + r.h * 0.4 - r.h * 0.8 * p]]); ctx.fill(); } },
  apresPanneau(ctx, S, r, { role, t, bloc, yBloc }) { if (role !== 'avant') return; const p = prog(t, S.duree * 0.32, 0.5, courbes.doux); ctx.fillStyle = S.pal.vif === tons(S).fond ? S.pal.noir : S.pal.vif; bloc.lignes.forEach((l) => ctx.fillRect(r.x + r.l * 0.08, yBloc + l.y + bloc.taille * 0.5, l.l * p, 11 * S.u)); },
  app: (S) => ({ fond: S.pal.papier, texte: S.pal.noir, carte: melange(S.pal.papier, S.pal.noir, 0.07), a: S.pal.vif, b: S.pal.noir, surA: lisible(S.pal.vif, [S.pal.papier, S.pal.noir], 4), fort: gros, normal: texte }),
  sousChiffre(ctx, S, r, t, p) { const c = tons(S), e = S.zone.l / 24; for (let i = 0; i < 24; i++) { ctx.fillStyle = i / 24 < p ? c.vif : c.gris; ctx.fillRect(S.zone.x + i * e, r.y - 56 * S.u, e * 0.55, 30 * S.u); } },
});

export default {
  id: 'affiche-suisse',
  ambiances: {
    vermillon: { papier: '#F5F1E8', vif: '#E5301C', noir: '#141311', fond: '#F5F1E8', texte: '#141311' },
    outremer: { papier: '#F3F3EE', vif: '#1E3FD8', noir: '#0E1020', fond: '#F3F3EE', texte: '#0E1020' },
    safran: { papier: '#FBF7EC', vif: '#F2A20C', noir: '#1A1712', fond: '#FBF7EC', texte: '#1A1712' },
  },
  marque: (m) => ({ vif: franc(m.accent, '#F5F1E8'), noir: melange(m.accent, '#111111', 0.93) }),
  polices: { titre: gros, texte },
  zone: (f, m) => (f.large ? (TEXTE_SEUL.includes(m) && m !== 'mot' ? rogner(f.zone, 0, 0, f.zone.l * 0.42, 0) : rogner(f.zone, 0, 0, 40 * f.u, 0)) : f.haut || m === 'mot' ? f.zone : rogner(f.zone, 0, 0, 0, f.H * 0.13)),
  fond(ctx, S, t) { ctx.fillStyle = tons(S).fond; ctx.fillRect(0, 0, S.L, S.H); if (!['ecran', 'image'].includes(S.modele)) formes(ctx, S, t); else { const c = tons(S), p = glisse(S.i ? t : 9, 0, 0.8); ctx.fillStyle = c.forme; if (S.large) S.modele === 'image' ? ctx.fillRect(0, 0, S.L * 0.34 * p, S.H) : ctx.fillRect(S.L * 0.62, S.H * (1 - p), S.L * 0.38, S.H); else if (S.modele === 'image') ctx.fillRect(0, 0, S.L, S.H * 0.42 * p); else ctx.fillRect(0, S.H * (1 - 0.46 * p), S.L, S.H); } },
  trousse: { ...H0.trousse },
  scenes: {
    ...H0.scenes,
    /** Mur de mots : le mot se répète, une ligne sort du lot. */
    mot(S) {
      const c = tons(S), { L, H } = S, m = String(S.d.texte).trim(), taille = Math.min(H / (S.large ? 4.6 : 7), 300 * S.u), b = composer(m, { police: gros, largeur: 1e6, max: taille, min: taille, lignesMax: 1, inter: -0.055 }), txt = b.lignes[0].texte, pas = b.l + taille * 0.28, hl = taille * 0.94, n = Math.ceil(H / hl) + 1, centre = Math.floor((S.zone.y + S.zone.h * 0.5) / hl);
      const l = S.d.legende && composer(S.d.legende, { police: texte, largeur: S.zone.l, max: 52 * S.u, min: 22 * S.u, lignesMax: 1 });
      return (ctx, t) => { ctx.fillStyle = c.fond; ctx.fillRect(0, 0, L, H); regler(ctx, gros, taille, -0.055); for (let j = 0; j < n; j++) { const y = j * hl, act = j === centre, v = (j % 2 ? 1 : -1) * (t * 60 * S.u + j * 130) * (act ? 0 : 1), d = (1 - glisse(t, Math.abs(j - centre) * 0.03, 0.6)) * L * (j % 2 ? 1 : -1); if (act) { ctx.fillStyle = c.forme; ctx.fillRect(0, y, L, hl); ctx.fillStyle = lisible(c.forme, [S.pal.papier, S.pal.noir], 4); } else ctx.fillStyle = c.gris; const x0 = act ? S.zone.x : (((v % pas) + pas) % pas) - pas; for (let x = x0; x < L; x += pas) { ctx.fillText(txt, x + (act ? 0 : d), y + hl * 0.5 + taille * 0.345); if (act) break; } } if (l) { const y = (centre + 1) * hl, p = glisse(t, 0.4); ctx.fillStyle = c.encre; ctx.fillRect(0, y, (S.zone.x + l.l + 40 * S.u) * p, l.taille * 1.9); if (p > 0.6) { ctx.fillStyle = c.fond; ecrire(ctx, l, S.zone.x, y + l.taille * 0.48); } } };
    },
    /** Loupe : elle traverse la phrase et s'arrête sur le mot important. */
    citation(S) {
      const z = S.zone, c = tons(S), T = H0.trousse.titre(S, `« ${S.d.texte} »`, rect(z.x, z.y + z.h * 0.06, z.l, z.h * 0.6), { grand: true, accents: S.d.accents }), b = T.bloc, A = S.d.auteur && H0.trousse.titre(S, S.d.auteur, rect(z.x, z.y + z.h * 0.76, z.l, z.h * 0.1), { petit: true });
      const m = b.mots.find((x) => x.accent), r = Math.max(b.taille * 0.66, (m?.l || 0) * 0.6), but = m && [z.x + m.x + m.l / 2, T.y + b.lignes[m.ligne].y + b.taille * 0.5];
      return (ctx, t) => { T(ctx, t); if (A && t > 0.9) A(ctx, t - 0.9); if (!but || t < 1) return; const p = prog(t, 1, 1, courbes.doux), s = prog(t, Math.min(S.duree - 0.7, 2.5), 0.5, courbes.entree3), x = mele(-r * 1.6, but[0], p) + s * S.L * 1.3, y = mele(z.y + z.h * 0.2, but[1], p), k = 1.14; ctx.save(); ctx.lineWidth = 26 * S.u; ctx.lineCap = 'butt'; ctx.strokeStyle = c.encre; ctx.beginPath(); ctx.moveTo(x + r * 0.72, y + r * 0.72); ctx.lineTo(x + r * 1.25, y + r * 1.25); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c.forme; ctx.fill(); ctx.save(); ctx.clip(); ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y); ctx.fillStyle = lisible(c.forme, [S.pal.papier, S.pal.noir], 4); ecrire(ctx, b, T.x, T.y); ctx.restore(); ctx.lineWidth = 14 * S.u; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.restore(); };
    },
  },
  transition: { duree: 0.6, dessiner(ctx, avant, apres, p, S) { // la page suivante pousse la précédente par bandes
    const { L, H } = S, n = 4, sens = S.i % 2; for (let i = 0; i < n; i++) { const k = courbes.doux(borne(p * 1.45 - i * 0.15)), e = (sens ? L : H) / n; ctx.save(); ctx.beginPath(); sens ? ctx.rect(i * e - 0.5, 0, e + 1, H) : ctx.rect(0, i * e - 0.5, L, e + 1); ctx.clip(); ctx.save(); sens ? ctx.translate(0, -H * k) : ctx.translate(-L * k, 0); avant(ctx); ctx.restore(); ctx.save(); sens ? ctx.translate(0, H * (1 - k)) : ctx.translate(L * (1 - k), 0); apres(ctx); ctx.restore(); ctx.restore(); }
  } },
};
