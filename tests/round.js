#!/usr/bin/env node
'use strict';
// round.js [folder|address] [greedy|vault|idle] [maxSecs]
// Plays one ghost round to the end screen through GAME.state(), then checks the end screen and "Go again".
// greedy: hop to the richest open source; vault: sit on the vault; idle: start and do nothing.
// Prints one play record (JSON, build first) and appends it to reports/runs.jsonl. Run ALONE for the clock number.
const fs = require('fs'), path = require('path');
const { site, browser, phone, state, build, practise } = require('./lib');

(async () => {
  const style = process.argv[3] || 'greedy', maxSecs = +process.argv[4] || 75, fails = [];
  const s = await site(process.argv[2]), b = await browser(), g = await phone(b, s.base, ''), { page, errors } = g;
  await page.waitForTimeout(600);
  const bld = await build(page);
  let st = await practise(page);
  if (!st || st.phase !== 'play') fails.push('could not start a ghost round (phase ' + (st && st.phase) + ')');
  const t0 = Date.now(); let taps = 0, peak = 0, last = st, on = null;
  while (st && st.phase === 'play' && Date.now() - t0 < maxSecs * 1000) {
    last = st; peak = Math.max(peak, +st.exposure || 0);
    if (style !== 'idle') {
      const open = (st.sources || []).filter(x => x.open !== false && typeof x.x === 'number');
      const pick = style === 'vault' ? open.find(x => x.id === 'vault') || open[0] : open.slice().sort((p, q) => (q.value || 0) - (p.value || 0))[0];
      if (pick && pick.id !== on) { await page.touchscreen.tap(pick.x, pick.y).catch(() => {}); taps++; on = pick.id; }
      else if (!pick) on = null;
    }
    await page.waitForTimeout(250); st = await state(page);
  }
  const secs = +((Date.now() - t0) / 1000).toFixed(1);
  if (st && st.phase === 'play') fails.push(`round still in play after ${maxSecs}s`);
  await page.waitForTimeout(700);
  const end = await state(page) || {};
  const text = await page.evaluate(() => document.body.innerText).catch(() => '');
  const again = page.locator('button', { hasText: /again/i }).filter({ visible: true }).first();
  const hasAgain = await again.count().catch(() => 0) > 0;
  if (end.phase && end.phase !== 'play') {
    if (!hasAgain) fails.push('end screen has no visible "Go again"');
    if (!/\d/.test(text)) fails.push('end screen shows no number (margin)');
    const out = path.join(process.cwd(), 'shots'); fs.mkdirSync(out, { recursive: true });
    await page.screenshot({ path: path.join(out, `round-${String(bld).replace(/[^\w.-]/g, '_')}-${style}-end.png`) }).catch(() => {});
    if (hasAgain) {
      await again.tap({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(800);
      let r = await state(page); if (r && r.phase !== 'play') r = await practise(page);
      if (!r || r.phase !== 'play') fails.push('Go again did not restart (phase ' + (r && r.phase) + ')');
      else if ((+r.stash || 0) > 0 && (+r.stash || 0) >= (+end.stash || 0) && +end.stash > 0) fails.push('Go again kept the old loot: ' + r.stash);
    }
  }
  const mine = +(end.stash != null ? end.stash : last && last.stash) || 0, theirs = +((end.rival || (last && last.rival) || {}).stash) || 0;
  const errs = [...new Set(errors)];
  const rec = { build: bld, run: Math.random().toString(36).slice(2, 8), source: 'bot:' + style, stage: String(end.level || (last && last.level) || 'ghost'),
    outcome: st && st.phase === 'play' ? 'timeout' : mine > theirs ? 'won' : mine < theirs ? 'lost' : 'draw', secs, score: mine,
    loot: mine, rivalLoot: theirs, peakSuspicion: Math.round(peak), taps, mode: 'ghost', endPhase: end.phase || null, fails, errors: errs.slice(0, 6) };
  fs.mkdirSync(path.join(process.cwd(), 'reports'), { recursive: true });
  const { fails: _f, errors: _e, endPhase: _p, ...flat } = rec;
  fs.appendFileSync(path.join(process.cwd(), 'reports', 'runs.jsonl'), JSON.stringify({ ...flat, fails: fails.length, errors: errs.length }) + '\n');
  console.log(JSON.stringify(rec));
  await b.close(); await s.stop();
  process.exit(fails.length || errs.length ? 1 : 0);
})().catch(e => { console.log(JSON.stringify({ build: null, check: 'round', ok: false, fails: ['script error: ' + e.message] })); process.exit(1); });
