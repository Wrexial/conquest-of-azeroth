// Friendly fallback when ES modules cannot load (e.g. opened directly from disk).
setTimeout(function () {
  var boot = document.getElementById('boot');
  if (!boot) return;
  var p = boot.querySelector('p');
  if (location.protocol === 'file:') {
    p.innerHTML = 'This game is made of ES modules, so it needs to be served over http. Run <code>npm start</code> (or <code>python -m http.server 8080</code>) in the project folder, or open the hosted site.';
  } else if (!window.__CONQUEST_BOOTED__) {
    p.textContent = 'Still loading… if this message stays, check the browser console for errors.';
  }
}, 1500);
