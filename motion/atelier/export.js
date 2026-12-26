// Son et fichier vidéo, fabriqués dans le navigateur.
import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, WebMOutputFormat, canEncodeAudio, canEncodeVideo } from 'mediabunny';
import { registerAacEncoder } from '@mediabunny/aac-encoder';
import { bruitages, musique } from '../styles/sons.js';

let natif = null, embarque = false;
/** AAC est le son attendu par les réseaux. Quand le navigateur ne sait pas l'écrire, un encodeur embarqué prend le relais ; on l'essaie d'abord sur le son du film, car il peut se bloquer sur certains passages. */
async function saitEcrireAac(son) {
  const o = { numberOfChannels: 2, sampleRate: son.sampleRate, bitrate: DEBIT_SON };
  natif ??= await canEncodeAudio('aac', o).catch(() => false);
  if (natif) return true;
  if (!embarque) { registerAacEncoder(); embarque = true; }
  const essai = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() }), piste = new AudioBufferSource({ codec: 'aac', bitrate: DEBIT_SON });
  const ecrit = (async () => { essai.addAudioTrack(piste); await essai.start(); await piste.add(son); piste.close(); await essai.finalize(); return true; })().catch(() => false);
  return Promise.race([ecrit, new Promise((ok) => setTimeout(() => ok(false), 8000 + son.duration * 400))]);
}
const DEBIT_SON = 192000;

/** Musique et bruitages du film, mélangés. */
export function sonner(donnees, duree, { avecMusique = true } = {}) {
  const pistes = [...(avecMusique ? [[musique(donnees), 0.8]] : []), [bruitages(donnees), 0.75]], SR = pistes[0][0].frequence, n = Math.ceil(duree * SR), b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: SR });
  ['gauche', 'droite'].forEach((k, c) => { const s = b.getChannelData(c); for (const [p, g] of pistes) { const d = p[k], m = Math.min(n, d.length); for (let i = 0; i < m; i++) s[i] += d[i] * g; } for (let i = 0; i < n; i++) { const a = Math.abs(s[i]); if (a > 0.7) s[i] = Math.sign(s[i]) * (0.7 + 0.18 * Math.tanh((a - 0.7) / 0.18)); }
    let h = c + 1; for (let i = 0; i < n; i++) { h = (h * 16807) % 2147483647; s[i] += (h / 2147483647 - 0.5) * 1e-4; } }); // souffle inaudible (-80 dB) : évite un blocage de l'encodeur AAC embarqué
  return b;
}

/** Écrit la vidéo image par image. Renvoie { blob, extension }. */
export async function ecrire({ L, H, duree, ips, dessiner, son, largeur, suivi = () => {}, arret }) {
  if (!window.VideoEncoder) throw new Error('Ce navigateur ne sait pas écrire de vidéo. Ouvrir la page dans Chrome, Edge ou un Safari récent.');
  const k = largeur ? Math.min(1, largeur / Math.min(L, H)) : 1, l = Math.round(L * k / 2) * 2, h = Math.round(H * k / 2) * 2, debit = Math.round(l * h * ips * 0.17), o = { width: l, height: h, bitrate: debit };
  const mp4 = await canEncodeVideo('avc', o), format = mp4 ? 'avc' : (await canEncodeVideo('vp9', o)) ? 'vp9' : 'vp8', voix = mp4 && (await saitEcrireAac(son)) ? 'aac' : 'opus';
  const c = document.createElement('canvas'); c.width = l; c.height = h; const x = c.getContext('2d', { alpha: false }); x.imageSmoothingQuality = 'high';
  const plein = k < 1 ? Object.assign(document.createElement('canvas'), { width: L, height: H }) : c, y = k < 1 ? plein.getContext('2d', { alpha: false }) : x;
  const sortie = new Output({ format: mp4 ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat(), target: new BufferTarget() });
  const images = new CanvasSource(c, { codec: format, bitrate: debit, keyFrameInterval: 2 }), piste = new AudioBufferSource({ codec: voix, bitrate: DEBIT_SON });
  sortie.addVideoTrack(images, { frameRate: ips }); sortie.addAudioTrack(piste); await sortie.start();
  const n = Math.round(duree * ips); let echec = null; const ecoute = piste.add(son).then(() => piste.close(), (e) => { echec = e; });
  for (let i = 0; i < n; i++) {
    if (arret?.aborted) { await sortie.cancel(); throw new DOMException('Arrêté', 'AbortError'); }
    y.setTransform(1, 0, 0, 1, 0, 0); y.globalAlpha = 1; await dessiner(y, i / ips); if (k < 1) x.drawImage(plein, 0, 0, l, h);
    await images.add(i / ips, 1 / ips); suivi((i + 1) / n); if (i % 6 === 0) await new Promise((ok) => setTimeout(ok));
  }
  images.close(); await ecoute; if (echec) throw echec; await sortie.finalize();
  return { blob: new Blob([sortie.target.buffer], { type: mp4 ? 'video/mp4' : 'video/webm' }), extension: mp4 ? 'mp4' : 'webm' };
}
