#!/usr/bin/env node
'use strict';
// tapoffset.js <address|folder> [height]
// iPhone-sized page (390 wide, dpr 3, touch). In a ghost round, taps each account at its centre and 30px off it,
// and reports where the crook lands against the tapped account. Also canvas CSS size vs window.innerWidth/Height.
// One JSON line, build first. Run ALONE.
const { site, browser, state, build, practise } = require('./lib');
(async () => {
  const h = +process.argv[3] || 664, s = await site(process.argv[2]), b = await browser();
  const ctx = await b.newContext({ viewport: { width: 390, height: h }, deviceScaleFactor: 3, hasTouch: true, isMobile: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
  const page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(s.base, { waitUntil: 'load' }); await page.waitForTimeout(700);
  const bld = await build(page);
  let st = await practise(page);
  const geo = await page.evaluate(() => { const c = document.querySelector('canvas'), r = c.getBoundingClientRect(), v = window.visualViewport || {};
    return { inner: [innerWidth, innerHeight], canvasCss: [Math.round(r.width), Math.round(r.height)], canvasAt: [r.left, r.top], canvasBuf: [c.width, c.height], dpr: devicePixelRatio, scroll: [scrollX, scrollY], vv: [v.offsetLeft, v.offsetTop, v.height], docH: document.documentElement.clientHeight }; });
  const taps = [], fails = [];
  const land = async () => { let a; for (let i = 0; i < 20; i++) { await page.waitForTimeout(100); a = (await state(page)).actor; if (!a.air) break; } return a; };
  const srcs = (st.sources || []).map(x => ({ id: x.id, x: x.x, y: x.y }));
  for (const src of srcs) for (const [n, ox, oy] of [['centre', 0, 0], ['left30', -30, 0], ['right30', 30, 0], ['up30', 0, -30], ['down30', 0, 30], ['label', 0, 48]]) {
    // hop away first so every tap is a real hop
    await page.touchscreen.tap(195, h - 40); await land();
    const tx = Math.round(src.x + ox), ty = Math.round(src.y + oy);
    await page.touchscreen.tap(tx, ty); const a = await land(), now = await state(page);
    if (!now || now.phase !== 'play') break;
    const near = srcs.map(q => ({ id: q.id, d: Math.hypot(q.x - a.x, q.y - a.y) })).sort((p, q) => p.d - q.d)[0];
    const t = { on: src.id, at: n, tap: [tx, ty], landed: [Math.round(a.x), Math.round(a.y)], dx: Math.round(a.x - tx), dy: Math.round(a.y - ty), fromCard: [Math.round(a.x - src.x), Math.round(a.y - src.y)], wentTo: near.id };
    taps.push(t); if (near.id !== src.id) fails.push(`${src.id} ${n}: went to ${near.id}`);
  }
  if (Math.abs(geo.canvasCss[1] - geo.inner[1]) > 1 || Math.abs(geo.canvasCss[0] - geo.inner[0]) > 1) fails.push('canvas CSS size differs from innerWidth/innerHeight: drawing is stretched against tap coordinates');
  const offs = [...new Set(taps.map(t => t.fromCard.join(',')))];
  console.log(JSON.stringify({ build: bld, check: 'tapoffset', ok: !fails.length, viewport: [390, h], geo, landingOffsetsFromCard: offs, taps: taps.map(t => `${t.on}/${t.at} tap ${t.tap} -> ${t.landed} (${t.wentTo})`), fails, errors }));
  await b.close(); await s.stop(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log(JSON.stringify({ build: null, check: 'tapoffset', ok: false, fails: ['script error: ' + e.message.split('\n')[0]] })); process.exit(1); });
