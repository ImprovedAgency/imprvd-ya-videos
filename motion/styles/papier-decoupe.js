// Papier découpé : une grande affiche en aplats de papier, explorée par une caméra, puis un recul qui montre tout.
import { borne, contraste, courbes, decaler, lisible, melange, mele, plusSombre, prog, signe, TAU } from './noyau.js';
import { composer, ecrire, lettres, milliers, regler, BASE } from './texte.js';
import { arrondi, autocollant, ciseaux, coller, couvrir, ecranApp, feuille, garder, garderScene, grain, papierDecoupe, poser, rondCiseaux, telephonePlat, toile, vignette } from './matieres.js';
import { police } from './polices.js';
import { contenuFin, lireNombre, rect } from './modeles.js';

const gras = police('V Bricolage', 800), demi = police('V Bricolage', 600), italique = police('V Newsreader', 450, { italique: true });

/** Fond, encre et accent de chaque panneau : cinq aplats qui tournent. */
function tons(S) {
  const p = S.pal, ordre = [p.a, p.d, p.creme, p.b, p.c], f = S.modele === 'fin' ? p.b : ordre[S.i % 5];
  const encre = lisible(f, [p.d, p.creme], 4.5), choix = [p.b, p.a, p.c, p.creme, p.d].filter((c) => c !== f && c !== encre);
  return { fond: f, encre, vif: choix.find((c) => contraste(c, f) >= 2.4) || encre, forme: choix.sort((x, y) => Math.abs(contraste(x, f) - 1.9) - Math.abs(contraste(y, f) - 1.9))[0], bande: f === p.creme ? p.a : p.creme };
}
const papier = (S, pts, c, o = {}) => papierDecoupe(pts, c, { ombre: 0.3, flou: 26 * S.u, dx: 5 * S.u, dy: 15 * S.u, tranche: 0.4, ...o });
/** Algue découpée : une tige et des lobes arrondis, à la manière des gouaches découpées. */
function palme(r, g) {
  const cote = (k) => {
    const pts = [], n = 5, w = r * 0.075;
    for (let i = 0; i < n; i++) {
      const y = -r * 0.72 + (i / n) * r * 1.62, long = r * (0.3 + 0.2 * Math.sin(((i + 0.8) / n) * Math.PI)) * (1 + signe(g, k, i) * 0.12), e = r * 0.115, a = -0.62 + signe(g, k, 'a', i) * 0.12;
      const X = (u, v) => [k * (w + u * Math.cos(a) - v * Math.sin(a) * 0.4), y + u * Math.sin(a) + v];
      pts.push(X(0, -e * 0.55));
      for (let q = 0; q <= 8; q++) { const t = -Math.PI / 2 + (q / 8) * Math.PI; pts.push(X(long + Math.cos(t) * e, Math.sin(t) * e)); }
      pts.push(X(0, e * 0.55));
    }
    pts.push([k * w * 1.1, r * 1.05]);
    return pts;
  };
  return [[-r * 0.05, -r], [r * 0.05, -r], ...cote(1), ...cote(-1).reverse()];
}
function anneau(r) { const p = []; for (let i = 0; i <= 14; i++) { const a = Math.PI + (i / 14) * Math.PI / 2; p.push([Math.cos(a) * r, Math.sin(a) * r]); } for (let i = 14; i >= 0; i--) { const a = Math.PI + (i / 14) * Math.PI / 2; p.push([Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62]); } return p; }

/** Lettres découpées une par une : chacune a sa couleur, son angle et son ombre. */
function motsDecoupes(S, bloc, x, y, align, c, { retard = 0.08, pas = 0.03, deja = false, decal = 1 } = {}) {
  const pieces = [];
  bloc.lignes.forEach((ligne) => {
    const gx = x - ligne.l * align;
    ligne.mots.forEach((m) => lettres(m.texte, bloc.police, bloc.taille, bloc.inter).forEach((q, j) => {
      if (!q.c.trim()) return;
      const t = bloc.taille, couleur = m.accent ? c.vif : c.encre, k = garderScene(S, `l${bloc.taille.toFixed(0)}${q.c}${couleur}`, () => {
        const im = toile(q.l + t * 0.7, t * 1.7), o = im.getContext('2d');
        regler(o, bloc.police, t, 0); o.fillStyle = couleur; o.shadowColor = 'rgba(0,0,0,.34)'; o.shadowBlur = t * 0.07; o.shadowOffsetX = t * 0.018; o.shadowOffsetY = t * 0.05; o.fillText(q.c, t * 0.35, t * (0.35 + BASE)); return im;
      });
      pieces.push({ im: k, x: gx + m.x + q.x + q.l / 2, y: y + ligne.y + t * 0.5, rot: signe(S.cle, m.i, j) * 2.4 * decal, dy: signe(S.cle, 'y', m.i, j) * t * 0.02, n: pieces.length });
    }));
  });
  return (ctx, t) => pieces.forEach((p) => { const q = deja ? 1 : prog(t, retard + p.n * pas, 0.32, courbes.rebond); if (q > 0) coller(ctx, p.im, p.x, p.y + p.dy + bloc.taille * 0 + (1 - q) * 60 * S.u, { ech: q, rot: p.rot + (1 - q) * 24 * (p.n % 2 ? 1 : -1) }); });
}
function bande(S, texte, r, couleur, encre, g, { pol = demi, max = 50, centre = 0.5, haut = 1.62 } = {}) {
  const b = composer(texte, { police: pol, largeur: r.l * 0.88, max: max * S.u, min: 18 * S.u, lignesMax: 2, interligne: 1.15 }), l = b.l + b.taille * 1.1, h = b.h + b.taille * (haut - 1);
  const im = papier(S, ciseaux(l, h, g, 5 * S.u), couleur, { dessus: (c) => { c.fillStyle = encre; ecrire(c, b, l * centre, (h - b.h) / 2 + b.taille * 0.02, centre); } });
  im.lb = l; im.hb = h; return im;
}
const entrer = (t, d = 0.42) => prog(t, 0, d, courbes.rebond);

function titre(S, texte, r, o = {}) {
  const c = tons(S), centre = o.centre ? 0.5 : 0, et = o.surtitre && bande(S, o.surtitre, r, c.bande, lisible(c.bande, [S.pal.d, S.pal.creme]), `${S.cle}s`, { pol: italique, max: 60 });
  const hs = et ? et.hb * 1.25 : 0, b = composer(texte, { police: gras, largeur: r.l, hauteur: r.h - hs, max: (o.petit ? 64 : o.geant ? 420 : o.grand ? 210 : 112) * S.u, min: 28 * S.u, interligne: 0.98, inter: -0.045, accents: o.accents });
  const y = o.milieu || o.grand ? r.y + hs + (r.h - hs - b.h) / 2 : o.bas ? r.y + r.h - b.h : r.y + hs;
  const m = motsDecoupes(S, b, o.centre ? r.cx : r.x, y, centre, c, { deja: S.i === 0 && o.grand, pas: o.petit ? 0.012 : Math.min(0.035, 0.7 / Math.max(6, texte.length)), decal: o.petit ? 0.4 : 1 });
  return (ctx, t) => { m(ctx, t); if (et) { const p = S.i ? entrer(t) : 1; coller(ctx, et, (o.centre ? r.cx : r.x + et.lb / 2 - 12 * S.u), y - et.hb * 0.75, { rot: -3 * p, ech: p }); } };
}

function monde(S) { const n = S.film.scenes.length, cols = S.large ? Math.ceil(Math.sqrt(n * 0.8)) : Math.min(4, Math.ceil(Math.sqrt(n))), e = 70 * S.u; return { cols, rows: Math.ceil(n / cols), l: S.L + e, h: S.H + e, e, pos: (i) => { const y = Math.floor(i / cols), k = i % cols; return [(y % 2 ? cols - 1 - k : k) * (S.L + e), y * (S.H + e)]; } }; }
function vignetteScene(film, i) { return (film.vignettes ??= [])[i] ??= (() => { const S = film.scenes[i], k = 0.42, c = toile(film.L * k, film.H * k), x = c.getContext('2d'); x.scale(k, k); film.scene(x, i, S.duree * 0.85); return c; })(); }

export default {
  id: 'papier-decoupe',
  ambiances: {
    soleil: { a: '#FFC52E', b: '#D9432A', c: '#F6BFC6', creme: '#F7F1E3', d: '#1E1A16', fond: '#FFC52E', texte: '#1E1A16' },
    lagune: { a: '#2FA7A0', b: '#FF7052', c: '#FFD58F', creme: '#F3F5EC', d: '#0E2730', fond: '#2FA7A0', texte: '#0E2730' },
    nuit_violette: { a: '#B9F03F', b: '#5637E8', c: '#CFC0FF', creme: '#F6F2FC', d: '#140F2E', fond: '#B9F03F', texte: '#140F2E' },
  },
  marque: (c) => { const a = c.accent, b = c.accent2 && !/^#f{6}$/i.test(c.accent2) ? c.accent2 : decaler(a, 40, 0.9, 1.15); return { a: b, b: a, c: melange(a, '#FFFFFF', 0.7), creme: '#F7F2E8', d: melange(a, '#0d0d0d', 0.88), fond: b, texte: '#141414' }; },
  polices: { titre: gras, texte: demi },

  fond(ctx, S, t) {
    const c = tons(S), g = S.i % 4; ctx.drawImage(garder(`fd${c.fond}${S.L}x${S.H}`, () => feuille(S.L, S.H, c.fond, 0.6)), 0, 0);
    const R = Math.min(S.L, S.H), d = (n) => Math.sin(t * 0.7 + n * 2) * 2.2, p = (n) => (S.i ? prog(t, 0.05 + n * 0.09, 0.55, courbes.rebond) : 1), F = (nom, pts, col) => garderScene(S, nom, () => papier(S, pts(), col));
    const v2 = c.vif === c.encre ? c.forme : c.vif;
    const e = S.haut ? 1 : 0.62, img = S.modele === 'image';
    if (g === 0) { if (!img) coller(ctx, F('r', () => rondCiseaux(R * 0.52, 1), c.forme), S.L * (S.large ? 0.84 : 0.78), S.H * (S.large ? 0.36 : 0.2), { ech: p(0), rot: d(1) }); coller(ctx, F('p', () => palme(R * 0.3, 2), v2), S.L * (S.haut ? 0.13 : S.large ? 0.88 : 0.74), S.H * (S.haut ? 0.93 : 0.99), { ech: p(1) * e, rot: -28 + d(2) }); coller(ctx, F('p2', () => palme(R * 0.34, 3), c.encre), S.L * (S.haut ? 0.4 : S.large ? 0.96 : 0.92), S.H * (S.haut ? 0.95 : 0.96), { ech: p(2) * e, rot: 16 + d(3) }); }
    if (g === 1) { coller(ctx, F('a', () => anneau(R * 0.55), v2), S.L - R * (S.haut ? 0.2 : 0.02), S.H - R * (S.haut ? 0.2 : 0.02), { ech: p(0) * (S.haut ? 1 : 0.8), rot: d(1) }); coller(ctx, F('r', () => rondCiseaux(R * 0.13, 4), c.forme), S.L * 0.12, S.H * 0.09, { ech: p(1) }); }
    if (g === 2) { coller(ctx, F('d', () => ciseaux(S.L * 1.3, S.H * 0.3, 5, 14), c.forme), S.L / 2, S.H * (S.haut ? 0.98 : 1.06), { rot: -7 + d(0) * 0.4, ech: p(0) }); coller(ctx, F('p', () => palme(R * 0.26, 6), v2), S.L * (S.haut ? 0.9 : 0.96), S.H * (S.haut ? 0.84 : 0.95), { ech: p(1) * e, rot: 30 + d(4) }); }
    if (g === 3) { coller(ctx, F('r', () => rondCiseaux(R * 0.6, 7, 22), c.forme), S.L * (S.large ? 0.06 : 0.02), S.H * 0.98, { ech: p(0), rot: d(1) }); coller(ctx, F('r2', () => rondCiseaux(R * 0.3, 8), v2), S.L * (S.large ? 0.1 : 0.12), S.H * 1.0, { ech: p(1), rot: -d(1) }); }
  },
  dessus(ctx, S, t) { vignette(ctx, S.L, S.H, 0.16); grain(ctx, S.L, S.H, t, 0.12, 8); },

  trousse: {
    titre,
    rangee(S, i, r, texte, n, numero) {
      const c = tons(S), cols = [c.bande, c.vif === c.encre ? c.forme : c.vif, c.encre].map((x) => (x === c.fond ? c.forme : x)), fond = cols[i % 3], enc = lisible(fond, [S.pal.d, S.pal.creme]), num = r.h * 0.8;
      const b = composer(texte, { police: gras, largeur: r.l - num - r.h * 0.4, hauteur: r.h * 0.74, max: r.h * 0.46, min: 18 * S.u, interligne: 1.06, inter: -0.03 });
      const im = papier(S, ciseaux(r.l, r.h, `${S.cle}${i}`, 9 * S.u), fond, { dessus: (q) => { q.fillStyle = enc; ecrire(q, b, num + r.h * 0.2, (r.h - b.h) / 2); regler(q, italique, r.h * 0.62); q.textAlign = 'center'; if (numero) q.fillText(String(i + 1), num * 0.6, r.h * 0.7); else { q.beginPath(); q.arc(num * 0.6, r.h / 2, r.h * 0.15, 0, TAU); q.fill(); } q.textAlign = 'left'; } });
      return (ctx, t) => { const p = entrer(t, 0.46); coller(ctx, im, r.cx + signe(S.cle, i) * 16 * S.u, r.cy - (1 - p) * S.H * 0.5, { rot: signe(S.cle, 'q', i) * 2.6 + (1 - p) * 16 }); };
    },
    panneau(S, i, r, v) {
      const c = tons(S), fond = i ? (c.vif === c.encre ? c.forme : c.vif) : c.bande, enc = lisible(fond, [S.pal.d, S.pal.creme]);
      const e = v.titre && composer(v.titre, { police: italique, largeur: r.l * 0.8, max: 66 * S.u, min: 22 * S.u, lignesMax: 1 }), b = composer(v.texte, { police: gras, largeur: r.l * 0.84, hauteur: r.h * (e ? 0.55 : 0.74), max: 100 * S.u, min: 24 * S.u, interligne: 0.98, inter: -0.04 });
      const im = papier(S, ciseaux(r.l, r.h, `${S.cle}pn${i}`, 12 * S.u), fond, { dessus: (q) => { q.fillStyle = enc; if (e) ecrire(q, e, r.l * 0.08, r.h * 0.1); ecrire(q, b, r.l * 0.08, e ? r.h * 0.34 + (r.h * 0.58 - b.h) / 2 : (r.h - b.h) / 2); } });
      return (ctx, t) => { const p = entrer(t, 0.5); coller(ctx, im, r.cx + (i ? 1 : -1) * (1 - p) * S.L, r.cy, { rot: (i ? 1.8 : -1.8) + (1 - p) * 12 * (i ? 1 : -1) }); };
    },
    bulle(S, i, r, m, bloc, droite, marge) {
      const c = tons(S), fond = droite ? (c.vif === c.encre ? c.forme : c.vif) : c.bande, enc = lisible(fond, [S.pal.d, S.pal.creme]), q = 34 * S.u, b = [[8, 4], [r.l - 6, 0], [r.l, r.h - 5]], pts = droite ? [...b, [r.l - 40 * S.u, r.h], [r.l - 22 * S.u, r.h + q], [r.l - 92 * S.u, r.h], [0, r.h - 3]] : [...b, [92 * S.u, r.h], [22 * S.u, r.h + q], [40 * S.u, r.h], [0, r.h - 3]];
      const im = papier(S, pts, fond, { dessus: (k) => { k.fillStyle = enc; ecrire(k, bloc, marge, (r.h - bloc.h) / 2); if (m.heure) { regler(k, italique, bloc.taille * 0.62); k.fillText(m.heure, r.l - marge * 0.8 - k.measureText(m.heure).width, r.h - marge * 0.28); } } });
      return (ctx, t) => { const p = entrer(t); poser(ctx, droite ? r.x + r.l : r.x, r.y + r.h, { ech: p, rot: signe(S.cle, i) * 1.8 }, (k) => k.drawImage(im, (droite ? -r.l : 0) - 60 + (0), -r.h - 60)); };
    },
    photo(S, r, im) {
      const c = tons(S), b = 20 * S.u, photo = papier(S, ciseaux(r.l * 0.9, r.h * 0.92, `${S.cle}ph`, 7 * S.u), S.pal.creme, { dessus: (q) => { if (im) couvrir(q, im, b, b, r.l * 0.9 - b * 2, r.h * 0.92 - b * 2); else { q.fillStyle = c.forme; q.fillRect(b, b, r.l * 0.9 - b * 2, r.h * 0.92 - b * 2); } } });
      const derriere = papier(S, ciseaux(r.l * 0.9, r.h * 0.9, `${S.cle}pd`, 16 * S.u), c.vif === c.encre ? c.forme : c.vif);
      return (ctx, t) => { const p = entrer(t, 0.5); coller(ctx, derriere, r.cx + 26 * S.u, r.cy + 24 * S.u, { ech: p, rot: 5 * p }); coller(ctx, photo, r.cx, r.cy - (1 - entrer(t - 0.1, 0.5)) * S.H, { rot: -2.2 + t * 0.12 }); };
    },
    telephone(S, r, d) {
      const c = tons(S), h = Math.min(r.h, r.l * 2.05), l = h / 2.05, v = c.vif === c.encre ? c.forme : c.vif, e = ecranApp(l * 0.92, h * 0.95, d, { fond: S.pal.creme, texte: S.pal.d, carte: '#FFFFFF', a: v, b: melange(v, S.pal.d, 0.35), surA: lisible(v, [S.pal.creme, S.pal.d]), fort: gras, normal: demi });
      const st = autocollant(telephonePlat(e, { couleur: S.pal.d }), h, 12 * S.u, S.pal.creme), rond = papier(S, rondCiseaux(r.l * 0.55, `${S.cle}t`), c.forme);
      return (ctx, t) => { coller(ctx, rond, r.cx, r.y + h * 0.4, { ech: entrer(t, 0.5), rot: t * 3 }); const p = entrer(t - 0.12, 0.55); coller(ctx, st, r.cx, r.y + h / 2 + (1 - p) * S.H, { rot: -5 + (1 - p) * 10 + Math.sin(t * 0.8) * 0.8 }); };
    },
  },

  scenes: {
    accroche(S) {
      const z = S.zone, im = S.im(S.d.personnage), T = titre(S, S.d.texte, rect(z.x, z.y + (im ? z.h * 0.55 : z.h * 0.06), z.l, z.h * (im ? 0.45 : 0.88)), { grand: true, geant: S.modele === 'mot', accents: S.d.accents, surtitre: S.d.surtitre }), pers = im && autocollant(im, z.h * 0.72, 16 * S.u, S.pal.creme);
      return (ctx, t) => { if (pers) { const p = S.i ? entrer(t, 0.5) : 1; coller(ctx, pers, S.L * 0.55, z.y + z.h * 0.24 + (1 - p) * S.H, { rot: Math.sin(t * 1.1) * 1.1 }); } T(ctx, t); };
    },
    chiffre(S) {
      const z = S.zone, c = tons(S), v = lireNombre(S.d.valeur) || { n: null, avant: String(S.d.valeur), apres: '' }, de = Number(S.d.de) || 0, fin = `${S.d.prefixe || ''}${v.avant}${v.n == null ? '' : milliers(v.n, v.dec)}${v.apres}`;
      const b = composer(fin, { police: gras, largeur: z.l, hauteur: z.h * 0.55, max: 620 * S.u, min: 60 * S.u, lignesMax: 1, inter: -0.06 }), suf = S.d.suffixe && bande(S, S.d.suffixe, rect(0, 0, z.l * 0.6, 0), c.vif === c.encre ? c.forme : c.vif, lisible(c.vif === c.encre ? c.forme : c.vif, [S.pal.d, S.pal.creme]), `${S.cle}u`, { pol: gras, max: 130, haut: 1.4 });
      const large = b.l > z.l * 0.72, dy = large ? b.taille * 0.36 + (suf ? suf.hb * 0.62 : 0) : b.taille * 0.46; // un grand montant garde tous ses chiffres visibles
      const l = S.d.legende && bande(S, S.d.legende, rect(0, 0, z.l, 0), c.bande, lisible(c.bande, [S.pal.d, S.pal.creme]), `${S.cle}l`, { pol: italique, max: 66 }), y = z.y + z.h * 0.4;
      return (ctx, t) => {
        const k = v.n == null ? 1 : prog(t, S.T.compte[0], S.T.compte[1] - S.T.compte[0], courbes.sortie3), txt = v.n == null ? fin : `${S.d.prefixe || ''}${v.avant}${milliers(de + (v.n - de) * k, v.dec)}${v.apres}`, p = entrer(t, 0.4), pouls = 1 + 0.06 * Math.max(0, 1 - Math.abs(t - S.T.compte[1]) * 7);
        poser(ctx, z.x + z.l / 2, y, { ech: p * pouls, rot: -3 }, (q) => { regler(q, gras, b.taille, -0.06); q.textAlign = 'center'; q.fillStyle = c.encre; q.shadowColor = 'rgba(0,0,0,.35)'; q.shadowBlur = 26 * S.u; q.shadowOffsetY = 16 * S.u; q.fillText(txt, 0, b.taille * 0.35); });
        if (suf) coller(ctx, suf, z.x + z.l * (large ? 0.8 : 0.74), y + dy, { ech: entrer(t - S.T.compte[1] * 0.7), rot: 6 });
        if (l) coller(ctx, l, z.x + l.lb / 2, y + dy + (suf ? suf.hb : 40 * S.u) + l.hb * 0.7, { ech: entrer(t - S.T.legende), rot: -1.6 });
      };
    },
    fin(S) {
      const z = S.zone, c = tons(S), f = contenuFin(S), T = titre(S, f.texte, rect(z.x, z.y + z.h * 0.02, z.l, z.h * 0.42), { grand: true, accents: S.d.accents });
      const fb = S.pal.a, enc = lisible(fb, [S.pal.d, S.pal.creme]), hb = z.h * 0.27, a = composer(f.action || f.nom || f.texte, { police: gras, largeur: z.l * 0.84, hauteur: hb * 0.66, max: 104 * S.u, min: 26 * S.u, interligne: 1, inter: -0.035 });
      const bu = papier(S, [[6, 10], [z.l - 4, 0], [z.l, hb], [z.l * 0.9, hb], [z.l * 0.93, hb + 60 * S.u], [z.l * 0.76, hb], [0, hb - 6]], fb, { dessus: (q) => { q.fillStyle = enc; ecrire(q, a, z.l * 0.08, (hb - a.h) / 2); } });
      const C = f.contact && composer(f.contact, { police: gras, largeur: z.l, max: 78 * S.u, min: 24 * S.u, lignesMax: 1, inter: -0.03 }), N = f.nom && composer(f.nom, { police: gras, largeur: z.l * 0.6, max: 46 * S.u, min: 20 * S.u, lignesMax: 1 }), G = f.slogan && composer(f.slogan, { police: italique, largeur: z.l * 0.6, max: 46 * S.u, min: 18 * S.u, lignesMax: 1 });
      return (ctx, t) => {
        const q = t - (S.film.scenes.length > 2 ? 0.9 : 0); T(ctx, q); const p = entrer(q - S.T.suite[1]); poser(ctx, z.x + z.l * 0.84, z.y + z.h * 0.76, { ech: p, rot: -2 * p }, (k) => k.drawImage(bu, -z.l * 0.84 - 60, -hb - 60));
        const p2 = prog(q, S.T.suite[2], 0.4), y = z.y + z.h * 0.83; ctx.globalAlpha = p2; ctx.fillStyle = c.encre; if (C) ecrire(ctx, C, z.x + (1 - p2) * 40, y);
        const y2 = y + (C ? C.taille * 1.35 : 0); if (f.logo) { const h = 74 * S.u; ctx.drawImage(f.logo, z.x, y2, f.logo.naturalWidth * h / f.logo.naturalHeight, h); } else if (N) { ecrire(ctx, N, z.x, y2); if (G && N.l + G.l + 24 * S.u < z.l) ecrire(ctx, G, z.x + N.l + 24 * S.u, y2 + (N.taille - G.taille) * 0.8); } ctx.globalAlpha = 1;
      };
    },
  },

  // la caméra glisse d'un panneau à l'autre ; avant la fin, elle recule et montre toute l'affiche
  transition: { duree: (S) => (S.modele === 'fin' && S.i > 1 ? 1.5 : 0.62), dessiner(ctx, avant, apres, p, S) {
    const m = monde(S), A = m.pos(S.i - 1), B = m.pos(S.i), recul = S.modele === 'fin' && S.i > 1, { L, H } = S, tot = [m.cols * m.l - m.e, m.rows * m.h - m.e], zMin = Math.min(L / tot[0], H / tot[1]) * 0.94;
    let cx, cy, z, rot;
    if (recul) { const a = prog(p, 0, 0.42, courbes.doux), b = prog(p, 0.58, 0.42, courbes.doux), C = [tot[0] / 2, tot[1] / 2]; cx = mele(mele(A[0] + L / 2, C[0], a), B[0] + L / 2, b); cy = mele(mele(A[1] + H / 2, C[1], a), B[1] + H / 2, b); z = Math.exp(mele(mele(0, Math.log(zMin), a), 0, b)); rot = Math.sin(p * Math.PI) * -2.5; } else { const k = courbes.doux(p); cx = mele(A[0], B[0], k) + L / 2; cy = mele(A[1], B[1], k) + H / 2; z = 1 - 0.16 * Math.sin(k * Math.PI); rot = Math.sin(k * Math.PI) * (S.i % 2 ? 1.6 : -1.6); }
    ctx.fillStyle = plusSombre(S.pal.d, 0.25); ctx.fillRect(0, 0, L, H); ctx.translate(L / 2, H / 2); ctx.scale(z, z); ctx.rotate(rot * Math.PI / 180); ctx.translate(-cx, -cy);
    const cadre = (i, faire) => { const q = m.pos(i); ctx.save(); ctx.translate(q[0], q[1]); if (z < 0.5) ctx.drawImage(vignetteScene(S.film, i), 0, 0, L, H); else { ctx.beginPath(); ctx.rect(0, 0, L, H); ctx.clip(); faire(ctx); } ctx.restore(); };
    if (recul) for (let i = 0; i < S.film.scenes.length; i++) if (i !== S.i && i !== S.i - 1) { const q = m.pos(i); ctx.drawImage(vignetteScene(S.film, i), q[0], q[1], L, H); }
    cadre(S.i - 1, avant); cadre(S.i, apres);
  } },
};
