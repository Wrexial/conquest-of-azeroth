// Tiny original WebAudio synthesizer for battle sound effects. No audio assets,
// no dependencies; every call is guarded so headless/unsupported environments
// simply stay silent.

let ctx = null;
let enabled = false;
let ambient = null;

function ensureContext() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    try { ctx = new AC(); } catch { return null; }
  }
  if (ctx.state === 'suspended') {
    try { ctx.resume(); } catch { /* ignore */ }
  }
  return ctx;
}

function startAmbient(c) {
  if (ambient || !c) return;
  try {
    const master = c.createGain();
    master.gain.value = 0.014;
    master.connect(c.destination);
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.6;
    filter.connect(master);
    const notes = [110, 164.81, 220];
    const oscs = notes.map((f, i) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = i === 1 ? 'triangle' : 'sine';
      osc.frequency.value = f;
      g.gain.value = i === 0 ? 0.5 : 0.22;
      osc.connect(g);
      g.connect(filter);
      osc.start();
      return osc;
    });
    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 0.005;
    lfo.connect(lfoGain);
    lfoGain.connect(master.gain);
    lfo.start();
    ambient = { master, filter, oscs, lfo, lfoGain };
  } catch {
    ambient = null;
  }
}

function stopAmbient() {
  if (!ambient) return;
  const a = ambient;
  ambient = null;
  try {
    for (const osc of a.oscs) { osc.stop(); osc.disconnect(); }
    a.lfo.stop(); a.lfo.disconnect();
    a.lfoGain.disconnect(); a.filter.disconnect(); a.master.disconnect();
  } catch { /* ignore */ }
}

export function setSoundEnabled(on) {
  enabled = !!on;
  if (enabled) {
    const c = ensureContext();
    if (c) startAmbient(c);
  } else {
    stopAmbient();
  }
}

export function soundEnabled() {
  return enabled;
}

export function ambientPlaying() {
  return !!ambient;
}

// Browsers may start an AudioContext suspended until the first gesture.
if (typeof window !== 'undefined') {
  const wake = () => {
    if (!enabled) return;
    const c = ensureContext();
    if (c && c.state === 'suspended') {
      try { c.resume(); } catch { /* ignore */ }
    }
    if (c && !ambient) startAmbient(c);
  };
  window.addEventListener('pointerdown', wake, { passive: true });
  window.addEventListener('keydown', wake);
}

function tone(freq, dur, type = 'sine', gain = 0.04, slideTo = null, delay = 0) {
  const c = ensureContext();
  if (!c) return;
  const now = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(gain, now + Math.min(0.015, dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(g);
  g.connect(c.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function noise(dur = 0.12, gain = 0.03, delay = 0) {
  const c = ensureContext();
  if (!c) return;
  const now = c.currentTime + delay;
  const frames = Math.max(1, Math.floor(c.sampleRate * dur));
  const buffer = c.createBuffer(1, frames, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  const g = c.createGain();
  src.buffer = buffer;
  g.gain.setValueAtTime(gain, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(g);
  g.connect(c.destination);
  src.start(now);
  src.stop(now + dur + 0.02);
}

export function playSfx(name) {
  if (!enabled) return;
  const c = ensureContext();
  if (!c) return;
  try {
    switch (name) {
      case 'hit': tone(180, 0.08, 'square', 0.03, 120); break;
      case 'strong': tone(220, 0.13, 'sawtooth', 0.035, 85); break;
      case 'kill': tone(110, 0.24, 'triangle', 0.045, 40); break;
      case 'heal': tone(520, 0.12, 'sine', 0.035, 760); break;
      case 'buff': tone(440, 0.1, 'sine', 0.03, 660); break;
      case 'debuff': tone(300, 0.12, 'triangle', 0.03, 180); break;
      case 'phase': tone(90, 0.38, 'sawtooth', 0.05, 45); tone(140, 0.28, 'square', 0.025, 70, 0.08); break;
      case 'break': noise(0.14, 0.04); tone(90, 0.11, 'square', 0.035, 50); break;
      case 'recruit': tone(520, 0.11, 'sine', 0.035); tone(660, 0.13, 'sine', 0.035, null, 0.11); break;
      case 'revive': tone(392, 0.11, 'sine', 0.035); tone(523, 0.11, 'sine', 0.035, null, 0.11); tone(659, 0.17, 'sine', 0.035, null, 0.22); break;
      case 'victory': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.17, 'triangle', 0.04, null, i * 0.12)); break;
      case 'defeat': [330, 262, 196].forEach((f, i) => tone(f, 0.24, 'triangle', 0.04, null, i * 0.15)); break;
      case 'click': tone(660, 0.04, 'sine', 0.022); break;
      case 'move': tone(350, 0.05, 'sine', 0.022, 430); break;
      case 'skill': tone(300, 0.15, 'sawtooth', 0.03, 620); break;
      default: tone(300, 0.06, 'sine', 0.025); break;
    }
  } catch { /* audio errors should never break gameplay */ }
}
