#!/usr/bin/env node
'use strict';
// screens.js [folder|address]
// Walks the screens at the speed of a person, by element id: every screen someone reads or types on is held 5s.
//   menu -> Start (#bstart), hold the number screen 5s, Back (#pairback), menu showing
//   Join (#bjoin), hold the pad 5s, type a wrong number, message shown, pad still there, Back, menu showing
//   Practise (#bghost), tap one account, loot rises
// On a folder (no server routes) Start/Join may answer "no signal": then the message and Back are checked instead.
// One JSON line, build first, under 30s. Run: NODE_PATH=/home/kusto/.local/lib/node_modules node tests/screens.js <target>
const { site, browser, phone, state, build } = require('./lib');
(async () => {
  const t0 = Date.now(), fails = [], steps = {};
  const s = await site(process.argv[2]), b = await browser(), g = await phone(b, s.base, ''), { page, errors } = g;
  await page.waitForTimeout(600);
  const bld = await build(page);
  const vis = id => page.locator('#' + id).isVisible().catch(() => false), txt = async id => (await page.locator('#' + id).innerText({ timeout: 1000 }).catch(() => '')).trim();
  const tap = async id => { try { await page.locator('#' + id).tap({ timeout: 2500 }); return true; } catch (e) { fails.push('cannot tap #' + id); return false; } };
  const menuUp = async () => (await vis('bstart')) && (await vis('bjoin')) && (await vis('bghost')) && !(await vis('pair'));
  if (!(await menuUp())) fails.push('menu: the three buttons are not all showing at load');

  // Start: hold 5s
  await tap('bstart'); await page.waitForTimeout(5000);
  const code = ((await txt('paircode')).match(/\d/g) || []).join('');
  steps.start = { pairShowing: await vis('pair'), number: code.slice(0, 3) || null, msg: (await txt('pairmsg')).slice(0, 70) };
  if (!steps.start.pairShowing) fails.push('Start: number screen gone within 5s');
  else if (code.length < 3 && !steps.start.msg) fails.push('Start: no number and no message after 5s');
  if (await vis('pairback')) { await tap('pairback'); await page.waitForTimeout(500); } else fails.push('Start: no Back button');
  steps.start.backToMenu = await menuUp(); if (!steps.start.backToMenu) fails.push('Start: Back did not return to the menu');

  // Join: hold the pad 5s, then a wrong number
  await tap('bjoin'); await page.waitForTimeout(5000);
  const pad = await vis('pad');
  steps.join = { pairShowing: await vis('pair'), padShowing: pad, msg: (await txt('pairmsg')).slice(0, 70) };
  if (!steps.join.pairShowing) fails.push('Join: screen gone within 5s');
  if (pad) {
    for (const d of '000') await page.locator('#pad button', { hasText: /^\s*0\s*$/ }).first().tap({ timeout: 2000 }).catch(() => fails.push('Join: no pad button 0'));
    await page.waitForTimeout(2500);
    steps.join.wrongNumberMsg = (await txt('pairmsg')).slice(0, 70); steps.join.padAfterWrong = await vis('pad');
    const st = await state(page);
    if (!steps.join.wrongNumberMsg) fails.push('Join: wrong number shows no message');
    if (st && st.phase === 'play') fails.push('Join: wrong number started a round');
    if (!(await vis('pair'))) fails.push('Join: wrong number threw the player off the screen');
  } else if (!steps.join.msg) fails.push('Join: no pad and no message after 5s');
  if (await vis('pairback')) { await tap('pairback'); await page.waitForTimeout(500); } else fails.push('Join: no Back button');
  steps.join.backToMenu = await menuUp(); if (!steps.join.backToMenu) fails.push('Join: Back did not return to the menu');

  // Practise: one account, loot rises
  await tap('bghost'); await page.waitForTimeout(700);
  let st = await state(page);
  if (!st || st.phase !== 'play') fails.push('Practise: phase is ' + (st && st.phase) + ', not play');
  else {
    const src = (st.sources || [])[0]; if (src) await page.touchscreen.tap(src.x, src.y);
    await page.waitForTimeout(3000); st = await state(page);
    steps.practise = { account: src && src.id, lootAfter3s: st && st.stash, mode: st && st.mode };
    if (!st || !(st.stash > 0)) fails.push('Practise: tapping an account earned nothing in 3s');
  }
  const errs = [...new Set(errors)].filter(e => !/404.*\/join|Failed to load resource.*404|\/(join|sync|scores|collect)/.test(e));   // the wrong-number 404 and missing local routes are expected
  if (errs.length) fails.push(errs.length + ' page error(s)');
  console.log(JSON.stringify({ build: bld, check: 'screens', ok: !fails.length, ...steps, fails, errors: errs.slice(0, 5), ms: Date.now() - t0 }));
  await b.close(); await s.stop(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log(JSON.stringify({ build: null, check: 'screens', ok: false, fails: ['script error: ' + e.message.split('\n')[0]] })); process.exit(1); });
