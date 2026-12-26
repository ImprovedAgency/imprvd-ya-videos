// Boucles muettes des styles simples pour l'atelier web : node scripts/galerie.mjs [style…]. Sortie : docs/galerie/<style>.mp4 et .jpg.
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ouvrir, RACINE } from './navigateur.mjs';

const TEXTES = { // marques fictives
  'papier-dechire': 'marque: Marché Lumière\naccroche: Vos légumes ont fait *combien* de kilomètres ?\nliste: Au *marché* | Tomates du matin | Mangues mûres | Herbes fraîches\nfin: Venez les *choisir* | Samedi matin',
  'papier-decoupe': 'marque: Fête des Quartiers\naccroche: Une rue, *cent voisins*\nmot: Dansez | jusqu\'au soir\nfin: On vous *attend* | Entrée libre',
  'compte-a-rebours': 'marque: Studio Tempo\naccroche: Il reste *trois* places\nchiffre: 3 | places | pour le cours du soir\nfin: Réservez la *vôtre* | Écrivez-nous',
  'demo-application': 'marque: Panier Malin\naccroche: Vos courses en *trois gestes*\necran: Tout se commande *ici* | Votre panier | 12 pains | 6 jus | Livraison à 10 h | [Commander]\nfin: Essayez-la *ce soir* | Installer',
  'affiche-suisse': 'marque: Musée Horizon\naccroche: Voir *plus grand*\nchiffre: 12 | salles | une seule exposition\nfin: Entrez, *c\'est ouvert* | Venir au musée',
  'interface-verre': 'marque: Banque Claire\naccroche: Votre argent, *en clair*\nliste: Dans *l\'application* | Solde en direct | Dépenses triées | Alertes utiles\nfin: Ouvrez votre *compte* | Commencer',
  'neon-nuit': 'marque: Club Orbite\naccroche: Ce soir, on *éteint* les lampes\nmot: Orbite | toute la nuit\nfin: Vous *venez* ? | Prendre une place',
  'plan-architecte': 'marque: Atelier Ligne\naccroche: Une maison commence par *un trait*\nchiffre: 120 | m² | dessinés pour vous\nfin: Parlons de *vos plans* | Prendre rendez-vous',
  'pagne-geometrique': 'marque: Maison Awa\naccroche: Un motif, *une histoire*\nliste: Trois *tissus* | Soleil d\'or | Grand fleuve | Nuit d\'indigo\nfin: Trouvez le *vôtre* | Voir la collection',
  'tableau-departs': 'marque: Voyages Alizé\naccroche: Prochain *départ*\nliste: Au *départ* | Montagne | Océan | Désert\nfin: Où *partez-vous* ? | Choisir un voyage',
  'cite-isometrique': 'marque: Ville Neuve\naccroche: Une ville où *tout est proche*\nchiffre: 10 | min | de l\'école au marché\nfin: Visitez le *quartier* | Venir le voir',
  'craie-tableau': 'marque: École Mirabelle\naccroche: Pourquoi le ciel est *bleu* ?\netapes: En *trois* idées | La lumière arrive | L\'air la disperse | Le bleu gagne\nfin: Posez votre *question* | Prochain cours',
};
const voulus = process.argv.slice(2), sortie = path.join(RACINE, 'docs/galerie'), IPS = 24, DUREE = 6.5; await mkdir(sortie, { recursive: true });
const { page, erreurs, fermer } = await ouvrir();
for (const [style, texte] of Object.entries(TEXTES)) {
  if (voulus.length && !voulus.includes(style)) continue;
  const duree = await page.evaluate((style, texte) => {
    const { film: d } = window.IMPRVD_STYLES.recette.lire(texte), f = window.IMPRVD_STYLES.film({ ...d, style, ambiance: Object.keys(window.IMPRVD_STYLES.catalogue.styles.find((s) => s.id === style).ambiances)[0], format: '9:16' }), c = document.createElement('canvas'), p = document.createElement('canvas'); c.width = f.L; c.height = f.H; p.width = 360; p.height = 640;
    const x = c.getContext('2d'), y = p.getContext('2d'); y.imageSmoothingQuality = 'high';
    window.lot = (a, n, ips) => Array.from({ length: n }, (_, i) => { f.dessiner(x, (a + i) / ips); y.drawImage(c, 0, 0, 360, 640); return p.toDataURL('image/jpeg', 0.92).slice(23); });
    return f.duree;
  }, style, texte);
  const n = Math.round(Math.min(DUREE, duree - 0.1) * IPS), ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(IPS), '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-movflags', '+faststart', path.join(sortie, `${style}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
  const fin = new Promise((ok) => ff.on('close', ok));
  for (let i = 0; i < n; i += 12) for (const [j, b] of (await page.evaluate((a, k, ips) => window.lot(a, k, ips), i, Math.min(12, n - i), IPS)).entries()) { const im = Buffer.from(b, 'base64'); if (i + j === Math.round(1.6 * IPS)) await writeFile(path.join(sortie, `${style}.jpg`), im); if (!ff.stdin.write(im)) await new Promise((ok) => ff.stdin.once('drain', ok)); }
  ff.stdin.end(); await fin; console.log(style, n);
}
if (erreurs.length) console.error(erreurs[0]); await fermer();
