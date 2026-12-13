#!/usr/bin/env node
'use strict';
// smoke.js [folder|address] [expected build]
// Loads the game at phone size and checks the harness contract. Prints one JSON line starting with the build.
// Exit 1 if any check fails. Run: NODE_PATH=/home/kusto/.local/lib/node_modules node tests/smoke.js <target>
const fs = require('fs'), path = require('path');
const { site, browser, phone, state, build, buttons, practise } = require('./lib');
const KEYS = ['phase', 'level', 'stash', 'exposure', 'actor', 'sources', 'shelters', 'hazards', 'carriers', 'bait', 'rival'];
const SOURCES = ['chequing', 'savings', 'vault'], RIVAL = ['stash', 'x', 'y', 'connected', 'ghost'];
const LISTS = ['sources', 'shelters', 'hazards', 'carriers', 'bait'];

(async () => {
  const t0 = Date.now(), fails = [], want = process.argv[3];
  let s, b;
  try { s = await site(process.argv[2]); } catch (e) { console.log(JSON.stringify({ build: null, check: 'smoke', ok: false, fails: [e.message] })); process.exit(1); }
  b = await browser();
  const g = await phone(b, s.base, '');
  const { page, errors } = g;
  await page.waitForTimeout(800);
  const bld = await build(page);
  if (!g.loaded) fails.push('page did not load');
  if (!bld) fails.push('GAME.BUILD missing');
  else if (want && bld !== want) fails.push(`BUILD is ${bld}, expected ${want}`);

  // assets(): a list, each entry with kind, id, label
  const a = await page.evaluate(() => {
    try {
      if (!window.GAME || typeof GAME.assets !== 'function') return { note: 'GAME.assets missing' };
      const l = GAME.assets();
      if (!Array.isArray(l)) return { note: 'GAME.assets() is not a list' };
      const kinds = {}, bad = [], ids = {}, dup = [];
      l.forEach((x, i) => {
        if (!x || !x.kind || x.id == null || x.label == null) bad.push(x && x.id != null ? String(x.id) : '#' + i);
        else { kinds[x.kind] = (kinds[x.kind] || 0) + 1; const k = x.kind + '/' + x.id; if (ids[k]) dup.push(k); ids[k] = 1; }
      });
      return { n: l.length, kinds, bad, dup, levels: l.filter(x => x && x.kind === 'level').map(x => String(x.id)) };
    } catch (e) { return { note: 'GAME.assets() threw: ' + e.message }; }
  });
  if (a.note) fails.push(a.note);
  else { if (!a.n) fails.push('assets() is empty'); if (a.bad.length) fails.push('assets without kind/id/label: ' + a.bad.slice(0, 5).join(',')); if (a.dup.length) fails.push('duplicate asset ids: ' + a.dup.slice(0, 5).join(',')); }

  // state(): agreed shape
  const shape = (st, tag) => {
    if (!st) return fails.push(tag + ': GAME.state() missing');
    if (st.threw) return fails.push(tag + ': GAME.state() threw: ' + st.threw);
    const miss = KEYS.filter(k => !(k in st));
    if (miss.length) fails.push(tag + ': state() lacks ' + miss.join(','));
    for (const k of LISTS) if (k in st && !Array.isArray(st[k])) fails.push(tag + `: state().${k} is not a list`);
    if (st.actor && (typeof st.actor.x !== 'number' || typeof st.actor.y !== 'number')) fails.push(tag + ': actor has no numeric x,y');
    if (st.rival) { const m = RIVAL.filter(k => !(k in st.rival)); if (m.length) fails.push(tag + ': rival lacks ' + m.join(',')); }
    if (tag === 'in play' && Array.isArray(st.sources)) { const ids = st.sources.map(x => x.id), m = SOURCES.filter(k => !ids.includes(k)); if (m.length) fails.push('in play: sources lack ' + m.join(',') + ' (have ' + ids.join(',') + ')'); }
    if ('exposure' in st && (typeof st.exposure !== 'number' || st.exposure < 0 || st.exposure > 100)) fails.push(tag + ': exposure not 0..100: ' + st.exposure);
  };
  const st0 = await state(page);
  shape(st0, 'first screen');
  if ((await page.evaluate(() => (window.GAME ? typeof GAME.report : 'none'))) !== 'function') fails.push('GAME.report missing');

  // the first input does something: tap the middle (twice at most), expect phase 'play' or a changed state
  const out = path.join(process.cwd(), 'shots'); fs.mkdirSync(out, { recursive: true });
  const tag = String(bld || 'nobuild').replace(/[^\w.-]/g, '_');
  await page.screenshot({ path: path.join(out, `smoke-${tag}-1-first.png`) }).catch(() => {});
  const btn = await buttons(page);
  for (const k in btn) if (!btn[k]) fails.push(`first screen: no visible "${k}" button`);
  const st1 = await practise(page);
  if (!st1 || st1.phase !== 'play') fails.push('tapping Practise did not reach phase play (phase ' + (st1 && st1.phase) + ')');
  shape(st1, 'in play');
  await page.screenshot({ path: path.join(out, `smoke-${tag}-2-after-tap.png`) }).catch(() => {});
  await g.close();

  // ?goto=<id>: each level id from assets() must open at that level without errors (first 6)
  const gotos = {};
  for (const id of (a.levels || []).slice(0, 6)) {
    const p = await phone(b, s.base, '?goto=' + encodeURIComponent(id));
    await p.page.waitForTimeout(500);
    let st = await state(p.page);
    if (st && st.phase !== 'play') st = await practise(p.page);
    gotos[id] = st && !st.threw ? String(st.level) : null;
    if (!st || String(st.level) !== id) fails.push(`?goto=${id} opened level ${st && st.level}`);
    for (const e of p.errors) errors.push(`goto ${id}: ` + e);
    await p.close();
  }
  if (a.levels && !a.levels.length) fails.push("no assets of kind 'level', so ?goto is unchecked");

  const errs = [...new Set(errors)];
  if (errs.length) fails.push(errs.length + ' page error(s)');
  console.log(JSON.stringify({ build: bld, check: 'smoke', ok: !fails.length, target: s.where, assets: a.n == null ? null : a.n, kinds: a.kinds || {},
    buttons: btn, phase_first: st0 && st0.phase, phase_after_tap: st1 && st1.phase, goto: gotos, fails, errors: errs.slice(0, 6), ms: Date.now() - t0 }));
  await b.close(); await s.stop();
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log(JSON.stringify({ build: null, check: 'smoke', ok: false, fails: ['script error: ' + e.message] })); process.exit(1); });
