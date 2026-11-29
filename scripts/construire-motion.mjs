// Assemble motion/ + les paquets npm Remotion en un seul fichier navigateur (hors ligne au rendu).
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await build({
  entryPoints: [path.join(racine, 'motion/index.js')],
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
  outfile: path.join(racine, 'motion/dist/imprvd-motion.js'),
  logLevel: 'warning',
});
console.log('motion/dist/imprvd-motion.js construit');
