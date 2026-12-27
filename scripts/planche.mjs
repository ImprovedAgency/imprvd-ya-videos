// Planche d'images d'un film, ou du même film dans plusieurs styles.
//   node scripts/planche.mjs entree.json sortie.jpg
// entree.json : { films: [{ film, titre, instants? }], colonnes?, largeur?, images?: { nom: cheminOuDataURL }, moteur?: style sur mesure construit }
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ouvrir } from './navigateur.mjs';

const [, , entree, sortie] = process.argv;
const demande = JSON.parse(readFileSync(entree, 'utf8'));
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif' };
const images = Object.fromEntries(Object.entries(demande.images || {}).map(([nom, f]) => [nom, f.startsWith('data:') ? f : `data:${MIME[path.extname(f).toLowerCase()] || 'image/png'};base64,${readFileSync(f).toString('base64')}`]));

const { page, erreurs, fermer } = await ouvrir(undefined, demande.moteur || undefined);
try {
  const res = await page.evaluate(async (d, sources) => {
    const I = window.IMPRVD_STYLES, images = {};
    await Promise.all(Object.entries(sources).map(([nom, src]) => new Promise((ok) => { const im = new Image(); im.onload = im.onerror = ok; im.src = src; images[nom] = im; })));
    const largeur = d.largeur || 300, ecart = 12, legende = d.films.some((f) => f.titre) ? 34 : 0, chrono = [];
    const rangs = d.films.map((f) => { const film = I.film(f.film, images); return { film, titre: f.titre, instants: f.instants || film.scenes.map((s) => s.debut + s.duree * 0.72) }; });
    const parRang = d.colonnes || Math.max(...rangs.map((r) => r.instants.length));
    const vignettes = rangs.flatMap((r) => { const v = r.instants.map((t, i) => ({ film: r.film, t, titre: i === 0 ? r.titre : '' })); if (d.films.length > 1 && !d.colonnes) while (v.length % parRang) v.push(null); return v; });
    const h0 = Math.max(...rangs.map((r) => largeur * r.film.H / r.film.L)), n = Math.ceil(vignettes.length / parRang);
    const c = document.createElement('canvas'); c.width = parRang * (largeur + ecart) + ecart; c.height = n * (h0 + ecart + legende) + ecart;
    const x = c.getContext('2d'); x.fillStyle = '#1b1c20'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high';
    const t0 = document.createElement('canvas');
    vignettes.forEach((v, i) => {
      if (!v) return;
      const X = ecart + (i % parRang) * (largeur + ecart), Y = ecart + Math.floor(i / parRang) * (h0 + ecart + legende);
      t0.width = v.film.L; t0.height = v.film.H; const a = performance.now(); v.film.dessiner(t0.getContext('2d'), v.t); t0.getContext('2d').getImageData(0, 0, 1, 1); chrono.push(performance.now() - a);
      x.drawImage(t0, X, Y + legende, largeur, largeur * v.film.H / v.film.L);
      if (v.titre) { x.fillStyle = '#f2f2ee'; x.font = '600 20px "V Jakarta"'; x.fillText(v.titre, X, Y + 23); }
    });
    return { jpg: c.toDataURL('image/jpeg', d.qualite || 0.86), chrono, durees: rangs.map((r) => r.film.duree) };
  }, demande, images);
  writeFileSync(sortie, Buffer.from(res.jpg.split(',')[1], 'base64'));
  if (process.env.CHRONO) console.error(`ms par image : ${res.chrono.map((v) => v.toFixed(0)).join(' ')}`);
  console.log(JSON.stringify({ planche: sortie, durees: res.durees }));
} catch (e) {
  console.error(erreurs[0] || e.message || e);
  process.exitCode = 1;
} finally { await fermer(); }
