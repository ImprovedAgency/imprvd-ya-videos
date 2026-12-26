// Craie sur tableau : tout s'écrit à la main, la craie suit les mots, l'éponge passe entre deux scènes.
import { borne, bruit2, courbes, graine, lisible, melange, mele, plusClair, plusSombre, prog, signe, TAU, voile } from './noyau.js';
import { composer, ecrire, regler, BASE } from './texte.js';
import { arrondi, couvrir, garder, lutin, poser, polygone, poserTuile, toile, tuilePapier, vignette } from './matieres.js';
import { police } from './polices.js';
import { rect } from './modeles.js';
import { habiller } from './base.js';

const craie = police('V Craie', 400);
const tons = (S) => ({ fond: S.pal.fond, encre: S.pal.craie, vif: [S.pal.a, S.pal.b, S.pal.c][S.i % 3], autre: [S.pal.b, S.pal.c, S.pal.a][S.i % 3], doux: S.pal.craie });
/** Trous de la craie : là où le tableau n'a pas pris. */
const trous = () => garder('trous', () => lutin(420, 420, (c) => { const im = c.createImageData(420, 420), h = graine('craie'), a = bruit2('ca', 210), b = bruit2('cb', 42); for (let y = 0; y < 420; y++) for (let x = 0; x < 420; x++) { const v = a(x / 2, y / 2) * 0.6 + b(x / 10, y / 10) * 0.25 + h() * 0.4; im.data[(y * 420 + x) * 4 + 3] = v > 0.78 ? 215 : v > 0.68 ? 90 : 0; } c.putImageData(im, 0, 0); }));
/** Trait à main levée : deux passages légèrement décalés. */
function trace(ctx, S, pts, p, couleur, ep, g) {
  if (p <= 0) return; ctx.save(); ctx.strokeStyle = couleur; ctx.lineCap = ctx.lineJoin = 'round'; let tot = 0; const d = pts.map((q, i) => (i ? (tot += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1])) : 0));
  for (let k = 0; k < 2; k++) { ctx.lineWidth = ep * S.u * (k ? 0.55 : 1); ctx.globalAlpha *= k ? 0.6 : 1; ctx.beginPath(); const fin = tot * p; pts.forEach((q, i) => { const o = (n) => signe(g, k, n, i) * 3.2 * S.u; if (i && d[i - 1] > fin) return; let [x, y] = q; if (i && d[i] > fin) { const f = (fin - d[i - 1]) / (d[i] - d[i - 1]); x = mele(pts[i - 1][0], x, f); y = mele(pts[i - 1][1], y, f); } i ? ctx.lineTo(x + o('x'), y + o('y')) : ctx.moveTo(x + o('x'), y + o('y')); }); ctx.stroke(); } ctx.restore();
}
const ligne = (x0, y0, x1, y1, n = 6) => Array.from({ length: n + 1 }, (_, i) => [mele(x0, x1, i / n), mele(y0, y1, i / n)]);
const cadre = (r) => [...ligne(r.x, r.y, r.x + r.l, r.y, 5), ...ligne(r.x + r.l, r.y, r.x + r.l, r.y + r.h, 3), ...ligne(r.x + r.l, r.y + r.h, r.x, r.y + r.h, 5), ...ligne(r.x, r.y + r.h, r.x + 4, r.y - 6, 3)];
const cercle = (x, y, rx, ry, tours = 1.12) => Array.from({ length: 34 }, (_, i) => { const a = -2 + (i / 33) * TAU * tours; return [x + Math.cos(a) * rx * (1 + i * 0.001), y + Math.sin(a) * ry * (1 + i * 0.001)]; });
/** Petits dessins de marge. */
const DESSINS = {
  etoile: (r) => Array.from({ length: 11 }, (_, i) => { const a = -Math.PI / 2 + (i / 10) * TAU, q = i % 2 ? r * 0.42 : r; return [Math.cos(a) * q, Math.sin(a) * q]; }),
  spirale: (r) => Array.from({ length: 50 }, (_, i) => { const a = i * 0.36, q = r * i / 50; return [Math.cos(a) * q, Math.sin(a) * q]; }),
  fleche: (r) => [[-r, r * 0.3], [-r * 0.4, -r * 0.35], [r * 0.2, -r * 0.4], [r * 0.9, 0], [r * 0.5, -r * 0.42], [r * 0.9, 0], [r * 0.36, r * 0.26]],
  eclair: (r) => [[r * 0.2, -r], [-r * 0.4, r * 0.1], [r * 0.1, r * 0.05], [-r * 0.2, r], [r * 0.5, -r * 0.15], [0, -r * 0.1], [r * 0.2, -r]],
  zigzag: (r) => Array.from({ length: 9 }, (_, i) => [-r + i * r / 4, i % 2 ? r * 0.25 : -r * 0.25]),
  ampoule: (r) => [...Array.from({ length: 22 }, (_, i) => { const a = 2.2 + (i / 21) * 5.02; return [Math.cos(a) * r * 0.62, -r * 0.25 + Math.sin(a) * r * 0.62]; }), [r * 0.26, r * 0.62], [-r * 0.26, r * 0.62], [-r * 0.36, r * 0.26], [-r * 0.26, r * 0.62], [-r * 0.2, r * 0.86], [r * 0.2, r * 0.86], [r * 0.26, r * 0.62]],
};
/** Bâton de craie, posé à la pointe de l'écriture. */
function baton(ctx, S, x, y, couleur) { ctx.save(); ctx.translate(x, y); ctx.rotate(-0.72); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 14 * S.u; ctx.shadowOffsetY = 12 * S.u; const l = 150 * S.u, h = 30 * S.u, g = ctx.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, plusClair(couleur, 0.4)); g.addColorStop(0.6, couleur); g.addColorStop(1, plusSombre(couleur, 0.3)); arrondi(ctx, 0, -h / 2, l, h, 7 * S.u); ctx.fillStyle = g; ctx.fill(); ctx.restore(); }
const H = habiller({
  police: craie, texte: craie, tons, centrer: true, dansRond: true, inter: 0, interligne: 1.0, max: { petit: 74, normal: 138, grand: 230, geant: 470 }, maxSurtitre: 66, maxChiffre: 620, ecartLegende: 150, maxPanneau: 116, tailleRangee: 0.46, pastille: 0.72, cadre: 16, policeCite: craie,
  mots(ctx, S, b, x, y, a, t, { c, retard = 0, couleur, petit }) {
    const tot = b.mots.reduce((s, m) => s + m.l, 0), v = Math.max(petit ? 900 * S.u : 1300 * S.u, tot / 1.25); let parcours = 0;
    ecrire(ctx, b, x, y, a, (k, m, mx, my, taille) => {
      const deb = retard + parcours / v + m.i * 0.03, p = borne((t - deb) / (m.l / v)); parcours += m.l; if (p <= 0) return; const col = m.accent ? c.vif : couleur || c.encre;
      k.save(); k.translate(mx, my); k.rotate(signe(S.cle, m.texte, m.i) * 0.014); k.beginPath(); k.moveTo(-taille * 0.2, -taille * 1.1); k.lineTo((m.l + taille * 0.5) * p + taille * 0.1, -taille * 1.1); k.lineTo((m.l + taille * 0.5) * p - taille * 0.2, taille * 0.45); k.lineTo(-taille * 0.2, taille * 0.45); k.closePath(); k.clip(); k.fillStyle = col; k.fillText(m.texte, 0, 0); k.restore();
      if (p < 1) S.film.craie = [mx + m.l * p, my - taille * 0.3 + Math.sin(p * 26) * taille * 0.28, col];
      if (m.accent && !petit) { const q = prog(t, deb + m.l / v + 0.15, 0.45, courbes.doux), yy = my + taille * 0.2; trace(k, S, Array.from({ length: 9 }, (_, i) => [mx - 8 + (m.l + 16) * i / 8, yy + Math.sin(i * 1.4) * 5 * S.u]), q, c.autre, 9, `s${m.i}`); if (q > 0 && q < 1) S.film.craie = [mx + m.l * q, yy, c.autre]; }
    });
  },
  entree: (t) => ({ alpha: t > 0 ? 1 : 0 }),
  encreCarte: (S) => S.pal.craie,
  carte(ctx, S, r, { role, i, t }) {
    const c = tons(S), p = prog(t, 0, 0.55, courbes.doux), col = role === 'avant' || role === 'client' ? S.pal.craie : role === 'rangee' ? [S.pal.a, S.pal.b, S.pal.c][(i + S.i) % 3] : c.vif;
    if (role !== 'rangee' && role !== 'photo') { ctx.fillStyle = voile(col, 0.1 * p); ctx.fillRect(r.x, r.y, r.l, r.h); } if (role === 'apres' || role === 'bouton') { ctx.save(); ctx.beginPath(); ctx.rect(r.x + 6, r.y + 6, r.l - 12, r.h - 12); ctx.clip(); ctx.globalAlpha *= 0.22; for (let k = 0; k * 34 * S.u < (r.l + r.h) * p; k++) { const x = r.x + k * 34 * S.u; trace(ctx, S, [[x, r.y], [x - r.h * 0.8, r.y + r.h]], 1, col, 6, `h${k}`); } ctx.restore(); }
    trace(ctx, S, role === 'rangee' ? ligne(r.x + r.h * 0.95, r.y + r.h * 0.94, r.x + r.l, r.y + r.h * 0.94) : cadre(r), p, col, role === 'rangee' ? 5 : 7, `${S.cle}${role}${i}`);
  },
  puce(ctx, S, r, { i, t, numero, texte: n }) { const col = [S.pal.a, S.pal.b, S.pal.c][(i + S.i) % 3], p = prog(t, 0.05, 0.45, courbes.doux), h = r.h * 0.42; if (numero) { trace(ctx, S, cercle(r.cx, r.cy, h, h), p, col, 8, `n${i}`); if (p > 0.4) { regler(ctx, craie, r.h * 0.72); ctx.textAlign = 'center'; ctx.fillStyle = S.pal.craie; ctx.fillText(n, r.cx, r.cy + r.h * 0.24); ctx.textAlign = 'left'; } } else { trace(ctx, S, [[r.cx - h * 0.75, r.cy + h * 0.05], [r.cx - h * 0.2, r.cy + h * 0.62], [r.cx + h * 0.95, r.cy - h * 0.85]], p, col, 13, `c${i}`); } },
  apresPanneau(ctx, S, r, { role, t, bloc, yBloc }) { if (role !== 'avant') return; const p = prog(t, S.duree * 0.3, 0.6, courbes.doux); bloc.lignes.forEach((l, j) => trace(ctx, S, ligne(r.x + r.l * 0.06, yBloc + l.y + bloc.taille * 0.62, r.x + r.l * 0.1 + l.l, yBloc + l.y + bloc.taille * 0.5), borne(p * bloc.lignes.length - j), S.pal.a, 10, `b${j}`)); },
  app: (S) => ({ fond: S.pal.fond, texte: S.pal.craie, carte: melange(S.pal.fond, S.pal.craie, 0.16), a: tons(S).vif, b: tons(S).autre, surA: lisible(tons(S).vif, [S.pal.fond, '#FFFFFF']), fort: craie, normal: craie }),
  sousChiffre(ctx, S, r, t, p, n) { const c = tons(S), q = prog(t, S.T.compte[1] * 0.7, 0.8, courbes.doux), pts = cercle(n.cx, n.cy + n.h * 0.02, Math.min(S.zone.l * 0.53, Math.max(r.h * 0.95 + 60 * S.u, n.nombre * 0.6)), n.h * 0.6, 1.2); trace(ctx, S, pts, q, c.autre, 10, 'cc'); },
});
H.trousse.echelleBulle = 1.3;
H.trousse.telephone = (S, r, d) => { const h = Math.min(r.h, r.l * 2.05), im = H.trousse.ecran(S, h, d, S.pal.fond), l = im.width, q = rect(r.cx - l / 2, r.y, l, h); return (ctx, t) => { const f = prog(t, 0.45, 0.8, courbes.doux); ctx.save(); ctx.beginPath(); ctx.rect(q.x, q.y, l, h * f); ctx.clip(); ctx.drawImage(im, q.x, q.y); ctx.restore(); const R = l * 0.13, pts = []; [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]].forEach(([sx, sy, a0]) => { for (let i = 0; i <= 5; i++) { const a = (a0 + i * 18) * Math.PI / 180; pts.push([q.cx + sx * (l / 2 - R) + Math.cos(a) * R, q.cy + sy * (h / 2 - R) + Math.sin(a) * R]); } }); pts.push(pts[0]); trace(ctx, S, pts, prog(t, 0, 0.8, courbes.doux), S.pal.craie, 12, 'tel'); }; };

export default {
  id: 'craie-tableau',
  ambiances: {
    ecole: { fond: '#1F4A3C', craie: '#F7F5EC', a: '#FFD65C', b: '#FF9E8A', c: '#8FD9F2', texte: '#F7F5EC', vif: '#FFD65C', bois: '#8A5A32' },
    bistrot: { fond: '#23221F', craie: '#F6F1E6', a: '#F7B955', b: '#F0796B', c: '#A8D89A', texte: '#F6F1E6', vif: '#F7B955', bois: '#5C3A24' },
    marine: { fond: '#1B2F4F', craie: '#F4F7FB', a: '#FFC46B', b: '#7FE0D0', c: '#FF9BB3', texte: '#F4F7FB', vif: '#FFC46B', bois: '#6B4A33' },
  },
  marque: (m) => ({ fond: melange(m.accent, '#151515', 0.82), a: clair(m.accent2 && !/^#f{6}$/i.test(m.accent2) ? m.accent2 : m.accent), b: clair(m.accent), vif: m.accent }),
  polices: { titre: craie, texte: craie },
  fond(ctx, S, t) {
    const { L, H: h } = S; ctx.drawImage(garder(`tableau${S.pal.fond}${L}x${h}${S.i % 3}`, () => lutin(L, h, (c) => {
      c.fillStyle = S.pal.fond; c.fillRect(0, 0, L, h); poserTuile(c, tuilePapier(), L, h, { alpha: 0.55, echelle: 2.2 }); const r = graine(`t${S.i % 3}`); // traces d'éponge
      for (let i = 0; i < 26; i++) { const x = r() * L, y = r() * h, w = 200 + r() * 600, a = (r() - 0.5) * 0.9; c.save(); c.translate(x, y); c.rotate(a); const g = c.createLinearGradient(0, -60, 0, 60); g.addColorStop(0, voile(S.pal.craie, 0)); g.addColorStop(0.5, voile(S.pal.craie, 0.035)); g.addColorStop(1, voile(S.pal.craie, 0)); c.fillStyle = g; c.fillRect(-w / 2, -60, w, 120); c.restore(); } vignette(c, L, h, 0.36);
      const b = 36 * S.u, bois = (x, y, l, k) => { c.fillStyle = S.pal.bois; c.fillRect(x, y, l, k); c.save(); c.translate(x, y); poserTuile(c, tuilePapier(), l, k, { alpha: 0.8, echelle: 1.4 }); c.restore(); }; bois(0, 0, L, b); bois(0, h - b * 1.7, L, b * 1.7); bois(0, 0, b * 0.7, h); bois(L - b * 0.7, 0, b * 0.7, h); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(b * 0.7, b, L - b * 1.4, 8 * S.u); c.fillRect(b * 0.7, b, 7 * S.u, h - b * 2.7); c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(0, h - b * 1.7, L, 5 * S.u);
      [[0.16, S.pal.craie, 110], [0.27, S.pal.a, 74], [0.8, S.pal.b, 92]].forEach(([x, col, l]) => { c.save(); c.translate(L * x, h - b * 1.7); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 8; c.shadowOffsetY = 6; arrondi(c, 0, -17 * S.u, l * S.u, 22 * S.u, 6 * S.u); c.fillStyle = col; c.fill(); c.restore(); });
    })), 0, 0);
  },
  /** Ce qui est écrit passe par une toile à part, puis perd de la matière là où la craie n'accroche pas. */
  matiere(ctx, S, t, dessiner) {
    const c = S.film.tampon(2), { L, H: h } = S; S.film.craie = null; const noms = Object.keys(DESSINS), col = tons(S), pos = S.large ? [[0.93, 0.13], [0.95, 0.84], [0.05, 0.86]] : S.haut ? [[0.13, 0.085], [0.85, 0.09], [0.2, 0.83], [0.52, 0.87], [0.82, 0.82]] : [[0.92, 0.08], [0.07, 0.93], [0.93, 0.92]];
    if (!(S.modele === 'ecran' && S.haut)) pos.forEach(([x, y], i) => { const r = 62 * S.u, p = S.i ? prog(t, 0.5 + i * 0.22, 0.7, courbes.doux) : prog(t + 2, i * 0.1, 0.5), pts = DESSINS[noms[(S.i * 2 + i) % noms.length]](r).map(([a, b]) => [a + x * L, b + y * h]); c.save(); c.globalAlpha = 0.62; trace(c, S, pts, p, [col.vif, S.pal.craie, col.autre][i % 3], 6, `d${S.i}${i}`); c.restore(); });
    dessiner(c); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = S.modele === 'image' ? 0.3 : 0.56; c.globalCompositeOperation = 'destination-out'; c.fillStyle = c.createPattern(trous(), 'repeat'); c.fillRect(0, 0, L, h); c.restore();
    ctx.drawImage(c.canvas, 0, 0); if (S.film.craie && !(S.i === 0 && t < 0.02)) baton(ctx, S, ...S.film.craie);
  },
  trousse: H.trousse, scenes: H.scenes,
  transition: { duree: 0.8, dessiner(ctx, avant, apres, p, S) { // l'éponge descend en zigzag
    const { L, H: h } = S, n = S.large ? 4 : 6, k = courbes.sinus(p) * n, larg = (h / n) * 1.5, i = Math.min(n - 1, Math.floor(k)), f = k - i, y = (j) => (j + 0.5) * (h / n), X = (j, q) => (j % 2 ? L * (1.1 - 1.2 * q) : L * (-0.1 + 1.2 * q)); avant(ctx); const c = S.film.tampon(0); c.strokeStyle = '#000'; c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = larg; c.beginPath(); c.moveTo(X(0, 0), y(0) - larg * 0.4); for (let j = 0; j <= i; j++) { c.lineTo(X(j, 0), y(j)); c.lineTo(X(j, j < i ? 1 : f), y(j)); } c.stroke(); if (p > 0.985) c.fillRect(0, 0, L, h);
    const b = S.film.tampon(1); apres(b); c.globalCompositeOperation = 'source-in'; c.drawImage(b.canvas, 0, 0); ctx.drawImage(c.canvas, 0, 0); if (p < 0.985) poser(ctx, X(i, f), y(i), { rot: (i % 2 ? 1 : -1) * 8 }, (q) => { const l = 250 * S.u, e = 130 * S.u; q.shadowColor = 'rgba(0,0,0,.5)'; q.shadowBlur = 30 * S.u; q.shadowOffsetY = 18 * S.u; arrondi(q, -l / 2, -e / 2, l, e, 18 * S.u); q.fillStyle = S.pal.bois; q.fill(); q.shadowColor = 'transparent'; arrondi(q, -l / 2, e * 0.1, l, e * 0.4, 12 * S.u); q.fillStyle = plusClair(S.pal.craie, 0.1); q.fill(); });
  } },
};
const clair = (c) => { let x = c; for (let i = 0; i < 6; i++) { const [r, v, b] = [1, 3, 5].map((k) => parseInt(x.slice(k, k + 2), 16) / 255); if (0.3 * r + 0.59 * v + 0.11 * b > 0.55) break; x = plusClair(x, 0.2); } return x; };
