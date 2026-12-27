// Assemble motion/ + les paquets npm Remotion en un seul fichier navigateur (hors ligne au rendu).
import { build } from 'esbuild';
import path from 'node:path';
import { commun, racine } from './assemblage.mjs';

const CIBLES = [['motion/index.js', 'imprvd-motion.js'], ['motion/styles/index.js', 'imprvd-styles.js'], ['motion/films/index.js', 'imprvd-films.js'], ['motion/styles/sons.js', 'imprvd-sons.mjs', { format: 'esm' }],
  // atelier web, publié avec docs/ ; mediabunny (MPL 2.0) lit et écrit les vidéos dans le navigateur
  ['motion/atelier/page.js', '../../docs/atelier.js', { define: { 'process.env.NODE_ENV': '"production"' }, banner: {}, legalComments: 'eof' }]];
for (const [entree, sortie, propre] of CIBLES) {
  await build({ ...commun, ...propre, entryPoints: [path.join(racine, entree)], outfile: path.join(racine, 'motion/dist', sortie) });
  console.log(`${path.relative(racine, path.join(racine, 'motion/dist', sortie))} construit`);
}
