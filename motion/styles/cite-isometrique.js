// Cité isométrique : une ville en volumes qui pousse sous le texte. La caméra avance de quartier en quartier.
import { borne, courbes, decaler, graine, lisible, luminance, melange, mele, plusClair, plusSombre, prog, TAU, voile, franc } from './noyau.js';
import { composer, ecrire, regler, lettres } from './texte.js';
import { arrondi, garder, halo, poser, polygone } from './matieres.js';
import { police } from './polices.js';
import { rect, rogner } from './modeles.js';
import { TEXTE_SEUL } from './film.js';
import { habiller } from './base.js';

const gros = police('V Sora', 800), texte = police('V Sora', 600), CX = Math.cos(Math.PI / 6), SX = 0.5;
const tons = (S) => ({ fond: S.pal.ciel, encre: S.pal.encre, vif: S.pal.vif, doux: S.pal.encre });
const face = (ctx, pts, c) => { ctx.fillStyle = c; polygone(ctx, pts); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 0.8; ctx.stroke(); };
/** Bloc : P projette (x, y, z) ; trois faces, une lumière venue de gauche. */
function volume(ctx, P, x, z, l, f, y0, h, c, { toit = null } = {}) {
  const A = P(x, y0 + h, z), B = P(x + l, y0 + h, z), C = P(x + l, y0 + h, z + f), D = P(x, y0 + h, z + f), C0 = P(x + l, y0, z + f), D0 = P(x, y0, z + f), B0 = P(x + l, y0, z);
  face(ctx, [D, C, C0, D0], c); face(ctx, [C, B, B0, C0], plusSombre(c, 0.24)); face(ctx, [A, B, C, D], toit || plusClair(c, 0.26));
}
function quad(ctx, P, a, b, c, d) { polygone(ctx, [P(...a), P(...b), P(...c), P(...d)]); ctx.fill(); }
function arbre(ctx, P, x, z, e, c) { const [a, b] = P(x, 0, z), [, y] = P(x, e * 1.5, z); ctx.fillStyle = voile('#000000', 0.12); ctx.beginPath(); ctx.ellipse(a + e * 0.16, b, e * 0.5, e * 0.24, 0, 0, TAU); ctx.fill(); ctx.fillStyle = plusSombre(c, 0.5); ctx.fillRect(a - e * 0.05, y, e * 0.1, b - y); ctx.fillStyle = plusSombre(c, 0.14); ctx.beginPath(); ctx.arc(a, y, e * 0.46, 0, TAU); ctx.fill(); ctx.fillStyle = plusClair(c, 0.14); ctx.beginPath(); ctx.arc(a - e * 0.11, y - e * 0.12, e * 0.31, 0, TAU); ctx.fill(); }
function immeuble(ctx, S, P, x, z, l, f, h, c, g, t) {
  const r = graine(`im${g}`), nuit = S.pal.nuit; volume(ctx, P, x, z, l, f, 0, h, c); if (h < 14) return; const n = Math.max(1, Math.floor(h / 26)), m = 3, clair = nuit ? S.pal.lampe : plusClair(c, 0.62), eteint = nuit ? plusSombre(c, 0.45) : plusSombre(c, 0.2);
  for (let j = 0; j < n; j++) { const y = 9 + j * 26, k = borne((h - y - 14) / 6); if (k <= 0) break; for (let i = 0; i < m; i++) { const u = (i + 0.24) / m, v = (i + 0.76) / m, al = r() > (nuit ? 0.42 : 0.3); ctx.fillStyle = al ? clair : eteint; quad(ctx, P, [x + l * u, y, z + f], [x + l * v, y, z + f], [x + l * v, y + 12, z + f], [x + l * u, y + 12, z + f]); const al2 = r() > (nuit ? 0.5 : 0.35); ctx.fillStyle = al2 ? (nuit ? melange(S.pal.lampe, c, 0.25) : plusClair(c, 0.34)) : plusSombre(eteint, 0.18); quad(ctx, P, [x + l, y, z + f * u], [x + l, y, z + f * v], [x + l, y + 12, z + f * v], [x + l, y + 12, z + f * u]); } }
  const type = r(); if (type > 0.66) volume(ctx, P, x + l * 0.22, z + f * 0.22, l * 0.3, f * 0.3, h, 12, plusClair(c, 0.1)); else if (type > 0.4) { const A = P(x + l * 0.5, h, z + f * 0.5), B = P(x + l * 0.5, h + 34, z + f * 0.5); ctx.strokeStyle = plusSombre(c, 0.35); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.stroke(); ctx.fillStyle = Math.floor(t * 1.4 + r() * 3) % 2 ? S.pal.vif : plusSombre(S.pal.vif, 0.4); ctx.beginPath(); ctx.arc(B[0], B[1], 4.4, 0, TAU); ctx.fill(); } else if (type > 0.2) { ctx.fillStyle = S.pal.arbre; quad(ctx, P, [x + l * 0.15, h + 0.5, z + f * 0.15], [x + l * 0.85, h + 0.5, z + f * 0.15], [x + l * 0.85, h + 0.5, z + f * 0.85], [x + l * 0.15, h + 0.5, z + f * 0.85]); }
}
/** Quand le texte descend, la ville se fait plus basse. */
const abaisser = (S) => (['fin', 'citation', 'image'].includes(S.modele) ? 1 : 0);
/** La ville vue à la position `cam` (en quartiers). pousse : 0 à 1, hauteur des immeubles. */
function ville(ctx, S, t, cam, pousse = () => 1, tour = null, bas = 0) {
  const { L, H } = S, ech = Math.min(L, H) / 1080 * (S.large ? 1.05 : 1.28), e = 150, ox = L * (S.large ? 0.78 : 0.5), oy = H * (S.large ? 0.8 : S.haut ? 0.86 + 0.085 * bas : 0.96), dx = cam * e * 2, dz = cam * e * 0.6;
  const P = (x, y, z) => { const X = x - dx, Z = z + dz; return [ox + (X - Z) * CX * ech, oy + (X + Z) * SX * ech - y * ech]; }, horizon = (gx, gz) => { const [, y] = P(gx * e, 0, gz * e); return y; };
  const c0 = Math.round(cam * 2), z0 = -Math.round(cam * 0.6), R = S.large ? 10 : 7, cases = []; for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) cases.push([c0 + i, z0 + j]); cases.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
  const haut = H * (S.large ? 0.34 + 0.3 * bas : S.haut ? 0.7 + 0.085 * bas : 0.78), brume = (y, x) => borne((y - haut) / (H * (S.large ? 0.22 : 0.1))) * (S.large ? borne((x - L * (0.5 + 0.0001 * y) + (y - H * 0.7) * 0.5) / (L * 0.12)) : 1);
  // sol et rues
  const vu = cases.map(([gx, gz]) => [gx, gz, horizon(gx + 0.5, gz + 0.5), P((gx + 0.5) * e, 0, (gz + 0.5) * e)[0]]).filter(([, , y, x]) => y > haut - 60 && y < H + 460 && x > -240 && x < L + 240);
  const route = 34; vu.forEach(([gx, gz, y, xp]) => { ctx.globalAlpha = brume(y, xp); const x = gx * e, z = gz * e; ctx.fillStyle = S.pal.route; quad(ctx, P, [x - 1, 0, z - 1], [x + e + 1, 0, z - 1], [x + e + 1, 0, z + e + 1], [x - 1, 0, z + e + 1]); ctx.fillStyle = voile(S.pal.marque, 0.8); for (let k = 0; k < 3; k++) { quad(ctx, P, [x + 14 + k * 50, 0, z + route / 2 - 1.6], [x + 36 + k * 50, 0, z + route / 2 - 1.6], [x + 36 + k * 50, 0, z + route / 2 + 1.6], [x + 14 + k * 50, 0, z + route / 2 + 1.6]); quad(ctx, P, [x + route / 2 - 1.6, 0, z + 14 + k * 50], [x + route / 2 + 1.6, 0, z + 14 + k * 50], [x + route / 2 + 1.6, 0, z + 36 + k * 50], [x + route / 2 - 1.6, 0, z + 36 + k * 50]); } });
  vu.forEach(([gx, gz, y, xp]) => {
    ctx.globalAlpha = brume(y, xp); const x = gx * e + route, z = gz * e + route, w = e - route, r = graine(`q${gx},${gz}`), v = r();
    // voitures, dans les rues derrière le bloc
    [[0, 1], [1, 0]].forEach(([axe], n) => { const h = graine(`v${gx},${gz},${n}`); if (h() > 0.42) return; const k = (t * (0.16 + h() * 0.12) + h()) % 1, col = [S.pal.vif, S.pal.b1, S.pal.b3, '#FFFFFF'][Math.floor(h() * 4)], s = axe ? [gx * e + k * e, gz * e + 5, 25, 12] : [gx * e + 19, gz * e + k * e, 12, 25]; volume(ctx, P, s[0], s[1], s[2], s[3], 0, 8, col); volume(ctx, P, s[0] + s[2] * 0.2, s[1] + s[3] * 0.2, s[2] * 0.6, s[3] * 0.6, 8, 6, plusClair(col, 0.5)); });
    volume(ctx, P, x, z, w, w, 0, 5, S.pal.trottoir);
    if (tour && gx === tour.x && gz === tour.z) { tour.dessin(P, x, z, w); return; }
    const p = pousse(gx - c0, gz - z0), Q = (a, b, c) => P(a, b + 5, c), cols = [S.pal.b1, S.pal.b2, S.pal.b3, S.pal.b4];
    if (v < 0.17) { ctx.fillStyle = S.pal.herbe; quad(ctx, Q, [x + 8, 0.5, z + 8], [x + w - 8, 0.5, z + 8], [x + w - 8, 0.5, z + w - 8], [x + 8, 0.5, z + w - 8]); [[0.28, 0.3], [0.7, 0.34], [0.36, 0.72], [0.74, 0.74]].forEach(([a, b]) => arbre(ctx, Q, x + w * a, z + w * b, 44 * ech * borne(p * 1.2), S.pal.arbre)); return; }
    if (v < 0.52) { const h = (70 + r() * 190) * p; immeuble(ctx, S, Q, x + 10, z + 10, w - 20, w - 20, h, cols[Math.floor(r() * 4)], `${gx},${gz}`, t); return; }
    const a = (40 + r() * 120) * p, b = (60 + r() * 170) * p, c = (30 + r() * 80) * p, m = (w - 26) / 2; immeuble(ctx, S, Q, x + 8, z + 8, m, m, b, cols[Math.floor(r() * 4)], `${gx},${gz}b`, t); immeuble(ctx, S, Q, x + 18 + m, z + 8, m, m, a, cols[Math.floor(r() * 4)], `${gx},${gz}a`, t); immeuble(ctx, S, Q, x + 8, z + 18 + m, m, m, c, cols[Math.floor(r() * 4)], `${gx},${gz}c`, t); arbre(ctx, Q, x + 18 + m * 1.5, z + 18 + m * 1.5, 40 * ech * borne(p * 1.2), S.pal.arbre);
  });
  ctx.globalAlpha = 1;
}
function ciel(ctx, S, t, cam = 0) {
  const { L, H } = S, g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, S.pal.ciel); g.addColorStop(0.75, S.pal.ciel2); ctx.fillStyle = g; ctx.fillRect(0, 0, L, H); const R = Math.min(L, H); ctx.fillStyle = S.pal.astre; ctx.beginPath(); ctx.arc(L * (S.large ? 0.9 : 0.84), H * (S.large ? 0.16 : 0.1), R * 0.075, 0, TAU); ctx.fill(); halo(ctx, L * (S.large ? 0.9 : 0.84), H * (S.large ? 0.16 : 0.1), R * 0.34, S.pal.astre, 0.35);
  if (S.pal.nuit) { const r = graine('astres'); for (let i = 0; i < 70; i++) { ctx.fillStyle = voile('#ffffff', 0.25 + 0.5 * Math.abs(Math.sin(t * 1.3 + i))); ctx.fillRect(r() * L, r() * H * 0.7, 3 * S.u, 3 * S.u); } }
  else [[0.12, 0.09, 1], [0.6, 0.17, 0.7]].forEach(([x, y, k], i) => { const X = ((x * L + t * 9 * k - cam * 60 + L * 2) % (L * 1.3)) - L * 0.15, Y = y * H; ctx.fillStyle = voile('#ffffff', 0.62); [[0, 0, 46], [44, -16, 58], [98, 0, 44]].forEach(([a, b, r]) => { ctx.beginPath(); ctx.arc(X + a * S.u * k, Y + b * S.u * k, r * S.u * k, 0, TAU); ctx.fill(); }); ctx.fillRect(X, Y, 98 * S.u * k, 44 * S.u * k); });
}
const pousser = (S, t) => (i, j) => (S.i ? 1 : prog(t + 1.1, 0.1 + (Math.abs(i) + Math.abs(j)) * 0.07, 0.8, courbes.rebond));
/** Texte en relief : la tranche est empilée en biais, puis la face. */
function relief(ctx, dessin, prof, couleur, tranche) { ctx.fillStyle = tranche; for (let i = Math.max(1, Math.round(prof)); i > 0; i -= 1.5) { ctx.save(); ctx.translate(i * 0.86, i * 0.5); dessin(ctx); ctx.restore(); } ctx.fillStyle = couleur; dessin(ctx); }
const H0 = habiller({
  police: gros, texte, tons, inter: -0.045, espace: 0.95, interligne: 1.08, max: { petit: 50, normal: 84, grand: 142, geant: 330 }, maxChiffre: 400, maxPanneau: 68, tailleRangee: 0.33, pastille: 0.66, cadre: 14, rayon: 18,
  mots(ctx, S, b, x, y, a, t, { c, retard = 0, couleur, petit }) {
    ecrire(ctx, b, x, y, a, (k, m, mx, my, taille) => { const q = t - retard - m.i * Math.min(0.1, 0.6 / b.mots.length); if (q <= 0) return; const col = m.accent ? c.vif : couleur || c.encre; if (petit) { const p = prog(q, 0, 0.4); k.save(); k.globalAlpha *= p; k.fillStyle = col; k.fillText(m.texte, mx, my + (1 - p) * 20 * S.u); k.restore(); return; } const p = prog(q, 0, 0.5, courbes.rebond), dy = -(1 - p) * 160 * S.u; k.save(); k.globalAlpha *= borne(p * 2.4); relief(k, (o) => o.fillText(m.texte, mx, my + dy), taille * 0.085, col, S.pal.nuit ? plusSombre(melange(col, S.pal.ciel, 0.55), 0.12) : melange(col, S.pal.ciel, m.accent ? 0.5 : 0.68)); k.restore(); });
  },
  entree: (t, S) => { const p = prog(t, 0, 0.5, courbes.rebond); return { dy: -(1 - p) * 200 * S.u, alpha: borne(p * 2.4) }; },
  encreCarte: (S, role, i) => lisible(carteCouleur(S, role, i), ['#FFFFFF', S.pal.encreCarte], 3.6),
  carte(ctx, S, r, { role, i }) { const f = carteCouleur(S, role, i), d = (role === 'photo' ? 30 : 22) * S.u, dx = d, dy = d * 0.58; polygone(ctx, [[r.x, r.y + r.h], [r.x + r.l, r.y + r.h], [r.x + r.l + dx, r.y + r.h + dy], [r.x + dx, r.y + r.h + dy]]); ctx.fillStyle = plusSombre(f, 0.34); ctx.fill(); polygone(ctx, [[r.x + r.l, r.y], [r.x + r.l + dx, r.y + dy], [r.x + r.l + dx, r.y + r.h + dy], [r.x + r.l, r.y + r.h]]); ctx.fillStyle = plusSombre(f, 0.2); ctx.fill(); ctx.fillStyle = f; ctx.fillRect(r.x, r.y, r.l, r.h); },
  puce(ctx, S, r, { i, t, numero, texte: n }) { const e = r.h * 0.5, p = prog(t, 0.15, 0.5, courbes.rebond), f = carteCouleur(S, 'rangee', i), c = lisible(f, [S.pal.vif, S.pal.b1, S.pal.b3, '#FFFFFF'], 1.6), P = (x, y, z) => [r.cx + (x - z) * CX, r.cy + r.h * 0.28 + (x + z) * SX - y]; if (numero) { regler(ctx, gros, r.h * 0.8, -0.04); ctx.textAlign = 'center'; relief(ctx, (o) => o.fillText(n, r.cx, r.cy + r.h * 0.29), 7 * S.u, lisible(f, ['#FFFFFF', S.pal.encreCarte], 3.6), voile('#000000', 0.25)); ctx.textAlign = 'left'; return; } volume(ctx, P, -e / 2, -e / 2, e, e, 0, e * (0.35 + 0.25 * (i % 3)) * p * 1.35, c); },
  app: (S) => ({ fond: '#FFFFFF', texte: S.pal.encreCarte, carte: melange('#FFFFFF', S.pal.b2, 0.16), a: S.pal.vif, b: S.pal.b3, surA: lisible(S.pal.vif, ['#FFFFFF', S.pal.encreCarte], 3.4), fort: gros, normal: texte }),
});
function carteCouleur(S, role, i) { const p = S.pal; if (role === 'rangee') return [p.b1, p.b2, p.b3, p.b4][i % 4]; if (role === 'avant' || role === 'client' || role === 'photo') return '#FFFFFF'; return p.vif; }

export default {
  id: 'cite-isometrique',
  ambiances: {
    midi: { ciel: '#FFF3DF', ciel2: '#FFD9B0', astre: '#FFB23E', encre: '#23264D', encreCarte: '#23264D', vif: '#E8452C', b1: '#F0705A', b2: '#2E9C95', b3: '#F5B23E', b4: '#5A6BD8', route: '#8D90B0', marque: '#FFFFFF', trottoir: '#F1E6D6', herbe: '#8CCB7A', arbre: '#3E9B62', lampe: '#FFF1B8', nuit: false, fond: '#FFF3DF', texte: '#23264D' },
    crepuscule: { ciel: '#3B1F5E', ciel2: '#D9567A', astre: '#FFD28A', encre: '#FFF5EC', encreCarte: '#2A1545', vif: '#FFB347', b1: '#B8447E', b2: '#6B3FA0', b3: '#E8695A', b4: '#4A2E86', route: '#2C1A4C', marque: '#FFC98A', trottoir: '#7A4C96', herbe: '#5B4A9A', arbre: '#8457B8', lampe: '#FFE08A', nuit: true, fond: '#3B1F5E', texte: '#FFF5EC' },
    nuit: { ciel: '#0A1433', ciel2: '#1D3A6E', astre: '#F4F1D0', encre: '#F4F8FF', encreCarte: '#0A1433', vif: '#36E0C0', b1: '#2B4C9B', b2: '#3A6FC4', b3: '#24408A', b4: '#4B5FB8', route: '#0E1C44', marque: '#6C8AD8', trottoir: '#34508F', herbe: '#1F6B6B', arbre: '#2E9A84', lampe: '#FFDf7a', nuit: true, fond: '#0A1433', texte: '#F4F8FF' },
  },
  marque: (m) => ({ vif: franc(m.accent, '#FFF6EA'), b1: melange(m.accent, '#FFFFFF', 0.22), b2: decaler(m.accent, 170, 0.8, 0.95), b3: m.accent2 && !/^#f{6}$/i.test(m.accent2) ? m.accent2 : decaler(m.accent, 40, 1, 1.2), b4: decaler(m.accent, 210, 0.7, 1.05), ciel: melange(m.accent, '#FFFFFF', 0.9), ciel2: melange(m.accent, '#FFFFFF', 0.68), encre: melange(m.accent, '#12142B', 0.88), encreCarte: melange(m.accent, '#12142B', 0.88), fond: '#FFFFFF' }),
  polices: { titre: gros, texte },
  zone: (f, m) => (f.large ? (TEXTE_SEUL.includes(m) ? rogner(f.zone, 0, 0, f.zone.l * 0.4, 0) : f.zone) : f.haut ? rogner(f.zone, 0, 0, 0, TEXTE_SEUL.includes(m) && m !== 'fin' ? f.H * 0.06 : 0) : rogner(f.zone, 0, 0, 0, f.H * (TEXTE_SEUL.includes(m) || m === 'image' ? 0.25 : 0.12))),
  fond(ctx, S, t) {
    if (S.modele === 'chiffre') return; ciel(ctx, S, S.debut + t, S.i); ville(ctx, S, S.debut + t, S.i + t * 0.012, pousser(S, t), null, abaisser(S));
  },
  trousse: H0.trousse,
  scenes: {
    ...H0.scenes,
    /** Une tour monte pendant que le nombre compte. */
    chiffre(S) {
      const base = H0.scenes.chiffre(S), v = H0.compteur(S), tour = { x: S.i * 2 + (S.large ? 0 : 1), z: -Math.round(S.i * 0.6) + (S.large ? 0 : 1) };
      return (ctx, t) => { ciel(ctx, S, S.debut + t, S.i); const h = 40 + v.p(t) * (S.large ? 470 : 420); ville(ctx, S, S.debut + t, S.i + t * 0.012, pousser(S, t), { ...tour, dessin: (P, x, z, w) => { const Q = (a, b, c) => P(a, b + 5, c); immeuble(ctx, S, Q, x + 8, z + 8, w - 16, w - 16, h, S.pal.vif, 'tour', t); if (v.p(t) > 0.98) { const A = Q(x + w / 2, h, z + w / 2), B = Q(x + w / 2, h + 90, z + w / 2), o = Math.sin(t * 6) * 5; ctx.strokeStyle = S.pal.encre; ctx.lineWidth = 5 * S.u; ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.stroke(); ctx.fillStyle = S.pal.b3; polygone(ctx, [B, [B[0] + 62 * S.u, B[1] + 18 * S.u + o], [B[0], B[1] + 40 * S.u]]); ctx.fill(); } } }); base(ctx, t); };
    },
  },
  transition: { duree: 0.85, dessiner(ctx, avant, apres, p, S, t) { // la caméra avance d'un quartier ; les textes suivent
    const k = courbes.doux(p), A = S.film.scenes[S.i - 1], ta = A.duree + t - S.debut, tb = t - S.debut, { L } = S, chiffre = A.modele === 'chiffre' || S.modele === 'chiffre';
    if (chiffre) { ctx.save(); ctx.translate(-L * k, 0); ctx.beginPath(); ctx.rect(0, 0, L, S.H); ctx.clip(); avant(ctx); ctx.restore(); ctx.save(); ctx.translate(L * (1 - k), 0); ctx.beginPath(); ctx.rect(0, 0, L, S.H); ctx.clip(); apres(ctx); ctx.restore(); return; }
    const cam = mele(A.i + ta * 0.012, S.i + tb * 0.012, k); ciel(ctx, S, t, cam); ville(ctx, S, t, cam, undefined, null, mele(abaisser(A), abaisser(S), k)); ctx.save(); ctx.translate(-L * 1.1 * k, 0); S.film.scene(ctx, S.i - 1, ta, { sansFond: true }); ctx.restore(); ctx.save(); ctx.translate(L * 1.1 * (1 - k), 0); S.film.scene(ctx, S.i, tb, { sansFond: true }); ctx.restore();
  } },
};
