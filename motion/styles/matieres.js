// Matières et objets communs : grain, papier, déchirure, photo, téléphone, perspective.
import { borne, bruit1, bruit2, graine, mele, TAU, voile } from './noyau.js';

export function toile(l, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(l)); c.height = Math.max(1, Math.ceil(h));
  return c;
}
/** Image préparée une fois : dessin(ctx) sur une toile de l × h. */
export function lutin(l, h, dessin) { const c = toile(l, h); dessin(c.getContext('2d'), c.width, c.height); return c; }

const memoire = new Map();
const POIDS_MAX = 90e6; // pixels gardés au plus : les matières les plus anciennes sont refaites si besoin
let poids = 0;
const peser = (x) => (x?.width ? x.width * x.height : x?.im?.width ? x.im.width * x.im.height : 0);
/** Garde une matière coûteuse. La clé doit nommer tout ce qui la définit : couleur, taille, graine. */
export function garder(cle, faire) {
  let v = memoire.get(cle);
  if (v !== undefined) { memoire.delete(cle); memoire.set(cle, v); return v; }
  v = faire(); memoire.set(cle, v); poids += peser(v);
  for (const [k, x] of memoire) { if (poids <= POIDS_MAX || k === cle) break; memoire.delete(k); poids -= peser(x); }
  return v;
}
/** Garde ce qui dépend du contenu d'une scène (texte, image, palette) : la mémoire part avec le film. */
export function garderScene(S, cle, faire) { const m = S.film.memoire, k = `${S.i}|${cle}`; if (!m.has(k)) m.set(k, faire()); return m.get(k); }

/** Tuile de grain gris moyen (à poser en « overlay » ou « soft-light »). */
export function tuileGrain(g = 1, force = 60, n = 256) {
  return garder(`grain${g}|${force}|${n}`, () => lutin(n, n, (c) => {
    const im = c.createImageData(n, n), h = graine(`g${g}`);
    for (let i = 0; i < im.data.length; i += 4) { const v = 128 + (h() + h() - 1) * force; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    c.putImageData(im, 0, 0);
  }));
}
/** Fibres et nuages du papier, en gris moyen, sans raccord visible. */
export function tuilePapier(n = 512) {
  return garder(`papier${n}`, () => lutin(n, n, (c) => {
    const im = c.createImageData(n, n), h = graine('papier'), a = bruit2('pa', 16), b = bruit2('pb', 64), d = bruit2('pc', 128);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = 128 + (a(x * 16 / n, y * 16 / n) - 0.5) * 26 + (b(x * 64 / n, y * 64 / n) - 0.5) * 30 + (d(x * 128 / n, y * 128 / n) - 0.5) * 34 + (h() - 0.5) * 34;
      const i = (y * n + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255;
    }
    c.putImageData(im, 0, 0);
    // quelques fibres
    c.globalAlpha = 0.16; c.lineWidth = 1;
    for (let i = 0; i < 90; i++) {
      c.strokeStyle = h() > 0.5 ? '#fff' : '#333'; c.beginPath();
      const x = h() * n, y = h() * n, r = 8 + h() * 26, q = h() * TAU;
      c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(q) * r, y + Math.sin(q) * r, x + Math.cos(q + 1) * r * 1.4, y + Math.sin(q + 1) * r * 1.4); c.stroke();
    }
  }));
}
export function poserTuile(ctx, tuile, l, h, { mode = 'overlay', alpha = 0.5, dx = 0, dy = 0, echelle = 1 } = {}) {
  ctx.save();
  ctx.globalCompositeOperation = mode; ctx.globalAlpha *= alpha;
  ctx.translate(-dx, -dy); ctx.scale(echelle, echelle);
  ctx.fillStyle = ctx.createPattern(tuile, 'repeat');
  ctx.fillRect(0, 0, (l + dx) / echelle, (h + dy) / echelle);
  ctx.restore();
}
/** Grain vivant : la tuile saute de place plusieurs fois par seconde. */
export function grain(ctx, L, H, t, alpha = 0.16, parSeconde = 12, mode = 'overlay') {
  const k = Math.floor(t * parSeconde + 1e-6), h = graine(`gr${k % 24}`);
  poserTuile(ctx, tuileGrain(1), L, H, { mode, alpha, dx: Math.floor(h() * 256), dy: Math.floor(h() * 256) });
}
export function vignette(ctx, L, H, force = 0.35, couleur = '#000000') {
  const g = ctx.createRadialGradient(L / 2, H / 2, Math.min(L, H) * 0.35, L / 2, H / 2, Math.hypot(L, H) * 0.56);
  g.addColorStop(0, voile(couleur, 0)); g.addColorStop(1, voile(couleur, force));
  ctx.fillStyle = g; ctx.fillRect(0, 0, L, H);
}
/** Feuille de papier teintée, prête à dessiner. */
export function feuille(l, h, couleur, force = 0.55) {
  return lutin(l, h, (c, L, H) => { c.fillStyle = couleur; c.fillRect(0, 0, L, H); poserTuile(c, tuilePapier(), L, H, { mode: 'overlay', alpha: force }); });
}

// ---- formes
export function arrondi(ctx, x, y, l, h, r) { ctx.beginPath(); ctx.roundRect(x, y, l, h, Math.max(0, Math.min(r, l / 2, h / 2))); }
export function polygone(ctx, pts) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
/** Bord déchiré horizontal, de x0 à x1 autour de y : grandes ondulations, accrocs et fibres. */
export function dechirure(x0, x1, y, g, ampli = 14, pas = 5) {
  const a = bruit1(`${g}a`), b = bruit1(`${g}b`), c = bruit1(`${g}c`), pts = [];
  for (let x = x0; x <= x1 + pas; x += pas) pts.push([x, y + (a(x / 170) - 0.5) * ampli * 2.4 + (b(x / 34) - 0.5) * ampli * 1.1 + (c(x / 6) - 0.5) * ampli * 0.55]);
  return pts;
}
/** Contour coupé aux ciseaux : un rectangle aux côtés légèrement brisés. */
export function ciseaux(l, h, g, ampli = 5) {
  const r = graine(`cis${g}`), s = (k) => (r() - 0.5) * 2 * ampli * k;
  const pts = [];
  const cote = (x0, y0, x1, y1, n, nx, ny) => { for (let i = 0; i < n; i++) { const k = i / n, d = i ? s(0.7) : 0; pts.push([mele(x0, x1, k) + nx * d, mele(y0, y1, k) + ny * d]); } };
  const A = [s(1), s(1)], B = [l + s(1), s(1)], C = [l + s(1), h + s(1)], D = [s(1), h + s(1)];
  const n = Math.max(2, Math.round(l / 240)), m = Math.max(1, Math.round(h / 240));
  cote(...A, ...B, n, 0, 1); cote(...B, ...C, m, 1, 0); cote(...C, ...D, n, 0, 1); cote(...D, ...A, m, 1, 0);
  return pts;
}
/** Rond taillé aux ciseaux (facettes). */
export function rondCiseaux(r, g, n = 17) { const h = graine(`rond${g}`); return Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + (h() - 0.5) * 0.12, q = r * (1 + (h() - 0.5) * 0.045); return [Math.cos(a) * q, Math.sin(a) * q]; }); }
/** Rond déchiré (bord irrégulier). */
export function rondDechire(r, g, ampli = 12, n = 260) { const a = bruit1(`${g}r`), b = bruit1(`${g}s`); return Array.from({ length: n }, (_, i) => { const q = (i / n) * TAU, k = i / n, f = Math.min(1, Math.min(k, 1 - k) * 14); const e = ((a(k * 13) - 0.5) * 2 + (b(k * 90) - 0.5) * 0.8) * ampli * f; return [Math.cos(q) * (r + e), Math.sin(q) * (r + e)]; }); }

/** Dessine `faire` dans un repère centré en (x, y), tourné et mis à l'échelle. */
export function poser(ctx, x, y, { rot = 0, ech = 1, echY = ech, alpha = 1 } = {}, faire) {
  if (alpha <= 0.002 || Math.abs(ech) < 1e-4 || Math.abs(echY) < 1e-4) return;
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot * Math.PI / 180); if (ech !== 1 || echY !== 1) ctx.scale(ech, echY); ctx.globalAlpha *= borne(alpha);
  faire(ctx); ctx.restore();
}
/** Colle une image préparée, centrée. */
export function coller(ctx, im, x, y, o = {}) { poser(ctx, x, y, o, (c) => c.drawImage(im, -im.width / 2, -im.height / 2)); }

/** Papier découpé : une forme, son grain, sa tranche claire et son ombre, préparés dans une image. */
export function papierDecoupe(points, couleur, { marge = 60, ombre = 0.32, dx = 5, dy = 14, flou = 22, tranche = 0.35, papier = 0.55, dessus = null } = {}) {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), l = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  const im = lutin(l + marge * 2, h + marge * 2, (c) => {
    c.translate(marge - x0, marge - y0);
    c.save(); c.shadowColor = `rgba(0,0,0,${ombre})`; c.shadowBlur = flou; c.shadowOffsetX = dx; c.shadowOffsetY = dy; c.fillStyle = couleur; polygone(c, points); c.fill(); c.restore();
    c.save(); polygone(c, points); c.clip();
    c.fillStyle = couleur; c.fillRect(x0 - 5, y0 - 5, l + 10, h + 10);
    if (dessus) dessus(c, x0, y0, l, h);
    c.translate(x0, y0); if (papier) poserTuile(c, tuilePapier(), l + 10, h + 10, { mode: 'overlay', alpha: papier, dx: Math.abs(l * 7) % 400, dy: Math.abs(h * 5) % 400 });
    c.restore();
    if (tranche) { c.strokeStyle = `rgba(255,255,255,${tranche})`; c.lineWidth = 1.6; polygone(c, points); c.stroke(); }
  });
  im.cx = l / 2 + x0; im.cy = h / 2 + y0;   // centre de la forme dans son propre repère
  return im;
}

// ---- images
/** Remplit un rectangle avec une image, sans la déformer ; zoom et point d'intérêt réglables. */
export function couvrir(ctx, im, x, y, l, h, zoom = 1, fx = 0.5, fy = 0.4) {
  const iw = im.naturalWidth || im.videoWidth || im.width, ih = im.naturalHeight || im.videoHeight || im.height;
  if (!iw || !ih) return;
  const k = Math.max(l / iw, h / ih) * zoom, sl = l / k, sh = h / k;
  ctx.drawImage(im, borne((iw - sl) * fx, 0, iw - sl), borne((ih - sh) * fy, 0, ih - sh), sl, sh, x, y, l, h);
}
/** Photo passée en deux couleurs, avec son contraste. */
export function deuxTons(im, l, h, sombre, clair, contraste = 1.25) {
  return lutin(l, h, (c, L, H) => {
    couvrir(c, im, 0, 0, L, H);
    let d;
    try { d = c.getImageData(0, 0, L, H); } catch { return; } // image d'une autre origine : laissée telle quelle
    const a = hexVers(sombre), b = hexVers(clair);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = borne(((0.3 * d.data[i] + 0.59 * d.data[i + 1] + 0.11 * d.data[i + 2]) / 255 - 0.5) * contraste + 0.5);
      for (let k = 0; k < 3; k++) d.data[i + k] = mele(a[k], b[k], v);
    }
    c.putImageData(d, 0, 0);
  });
}
const hexVers = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

/** Personne ou objet détouré (PNG transparent) avec un trait blanc et une ombre, comme découpé aux ciseaux. */
export function autocollant(im, hauteur, trait = 14, couleur = '#ffffff', ombre = 0.4) {
  const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, h = hauteur, l = iw * hauteur / ih, m = trait * 3 + 30;
  const sil = lutin(l + m * 2, h + m * 2, (c, L, H) => {
    for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; c.drawImage(im, m + Math.cos(a) * trait, m + Math.sin(a) * trait, l, h); }
    c.globalCompositeOperation = 'source-in'; c.fillStyle = couleur; c.fillRect(0, 0, L, H);
  });
  return lutin(sil.width, sil.height, (c) => {
    c.save(); c.shadowColor = `rgba(0,0,0,${ombre})`; c.shadowBlur = 26; c.shadowOffsetY = 14; c.drawImage(sil, 0, 0); c.restore();
    c.drawImage(im, m, m, l, h);
  });
}

// ---- perspective
/** Pose une image sur un quadrilatère [hg, hd, bd, bg] par un maillage de triangles. */
export function surQuad(ctx, im, q, n = 14) {
  const [A, B, C, D] = q, w = im.width, h = im.height;
  // homographie du carré unité vers le quadrilatère
  const dx1 = B[0] - C[0], dx2 = D[0] - C[0], sx = A[0] - B[0] + C[0] - D[0], dy1 = B[1] - C[1], dy2 = D[1] - C[1], sy = A[1] - B[1] + C[1] - D[1];
  const det = dx1 * dy2 - dx2 * dy1 || 1e-9, g = (sx * dy2 - dx2 * sy) / det, k = (dx1 * sy - sx * dy1) / det;
  const a = B[0] - A[0] + g * B[0], b = D[0] - A[0] + k * D[0], d = B[1] - A[1] + g * B[1], e = D[1] - A[1] + k * D[1];
  const P = (u, v) => { const z = g * u + k * v + 1; return [(a * u + b * v + A[0]) / z, (d * u + e * v + A[1]) / z]; };
  const tri = (p0, p1, p2, u0, v0, u1, v1, u2, v2) => {
    const x0 = u0 * w, y0 = v0 * h, x1 = u1 * w, y1 = v1 * h, x2 = u2 * w, y2 = v2 * h, q2 = x0 * (y1 - y2) + x1 * (y2 - y0) + x2 * (y0 - y1);
    if (Math.abs(q2) < 1e-9) return;
    // léger débord pour ne pas laisser voir les jointures
    const mx = (p0[0] + p1[0] + p2[0]) / 3, my = (p0[1] + p1[1] + p2[1]) / 3, o = (p) => { const X = p[0] - mx, Y = p[1] - my, r = Math.hypot(X, Y) || 1; return [p[0] + X / r * 0.8, p[1] + Y / r * 0.8]; };
    ctx.save(); polygone(ctx, [o(p0), o(p1), o(p2)]); ctx.clip();
    ctx.transform(
      (p0[0] * (y1 - y2) + p1[0] * (y2 - y0) + p2[0] * (y0 - y1)) / q2, (p0[1] * (y1 - y2) + p1[1] * (y2 - y0) + p2[1] * (y0 - y1)) / q2,
      (p0[0] * (x2 - x1) + p1[0] * (x0 - x2) + p2[0] * (x1 - x0)) / q2, (p0[1] * (x2 - x1) + p1[1] * (x0 - x2) + p2[1] * (x1 - x0)) / q2,
      (p0[0] * (x1 * y2 - x2 * y1) + p1[0] * (x2 * y0 - x0 * y2) + p2[0] * (x0 * y1 - x1 * y0)) / q2,
      (p0[1] * (x1 * y2 - x2 * y1) + p1[1] * (x2 * y0 - x0 * y2) + p2[1] * (x0 * y1 - x1 * y0)) / q2);
    ctx.drawImage(im, 0, 0); ctx.restore();
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const u0 = i / n, u1 = (i + 1) / n, v0 = j / n, v1 = (j + 1) / n, p00 = P(u0, v0), p10 = P(u1, v0), p11 = P(u1, v1), p01 = P(u0, v1);
    tri(p00, p10, p11, u0, v0, u1, v0, u1, v1); tri(p00, p11, p01, u0, v0, u1, v1, u0, v1);
  }
}
/** Projette un point (x, y, z) après rotation rx, ry, rz (degrés), vu à la distance `foyer`. */
export function projeter([x, y, z], { rx = 0, ry = 0, rz = 0, cx = 0, cy = 0, foyer = 1900, ech = 1 }) {
  const r = Math.PI / 180, [ca, sa, cb, sb, cc, sc] = [Math.cos(rx * r), Math.sin(rx * r), Math.cos(ry * r), Math.sin(ry * r), Math.cos(rz * r), Math.sin(rz * r)];
  let [X, Y] = [x * cc - y * sc, x * sc + y * cc], Z = z;
  [X, Z] = [X * cb + Z * sb, -X * sb + Z * cb];
  [Y, Z] = [Y * ca - Z * sa, Y * sa + Z * ca];
  const k = (foyer / (foyer + Z)) * ech;
  return [cx + X * k, cy + Y * k, Z];
}

// ---- objets
/**
 * Écran d'application dessiné : titre, bloc image, lignes, bouton. `habit` donne les couleurs et les polices.
 * Une capture réelle (image) prend toute la place si elle est fournie.
 */
export function ecranApp(l, h, donnees, habit) {
  return lutin(l, h, (c, L, H) => {
    const { image, titre = '', lignes = [], bouton = '' } = donnees, p = L * 0.075;
    c.fillStyle = habit.fond; c.fillRect(0, 0, L, H);
    if (image && !titre && !lignes.length) { couvrir(c, image, 0, 0, L, H, 1, 0.5, 0); return; }
    let y = L * 0.17;
    c.fillStyle = habit.texte; c.textBaseline = 'alphabetic';
    c.font = habit.fort(L * 0.036); c.fillText('9:41', p, L * 0.085);
    c.fillRect(L - p - L * 0.06, L * 0.06, L * 0.06, L * 0.026);
    if (titre) {
      let taille = L * 0.082; c.font = habit.fort(taille);
      while (c.measureText(titre).width > L - p * 2 && taille > 10) { taille *= 0.95; c.font = habit.fort(taille); }
      c.fillText(titre, p, y + taille * 0.8); y += taille * 1.55;
    }
    const hi = lignes.length > 3 ? H * 0.2 : H * 0.27;
    c.save(); arrondi(c, p, y, L - p * 2, hi, L * 0.05); c.clip();
    if (image) couvrir(c, image, p, y, L - p * 2, hi);
    else {
      const g = c.createLinearGradient(p, y, L - p, y + hi); g.addColorStop(0, habit.a); g.addColorStop(1, habit.b); c.fillStyle = g; c.fillRect(p, y, L - p * 2, hi);
      c.globalAlpha = 0.18; c.fillStyle = '#fff'; c.beginPath(); c.arc(L * 0.78, y + hi * 0.2, hi * 0.5, 0, TAU); c.fill(); c.beginPath(); c.arc(L * 0.2, y + hi * 1.05, hi * 0.42, 0, TAU); c.fill();
    }
    c.restore(); y += hi + L * 0.05;
    const hb = L * 0.15, dispo = H - y - (bouton ? hb + p * 1.6 : p), pas = Math.min(L * 0.17, dispo / Math.max(1, lignes.length));
    lignes.forEach((texte, i) => {
      arrondi(c, p, y + i * pas, L - p * 2, pas * 0.82, L * 0.035); c.fillStyle = habit.carte; c.fill();
      c.fillStyle = habit.a; arrondi(c, p + L * 0.035, y + i * pas + pas * 0.41 - L * 0.035, L * 0.07, L * 0.07, L * 0.022); c.fill();
      let q = L * 0.046; c.font = habit.normal(q); c.fillStyle = habit.texteCarte || habit.texte;
      while (c.measureText(texte).width > L - p * 2 - L * 0.19 && q > 6) { q *= 0.95; c.font = habit.normal(q); }
      c.fillText(texte, p + L * 0.14, y + i * pas + pas * 0.41 + q * 0.34);
    });
    if (bouton) {
      arrondi(c, p, H - p * 1.1 - hb, L - p * 2, hb, hb / 2); c.fillStyle = habit.a; c.fill();
      c.fillStyle = habit.surA; let q = L * 0.052; c.font = habit.fort(q);
      while (c.measureText(bouton).width > L - p * 3 && q > 6) { q *= 0.95; c.font = habit.fort(q); }
      c.textAlign = 'center'; c.fillText(bouton, L / 2, H - p * 1.1 - hb / 2 + q * 0.34); c.textAlign = 'left';
    }
  });
}
/** Téléphone vu de face autour d'un écran préparé. */
export function telephonePlat(ecran, { bord = 0.035, couleur = '#101114', rayon = 0.13 } = {}) {
  const b = ecran.width * bord, l = ecran.width + b * 2, h = ecran.height + b * 2;
  return lutin(l, h, (c) => {
    arrondi(c, 0, 0, l, h, l * rayon); c.fillStyle = couleur; c.fill();
    c.save(); arrondi(c, b, b, ecran.width, ecran.height, l * rayon - b); c.clip(); c.drawImage(ecran, b, b); c.restore();
    arrondi(c, l / 2 - l * 0.14, b + l * 0.03, l * 0.28, l * 0.065, l * 0.04); c.fillStyle = '#050506'; c.fill();
    arrondi(c, 1.5, 1.5, l - 3, h - 3, l * rayon); c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 3; c.stroke();
  });
}
/** Icônes au trait, dessinées dans un carré de côté 24 centré. */
export const ICONES = {
  coche: 'M-9 0 L-3 6 L9 -7', croix: 'M-7 -7 L7 7 M7 -7 L-7 7', fleche: 'M-9 0 L8 0 M1 -7 L8 0 L1 7',
  bulle: 'M-9 -7 H9 V5 H-1 L-6 10 V5 H-9 Z', cloche: 'M-7 5 V-1 A7 7 0 0 1 7 -1 V5 H-7 M-2 9 H2',
};
export function icone(ctx, nom, x, y, taille, couleur, trait = 2.4) {
  ctx.save(); ctx.translate(x, y); ctx.scale(taille / 24, taille / 24); ctx.strokeStyle = couleur; ctx.lineWidth = trait; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(new Path2D(ICONES[nom])); ctx.restore();
}

/** Fond flou sans filtre : dessiné petit, puis agrandi. `dessin` reçoit un contexte aux dimensions du film. */
export function flou(S, dessin, reduction = 14) {
  const l = Math.ceil(S.L / reduction), h = Math.ceil(S.H / reduction), a = garder(`flouA${l}x${h}`, () => toile(l, h)), b = garder(`flouB${l}x${h}`, () => toile(l * 4, h * 4)), x = a.getContext('2d'), y = b.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, l, h); x.scale(l / S.L, h / S.H); dessin(x);
  y.imageSmoothingEnabled = true; y.imageSmoothingQuality = 'high'; y.clearRect(0, 0, l * 4, h * 4); y.drawImage(a, 0, 0, l * 4, h * 4);
  return b;
}
/** Tache de lumière douce. */
export function halo(ctx, x, y, r, couleur, a = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, voile(couleur, a)); g.addColorStop(0.35, voile(couleur, a * 0.55)); g.addColorStop(0.7, voile(couleur, a * 0.14)); g.addColorStop(1, voile(couleur, 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
/** Flèche de souris. */
export function curseur(ctx, x, y, taille, clic = 0, couleur = '#111') {
  poser(ctx, x, y, { ech: (taille / 24) * (1 - clic * 0.14) }, (c) => { c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 16; c.shadowOffsetY = 5; const p = new Path2D('M0 0 L0 20 L5.2 15.4 L8.6 23 L12 21.5 L8.7 14.1 L15.4 13.6 Z'); c.lineJoin = 'round'; c.lineWidth = 2.4; c.strokeStyle = '#fff'; c.stroke(p); c.shadowColor = 'transparent'; c.fillStyle = couleur; c.fill(p); });
}
