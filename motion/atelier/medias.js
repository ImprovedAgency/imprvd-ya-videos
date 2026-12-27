// Les vidéos et photos de la personne, découpées en images dans son navigateur. Rien ne quitte sa machine.
import { ALL_FORMATS, BlobSource, CanvasSink, Input } from 'mediabunny';

// Équivalents des étalonnages FFmpeg de moteur/medias_film.py
const TONS = {
  naturel: 'contrast(1.04) saturate(1.06)', eclatant: 'contrast(1.07) saturate(1.16) brightness(1.02)', nuit: 'brightness(.9) contrast(1.2) saturate(.86)',
  pellicule: 'contrast(1.03) saturate(.88) sepia(.1)', archive: 'saturate(.2) sepia(.3) contrast(1.14)', doux: 'contrast(.98) saturate(.94) brightness(1.03)',
};
export const IPS = 30;
const enJpeg = (c, q = 0.9) => new Promise((ok, non) => c.toBlob((b) => (b ? ok(b) : non(new Error('Image illisible.'))), 'image/jpeg', q));
const toile = (l, h) => Object.assign(document.createElement('canvas'), { width: l, height: h });
const taille = (l, h, [L, H]) => { const k = Math.min(1, Math.max(L / l, H / h)); return [Math.max(2, Math.round(l * k / 2) * 2), Math.max(2, Math.round(h * k / 2) * 2)]; };

/** Où regarder (le point le plus net) et combien ça bouge : mêmes mesures que la version Python. */
function mesurer(vues) {
  const l = 160, h = 90, somme = new Float32Array(l * h), mouvement = []; let avant = null;
  for (const d of vues) {
    const g = new Float32Array(l * h); for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < l - 1; x++) { const i = y * l + x; somme[i] += Math.hypot(g[i + 1] - g[i - 1], g[i + l] - g[i - l]); }
    if (avant) { let s = 0; for (let i = 0; i < g.length; i++) s += Math.abs(g[i] - avant[i]); mouvement.push(Math.round(s / g.length * 100) / 100); }
    avant = g;
  }
  let max = -1, ou = [0.5, 0.5]; const r = 9;
  for (let y = r; y < h - r; y += 3) for (let x = r; x < l - r; x += 3) { let s = 0; for (let b = -r; b <= r; b += 3) for (let a = -r; a <= r; a += 3) s += somme[(y + b) * l + x + a]; if (s > max) { max = s; ou = [x / (l - 1), y / (h - 1)]; } }
  return { interet: ou, mouvement };
}

async function photo(fichier, cadre, ton) {
  const im = await createImageBitmap(fichier, { imageOrientation: 'from-image' }), [l, h] = taille(im.width, im.height, cadre), c = toile(l, h), x = c.getContext('2d'), p = toile(160, 90).getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, l, h); x.filter = TONS[ton]; x.drawImage(im, 0, 0, l, h); p.drawImage(c, 0, 0, 160, 90); im.close();
  return { fiche: { n: 1, ips: 1, l, h, detoure: false, sujet: null, plaque: null, photo: true, interet: mesurer([p.getImageData(0, 0, 160, 90).data]).interet }, images: [await enJpeg(c, 0.93)] };
}

/** Lecture par la balise <video> : secours quand le décodeur du navigateur refuse le format en direct. */
async function parBalise(fichier) {
  const v = document.createElement('video'), url = URL.createObjectURL(fichier); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  await new Promise((ok, non) => { v.onloadeddata = ok; v.onerror = () => non(new Error(`« ${fichier.name} » ne se lit pas dans ce navigateur. L'enregistrer en MP4 (H.264) et réessayer.`)); setTimeout(() => non(new Error(`« ${fichier.name} » met trop de temps à s'ouvrir.`)), 20000); });
  return { l: v.videoWidth, h: v.videoHeight, duree: v.duration, fermer: () => URL.revokeObjectURL(url),
    async* vues(instants) { for (const t of instants) { await new Promise((ok) => { v.onseeked = ok; v.currentTime = t; }); yield v; } } };
}
async function parDecodeur(fichier, cadre) {
  const piste = await new Input({ source: new BlobSource(fichier), formats: ALL_FORMATS }).getPrimaryVideoTrack(); if (!piste || !(await piste.canDecode())) return null;
  const debut = Math.max(0, await piste.getFirstTimestamp()), [l, h] = taille(piste.displayWidth, piste.displayHeight, cadre), s = new CanvasSink(piste, { width: l, height: h, fit: 'fill', poolSize: 2 });
  return { l: piste.displayWidth, h: piste.displayHeight, duree: await piste.computeDuration() - debut, fermer() {}, async* vues(instants) { for await (const r of s.canvasesAtTimestamps(instants.map((t) => debut + t))) if (r) yield r.canvas; } };
}

/** Prépare un fichier : { fiche, images: [Blob JPEG], depuis, total } ; `depuis` choisit la partie gardée, en secondes. `suivi(part)` reçoit l'avancement entre 0 et 1. */
export async function preparer(fichier, { cadre, ton = 'naturel', duree = 6, depuis: voulu = null, suivi = () => {} }) {
  if (fichier.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(fichier.name)) return photo(fichier, cadre, ton);
  const lecture = await parDecodeur(fichier, cadre).catch(() => null) || await parBalise(fichier);
  if (!(lecture.duree > 0.1)) throw new Error(`« ${fichier.name} » est vide ou illisible.`);
  const depuis = Math.max(0, Math.min(voulu ?? (lecture.duree > duree * 1.5 ? Math.min(1.5, lecture.duree * 0.08) : 0), lecture.duree - Math.min(duree, lecture.duree))), n = Math.max(1, Math.floor(Math.min(duree, lecture.duree - depuis) * IPS)), instants = Array.from({ length: n }, (_, i) => depuis + i / IPS);
  const [l, h] = taille(lecture.l, lecture.h, cadre), c = toile(l, h), x = c.getContext('2d'), p = toile(160, 90).getContext('2d', { willReadFrequently: true }), images = [], temoins = [], pas = Math.max(1, Math.floor(n / 12));
  x.filter = TONS[ton]; x.imageSmoothingQuality = 'high';
  for await (const vue of lecture.vues(instants)) { x.drawImage(vue, 0, 0, l, h); if (images.length % pas === 0) { p.drawImage(c, 0, 0, 160, 90); temoins.push(p.getImageData(0, 0, 160, 90).data); } images.push(await enJpeg(c)); suivi(images.length / n); }
  lecture.fermer(); if (!images.length) throw new Error(`Aucune image lue dans « ${fichier.name} ».`);
  return { fiche: { n: images.length, ips: IPS, l, h, detoure: false, sujet: null, plaque: null, ...mesurer(temoins) }, images, depuis, total: lecture.duree };
}
