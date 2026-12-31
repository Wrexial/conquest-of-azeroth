// End-to-end browser smoke test. Drives the real game in headless Chrome via the
// DevTools protocol: map -> warband picker -> battle (playing a full fight with
// real mouse clicks) -> result overlay -> back to the map with saved progress.
//
// Usage: node scripts/smoke.mjs [--keep]
//        SMOKE_URL=https://conquest-of-azeroth.netlify.app node scripts/smoke.mjs   (test a deployed site)
// Screenshots are written to .smoke/ (gitignored). Requires Chrome or Edge.

import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, '.smoke');
const PORT = Number(process.env.SMOKE_PORT) || 8123;
const CDP_PORT = Number(process.env.SMOKE_CDP_PORT) || 9337;
const KEEP = process.argv.includes('--keep');

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/microsoft-edge',
].filter(Boolean);

function findChrome() {
  for (const p of CHROME_CANDIDATES) if (fs.existsSync(p)) return p;
  return null;
}

async function waitFor(fn, timeoutMs, label) {
  const start = Date.now();
  let lastErr;
  while (Date.now() - start < timeoutMs) {
    try {
      const v = await fn();
      if (v) return v;
    } catch (err) { lastErr = err; }
    await sleep(60);
  }
  throw new Error(`Timed out waiting for ${label || fn.toString()}${lastErr ? ` (${lastErr.message})` : ''}`);
}

// ---------------------------------------------------------------------------
// Minimal DevTools protocol client
// ---------------------------------------------------------------------------
class CDP {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 0;
    this.pending = new Map();
    this.onEvent = () => {};
  }
  connect() {
    this.ws = new WebSocket(this.wsUrl);
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
      } else {
        this.onEvent(msg);
      }
    };
    return new Promise((resolve, reject) => {
      this.ws.onopen = () => resolve();
      this.ws.onerror = (e) => reject(new Error(`WebSocket error: ${e.message || 'connect failed'}`));
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) {
      const d = res.exceptionDetails;
      throw new Error(`eval failed: ${d.exception?.description || d.text}`);
    }
    return res.result.value;
  }
  close() { try { this.ws.close(); } catch { /* ignore */ } }
}

// ---------------------------------------------------------------------------
async function main() {
  const chromePath = findChrome();
  if (!chromePath) {
    console.error('No Chrome/Edge found. Set CHROME_PATH to run the smoke test.');
    process.exit(2);
  }
  await fsp.mkdir(SHOTS, { recursive: true });

  const DEPLOYED = process.env.SMOKE_URL ? process.env.SMOKE_URL.replace(/\/$/, '') : null;
  const BASE = DEPLOYED || `http://127.0.0.1:${PORT}`;
  const server = DEPLOYED ? null : spawn(process.execPath, ['server.mjs'], {
    cwd: ROOT, env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore',
  });
  const userDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'conquest-smoke-'));
  const chrome = spawn(chromePath, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
    '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--disable-background-networking', '--disable-sync', '--disable-default-apps',
    '--window-size=1440,1150',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${userDir}`,
    'about:blank',
  ], { stdio: 'ignore' });

  let cdp;
  const errors = [];
  const log = (...a) => console.log(...a);

  try {
    if (!DEPLOYED) await waitFor(async () => (await fetch(`${BASE}/`)).ok, 8000, 'local server');
    const target = await waitFor(async () => {
      const list = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
      return list.find((t) => t.type === 'page');
    }, 15000, 'Chrome DevTools');

    cdp = new CDP(target.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1150, deviceScaleFactor: 1, mobile: false });

    cdp.onEvent = (msg) => {
      if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        errors.push(`EXCEPTION: ${d.exception?.description || d.text}`);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        errors.push(`CONSOLE error: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
      } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
        const e = msg.params.entry;
        // Ignore favicon / 404 noise if any (there should be none).
        errors.push(`LOG error: ${e.text}${e.url ? ` (${e.url})` : ''}`);
      }
    };

    const shot = async (name) => {
      const res = await cdp.send('Page.captureScreenshot', { format: 'png' });
      const file = path.join(SHOTS, `${name}.png`);
      await fsp.writeFile(file, Buffer.from(res.data, 'base64'));
      log(`  screenshot: ${path.relative(ROOT, file)}`);
      return file;
    };

    const clickAt = async (x, y) => {
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    };
    const canvasPoint = (tx, ty) => cdp.eval(`(() => {
      const c = document.querySelector('#board'); if (!c) return null;
      const r = c.getBoundingClientRect();
      const st = window.__conquest && window.__conquest.app && window.__conquest.app.battle;
      const cols = (st && st.w) || 10, rows = (st && st.h) || 9;
      return { x: r.left + ((${tx}) + 0.5) / cols * r.width, y: r.top + ((${ty}) + 0.5) / rows * r.height };
    })()`);
    const clickTile = async (tx, ty) => {
      const p = await canvasPoint(tx, ty);
      if (!p) throw new Error('canvas missing');
      await clickAt(p.x, p.y);
    };
    const hoverTile = async (tx, ty) => {
      const p = await canvasPoint(tx, ty);
      if (!p) throw new Error('canvas missing');
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y });
    };
    const pressEsc = async () => {
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
    };
    const pressKey = async (key, code) => {
      const vk = { ArrowRight: 39, ArrowLeft: 37, ArrowUp: 38, ArrowDown: 40, Enter: 13 }[key] || 0;
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: code || key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: code || key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    };

    // Every medallion on the page must show a loaded portrait (no broken/blank tokens).
    const checkPortraits = async (label, minCount) => {
      await waitFor(() => cdp.eval(`(() => {
        const list = [...document.querySelectorAll('.medallion img')];
        return list.length >= ${minCount} && list.every(i => i.complete);
      })()`), 5000, `portraits on ${label}`);
      const info = await cdp.eval(`(() => {
        const list = [...document.querySelectorAll('.medallion img')];
        return { count: list.length, loaded: list.filter(i => i.naturalWidth > 0).length, broken: list.filter(i => i.naturalWidth === 0).length, other: [...document.images].filter(i => !i.closest('.medallion') && i.complete && i.naturalWidth === 0).length };
      })()`);
      if (info.broken > 0 || info.other > 0 || info.loaded !== info.count || info.count < minCount) {
        throw new Error(`portraits on ${label} look wrong: ${JSON.stringify(info)}`);
      }
      log(`   portraits on ${label}: ${info.loaded}/${info.count} loaded`);
    };

    const snap = () => cdp.eval(`(() => {
      const { app, rules: R } = window.__conquest;
      const st = app.battle, ui = app.ui;
      if (!st || !ui) return { none: true };
      const u = R.activeUnit(st);
      return {
        result: st.result, round: st.round, busy: ui.busy, mode: ui.mode,
        finishing: ui.finishing || ui.resultShown,
        uid: st.activeUid, team: u ? u.team : null, name: u ? u.name : null,
        units: st.units.filter(x => x.alive).map(x => x.uid + ':' + x.hp + '@' + x.x + ',' + x.y).join(' '),
        overlay: !document.querySelector('#result').classList.contains('hidden'),
      };
    })()`);

    // -----------------------------------------------------------------------
    log('1. Town landing (default route)');
    await cdp.send('Page.navigate', { url: `${BASE}/` });
    await waitFor(() => cdp.eval(`!!document.querySelector('.map-realm .town-map .town-node')`), 8000, 'town landing');
    await sleep(600);
    const booted = await cdp.eval(`({ booted: !!window.__CONQUEST_BOOTED__, bootLeft: !!document.querySelector('#boot'), nav: document.querySelectorAll('.top-nav .top-link').length, navLinks: [...document.querySelectorAll('.top-nav .top-link')].map(a => a.dataset.nav).join(','), activeNav: document.querySelector('.top-nav .top-link.active')?.dataset.nav || '', roster: document.querySelectorAll('.roster-strip .roster-card').length, manifest: !!document.querySelector('link[rel="manifest"]'), skip: !!document.querySelector('.skip-link'), version: document.querySelector('#app-version')?.textContent || '', debugVersion: window.__conquest?.version || '', townNodes: document.querySelectorAll('.map-realm .town-map .town-node').length, townLinks: document.querySelectorAll('.map-realm .town-map a.town-node').length, townButtons: document.querySelectorAll('.map-realm .town-map button.town-node').length, missionKicker: document.querySelector('.map-realm .town-node-primary .town-node-kicker')?.innerText || '', missionTitle: document.querySelector('.map-realm .town-node-primary b')?.innerText || '', missionCta: document.querySelector('.map-realm .town-node-primary em')?.innerText || '', missionHref: document.querySelector('.map-realm .town-node-primary')?.getAttribute('href') || '', panel: !!document.querySelector('.map-realm .town-panel'), upgrades: document.querySelectorAll('.map-realm [data-upgrade]').length, selects: document.querySelectorAll('.map-realm [data-realm-facility]').length, links: [...document.querySelectorAll('.map-realm .town-map a.town-node')].map(a => a.getAttribute('href')), welcome: document.querySelector('.map-realm .town-welcome')?.innerText || '', progressNow: document.querySelector('.map-realm .town-progress')?.getAttribute('aria-valuenow') || '', missionSteps: document.querySelectorAll('.map-realm .mission-steps i').length, stepNow: document.querySelectorAll('.map-realm .mission-steps i.now').length, stepDone: document.querySelectorAll('.map-realm .mission-steps i.done').length, tour: !!document.querySelector('.town-tour'), tourStep: document.querySelector('.town-tour .kicker')?.innerText || '', tourTarget: document.querySelector('.town-node.tour-target')?.className || '', newHere: document.querySelector('.town-realm-link')?.getAttribute('href') || document.querySelector('.town-help-link')?.getAttribute('href') || '', startRibbon: document.querySelector('.town-node-flag')?.innerText || '', badges: document.querySelectorAll('.town-badge').length })`);
    log('  ', JSON.stringify(booted));
    if (!booted.booted || booted.bootLeft || booted.nav !== 2 || booted.navLinks !== 'town,help' || booted.activeNav !== 'town' || booted.roster !== 0 || !booted.manifest || !booted.skip || !/^v0\.\d+$/.test(booted.version) || booted.debugVersion !== booted.version.replace(/^v/, '') || booted.townNodes !== 14 || booted.townLinks !== 10 || booted.townButtons !== 4 || !/current mission/i.test(booted.missionKicker) || !/Act 1 · The Molten Core/i.test(booted.missionTitle) || !/Skirmish 1/i.test(booted.missionCta) || booted.missionHref !== '#/squad/molten-core-1' || booted.panel || booted.upgrades !== 0 || booted.selects !== 0 || !booted.links.includes('#/challenges') || !booted.links.includes('#/warband') || !booted.links.includes('#/training') || !booted.links.includes('#/champions') || !booted.links.includes('#/bazaar') || !booted.links.includes('#/farmstead') || booted.links.includes('#/market') || !booted.links.includes('#/codex') || !booted.links.includes('#/chronicle') || !booted.links.includes('#/medals') || !/0 of 28 acts cleared/i.test(booted.welcome) || !/3 of 47 bosses bound/i.test(booted.welcome) || booted.progressNow !== '0' || booted.missionSteps !== 3 || booted.stepNow !== 1 || booted.stepDone !== 0 || !booted.tour || !/step 1 of 3/i.test(booted.tourStep) || !/town-node-primary/.test(booted.tourTarget) || booted.newHere !== '#/help' || !/start here/i.test(booted.startRibbon) || booted.badges !== 0) {
      throw new Error(`Town landing looks wrong: ${JSON.stringify(booted)}`);
    }
    log('   version badge: ' + booted.version);
    log('   landing: Town map first, central mission = ' + booted.missionTitle + ' · ' + booted.missionCta);
    await shot('01-town-landing');

    // Onboarding tour: 3 coach steps, then persisted as seen.
    await cdp.eval(`document.querySelector('[data-tour-next]').click()`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.town-tour') && /step 2 of 3/i.test(document.querySelector('.town-tour .kicker')?.innerText || '')`), 2000, 'tour step 2');
    const tour2 = await cdp.eval(`({ target: document.querySelector('.town-node.tour-target')?.className || '', dots: document.querySelectorAll('.town-tour-dot.on').length })`);
    if (!/town-node-forge/.test(tour2.target) || tour2.dots !== 1) throw new Error(`tour step 2 wrong: ${JSON.stringify(tour2)}`);
    await cdp.eval(`document.querySelector('[data-tour-next]').click()`);
    await waitFor(() => cdp.eval(`/step 3 of 3/i.test(document.querySelector('.town-tour .kicker')?.innerText || '')`), 2000, 'tour step 3');
    const tour3 = await cdp.eval(`document.querySelector('.town-node.tour-target')?.className || ''`);
    if (!/town-node-bazaar/.test(tour3)) throw new Error(`tour step 3 target wrong: ${tour3}`);
    await cdp.eval(`document.querySelector('[data-tour-next]').click()`);
    await waitFor(() => cdp.eval(`!document.querySelector('.town-tour')`), 2000, 'tour dismissed');
    const tourDone = await cdp.eval(`({ seen: JSON.parse(localStorage.getItem('conquest-of-azeroth.save.v1') || '{}').townTourSeen, target: document.querySelectorAll('.town-node.tour-target').length })`);
    if (tourDone.seen !== true || tourDone.target !== 0) throw new Error(`tour completion wrong: ${JSON.stringify(tourDone)}`);
    log('   onboarding tour: 3 steps spotlight War Table -> Forge -> Bazaar, then dismissed (saved)');

    log('1a. Campaign map');
    await cdp.eval(`document.querySelector('.map-realm .town-hint-link[href="#/map"]').click()`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.map-campaign .stage-grid')`), 5000, 'campaign map');
    await sleep(300);
    const bootedMap = await cdp.eval(`({ cards: document.querySelectorAll('.stage-card').length, locked: document.querySelectorAll('.stage-card.locked').length, sealed: document.querySelectorAll('.stage-card.sealed').length, sealedBosses: document.querySelectorAll('.stage-card.sealed .stage-boss').length, sealedPills: document.querySelectorAll('.stage-card.sealed .pf-pill').length, sealedFacts: document.querySelectorAll('.stage-card.sealed .stage-facts').length, unlocked: document.querySelectorAll('.stage-card:not(.locked)').length, activeNav: document.querySelector('.top-nav .top-link.active')?.dataset.nav || '', townBack: !!document.querySelector('.map-campaign .map-hero-actions a[href="#/town"]'), glance: !!document.querySelector('.map-glance'), books: document.querySelectorAll('.act-book').length, filters: document.querySelectorAll('[data-campaign-filter]').length, bookOrder: [...document.querySelectorAll('.act-book')].map(b => b.dataset.book).join(','), text: [...document.querySelectorAll('.stage-card.sealed')].map(e => e.innerText).join(' | ') })`);
    if (bootedMap.cards !== 28 || bootedMap.locked !== 27 || bootedMap.sealed !== 27 || bootedMap.unlocked !== 1 || bootedMap.sealedBosses !== 0 || bootedMap.sealedPills !== 0 || bootedMap.sealedFacts !== 0 || /Ragnaros|Icecrown|Lich King|Nefarian/.test(bootedMap.text) || bootedMap.activeNav !== '' || !bootedMap.townBack || bootedMap.glance || bootedMap.books !== 3 || bootedMap.filters !== 4 || bootedMap.bookOrder !== 'book-1,book-2,book-3') throw new Error(`Campaign map looks wrong: ${JSON.stringify(bootedMap)}`);
    await checkPortraits('map', 1); // only the single unlocked act reveals its boss portrait
    const objLabels = await cdp.eval(`[...document.querySelectorAll('.stage-card:not(.sealed) .stage-facts span:first-child')].map(e => e.innerText.trim())`);
    if (objLabels.length !== 1 || !/Rout|Defeat/i.test(objLabels[0])) {
      throw new Error(`campaign map should only reveal the unlocked act objective: ${JSON.stringify(objLabels)}`);
    }
    const stageText = await cdp.eval(`[...document.querySelectorAll('.stage-card:not(.sealed)')].map(e => e.innerText).join(' | ')`);
    if (!/10×9/.test(stageText)) throw new Error('unlocked act card should advertise its map size');
    const pfTitles = await cdp.eval(`[...document.querySelectorAll('.stage-card:not(.sealed) .pf-pill:not(.boss)')].map(e => e.getAttribute('title') || '').join(' | ')`);
    if (pfTitles.split(' | ').filter(Boolean).length < 2) throw new Error(`unlocked act prefight pills should advertise their fights: ${pfTitles.slice(0, 220)}`);
    log('   campaign seals: 27 locked acts show ??? placeholders with no boss, skirmishes, objectives or rewards leaked');
    // Campaign filters: Cleared (empty), Current, element Fire (4 acts), then All.
    await cdp.eval(`document.querySelector('[data-campaign-filter="cleared"]').click()`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.campaign-empty')`), 2000, 'cleared filter empty');
    const emptyFilter = await cdp.eval(`({ cards: document.querySelectorAll('.stage-card').length, msg: document.querySelector('.campaign-empty')?.innerText || '' })`);
    if (emptyFilter.cards !== 0 || !/No acts match/i.test(emptyFilter.msg)) throw new Error(`cleared filter wrong: ${JSON.stringify(emptyFilter)}`);
    await cdp.eval(`document.querySelector('[data-campaign-filter="current"]').click()`);
    await waitFor(() => cdp.eval(`document.querySelectorAll('.stage-card').length === 1`), 2000, 'current filter');
    await cdp.eval(`document.querySelector('[data-campaign-filter="all"]').click()`);
    await waitFor(() => cdp.eval(`document.querySelectorAll('.stage-card').length === 28`), 2000, 'all filter');
    await cdp.eval(`(() => { const sel = document.querySelector('#campaign-element'); sel.value = 'fire'; sel.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await waitFor(() => cdp.eval(`document.querySelectorAll('.stage-card').length === 1`), 2000, 'fire element filter');
    await cdp.eval(`(() => { const sel = document.querySelector('#campaign-element'); sel.value = 'all'; sel.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await waitFor(() => cdp.eval(`document.querySelectorAll('.stage-card').length === 28`), 2000, 'element filter reset');
    log('   campaign: Books I/II/III grouping + All/Current/Cleared/Locked + host-element filters work');
    // Difficulty toggle: Heroic persists to the save (then switch back to Normal for the run).
    await cdp.eval(`document.querySelector('[data-diff="heroic"]').click()`);
    await sleep(120);
    const diffHero = await cdp.eval(`({ saved: JSON.parse(localStorage.getItem('conquest-of-azeroth.save.v1') || '{}').difficulty, pressed: document.querySelector('[data-diff="heroic"]')?.getAttribute('aria-pressed') })`);
    if (diffHero.saved !== 'heroic' || diffHero.pressed !== 'true') throw new Error(`difficulty toggle failed: ${JSON.stringify(diffHero)}`);
    await cdp.eval(`document.querySelector('[data-diff="normal"]').click()`);
    await sleep(120);
    const diffNorm = await cdp.eval(`JSON.parse(localStorage.getItem('conquest-of-azeroth.save.v1') || '{}').difficulty`);
    if (diffNorm !== 'normal') throw new Error(`difficulty did not return to normal: ${diffNorm}`);
    log('   difficulty toggle: normal -> heroic -> normal (persisted)');
    await shot('01-map');
    await cdp.eval(`document.querySelector('.map-campaign .map-hero-actions a[href="#/town"]').click()`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.map-realm .town-map .town-node')`), 3000, 'town from campaign');
    log('   campaign: clean act grid (no challenge shortcuts) + ← Town button returns to the map');
    await cdp.eval(`location.hash = '#/map'`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.map-campaign .stage-grid')`), 3000, 'campaign after back-check');
    await sleep(160);

    // Tabs split the map into focused views: Warband, Training, Champions, Challenges, Town.
    log('1b. Warband / Training Grounds / Champions Hall');
    await cdp.eval(`location.hash = '#/warband'`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.map-warband .roster-strip .roster-card')`), 3000, 'warband tab');
    await sleep(200);
    const warbandUi = await cdp.eval(`({ cards: document.querySelectorAll('.map-warband .roster-strip .roster-card').length, stages: document.querySelectorAll('.map-warband .stage-card').length, train: document.querySelectorAll('.map-warband [data-train]').length, rest: document.querySelectorAll('.map-warband [data-rest]').length, champs: document.querySelectorAll('.map-warband .champ-rank-row').length, links: [...document.querySelectorAll('.map-warband .hub-link-card')].map(a => a.getAttribute('href')), title: document.querySelector('.map-warband h1')?.innerText || '' })`);
    if (warbandUi.cards !== 3 || warbandUi.stages !== 0 || warbandUi.train !== 0 || warbandUi.rest !== 0 || warbandUi.champs !== 0 || warbandUi.title !== 'Your warband' || !warbandUi.links.includes('#/training') || !warbandUi.links.includes('#/champions')) throw new Error(`warband tab wrong on fresh map: ${JSON.stringify(warbandUi)}`);
    await checkPortraits('warband', 3);
    await shot('01b-warband');
    await cdp.eval(`document.querySelector('.map-warband .hub-link-card[href="#/training"]').click()`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.training-page .locked-system-card')`), 3000, 'locked training grounds page');
    await sleep(160);
    const trainingUi = await cdp.eval(`({ title: document.querySelector('.training-page h1')?.innerText || '', train: document.querySelectorAll('.training-page [data-train]').length, rest: document.querySelectorAll('.training-page [data-rest]').length, champs: document.querySelectorAll('.training-page .champ-rank-row').length, lock: document.querySelector('.training-page .locked-system-card h2')?.innerText || '', back: document.querySelector('.training-page .page-head a')?.getAttribute('href') || '' })`);
    if (trainingUi.title !== 'Training Grounds' || trainingUi.train !== 0 || trainingUi.rest !== 0 || trainingUi.champs !== 0 || !/Icecrown Citadel/.test(trainingUi.lock) || trainingUi.back !== '#/town') throw new Error(`locked training page wrong: ${JSON.stringify(trainingUi)}`);
    await cdp.eval(`location.hash = '#/champions'`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.champions-page .locked-system-card')`), 3000, 'locked champions hall page');
    await sleep(160);
    const champsUi = await cdp.eval(`({ title: document.querySelector('.champions-page h1')?.innerText || '', train: document.querySelectorAll('.champions-page [data-train]').length, champs: document.querySelectorAll('.champions-page .champ-rank-row').length, lock: document.querySelector('.champions-page .locked-system-card h2')?.innerText || '', back: document.querySelector('.champions-page .page-head a')?.getAttribute('href') || '' })`);
    if (champsUi.title !== 'Champions Hall' || champsUi.train !== 0 || champsUi.champs !== 0 || !/Icecrown Citadel/.test(champsUi.lock) || champsUi.back !== '#/town') throw new Error(`locked champions page wrong: ${JSON.stringify(champsUi)}`);
    log('   warband: 3 roster cards + 2 shortcuts; Training Grounds and Champions Hall show locked pages until Act 2 (Icecrown Citadel)');

    log('1c. Challenges tab (sub-tabs: Daily / Bounties / Side trials / Endless / World Boss)');
    await cdp.eval(`location.hash = '#/challenges'`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.map-challenges .daily-banner')`), 3000, 'challenges tab');
    await sleep(200);
    const tabsInfo = await cdp.eval(`({ tabs: document.querySelectorAll('.challenge-tabs .map-tab').length, active: document.querySelector('.challenge-tabs .map-tab.active')?.innerText || '', daily: !!document.querySelector('.map-challenges .daily-banner') })`);
    if (tabsInfo.tabs !== 5 || !/daily/i.test(tabsInfo.active) || !tabsInfo.daily) {
      throw new Error(`challenges sub-tabs wrong: ${JSON.stringify(tabsInfo)}`);
    }
    const dailyInfo = await cdp.eval(`({ banner: !!document.querySelector('.map-challenges .daily-banner'), units: document.querySelectorAll('.map-challenges .daily-banner:not(.weekly-banner):not(.draft-banner) .daily-unit').length, btn: !!document.querySelector('.map-challenges [data-daily]'), title: document.querySelector('.map-challenges .daily-banner h3')?.innerText || '', stages: document.querySelectorAll('.map-challenges .stage-card').length, trials: document.querySelectorAll('.map-challenges .trial-card').length })`);
    if (!dailyInfo.banner || dailyInfo.units !== 4 || !dailyInfo.btn || !dailyInfo.title || dailyInfo.stages !== 0 || dailyInfo.trials !== 0) {
      throw new Error(`daily trial banner wrong: ${JSON.stringify(dailyInfo)}`);
    }
    log('   daily trial: ' + dailyInfo.title.replace(/\s+/g, ' ').slice(0, 60));
    await shot('01c-challenges-daily');

    await cdp.eval(`document.querySelector('.challenge-tabs a[href="#/challenges/trials"]').click()`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.map-challenges .trial-card')`), 3000, 'side trials sub-tab');
    await sleep(150);
    const trialsInfo = await cdp.eval(`({ cards: document.querySelectorAll('.map-challenges .trial-card').length, locked: document.querySelectorAll('.map-challenges .trial-card.locked').length, daily: !!document.querySelector('.map-challenges .daily-banner') })`);
    if (trialsInfo.cards !== 8 || trialsInfo.locked !== 8 || trialsInfo.daily) throw new Error(`side trials panel wrong on fresh map: ${JSON.stringify(trialsInfo)}`);
    log('   side trials: 8 cards shown, all locked on a fresh save');
    await shot('01c-challenges-trials');

    await cdp.eval(`document.querySelector('.challenge-tabs a[href="#/challenges/endless"]').click()`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.map-challenges .gauntlet-banner')`), 3000, 'endless sub-tab');
    await sleep(150);
    const gauntletInfo = await cdp.eval(`({ banner: !!document.querySelector('.map-challenges .gauntlet-banner'), text: document.querySelector('.map-challenges .gauntlet-banner')?.innerText || '', bossrush: !!document.querySelector('.map-challenges .bossrush-banner'), trials: document.querySelectorAll('.map-challenges .trial-card').length })`);
    if (!gauntletInfo.banner || !/endless gauntlet/i.test(gauntletInfo.text) || !/Black Temple/i.test(gauntletInfo.text) || !gauntletInfo.bossrush || gauntletInfo.trials !== 0) {
      throw new Error(`gauntlet banner wrong on fresh map: ${JSON.stringify(gauntletInfo)}`);
    }
    log('   endless gauntlet: banner shown, locked until Black Temple');
    const brInfo = await cdp.eval(`({ banner: !!document.querySelector('.map-challenges .bossrush-banner'), text: document.querySelector('.map-challenges .bossrush-banner')?.innerText || '' })`);
    if (!brInfo.banner || !/boss rush/i.test(brInfo.text) || !/Dragon Soul/i.test(brInfo.text)) {
      throw new Error(`boss rush banner wrong on fresh map: ${JSON.stringify(brInfo)}`);
    }
    log('   boss rush: banner shown, locked until Dragon Soul');
    await shot('01c-challenges-endless');

    await cdp.eval(`document.querySelector('.challenge-tabs a[href="#/challenges/worldboss"]').click()`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.map-challenges .worldboss-banner')`), 3000, 'world boss sub-tab');
    await sleep(150);
    const wbInfo = await cdp.eval(`({ banner: !!document.querySelector('.map-challenges .worldboss-banner'), banners: document.querySelectorAll('.map-challenges .worldboss-banner').length, text: document.querySelector('.map-challenges .worldboss-banner')?.innerText || '', link: !!document.querySelector('.map-challenges .worldboss-banner a'), links: document.querySelectorAll('.map-challenges .worldboss-banner a').length, gauntlet: !!document.querySelector('.map-challenges .gauntlet-banner') })`);
    if (!wbInfo.banner || wbInfo.banners !== 3 || !/world boss/i.test(wbInfo.text) || !/Fel Reaver/i.test(wbInfo.text) || !/Emerald Nightmare/i.test(wbInfo.text) || wbInfo.link || wbInfo.links !== 0 || wbInfo.gauntlet) {
      throw new Error(`world boss banners wrong on fresh map: ${JSON.stringify(wbInfo)}`);
    }
    log('   world boss: 3 solo duel banners shown, all locked on a fresh save (Fel Reaver at Emerald Nightmare)');
    await shot('01c-challenges-worldboss');
    await cdp.eval(`document.querySelector('.challenge-tabs a[href="#/challenges/bounties"]').click()`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.bounty-board')`), 3000, 'bounty board sub-tab');
    await sleep(150);
    const freshBounties = await cdp.eval(`({ locked: !!document.querySelector('.bounty-board .locked-banner'), text: document.querySelector('.bounty-board')?.innerText || '', cards: document.querySelectorAll('.bounty-card').length })`);
    if (!freshBounties.locked || !/Icecrown Citadel/.test(freshBounties.text) || freshBounties.cards !== 0) {
      throw new Error(`fresh bounty board should be locked until Icecrown: ${JSON.stringify(freshBounties)}`);
    }
    log('   bounty board: locked on a fresh save until Act 2 (Icecrown Citadel)');

    log('1d. Town tab (map-first hub)');
    await cdp.eval(`document.querySelector('.top-nav a[href="#/town"]').click()`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.map-realm .town-map .town-node')`), 3000, 'town tab');
    await sleep(200);
    const bld = await cdp.eval(`({ hint: !!document.querySelector('.map-realm .town-panel-hint'), panel: !!document.querySelector('.map-realm .town-panel'), tour: !!document.querySelector('.town-tour'), upgrades: document.querySelectorAll('.map-realm [data-upgrade]').length, selects: document.querySelectorAll('.map-realm [data-realm-facility]').length, renown: document.querySelector('.map-realm .renown-tag')?.innerText || '', townNodes: document.querySelectorAll('.map-realm .town-map .town-node').length, townLinks: document.querySelectorAll('.map-realm .town-map a.town-node').length, townButtons: document.querySelectorAll('.map-realm .town-map button.town-node').length, townTitle: document.querySelector('.map-realm h1')?.innerText || '', viewToggle: document.querySelectorAll('.town-view-toggle [data-town-view]').length })`);
    if (!bld.hint || bld.panel || bld.tour || bld.upgrades !== 0 || bld.selects !== 0 || !/Renown 0/.test(bld.renown) || bld.townNodes !== 14 || bld.townLinks !== 10 || bld.townButtons !== 4 || bld.townTitle !== 'Town' || bld.viewToggle !== 2) {
      throw new Error(`town tab wrong on fresh map: ${JSON.stringify(bld)}`);
    }
    await cdp.eval(`document.querySelector('.map-realm [data-town-view="list"]').click()`);
    await sleep(100);
    const listView = await cdp.eval(`({ list: !!document.querySelector('.map-realm .town-map.town-view-list'), nodes: document.querySelectorAll('.map-realm .town-node').length })`);
    if (!listView.list || listView.nodes !== 14) throw new Error(`town list view toggle failed: ${JSON.stringify(listView)}`);
    await cdp.eval(`document.querySelector('.map-realm [data-town-view="map"]').click()`);
    await sleep(100);
    await cdp.eval(`document.querySelector('.map-realm [data-town-focus="forge"]').click()`);
    await sleep(160);
    const townFocus = await cdp.eval(`({ panel: document.querySelector('.map-realm .town-panel')?.dataset.townPanel || '', buttons: document.querySelectorAll('.map-realm [data-upgrade]').length, lock: document.querySelector('.map-realm .town-panel .system-lock')?.innerText || '', lockedNodes: document.querySelectorAll('.map-realm .town-node-locked').length, selected: document.querySelector('.map-realm .town-node.selected')?.dataset.townFocus || '' })`);
    if (townFocus.panel !== 'forge' || townFocus.buttons !== 0 || !/Molten Core/.test(townFocus.lock) || townFocus.lockedNodes < 7 || townFocus.selected !== 'forge') throw new Error(`town Forge panel failed: ${JSON.stringify(townFocus)}`);
    await shot('01d-realm');
    await cdp.eval(`document.querySelector('.map-realm [data-town-close]').click()`);
    await sleep(100);
    const townClosed = await cdp.eval(`({ hint: !!document.querySelector('.map-realm .town-panel-hint'), panel: !!document.querySelector('.map-realm .town-panel') })`);
    if (!townClosed.hint || townClosed.panel) throw new Error(`town panel close failed: ${JSON.stringify(townClosed)}`);
    log('   town: map-first hub (14 buildings), locked systems show their required act, Forge panel shows lock notice, close returns to map');

    // Back to the campaign tab for the remaining modal checks.
    await cdp.eval(`location.hash = '#/map'`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.map-campaign .stage-grid')`), 3000, 'campaign tab');
    await sleep(180);

    // Navbar pages: Help, Codex, Chronicle, Medals.
    log('2. Help page');
    await cdp.eval(`document.querySelector('.top-nav a[href="#/help"]').click()`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.help-page')`), 3000, 'help page');
    await sleep(250);
    await shot('02-help-page');
    // Save export: the page can fill the textarea with the current save text.
    await cdp.eval(`document.querySelector('#help-export').click()`);
    await sleep(100);
    const exported = await cdp.eval(`document.querySelector('#save-io-text')?.value || ''`);
    if (!exported.includes('"roster"') || !exported.includes('"difficulty"')) throw new Error(`save export did not fill textarea: ${exported.slice(0, 80)}`);
    log('   save export: textarea filled with save JSON');
    const slotsUi = await cdp.eval(`({ count: document.querySelectorAll('[data-slot]').length, active: document.querySelector('[data-slot][aria-pressed="true"]')?.dataset.slot || null, labels: [...document.querySelectorAll('[data-slot]')].map(b => b.innerText.replace(/\s+/g, ' ').trim()) })`);
    if (slotsUi.count !== 3 || slotsUi.active !== '0') throw new Error(`save slot UI wrong: ${JSON.stringify(slotsUi)}`);
    log('   save slots: ' + slotsUi.labels.join(' | '));
    if (await cdp.eval(`!!document.querySelector('.modal.open')`)) throw new Error('help page should not open a modal');

    // Boss Codex page (Library).
    log('2b. Boss codex');
    await cdp.eval(`location.hash = '#/codex'`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.codex-page')`), 3000, 'codex page');
    await sleep(250);
    const codex = await cdp.eval(`({ cards: document.querySelectorAll('.codex-card').length, owned: document.querySelectorAll('.codex-card.owned').length, secret: document.querySelectorAll('.codex-card.secret').length, secretSkills: document.querySelectorAll('.codex-card.secret .codex-skill').length, leaks: /Ragnaros|Nefarian|Oondasta/.test([...document.querySelectorAll('.codex-card.secret')].map(c => c.innerText).join(' ')), title: document.querySelector('.codex-page h1')?.textContent || '', active: document.querySelector('.top-nav .top-link.active')?.dataset.nav || '' })`);
    if (codex.cards !== 70 || codex.owned !== 3 || codex.secret !== 67 || codex.secretSkills !== 0 || codex.leaks || codex.title !== 'Boss Codex' || codex.active !== '') {
      throw new Error(`codex looks wrong: ${JSON.stringify(codex)}`);
    }
    await checkPortraits('codex', 3);
    await shot('02b-codex');
    log('   codex: 70 entries, 3 bound, 67 sealed (names/skills hidden until unlocked)');

    // Chronicle page (Chronicler).
    log('2c. Chronicle');
    await cdp.eval(`location.hash = '#/chronicle'`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.chronicle-page')`), 3000, 'chronicle page');
    await sleep(250);
    const chron = await cdp.eval(`({ cards: document.querySelectorAll('.chapter-card').length, locked: document.querySelectorAll('.chapter-card.locked').length, sealed: document.querySelectorAll('.chapter-card.sealed').length, lines: document.querySelectorAll('.chapter-card .story-line').length, leaks: /Icecrown Citadel|Black Temple|Naxxramas/.test(document.querySelector('.chronicle-page')?.innerText || ''), title: document.querySelector('.chronicle-page h1')?.textContent || '' })`);
    if (chron.cards !== 28 || chron.locked !== 27 || chron.sealed !== 27 || chron.lines < 3 || chron.leaks || !/Chronicle/.test(chron.title)) {
      throw new Error(`chronicle looks wrong: ${JSON.stringify(chron)}`);
    }
    await checkPortraits('chronicle', 1);
    await shot('02c-chronicle');
    log('   chronicle: 28 chapters, chapter 1 open; 27 sealed with no titles or story leaked');

    // Medals page via Town map Hall of Medals node.
    log('2d. Medals');
    await cdp.eval(`location.hash = '#/town'`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.map-realm .town-node-medals')`), 3000, 'town for medals');
    const medalLabel = await cdp.eval(`document.querySelector('.map-realm .town-node-medals em')?.innerText || ''`);
    if (!/0 \/ 27/.test(medalLabel)) throw new Error(`Town Hall of Medals count wrong on fresh save: ${medalLabel}`);
    await cdp.eval(`location.hash = '#/medals'`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.medals-page')`), 3000, 'medals page');
    await sleep(220);
    const medalsInfo = await cdp.eval(`({ cards: document.querySelectorAll('.medal-card').length, earned: document.querySelectorAll('.medal-card.earned').length, title: document.querySelector('.medals-page h1')?.textContent || '', lede: document.querySelector('.medals-page .lede')?.innerText || '' })`);
    if (medalsInfo.cards !== 27 || medalsInfo.earned !== 0 || medalsInfo.title !== 'Medals' || !/0 of 27 earned/.test(medalsInfo.lede)) {
      throw new Error(`medals page wrong: ${JSON.stringify(medalsInfo)}`);
    }
    await shot('02d-medals');
    log('   medals: 27 cards, 0 earned on a fresh save (Town node shows 0 / 27)');
    await cdp.eval(`location.hash = '#/map'`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.map-campaign .stage-grid')`), 3000, 'campaign before picker');
    await sleep(160);

    // -----------------------------------------------------------------------
    log('3. Warband picker');
    await cdp.eval(`document.querySelector('.stage-card .btn.primary').click()`);
    await waitFor(() => cdp.eval(`!!document.querySelector('#begin-btn')`), 4000, 'squad screen');
    await sleep(400);
    const squadInfo = await cdp.eval(`({ picked: document.querySelectorAll('.roster-card.pick.selected').length, cards: document.querySelectorAll('.roster-card.pick').length, warband: document.querySelectorAll('#warband-list li').length, btn: !document.querySelector('#begin-btn').disabled, storyLines: document.querySelectorAll('.story-box .story-line').length })`);
    log('  ', JSON.stringify(squadInfo));
    if (squadInfo.cards !== 3 || squadInfo.picked !== 3 || squadInfo.warband !== 3 || !squadInfo.btn || squadInfo.storyLines < 3) {
      throw new Error(`Squad screen looks wrong: ${JSON.stringify(squadInfo)}`);
    }
    await checkPortraits('warband picker', 6); // 3 roster cards + 3 enemy-list rows
    await shot('03-squad');

    // Toggle a card off and on to prove the picker works.
    await cdp.eval(`document.querySelector('.roster-card.pick[data-boss="alakir"]').click()`);
    await sleep(100);
    const afterToggle = await cdp.eval(`({ picked: document.querySelectorAll('.roster-card.pick.selected').length, warband: document.querySelectorAll('#warband-list li').length })`);
    if (afterToggle.picked !== 2 || afterToggle.warband !== 2) throw new Error(`Picker toggle failed: ${JSON.stringify(afterToggle)}`);
    await cdp.eval(`document.querySelector('.roster-card.pick[data-boss="alakir"]').click()`);
    await sleep(100);
    const afterToggle2 = await cdp.eval(`({ picked: document.querySelectorAll('.roster-card.pick.selected').length, warband: document.querySelectorAll('#warband-list li').length })`);
    if (afterToggle2.picked !== 3) throw new Error(`Picker re-add failed: ${JSON.stringify(afterToggle2)}`);

    // -----------------------------------------------------------------------
    let battleNo = 0;
    let finalResult = null;
    // Act 1 now has two pre-fight skirmishes before the Ragnaros battle.
    const actBattles = ['molten-core-1', 'molten-core-2', 'molten-core'];
    for (let bi = 0; bi < actBattles.length; bi++) {
      let battleWon = false;
      for (let attempt = 0; attempt < 3 && !battleWon; attempt++) {
        battleNo += 1;
        log(`4.${bi + 1} Battle attempt ${battleNo} (${actBattles[bi]})`);
        await cdp.eval(`document.querySelector('#begin-btn').click()`);
        await waitFor(() => cdp.eval(`!!document.querySelector('#board')`), 4000, 'battle screen');
        const helpOpen = await cdp.eval(`!!document.querySelector('.modal.open')`);
        if (helpOpen) {
          await sleep(250);
          await shot('04-battle-help');
          await cdp.eval(`document.querySelector('[data-close-modal]').click()`);
        }
        await waitFor(() => cdp.eval(`(() => { const { app } = window.__conquest; return !!(app.battle && app.ui && app.battle.activeUid && (app.ui.busy === false || app.battle.result)); })()`), 8000, 'first turn');
        await sleep(350);
        if (battleNo === 1) {
          await checkPortraits('battle sidebar', 5);
          await shot('05-battle-start');
          // Desktop combat layout: 1440x1150 should already use the balanced 2-column sidebar.
          const fit1440 = await cdp.eval(`(() => { const side = document.querySelector('.battle-side'); const act = document.querySelector('.action-bar').getBoundingClientRect(); const sr = side.getBoundingClientRect(); const rect = (id) => document.getElementById(id).getBoundingClientRect(); const a = rect('active-card'), l = rect('log-card'), q = rect('queue-card'), i = rect('inspect-card'); return { innerH: window.innerHeight, scrollH: document.documentElement.scrollHeight, sideCols: getComputedStyle(side).gridTemplateColumns.split(' ').filter(Boolean).length, sideBottom: Math.round(sr.bottom), actionBottom: Math.round(act.bottom), sideFits: side.scrollHeight <= side.clientHeight + 2, logUnderActive: Math.abs(l.left - a.left) < 2 && l.top > a.top, inspectBesideActive: Math.abs(i.top - a.top) < 4 && i.left > a.left, queueUnderInspect: Math.abs(i.left - q.left) < 2 && q.top > i.top }; })()`);
          if (fit1440.sideCols !== 2 || !fit1440.sideFits || fit1440.scrollH > fit1440.innerH + 2 || Math.abs(fit1440.sideBottom - fit1440.actionBottom) > 6 || !fit1440.logUnderActive || !fit1440.inspectBesideActive || !fit1440.queueUnderInspect) {
            throw new Error(`1440 desktop combat layout unbalanced: ${JSON.stringify(fit1440)}`);
          }
          log(`   1440x1150 combat: inspecting beside active card, log under active, turn order under inspecting; sidebar aligned (${fit1440.sideBottom}/${fit1440.actionBottom}px)`);
          const gutters = await cdp.eval(`(() => { const side = document.querySelector('.battle-side'); const ib = document.querySelector('#inspect-card .inspect-body'); const ll = document.querySelector('#log-card .log-list'); return { root: getComputedStyle(document.documentElement).scrollbarGutter, side: getComputedStyle(side).scrollbarGutter, inspect: getComputedStyle(ib).scrollbarGutter, log: getComputedStyle(ll).scrollbarGutter }; })()`);
          if (!/stable/.test(gutters.root) || !/stable/.test(gutters.side) || !/stable/.test(gutters.inspect) || !/stable/.test(gutters.log)) {
            throw new Error(`battle layout needs stable scrollbar gutters: ${JSON.stringify(gutters)}`);
          }
          log(`   scrollbar stability: stable gutters on root (${gutters.root}), sidebar (${gutters.side}), inspector (${gutters.inspect}) and log (${gutters.log})`);
          // Widescreen combat layout: 1920x1080 should fit without page scroll or a tall sidebar.
          await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
          await sleep(220);
          const wide = await cdp.eval(`(() => { const side = document.querySelector('.battle-side'); const act = document.querySelector('.action-bar').getBoundingClientRect(); const board = document.querySelector('.board-col').getBoundingClientRect(); const foot = document.querySelector('.foot'); return { scrollH: document.documentElement.scrollHeight, innerH: window.innerHeight, actionBottom: Math.round(act.bottom), boardBottom: Math.round(board.bottom), sideCols: getComputedStyle(side).gridTemplateColumns.split(' ').filter(Boolean).length, sideFits: side.scrollHeight <= side.clientHeight + 2, footHidden: !foot || getComputedStyle(foot).display === 'none', bodyClass: document.body.classList.contains('in-battle') }; })()`);
          if (!wide.bodyClass || !wide.footHidden || wide.sideCols !== 2 || !wide.sideFits || wide.scrollH > wide.innerH + 2 || wide.actionBottom > wide.innerH || Math.abs(wide.sideBottom - wide.actionBottom) > 6) {
            throw new Error(`1920x1080 combat layout does not fit: ${JSON.stringify(wide)}`);
          }
          log(`   1920x1080 combat: fits viewport (${wide.scrollH}/${wide.innerH}px), 2-column sidebar, action bar bottom ${wide.actionBottom}px`);
          await shot('05b-battle-1920');
          await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1150, deviceScaleFactor: 1, mobile: false });
          await sleep(180);
          // Speed toggle: flips to 2.5x and is remembered in the save.
          const speedBefore = await cdp.eval(`document.querySelector('#speed-btn')?.textContent`);
          await cdp.eval(`document.querySelector('#speed-btn').click()`);
          await sleep(80);
          const speed = await cdp.eval(`({ label: document.querySelector('#speed-btn').textContent, fast: window.__conquest.app.ui.fast, saved: JSON.parse(localStorage.getItem('conquest-of-azeroth.save.v1') || '{}').fast, pressed: document.querySelector('#speed-btn').getAttribute('aria-pressed') })`);
          if (speedBefore !== 'Speed 1×' || !speed.fast || speed.label !== 'Speed 2.5×' || speed.saved !== true || speed.pressed !== 'true') {
            throw new Error(`speed toggle failed: ${JSON.stringify({ speedBefore, speed })}`);
          }
          log('   speed toggle: 1× -> 2.5× (persisted)');

          // Keyboard cursor: the gold cursor starts on the active unit and moves with the arrow keys.
          const curBefore = await cdp.eval(`(() => { const c = window.__conquest.app.ui.cursor; return c ? { x: c.x, y: c.y } : null; })()`);
          await pressKey('ArrowRight');
          await sleep(100);
          const curAfter = await cdp.eval(`(() => { const c = window.__conquest.app.ui.cursor; return c ? { x: c.x, y: c.y } : null; })()`);
          if (!curBefore || !curAfter || curAfter.x !== Math.min(9, curBefore.x + 1) || curAfter.y !== curBefore.y) {
            throw new Error(`keyboard cursor did not move: ${JSON.stringify({ curBefore, curAfter })}`);
          }
          log('   keyboard cursor: ArrowRight moved the cursor');

          // Threat overlay: shows tiles enemies can attack next turn, and toggles off again.
          await cdp.eval(`document.querySelector('#threat-btn').click()`);
          await sleep(120);
          const threat = await cdp.eval(`(() => { const { app } = window.__conquest; return { on: app.ui.showThreat, tiles: Object.keys(app.ui.hl.threat || {}).length, pressed: document.querySelector('#threat-btn').getAttribute('aria-pressed') }; })()`);
          if (!threat.on || threat.tiles === 0 || threat.pressed !== 'true') {
            throw new Error(`threat overlay failed: ${JSON.stringify(threat)}`);
          }
          await cdp.eval(`document.querySelector('#threat-btn').click()`);
          await sleep(80);
          const threatOff = await cdp.eval(`window.__conquest.app.ui.showThreat`);
          if (threatOff !== false) throw new Error('threat overlay did not toggle off');
          log(`   threat overlay: ${threat.tiles} threatened tiles, toggled off`);

          // Sound toggle: flips label, persists in save, and stays silent in headless mode.
          const soundBefore = await cdp.eval(`document.querySelector('#sound-btn')?.textContent || ''`);
          await cdp.eval(`document.querySelector('#sound-btn').click()`);
          await sleep(120);
          const soundOn = await cdp.eval(`({ label: document.querySelector('#sound-btn').textContent, saved: JSON.parse(localStorage.getItem('conquest-of-azeroth.save.v1') || '{}').sound, pressed: document.querySelector('#sound-btn').getAttribute('aria-pressed') })`);
          if (soundBefore !== 'Sound OFF' || soundOn.saved !== true || soundOn.label !== 'Sound ON' || soundOn.pressed !== 'true') {
            throw new Error(`sound toggle on failed: ${JSON.stringify({ soundBefore, soundOn })}`);
          }
          await cdp.eval(`document.querySelector('#sound-btn').click()`);
          await sleep(100);
          const soundOff = await cdp.eval(`({ label: document.querySelector('#sound-btn').textContent, saved: JSON.parse(localStorage.getItem('conquest-of-azeroth.save.v1') || '{}').sound })`);
          if (soundOff.saved !== false || soundOff.label !== 'Sound OFF') {
            throw new Error(`sound toggle off failed: ${JSON.stringify(soundOff)}`);
          }
          log('   sound toggle: off -> on -> off (persisted)');

          // Navbar guard: cancelling the retreat confirm keeps the fight alive.
          const hashBeforeGuard = await cdp.eval(`location.hash`);
          await cdp.eval(`(() => { window.__origConfirm = window.confirm; window.confirm = () => false; document.querySelector('.top-nav a[href="#/help"]').click(); })()`);
          await sleep(120);
          const guardState = await cdp.eval(`({ hash: location.hash, battle: !!document.querySelector('.battle-screen') })`);
          await cdp.eval(`window.confirm = window.__origConfirm`);
          if (guardState.hash !== hashBeforeGuard || !guardState.battle) throw new Error(`battle nav guard failed: ${JSON.stringify({ hashBeforeGuard, guardState })}`);
          log('   battle nav guard: cancelling the retreat confirm keeps the fight open');

          // Rich active-unit panel: meta, tile info, matchups, skill shape/power.
          const richActive = await cdp.eval(`({ meta: !!document.querySelector('.active-card .unit-meta'), tile: !!document.querySelector('.active-card .tile-info'), matchup: !!document.querySelector('.active-card .matchup-row'), skillMeta: !!document.querySelector('.active-card .skill-meta') })`);
          if (!richActive.meta || !richActive.tile || !richActive.matchup || !richActive.skillMeta) {
            throw new Error(`active card missing rich info: ${JSON.stringify(richActive)}`);
          }
          log('   unit panel: active card shows meta, tile info, matchups and skill breakdown');

          // Clicking a friendly unit keeps it selected in the Inspecting card.
          const friendly = await cdp.eval(`(() => { const { app, rules: R } = window.__conquest; const st = app.battle; const a = R.activeUnit(st); const u = st.units.find(x => x.alive && x.team === 'player' && x.uid !== a.uid); return u ? { x: u.x, y: u.y, name: u.name } : null; })()`);
          if (friendly) {
            await clickTile(friendly.x, friendly.y);
            await sleep(180);
            const selected = await cdp.eval(`({ has: document.querySelector('#inspect-card')?.classList.contains('has-unit'), name: document.querySelector('#inspect-card .ct-name')?.innerText || '' })`);
            if (!selected.has || !selected.name.includes(friendly.name)) throw new Error(`click-to-inspect failed: ${JSON.stringify({ friendly, selected })}`);
            log(`   unit panel: clicked ${friendly.name} -> inspecting card selected`);
          }

          // Inspecting an enemy predicts its next-turn intent.
          const enemyPos = await cdp.eval(`(() => { const { app } = window.__conquest; const e = app.battle.units.find(u => u.team === 'enemy' && u.alive); return e ? [e.x, e.y] : null; })()`);
          if (enemyPos) {
            await hoverTile(enemyPos[0], enemyPos[1]);
            await sleep(160);
            const intent = await cdp.eval(`document.querySelector('.intent-line')?.innerText || ''`);
            if (!/next turn/i.test(intent)) throw new Error(`enemy intent missing from inspect card: ${intent}`);
          const richEnemy = await cdp.eval(`({ tile: !!document.querySelector('#inspect-card .tile-info'), matchup: !!document.querySelector('#inspect-card .matchup-row'), vs: !!document.querySelector('#inspect-card .matchup-vs'), skillMeta: !!document.querySelector('#inspect-card .skill-meta') })`);
          if (!richEnemy.tile || !richEnemy.matchup || !richEnemy.vs || !richEnemy.skillMeta) {
            throw new Error(`inspected enemy missing rich info: ${JSON.stringify(richEnemy)}`);
          }
          log('   enemy panel: tile, matchups vs active, and skill breakdown shown');
          const panelUi = await cdp.eval(`(() => { const body = document.querySelector('#inspect-card .inspect-body'); const cs = body ? getComputedStyle(body) : null; return { has: document.querySelector('#inspect-card')?.classList.contains('has-unit'), head: !!document.querySelector('#inspect-card .inspect-head'), close: !!document.querySelector('#inspect-card [data-clear-inspect]'), overflow: cs?.overflowY || '', maxH: cs?.maxHeight || '', flexGrow: cs?.flexGrow || '' }; })()`);
          if (!panelUi.has || !panelUi.head || !panelUi.close || panelUi.overflow !== 'auto' || (panelUi.maxH === 'none' && panelUi.flexGrow !== '1')) {
            throw new Error(`inspect panel should be a scrollable persistent tooltip: ${JSON.stringify(panelUi)}`);
          }
          const sidePt = await cdp.eval(`(() => { const r = document.querySelector('.battle-side').getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + 16) }; })()`);
          await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: sidePt.x, y: sidePt.y });
          await sleep(150);
          const sticky = await cdp.eval(`({ has: document.querySelector('#inspect-card')?.classList.contains('has-unit'), hover: window.__conquest.app.ui?.hover ?? null })`);
          if (!sticky.has || sticky.hover !== null) throw new Error(`inspect panel did not stay open when leaving the board: ${JSON.stringify(sticky)}`);
          log('   inspect panel: scrollable body, stays open while pointer is on the sidebar');
          await cdp.eval(`document.querySelector('#inspect-card [data-clear-inspect]').click()`);
          await sleep(100);
          const clearedInspect = await cdp.eval(`({ has: document.querySelector('#inspect-card')?.classList.contains('has-unit'), prompt: document.querySelector('#inspect-card .inspect-empty')?.innerText || '' })`);
          if (clearedInspect.has || !/Hover a unit/.test(clearedInspect.prompt)) throw new Error(`inspect clear button failed: ${JSON.stringify(clearedInspect)}`);
          log('   inspect panel: clear (✕) resets tooltip and range overlay');
          // Terrain inspector: hover an empty special tile and read its effects.
          const terrainSpot = await cdp.eval(`(() => { const st = window.__conquest.app.battle; const order = ['lava', 'ice', 'holy', 'high', 'rough', 'water', 'cracked', 'wall']; for (const kind of order) { for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) { if (st.terrain[y][x] !== kind) continue; if (st.units.some((u) => u.alive && u.x === x && u.y === y)) continue; return [x, y, kind]; } } return null; })()`);
          if (terrainSpot) {
            await hoverTile(terrainSpot[0], terrainSpot[1]);
            await sleep(160);
            const terrainUi = await cdp.eval(`({ has: document.querySelector('#inspect-card')?.classList.contains('has-tile'), kind: document.querySelector('#inspect-card .terrain-inspect')?.dataset.terrain || '', title: document.querySelector('#inspect-card .terrain-title .ct-name')?.innerText || '', sub: document.querySelector('#inspect-card .terrain-title .ct-sub')?.innerText || '', info: document.querySelector('#inspect-card .terrain-inspect .tile-info')?.innerText || '', facts: document.querySelector('#inspect-card .terrain-facts')?.innerText || '', close: !!document.querySelector('#inspect-card [data-clear-inspect]') })`);
            if (!terrainUi.has || terrainUi.kind !== terrainSpot[2] || !terrainUi.title || !/Tile \(\d+, \d+\)/.test(terrainUi.sub) || !/Move cost/i.test(terrainUi.facts) || !/Line of sight/i.test(terrainUi.facts) || !terrainUi.info || !terrainUi.close) {
              throw new Error(`terrain inspector wrong for ${terrainSpot[2]}: ${JSON.stringify(terrainUi)}`);
            }
            log(`   terrain inspector: hovered ${terrainSpot[2]} -> ${terrainUi.title} (${terrainUi.sub}) with move cost + LOS`);
            await shot('05c-terrain-inspector');
            await cdp.eval(`document.querySelector('#inspect-card [data-clear-inspect]').click()`);
            await sleep(100);
          }
            log(`   enemy intent: ${intent.replace(/\s+/g, ' ').slice(0, 70)}`);
          }
        }

        let previewShot = false;
        let undoTested = false;
        let iterations = 0;
        let lastLog = '';
        let battleResult = null;
        while (iterations++ < 700) {
          const s = await snap();
          if (s.none) break;
          if (s.result) {
            await waitFor(() => cdp.eval(`!document.querySelector('#result').classList.contains('hidden')`), 4000, 'result overlay');
            await sleep(450);
            battleResult = s.result;
            break;
          }
          if (s.busy || s.team !== 'player') { await sleep(110); continue; }

          // Player's turn: ask the shared AI planner for a legal plan, then perform it with real clicks.
          const plan = await cdp.eval(`(() => {
            const { app, rules: R, ai } = window.__conquest;
            const st = app.battle; const u = R.activeUnit(st);
            return { champ: !!ai.suggestChampionUse(st, u), steps: ai.planAiTurn(st, st.activeUid), uid: st.activeUid, name: u.name };
          })()`);

          const line = `r${s.round} ${s.name} → ${plan.steps.map((st) => st.type + (st.type === 'attack' ? ':' + st.targetUid : st.type === 'skill' ? `@${st.x},${st.y}` : st.type === 'move' ? `@${st.x},${st.y}` : '')).join(' + ')}${plan.champ ? ' (+champion)' : ''}`;
          if (line !== lastLog) { log(`   ${line}`); lastLog = line; }

          if (plan.champ) {
            await cdp.eval(`document.querySelector('#btn-champion').click()`);
            await sleep(180);
            continue;
          }

          for (const step of plan.steps) {
            const cur = await snap();
            if (cur.none || cur.result || cur.busy || cur.uid !== plan.uid || cur.team !== 'player') break;
            if (step.type === 'move') {
              const origin = undoTested ? null : await cdp.eval(`(() => { const { app, rules: R } = window.__conquest; const u = R.getUnit(app.battle, '${plan.uid}'); return [u.x, u.y]; })()`);
              await clickTile(step.x, step.y);
              await sleep(140);
              if (origin) {
                // Undo Move: takes the unit back to where its turn started, then the move is re-issued.
                undoTested = true;
                const undoEnabled = await cdp.eval(`!document.querySelector('#btn-undo').disabled`);
                if (!undoEnabled) throw new Error('Undo button should be enabled after moving');
                await cdp.eval(`document.querySelector('#btn-undo').click()`);
                await sleep(180);
                const back = await cdp.eval(`(() => { const { app, rules: R } = window.__conquest; const u = R.getUnit(app.battle, '${plan.uid}'); return { x: u.x, y: u.y, moved: u.moved, undoDisabled: document.querySelector('#btn-undo').disabled }; })()`);
                if (back.x !== origin[0] || back.y !== origin[1] || back.moved || !back.undoDisabled) {
                  throw new Error(`Undo did not restore the unit: ${JSON.stringify({ origin, back })}`);
                }
                log('   undo move: restored to ' + origin.join(',') + ' and button disabled again');
                await clickTile(step.x, step.y);
                await sleep(160);
              }
              const mv = await snap();
              if (!mv.units.includes(`${plan.uid}:`)) throw new Error('unit vanished while moving');
              const pos = await cdp.eval(`(() => { const { app, rules: R } = window.__conquest; const u = R.getUnit(app.battle, '${plan.uid}'); return [u.x, u.y]; })()`);
              if (pos[0] !== step.x || pos[1] !== step.y) throw new Error(`move click did not move ${plan.name}: wanted ${step.x},${step.y} got ${pos}`);
            } else if (step.type === 'attack') {
              const t = await cdp.eval(`(() => { const { app, rules: R } = window.__conquest; const t = R.getUnit(app.battle, '${step.targetUid}'); return t ? [t.x, t.y] : null; })()`);
              if (!t) throw new Error('attack target vanished');
              if (!previewShot) {
                previewShot = true;
                await cdp.eval(`document.querySelector('#btn-attack').click()`);
                await sleep(160);
                await hoverTile(t[0], t[1]);
                await sleep(240);
                await shot('06-targeting-preview');
                await pressEsc();
                await sleep(140);
                const mode = await snap();
                if (mode.mode !== 'idle') throw new Error(`Escape did not cancel targeting (mode=${mode.mode})`);
              }
              const hpBefore = await cdp.eval(`window.__conquest.rules.getUnit(window.__conquest.app.battle, '${step.targetUid}')?.hp ?? 0`);
              await clickTile(t[0], t[1]);
              await sleep(220);
              const hpAfter = await cdp.eval(`(() => { const t = window.__conquest.rules.getUnit(window.__conquest.app.battle, '${step.targetUid}'); return t ? t.hp : -1; })()`);
              if (!(hpAfter < hpBefore)) throw new Error(`attack click did not damage ${step.targetUid} (${hpBefore} -> ${hpAfter})`);
            } else if (step.type === 'skill') {
              await cdp.eval(`document.querySelector('#btn-skill').click()`);
              await sleep(180);
              const mid = await snap();
              if (!mid.none && mid.mode === 'skill') {
                if (!previewShot) {
                  previewShot = true;
                  await hoverTile(step.x, step.y);
                  await sleep(260);
                  await shot('06-skill-preview');
                }
                await clickTile(step.x, step.y);
                await sleep(240);
              }
            } else if (step.type === 'end') {
              await cdp.eval(`document.querySelector('#btn-end').click()`);
              break;
            }
          }
          await sleep(160);
        }
        if (iterations >= 700 && !battleResult) throw new Error('battle did not finish within the iteration budget');

        await checkPortraits('result overlay', 2);
        await shot(`07-result-${bi + 1}-${battleResult}`);
        const overlay = await cdp.eval(`(() => { const el = document.querySelector('#result'); return el ? el.innerText.replace(/\\s+/g, ' ').trim() : ''; })()`);
        log(`   result: ${battleResult} | overlay: ${overlay.slice(0, 160)}`);
        const shareInfo = await cdp.eval(`(() => { const b = document.querySelector('#result [data-share-result]'); return b ? { label: b.textContent, text: b.dataset.shareText || '' } : null; })()`);
        if (!shareInfo || !/Share result/i.test(shareInfo.label) || !/Conquest of Azeroth/.test(shareInfo.text) || !/Warband:/.test(shareInfo.text)) {
          throw new Error(`share result button missing/wrong: ${JSON.stringify(shareInfo)}`);
        }

        if (battleResult === 'win') {
          battleWon = true;
          if (bi < actBattles.length - 1) {
            const nextCta = await cdp.eval(`(() => { const a = document.querySelector('#result .result-actions a.primary'); return a ? { text: a.innerText, href: a.getAttribute('href') } : null; })()`);
            if (!nextCta || !/Continue|Challenge/i.test(nextCta.text) || nextCta.href !== `#/squad/${actBattles[bi + 1]}`) {
              throw new Error(`next-mission CTA wrong after ${actBattles[bi]}: ${JSON.stringify(nextCta)}`);
            }
            const xpBars = await cdp.eval(`document.querySelectorAll('#result .xp-gain-list .xpbar').length`);
            if (xpBars < 1) throw new Error('victory overlay should show XP progress bars');
            await cdp.eval(`document.querySelector('#result .result-actions a.primary').click()`);
            await waitFor(() => cdp.eval(`!!document.querySelector('#begin-btn')`), 4000, 'next battle picker');
            await sleep(300);
          } else {
            const finalCta = await cdp.eval(`(() => { const a = document.querySelector('#result .result-actions a.primary'); return a ? { text: a.innerText, href: a.getAttribute('href') } : null; })()`);
            if (!finalCta || !/Continue/i.test(finalCta.text) || finalCta.href !== '#/squad/icecrown-1') {
              throw new Error(`final victory next-mission CTA wrong: ${JSON.stringify(finalCta)}`);
            }
            const xpBars = await cdp.eval(`document.querySelectorAll('#result .xp-gain-list .xpbar').length`);
            if (xpBars < 3) throw new Error(`final victory should show XP bars for the squad (got ${xpBars})`);
            const masteryUi = await cdp.eval(`({ row: !!document.querySelector('#result .mastery-result'), stars: document.querySelectorAll('#result .mastery-stars.lg i.on').length, meta: document.querySelector('#result .mastery-result .mastery-meta')?.innerText || '' })`);
            if (!masteryUi.row || masteryUi.stars < 1 || !/Clear/i.test(masteryUi.meta) || !/Swift/i.test(masteryUi.meta) || !/Unscathed/i.test(masteryUi.meta)) {
              throw new Error(`act mastery result row missing: ${JSON.stringify(masteryUi)}`);
            }
            log(`   act mastery: ${masteryUi.stars} star(s) earned — ${masteryUi.meta}`);
            log('   victory CTA: Continue · Act 2 · Skirmish 1 (' + finalCta.href + ') + XP progress bars');
          }
        } else {
          await cdp.eval(`document.querySelector('#result .result-actions a.primary').click()`);
          await waitFor(() => cdp.eval(`!!document.querySelector('#begin-btn')`), 4000, 'squad screen after defeat');
          await sleep(200);
          if (battleNo === 1) await shot('08-defeat-retry');
        }
      }
      if (!battleWon) throw new Error(`could not clear ${actBattles[bi]}`);
    }
    finalResult = 'win';

    if (!finalResult) throw new Error('no battle result');

    // -----------------------------------------------------------------------
    if (finalResult === 'win') {
      log('5. Back to the war map');
      await cdp.eval(`document.querySelector('#result .result-actions a[href="#/map"]').click()`);
      await waitFor(() => cdp.eval(`!!document.querySelector('.map-screen')`), 4000, 'map after victory');
      await sleep(500);
      await shot('09-map-after-win');
      const saved = await cdp.eval(`(() => { const raw = localStorage.getItem('conquest-of-azeroth.save.v1'); return raw ? JSON.parse(raw) : null; })()`);
      log('   save:', JSON.stringify(saved));
      if (!saved || !saved.cleared.includes('molten-core') || !('ragnaros' in saved.roster)) {
        throw new Error(`Victory was not persisted correctly: ${JSON.stringify(saved)}`);
      }
      if (saved.roster.flamewaker !== 10) {
        throw new Error(`field recruit missing after Act 1: ${JSON.stringify(saved.roster)}`);
      }
      log('   field recruit: Flamewaker joined at Link 10%');
      const rosterAfterAct1 = Object.keys(saved.roster).length;
      if (saved.renown !== 6 || saved.buildings?.forge !== 0) {
        throw new Error(`Renown should be 6 after two skirmishes + Act 1 clear: ${JSON.stringify({ renown: saved.renown, buildings: saved.buildings })}`);
      }
      // Spend Renown on the Forge and commission a Kingdom facility via the town map.
      await cdp.eval(`document.querySelector('.top-nav a[href="#/town"]').click()`);
      await waitFor(() => cdp.eval(`!!document.querySelector('.map-realm .town-map .town-node')`), 3000, 'town tab after win');
      await sleep(180);
      const medalTown = await cdp.eval(`document.querySelector('.map-realm .town-node-medals em')?.innerText || ''`);
      if (!/1 \/ 27/.test(medalTown)) throw new Error(`expected 1 medal after Act 1 in Town: ${medalTown}`);
      log('   medals: First Blood earned (Town Hall of Medals shows 1/27)');
      const mapFirst = await cdp.eval(`({ panel: !!document.querySelector('.map-realm .town-panel'), tour: !!document.querySelector('.town-tour'), upgrades: document.querySelectorAll('.map-realm [data-upgrade]').length, selects: document.querySelectorAll('.map-realm [data-realm-facility]').length, badges: document.querySelectorAll('.map-realm .town-badge').length, lockedNodes: document.querySelectorAll('.map-realm .town-node-locked').length, forgeBadge: !!document.querySelector('.map-realm .town-node-forge .town-badge'), bazaarBadge: !!document.querySelector('.map-realm .town-node-bazaar .town-badge'), farmBadge: !!document.querySelector('.map-realm .town-node-farmstead .town-badge'), courtBadge: !!document.querySelector('.map-realm .town-node-courtyard .town-badge'), trainingBadge: !!document.querySelector('.map-realm .town-node-training .town-badge') })`);
      if (mapFirst.panel || mapFirst.tour || mapFirst.upgrades !== 0 || mapFirst.selects !== 0 || mapFirst.badges < 4 || mapFirst.lockedNodes < 3 || !mapFirst.forgeBadge || !mapFirst.bazaarBadge || !mapFirst.farmBadge || !mapFirst.courtBadge || mapFirst.trainingBadge) throw new Error(`town should open map-first with actionable badges and still-locked later systems: ${JSON.stringify(mapFirst)}`);
      log('   town badges: Act 1 opened Forge / Bazaar / Farmstead / Courtyard; Training Grounds & Champions Hall stay locked');
      await cdp.eval(`document.querySelector('.map-realm [data-town-focus="forge"]').click()`);
      await sleep(160);
      const realmUi = await cdp.eval(`({ panel: document.querySelector('.map-realm .town-panel')?.dataset.townPanel || '', upgrades: document.querySelectorAll('.map-realm [data-upgrade]').length, selects: document.querySelectorAll('.map-realm [data-realm-facility]').length })`);
      if (realmUi.panel !== 'forge' || realmUi.upgrades !== 1 || realmUi.selects !== 0) throw new Error(`Forge panel after Act 1 wrong: ${JSON.stringify(realmUi)}`);
      await cdp.eval(`document.querySelector('.map-realm [data-upgrade="forge"]').click()`);
      await sleep(220);
      const upgraded = await cdp.eval(`JSON.parse(localStorage.getItem('conquest-of-azeroth.save.v1') || '{}')`);
      if (upgraded.renown !== 3 || upgraded.buildings?.forge !== 1) {
        throw new Error(`Forge upgrade failed: ${JSON.stringify({ renown: upgraded.renown, buildings: upgraded.buildings })}`);
      }
      log('   town upgrade: Forge Lv 1 bought for 3 Renown (Renown 6 -> 3)');
      const evo = await cdp.eval(`({ upgraded: document.querySelector('.map-realm .town-node-forge')?.classList.contains('town-node-upgraded') || false, lvl: document.querySelector('.map-realm .town-node-forge')?.className.includes('lvl-1') ? 'lvl-1' : '', evo: !!document.querySelector('.map-realm .town-evo-forge') })`);
      if (!evo.upgraded || evo.lvl !== 'lvl-1' || !evo.evo) throw new Error(`town visual evolution missing after Forge upgrade: ${JSON.stringify(evo)}`);
      log('   town evolution: Forge node upgraded (lvl-1) + forge glow artwork appears');
      await cdp.eval(`document.querySelector('.map-realm [data-town-focus="facilities"]').click()`);
      await sleep(180);
      const courtUi = await cdp.eval(`({ panel: document.querySelector('.map-realm .town-panel')?.dataset.townPanel || '', selects: document.querySelectorAll('.map-realm [data-realm-facility]').length, cards: document.querySelectorAll('.map-realm .realm-card').length })`);
      if (courtUi.panel !== 'facilities' || courtUi.selects !== 1 || courtUi.cards !== 1) throw new Error(`Realm Courtyard panel wrong: ${JSON.stringify(courtUi)}`);
      await cdp.eval(`(() => { const sel = document.querySelector('.map-realm [data-realm-facility="molten-core"]'); sel.value = 'bank'; sel.dispatchEvent(new Event('change', { bubbles: true })); })()`);
      await sleep(220);
      const facSaved = await cdp.eval(`JSON.parse(localStorage.getItem('conquest-of-azeroth.save.v1') || '{}').realmFacilities`);
      if (!facSaved || facSaved['molten-core'] !== 'bank') throw new Error(`facility commission failed: ${JSON.stringify(facSaved)}`);
      log('   kingdom facility: Realm Courtyard shows cleared acts only — Molten Core commissioned Bank (+3 Gold per win)');
      await cdp.eval(`location.hash = '#/map'`);
      await waitFor(() => cdp.eval(`!!document.querySelector('.map-campaign .stage-grid')`), 3000, 'campaign tab after realm');
      await sleep(180);

      // Economy, farming & levelling: victory spoils, then Market + Warband management.
      const econ0 = await cdp.eval(`JSON.parse(localStorage.getItem('conquest-of-azeroth.save.v1') || '{}')`);
      if (econ0.gold !== 45 || econ0.produce !== 0 || econ0.farm !== 0 || econ0.xp?.patchwerk !== 35 || econ0.energy?.patchwerk !== 2) {
        throw new Error(`victory spoils wrong: ${JSON.stringify({ gold: econ0.gold, produce: econ0.produce, farm: econ0.farm, xp: econ0.xp, energy: econ0.energy })}`);
      }
      await cdp.eval(`location.hash = '#/bazaar'`);
      await waitFor(() => cdp.eval(`!!document.querySelector('.bazaar-page .market-card')`), 3000, 'bazaar page');
      await sleep(180);
      const marketUi = await cdp.eval(`({ title: document.querySelector('.bazaar-page h1')?.innerText || '', train: document.querySelectorAll('.bazaar-page [data-train]').length, farm: document.querySelectorAll('.bazaar-page [data-buy-farm]').length, produce: document.querySelectorAll('.bazaar-page [data-buy-produce]').length, shopItems: document.querySelectorAll('.bazaar-page [data-buy-item]').length, recruits: document.querySelectorAll('.bazaar-page [data-recruit]').length, rests: document.querySelectorAll('.bazaar-page [data-rest]').length, champions: document.querySelectorAll('.bazaar-page .champ-rank-row').length })`);
      if (marketUi.title !== 'Bazaar' || marketUi.train !== 0 || marketUi.rests !== 0 || marketUi.champions !== 0 || marketUi.farm !== 0 || marketUi.produce !== 0 || marketUi.shopItems !== 11 || marketUi.recruits !== 16) {
        throw new Error(`bazaar page wrong: ${JSON.stringify(marketUi)}`);
      }
      log('   bazaar: 11 held items + 16 minion contracts (farm/training/champions split out)');
      await cdp.eval(`location.hash = '#/farmstead'`);
      await waitFor(() => cdp.eval(`!!document.querySelector('.farmstead-page .market-card')`), 3000, 'farmstead page');
      await sleep(180);
      const farmUi = await cdp.eval(`({ title: document.querySelector('.farmstead-page h1')?.innerText || '', farmDisabled: document.querySelector('.farmstead-page [data-buy-farm]')?.disabled, produceDisabled: document.querySelector('.farmstead-page [data-buy-produce]')?.disabled, shopItems: document.querySelectorAll('.farmstead-page [data-buy-item]').length, recruits: document.querySelectorAll('.farmstead-page [data-recruit]').length })`);
      if (farmUi.title !== 'Farmstead' || farmUi.farmDisabled !== false || farmUi.produceDisabled !== false || farmUi.shopItems !== 0 || farmUi.recruits !== 0) {
        throw new Error(`farmstead page wrong: ${JSON.stringify(farmUi)}`);
      }
      log('   farmstead: plots + Produce purchases (shop and contracts split out)');
      await cdp.eval(`document.querySelector('.farmstead-page [data-buy-produce]').click()`);
      await sleep(200);
      await cdp.eval(`location.hash = '#/town'`);
      await waitFor(() => cdp.eval(`!!document.querySelector('.map-realm .town-node-training')`), 3000, 'town before training');
      await cdp.eval(`document.querySelector('.map-realm .town-node-training').click()`);
      await waitFor(() => cdp.eval(`!!document.querySelector('.training-page .locked-system-card')`), 3000, 'training grounds still locked after Act 1');
      await sleep(160);
      const manageUi = await cdp.eval(`({ train: document.querySelectorAll('.training-page [data-train]').length, rest: document.querySelectorAll('.training-page [data-rest]').length, lock: document.querySelector('.training-page .locked-system-card h2')?.innerText || '' })`);
      if (manageUi.train !== 0 || manageUi.rest !== 0 || !/Icecrown Citadel/.test(manageUi.lock)) {
        throw new Error(`training should remain locked after Act 1: ${JSON.stringify(manageUi)}`);
      }
      log('   progression lock: Training Grounds still locked until Act 2 after clearing Act 1');
      await cdp.eval(`location.hash = '#/champions'`);
      await waitFor(() => cdp.eval(`!!document.querySelector('.champions-page .locked-system-card')`), 3000, 'champions hall locked after Act 1');
      await sleep(160);
      const champRanks = await cdp.eval(`({ rows: document.querySelectorAll('.champions-page .champ-rank-row').length, lock: document.querySelector('.champions-page .locked-system-card h2')?.innerText || '' })`);
      if (champRanks.rows !== 0 || !/Icecrown Citadel/.test(champRanks.lock)) {
        throw new Error(`champions hall should remain locked until Act 2: ${JSON.stringify(champRanks)}`);
      }
      log('   progression lock: Champions Hall still locked until Act 2');
      await cdp.eval(`location.hash = '#/warband'`);
      await waitFor(() => cdp.eval(`!!document.querySelector('.map-warband .roster-strip .roster-card')`), 3000, 'warband roster after training');
      await sleep(160);
      const lvlTag = await cdp.eval(`document.querySelector('.roster-strip .roster-card .lvl-tag')?.innerText || ''`);
      if (lvlTag !== 'Lv 2') throw new Error(`boss should show Lv 2 in the warband before training unlocks: ${lvlTag}`);
      const expectRoster = Object.keys(saved.roster).length;
      const rosterShown = await cdp.eval(`document.querySelectorAll('.roster-strip .roster-card').length`);
      if (rosterShown !== expectRoster) throw new Error(`Roster strip shows ${rosterShown}, expected ${expectRoster}`);
      await cdp.eval(`location.hash = '#/map'`);
      await waitFor(() => cdp.eval(`!!document.querySelector('.map-campaign .stage-grid')`), 3000, 'campaign tab before act 2');
      await sleep(160);
      const unlocked = await cdp.eval(`document.querySelectorAll('.stage-card:not(.locked)').length`);
      if (unlocked !== 2) throw new Error(`Expected 2 unlocked stages, got ${unlocked}`);

      log('6. Next act picker (prefight)');
      await cdp.eval(`document.querySelectorAll('.stage-card .btn.primary')[1].click()`);
      await waitFor(() => cdp.eval(`!!document.querySelector('#begin-btn')`), 4000, 'act 2 squad screen');
      await sleep(400);
      await shot('10-squad-act2');
      const info2 = await cdp.eval(`({ cards: document.querySelectorAll('.roster-card.pick').length, picked: document.querySelectorAll('.roster-card.pick.selected').length, enemies: document.querySelectorAll('.enemy-list li').length, relicSelects: document.querySelectorAll('select[data-relic]').length, relicOptions: [...document.querySelectorAll('select[data-relic] option')].map(o => o.value) })`);
      log('  ', JSON.stringify(info2));
      if (info2.cards !== expectRoster || info2.picked !== 4 || info2.enemies !== 3) throw new Error(`Act 2 picker wrong: ${JSON.stringify(info2)}`);
      if (info2.relicSelects !== 4 || !info2.relicOptions.includes('warsong')) throw new Error(`Act 2 should offer the unlocked relic: ${JSON.stringify(info2)}`);
      log('   relics: warsong select shown on selected cards');
      const perfectUi = await cdp.eval(`({ notes: document.querySelectorAll('.perfect-note').length, tags: document.querySelectorAll('.perfect-tag').length })`);
      if (perfectUi.notes !== 4) throw new Error(`picker should show Perfect Link hints on 4 selected cards: ${JSON.stringify(perfectUi)}`);
      log('   perfect link: hints shown on the 4 selected cards (' + perfectUi.tags + ' matching pair(s))');

      // Reload on the squad route: deep link should still work and keep saved progress.
      log('7. Reload / deep-link check');
      await cdp.send('Page.navigate', { url: `${BASE}/#/squad/icecrown-1` });
      await waitFor(() => cdp.eval(`!!document.querySelector('#begin-btn')`), 6000, 'deep link squad');
      const deep = await cdp.eval(`({ title: document.querySelector('.stage-head h1')?.textContent, cards: document.querySelectorAll('.roster-card.pick').length })`);
      log('  ', JSON.stringify(deep));
      if (deep.title !== 'Frozen Ramparts' || deep.cards !== expectRoster) throw new Error(`Deep link failed: ${JSON.stringify(deep)}`);

      // Mobile viewport screenshot of the picker for a quick responsive sanity check.
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await sleep(350);
      await shot('11-mobile-squad');
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1150, deviceScaleFactor: 1, mobile: false });
      await sleep(200);

      // -------------------------------------------------------------------
      // Late-game acts: seed a save with the full roster to check act 6 (Ulduar).
      log('8. Late-game acts (seeded full roster)');
      const seeded = {
        roster: { patchwerk: 100, sindragosa: 48, alakir: 48, ragnaros: 46, lichking: 58, illidan: 58, cthun: 34, thunderaan: 34, yogg: 34, kiljaeden: 22, deathwing: 10 },
        cleared: ['molten-core', 'icecrown', 'black-temple', 'ahnqiraj', 'four-winds', 'ulduar', 'sunwell', 'dragon-soul', 'emerald-nightmare', 'hellfire-citadel', 'frozen-necropolis'],
        prefights: ['molten-core-1', 'molten-core-2', 'icecrown-1', 'icecrown-2', 'black-temple-1', 'black-temple-2', 'ahnqiraj-1', 'ahnqiraj-2', 'four-winds-1', 'four-winds-2', 'ulduar-1', 'ulduar-2', 'sunwell-1', 'sunwell-2'],
        helpSeen: true, townTourSeen: true, fast: true,
        items: { potion: 1, guard: 0, booster: 0 },
        itemEquip: {},
        gold: 60, produce: 2, farm: 1,
        version: 1,
      };
      await cdp.eval(`localStorage.setItem('conquest-of-azeroth.save.v1', ${JSON.stringify(JSON.stringify(seeded))})`);
      // Reload so the app boots from the seeded save, then route in-app.
      await cdp.send('Page.reload');
      await waitFor(() => cdp.eval(`!!document.querySelector('.map-screen, .squad-screen')`), 8000, 'reload with seeded save');
      // Progressive unlocks: the seeded acts open Training Grounds, Champions Hall, Draft and Weekly.
      await cdp.eval(`location.hash = '#/training'`);
      await waitFor(() => cdp.eval(`!!document.querySelector('.training-page [data-train="patchwerk"]')`), 4000, 'training grounds unlocked in seeded save');
      await sleep(150);
      const lateTrain = await cdp.eval(`({ rows: document.querySelectorAll('.training-page [data-train]').length, locked: !!document.querySelector('.training-page .locked-system-card') })`);
      if (lateTrain.rows < 10 || lateTrain.locked) throw new Error(`seeded save should unlock Training Grounds: ${JSON.stringify(lateTrain)}`);
      await cdp.eval(`document.querySelector('.training-page [data-train="patchwerk"]').click()`);
      await sleep(180);
      const trainedLate = await cdp.eval(`JSON.parse(localStorage.getItem('conquest-of-azeroth.save.v1') || '{}')`);
      if (trainedLate.produce !== 1 || !(trainedLate.xp?.patchwerk >= 15)) throw new Error(`seeded training transaction failed: ${JSON.stringify({ produce: trainedLate.produce, xp: trainedLate.xp })}`);
      await cdp.eval(`location.hash = '#/champions'`);
      await waitFor(() => cdp.eval(`document.querySelectorAll('.champions-page .champ-rank-row').length === 7`), 4000, 'champions hall unlocked in seeded save');
      await cdp.eval(`location.hash = '#/draft'`);
      await waitFor(() => cdp.eval(`document.querySelectorAll('.draft-page .draft-offer').length === 8`), 4000, 'draft trial unlocked in seeded save');
      const draftUi = await cdp.eval(`({ offers: document.querySelectorAll('.draft-page .draft-offer').length, locked: !!document.querySelector('.draft-page .locked-system-card'), startDisabled: document.querySelector('.draft-page [data-draft-start]')?.disabled })`);
      if (draftUi.offers !== 8 || draftUi.locked || draftUi.startDisabled !== true) throw new Error(`draft trial unlocked state wrong: ${JSON.stringify(draftUi)}`);
      await cdp.eval(`location.hash = '#/challenges/daily'`);
      await waitFor(() => cdp.eval(`!!document.querySelector('.map-challenges [data-weekly]')`), 4000, 'daily tab in seeded save');
      const lateChallenges = await cdp.eval(`({ daily: !document.querySelector('[data-daily]')?.disabled, weekly: !document.querySelector('[data-weekly]')?.disabled, draft: !!document.querySelector('.draft-banner a[href="#/draft"]'), lockedBanners: document.querySelectorAll('.locked-banner').length })`);
      if (!lateChallenges.daily || !lateChallenges.weekly || !lateChallenges.draft || lateChallenges.lockedBanners !== 0) throw new Error(`seeded challenge unlocks wrong: ${JSON.stringify(lateChallenges)}`);
      await cdp.eval(`location.hash = '#/challenges/bounties'`);
      await waitFor(() => cdp.eval(`document.querySelectorAll('.bounty-card').length === 3`), 4000, 'bounty board unlocked in seeded save');
      const seededBounties = await cdp.eval(`({ cards: document.querySelectorAll('.bounty-card').length, locked: !!document.querySelector('.bounty-board .locked-banner'), labels: [...document.querySelectorAll('.bounty-card .bounty-title b')].map(e => e.innerText) })`);
      if (seededBounties.cards !== 3 || seededBounties.locked || seededBounties.labels.some((x) => !x)) throw new Error(`seeded bounty board wrong: ${JSON.stringify(seededBounties)}`);
      log('   progression unlocks: seeded acts open Training Grounds, Champions Hall, Draft Trial, Weekly Challenge and 3 Bounty contracts');
      await shot('12a-bounties');
      // Side trials unlocked by the seeded clears should open in the shared warband picker.
      await cdp.eval(`location.hash = '#/squad/trial-escape'`);
      await waitFor(() => cdp.eval(`(document.querySelector('.stage-head h1')?.textContent || '') === 'The Frozen Escape'`), 5000, 'escape trial picker');
      const trialObj = await cdp.eval(`({ obj: document.querySelector('.objective-line')?.innerText || '', kicker: document.querySelector('.stage-head .kicker')?.innerText || '', back: document.querySelector('.squad-screen .back')?.getAttribute('href') || '', nav: document.querySelector('.top-nav .top-link.active')?.dataset.nav || '' })`);
      if (!/gate/i.test(trialObj.obj) || !/Side Trial/i.test(trialObj.kicker) || trialObj.back !== '#/challenges/trials' || trialObj.nav !== '') throw new Error(`escape trial picker wrong: ${JSON.stringify(trialObj)}`);
      log('   side trial picker: The Frozen Escape unlocked, escape objective shown');
      await cdp.eval(`location.hash = '#/squad/trial-runes'`);
      await waitFor(() => cdp.eval(`(document.querySelector('.stage-head h1')?.textContent || '') === 'The Shattered Runes'`), 5000, 'runes trial picker');
      const runesObj = await cdp.eval(`({ obj: document.querySelector('.objective-line')?.innerText || '', kicker: document.querySelector('.stage-head .kicker')?.innerText || '' })`);
      if (!/runes/i.test(runesObj.obj) || !/Side Trial/i.test(runesObj.kicker)) throw new Error(`runes trial picker wrong: ${JSON.stringify(runesObj)}`);
      log('   side trial picker: The Shattered Runes unlocked, capture objective shown');
      await cdp.eval(`location.hash = '#/squad/trial-flag'`);
      await waitFor(() => cdp.eval(`(document.querySelector('.stage-head h1')?.textContent || '') === 'The Twin Banners'`), 5000, 'flag trial picker');
      const flagObj = await cdp.eval(`({ obj: document.querySelector('.objective-line')?.innerText || '', kicker: document.querySelector('.stage-head .kicker')?.innerText || '' })`);
      if (!/banner/i.test(flagObj.obj) || !/Side Trial/i.test(flagObj.kicker)) throw new Error(`flag trial picker wrong: ${JSON.stringify(flagObj)}`);
      log('   side trial picker: The Twin Banners unlocked, capture the flag objective shown');
      await cdp.eval(`location.hash = '#/squad/trial-hill'`);
      await waitFor(() => cdp.eval(`(document.querySelector('.stage-head h1')?.textContent || '') === 'The Highmaul Throne'`), 5000, 'hill trial picker');
      const hillObj = await cdp.eval(`({ obj: document.querySelector('.objective-line')?.innerText || '', kicker: document.querySelector('.stage-head .kicker')?.innerText || '' })`);
      if (!/hill/i.test(hillObj.obj) || !/Side Trial/i.test(hillObj.kicker)) throw new Error(`hill trial picker wrong: ${JSON.stringify(hillObj)}`);
      log('   side trial picker: The Highmaul Throne unlocked, king of the hill objective shown');
      await cdp.eval(`location.hash = '#/squad/trial-siege'`);
      await waitFor(() => cdp.eval(`(document.querySelector('.stage-head h1')?.textContent || '') === 'The Broken Rampart'`), 5000, 'siege trial picker');
      const siegeObj = await cdp.eval(`({ obj: document.querySelector('.objective-line')?.innerText || '', waves: document.querySelector('.wave-note')?.innerText || '', kicker: document.querySelector('.stage-head .kicker')?.innerText || '' })`);
      if (!/7 rounds/i.test(siegeObj.obj) || !/round 3/i.test(siegeObj.waves) || !/Side Trial/i.test(siegeObj.kicker)) throw new Error(`siege trial picker wrong: ${JSON.stringify(siegeObj)}`);
      log('   side trial picker: The Broken Rampart unlocked, survive 7 rounds + waves shown');
      await cdp.eval(`location.hash = '#/squad/gauntlet'`);
      await waitFor(() => cdp.eval(`(document.querySelector('.stage-head h1')?.textContent || '') === 'The Endless Gauntlet'`), 5000, 'gauntlet picker');
      const gauntletPicker = await cdp.eval(`({ kicker: document.querySelector('.stage-head .kicker')?.innerText || '', enabled: !document.querySelector('#begin-btn')?.disabled, picked: document.querySelectorAll('.roster-card.pick.selected').length, back: document.querySelector('.squad-screen .back')?.getAttribute('href') || '', nav: document.querySelector('.top-nav .top-link.active')?.dataset.nav || '' })`);
      if (!/Endless Gauntlet/i.test(gauntletPicker.kicker) || !gauntletPicker.enabled || gauntletPicker.picked !== 4 || gauntletPicker.back !== '#/challenges/endless' || gauntletPicker.nav !== '') {
        throw new Error(`gauntlet picker wrong: ${JSON.stringify(gauntletPicker)}`);
      }
      log('   endless gauntlet: picker unlocked with auto-picked warband');
      await cdp.eval(`location.hash = '#/squad/fel-reaver'`);
      await waitFor(() => cdp.eval(`(document.querySelector('.stage-head h1')?.textContent || '') === 'Fel Reaver'`), 5000, 'world boss picker');
      const wbPicker = await cdp.eval(`({ kicker: document.querySelector('.stage-head .kicker')?.innerText || '', enemies: document.querySelectorAll('.enemy-list li').length, picked: document.querySelectorAll('.roster-card.pick.selected').length, enabled: !document.querySelector('#begin-btn')?.disabled, obj: document.querySelector('.objective-line')?.innerText || '', back: document.querySelector('.squad-screen .back')?.getAttribute('href') || '', nav: document.querySelector('.top-nav .top-link.active')?.dataset.nav || '' })`);
      if (!/World Boss/i.test(wbPicker.kicker) || wbPicker.enemies !== 1 || wbPicker.picked !== 4 || !wbPicker.enabled || !/Fel Reaver/i.test(wbPicker.obj) || wbPicker.back !== '#/challenges/worldboss' || wbPicker.nav !== '') {
        throw new Error(`world boss picker wrong: ${JSON.stringify(wbPicker)}`);
      }
      log('   world boss: Fel Reaver picker unlocked, solo enemy, 4-boss warband ready');
      await cdp.eval(`location.hash = '#/squad/oondasta'`);
      await waitFor(() => cdp.eval(`(document.querySelector('.stage-head h1')?.textContent || '') === 'Oondasta'`), 5000, 'Oondasta picker');
      const oonPicker = await cdp.eval(`({ enemies: document.querySelectorAll('.enemy-list li').length, enabled: !document.querySelector('#begin-btn')?.disabled, back: document.querySelector('.squad-screen .back')?.getAttribute('href') || '' })`);
      if (oonPicker.enemies !== 1 || !oonPicker.enabled || oonPicker.back !== '#/challenges/worldboss') throw new Error(`Oondasta picker wrong: ${JSON.stringify(oonPicker)}`);
      await cdp.eval(`location.hash = '#/squad/sha-of-anger'`);
      await waitFor(() => cdp.eval(`(document.querySelector('.stage-head h1')?.textContent || '') === 'Sha of Anger'`), 5000, 'Sha picker');
      const shaPicker = await cdp.eval(`({ enemies: document.querySelectorAll('.enemy-list li').length, enabled: !document.querySelector('#begin-btn')?.disabled })`);
      if (shaPicker.enemies !== 1 || !shaPicker.enabled) throw new Error(`Sha of Anger picker wrong: ${JSON.stringify(shaPicker)}`);
      log('   world bosses: Oondasta and Sha of Anger pickers unlocked (solo duels)');
      await cdp.eval(`location.hash = '#/squad/ulduar'`);
      await waitFor(() => cdp.eval(`!!document.querySelector('#begin-btn')`), 6000, 'Ulduar picker');
      await sleep(400);
      const late = await cdp.eval(`({ title: document.querySelector('.stage-head h1').textContent, cards: document.querySelectorAll('.roster-card.pick').length, enemies: document.querySelectorAll('.enemy-list li').length, picked: document.querySelectorAll('.roster-card.pick.selected').length, exploit: document.querySelector('.weak-line')?.innerText || '' })`);
      log('  ', JSON.stringify({ ...late, exploit: late.exploit.slice(0, 70) }));
      if (late.title !== 'Ulduar' || late.cards !== 11 || late.enemies !== 5) throw new Error(`Ulduar picker wrong: ${JSON.stringify(late)}`);
      const ascUi = await cdp.eval(`({ medallions: document.querySelectorAll('.roster-card.pick .medallion.ascended').length, tags: document.querySelectorAll('.ascend-tag').length, notes: document.querySelectorAll('.ascend-note').length })`);
      if (ascUi.medallions < 1 || ascUi.tags < 1 || ascUi.notes < 1) throw new Error(`ascension UI missing on picker: ${JSON.stringify(ascUi)}`);
      log('   ascension UI: patchwerk (Link 100) shows gold medallion + tag');
      // Act 4's picker should explain the capture objective.
      await cdp.eval(`location.hash = '#/squad/ahnqiraj'`);
      await waitFor(() => cdp.eval(`(document.querySelector('.stage-head h1')?.textContent || '') === "Ahn'Qiraj"`), 5000, 'Ahn\'Qiraj picker');
      const capObj = await cdp.eval(`document.querySelector('.objective-line')?.innerText || ''`);
      if (!/runes/i.test(capObj)) throw new Error(`capture objective not explained on picker: ${capObj}`);
      // Act 5's picker should list its reinforcement waves.
      await cdp.eval(`location.hash = '#/squad/four-winds'`);
      await waitFor(() => cdp.eval(`(document.querySelector('.stage-head h1')?.textContent || '') === 'Throne of the Four Winds'`), 5000, 'Four Winds picker');
      const waveNote = await cdp.eval(`document.querySelector('.wave-note:not(.ally-note)')?.innerText || ''`);
      if (!/round 3/i.test(waveNote) || !/round 5/i.test(waveNote)) throw new Error(`wave note missing on Four Winds picker: ${waveNote}`);
      const rescueNote = await cdp.eval(`document.querySelector('.wave-note.ally-note')?.innerText || ''`);
      if (!/Rescue mission/i.test(rescueNote) || !/weak, enemies will target them/i.test(rescueNote) || !/survives to join/i.test(rescueNote)) throw new Error(`rescue ally note missing on Four Winds picker: ${rescueNote}`);
      log('   picker objectives: capture text + reinforcement waves + weak rescue ally note shown');
      await cdp.eval(`location.hash = '#/squad/ulduar'`);
      await waitFor(() => cdp.eval(`(document.querySelector('.stage-head h1')?.textContent || '') === 'Ulduar'`), 5000, 'Ulduar picker again');
      await sleep(200);
      // Trade the auto-picked starters for a late-game warband.
      await cdp.eval(`(() => {
        // The picker re-renders on every click, so re-query each time.
        for (let guard = 0; guard < 12 && document.querySelector('.roster-card.pick.selected'); guard++) {
          document.querySelector('.roster-card.pick.selected').click();
        }
        for (const id of ['yogg', 'illidan', 'thunderaan', 'lichking']) document.querySelector('.roster-card.pick[data-boss="' + id + '"]').click();
      })()`);
      await sleep(250);
      const chosen = await cdp.eval(`[...document.querySelectorAll('.roster-card.pick.selected')].map(e => e.dataset.boss)`);
      if ([...chosen].sort().join(',') !== 'illidan,lichking,thunderaan,yogg') throw new Error(`late-game pick failed: ${chosen}`);
      // Equip the Timeless Hourglass relic on Yogg-Saron and confirm it persists.
      const relicSelectCount = await cdp.eval(`document.querySelectorAll('select[data-relic]').length`);
      if (relicSelectCount !== 4) throw new Error(`expected 4 relic selects, got ${relicSelectCount}`);
      await cdp.eval(`(() => { const sel = document.querySelector('select[data-relic="yogg"]'); sel.value = 'hourglass'; sel.dispatchEvent(new Event('change', { bubbles: true })); })()`);
      await sleep(220);
      const relicEq = await cdp.eval(`({ saved: JSON.parse(localStorage.getItem('conquest-of-azeroth.save.v1') || '{}').equipment, selected: document.querySelector('select[data-relic="yogg"]')?.value })`);
      if (!relicEq.saved || relicEq.saved.yogg !== 'hourglass' || relicEq.selected !== 'hourglass') {
        throw new Error(`relic equip failed: ${JSON.stringify(relicEq)}`);
      }
      log('   relic equipped: yogg -> Timeless Hourglass');
      const itemSelectCount = await cdp.eval(`document.querySelectorAll('select[data-item]').length`);
      if (itemSelectCount !== 4) throw new Error(`expected 4 item selects, got ${itemSelectCount}`);
      await cdp.eval(`(() => { const sel = document.querySelector('select[data-item="yogg"]'); sel.value = 'potion'; sel.dispatchEvent(new Event('change', { bubbles: true })); })()`);
      await sleep(220);
      const itemEq = await cdp.eval(`({ saved: JSON.parse(localStorage.getItem('conquest-of-azeroth.save.v1') || '{}').itemEquip, selected: document.querySelector('select[data-item="yogg"]')?.value })`);
      if (!itemEq.saved || itemEq.saved.yogg !== 'potion' || itemEq.selected !== 'potion') {
        throw new Error(`item equip failed: ${JSON.stringify(itemEq)}`);
      }
      log('   item equipped: yogg -> Potion');
      await checkPortraits('Ulduar picker', 16); // 11 roster cards + 5 enemy rows
      await shot('12-squad-ulduar');

      await cdp.eval(`document.querySelector('#begin-btn').click()`);
      await waitFor(() => cdp.eval(`!!document.querySelector('#board')`), 5000, 'Ulduar battle');
      await waitFor(() => cdp.eval(`(() => { const { app } = window.__conquest; return !!(app.battle && app.ui && app.battle.activeUid && (app.ui.busy === false || app.battle.result)); })()`), 9000, 'Ulduar first turn');
      await sleep(350);
      const ulduar = await cdp.eval(`(() => { const { app } = window.__conquest; const c = document.querySelector('#board'); return { enemies: app.battle.units.filter(u => u.team === 'enemy').map(u => u.bossId).sort().join(','), players: app.battle.units.filter(u => u.team === 'player').map(u => u.bossId).join(','), round: app.battle.round, map: app.battle.w + 'x' + app.battle.h, canvas: c.width + 'x' + c.height }; })()`);
      log('  ', JSON.stringify(ulduar));
      if (ulduar.enemies !== 'cultist,cultist,ghoul,stormcaller,yogg') throw new Error(`Ulduar enemies wrong: ${ulduar.enemies}`);
      if (ulduar.players !== 'yogg,illidan,thunderaan,lichking') throw new Error(`Ulduar warband wrong: ${ulduar.players}`);
      if (ulduar.map !== '11x9' || ulduar.canvas !== '704x576') throw new Error(`variable map canvas wrong: ${JSON.stringify({ map: ulduar.map, canvas: ulduar.canvas })}`);
      log('   variable map: Ulduar is 11×9 with a 704×576 canvas');
      const relicBattle = await cdp.eval(`(() => { const { app } = window.__conquest; const u = app.battle.units.find(x => x.team === 'player' && x.bossId === 'yogg'); const save = JSON.parse(localStorage.getItem('conquest-of-azeroth.save.v1') || '{}'); return u ? { relicId: u.relicId, cd: u.skillCdMax, itemId: u.itemId, potionStock: save.items?.potion } : null; })()`);
      if (!relicBattle || relicBattle.relicId !== 'hourglass' || relicBattle.cd !== 2) throw new Error(`relic not applied in battle: ${JSON.stringify(relicBattle)}`);
      if (relicBattle.itemId !== 'potion' || relicBattle.potionStock !== 0) throw new Error(`item not applied/consumed in battle: ${JSON.stringify(relicBattle)}`);
      log('   relic applied in battle: yogg skill cooldown 3 -> 2 · Potion held and consumed (stock 1 -> 0)');
      await checkPortraits('Ulduar battle', 7);
      await shot('13-battle-ulduar');

      // If Yogg-Saron gets a turn, try to show the cone targeting preview.
      let coneShot = false;
      for (let i = 0; i < 60 && !coneShot; i++) {
        const st = await snap();
        if (st.none || st.result) break;
        if (st.busy || st.team !== 'player') { await sleep(120); continue; }
        if (st.uid === 'p0') {
          const target = await cdp.eval(`(() => { const { app, rules: R } = window.__conquest; const st = app.battle; const u = R.activeUnit(st); if (!u) return null; const t = R.skillTargets(st, u.uid); return t.length ? [t[0].x, t[0].y] : null; })()`);
          if (target) {
            await cdp.eval(`document.querySelector('#btn-skill').click()`);
            await sleep(180);
            const m = await snap();
            if (m.mode === 'skill') {
              await hoverTile(target[0], target[1]);
              await sleep(280);
              await shot('14-cone-preview');
              await pressEsc();
              await sleep(140);
              coneShot = true;
              break;
            }
          }
        }
        // Skip this unit's turn so play reaches Yogg quickly.
        await cdp.eval(`document.querySelector('#btn-end').click()`);
        await sleep(450);
      }
      log(`   cone preview screenshot: ${coneShot ? 'captured' : 'not reached (ok)'}`);
    } else {
      log('5. Battle lost in all attempts — skipping progression checks');
    }

    // -----------------------------------------------------------------------
    log('9. Console progress reset (testing helper)');
    const resetReturn = await cdp.eval(`(() => { const r = window.__conquestReset && window.__conquestReset(); const s = JSON.parse(localStorage.getItem('conquest-of-azeroth.save.v1') || '{}'); return { returned: !!r, cleared: s.cleared?.length, prefights: s.prefights?.length, roster: Object.keys(s.roster || {}).length }; })()`);
    if (!resetReturn.returned || resetReturn.cleared !== 0 || resetReturn.prefights !== 0 || resetReturn.roster !== 3) {
      throw new Error(`console reset failed: ${JSON.stringify(resetReturn)}`);
    }
    await waitFor(() => cdp.eval(`!!document.querySelector('.map-realm .town-map .town-node')`), 4000, 'town after reset');
    await sleep(250);
    const resetUi = await cdp.eval(`({ town: !!document.querySelector('.map-realm .town-map'), nodes: document.querySelectorAll('.map-realm .town-node').length, mission: document.querySelector('.map-realm .town-node-primary b')?.innerText || '', activeNav: document.querySelector('.top-nav .top-link.active')?.dataset.nav || '' })`);
    if (!resetUi.town || resetUi.nodes !== 14 || !/Act 1 · The Molten Core/i.test(resetUi.mission) || resetUi.activeNav !== 'town') throw new Error(`town after reset looks wrong: ${JSON.stringify(resetUi)}`);
    await cdp.eval(`location.hash = '#/warband'`);
    await waitFor(() => cdp.eval(`!!document.querySelector('.map-warband .roster-strip .roster-card')`), 3000, 'warband tab after reset');
    const resetRoster = await cdp.eval(`document.querySelectorAll('.roster-strip .roster-card').length`);
    if (resetRoster !== 3) throw new Error(`warband after reset shows ${resetRoster}, expected 3`);
    log('   __conquestReset(): wiped active slot and returned to the fresh Town map');

    log('\nErrors captured:', errors.length ? '\n  ' + errors.join('\n  ') : 'none');
    if (errors.length) throw new Error(`${errors.length} console/runtime error(s) captured`);
    if (finalResult !== 'win') throw new Error('The autoplayed warband could not clear Act 1');
    log(`\nSMOKE OK (${finalResult})`);
  } finally {
    if (cdp) {
      try { await cdp.send('Browser.close'); } catch { /* ignore */ }
      cdp.close();
    }
    chrome.kill();
    if (server) server.kill();
    if (!KEEP) {
      await sleep(200);
      await fsp.rm(userDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}

main().catch((err) => {
  console.error('\nSMOKE FAILED:', err.message);
  process.exit(1);
});
