// Musique et bruitages d'un film : node scripts/sons.mjs film.json dossier [musique] [bruitages]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { bruitages, musique, wav } from '../motion/dist/imprvd-sons.mjs';

const [, , entree, dossier, ...quoi] = process.argv;
const film = JSON.parse(readFileSync(entree, 'utf8')), faits = {};
mkdirSync(dossier, { recursive: true });
for (const [nom, faire] of [['musique', musique], ['bruitages', bruitages]]) {
  if (quoi.length && !quoi.includes(nom)) continue;
  faits[nom] = path.resolve(dossier, `${nom}.wav`);
  writeFileSync(faits[nom], wav(faire(film)));
}
console.log(JSON.stringify(faits));
