/* Engine: page loop, input, drawing, state, window.GAME. Reads everything from window.DATA. */
(function () {
  'use strict';
  var DATA = window.DATA = window.DATA || {};
  var GAME = window.GAME = Object.assign(window.GAME || {}, { BUILD: 'e2' });

  // ---------- rules: defaults, overridden by DATA.levels.rules and by a level's own fields
  var DEF = {
    roundSecs: 60, goal: 5000,             // round length; loot bar scale in $
    hopSpeed: 2.6, rest: 0.16,             // board-widths a second; seconds after landing
    expUp: 15, expDown: 9, shelterMul: 3,  // suspicion per second
    floorRate: 1.1, floorMax: 55,
    lockdown: 3.5,
    ghostSkill: 0.7,                       // ghost's share of a perfect drain
    reach: 46                              // px: how close counts as standing on something
  };
  var FALLBACK = {
    order: ['bank'],
    levels: { bank: { name: 'Fort Nocks',
      sources: [{ id: 'chequing', x: 0.2, y: 0.3, rate: 50, heat: 0.8 }, { id: 'savings', x: 0.8, y: 0.3, rate: 80, heat: 1 },
        { id: 'vault', x: 0.5, y: 0.52, rate: 140, heat: 1.6 }],
      shelters: [{ id: 'terms', x: 0.5, y: 0.84 }] } }
  };
  function L() { var d = DATA.levels; return d && d.levels && d.order && d.order.length ? d : FALLBACK; }
  function rule(k) {
    var lv = S.def || {}, r = (DATA.levels && DATA.levels.rules) || {};
    return lv[k] != null ? lv[k] : (r[k] != null ? r[k] : DEF[k]);
  }
  function line(id, fb) {
    var s = DATA.story, t = s && ((s.lines && s.lines[id]) || s[id]);
    if (t && typeof t === 'object' && !Array.isArray(t)) t = t.text;
    if (Array.isArray(t)) t = t[Math.floor(Math.random() * t.length)];
    return typeof t === 'string' ? t : fb;
  }
  function sfx(id) { try { if (GAME.SOUND && GAME.SOUND.play) GAME.SOUND.play(id); } catch (e) {} }
  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }

  // ---------- page
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('c'), ctx = cv.getContext('2d'), W = 390, H = 700, TOP = 100, BOT = 50;
  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    place();
  }
  function px(p) { return { x: p.x * W, y: TOP + p.y * (H - TOP - BOT) }; }
  function place() {
    if (!S.def) return;
    [S.sources, S.shelters].forEach(function (list) {
      list.forEach(function (o) { var p = px(o.def); o.x = p.x; o.y = p.y; });
    });
  }

  // ---------- sprites: svg string -> image, or draw(ctx,w,h), or a labelled box
  var imgs = {};
  function art(id) { return DATA.art && DATA.art.sprites && DATA.art.sprites[id]; }
  function sprite(id, x, y, size, fallbackColor, label) {
    var a = art(id);
    if (a && a.draw) { ctx.save(); ctx.translate(x - size / 2, y - size / 2); try { a.draw(ctx, size, size); } catch (e) {} ctx.restore(); return; }
    if (a && a.svg) {
      var im = imgs[id];
      if (!im) { im = imgs[id] = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(a.svg); }
      if (im.complete && im.naturalWidth) { ctx.drawImage(im, x - size / 2, y - size / 2, size, size); return; }
    }
    ctx.fillStyle = fallbackColor || '#556'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    rr(x - size / 2, y - size / 2, size, size, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '600 11px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label || id, x, y);
  }
  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // ---------- state
  function mover() { return { x: 0, y: 0, tx: 0, ty: 0, air: false, rest: 0 }; }
  var S = { phase: 'intro', mode: 'ghost', level: null, def: null, stash: 0, exposure: 0, floor: 0, lock: 0, t: 0,
    actor: mover(), rival: Object.assign(mover(), { stash: 0, connected: false, ghost: true, think: 0 }),
    sources: [], shelters: [], hazards: [], carriers: [], bait: [], fx: [],
    took: false, demo: 0, peak: 0, hits: 0, lost: 0, wonBack: 0, bagsLost: 0, bagsTackled: 0, tips: 0, tries: {} };

  function start(id, demo) {
    var d = L(); if (!d.levels[id]) id = d.order[0];
    var lv = d.levels[id];
    S.level = id; S.def = lv; S.t = 0; S.exposure = 0; S.floor = 0; S.lock = 0; S.peak = 0; S.took = false; S.stash = 0;
    S.hits = S.lost = S.wonBack = S.bagsLost = S.bagsTackled = S.tips = 0; S.tries = {}; S.lastTick = 99;
    S.sources = (lv.sources || []).map(function (s, i) { return { id: s.id || 's' + i, def: s, x: 0, y: 0, rate: s.rate || 60, heat: s.heat || 1, open: true }; });
    S.shelters = (lv.shelters || []).map(function (s, i) { return { id: s.id || 'h' + i, def: s, x: 0, y: 0 }; });
    S.hazards = []; S.carriers = []; S.bait = []; S.fx = [];
    place();
    var a = S.actor, p = px(lv.start || { x: 0.28, y: 0.97 }), r = S.rival, q = px(lv.rivalStart || { x: 0.72, y: 0.97 });
    a.x = a.tx = p.x; a.y = a.ty = p.y; a.air = false; a.rest = 0;
    r.x = r.tx = q.x; r.y = r.ty = q.y; r.air = false; r.rest = 0; r.stash = 0; r.think = 1; r.ghost = S.mode === 'ghost'; r.connected = !r.ghost;
    S.demo = demo ? 3.5 : 0; S.phase = demo ? 'intro' : 'play';
    $('end').hidden = true; $('menu').hidden = !demo; $('hud').style.visibility = 'visible';
    $('youname').textContent = line('you', 'You'); $('rivname').textContent = r.ghost ? line('ghost', 'Ghost') : line('rival', 'Rival');
    $('xlabel').textContent = line('exposure', 'Suspicion');
    $('tip').textContent = demo ? '' : line('tip', 'Tap an account to drain it');
    if (!demo) { sfx('start'); if (GAME.newRun) try { GAME.newRun(); } catch (e) {} }
  }
  function menu() {
    S.mode = 'ghost'; start(L().order[0], true);
    $('title').textContent = line('title', 'Fraud Runners'); $('reason').textContent = line('reason', '');
    $('bstart').textContent = line('btn.start', 'Start a game'); $('bjoin').textContent = line('btn.join', 'Join a game');
    $('bghost').textContent = line('btn.ghost', 'Practise against a ghost');
  }
  function hop(m, x, y) {
    m.tx = Math.max(24, Math.min(W - 24, x)); m.ty = Math.max(TOP + 20, Math.min(H - 24, y)); m.air = true;
  }
  function move(m) {
    if (m.air) {
      var dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy), v = rule('hopSpeed') * W * DT;
      if (d <= v) { m.x = m.tx; m.y = m.ty; m.air = false; m.rest = rule('rest'); }
      else { m.x += dx / d * v; m.y += dy / d * v; }
    } else if (m.rest > 0) m.rest -= DT;
  }
  function near(m, o, r) { return Math.hypot(m.x - o.x, m.y - o.y) < (r || rule('reach')); }

  var endAt = 0;
  function end() {
    var r = S.rival, diff = Math.round(S.stash) - Math.round(r.stash);
    var res = diff > 0 ? 'win' : diff < 0 ? 'lose' : 'draw';
    S.phase = diff > 0 ? 'won' : 'over'; S.result = res; sfx(res);
    var rec = { stage: S.level, outcome: res === 'win' ? 'clear' : res === 'lose' ? 'lost:rival' : 'draw',
      secs: Math.round(S.t * 10) / 10, score: Math.round(S.stash), stash: Math.round(S.stash), quota: Math.round(r.stash),
      loot: Math.round(S.stash), rivalLoot: Math.round(r.stash), peakExposure: Math.round(S.peak), peakSuspicion: Math.round(S.peak),
      hits: S.hits, lost: Math.round(S.lost), wonBack: Math.round(S.wonBack), bagsLost: S.bagsLost, bagsTackled: S.bagsTackled,
      tips: S.tips, mode: S.mode, tries: S.tries };
    try { if (GAME.report) GAME.report(rec); } catch (e) {}
    $('endtitle').textContent = line('end.' + res, res === 'win' ? 'You win!' : res === 'lose' ? 'You lose' : 'Draw');
    $('endline').textContent = money(S.stash) + ' vs ' + money(r.stash) + (diff ? ' — by ' + money(Math.abs(diff)) : '');
    $('endbtn').textContent = line('btn.again', 'Go again'); $('endmenu').textContent = line('btn.menu', 'Menu');
    $('endnet').textContent = ''; $('end').hidden = false; $('tip').textContent = '';
    endAt = performance.now();
    var N = GAME.NET;
    if (N && N.scores) {
      try { Promise.resolve(N.scores({ fresh: true })).then(function (b) { showNet(b, rec.score); }, function () {}); } catch (e) {}
    }
  }
  function showNet(b, mine) {
    if (!b || S.phase === 'play' || S.phase === 'intro') return;
    var out = [], N = GAME.NET;
    try { var rk = N.rank && N.rank(b, mine); if (rk && rk.rank) out.push('You are #' + rk.rank + ' of ' + rk.of); } catch (e) {}
    if (b.top && b.top.length) out.push(b.top.slice(0, 5).map(function (r, i) { return (i + 1) + '. ' + (r.name || '—') + '  ' + money(r.score); }).join('\n'));
    var goal = rule('crowdGoal');
    if (goal && b.total != null) out.push(line('crowd', 'Crowd haul') + ': ' + money(b.total) + ' / ' + money(goal));
    $('endnet').textContent = out.join('\n');
  }

  // ---------- ghost rival: hops between accounts, drains at ghostSkill
  function ghost() {
    var r = S.rival;
    move(r);
    r.think -= DT;
    if (r.think <= 0 && !r.air && S.sources.length) {
      var s = S.sources[Math.floor(Math.random() * S.sources.length)];
      hop(r, s.x + 26, s.y + 8); r.think = 2.5 + Math.random() * 4;
    }
    if (!r.air && r.rest <= 0) S.sources.forEach(function (s) {
      if (s.open && near(r, s)) r.stash += s.rate * rule('ghostSkill') * DT;
    });
  }

  // ---------- step (fixed)
  var DT = 1 / 60;
  function step() {
    var a = S.actor, demo = S.phase === 'intro';
    if (!demo && S.phase !== 'play') return;
    S.t += DT;
    if (demo) {
      S.demo -= DT;
      var v = S.sources[S.sources.length - 1];
      if (S.demo < 3 && !a.air && v && !near(a, v)) hop(a, v.x - 20, v.y + 8);
      if (S.demo <= 0) { start(S.level, true); return; }
    }
    move(a);
    if (!demo) { if (S.rival.ghost) ghost(); else if (GAME.netStep) GAME.netStep(DT); }
    // take
    var taking = null, sheltered = false;
    if (S.lock > 0) { S.lock -= DT; if (S.lock <= 0) S.sources.forEach(function (s) { s.open = true; }); }
    if (!a.air && a.rest <= 0) {
      S.sources.forEach(function (s) {
        if (taking || !s.open || !near(a, s)) return;
        taking = s; S.took = true;
        S.stash += s.rate * DT; sfx('drain');
        if (Math.random() < 0.3) S.fx.push({ x: s.x + (Math.random() - 0.5) * 30, y: s.y, t: 0 });
      });
      S.shelters.forEach(function (s) { if (near(a, s)) sheltered = true; });
    }
    S.taking = taking;
    for (var i = S.fx.length - 1; i >= 0; i--) { S.fx[i].t += DT; if (S.fx[i].t > 0.5) S.fx.splice(i, 1); }
    if (demo) return;
    // suspicion
    S.floor = Math.min(rule('floorMax'), S.floor + rule('floorRate') * DT);
    S.exposure += taking ? rule('expUp') * taking.heat * DT : -rule('expDown') * (sheltered ? rule('shelterMul') : 1) * DT;
    S.exposure = Math.max(sheltered ? 0 : S.floor, Math.min(100, S.exposure));
    S.peak = Math.max(S.peak, S.exposure);
    if (S.exposure >= 100 && S.lock <= 0) {
      S.lock = rule('lockdown'); S.exposure = 70; S.sources.forEach(function (s) { s.open = false; }); sfx('warn');
      $('tip').textContent = line('lock', 'Accounts frozen! Lie low.');
    }
    var left = Math.ceil(rule('roundSecs') - S.t);
    if (left <= 5 && left > 0 && left < S.lastTick) { S.lastTick = left; sfx('tick'); }
    if (S.t >= rule('roundSecs')) end();
  }

  // ---------- draw
  function hud() {
    var r = S.rival, scale = Math.max(rule('goal'), S.stash, r.stash), left = Math.max(0, Math.ceil(rule('roundSecs') - S.t));
    $('num').textContent = money(S.stash); $('rnum').textContent = money(r.stash);
    $('qbar').style.width = S.stash / scale * 100 + '%'; $('rbar').style.width = r.stash / scale * 100 + '%';
    $('xbar').style.width = S.exposure + '%';
    $('hud').className = S.lock > 0 ? 'lock' : '';
    $('clock').textContent = S.phase === 'intro' ? rule('roundSecs') : left; $('clock').className = left <= 5 ? 'low' : '';
  }
  function crook(m, id, color, t) {
    var bob = m.air ? -10 : Math.sin(t * 5) * 2;
    ctx.fillStyle = '#0006'; ctx.beginPath(); ctx.ellipse(m.x, m.y + 22, 16, 5, 0, 0, 7); ctx.fill();
    sprite(id, m.x, m.y + bob, 52, color);
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    var a = S.actor, t = S.t;
    if (art('bg')) sprite('bg', W / 2, H / 2, Math.max(W, H));
    S.shelters.forEach(function (s) { sprite(s.def.sprite || s.id, s.x, s.y, 64, '#2d5a4a'); });
    S.sources.forEach(function (s) {
      ctx.globalAlpha = s.open ? 1 : 0.35;
      sprite(s.def.sprite || s.id, s.x, s.y, s.def.size || 78, '#7a5c1e');
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffd23f'; ctx.font = '700 12px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(s.open ? '$' + s.rate + '/s' : line('frozen', 'FROZEN'), s.x, s.y + (s.def.size || 78) / 2 + 10);
      if (S.taking === s) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(s.x, s.y, 48 + Math.sin(t * 12) * 3, 0, 7); ctx.stroke(); }
    });
    ctx.fillStyle = '#ffd23f';
    S.fx.forEach(function (f) { ctx.globalAlpha = 1 - f.t * 2; ctx.beginPath(); ctx.arc(f.x + (a.x - f.x) * f.t * 2, f.y - f.t * 60 + (a.y - f.y) * f.t, 5, 0, 7); ctx.fill(); });
    ctx.globalAlpha = 1;
    if (S.phase !== 'intro') crook(S.rival, 'rival', '#e0528c', t + 1);
    if (a.air) { ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(a.tx, a.ty, 12, 0, 7); ctx.stroke(); }
    crook(a, 'crook', '#3b82f6', t);
    hud();
  }

  // ---------- loop: fixed step, capped per frame
  var last = 0, acc = 0;
  function frame(now) {
    acc += Math.min(0.1, (now - last) / 1000 || 0); last = now;
    while (acc >= DT) { step(); acc -= DT; }
    draw(); requestAnimationFrame(frame);
  }

  // ---------- input: one tap
  function tap(e) {
    try { if (GAME.AUDIO && GAME.AUDIO.unlock) GAME.AUDIO.unlock(); } catch (er) {}
    if (e.target && e.target.tagName === 'BUTTON') return;
    e.preventDefault();
    if (S.phase === 'intro') { play('ghost'); return; }           // a tap skips the demo into practice
    if (S.phase !== 'play') return;
    if ($('tip').textContent && S.t > 3 && S.lock <= 0) $('tip').textContent = '';
    // snap a tap near an account or shelter onto it
    var x = e.clientX, y = e.clientY, best = null, bd = 60;
    S.sources.concat(S.shelters).forEach(function (o) { var d = Math.hypot(o.x - x, o.y - y); if (d < bd) { bd = d; best = o; } });
    if (best) { x = best.x - 20; y = best.y + 8; }
    hop(S.actor, x, y); sfx('hop');
  }
  function play(mode, id) { S.mode = mode; start(id || L().order[0]); }
  GAME.play = play;
  window.addEventListener('pointerdown', tap, { passive: false });
  $('bghost').addEventListener('click', function () { play('ghost'); });
  function pair(kind) {
    var N = window.NET;
    if (GAME.pair) { GAME.pair(kind); return; }
    $('menumsg').textContent = line('nopair', 'No signal to the other crook yet. Practise against the ghost.');
  }
  $('bstart').addEventListener('click', function () { pair('start'); });
  $('bjoin').addEventListener('click', function () { pair('join'); });
  $('endbtn').addEventListener('click', function () { if (performance.now() - endAt > 400) play(S.mode === 'pair' && !GAME.pair ? 'ghost' : S.mode, S.level); });
  $('endmenu').addEventListener('click', function () { if (performance.now() - endAt > 400) menu(); });
  window.addEventListener('resize', resize);
  window.addEventListener('pagehide', function () {
    if (S.phase === 'play' && GAME.report) try { GAME.report({ stage: S.level, outcome: 'quit', secs: Math.round(S.t * 10) / 10, score: Math.round(S.stash), loot: Math.round(S.stash), rivalLoot: Math.round(S.rival.stash), hits: S.hits, mode: S.mode }); } catch (e) {}
  });

  // ---------- harness
  GAME.state = function () {
    var a = S.actor, r = S.rival;
    return { phase: S.phase, level: S.level, mode: S.mode, stash: Math.round(S.stash), quota: Math.max(1, Math.round(r.stash)), exposure: Math.round(S.exposure),
      secsLeft: Math.max(0, rule('roundSecs') - S.t), result: S.phase === 'play' || S.phase === 'intro' ? null : S.result,
      actor: { x: a.x, y: a.y, air: a.air },
      rival: { stash: Math.round(r.stash), x: r.x, y: r.y, connected: r.connected, ghost: r.ghost },
      sources: S.sources.map(function (s) { return { id: s.id, x: s.x, y: s.y, value: s.rate, open: s.open }; }),
      shelters: S.shelters.map(function (s) { return { id: s.id, x: s.x, y: s.y }; }),
      hazards: S.hazards.map(function (h) { return { id: h.id, kind: h.kind, x: h.x, y: h.y, warn: !!h.warn }; }),
      carriers: S.carriers.map(function (c) { return { x: c.x, y: c.y, holds: Math.round(c.holds) }; }),
      bait: S.bait.map(function (b) { return { x: b.x, y: b.y }; }) };
  };
  GAME.assets = function () {
    var out = [], k, d = L();
    var sp = (DATA.art && DATA.art.sprites) || {};
    for (k in sp) out.push({ kind: 'sprite', id: k, label: sp[k].label || k, svg: sp[k].svg, draw: sp[k].draw });
    d.order.forEach(function (id) { out.push({ kind: 'level', id: id, label: d.levels[id].name || id, data: d.levels[id] }); });
    var ln = (DATA.story && (DATA.story.lines || DATA.story)) || {};
    for (k in ln) { var t = (ln[k] && ln[k].text) || ln[k]; if (Array.isArray(t)) t = t.join(' / '); if (typeof t === 'string') out.push({ kind: 'line', id: k, label: k, text: t }); }
    [['sound', DATA.sound], ['music', DATA.music]].forEach(function (p) {
      var tb = (p[1] && (p[1].sounds || p[1])) || {};
      for (var id in tb) out.push({ kind: p[0], id: id, label: (tb[id] && tb[id].label) || id,
        play: (tb[id] && tb[id].play) || (function (i) { return function () { sfx(i); }; })(id) });
    });
    return out;
  };
  GAME._S = S; GAME._rule = rule; GAME._line = line; GAME._menu = menu;

  // ---------- go
  resize();
  var go = new URLSearchParams(location.search).get('goto');
  if (go) play('ghost', go); else menu();
  requestAnimationFrame(frame);
})();
