// Assemble motion/ + les paquets npm Remotion en un seul fichier navigateur (hors ligne au rendu).
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const commun = {
  bundle: true,
  alias: {
    remotion: path.join(racine, 'motion/substitut-remotion.js'),
    'remotion/no-react': path.join(racine, 'motion/substitut-remotion.js'),
  },
  format: 'iife',
  minify: true,
  legalComments: 'linked',
  // simplex-noise prend le hasard système comme valeur par défaut (jamais utilisée ici : Remotion passe une graine).
  define: { 'process.env.NODE_ENV': '"production"', 'Math.random': 'hasardInterdit' },
  banner: { js: 'function hasardInterdit(){throw new Error("Hasard sans graine interdit au rendu")}' },
  logLevel: 'warning',
  loader: { '.woff2': 'binary' }, // polices embarquées : le rendu ne dépend d'aucun réseau
};
const CIBLES = [['motion/index.js', 'imprvd-motion.js'], ['motion/styles/index.js', 'imprvd-styles.js'], ['motion/films/index.js', 'imprvd-films.js'], ['motion/styles/sons.js', 'imprvd-sons.mjs', { format: 'esm' }]];
for (const [entree, sortie, propre] of CIBLES) {
  await build({ ...commun, ...propre, entryPoints: [path.join(racine, entree)], outfile: path.join(racine, 'motion/dist', sortie) });
  console.log(`motion/dist/${sortie} construit`);
}
