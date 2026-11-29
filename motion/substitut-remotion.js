// Les paquets @remotion/paths, noise et shapes n'ont besoin que de ceci du cœur de Remotion.
// Sans ce substitut, React et du code lié à l'horloge seraient embarqués (interdit au rendu HyperFrames).
// random() reproduit la version à graine de Remotion ; la variante sans graine est volontairement absente.
export const NoReactInternals = { ENABLE_V5_BREAKING_CHANGES: false };

function mulberry32(a) {
  let t = a + 0x6d2b79f5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function hacher(texte) {
  let h = 0;
  for (let i = 0; i < texte.length; i++) h = ((h << 5) - h + texte.charCodeAt(i)) | 0;
  return h;
}

export function random(graine) {
  if (typeof graine === 'string') return mulberry32(hacher(graine));
  if (typeof graine === 'number') return mulberry32(graine * 10000000000);
  throw new Error('random() demande une graine (texte ou nombre)');
}

// utilisé par @remotion/paths : notre version, comparée à l'officielle dans les tests
export { interpolate } from './base.js';
