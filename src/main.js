import { initApp, getDebugApi } from './app.js';

window.__CONQUEST_BOOTED__ = false;

try {
  initApp();
  window.__CONQUEST_BOOTED__ = true;
  window.__conquest = getDebugApi();
} catch (err) {
  console.error('[Conquest] failed to start', err);
  const boot = document.getElementById('boot');
  if (boot) {
    const p = boot.querySelector('p');
    if (p) p.textContent = 'Something went wrong while loading the game. Check the browser console for details.';
  }
}
