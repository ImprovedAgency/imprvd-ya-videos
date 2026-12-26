// Pagne géométrique : des carreaux de motifs qui tournent par vagues, et le texte sur un aplat bordé.
import { borne, contraste, courbes, decaler, graine, lisible, melange, plusSombre, prog, TAU, voile } from './noyau.js';
import { composer, ecrire, regler } from './texte.js';
import { arrondi, couvrir, garder, lutin, poser, poserTuile, polygone, tuilePapier } from './matieres.js';
import { police } from './polices.js';
import { rect, rogner } from './modeles.js';
import { TEXTE_SEUL } from './film.js';
import { habiller, lettrages } from './base.js';

const gros = police('V Unbounded', 800), texte = police('V Jakarta', 700);
/** Un carreau de motif, dans un carré de côté e centré. c : [fond, a, b, d]. */
function carreau(x, k, e, c) {
  const h = e / 2, rond = (r, f, cx = 0, cy = 0) => { x.fillStyle = f; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); }, los = (r, f) => { x.fillStyle = f; polygone(x, [[0, -r], [r, 0], [0, r], [-r, 0]]); x.fill(); };
  x.fillStyle = c[0]; x.fillRect(-h - 1, -h - 1, e + 2, e + 2);
  if (k === 0) { rond(h * 0.94, c[1]); rond(h * 0.76, c[0]); rond(h * 0.6, c[2]); rond(h * 0.36, c[3]); rond(h * 0.16, c[0]); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; rond(h * 0.055, c[3], Math.cos(a) * h * 0.85, Math.sin(a) * h * 0.85); } }
  if (k === 1) { los(h, c[1]); los(h * 0.78, c[0]); los(h * 0.58, c[2]); los(h * 0.36, c[0]); los(h * 0.18, c[3]); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => { x.fillStyle = c[3]; polygone(x, [[a * h, b * h], [a * h, b * h * 0.45], [a * h * 0.45, b * h]]); x.fill(); }); }
  if (k === 2) { for (let i = 0; i < 8; i++) { x.save(); x.rotate((i / 8) * TAU); x.fillStyle = i % 2 ? c[1] : c[2]; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(h * 0.36, -h * 0.5, 0, -h * 0.96); x.quadraticCurveTo(-h * 0.36, -h * 0.5, 0, 0); x.fill(); x.fillStyle = c[0]; x.beginPath(); x.ellipse(0, -h * 0.55, h * 0.045, h * 0.2, 0, 0, TAU); x.fill(); x.restore(); } rond(h * 0.2, c[3]); rond(h * 0.09, c[0]); }
  if (k === 3) { const n = 4, q = e / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { x.fillStyle = [c[1], c[2], c[3], c[1]][j]; polygone(x, [[-h + i * q, -h + (j + 1) * q], [-h + (i + 0.5) * q, -h + j * q + q * 0.08], [-h + (i + 1) * q, -h + (j + 1) * q]]); x.fill(); } }
  if (k === 4) { x.save(); x.beginPath(); x.rect(-h - 1, -h - 1, e + 2, e + 2); x.clip(); [[1, c[1]], [0.8, c[0]], [0.62, c[2]], [0.42, c[0]], [0.25, c[3]]].forEach(([r, f]) => rond(e * r, f, -h, h)); x.restore(); }
  if (k === 5) { x.save(); x.beginPath(); x.rect(-h - 1, -h - 1, e + 2, e + 2); x.clip(); x.rotate(Math.PI / 4); const o = (l, w, f) => { x.fillStyle = f; x.beginPath(); x.moveTo(-l, 0); x.quadraticCurveTo(0, -w, l, 0); x.quadraticCurveTo(0, w, -l, 0); x.fill(); }; o(h * 1.36, h * 1.16, c[1]); o(h * 1.1, h * 0.8, c[0]); rond(h * 0.34, c[2]); rond(h * 0.17, c[3]); x.restore(); [[1, 1], [-1, -1]].forEach(([a, b]) => { rond(h * 0.13, c[3], a * h * 0.72, -b * h * 0.72); }); }
  if (k === 6) { for (let i = 0; i < 12; i++) { x.save(); x.rotate((i / 12) * TAU); x.fillStyle = i % 2 ? c[1] : c[2]; polygone(x, [[0, 0], [-h * 0.42, -h * 1.5], [h * 0.42, -h * 1.5]]); x.save(); x.restore(); x.globalAlpha = 1; x.fill(); x.restore(); } rond(h * 0.46, c[0]); rond(h * 0.34, c[3]); rond(h * 0.15, c[1]); }
}
const palettesCarreaux = (p) => [[p.creme, p.a, p.d, p.b], [p.a, p.creme, p.b, p.d], [p.d, p.b, p.creme, p.a], [p.b, p.creme, p.d, p.a], [p.d, p.a, p.b, p.creme]];
const tuile = (S, k, q, e) => garder(`car${S.pal.a}${S.pal.b}${S.pal.d}|${k}|${q}|${e | 0}`, () => lutin(e, e, (c, l) => { c.beginPath(); c.rect(0, 0, l, l); c.clip(); c.translate(l / 2, l / 2); carreau(c, k, l, palettesCarreaux(S.pal)[q]); c.translate(-l / 2, -l / 2); poserTuile(c, tuilePapier(), l, l, { alpha: 0.35 }); }));
/** Étoffe : une grille de carreaux ; une vague de quarts de tour la traverse. */
function etoffe(ctx, S, t, i0, deja) {
  const { L, H } = S, n = S.large ? 10 : S.haut ? 5 : 6, e = L / n, m = Math.ceil(H / e), y0 = (H - m * e) / 2, jeu = [[0, 1, 2], [4, 5, 0], [2, 3, 6], [5, 4, 1], [6, 0, 3]][i0 % 5];
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const v = (i * 2 + j * 3 + i0) % 5, k = jeu[(i + j * (j % 2 ? 2 : 1)) % 3], d = Math.hypot(i - (n - 1) / 2, j - (m - 1) / 2), p = deja ? 1 : prog(t, d * 0.035, 0.4, courbes.rebond), vague = (t * 0.55 - (i + j) * 0.09) % 2.2, tour = vague > 0 && vague < 0.8 ? courbes.doux(vague / 0.8) : vague >= 0.8 ? 1 : 0, base = ((i * 7 + j * 5) % 4) * 90;
    ctx.fillStyle = S.pal.d; ctx.fillRect(i * e - 0.5, y0 + j * e - 0.5, e + 1, e + 1); poser(ctx, (i + 0.5) * e, y0 + (j + 0.5) * e, { ech: p * (1 - 0.1 * Math.sin(tour * Math.PI)) * 1.004, rot: base + tour * 90 }, (c) => c.drawImage(tuile(S, k, v, e * 1.02), -e / 2, -e / 2, e, e));
  }
}
function tons(S) { const p = S.pal, l = [p.d, p.a, p.creme, p.b], f = S.modele === 'fin' ? p.a : l[S.i % 4], encre = lisible(f, [p.creme, p.d], 4.4), v = [p.b, p.a, p.creme, p.d].filter((x) => x !== f && x !== encre); return { fond: f, encre, vif: v.find((x) => contraste(x, f) >= 2.7) || encre, autre: v.find((x) => contraste(x, f) > 1.4) || encre }; }
/** Bordure tissée : deux filets et une rangée de triangles. */
function bordure(ctx, S, r, ep, a, b) {
  ctx.fillStyle = b; ctx.fillRect(r.x, r.y, r.l, r.h); const n = Math.max(2, Math.round(r.l / ep)), m = Math.max(2, Math.round(r.h / ep)), dx = r.l / n, dy = r.h / m; ctx.fillStyle = a;
  for (let i = 0; i < n; i++) { polygone(ctx, [[r.x + i * dx, r.y], [r.x + (i + 1) * dx, r.y], [r.x + (i + 0.5) * dx, r.y + ep * 0.9]]); ctx.fill(); polygone(ctx, [[r.x + i * dx, r.y + r.h], [r.x + (i + 1) * dx, r.y + r.h], [r.x + (i + 0.5) * dx, r.y + r.h - ep * 0.9]]); ctx.fill(); }
  for (let j = 0; j < m; j++) { polygone(ctx, [[r.x, r.y + j * dy], [r.x, r.y + (j + 1) * dy], [r.x + ep * 0.9, r.y + (j + 0.5) * dy]]); ctx.fill(); polygone(ctx, [[r.x + r.l, r.y + j * dy], [r.x + r.l, r.y + (j + 1) * dy], [r.x + r.l - ep * 0.9, r.y + (j + 0.5) * dy]]); ctx.fill(); }
}
const H = habiller({
  police: gros, texte, tons, inter: -0.045, espace: 0.9, interligne: 1.08, max: { petit: 48, normal: 74, grand: 122, geant: 300 }, maxChiffre: 430, maxPanneau: 60, maxSurtitre: 40, pastille: 0.98, tailleRangee: 0.32, cadre: 26,
  mots(ctx, S, b, x, y, a, t, o) {
    if (o.c.vif !== o.c.encre || o.petit) return lettrages.masque(ctx, S, b, x, y, a, t, o);
    // aucune couleur ne ressort assez sur ce fond : le mot important est posé sur un aplat
    ecrire(ctx, b, x, y, a, (k, m, mx, my, taille) => { if (!m.accent) return; const p = prog(t, (o.retard || 0) + m.i * 0.06, 0.45, courbes.doux); k.fillStyle = o.c.encre; k.fillRect(mx - taille * 0.09, my - taille * 0.84, (m.l + taille * 0.2) * p, taille * 1.06); });
    lettrages.masque(ctx, S, b, x, y, a, t, { ...o, c: { ...o.c, vif: o.c.fond } });
  },
  entree: (t, S, i, role) => { const p = prog(t, 0, 0.5, courbes.rebond); return role === 'rangee' ? { dx: (1 - prog(t, 0, 0.5)) * S.L * (i % 2 ? 1 : -1) } : { echY: p, ech: 0.9 + 0.1 * p, alpha: borne(p * 3) }; },
  encreCarte: (S, role, i) => lisible(couleurCarte(S, role, i), [S.pal.creme, S.pal.d], 4.2),
  carte(ctx, S, r, { role, i }) {
    const f = couleurCarte(S, role, i), c = tons(S), autre = lisible(f, [S.pal.b, S.pal.a, S.pal.creme, S.pal.d], 1.9), ep = role === 'photo' ? 26 * S.u : 20 * S.u; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = 22 * S.u; ctx.shadowOffsetY = 9 * S.u; ctx.fillStyle = f; ctx.fillRect(r.x, r.y, r.l, r.h); ctx.restore();
    if (role === 'photo') bordure(ctx, S, r, ep, S.pal.a, S.pal.creme); else if (role === 'avant' || role === 'apres') { const e = 58 * S.u; for (let k = 0; k * e < r.h; k++) { ctx.save(); ctx.beginPath(); ctx.rect(r.x + r.l - e, r.y, e, r.h); ctx.clip(); ctx.drawImage(tuile(S, role === 'avant' ? 1 : 2, role === 'avant' ? 2 : 0, e), r.x + r.l - e, r.y + k * e, e, e); ctx.restore(); } } else if (role === 'bouton') { ctx.strokeStyle = autre; ctx.lineWidth = 5 * S.u; ctx.strokeRect(r.x + 10 * S.u, r.y + 10 * S.u, r.l - 20 * S.u, r.h - 20 * S.u); }
  },
  puce(ctx, S, r, { i, t, numero, texte: n }) { const e = r.h, q = prog(t, 0.2, 0.7, courbes.doux); ctx.save(); ctx.beginPath(); ctx.rect(r.x - r.h * 0.04, r.y - r.h * 0.02, e * 1.02, e * 1.04); ctx.clip(); poser(ctx, r.cx - r.h * 0.03, r.cy, { ech: 1.05, rot: (1 - q) * 180 }, (c) => c.drawImage(tuile(S, [2, 0, 6, 1, 5][i % 5], [0, 1, 3, 2, 4][(i + S.i) % 5], e), -e / 2, -e / 2, e, e)); ctx.restore(); if (numero) { ctx.fillStyle = S.pal.d; ctx.beginPath(); ctx.arc(r.cx - r.h * 0.03, r.cy, r.h * 0.3, 0, TAU); ctx.fill(); regler(ctx, gros, r.h * 0.34); ctx.fillStyle = S.pal.creme; ctx.textAlign = 'center'; ctx.fillText(n, r.cx - r.h * 0.03, r.cy + r.h * 0.12); ctx.textAlign = 'left'; } },
  app: (S) => ({ fond: S.pal.creme, texte: S.pal.d, carte: '#FFFFFF', a: S.pal.a, b: S.pal.b, surA: lisible(S.pal.a, [S.pal.creme, S.pal.d], 3.5), fort: gros, normal: texte }),
});
function couleurCarte(S, role, i) { const p = S.pal, c = tons(S), l = [p.creme, p.b, p.a, p.d].filter((x) => x !== c.fond); if (role === 'rangee') return l[i % l.length]; if (role === 'bouton') return c.encre; if (role === 'avant' || role === 'client') return c.fond === p.creme ? p.d : p.creme; if (role === 'photo') return p.creme; return l.find((x) => x !== p.creme && x !== p.d) || l[0]; }
/** L'aplat qui porte le texte : il laisse voir l'étoffe tout autour. */
const plaque = (S) => { const z = S.zone, m = S.haut ? 54 * S.u : 46 * S.u, x = Math.max(18 * S.u, z.x - m), d = Math.min(S.L - 18 * S.u, z.x + z.l + m); return rect(x, z.y - m, d - x, z.h + m * 2); };

export default {
  id: 'pagne-geometrique',
  ambiances: {
    indigo: { a: '#F2651D', b: '#FFC233', d: '#1C1B5E', creme: '#FFF4DE', fond: '#1C1B5E', texte: '#FFF4DE', vif: '#F2651D' },
    foret: { a: '#D9342B', b: '#F7B52C', d: '#0B4A3C', creme: '#FBF3DF', fond: '#0B4A3C', texte: '#FBF3DF', vif: '#D9342B' },
    prune: { a: '#0FA3A3', b: '#FF9E5E', d: '#5A1244', creme: '#FFF1E6', fond: '#5A1244', texte: '#FFF1E6', vif: '#0FA3A3' },
  },
  marque: (m) => ({ a: m.accent, b: m.accent2 && !/^#f{6}$/i.test(m.accent2) ? m.accent2 : decaler(m.accent, 40, 1, 1.3), d: melange(decaler(m.accent, 200, 0.8, 0.6), '#101018', 0.5), fond: '#101018', vif: m.accent }),
  polices: { titre: gros, texte },
  zone: (f, m) => (f.large ? rogner(f.zone, 20 * f.u, 34 * f.u, TEXTE_SEUL.includes(m) ? f.zone.l * 0.36 : 20 * f.u, 34 * f.u) : f.haut ? rogner(f.zone, 14 * f.u, 0, 0, 0) : rogner(f.zone, 40 * f.u, 40 * f.u, 40 * f.u, 110 * f.u)),
  fond(ctx, S, t) {
    etoffe(ctx, S, S.i ? t : t + 3, S.i, S.i === 0); const c = tons(S), p = S.i ? prog(t, 0.12, 0.5) : 1, r = plaque(S), sans = S.modele === 'ecran', ep = 26 * S.u, q = sans ? rect(r.x, r.y, r.l, S.large ? r.h : r.h * (S.haut ? 0.36 : 0.32)) : r;
    poser(ctx, q.cx, q.cy, { ech: 1, echY: p }, (k) => { k.save(); k.shadowColor = 'rgba(0,0,0,.35)'; k.shadowBlur = 40 * S.u; k.fillStyle = c.fond; k.fillRect(-q.l / 2, -q.h / 2, q.l, q.h); k.restore(); bordure(k, S, rect(-q.l / 2, -q.h / 2, q.l, q.h), ep, c.autre, c.encre); k.fillStyle = c.fond; k.fillRect(-q.l / 2 + ep, -q.h / 2 + ep, q.l - ep * 2, q.h - ep * 2); k.save(); k.translate(-q.l / 2 + ep, -q.h / 2 + ep); poserTuile(k, tuilePapier(), q.l - ep * 2, q.h - ep * 2, { alpha: 0.3 }); k.restore(); });
  },
  trousse: H.trousse, scenes: H.scenes,
  transition: { duree: 0.7, dessiner(ctx, avant, apres, p, S) { // les carreaux se retournent un à un depuis le centre
    const A = S.film.tampon(0), B = S.film.tampon(1); avant(A); apres(B); const n = S.large ? 10 : S.haut ? 5 : 6, e = S.L / n, m = Math.ceil(S.H / e), y0 = (S.H - m * e) / 2, dm = Math.hypot(n, m) / 2; ctx.fillStyle = S.pal.d; ctx.fillRect(0, 0, S.L, S.H);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const d = Math.hypot(i - (n - 1) / 2, j - (m - 1) / 2) / dm, k = courbes.doux(borne((p - d * 0.55) / 0.45)), im = (k < 0.5 ? A : B).canvas, x = i * e, y = y0 + j * e, w = Math.abs(Math.cos(k * Math.PI)); ctx.save(); ctx.translate(x + e / 2, y + e / 2); ctx.scale((j + i) % 2 ? 1 : w, (j + i) % 2 ? w : 1); ctx.beginPath(); ctx.rect(-e / 2 - 0.5, -e / 2 - 0.5, e + 1, e + 1); ctx.clip(); ctx.drawImage(im, -x - e / 2, -y - e / 2); ctx.restore(); }
  } },
};
