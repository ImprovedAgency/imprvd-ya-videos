// Réglages d'esbuild partagés par construire-motion.mjs et style.mjs.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const commun = {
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
  loader: { '.woff2': 'binary', '.txt': 'text' }, // polices embarquées : le rendu ne dépend d'aucun réseau
};
