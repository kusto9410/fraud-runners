#!/usr/bin/env node
'use strict';
// pair.js <address|folder> <pair|blocked|stale|again|left|bag> [expected build]
// Two phone pages in one room (needs the live /join and /sync routes, so give it an address; `blocked` also runs on a folder).
//   pair:    A starts, B joins by number; both reach play/pair/connected; each sees the other's loot move.
//   blocked: /join /sync /collect /scores aborted: Start shows a kind message, Practise still plays.
//   stale:   B types a number with no game: stays on the pad with a message, no page error.
//   again:   after a paired round, A taps Go again and B follows within a few seconds.   (slow: a full round)
//   left:    A closes mid-round; B is told a ghost took over and the round goes on.
//   bag:     A leaves a money bag; it shows on B as own:false and B's tap takes it.
// One JSON line, build first. Keep paired runs few: the server is on a free plan.
const { site, browser, phone, state, build, practise } = require('./lib');
const ROUTES = /\/(join|sync|collect|scores)(\?|$)/;
const wait = (page, ms) => page.waitForTimeout(ms);
const text = (page, sel) => page.locator(sel).innerText({ timeout: 1500 }).catch(() => '');
async function until(fn, ms, step) { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) return null; await new Promise(r => setTimeout(r, step || 150)); } }
const drain = async (page, id) => { const st = await state(page); const src = st && (st.sources || []).filter(x => x.open !== false).sort((p, q) => (id ? (q.id === id) - (p.id === id) : 0) || q.value - p.value)[0]; if (src) await page.touchscreen.tap(src.x, src.y).catch(() => {}); return src && src.id; };

// A starts a room, B joins it. Returns the room number, or null with a note in fails.
async function join(A, B, fails) {
  await A.page.locator('#bstart').tap({ timeout: 3000 }).catch(e => fails.push('A: cannot tap #bstart'));
  const code = await until(async () => ((await text(A.page, '#paircode')).match(/\d/g) || []).join('').slice(0, 3).length === 3 && ((await text(A.page, '#paircode')).match(/\d/g) || []).join('').slice(0, 3), 6000);
  if (!code) { fails.push('A: no 3-digit number in #paircode: "' + (await text(A.page, '#paircode')) + '" msg "' + (await text(A.page, '#pairmsg')) + '"'); return null; }
  if (B) await type(B, code, fails);
  return code;
}
async function type(B, code, fails, padOpen) {
  if (!padOpen) await B.page.locator('#bjoin').tap({ timeout: 3000 }).catch(e => fails.push('B: cannot tap #bjoin'));
  for (const d of code) await B.page.locator('#pad button', { hasText: new RegExp('^\\s*' + d + '\\s*$') }).first().tap({ timeout: 3000 }).catch(e => fails.push('B: no pad button ' + d));
}
const inPair = st => st && st.phase === 'play' && st.mode === 'pair' && ((st.partner && st.partner.connected !== false) || (st.rival && st.rival.connected === true && st.rival.ghost === false));
// co-op readers: tolerate either naming
const aiOf = st => (st.ai && typeof st.ai.stash === 'number' ? st.ai.stash : typeof st.ai === 'number' ? st.ai : st.rival ? st.rival.stash : null);
const mateOf = st => (st.partner && typeof st.partner.stash === 'number' ? st.partner.stash : typeof st.crew === 'number' ? st.crew - st.stash : null);
const crewOf = st => (typeof st.crew === 'number' ? st.crew : mateOf(st) == null ? null : st.stash + mateOf(st));

(async () => {
  const what = process.argv[3] || 'pair', want = process.argv[4], fails = [], t0 = Date.now(), info = {};
  const s = await site(process.argv[2]), b = await browser();
  const A = await phone(b, s.base, ''), B = what === 'blocked' ? null : await phone(b, s.base, '');
  await wait(A.page, 600);
  const bld = await build(A.page);
  if (want && bld !== want) fails.push(`BUILD is ${bld}, expected ${want}`);

  if (what === 'blocked') {
    await A.close();
    const ctx = await b.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });
    await ctx.route(ROUTES, r => r.abort());
    const page = await ctx.newPage(), errs = [];
    page.on('pageerror', e => errs.push('pageerror: ' + e.message));
    await page.goto(s.base, { waitUntil: 'load' }); await wait(page, 700);
    await page.locator('#bstart').tap({ timeout: 3000 }).catch(() => fails.push('cannot tap #bstart'));
    info.msg = await until(async () => ((await text(page, '#pairmsg')) + ' ' + (await text(page, '#menumsg'))).trim(), 6000);
    if (!info.msg) fails.push('Start a game with routes blocked shows no message');
    const code = ((await text(page, '#paircode')).match(/\d/g) || []).join('');
    if (code.length >= 3) fails.push('a room number appeared with /join blocked: ' + code);
    if (await page.locator('#pairback').isVisible().catch(() => false)) await page.locator('#pairback').tap().catch(() => {});
    await wait(page, 300);
    const st = await practise(page);
    if (!st || st.phase !== 'play') fails.push('Practise does not start with routes blocked (phase ' + (st && st.phase) + ')');
    else { await drain(page); await wait(page, 2500); const s2 = await state(page); info.lootAfter3s = s2 && s2.stash; if (!s2 || !(s2.stash > 0)) fails.push('ghost round with routes blocked earns nothing'); }
    A.errors.length = 0; for (const e of errs) A.errors.push(e);
    await ctx.close();
  } else if (what === 'stale') {
    await A.close(); A.errors.length = 0;
    let free = null;                        // find a number with no game behind it
    for (const c of ['000', '999', '001']) { const r = await B.page.evaluate(async n => { try { const x = await fetch('/join', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ run: 'stalecheck1', room: n }) }); return x.status; } catch (e) { return 0; } }, c); if (r === 404) { free = c; break; } }
    B.errors.length = 0;                    // the probe's own 404 is expected
    info.number = free || '000';
    await type(B, info.number, fails);
    await wait(B.page, 2500);
    info.msg = (await text(B.page, '#pairmsg')).trim();
    info.padVisible = await B.page.locator('#pad').isVisible().catch(() => false);
    const st = await state(B.page);
    if (!info.msg) fails.push('wrong number shows no message');
    if (!info.padVisible) fails.push('wrong number: number pad is gone');
    if (st && st.phase === 'play' && st.mode === 'pair') fails.push('wrong number started a paired round');
    for (let i = B.errors.length - 1; i >= 0; i--) if (/^404: .*\/join|console: Failed to load resource.*404/.test(B.errors[i])) B.errors.splice(i, 1);   // the 404 itself is the server's answer
  } else if (what === 'linger') {
    // A sits on the number screen for 10s (a real rival needs that long to type), then B joins.
    info.room = await join(A, null, fails);
    await B.page.locator('#bjoin').tap({ timeout: 3000 }).catch(e => fails.push('B: cannot tap #bjoin'));
    const seen = [];
    for (let i = 1; i <= 10; i++) { await wait(A.page, 1000); const vis = await A.page.locator('#paircode').isVisible().catch(() => false), menu = await A.page.locator('#menu').isVisible().catch(() => false), st = await state(A.page);
      seen.push((vis ? 'code' : 'nocode') + (menu ? '+menu' : '') + ':' + (st && st.phase)); if ((!vis || menu) && info.lostAtSec == null) info.lostAtSec = i; }
    info.screen = seen.filter((x, i) => i === 0 || x !== seen[i - 1]); info.msg = (await text(A.page, '#pairmsg')).trim();
    if (info.lostAtSec != null) fails.push('number screen gone after ' + info.lostAtSec + 's');
    info.padAfter10s = await B.page.locator('#pad').isVisible().catch(() => false) && !(await B.page.locator('#menu').isVisible().catch(() => false));
    if (!info.padAfter10s) fails.push('join pad gone after 10s');
    if (info.lostAtSec == null) { await type(B, info.room, fails, info.padAfter10s); const ok = await until(async () => inPair(await state(A.page)) && inPair(await state(B.page)), 9000); info.joinedAfter10s = !!ok; if (!ok) fails.push('B could not join after A waited 10s: "' + (await text(B.page, '#pairmsg')) + '"'); }
  } else {
    info.room = await join(A, B, fails);
    const ok = info.room && await until(async () => inPair(await state(A.page)) && inPair(await state(B.page)), 9000);
    info.startMs = Date.now() - t0;
    if (info.room && !ok) { const a = await state(A.page), c = await state(B.page); fails.push(`not paired after 9s: A ${a && a.phase}/${a && a.mode}/conn ${a && a.rival && a.rival.connected}, B ${c && c.phase}/${c && c.mode}/conn ${c && c.rival && c.rival.connected}; B msg "${await text(B.page, '#pairmsg')}"`); }
    if (ok && what === 'pair') {
      for (const [X, Y, n] of [[A, B, 'A->B'], [B, A, 'B->A']]) {
        const before = (await state(Y.page)).rival.stash; await drain(X.page);
        const seen = await until(async () => { const mine = (await state(X.page)).stash, theirs = (await state(Y.page)).rival.stash; return mine > 50 && theirs > before && { mine, theirs }; }, 5000, 100);
        info[n] = seen || 'no'; if (!seen) fails.push(`${n}: rival loot did not follow within 5s (drainer ${(await state(X.page)).stash}, seen ${(await state(Y.page)).rival.stash})`);
      }
      await wait(A.page, 1200); const a = await state(A.page), c = await state(B.page);
      info.lag = { A: a.stash, BseesA: c.rival.stash, B: c.stash, AseesB: a.rival.stash };
    }
    if (ok && what === 'left') {
      await drain(A.page); await drain(B.page); await wait(B.page, 3500);
      await A.close(); A.errors.length = 0; const t = Date.now();
      const told = await until(async () => { const st = await state(B.page); return st && st.rival && st.rival.ghost === true && st; }, 12000, 200);
      info.ghostAfterMs = told ? Date.now() - t : null; info.toast = (await B.page.evaluate(() => document.body.innerText).catch(() => '')).split('\n').filter(l => /ghost|left/i.test(l)).slice(0, 2);
      if (!told) fails.push('B never switched to a ghost after A closed (12s)'); else if (told.phase !== 'play') fails.push('round did not continue for B: phase ' + told.phase);
      else { const s1 = told.rival.stash; await wait(B.page, 2500); const s2 = (await state(B.page)).rival.stash; info.ghostEarns = s2 - s1; if (!(s2 > s1)) fails.push('takeover ghost earns nothing'); }
    }
    if (ok && what === 'bag') {
      // A stands on the vault and leaves its bag; B keeps clear of it and watches for own:false
      await drain(A.page, 'vault'); await drain(B.page, 'chequing');
      const got = await until(async () => { const st = await state(B.page); if (!st || st.phase !== 'play') return 'end'; const c = (st.carriers || []).find(x => x.own === false); return c && { c, stash: st.stash }; }, 40000, 80);
      if (!got || got === 'end') fails.push('no own:false bag reached B in 40s'); else {
        await B.page.touchscreen.tap(got.c.x, got.c.y).catch(() => {});
        const trace = []; let st;
        for (let i = 0; i < 8; i++) { await wait(B.page, 150); st = await state(B.page); trace.push([st.stash, (st.carriers || []).map(c => (c.own === false ? 'theirs' : 'own') + c.holds).join('+') || '-', (st.hazards || []).map(h => h.kind).join('+') || '-'].join(' ')); }
        const best = Math.max(...trace.map(x => +x.split(' ')[0]));
        // a hit on B in the same instant puts some of B's loot in an own bag: count it back in
        const ownBag = Math.max(0, ...trace.map(x => (x.split(' ')[1].match(/own(\d+)/g) || []).reduce((n, o) => n + +o.slice(3), 0)));
        info.bag = { holds: got.c.holds, before: got.stash, after: st.stash, best, lostToOwnHit: ownBag, gained: best + ownBag - got.stash, trace: trace.slice(0, 4) }; st = { stash: best + ownBag };
        if (!(st.stash - got.stash >= 0.3 * got.c.holds)) fails.push(`B tapped A's bag ($${got.c.holds}) but gained ${st.stash - got.stash}`);
      }
    }
    if (ok && what === 'tip') {
      // B never drains, so B gets no hazards of its own: a captcha on B can only come from A's tip
      await drain(A.page, 'chequing');
      const bait = await until(async () => { const st = await state(A.page); if (!st || st.phase !== 'play') return 'end'; const t = (st.bait || [])[0]; return t && { t, hazB: ((await state(B.page)).hazards || []).length }; }, 30000, 80);
      if (!bait || bait === 'end') fails.push('no tip card appeared on A in 30s'); else {
        info.hazardsOnBBefore = bait.hazB;
        await A.page.touchscreen.tap(bait.t.x, bait.t.y).catch(() => {}); const t = Date.now();
        const cap = await until(async () => { const st = await state(B.page); return st && (st.hazards || []).find(h => h.kind === 'captcha'); }, 6000, 80);
        info.captchaOnBMs = cap ? Date.now() - t : null; info.tipLine = (await A.page.evaluate(() => document.body.innerText).catch(() => '')).split('\n').filter(l => /tip/i.test(l)).slice(0, 2);
        if (!cap) fails.push("A took the tip but no captcha reached B within 6s");
      }
    }
    if (ok && (what === 'crew' || what === 'crewend')) {
      const a0 = await state(A.page); info.fields = Object.keys(a0).filter(k => /partner|ai|crew|rival|mode|result/.test(k));
      if (mateOf(a0) == null) fails.push('state() has no partner loot (partner.stash or crew)');
      if (aiOf(a0) == null) fails.push('state() has no AI loot (ai.stash or rival.stash)');
      await drain(A.page, 'chequing'); await drain(B.page, 'savings'); await wait(A.page, 4000);
      const snap = async () => { const [a, c] = await Promise.all([state(A.page), state(B.page)]); return { a, c, row: { Aown: a.stash, BseesA: mateOf(c), Bown: c.stash, AseesB: mateOf(a), crewA: crewOf(a), crewB: crewOf(c), aiA: Math.round(aiOf(a)), aiB: Math.round(aiOf(c)) } }; };
      let m = await snap(); info.mid = m.row;
      if (Math.abs(m.row.crewA - m.row.crewB) > 200) fails.push('crew total differs between phones mid-round: ' + m.row.crewA + ' vs ' + m.row.crewB);
      if (Math.abs(m.row.aiA - m.row.aiB) > 60) fails.push('AI loot differs between phones mid-round: ' + m.row.aiA + ' vs ' + m.row.aiB);
      if (!(m.row.crewA > 0)) fails.push('crew earned nothing in 4s');
      if (what === 'crew') {
        // tip: A takes it, the AI's loot must drop on BOTH phones (it otherwise only rises)
        const bait = await until(async () => { const st = await state(A.page); if (!st || st.phase !== 'play') return 'end'; const t = (st.bait || [])[0]; return t && t; }, 25000, 80);
        if (!bait || bait === 'end') fails.push('no tip card appeared on A in 25s'); else {
          const before = (await snap()).row; await A.page.touchscreen.tap(bait.x, bait.y).catch(() => {}); await wait(A.page, 1500); const after = (await snap()).row;
          await wait(A.page, 3000); const later = (await snap()).row;
          info.tip = { aiA: [before.aiA, after.aiA, later.aiA], aiB: [before.aiB, after.aiB, later.aiB], gapAfter1_5s: after.aiB - after.aiA, gapAfter4_5s: later.aiB - later.aiA };
          if (!(after.aiA < before.aiA)) fails.push(`tip did not lower the AI on A (${before.aiA} -> ${after.aiA})`);
          if (later.aiB - later.aiA > 60) fails.push(`tip lowered the AI on A but not on B, the partner's phone: 4.5s later A shows ${later.aiA}, B shows ${later.aiB}`);
          const hz = ((await state(B.page)).hazards || []).length; info.hazardsOnPartnerAfterTip = hz;
        }
      } else {
        const ended = await until(async () => { const a = await state(A.page), c = await state(B.page); return a && c && a.phase !== 'play' && c.phase !== 'play' && { a, c }; }, 80000, 500);
        if (!ended) fails.push('round did not end on both phones in 80s'); else {
          const a = ended.a, c = ended.c; info.end = { A: a.phase, B: c.phase, crewA: crewOf(a), crewB: crewOf(c), aiA: Math.round(aiOf(a)), aiB: Math.round(aiOf(c)) };
          if (a.phase !== c.phase) fails.push('the two phones show different results: A ' + a.phase + ', B ' + c.phase);
          if (Math.abs(info.end.crewA - info.end.crewB) > 150) fails.push('final crew total differs: ' + info.end.crewA + ' vs ' + info.end.crewB);
          if (Math.abs(info.end.aiA - info.end.aiB) > 5) fails.push('final AI loot differs: ' + info.end.aiA + ' vs ' + info.end.aiB);
          if ((a.phase === 'won') !== (info.end.crewA > info.end.aiA)) fails.push(`result ${a.phase} does not match crew ${info.end.crewA} vs AI ${info.end.aiA}`);
          info.endText = (await A.page.locator('#end').innerText().catch(() => '')).split('\n').filter(Boolean).slice(0, 3);
        }
      }
    }
    if (ok && what === 'again') {
      await drain(A.page); await drain(B.page);
      const ended = await until(async () => { const a = await state(A.page), c = await state(B.page); return a && c && a.phase !== 'play' && c.phase !== 'play' && { a, c }; }, 80000, 500);
      if (!ended) fails.push('paired round did not end on both pages in 80s'); else {
        info.end = { A: ended.a.phase, B: ended.c.phase, Aloot: ended.a.stash, BseesA: ended.c.rival.stash, Bloot: ended.c.stash, AseesB: ended.a.rival.stash };
        if (Math.abs(ended.a.stash - ended.c.rival.stash) > 150 || Math.abs(ended.c.stash - ended.a.rival.stash) > 150) fails.push('final loot differs between the two phones: ' + JSON.stringify(info.end));
        if ((ended.a.phase === 'won') === (ended.c.phase === 'won') && ended.a.stash !== ended.c.stash) fails.push('both phones show the same result: A ' + ended.a.phase + ', B ' + ended.c.phase);
        await wait(A.page, 800); await A.page.locator('#endbtn').tap({ timeout: 3000 }).catch(() => fails.push('A: cannot tap #endbtn'));
        const t = Date.now(), re = await until(async () => inPair(await state(A.page)) && inPair(await state(B.page)), 10000);
        info.againMs = re ? Date.now() - t : null; if (!re) { const a = await state(A.page), c = await state(B.page); fails.push(`Go again: not both back in a paired round in 10s (A ${a.phase}/${a.mode}, B ${c.phase}/${c.mode})`); }
      }
    }
  }
  const errs = [...new Set([...A.errors.map(e => 'A ' + e), ...(B ? B.errors.map(e => 'B ' + e) : [])])];
  if (errs.length) fails.push(errs.length + ' page error(s)');
  console.log(JSON.stringify({ build: bld, check: 'pair:' + what, ok: !fails.length, ...info, fails, errors: errs.slice(0, 6), ms: Date.now() - t0 }));
  await b.close(); await s.stop();
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log(JSON.stringify({ build: null, check: 'pair', ok: false, fails: ['script error: ' + e.message.split('\n')[0]] })); process.exit(1); });
