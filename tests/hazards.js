#!/usr/bin/env node
'use strict';
// hazards.js [folder|address] [still|move] [secs]
// One ghost round watched through GAME.state() every 50ms.
//   still: tap the vault once and never move again, leave every money bag alone. Hazards must land.
//   move:  hop to another open account whenever a new hazard shows, tap every money bag. Hazards must be avoidable.
// Per hazard kind: seen (launched) and landed (a money bag left the crook while it was out).
// Bags: tapped ones must pay back, untapped ones must raise the rival's loot. One JSON line, build first. Run ALONE.
const fs = require('fs'), path = require('path');
const { site, browser, phone, state, build, practise } = require('./lib');

(async () => {
  const mode = process.argv[3] === 'move' ? 'move' : 'still', maxSecs = +process.argv[4] || 70;
  const s = await site(process.argv[2]), b = await browser(), g = await phone(b, s.base, ''), { page, errors } = g;
  await page.waitForTimeout(600);
  const bld = await build(page);
  const cfg = await page.evaluate(() => { try { const h = (DATA.levels.hazards || (DATA.levels.round || {}).hazards || {}); return { gapCalm: h.gapCalm, gapHot: h.gapHot, otpWarn: (h.otp || {}).warn, captchaWarn: (h.captcha || {}).warn }; } catch (e) { return null; } });
  let st = await practise(page);
  const kinds = {}, seen = {}, bags = { out: 0, tapped: 0, paidBack: 0, left: 0, toRival: 0, held: 0 };
  const K = k => (kinds[k] = kinds[k] || { seen: 0, landed: 0, warned: 0 });
  let prev = st, prevHaz = [], nBags = 0, on = null, taps = 0, peak = 0, pendingTap = null, watch = [];
  const hopTo = async src => { await page.touchscreen.tap(src.x, src.y).catch(() => {}); taps++; on = src.id; };
  const t0 = Date.now();
  if (st && st.phase === 'play') { const v = st.sources.find(x => x.id === 'vault') || st.sources[0]; if (v) await hopTo(v); }
  while (st && st.phase === 'play' && Date.now() - t0 < maxSecs * 1000) {
    await page.waitForTimeout(50);
    st = await state(page); if (!st || st.phase !== 'play') break;
    peak = Math.max(peak, st.exposure || 0);
    let fresh = false;
    for (const h of st.hazards || []) { if (!seen[h.id]) { seen[h.id] = h.kind; K(h.kind).seen++; fresh = true; } if (h.warn && seen[h.id] !== 'w') { K(h.kind).warned++; seen[h.id] = 'w'; } }
    // a new own bag means a hit: blame the captcha that just vanished, else the otp in flight, else the last hazard seen
    const own = (st.carriers || []).filter(c => c.own !== false);
    if (own.length > nBags) {
      const gone = prevHaz.filter(h => !(st.hazards || []).some(x => x.id === h.id));
      const cap = gone.find(h => h.kind === 'captcha'), otp = (st.hazards || []).concat(gone).find(h => h.kind === 'otp');
      K(cap ? 'captcha' : otp ? 'otp' : 'unknown').landed++;
      bags.out++; bags.held += own[own.length - 1].holds || 0;
      const c = own[own.length - 1];
      if (mode === 'move') { await page.touchscreen.tap(c.x, c.y).catch(() => {}); bags.tapped++; pendingTap = { stash: st.stash, holds: c.holds, at: Date.now() }; }
      else { bags.left++; watch.push({ rival: st.rival.stash, holds: c.holds, at: Date.now() }); }
    }
    if (pendingTap && Date.now() - pendingTap.at > 250) { const s2 = await state(page); if (s2 && s2.stash - pendingTap.stash >= 0.5 * pendingTap.holds) bags.paidBack++; pendingTap = null; }
    for (const w of watch.slice()) if (Date.now() - w.at > 2200) { if (st.rival.stash - w.rival >= 0.3 * w.holds + 62 * 2.2 * 1.4) bags.toRival++; else if (st.rival.stash - w.rival >= 0.3 * w.holds) bags.toRivalMaybe = (bags.toRivalMaybe || 0) + 1; watch.splice(watch.indexOf(w), 1); }
    nBags = own.length; prevHaz = st.hazards || [];
    if (mode === 'move' && fresh) {
      const locked = (st.hazards || []).filter(h => h.target).map(h => h.target);
      const next = (st.sources || []).filter(x => x.id !== on && x.open !== false && !locked.includes(x.id)).sort((p, q) => q.value - p.value)[0]
        || (st.sources || []).find(x => x.id !== on);
      if (next) await hopTo(next);
    } else if (mode === 'move' && !st.actor.air && on && (st.sources.find(x => x.id === on) || {}).open === false && !(st.hazards || []).length) {
      const next = st.sources.filter(x => x.open !== false).sort((p, q) => q.value - p.value)[0]; if (next) await hopTo(next);
    }
    prev = st;
  }
  const secs = +((Date.now() - t0) / 1000).toFixed(1);
  await page.waitForTimeout(500);
  const end = await state(page) || {};
  const out = path.join(process.cwd(), 'shots'); fs.mkdirSync(out, { recursive: true });
  await page.screenshot({ path: path.join(out, `hazards-${String(bld).replace(/[^\w.-]/g, '_')}-${mode}-end.png`) }).catch(() => {});
  const total = Object.values(kinds).reduce((n, k) => n + k.landed, 0), launched = Object.values(kinds).reduce((n, k) => n + k.seen, 0);
  const fails = [];
  if (!launched) fails.push('no hazard appeared in the round');
  if (mode === 'still') for (const k of ['captcha', 'otp']) { if (!kinds[k]) fails.push(k + ' never appeared'); else if (!kinds[k].landed) fails.push(`${k}: standing still was never caught (0/${kinds[k].seen})`); }
  if (mode === 'move' && launched && total / launched > 0.34) fails.push(`moving still got caught ${total}/${launched}`);
  if (mode === 'move' && bags.tapped && bags.paidBack < bags.tapped) fails.push(`bag tapped ${bags.tapped}, paid back ${bags.paidBack}`);
  if (mode === 'still' && bags.left && !bags.toRival && !bags.toRivalMaybe) fails.push(`untapped bags ${bags.left}, none seen reaching the rival`);
  const errs = [...new Set(errors)];
  bags.held = Math.round(bags.held);
  const mine = +(end.stash != null ? end.stash : prev.stash) || 0, theirs = +((end.rival || prev.rival || {}).stash) || 0;
  const line = { build: bld, check: 'hazards:' + mode, cfg, ok: !fails.length && !errs.length, secs, loot: mine, rivalLoot: theirs, peakSuspicion: peak, taps, kinds, bags, fails, errors: errs.slice(0, 6) };
  fs.mkdirSync(path.join(process.cwd(), 'reports'), { recursive: true });
  fs.appendFileSync(path.join(process.cwd(), 'reports', 'runs.jsonl'), JSON.stringify({ build: bld, run: Math.random().toString(36).slice(2, 8), source: 'bot:' + (mode === 'still' ? 'standstill' : 'keepmoving'),
    stage: 'round', outcome: mine > theirs ? 'won' : mine < theirs ? 'lost' : 'draw', secs, score: mine, loot: mine, rivalLoot: theirs, hits: total, hazards: launched, bagsLost: bags.left, bagsTackled: bags.paidBack, peakSuspicion: peak, mode: 'ghost' }) + '\n');
  console.log(JSON.stringify(line));
  await b.close(); await s.stop();
  process.exit(line.ok ? 0 : 1);
})().catch(e => { console.log(JSON.stringify({ build: null, check: 'hazards', ok: false, fails: ['script error: ' + e.message] })); process.exit(1); });
