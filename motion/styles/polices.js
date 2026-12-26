// Polices libres (licence SIL OFL 1.1), embarquées dans le fichier construit : aucun réseau, disponibles tout de suite.
import jakarta from '../../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2';
import bricolage from '../../node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2';
import newsreader from '../../node_modules/@fontsource-variable/newsreader/files/newsreader-latin-wght-italic.woff2';
import archivo from '../../node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2';
import urbanist from '../../node_modules/@fontsource-variable/urbanist/files/urbanist-latin-wght-normal.woff2';
import urbanistI from '../../node_modules/@fontsource-variable/urbanist/files/urbanist-latin-wght-italic.woff2';
import nunito from '../../node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2';
import nunitoI from '../../node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-italic.woff2';
import neon from '../../node_modules/@fontsource/tilt-neon/files/tilt-neon-latin-400-normal.woff2';
import chakra from '../../node_modules/@fontsource/chakra-petch/files/chakra-petch-latin-700-normal.woff2';
import plex from '../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2';
import unbounded from '../../node_modules/@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2';
import barlow from '../../node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2';
import sora from '../../node_modules/@fontsource-variable/sora/files/sora-latin-wght-normal.woff2';
import caveat from '../../node_modules/@fontsource/caveat-brush/files/caveat-brush-latin-400-normal.woff2';
import spartan from '../../node_modules/@fontsource-variable/league-spartan/files/league-spartan-latin-wght-normal.woff2';
import playfair from '../../node_modules/@fontsource/playfair-display/files/playfair-display-latin-400-normal.woff2';
import playfairI from '../../node_modules/@fontsource/playfair-display/files/playfair-display-latin-400-italic.woff2';

const FACES = [
  ['V Jakarta', jakarta, { weight: '200 800' }], ['V Bricolage', bricolage, { weight: '200 800' }],
  ['V Newsreader', newsreader, { weight: '200 800', style: 'italic' }], ['V Archivo', archivo, { weight: '100 900', stretch: '62% 125%' }],
  ['V Urbanist', urbanist, { weight: '100 900' }], ['V Urbanist', urbanistI, { weight: '100 900', style: 'italic' }],
  ['V Nunito', nunito, { weight: '200 1000' }], ['V Nunito', nunitoI, { weight: '200 1000', style: 'italic' }],
  ['V Neon', neon, {}], ['V Chakra', chakra, { weight: '700' }], ['V Plex', plex, { weight: '500' }],
  ['V Unbounded', unbounded, { weight: '200 900' }], ['V Barlow', barlow, { weight: '600' }], ['V Sora', sora, { weight: '100 800' }], ['V Craie', caveat, {}], ['V Spartan', spartan, { weight: '100 900' }],
  ['V Playfair', playfair, { weight: '400' }], ['V Playfair', playfairI, { weight: '400', style: 'italic' }],
];

let pretes = null;
/** Installe les polices. Chrome les rend utilisables aussitôt ; ailleurs, attendre la promesse. */
export function installerPolices() {
  if (!pretes) {
    pretes = Promise.all(FACES.map(([nom, donnees, o]) => {
      const f = new FontFace(nom, donnees.buffer.slice(donnees.byteOffset, donnees.byteOffset + donnees.byteLength), o);
      document.fonts.add(f);
      return f.load();
    }));
  }
  return pretes;
}
/** police(famille, graisse, options) → fonction de la taille vers la chaîne attendue par canvas. */
export const police = (famille, graisse = 400, { italique = false, etendue = '' } = {}) => (t) => `${italique ? 'italic ' : ''}${graisse} ${etendue ? `${etendue} ` : ''}${t.toFixed(2)}px "${famille}"`;
