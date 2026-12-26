// Plan d'architecte : tout est tracé à la règle, coté, puis rempli. Un bâtiment en fil de fer tourne sur la feuille.
import { borne, courbes, graine, lisible, melange, mele, plusClair, plusSombre, prog, signe, TAU, voile } from './noyau.js';
import { composer, ecrire, regler, BASE } from './texte.js';
import { arrondi, couvrir, deuxTons, garder, garderScene, grain, lutin, poser, poserTuile, projeter, tuilePapier, vignette } from './matieres.js';
import { police } from './polices.js';
import { rect, rogner } from './modeles.js';
import { TEXTE_SEUL } from './film.js';
import { habiller } from './base.js';

const gros = police('V Chakra', 700), mono = police('V Plex', 500);
const tons = (S) => ({ fond: S.pal.fond, encre: S.pal.trait, vif: S.pal.vif, doux: melange(S.pal.trait, S.pal.fond, 0.2) });
/** Trait qui se trace, avec le petit dépassement du dessinateur. */
function trait(ctx, x0, y0, x1, y1, p, dep = 0) { if (p <= 0) return; const l = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / l, uy = (y1 - y0) / l; ctx.beginPath(); ctx.moveTo(x0 - ux * dep, y0 - uy * dep); ctx.lineTo(x0 + (x1 - x0) * p + ux * dep * p, y0 + (y1 - y0) * p + uy * dep * p); ctx.stroke(); }
function boite(ctx, S, r, p, dep = 16) { const d = dep * S.u, q = (i) => borne(p * 4 - i); trait(ctx, r.x, r.y, r.x + r.l, r.y, q(0), d); trait(ctx, r.x + r.l, r.y, r.x + r.l, r.y + r.h, q(1), d); trait(ctx, r.x + r.l, r.y + r.h, r.x, r.y + r.h, q(2), d); trait(ctx, r.x, r.y + r.h, r.x, r.y, q(3), d); }
/** Cote : deux repères et une ligne à flèches. Sans chiffre : une mesure inventée serait fausse. */
function cote(ctx, S, x0, x1, y, p, sens = 1) { if (p <= 0) return; ctx.save(); ctx.lineWidth = 2 * S.u; const h = 20 * S.u, m = (x0 + x1) / 2, a = 13 * S.u; ctx.globalAlpha *= 0.85; trait(ctx, x0, y - h * sens, x0, y + h * 0.5 * sens, borne(p * 3)); trait(ctx, x1, y - h * sens, x1, y + h * 0.5 * sens, borne(p * 3)); const e = (x1 - x0) / 2 * borne(p * 1.5 - 0.5); trait(ctx, m - e, y, m + e, y, 1); if (p > 0.95) { ctx.beginPath(); ctx.moveTo(x0 + a, y - a * 0.4); ctx.lineTo(x0, y); ctx.lineTo(x0 + a, y + a * 0.4); ctx.moveTo(x1 - a, y - a * 0.4); ctx.lineTo(x1, y); ctx.lineTo(x1 - a, y + a * 0.4); ctx.stroke(); } ctx.restore(); }
const hachures = (couleur, u) => garder(`hach${couleur}${u.toFixed(2)}`, () => { const n = Math.round(13 * u) || 6; return lutin(n, n, (c) => { c.strokeStyle = couleur; c.lineWidth = 2.6 * u; c.beginPath(); c.moveTo(-n, n); c.lineTo(n, -n); c.moveTo(0, n * 2); c.lineTo(n * 2, 0); c.stroke(); }); });

/** Volumes de la maquette : [x, z, largeur, profondeur, hauteur]. */
const VOLUMES = [[0, 0, 300, 220, 430], [230, 70, 190, 170, 260], [-215, 40, 170, 200, 170], [30, 0, 130, 130, 560]];
function maquette(ctx, S, cx, cy, ech, t, p0) {
  const vue = { rx: -24, ry: -34 + t * 7, cx, cy, foyer: 3200, ech }, P = (x, y, z) => projeter([x, -y, z], vue); ctx.save(); ctx.lineJoin = 'round';
  // sol
  ctx.strokeStyle = voile(S.pal.trait, 0.26); ctx.lineWidth = 1.6 * S.u; for (let i = -5; i <= 5; i++) { const k = prog(t + (p0 ? 9 : 0), 0.02 * Math.abs(i), 0.8, courbes.doux); const a = P(i * 90, 0, -450), b = P(i * 90, 0, 450), c = P(-450, 0, i * 90), d = P(450, 0, i * 90); trait(ctx, a[0], a[1], b[0], b[1], k); trait(ctx, c[0], c[1], d[0], d[1], k); }
  VOLUMES.forEach(([x, z, l, f, h], n) => {
    const q = p0 ? 9 : t, m = prog(q, 0.15 + n * 0.16, 1.1, courbes.doux); if (m <= 0) return; const H = h * m, A = [[x - l / 2, z - f / 2], [x + l / 2, z - f / 2], [x + l / 2, z + f / 2], [x - l / 2, z + f / 2]], bas = A.map(([a, b]) => P(a, 0, b)), haut = A.map(([a, b]) => P(a, H, b));
    ctx.fillStyle = voile(S.pal.fond, 0.72); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; ctx.beginPath(); ctx.moveTo(...bas[i].slice(0, 2)); ctx.lineTo(...bas[j].slice(0, 2)); ctx.lineTo(...haut[j].slice(0, 2)); ctx.lineTo(...haut[i].slice(0, 2)); ctx.closePath(); if (n === 3 || n === 1) ctx.fill(); }
    ctx.strokeStyle = n === 3 ? S.pal.vif : S.pal.trait; ctx.lineWidth = (n === 3 ? 4 : 2.8) * S.u; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; trait(ctx, bas[i][0], bas[i][1], bas[j][0], bas[j][1], 1); trait(ctx, haut[i][0], haut[i][1], haut[j][0], haut[j][1], 1, 8 * S.u); trait(ctx, bas[i][0], bas[i][1], haut[i][0], haut[i][1], 1); }
    ctx.lineWidth = 1.5 * S.u; ctx.globalAlpha = 0.6; for (let y = 55; y < H - 10; y += 55) for (const [i, j] of [[0, 1], [3, 0], [1, 2]]) { const a = P(A[i][0], y, A[i][1]), b = P(A[j][0], y, A[j][1]); trait(ctx, a[0], a[1], b[0], b[1], 1); } ctx.globalAlpha = 1;
  });
  ctx.restore();
}
const H = habiller({
  police: gros, texte: mono, tons, policePetit: mono, policeCite: gros, policeSurtitre: mono, maxSurtitre: 40, inter: -0.015, interligne: 1.02, max: { petit: 46, normal: 98, grand: 168, geant: 400 }, maxChiffre: 640, maxPanneau: 78, tailleRangee: 0.3, pastille: 0.7, interTexte: -0.03,
  // contour tracé, puis hachures, puis plein
  mots(ctx, S, b, x, y, a, t, { c, retard = 0, couleur, petit, grand }) {
    if (petit) { const n = Math.max(0, Math.floor((t - retard) * 34)); let k = 0; ecrire(ctx, b, x, y, a, (o, m, mx, my, taille) => { const s = m.texte.slice(0, Math.max(0, n - k)); o.fillStyle = m.accent ? c.vif : couleur || c.encre; o.fillText(s, mx, my); k += m.texte.length + 1; if (n < k && n >= k - m.texte.length - 1 && t > retard) o.fillRect(mx + o.measureText(s).width + 3, my - taille * 0.7, taille * 0.5, taille * 0.85); }); return; }
    ecrire(ctx, b, x, y, a, (o, m, mx, my, taille) => {
      const q = t - retard - m.i * Math.min(0.12, 0.7 / b.mots.length); if (q <= 0) return; const p = prog(q, 0, 0.8, courbes.doux), f = prog(q, 0.45, 0.5, courbes.doux), col = m.accent ? c.vif : c.encre, D = taille * 6;
      o.save(); o.lineWidth = Math.max(1.6, taille * 0.018); o.strokeStyle = col; if (f < 1) { o.setLineDash([D * p, D]); } o.strokeText(m.texte, mx, my); o.setLineDash([]);
      if (f > 0) { o.beginPath(); o.rect(mx - 6, my - taille, (m.l + 12) * f, taille * 1.35); o.clip(); if (m.accent) { o.fillStyle = col; o.fillText(m.texte, mx, my); } else { o.fillStyle = o.createPattern(hachures(col, Math.max(0.5, taille / 170)), 'repeat'); o.globalAlpha = 1; o.fillText(m.texte, mx, my); o.globalAlpha *= 0.35 + 0.65 * prog(q, 0.9, 0.6, courbes.doux); o.fillStyle = col; o.fillText(m.texte, mx, my); } } o.restore();
    });
    // lignes de construction : hauteur des lettres et cote de la largeur
    const p = prog(t, retard, 0.7, courbes.doux), gx = x - b.l * a; ctx.save(); ctx.strokeStyle = c.encre; ctx.globalAlpha *= 0.34; ctx.lineWidth = 1.6 * S.u; ctx.setLineDash([12 * S.u, 9 * S.u]); b.lignes.forEach((l) => { const yb = y + l.y + b.taille * BASE; trait(ctx, gx - 40 * S.u, yb, gx + b.l + 40 * S.u, yb, p); trait(ctx, gx - 40 * S.u, yb - b.taille * 0.7, gx + b.l + 40 * S.u, yb - b.taille * 0.7, p); }); ctx.restore(); if (grand) { ctx.strokeStyle = c.vif; cote(ctx, S, gx, gx + b.l, y + b.h + 34 * S.u, prog(t, retard + 0.5, 0.7, courbes.doux)); }
  },
  surtitre(ctx, S, b, x, y, a, p, c) { ctx.save(); ctx.globalAlpha *= p; ctx.fillStyle = c.vif; ecrire(ctx, b, x + 30 * S.u, y, a); ctx.strokeStyle = c.vif; ctx.lineWidth = 3 * S.u; const h = b.taille * 0.55; ctx.beginPath(); ctx.moveTo(x, y + b.taille * 0.5 - h / 2); ctx.lineTo(x + h * 0.8, y + b.taille * 0.5); ctx.lineTo(x, y + b.taille * 0.5 + h / 2); ctx.stroke(); ctx.restore(); },
  entree: (t) => ({ alpha: t > 0 ? 1 : 0 }),
  encreCarte: (S, role) => (role === 'bouton' ? lisible(S.pal.vif, [S.pal.fond, '#FFFFFF']) : S.pal.trait),
  carte(ctx, S, r, { role, i, t }) {
    const p = prog(t, 0, 0.6, courbes.doux), f = prog(t, 0.3, 0.4), fort = role === 'apres' || role === 'nous'; ctx.save(); ctx.globalAlpha *= f; ctx.fillStyle = role === 'bouton' ? S.pal.vif : voile(plusSombre(S.pal.fond, 0.25), 0.82); ctx.fillRect(r.x, r.y, r.l, r.h); if (fort) { ctx.globalAlpha *= 0.13; ctx.fillStyle = ctx.createPattern(hachures(S.pal.vif, 1.3), 'repeat'); ctx.fillRect(r.x, r.y, r.l, r.h); } ctx.restore();
    ctx.strokeStyle = fort || role === 'bouton' ? S.pal.vif : S.pal.trait; ctx.lineWidth = 3 * S.u; boite(ctx, S, r, p); if (role === 'photo') cote(ctx, S, r.x, r.x + r.l, r.y - 34 * S.u, prog(t, 0.4, 0.6, courbes.doux));
  },
  puce(ctx, S, r, { t, texte: n }) { const p = prog(t, 0.15, 0.5, courbes.doux), h = r.h * 0.42; ctx.strokeStyle = S.pal.vif; ctx.lineWidth = 3 * S.u; ctx.beginPath(); ctx.arc(r.cx, r.cy, h, -Math.PI / 2, -Math.PI / 2 + TAU * p); ctx.stroke(); trait(ctx, r.cx - h * 1.5, r.cy, r.cx - h, r.cy, p); trait(ctx, r.cx + h, r.cy, r.cx + h * 1.5, r.cy, p); if (p > 0.6) { regler(ctx, gros, h * 1.15); ctx.fillStyle = S.pal.vif; ctx.textAlign = 'center'; ctx.fillText(n, r.cx, r.cy + h * 0.4); ctx.textAlign = 'left'; } },
  apresPanneau(ctx, S, r, { role, t }) { if (role !== 'avant') return; const p = prog(t, S.duree * 0.3, 0.6, courbes.doux); ctx.save(); ctx.strokeStyle = S.pal.vif; ctx.lineWidth = 5 * S.u; trait(ctx, r.x + 12, r.y + 12, r.x + r.l - 12, r.y + r.h - 12, borne(p * 2)); trait(ctx, r.x + r.l - 12, r.y + 12, r.x + 12, r.y + r.h - 12, borne(p * 2 - 1)); ctx.restore(); },
  app: (S) => ({ fond: S.pal.fond, texte: S.pal.trait, carte: melange(S.pal.fond, S.pal.trait, 0.14), a: S.pal.vif, b: melange(S.pal.vif, S.pal.fond, 0.6), surA: lisible(S.pal.vif, [S.pal.fond, '#FFFFFF']), fort: gros, normal: mono }),
  nombre(ctx, S, s, x, y, taille, w, t) { ctx.lineWidth = taille * 0.012; ctx.strokeStyle = S.pal.trait; ctx.strokeText(s, x, y); const p = prog(t, S.T.compte[0], S.T.compte[1] - S.T.compte[0], courbes.doux); ctx.save(); ctx.beginPath(); ctx.rect(x - 20, y - taille * p * 0.78, w * 1.3 + 40, taille * 1.2); ctx.clip(); ctx.fillStyle = S.pal.vif; ctx.fillText(s, x, y); ctx.restore(); },
  sousChiffre(ctx, S, r, t) { ctx.strokeStyle = S.pal.trait; ctx.save(); ctx.translate(S.zone.x + S.zone.l - 20 * S.u, r.y + r.h * 0.08); ctx.rotate(Math.PI / 2); cote(ctx, S, 0, r.h * 0.76, 0, prog(t, 0.2, 0.9, courbes.doux)); ctx.restore(); },
});
H.trousse.telephone = (S, r, d) => { const h = Math.min(r.h, r.l * 2.05), im = H.trousse.ecran(S, h, d, plusSombre(S.pal.fond, 0.45)), l = im.width; return (ctx, t) => { const p = prog(t, 0, 0.9, courbes.doux), f = prog(t, 0.6, 0.7, courbes.doux), x = r.cx - l / 2, y = r.y; ctx.strokeStyle = S.pal.trait; ctx.lineWidth = 3.4 * S.u; ctx.save(); arrondi(ctx, x, y, l, h, l * 0.13); const D = (l + h) * 2; ctx.setLineDash([D * p, D]); ctx.stroke(); ctx.restore(); ctx.save(); ctx.beginPath(); ctx.rect(x - 10, y - 10, l + 20, (h + 20) * f); ctx.clip(); ctx.drawImage(im, x, y); ctx.restore(); if (f > 0 && f < 1) { ctx.strokeStyle = S.pal.vif; ctx.lineWidth = 4 * S.u; trait(ctx, x - 60 * S.u, y + h * f, x + l + 60 * S.u, y + h * f, 1); } ctx.strokeStyle = S.pal.vif; cote(ctx, S, x, x + l, y - 30 * S.u, prog(t, 0.5, 0.7, courbes.doux)); ctx.save(); ctx.translate(x + l + 40 * S.u, y); ctx.rotate(Math.PI / 2); cote(ctx, S, 0, h, 0, prog(t, 0.7, 0.8, courbes.doux)); ctx.restore(); }; };
H.trousse.photo = ((base) => (S, r, im) => { const tr = im && garderScene(S, 'dt', () => deuxTons(im, r.l, r.h, plusSombre(S.pal.fond, 0.4), plusClair(S.pal.trait, 0.2), 1.35)); return base(S, r, tr || im); })(H.trousse.photo);

export default {
  id: 'plan-architecte',
  ambiances: {
    cyanotype: { fond: '#123F78', trait: '#EAF4FF', vif: '#FFC94A', texte: '#EAF4FF' },
    calque: { fond: '#F4F0E4', trait: '#23303F', vif: '#D2431F', texte: '#23303F' },
    ardoise: { fond: '#15201F', trait: '#DDF5EC', vif: '#5BE6A8', texte: '#DDF5EC' },
  },
  marque: (m) => ({ fond: melange(m.accent, '#0A1424', 0.72), trait: '#F2F6FB', vif: m.accent2 && !/^#f{6}$/i.test(m.accent2) ? m.accent2 : plusClair(m.accent, 0.45), texte: '#F2F6FB' }),
  polices: { titre: gros, texte: mono },
  zone: (f, m) => (f.large ? (TEXTE_SEUL.includes(m) ? rogner(f.zone, 0, 0, f.zone.l * 0.34, 0) : f.zone) : f.haut ? f.zone : rogner(f.zone, 0, 0, 0, f.H * 0.12)),
  fond(ctx, S, t) {
    const { L, H: h } = S; ctx.drawImage(garder(`plan${S.pal.fond}${L}x${h}`, () => lutin(L, h, (c) => { c.fillStyle = S.pal.fond; c.fillRect(0, 0, L, h); poserTuile(c, tuilePapier(), L, h, { alpha: 0.5 }); const e = 40 * S.u; for (let i = 0; i * e < L; i++) { c.fillStyle = voile(S.pal.trait, i % 5 ? 0.075 : 0.17); c.fillRect(i * e, 0, i % 5 ? 1.4 : 2, h); } for (let j = 0; j * e < h; j++) { c.fillStyle = voile(S.pal.trait, j % 5 ? 0.075 : 0.17); c.fillRect(0, j * e, L, j % 5 ? 1.4 : 2); } c.strokeStyle = voile(S.pal.trait, 0.75); c.lineWidth = 3 * S.u; const m = 34 * S.u; c.strokeRect(m, m, L - m * 2, h - m * 2); c.lineWidth = 1.4 * S.u; c.strokeRect(m + 10 * S.u, m + 10 * S.u, L - m * 2 - 20 * S.u, h - m * 2 - 20 * S.u); [[m, m], [L - m, m], [m, h - m], [L - m, h - m]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 13 * S.u, 0, TAU); c.moveTo(x - 24 * S.u, y); c.lineTo(x + 24 * S.u, y); c.moveTo(x, y - 24 * S.u); c.lineTo(x, y + 24 * S.u); c.stroke(); }); })), 0, 0);
    if (S.modele === 'ecran' || S.modele === 'image') return; const e = Math.min(L, h) / 1080; ctx.save(); ctx.globalAlpha = S.large ? 1 : ['liste', 'etapes', 'comparaison'].includes(S.modele) ? 0.55 : 0.9; if (!(S.large && !TEXTE_SEUL.includes(S.modele))) maquette(ctx, S, L * (S.large ? 0.8 : S.haut ? 0.6 : 0.82), h * (S.large ? 0.86 : 0.955), e * (S.large ? 1 : S.haut ? 0.95 : 0.34), t + S.i * 2, S.i === 0); ctx.restore();
  },
  dessus(ctx, S, t) { vignette(ctx, S.L, S.H, 0.22); },
  trousse: H.trousse, scenes: H.scenes,
  transition: { duree: 0.6, dessiner(ctx, avant, apres, p, S) { // on fait glisser la feuille suivante sur la table
    const k = courbes.doux(p), { L, H: h } = S; ctx.save(); ctx.translate(-L * 0.35 * k, 0); avant(ctx); ctx.restore(); ctx.fillStyle = `rgba(0,0,0,${0.4 * k})`; ctx.fillRect(0, 0, L, h); ctx.save(); ctx.translate(L * (1 - k), 0); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 60; ctx.fillStyle = S.pal.fond; ctx.fillRect(0, 0, L, h); ctx.shadowColor = 'transparent'; ctx.beginPath(); ctx.rect(0, 0, L, h); ctx.clip(); apres(ctx); ctx.restore();
  } },
};
