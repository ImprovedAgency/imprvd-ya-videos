// Dessine un film construit sur de vraies images : planche de contrôle ou vidéo muette.
// Entrée (stdin) : { film, fiches, sortie, instants?, debut?, fin?, largeur?, pages?, crf?, moteur? } ; sortie : une ligne JSON.
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { RACINE, trouverChrome } from './navigateur.mjs';

const morceaux = []; for await (const m of process.stdin) morceaux.push(m);
const D = JSON.parse(Buffer.concat(morceaux)), { film, fiches } = D;
const recus = new Map(), attentes = new Map();
const TYPES = { '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png' };
const jeton = Math.random().toString(36).slice(2);
const serveur = http.createServer((req, rep) => {
  const u = new URL(req.url, 'http://x'), [, cle, genre, id, nom] = u.pathname.split('/').map(decodeURIComponent);
  if (cle !== jeton) { rep.writeHead(404).end(); return; }
  if (genre === 'page') { rep.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end('<!doctype html><meta charset="utf-8"><body></body>'); return; }
  if (genre === 'moteur') { rep.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }); createReadStream(D.moteur || path.join(RACINE, 'motion/dist/imprvd-films.js')).pipe(rep); return; }
  if (genre === 'image' && req.method === 'POST') { const l = []; req.on('data', (x) => l.push(x)); req.on('end', () => { const n = Number(id), b = Buffer.concat(l); rep.writeHead(204).end(); if (attentes.has(n)) { attentes.get(n)(b); attentes.delete(n); } else recus.set(n, b); }); return; }
  if (genre === 'media' && fiches[id] && /^[a-z0-9]+\.(jpg|webp|png)$/.test(nom || '')) { const f = createReadStream(path.join(fiches[id].dossier, nom)); f.on('error', () => rep.writeHead(404).end()); f.on('open', () => rep.writeHead(200, { 'content-type': TYPES[path.extname(nom)] })); f.pipe(rep); return; }
  rep.writeHead(404).end();
});
await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${serveur.address().port}/${jeton}`;
const legeres = Object.fromEntries(Object.entries(fiches).map(([k, { dossier, ...f }]) => [k, f]));

const navs = []; const fermer = async () => { await Promise.all(navs.map((n) => n.close().catch(() => {}))); serveur.close(); };
async function ouvrir() {
  const nav = await puppeteer.launch({ executablePath: trouverChrome(), headless: true, protocolTimeout: 900000, args: ['--no-sandbox', '--hide-scrollbars', '--disable-dev-shm-usage', '--force-color-profile=srgb', '--disable-gpu', '--proxy-bypass-list=127.0.0.1'] }); navs.push(nav);
  const page = await nav.newPage(); page.on('pageerror', (e) => { throw e; });
  await page.goto(`${base}/page`); await page.addScriptTag({ url: `${base}/moteur` });
  const infos = await page.evaluate(async (film, fiches, base, largeur) => {
    await window.IMPRVD_FILMS.polices();
    const lire = async (id, nom, tour = 0) => { const r = await fetch(`${base}/media/${encodeURIComponent(id)}/${nom}`); if (!r.ok) { if (tour < 1) return lire(id, nom, 1); throw new Error(`Image absente : ${id}/${nom}`); } return createImageBitmap(await r.blob()); };
    const F = window.IMPRVD_FILMS.creer(film, fiches, lire), c = document.createElement('canvas'); c.width = F.L; c.height = F.H; const x = c.getContext('2d', { alpha: false, willReadFrequently: true });
    const r = largeur && largeur < F.L ? document.createElement('canvas') : null; if (r) { r.width = largeur; r.height = Math.round(F.H * largeur / F.L); }
    window.tirer = async (n, t, q) => { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; await F.dessiner(x, t); let s = c; if (r) { const y = r.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, r.width, r.height); s = r; } const b = await new Promise((ok) => s.toBlob(ok, 'image/jpeg', q)); await fetch(`${base}/image/${n}`, { method: 'POST', body: b }); };
    return { L: F.L, H: F.H, duree: F.duree, ips: F.ips, sons: F.sons, scenes: F.scenes, detourage: F.detourage, bpm: F.bpm };
  }, film, legeres, base, D.largeur || 0);
  return { page, infos };
}
const recevoir = (n) => (recus.has(n) ? Promise.resolve(recus.get(n)).then((b) => { recus.delete(n); return b; }) : new Promise((ok) => attentes.set(n, ok)));

try {
  const t0 = Date.now(), une = await ouvrir(), I = une.infos;
  if (D.infos) { console.log(JSON.stringify(I)); await fermer(); process.exit(0); }
  const instants = D.instants || (() => { const a = Math.round((D.debut || 0) * I.ips), b = Math.round((D.fin || I.duree) * I.ips); return Array.from({ length: b - a }, (_, i) => (a + i) / I.ips); })();
  const n = Math.max(1, Math.min(D.pages || Math.min(4, Math.max(1, os.cpus().length - 1)), Math.ceil(instants.length / 4))), pages = [une, ...await Promise.all(Array.from({ length: n - 1 }, ouvrir))];
  let suivant = 0, ecrits = 0; const PAS = D.instants ? 1 : 12; // des images qui se suivent : le cache des médias sert
  const travail = Promise.all(pages.map(async ({ page }) => { while (suivant < instants.length) { const a = suivant, lot = instants.slice(a, a + PAS); suivant += PAS; while (a - ecrits > 160) await new Promise((ok) => setTimeout(ok, 40)); await page.evaluate(async (a, lot, q) => { for (let i = 0; i < lot.length; i++) await window.tirer(a + i, lot[i], q); }, a, lot, D.qualite || 0.95); } }));
  const echec = travail.then(() => new Promise(() => {}), (e) => { throw e; });
  if (D.instants) { await mkdir(D.sortie, { recursive: true }); for (let i = 0; i < instants.length; i++) { await writeFile(path.join(D.sortie, `${String(i).padStart(3, '0')}.jpg`), await Promise.race([recevoir(i), echec])); ecrits++; } } else {
    await mkdir(path.dirname(D.sortie), { recursive: true });
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(I.ips), '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', D.preset || 'medium', '-crf', String(D.crf || 17), '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', D.sortie], { stdio: ['pipe', 'inherit', 'inherit'] });
    const fin = new Promise((ok, non) => ff.on('close', (c) => (c ? non(new Error(`ffmpeg a échoué (${c})`)) : ok())));
    for (let i = 0; i < instants.length; i++) { const b = await Promise.race([recevoir(i), echec, fin.then(() => { throw new Error('ffmpeg interrompu'); })]); if (!ff.stdin.write(b)) await new Promise((ok) => ff.stdin.once('drain', ok)); ecrits++; if (D.suivi && i % 60 === 0) process.stderr.write(`image ${i}/${instants.length}\n`); }
    ff.stdin.end(); await fin;
  }
  console.log(JSON.stringify({ ...I, images: instants.length, secondes: (Date.now() - t0) / 1000 })); await fermer(); process.exit(0);
} catch (e) { console.error(String(e.stack || e)); await fermer(); process.exit(1); }
