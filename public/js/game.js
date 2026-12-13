/* Engine: page loop, input, drawing, state, window.GAME. Reads everything from window.DATA. */
(function () {
  'use strict';
  var DATA = window.DATA = window.DATA || {};
  var GAME = window.GAME = window.GAME || {};
  GAME.BUILD = 'e1';

  // ---------- rules: defaults, overridden by DATA.levels.rules and by a level's own fields
  var DEF = {
    hopSpeed: 2.6, rest: 0.16,            // board-widths a second; seconds after landing
    quotaSecs: 9,                          // quota in seconds on a rate-1 source
    startShare: 0.10,                      // stash at start, share of quota
    expUp: 15, expDown: 9, shelterMul: 3,  // exposure per second
    floorRate: 1.1, floorMax: 55,
    lockdown: 3.5,
    stageMax: 30,
    reach: 46                              // px: how close counts as standing on something
  };
  var FALLBACK = {
    order: ['one'],
    levels: { one: { name: 'Level 1', quota: 100,
      sources: [{ id: 'a', x: 0.28, y: 0.3, rate: 1 }, { id: 'b', x: 0.72, y: 0.45, rate: 1.6 }],
      shelters: [{ id: 's', x: 0.5, y: 0.8 }] } }
  };
  function L() { var d = DATA.levels; return d && d.levels && d.order && d.order.length ? d : FALLBACK; }
  function rule(k) {
    var lv = S.def || {}, r = (DATA.levels && DATA.levels.rules) || {};
    return lv[k] != null ? lv[k] : (r[k] != null ? r[k] : DEF[k]);
  }
  function line(id, fb) {
    var s = DATA.story, t = s && ((s.lines && s.lines[id]) || s[id]);
    if (t && typeof t === 'object') t = t.text;
    return typeof t === 'string' ? t : fb;
  }
  function sfx(id) { try { if (GAME.SOUND && GAME.SOUND.play) GAME.SOUND.play(id); } catch (e) {} }

  // ---------- page
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('c'), ctx = cv.getContext('2d'), W = 390, H = 700, TOP = 86, BOT = 60;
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
  function sprite(id, x, y, size, fallbackColor) {
    var a = DATA.art && DATA.art.sprites && DATA.art.sprites[id];
    if (a && a.draw) { ctx.save(); ctx.translate(x - size / 2, y - size / 2); try { a.draw(ctx, size, size); } catch (e) {} ctx.restore(); return; }
    if (a && a.svg) {
      var im = imgs[id];
      if (!im) { im = imgs[id] = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(a.svg); }
      if (im.complete && im.naturalWidth) { ctx.drawImage(im, x - size / 2, y - size / 2, size, size); return; }
    }
    ctx.fillStyle = fallbackColor || '#556'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    rr(x - size / 2, y - size / 2, size, size, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '600 11px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(id, x, y);
  }
  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // ---------- state
  var S = { phase: 'intro', level: null, def: null, stash: 0, quota: 1, exposure: 0, floor: 0, lock: 0, t: 0,
    actor: { x: 195, y: 560, tx: 195, ty: 560, air: false, rest: 0 },
    sources: [], shelters: [], hazards: [], carriers: [], bait: [], fx: [],
    took: false, demo: 0, peak: 0, hits: 0, run: '' };
  var round = 1;

  function start(id, demo) {
    var d = L(); if (!d.levels[id]) id = d.order[0];
    var lv = d.levels[id];
    S.level = id; S.def = lv; S.t = 0; S.exposure = 0; S.floor = 0; S.lock = 0; S.peak = 0; S.hits = 0; S.took = false;
    S.quota = lv.quota || 100; S.stash = Math.round(S.quota * rule('startShare'));
    S.sources = (lv.sources || []).map(function (s, i) { return { id: s.id || 's' + i, def: s, x: 0, y: 0, rate: s.rate || 1, open: true }; });
    S.shelters = (lv.shelters || []).map(function (s, i) { return { id: s.id || 'h' + i, def: s, x: 0, y: 0 }; });
    S.hazards = []; S.carriers = []; S.bait = []; S.fx = [];
    place();
    var a = S.actor, p = px(lv.start || { x: 0.5, y: 0.62 });
    a.x = a.tx = p.x; a.y = a.ty = p.y; a.air = false; a.rest = 0;
    S.run = Math.random().toString(36).slice(2, 8);
    S.demo = demo ? 3 : 0; S.phase = demo ? 'intro' : 'play';
    $('end').hidden = true; hud(true);
    $('tip').textContent = demo ? line('demo', 'Watch…') : line('tip.' + id, line('tip', 'Tap a spot to hop there'));
  }
  function hopTo(x, y) {
    var a = S.actor;
    a.tx = Math.max(24, Math.min(W - 24, x)); a.ty = Math.max(TOP + 20, Math.min(H - 24, y)); a.air = true; sfx('hop');
  }
  function near(o, r) { var a = S.actor; return Math.hypot(a.x - o.x, a.y - o.y) < (r || rule('reach')); }

  function end(phase, outcome) {
    S.phase = phase; sfx(phase === 'won' ? 'win' : 'lose');
    var rec = { build: GAME.BUILD, run: S.run, source: GAME.SOURCE || 'player', stage: S.level, outcome: outcome,
      secs: Math.round(S.t * 10) / 10, score: Math.round(S.stash), quota: S.quota, peak: Math.round(S.peak), hits: S.hits, round: round };
    try { if (GAME.report) GAME.report(rec); } catch (e) {}
    var d = L(), i = d.order.indexOf(S.level), last = i === d.order.length - 1;
    $('endtitle').textContent = phase === 'won' ? line('won', 'Done!') : line('over', 'Caught!');
    $('endline').textContent = line((phase === 'won' ? 'won.' : 'over.') + S.level, Math.round(S.stash) + ' / ' + S.quota);
    $('endbtn').textContent = phase === 'won' ? (last ? line('again', 'Play again') : line('next', 'Next')) : line('retry', 'Try again');
    $('endnet').textContent = ''; $('end').hidden = false; $('tip').textContent = '';
    endAt = performance.now();
    if (GAME.NET && GAME.NET.scores) {
      try { Promise.resolve(GAME.NET.scores(rec)).then(showNet, function () {}); } catch (e) {}
    }
  }
  var endAt = 0;
  function showNet(n) {
    if (!n || S.phase === 'play') return;
    var out = [];
    if (n.rank) out.push('You are #' + n.rank);
    if (n.top && n.top.length) out.push(n.top.slice(0, 5).map(function (r, i) { return (i + 1) + '. ' + (r.name || '—') + '  ' + r.score; }).join('\n'));
    if (n.goal) out.push((n.goal.label || 'Crowd goal') + ': ' + n.goal.have + ' / ' + n.goal.need);
    $('endnet').textContent = out.join('\n');
  }
  function next() {
    var d = L(), i = d.order.indexOf(S.level);
    if (S.phase === 'won') { if (i === d.order.length - 1) { round++; start(d.order[0]); } else start(d.order[i + 1]); }
    else start(S.level);
  }

  // ---------- step (fixed)
  var DT = 1 / 60;
  function step() {
    var a = S.actor, demo = S.phase === 'intro';
    if (!demo && S.phase !== 'play') return;
    S.t += DT;
    if (demo) {
      S.demo -= DT;
      if (S.demo < 2.6 && !a.air && S.sources[0] && !near(S.sources[0])) hopTo(S.sources[0].x, S.sources[0].y);
      if (S.demo <= 0) { start(S.level); return; }
    }
    // hop
    if (a.air) {
      var dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy), v = rule('hopSpeed') * W * DT;
      if (d <= v) { a.x = a.tx; a.y = a.ty; a.air = false; a.rest = rule('rest'); sfx('land'); }
      else { a.x += dx / d * v; a.y += dy / d * v; }
    } else if (a.rest > 0) a.rest -= DT;
    // take
    var taking = false, sheltered = false;
    if (S.lock > 0) { S.lock -= DT; if (S.lock <= 0) S.sources.forEach(function (s) { s.open = true; }); }
    if (!a.air && a.rest <= 0) {
      S.sources.forEach(function (s) {
        if (taking || !s.open || !near(s)) return;
        taking = true; S.took = true;
        var gain = S.quota / rule('quotaSecs') * s.rate * DT;
        S.stash += gain;
        if (Math.random() < 0.25) S.fx.push({ x: s.x + (Math.random() - 0.5) * 30, y: s.y, t: 0 });
      });
      S.shelters.forEach(function (s) { if (near(s)) sheltered = true; });
    }
    S.taking = taking;
    // exposure
    if (!demo) {
      S.floor = Math.min(rule('floorMax'), S.floor + rule('floorRate') * DT);
      S.exposure += taking ? rule('expUp') * DT : -rule('expDown') * (sheltered ? rule('shelterMul') : 1) * DT;
      S.exposure = Math.max(sheltered ? 0 : S.floor, Math.min(100, S.exposure));
      S.peak = Math.max(S.peak, S.exposure);
      if (S.exposure >= 100 && S.lock <= 0) {
        S.lock = rule('lockdown'); S.exposure = 70; S.sources.forEach(function (s) { s.open = false; }); sfx('lock');
        $('tip').textContent = line('lock', 'Too hot! Everything shut. Cool off.');
      }
    }
    for (var i = S.fx.length - 1; i >= 0; i--) { S.fx[i].t += DT; if (S.fx[i].t > 0.5) S.fx.splice(i, 1); }
    if (demo) return;
    if (S.stash >= S.quota) { S.stash = S.quota; end('won', 'clear'); }
    else if (S.t > rule('stageMax') * 2) end('over', 'lost:time');
  }

  // ---------- draw
  function hud(force) {
    $('num').textContent = Math.round(S.stash) + ' / ' + S.quota;
    $('qbar').style.width = Math.min(100, S.stash / S.quota * 100) + '%';
    $('xbar').style.width = S.exposure + '%';
    $('hud').className = S.lock > 0 ? 'lock' : '';
    if (force) { $('goal').textContent = line('goal.' + S.level, line('goal', 'Collect ' + S.quota)); $('xlabel').textContent = line('exposure', 'Heat'); }
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    var a = S.actor, t = S.t;
    var bg = DATA.art && DATA.art.sprites && DATA.art.sprites['bg.' + S.level];
    if (bg) sprite('bg.' + S.level, W / 2, H / 2, Math.max(W, H));
    S.shelters.forEach(function (s) { sprite(s.def.sprite || 'shelter', s.x, s.y, 64, '#2d5a4a'); });
    S.sources.forEach(function (s) {
      ctx.globalAlpha = s.open ? 1 : 0.35;
      sprite(s.def.sprite || 'source', s.x, s.y, 72, '#7a5c1e');
      ctx.globalAlpha = 1;
      if (S.taking && near(s) && s.open) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(s.x, s.y, 44 + Math.sin(t * 12) * 3, 0, 7); ctx.stroke(); }
    });
    ctx.fillStyle = '#ffd23f';
    S.fx.forEach(function (f) { ctx.globalAlpha = 1 - f.t * 2; ctx.beginPath(); ctx.arc(f.x + (a.x - f.x) * f.t * 2, f.y - f.t * 60 + (a.y - f.y) * f.t, 5, 0, 7); ctx.fill(); });
    ctx.globalAlpha = 1;
    if (a.air) { ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(a.tx, a.ty, 12, 0, 7); ctx.stroke(); }
    var bob = a.air ? -10 : Math.sin(t * 5) * 2;
    ctx.fillStyle = '#0006'; ctx.beginPath(); ctx.ellipse(a.x, a.y + 22, 16, 5, 0, 0, 7); ctx.fill();
    sprite('actor', a.x, a.y + bob, 52, '#3b82f6');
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
    if (e.target && e.target.id === 'endbtn') return;
    e.preventDefault();
    if (S.phase === 'intro') { try { localStorage.setItem('seen', '1'); } catch (er) {} start(S.level); return; }
    if (S.phase !== 'play') return;
    if ($('tip').textContent && S.t > 4 && S.lock <= 0) $('tip').textContent = '';
    hopTo(e.clientX, e.clientY);
  }
  window.addEventListener('pointerdown', tap, { passive: false });
  $('endbtn').addEventListener('click', function () { if (performance.now() - endAt > 400) next(); });
  window.addEventListener('resize', resize);

  // ---------- harness
  GAME.state = function () {
    var a = S.actor;
    return { phase: S.phase, level: S.level, stash: Math.round(S.stash), quota: S.quota, exposure: Math.round(S.exposure),
      actor: { x: a.x, y: a.y, air: a.air },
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
    for (k in ln) { var t = ln[k] && ln[k].text || ln[k]; if (typeof t === 'string') out.push({ kind: 'line', id: k, label: k, text: t }); }
    var sn = (DATA.sound && (DATA.sound.sounds || DATA.sound)) || {};
    for (k in sn) out.push({ kind: 'sound', id: k, label: (sn[k] && sn[k].label) || k, play: (function (id) { return function () { sfx(id); }; })(k) });
    return out;
  };
  GAME.goto = function (id) { start(id); };

  // ---------- go
  resize();
  var q = new URLSearchParams(location.search), go = q.get('goto'), seen = false;
  try { seen = !!localStorage.getItem('seen'); } catch (e) {}
  start(go || L().order[0], !go && !seen);
  requestAnimationFrame(frame);
})();
