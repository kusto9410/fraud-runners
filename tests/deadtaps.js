#!/usr/bin/env node
'use strict';
// deadtaps.js <address|folder> [gapMs]
// Ghost round: tap a different account every 400ms for the whole round and count taps the crook ignored
// (300ms later it is not in the air and no nearer the tapped account). Misses are split by what was true at the tap.
// One JSON line, build first. Run ALONE.
const { site, browser, phone, state, build, practise } = require('./lib');
(async () => {
  const gap = +process.argv[3] || 400, s = await site(process.argv[2]), b = await browser(), g = await phone(b, s.base, ''), { page, errors } = g;
  await page.waitForTimeout(600);
  const bld = await build(page); let st = await practise(page);
  const n = { taps: 0, moved: 0, missed: 0 }, why = { bagNear66: 0, midAir: 0, accountShut: 0, lockdown100: 0, hazardOnCard: 0, none: 0 }, examples = [];
  let i = 0; const t0 = Date.now();
  while (st && st.phase === 'play' && Date.now() - t0 < 75000) {
    const srcs = st.sources || [], src = srcs[i++ % srcs.length]; if (!src) break;
    const before = st, d0 = Math.hypot(before.actor.x - src.x, before.actor.y - src.y);
    await page.touchscreen.tap(src.x, src.y); n.taps++;
    await page.waitForTimeout(300);
    const after = await state(page); if (!after || after.phase !== 'play') break;
    const d1 = Math.hypot(after.actor.x - src.x, after.actor.y - src.y);
    if (after.actor.air || d1 < d0 - 15 || d1 < 90) n.moved++; else {
      n.missed++;
      const bag = (before.carriers || []).some(c => Math.hypot(c.x - src.x, c.y - src.y) < 66), hz = (before.hazards || []).some(h => h.target === src.id);
      const tags = []; if (bag) { why.bagNear66++; tags.push('bag'); } if (before.actor.air) { why.midAir++; tags.push('air'); } if (src.open === false) { why.accountShut++; tags.push('shut'); }
      if (before.exposure >= 100) { why.lockdown100++; tags.push('lockdown'); } if (hz) { why.hazardOnCard++; tags.push('hazard'); } if (!tags.length) { why.none++; tags.push('none'); }
      if (examples.length < 5) examples.push({ t: +((Date.now() - t0) / 1000).toFixed(1), tap: [Math.round(src.x), Math.round(src.y)], on: src.id, actor: [Math.round(before.actor.x), Math.round(before.actor.y), before.actor.air], after: [Math.round(after.actor.x), Math.round(after.actor.y)], tags });
    }
    await page.waitForTimeout(Math.max(0, gap - 300)); st = await state(page);
  }
  console.log(JSON.stringify({ build: bld, check: 'deadtaps', gapMs: gap, ...n, why, examples, errors: [...new Set(errors)].slice(0, 4) }));
  await b.close(); await s.stop();
})().catch(e => { console.log(JSON.stringify({ build: null, check: 'deadtaps', ok: false, fails: ['script error: ' + e.message.split('\n')[0]] })); process.exit(1); });
