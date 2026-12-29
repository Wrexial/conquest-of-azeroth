import { initApp, getDebugApi, resetSaveForTesting } from './app.js';
import { GAME_VERSION } from './data.js';

window.__CONQUEST_BOOTED__ = false;

try {
  initApp();
  window.__CONQUEST_BOOTED__ = true;
  window.__conquest = getDebugApi();
  // Console commands for testing: wipe the active slot or all save slots.
  window.__conquestReset = (opts) => resetSaveForTesting(opts);
  window.__conquestResetAll = () => resetSaveForTesting({ all: true });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register(`./sw.js?v=${encodeURIComponent(GAME_VERSION)}`).catch(() => { /* offline support is optional */ });
  }
} catch (err) {
  console.error('[Conquest] failed to start', err);
  const boot = document.getElementById('boot');
  if (boot) {
    const p = boot.querySelector('p');
    if (p) p.textContent = 'Something went wrong while loading the game. Check the browser console for details.';
  }
}
