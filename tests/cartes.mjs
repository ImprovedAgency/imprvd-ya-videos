// Aide des tests : lit sur l'entrée [{ op, ... }] et renvoie ce que motion/atelier/cartes.js en fait.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { commun, racine } from '../scripts/assemblage.mjs';

const { outputFiles: [f] } = await build({ ...commun, entryPoints: [path.join(racine, 'motion/atelier/cartes.js')], format: 'esm', write: false, legalComments: 'none', banner: {} });
const m = await import(`data:text/javascript;base64,${Buffer.from(f.text).toString('base64')}`), C = JSON.parse(fs.readFileSync(path.join(racine, 'motion/films/catalogue.json'), 'utf8'));
const OPS = {
  ranger: ({ texte, filme }) => { const r = m.comprendre(texte, filme, C); return { devine: r.devine, texte: r.devine ? m.ecrireCartes(r, filme, C) : r.texte }; },
  retour: ({ texte, filme }) => m.ecrireCartes(m.lireCartes(texte, filme, C), filme, C),
  convertir: ({ texte, filme }) => m.ecrireCartes({ cartes: m.convertir(m.lireCartes(texte, filme, C).cartes, !filme) }, !filme, C),
};
console.log(JSON.stringify(JSON.parse(fs.readFileSync(0, 'utf8')).map((x) => OPS[x.op](x))));
