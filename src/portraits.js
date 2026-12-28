// Boss portrait registry. Every boss has a hand-drawn SVG portrait under
// assets/portraits/. The DOM uses portraitUrl() inside <img>; the canvas uses
// portraitImage() (cached HTMLImageElement) — both share the same preload cache.

import { BOSSES } from './data.js';

const urlCache = new Map();
const imageCache = new Map();

export function portraitUrl(bossId) {
  if (!BOSSES[bossId]) return '';
  let url = urlCache.get(bossId);
  if (!url) {
    url = new URL(`../assets/portraits/${encodeURIComponent(bossId)}.svg`, import.meta.url).href;
    urlCache.set(bossId, url);
  }
  return url;
}

// Cached <img> element for canvas drawing. Starts loading on first access.
export function portraitImage(bossId) {
  if (!BOSSES[bossId]) return null;
  let img = imageCache.get(bossId);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = portraitUrl(bossId);
    imageCache.set(bossId, img);
  }
  return img;
}

export function portraitReady(bossId) {
  const img = imageCache.get(bossId);
  return !!(img && img.complete && img.naturalWidth > 0);
}

export function preloadPortraits(ids = Object.keys(BOSSES)) {
  for (const id of ids) portraitImage(id);
}
