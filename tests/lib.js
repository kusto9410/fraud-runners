'use strict';
// Shared by every check: open a folder or an address at phone size with touch, collect page errors.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.woff2': 'font/woff2' };

function serve(root) {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(root, path.normalize(p));
      if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(f).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

// target: an address, a site folder, or a checkout (its public/ is used). Returns { base, stop }.
async function site(target) {
  target = target || '.';
  if (/^https?:\/\//.test(target)) return { base: target.replace(/\/+$/, '') + '/', where: target, stop: async () => {} };
  let root = path.resolve(target);
  if (fs.existsSync(path.join(root, 'public', 'index.html'))) root = path.join(root, 'public');
  if (!fs.existsSync(path.join(root, 'index.html'))) throw new Error('no index.html in ' + root);
  const srv = await serve(root);
  return { base: `http://127.0.0.1:${srv.address().port}/`, where: root, stop: () => new Promise(r => srv.close(r)) };
}

async function browser() { return chromium.launch({ headless: true }); }

// A phone-sized page on `base` + query. errors collects page errors, console errors and failed requests.
async function phone(b, base, query) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 160)); });
  page.on('requestfailed', r => errors.push('failed: ' + r.url().slice(-80)));
  page.on('response', r => { if (r.status() >= 400 && !/\/(collect|scores)\b/.test(r.url())) errors.push(r.status() + ': ' + r.url().slice(-80)); });
  let loaded = true;
  try { await page.goto(base + (query || ''), { waitUntil: 'load', timeout: 15000 }); } catch (e) { loaded = false; errors.push('load: ' + e.message.split('\n')[0]); }
  return { page, errors, loaded, close: () => ctx.close() };
}

const state = page => page.evaluate(() => { try { return window.GAME && typeof GAME.state === 'function' ? JSON.parse(JSON.stringify(GAME.state())) : null; } catch (e) { return { threw: e.message }; } });
const build = page => page.evaluate(() => (window.GAME && GAME.BUILD != null ? String(GAME.BUILD) : null));

// The three first-screen choices, found by their words (story owns the exact labels).
const BUTTONS = { start: /start/i, join: /join/i, practise: /practi[sc]e|ghost/i };
async function buttons(page) {
  const r = {};
  const IDS = { start: '#bstart', join: '#bjoin', practise: '#bghost' };
  for (const k in BUTTONS) r[k] = await page.locator(IDS[k]).filter({ visible: true }).count().catch(() => 0) > 0 || await page.locator('button', { hasText: BUTTONS[k] }).filter({ visible: true }).count().catch(() => 0) > 0;
  return r;
}
// Start a ghost round: tap "Practise against a ghost"; returns state() once phase is 'play' (or the last state seen).
async function practise(page) {
  let st = await state(page);
  for (let i = 0; i < 3 && !(st && st.phase === 'play'); i++) {
    let b = page.locator('#bghost').filter({ visible: true }).first();
    if (!(await b.count().catch(() => 0))) b = page.locator('button', { hasText: BUTTONS.practise }).filter({ visible: true }).first();
    if (await b.count().catch(() => 0)) await b.tap({ timeout: 2000 }).catch(() => {}); else await page.touchscreen.tap(195, 420).catch(() => {});
    await page.waitForTimeout(600); st = await state(page);
  }
  return st;
}

module.exports = { buttons, practise, site, browser, phone, state, build };
