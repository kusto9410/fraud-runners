/* Engine: page loop, input, drawing, state, window.GAME. Every number comes from DATA.levels,
   every word from DATA.story, every picture from DATA.art. Missing pieces fall back quietly. */
(function () {
  'use strict';
  var DATA = window.DATA = window.DATA || {};
  var GAME = window.GAME = Object.assign(window.GAME || {}, { BUILD: 'e21' + (DATA.levels && DATA.levels.rev ? '.' + DATA.levels.rev : '') });

  // ---------- rules: num('hazards.otp.warn', 0.6) reads DATA.levels, else the default given
  function num(path, d) {
    var o = DATA.levels, p = path.split('.');
    for (var i = 0; o != null && i < p.length; i++) o = o[p[i]];
    return typeof o === 'number' ? o : d;
  }
  var BOARD = [
    { id: 'chequing', kind: 'source', x: 0.25, y: 0.20 }, { id: 'savings', kind: 'source', x: 0.75, y: 0.20 },
    { id: 'vault', kind: 'source', x: 0.50, y: 0.50 }, { id: 'terms', kind: 'shelter', x: 0.25, y: 0.80 },
    { id: 'tip', kind: 'bait', x: 0.75, y: 0.80 }];
  function board() { var b = DATA.levels && DATA.levels.board; return b && b.length ? b : BOARD; }
  function say(id, slots, fb) {
    var s = DATA.story, t = '';
    try { if (s && s.say) t = s.say(id, slots); } catch (e) {}
    return t || (fb != null ? fb : '');
  }
  function sfx(id) { try { if (GAME.SOUND && GAME.SOUND.play) GAME.SOUND.play(id); } catch (e) {} }
  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function col(k, d) { var c = DATA.art && DATA.art.colors; return (c && typeof c[k] === 'string' && c[k]) || d; }
  // night-heist palette (Robert's call); art supplies the two crook colours
  var C = { bg: '#0B1226', ink: '#F4F2EC', card: '#1E2A4A', hair: '#34416a', muted: '#9aa6c7', accent: '#FFC233',
    you: col('you', '#FF5A4F'), rival: col('rival', '#12B5A6'), warn: '#FF2D55', gold: '#FFC233', shelter: '#17203a' };
  var rs = document.documentElement.style;
  [['bg', C.bg], ['ink', C.ink], ['card', C.card], ['hair', C.hair], ['muted', C.muted], ['accent', C.accent], ['warn', C.warn]].forEach(function (p) { rs.setProperty('--' + p[0], p[1]); });
  function tint() { rs.setProperty('--you', S.swap ? C.rival : C.you); rs.setProperty('--rival', S.swap ? C.you : C.rival); }

  // ---------- page
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('c'), ctx = cv.getContext('2d'), W = 390, H = 700, TOP = 108, BOT = 56, OX = 0, OY = 0;
  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    // draw at exactly the size the canvas has on the page, so a tap and a picture always agree (iPhone toolbars)
    var r = cv.getBoundingClientRect(), w0 = W, h0 = H;
    W = Math.round(r.width) || window.innerWidth; H = Math.round(r.height) || window.innerHeight; OX = r.left; OY = r.top;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    S.spots.forEach(function (o) { var p = px(o.def); o.x = p.x; o.y = p.y; });
    if (w0 !== W || h0 !== H) {   // keep everything that moves on its place on the board
      var fx = W / w0, fy = (H - TOP - BOT) / (h0 - TOP - BOT);
      [S.actor, S.rival].concat(S.hazards, S.carriers, S.bait).forEach(function (m) {
        m.x *= fx; m.y = TOP + (m.y - TOP) * fy;
        if (m.tx != null) { m.tx *= fx; m.ty = TOP + (m.ty - TOP) * fy; }
      });
    }
  }
  function px(p) { return { x: p.x * W, y: TOP + p.y * (H - TOP - BOT) }; }

  // ---------- sprites: svg string -> image, or draw(ctx,w,h), or a labelled box
  var imgs = {};
  function art(id) { return DATA.art && DATA.art.sprites && DATA.art.sprites[id]; }
  function sprite(id, x, y, size, fallbackColor) {
    var a = art(id);
    if (a && a.draw) { ctx.save(); ctx.translate(x - size / 2, y - size / 2); try { a.draw(ctx, size, size); } catch (e) {} ctx.restore(); return; }
    if (a && a.svg) {
      var im = imgs[id];
      if (!im) { im = imgs[id] = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(a.svg); }
      if (im.complete && im.naturalWidth) { ctx.drawImage(im, x - size / 2, y - size / 2, size, size); return; }
    }
    ctx.fillStyle = fallbackColor || '#889'; ctx.strokeStyle = C.ink; ctx.lineWidth = 2;
    rr(x - size / 2, y - size / 2, size, size, 8); ctx.fill(); ctx.stroke();
    text(id, x, y, '600 10px system-ui', '#fff');
  }
  function rr(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function text(t, x, y, font, color) { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y); }

  // ---------- state
  function mover() { return { x: 0, y: 0, tx: 0, ty: 0, air: false, rest: 0 }; }
  var S = { phase: 'intro', mode: 'ghost', swap: false, level: 'round', stash: 0, exposure: 0, floor: 0, lock: 0, t: 0, safe: 0,
    actor: mover(), rival: Object.assign(mover(), { stash: 0, connected: false, ghost: true, think: 0, on: null }),
    spots: [], sources: [], shelters: [], baitSpots: [], hazards: [], carriers: [], bait: [], fx: [],
    took: false, demo: 0, peak: 0, hits: 0, lost: 0, wonBack: 0, bagsLost: 0, bagsTackled: 0, tips: 0, tries: {}, drains: {} };
  var rounds = 0, coached = {}, tipT = 0;

  function toast(t, secs) { $('tiptext').textContent = t || ''; tipT = secs || 1.8; }
  function coach(id, fb) { if (coached[id]) return false; coached[id] = 1; toast(say(id, null, fb), 3.2); return true; }

  function start(demo) {
    S.t = 0; S.exposure = 0; S.floor = 0; S.lock = 0; S.peak = 0; S.took = false; S.stash = 0; S.safe = 0; S.shake = 0; S.pop = 0; S.taking = null; S.closing = null; S.hopAt = 0; S.leftAt = null;
    S.hits = S.lost = S.wonBack = S.bagsLost = S.bagsTackled = S.tips = 0;
    S.tries = { captcha: { launched: 0, landed: 0 }, otp: { launched: 0, landed: 0 } }; S.drains = {}; S.lastTick = 99;
    S.hazT = null; S.tipNext = num('tip.first', 8); S.gHit = num('ghost.hitEvery', 13); S.gTip = num('ghost.tipEvery', 17); S.lastOn = null;
    S.spots = board().map(function (b) {
      var p = px(b), sr = (DATA.levels && DATA.levels.sources && DATA.levels.sources[b.id]) || {};
      return { id: b.id, kind: b.kind, def: b, x: p.x, y: p.y, rate: sr.rate || 80, heat: sr.heat || 15, open: true, lockT: 0 };
    });
    S.sources = S.spots.filter(function (o) { return o.kind === 'source'; });
    S.shelters = S.spots.filter(function (o) { return o.kind === 'shelter'; });
    S.baitSpots = S.spots.filter(function (o) { return o.kind === 'bait'; });
    S.hazards = []; S.carriers = []; S.bait = []; S.fx = [];
    var a = S.actor, st = (DATA.levels && DATA.levels.start) || { x: 0.5, y: 0.8 }, p = px(st), r = S.rival, q = px({ x: 0.5, y: 0.2 });
    a.x = a.tx = p.x; a.y = a.ty = p.y; a.air = false; a.rest = 0;
    r.x = r.tx = q.x; r.y = r.ty = q.y; r.air = false; r.rest = 0; r.stash = 0; r.think = 1.2; r.on = null;
    r.ghost = S.mode !== 'pair'; r.connected = !r.ghost;
    if (!pair2()) S.seed = Math.floor(Math.random() * 1e6);
    S.demo = demo ? 4 : 0; S.phase = demo ? 'intro' : 'play';
    $('end').hidden = true; if (!(demo && !$('pair').hidden)) { $('pair').hidden = true; $('menu').hidden = !demo; } tint();
    $('youname').textContent = pair2() ? say('crew', null, 'Crew') + ' · ' + say('you', null, 'You') + ' + ' + (S.rivalName || say('partner', null, 'partner')) : say('you', null, 'You') + (S.myName ? ' · ' + S.myName : '');
    $('rivname').textContent = say('ai_name', null, 'THE AI');
    $('xlabel').textContent = say('suspicion', null, 'Suspicion');
    $('goal').textContent = say('goal', { secs: num('round.secs', 60) }, 'Steal more than your rival.');
    toast('');
    if (!demo) { sfx('start'); toast(say('coach_hop', null, 'Tap an account to drain it.'), 3.2); }
  }
  function menu() {
    $('pair').hidden = true; S.mode = 'ghost'; S.swap = false; start(true);
    $('title').textContent = say('title', null, 'Fraud Runners');
    $('premise').textContent = say('goal', { secs: num('round.secs', 60) }, 'Steal more than your rival.'); $('reason').textContent = say('reason');
    $('bstart').textContent = say('btn_start', null, 'Start a game'); $('bjoin').textContent = say('btn_join', null, 'Join a game');
    $('bghost').textContent = say('btn_ghost', null, 'Practise against a ghost');
  }
  function play(mode) { S.mode = mode || 'ghost'; if (S.mode !== 'pair') { S.swap = false; S.myName = S.serverName || ''; } start(false); }
  function hop(m, x, y) { m.tx = Math.max(24, Math.min(W - 24, x)); m.ty = Math.max(TOP + 10, Math.min(H - 24, y)); m.air = true; }
  function move(m) {
    if (m.air) {
      var dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy), v = num('actor.hopSpeed', 2.6) * W * DT;
      if (d <= v) { m.x = m.tx; m.y = m.ty; m.air = false; m.rest = num('actor.rest', 0.16); }
      else { m.x += dx / d * v; m.y += dy / d * v; }
    } else if (m.rest > 0) m.rest -= DT;
  }
  function near(m, o, r) { return Math.hypot(m.x - o.x, m.y - o.y) < (r || 78); }
  function spotAt(m) { for (var i = 0; i < S.spots.length; i++) if (near(m, S.spots[i])) return S.spots[i]; return null; }

  // ---------- hazards: captcha walks to your account and locks it; otp dashes through where you stood
  function launch(kind) {
    var a = S.actor, h = { id: kind + Math.round(S.t * 10), kind: kind, warn: true, t: 0, state: 'come' };
    if (kind === 'captcha') {
      var tg = null, bd = 1e9;
      S.sources.forEach(function (s) { var d = Math.hypot(s.x - a.tx, s.y - a.ty); if (d < bd) { bd = d; tg = s; } });
      if (!tg) return;
      h.target = tg; h.x = tg.x < W / 2 ? W - 34 : 34; h.y = tg.y - 20;
      toast(say('coach_captcha'), 1.6); sfx('warnCaptcha');
    } else {
      h.ax = a.air ? a.tx : a.x; h.ay = a.air ? a.ty : a.y;
      var side = Math.random() < 0.5 ? -1 : 1;
      h.x = side < 0 ? 34 : W - 34; h.y = Math.max(TOP + 34, Math.min(H - 90, h.ay + (Math.random() - 0.5) * 320));
      var d = Math.hypot(h.ax - h.x, h.ay - h.y) || 1; h.dx = (h.ax - h.x) / d; h.dy = (h.ay - h.y) / d; h.state = 'warn';
      toast(say('coach_otp'), 1.6); sfx('warnOtp');
    }
    S.tries[kind].launched++; S.hazards.push(h);
  }
  function hazards() {
    var a = S.actor, grounded = !a.air && S.safe <= 0;
    for (var i = S.hazards.length - 1; i >= 0; i--) {
      var h = S.hazards[i], gone = false; h.t += DT;
      if (h.kind === 'captcha') {
        var tx = h.target.x + 26, ty = h.target.y - 20;
        if (h.state === 'come') {
          var dx = tx - h.x, dy = ty - h.y, d = Math.hypot(dx, dy), v = num('hazards.captcha.walkSpeed', 0.55) * W * DT;
          if (d <= v) { h.x = tx; h.y = ty; h.state = 'warn'; h.t = 0; sfx('warn'); } else { h.x += dx / d * v; h.y += dy / d * v; }
        } else if (h.t >= num('hazards.captcha.warn', 0.7)) {
          if (grounded && near(a, h.target)) hit('captcha');
          h.target.lockT = num('hazards.captcha.lock', 4); gone = true;
        }
      } else {
        if (h.state === 'warn') { if (h.t >= num('hazards.otp.warn', 0.6)) { h.state = 'dash'; h.warn = false; } }
        else {
          var sp = num('hazards.otp.dashSpeed', 3.2) * W * DT; h.x += h.dx * sp; h.y += h.dy * sp;
          if (!h.done && grounded && Math.hypot(a.x - h.x, a.y - h.y) < num('hazards.otp.reach', 0.09) * W) { h.done = true; hit('otp'); }
          if (h.x < -40 || h.x > W + 40 || h.y < -40 || h.y > H + 40) gone = true;
        }
      }
      if (gone) S.hazards.splice(i, 1);
    }
  }
  function hit(kind) {
    var a = S.actor;
    S.shake = 0.35; S.hits++; S.tries[kind].landed++; S.safe = num('hit.safe', 1.3); sfx('hit');
    var amt = Math.min(Math.max(S.stash * num('hit.share', 0.3), num('hit.min', 150)), num('hit.max', 1500), S.stash);
    S.fx.push({ x: a.x, y: a.y, t: 0, burst: 1 });
    if (amt < 1) { toast(say('hit_' + kind, null, 'Caught!')); return; }
    S.stash -= amt; S.lost += amt;
    S.carriers.push({ x: a.x, y: a.y - 10, holds: amt, t: num('bag.tackleWindow', 1.5), T: num('bag.tackleWindow', 1.5), own: true, vx: (Math.random() < 0.5 ? -1 : 1) * 46, vy: -62 });
    toast((say('hit_' + kind) || 'Caught!') + ' −' + money(amt), 1.6);
  }
  function carriers() {
    for (var i = S.carriers.length - 1; i >= 0; i--) {
      var c = S.carriers[i]; c.t -= DT; c.x += c.vx * DT; c.y += c.vy * DT;
      c.x = Math.max(30, Math.min(W - 30, c.x)); c.y = Math.max(TOP + 24, Math.min(H - 40, c.y));
      if (c.t > 0) continue;
      S.carriers.splice(i, 1);
      if (!c.own) continue;
      S.bagsLost++; S.shake = 0.3; sfx('escaped'); toast(say('bag_lost', null, 'Bag escaped!'));

    }
  }
  function gift(holds) {   // a rival's escaped bag lands on my screen: tap to keep a share
    S.carriers.push({ x: W * (0.25 + Math.random() * 0.5), y: TOP + 40, holds: holds, t: num('bag.stealWindow', 3), T: num('bag.stealWindow', 3), own: false, vx: 0, vy: 38 });
    toast(say('bag_gift', null, 'Partner fumbled a bag. Tap it!'), 2);
  }
  function grab(c) {
    S.carriers.splice(S.carriers.indexOf(c), 1);
    var got = c.holds * (c.own ? num('bag.tackleBack', 0.85) : num('bag.stealShare', 0.5));
    S.stash += got; S.pop = 1; S.fx.push({ x: c.x, y: c.y, t: 0, burst: 2 }); for (var j = 0; j < 6; j++) S.fx.push({ x: c.x + (Math.random() - 0.5) * 40, y: c.y + (Math.random() - 0.5) * 30, t: -j * 0.04 });
    if (c.own) { S.wonBack += got; S.bagsTackled++; sfx('tackle'); toast(say('bag_saved', null, 'Got it back!')); }
    else { sfx('tackle'); toast(say('bag_saved', null, 'Saved for the crew!')); }
  }
  function emit() {}

  // ---------- ghost rival: a figure that hops between accounts; its loot follows levels.ghost
  // ---------- THE AI: a fixed curve from the seed and the clock, the same on both phones.
  // Solo: the old ghost figure is the AI, hopping about for show. Pair: the second figure is your partner.
  function ghost() {
    var r = S.rival;
    if (!S.took && S.t < 4) return;
    move(r); r.think -= DT;
    if (r.think <= 0 && !r.air && S.sources.length) {
      var s = S.sources[Math.floor(Math.random() * S.sources.length)];
      hop(r, s.x + 46, s.y + 40); r.think = 2.5 + Math.random() * 4;
    }
    r.on = null;
  }
  function pair2() { return S.mode === 'pair'; }
  function partnerLoot() { return pair2() ? S.rival.stash : 0; }
  function crew() { return S.stash + partnerLoot(); }
  function aiLoot() {
    var secs = num('round.secs', 60), u = Math.max(0, Math.min(1, S.t / secs)), sd = S.seed || 1;
    var rnd = ((Math.abs(Math.floor(sd)) % 233280) * 9301 + 49297) % 233280 / 233280;
    var solo = num('ai.totalSolo', 2400), both = num('ai.totalPair', 4600);
    // partner gone: the AI's target shrinks to solo plus the pair's extra for the share of the round they were there
    var total = (!pair2() ? solo : S.leftAt != null ? solo + (both - solo) * Math.min(1, S.leftAt / secs) : both) * (1 + num('ai.swing', 0.12) * (rnd * 2 - 1));
    var curve = Math.pow(Math.max(0, Math.min(1, (S.t - 2) / (secs - 2))), 1.3);   // nothing for 2 s, behind the straight line, catches up late
    return Math.max(0, total * curve - num('ai.tipHit', 150) * (S.tips + (pair2() ? P.rt : 0)));
  }

  // ---------- step (fixed)
  var DT = 1 / 60;
  function step() {
    var a = S.actor, demo = S.phase === 'intro', secs = num('round.secs', 60);
    if (tipT > 0) { tipT -= DT; if (tipT <= 0) $('tiptext').textContent = ''; }
    if (!demo && S.phase !== 'play') return;
    S.t += DT;
    if (demo) {
      S.demo -= DT;
      var v = S.sources[S.demo > 2 ? 0 : 1] || S.sources[0];
      if (S.demo < 3.6 && !a.air && v && !near(a, v)) hop(a, v.x, v.y + 48);
      if (S.demo <= 0) { start(true); return; }
    }
    move(a);
    if (!demo && S.mode === 'pair') netStep();
    if (S.closing != null) { if (S.t >= S.closing + 1.2) end(); return; }
    if (!demo && !pair2()) ghost();
    // accounts open or shut
    if (S.lock > 0) S.lock -= DT;
    S.sources.forEach(function (s) { if (s.lockT > 0) s.lockT -= DT; s.open = S.lock <= 0 && s.lockT <= 0; });
    // take
    var on = !a.air && a.rest <= 0 ? spotAt(a) : null, taking = null;
    if (on !== S.lastOn) { if (on && on.kind === 'source') S.drains[on.id] = (S.drains[on.id] || 0) + 1; S.lastOn = on; }
    if (on && on.kind === 'source' && on.open) {
      taking = on; S.took = true;
      var shared = pair2() && S.rival.connected && S.rival.on === on && !demo;
      S.stash += on.rate * (shared ? num('contestedShare', 1.25) : 1) * DT; sfx('drain');
      if (shared) coach('coach_shared');
      if (Math.random() < 0.3) S.fx.push({ x: on.x + (Math.random() - 0.5) * 40, y: on.y, t: 0 });
      if (!demo && on.id !== 'vault' && S.t > 5) coach('coach_vault');
    }
    S.taking = taking;
    for (var i = S.fx.length - 1; i >= 0; i--) { S.fx[i].t += DT; if (S.fx[i].t > 0.5) S.fx.splice(i, 1); }
    if (demo) return;
    var sheltered = on && on.kind === 'shelter';
    // suspicion
    S.floor = Math.min(num('suspicion.floorMax', 50), S.floor + num('suspicion.floorRise', 0.9) * DT);
    S.exposure += taking ? taking.heat * DT : -num('suspicion.cool', 9) * (sheltered ? num('suspicion.shelterMult', 3) : 1) * DT;
    S.exposure = Math.max(sheltered ? 0 : S.floor, Math.min(100, S.exposure));
    S.peak = Math.max(S.peak, S.exposure);
    if (S.exposure > 60) coach('coach_suspicion');
    if (S.exposure >= 100 && S.lock <= 0) {
      S.lock = num('suspicion.lockdown', 3.5); S.exposure = 60; sfx('lockdown');
      if (!coach('coach_terms')) toast(say('hit_suspicion', null, 'Accounts frozen!'), 2.5);
    }
    // hazards: none until the first dollar, then a quiet spell, then gaps that shrink with suspicion
    if (S.safe > 0) S.safe -= DT;
    if (S.shake > 0) S.shake -= DT;
    var left = secs - S.t;
    if (S.took) {
      if (S.hazT == null) S.hazT = num('hazards.quiet', 2.5);
      S.hazT -= DT;
      if (S.hazT <= 0 && S.hazards.length < 2) {
        var k = S.tries.captcha.launched <= S.tries.otp.launched ? 'captcha' : 'otp';
        if (S.tries.captcha.launched + S.tries.otp.launched > 1 && Math.random() < 0.4) k = k === 'otp' ? 'captcha' : 'otp';
        launch(k);
        var gc = num('hazards.gapCalm', 3.4), gh = num('hazards.gapHot', 1.1);
        S.hazT = (gc + (gh - gc) * S.exposure / 100) * (left <= 20 ? 1 - num('hazards.lateBoost', 0.25) : 1);
      }
    }
    hazards(); carriers();
    // tip card
    if (S.t >= S.tipNext && S.baitSpots.length) {
      S.tipNext += num('tip.every', 11);
      var bs = S.baitSpots[0]; S.bait = [{ x: bs.x, y: bs.y, t: num('tip.lasts', 3.5), spot: bs }]; coach('coach_tip');
    }
    if (S.bait.length) {
      var b = S.bait[0]; b.t -= DT;
      if (on === b.spot) { S.stash += num('tip.bonus', 100); S.pop = 1; S.tips++; S.bait = []; sfx('tip'); toast(say('tip_ai', null, 'Tip-off! The AI loses ' + money(num('ai.tipHit', 150)))); }
      else if (b.t <= 0) S.bait = [];
    }
    var lt = Math.ceil(left);
    if (lt <= 5 && lt > 0 && lt < S.lastTick) { S.lastTick = lt; sfx('tick'); }
    if (S.t >= secs) { if (pair2() && S.rival.connected) { S.closing = S.t; syncNow(); } else end(); }
  }

  // ---------- end of round
  var endAt = 0;
  function record(outcome) {
    return { stage: 'round', mode: pair2() ? 'pair' : 'ghost', outcome: outcome, secs: Math.round(S.t * 10) / 10,
      score: Math.round(S.stash), loot: Math.round(S.stash), partnerLoot: Math.round(partnerLoot()), crewLoot: Math.round(crew()),
      rivalLoot: Math.round(aiLoot()), hits: S.hits, bagsLost: S.bagsLost,
      bagsTackled: S.bagsTackled, tips: S.tips, peakSuspicion: Math.round(S.peak), tries: S.tries, drains: S.drains };
  }
  function showEnd() {
    var all = Math.round(crew()), ai = Math.round(aiLoot()), diff = all - ai;
    var res = diff > 0 ? 'win' : 'lose', m = money(Math.abs(diff));
    S.phase = diff > 0 ? 'won' : 'over'; S.result = res;
    $('endtitle').textContent = say('end_' + res, { margin: m }, res === 'win' ? 'You beat the AI by ' + m : 'The AI wins by ' + m);
    $('endline').textContent = say('end_you', { loot: money(all) }, 'Crew took ' + money(all)) + (pair2() ? ' (' + money(S.stash) + ' + ' + money(partnerLoot()) + ')' : '') + '  ·  ' + say('end_rival', { rivalLoot: money(ai) }, 'The AI took ' + money(ai));
    var mail = say('line_' + res, { round: rounds }), from = say('email_from');
    $('endmail').textContent = mail ? (from ? from + ' ' : '') + mail : '';
    $('endbtn').textContent = say('again', null, 'Go again'); $('endmenu').textContent = say('menu', null, 'Menu');
    return res;
  }
  function end() {
    rounds++; S.hazards = []; S.carriers = []; S.bait = []; S.closing = null;
    var res = showEnd(), mine = Math.round(S.stash); sfx(res);
    try { if (GAME.report) GAME.report(record(res === 'win' ? 'clear' : 'lost:ai')); } catch (e) {}
    $('endnet').textContent = ''; $('crowd').hidden = true; $('end').hidden = false; toast('');
    endAt = performance.now();
    var N = GAME.NET;
    if (N && N.scores) {
      try { if (N.submit) N.submit({ loot: mine }); } catch (e) {}
      var ask = function () { try { Promise.resolve(N.scores({ fresh: true })).then(showNet, function () {}); } catch (e) {} };
      ask(); clearTimeout(S.again); S.again = setTimeout(function () { if (S.phase === 'won' || S.phase === 'over') ask(); }, 2600);   // again once both phones' records have landed
    }
  }
  function showNet(b) {
    if (!b || S.phase === 'play' || S.phase === 'intro') return;
    var out = [];
    if (b.me && b.me.name) S.serverName = b.me.name;
    if (b.place && b.of > 1) out.push(say('rank', { rank: b.place, of: b.of }, 'You are #' + b.place + ' of ' + b.of) + (b.me && b.me.name ? '\n' + say('board_name', { name: b.me.name }, 'On the board you are ' + b.me.name) : ''));
    var rows = (b.top || []).slice(0, 5); if (b.aiRow && b.aiRow.loot > 0) rows = rows.concat([{ name: say('ai_name', null, 'THE AI'), loot: b.aiRow.loot }]).sort(function (x, y) { return y.loot - x.loot; });
    if (rows.length) out.push(rows.map(function (r, i) { return (b.me && b.me.name && r.name === b.me.name ? '▶ ' : '') + (i + 1) + '. ' + (r.name || '—') + '  ' + money(r.loot != null ? r.loot : r.score); }).join('\n'));
    var goal = num('crowdGoal', 0);
    $('endnet').textContent = out.join('\n');
    // the room's totals come only from the server, so two partners see the same numbers
    if (typeof b.humans === 'number' && typeof b.ai === 'number' && b.humans + b.ai > 0) {
      var hu = b.humans, ai = b.ai, lead = hu - ai, sh = Math.max(3, Math.min(97, hu / (hu + ai) * 100));
      $('crowdline').textContent = (say('versus_title') ? say('versus_title') + '\n' : '') + say('versus', { humans: money(hu), ai: money(ai) }, 'Humans ' + money(hu) + ' · The AI ' + money(ai)) +
        '\n' + (lead >= 0 ? say('versus_humans', { lead: money(lead) }, 'Humans lead by ' + money(lead)) : say('versus_ai', { lead: money(-lead) }, 'The AI leads by ' + money(-lead)));
      var f = $('crowdfill');
      if ($('crowd').hidden) { f.style.transition = 'none'; f.style.width = '50%'; $('crowd').hidden = false; }
      setTimeout(function () { f.style.transition = 'width 1s ease-out'; f.style.width = sh + '%'; }, 60);
    } else $('crowd').hidden = true;
  }

  // ---------- pairing: each phone runs its own board; only loot, hop target and two counters cross
  var P = { on: false, startAt: null, cd: false, code: '', busy: false, rb: 0, rt: 0, ht: -1, timer: 0, lost: false };
  function net() { var N = window.NET || GAME.NET; return N && N.start && N.sync ? N : null; }
  function nameFor(seed, p) {
    var n = DATA.story && DATA.story.names;
    if (!n || seed == null || !n.rank || !n.condition || !n.relation) return '';
    var k = (Math.abs(Math.floor(seed)) % 1000000007) + p * 7919;
    return n.rank[k % n.rank.length] + ' ' + n.condition[(k >> 3) % n.condition.length] + ' ' + n.relation[(k >> 6) % n.relation.length];
  }
  function pairShow(title, code, msg, pad) {
    $('pair').hidden = false; $('menu').hidden = true; $('end').hidden = true;
    $('pairtitle').textContent = title; $('paircode').textContent = code; $('pairmsg').textContent = msg || ''; $('pad').hidden = !pad;
    $('pairback').textContent = say('back', null, 'Back');
  }
  function pairFail(e) {
    var bad = e && e.message === 'no_room';
    P.code = ''; P.busy = false;
    if (bad) pairShow(say('pair_enter', null, 'Type your rival\'s game number'), '_ _ _', say('pair_bad', null, 'No game with that number.'), true);
    else { P.on = false; pairShow('', '', say('pair_offline', null, 'Service unavailable. Practise against a ghost instead.'), false); }
  }
  function pair(kind) {
    var N = net();
    if (!N) { $('menumsg').textContent = say('pair_offline', null, 'Service unavailable. Practise against a ghost instead.'); return; }
    P.code = ''; P.busy = false; P.cd = false; P.startAt = null;
    if (kind === 'join') { pairShow(say('pair_enter', null, 'Type your rival\'s game number'), '_ _ _', '', true); return; }
    pairShow(say('pair_code', null, 'Your game number'), '…', '', false);
    try {
      N.start().then(function (r) {
        if ($('pair').hidden) return;
        P.on = true; loop();
        pairShow(say('pair_code', null, 'Your game number'), r.room, say('pair_show', null, 'Tell your rival this number.') + ' ' + say('pair_how', null, 'They tap Join a game and type it.'), false);
      }, pairFail);
    } catch (e) { pairFail(e); }
  }
  function digit(d) {
    if (P.busy) return;
    if (d === 'x') P.code = P.code.slice(0, -1); else if (P.code.length < 3) P.code += d;
    $('paircode').textContent = (P.code + '___').slice(0, 3).split('').join(' '); $('pairmsg').textContent = '';
    if (P.code.length === 3) {
      P.busy = true; $('pairmsg').textContent = say('pair_wait', null, 'Waiting…');
      try { net().join(P.code).then(function (r) { P.busy = false; P.on = true; loop(); if (typeof r.startAt === 'number') begin(r.startAt, r.seed); }, pairFail); } catch (e) { pairFail(e); }
    }
  }
  function begin(startAt, seed) {       // both phones start on the server's clock
    var N = net(), pid = (N.room && N.room.pid) || 1;
    if (seed == null && N.room) seed = N.room.seed;
    P.startAt = startAt; P.cd = true; S.swap = pid === 2; tint(); S.seed = Math.floor(startAt / 1000) % 233280 + 7;
    S.myName = nameFor(seed, pid); S.rivalName = nameFor(seed, 3 - pid);
    pairShow('', '3', say('pair_found', null, 'Rival is in. Get ready.'), false);
    var pt = $('pairtitle'), me = document.createElement('span'), them = document.createElement('span');
    me.textContent = say('you', null, 'You') + (S.myName ? ' · ' + S.myName : ''); me.style.color = 'var(--you)';
    them.textContent = S.rivalName || say('partner', null, 'Partner'); them.style.color = 'var(--rival)';
    pt.appendChild(me); pt.appendChild(document.createTextNode(' + ')); pt.appendChild(them);
    pt.appendChild(document.createTextNode(' ' + say('vs_ai', null, 'vs THE AI')));
    sfx('start');
  }
  function pairTick() {
    if (!P.cd) return;
    var N = net(), el = N.now() - P.startAt;
    if (el < 0) { $('paircode').textContent = Math.ceil(-el / 1000); return; }
    P.cd = false; P.rb = 0; P.rt = 0; P.ht = -1; P.lost = false;
    play('pair'); S.seed = Math.floor(P.startAt / 1000) % 233280 + 7; S.t = el / 1000; loop();
  }
  function payload() {
    var a = S.actor, live = S.mode === 'pair' && S.phase !== 'intro';
    return { loot: live ? Math.round(S.stash) : 0, hx: +(a.tx / W).toFixed(3), hy: +((a.ty - TOP) / (H - TOP - BOT)).toFixed(3),
      ht: live ? S.hopAt : 0, bags: live ? S.bagsLost : 0, tips: live ? S.tips : 0 };
  }
  function syncNow() {
    var N = net(); if (!N || !P.on) return;
    try { N.sync(payload()).then(heard, function () {}); } catch (e) {}
  }
  function loop() {
    clearTimeout(P.timer); if (!P.on) return;
    var fast = S.mode === 'pair' && S.phase === 'play';
    P.timer = setTimeout(function () { syncNow(); loop(); }, fast ? num('sync.paired', 500) : num('sync.idle', 2000));
  }
  function heard(res) {
    if (!res || !P.on) return;
    var r = S.rival, rv = res.rival, live = S.mode === 'pair' && S.phase === 'play';
    if (typeof res.startAt === 'number' && res.startAt !== P.startAt && !live) { begin(res.startAt, res.seed); return; }
    if (S.mode !== 'pair' || S.phase === 'intro' || P.cd) return;
    var gone = !rv || rv.age > num('sync.lostAfter', 5000);
    if (live) {
      if (gone && S.t > 3 && !P.lost) { P.lost = true; S.leftAt = Math.max(0, S.t - num('sync.lostAfter', 5000) / 1000); r.connected = false; r.on = null; toast(say('pair_left', null, 'Partner left. Carry on alone.'), 3); }
      if (!gone && P.lost) { P.lost = false; S.leftAt = null; r.connected = true; }
    }
    if (!rv || P.lost) return;
    if (live || rv.loot !== Math.round(r.stash)) r.stash = Math.max(live ? 0 : r.stash, rv.loot);
    if (!live) { showEnd(); return; }
    r.connected = true;
    if (rv.ht > 0 && rv.ht !== P.ht && rv.hx != null) {
      P.ht = rv.ht; var p = px({ x: rv.hx, y: rv.hy }), sp = null;
      S.spots.forEach(function (o) { if (Math.hypot(o.x - p.x, o.y - p.y) < 78) sp = o; });
      if (sp) hop(r, sp.x + 28, sp.y + 48); else hop(r, p.x, p.y);
    }
    while (rv.bags > P.rb) { P.rb++; gift(Math.max(50, Math.min(Math.max(rv.loot * num('hit.share', 0.3), num('hit.min', 150)), num('hit.max', 1500)))); }
    if (rv.tips > P.rt) { P.rt = rv.tips; toast(say('tip_ai', null, 'Tip-off! The AI loses ' + money(num('ai.tipHit', 150)))); }
  }
  function netStep() {
    var N = net(), r = S.rival;
    if (N && P.startAt != null) S.t = Math.max(0, (N.now() - P.startAt) / 1000);
    move(r); r.on = r.air || !r.connected ? null : spotAt(r);
  }
  function leave() { P.on = false; P.cd = false; clearTimeout(P.timer); try { var N = net(); if (N && N.leave) N.leave(); } catch (e) {} S.myName = S.rivalName = ''; }
  function rematch() {
    var N = net();
    if (!N || !N.again || !P.on) { leave(); play('ghost'); return; }
    pairShow('', '…', say('pair_wait', null, 'Waiting…'), false);
    try { N.again().then(function (r) { if (typeof r.startAt === 'number' && r.startAt !== P.startAt) begin(r.startAt, r.seed); }, function () { leave(); play('ghost'); }); } catch (e) { leave(); play('ghost'); }
  }
  (function () {
    var pad = $('pad');
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'x'].forEach(function (d) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = d === 'x' ? '⌫' : d;
      if (!d) b.style.visibility = 'hidden'; else b.addEventListener('click', function () { digit(d); });
      pad.appendChild(b);
    });
  })();
  $('pairback').addEventListener('click', function () { leave(); menu(); });
  GAME._P = P;

  // ---------- draw
  function hud() {
    var pl = partnerLoot(), ai = aiLoot(), scale = Math.max(num('hit.max', 1500), crew(), ai) * 1.15, secs = num('round.secs', 60), left = Math.max(0, Math.ceil(secs - S.t));
    $('num').textContent = money(crew()); $('rnum').textContent = money(S.phase === 'intro' ? 0 : ai);
    if (S.pop > 0) S.pop -= 0.06; $('num').style.transform = 'scale(' + (1 + Math.max(0, S.pop || 0) * 0.35 + (S.taking ? 0.08 + Math.sin(S.t * 18) * 0.06 : 0)) + ')';
    $('qbar').style.width = S.stash / scale * 100 + '%'; $('pbar').style.width = pl / scale * 100 + '%';
    $('rbar').style.width = (S.phase === 'intro' ? 0 : ai) / scale * 100 + '%';
    $('xbar').style.width = S.exposure + '%';
    $('hud').className = S.lock > 0 || S.exposure > 50 ? 'hot' : '';
    $('clock').textContent = S.phase === 'intro' ? secs : left; $('clock').className = left <= 5 && S.phase === 'play' ? 'low' : '';
  }
  function crook(m, id, color, t) {
    var bob = m.air ? -10 : Math.sin(t * 5) * 2;
    if (m === S.actor && S.jump > 0) { S.jump -= 1 / 60; bob = -Math.sin(S.jump / 0.22 * 3.14) * 18; }
    ctx.fillStyle = '#00000055'; ctx.beginPath(); ctx.ellipse(m.x, m.y + 24, 16, 5, 0, 0, 7); ctx.fill();
    sprite(id, m.x, m.y + bob, 54, color);
  }
  function card(s, t) {
    if (s.jolt > 0) s.jolt -= 1 / 60;
    var w = 122, h = 92, x = s.x - w / 2 + (s.jolt > 0 ? Math.sin(s.jolt * 90) * 5 : 0), y = s.y - h / 2, src = s.kind === 'source', shut = src && !s.open;
    ctx.fillStyle = s.kind === 'shelter' ? C.shelter : C.card; ctx.strokeStyle = S.taking === s ? C.gold : C.hair; ctx.lineWidth = S.taking === s ? 3 : 1.5;
    rr(x, y, w, h, 14); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = shut ? 0.18 : 1;
    sprite(s.id, x + 28, y + 30, 40, C.accent);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    if (src) { ctx.font = '800 18px system-ui'; ctx.fillStyle = C.gold; ctx.fillText('$' + s.rate + '/s', x + 54, y + 30); }
    var lb = say(s.id, null, s.id), fs = 13;
    ctx.font = '700 13px system-ui'; while (ctx.measureText(lb).width > w - 16 && fs > 9) { fs--; ctx.font = '700 ' + fs + 'px system-ui'; }
    ctx.textAlign = 'center'; ctx.fillStyle = C.ink; ctx.fillText(lb, s.x, y + 64);
    var nt = src ? '' : say(s.id + '_note');
    if (nt) { ctx.font = '500 10px system-ui'; ctx.fillStyle = C.muted; ctx.fillText(nt, s.x, y + 79); }
    ctx.globalAlpha = 1;
    if (shut) text(say('locked', null, 'LOCKED'), s.x, s.y - 14, '800 15px system-ui', C.warn);
    else if (src && pair2() && S.rival.connected && S.rival.on === s && S.taking === s) text(say('double', null, 'DOUBLE TEAM x' + num('contestedShare', 1.25)), s.x, s.y - 54, '800 12px system-ui', C.gold);
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    var a = S.actor, t = S.t, i, sh = S.shake > 0 ? S.shake : 0;
    ctx.save(); if (sh) ctx.translate((Math.random() - 0.5) * 28 * sh, (Math.random() - 0.5) * 28 * sh);
    S.spots.forEach(function (s) {
      if (s.kind !== 'bait') { card(s, t); return; }
      if (S.bait.length) return;   // empty tip slot: a dim dashed outline, so the corner is not bare floor
      ctx.strokeStyle = C.hair; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]); rr(s.x - 56, s.y - 36, 112, 72, 14); ctx.stroke(); ctx.setLineDash([]);
      text(say('tip', null, 'Tip'), s.x, s.y - 6, '600 11px system-ui', C.muted); text(say('soon', null, 'soon'), s.x, s.y + 10, '500 10px system-ui', C.muted);
    });
    S.bait.forEach(function (b) {
      var p = 1 + Math.sin(t * 10) * 0.06; ctx.fillStyle = C.card; ctx.strokeStyle = C.gold; ctx.lineWidth = 3;
      rr(b.x - 56 * p, b.y - 36 * p, 112 * p, 72 * p, 14); ctx.fill(); ctx.stroke();
      sprite('tip', b.x - 30, b.y - 6, 36, C.gold);
      ctx.textAlign = 'left'; ctx.font = '700 11px system-ui'; ctx.fillStyle = C.ink; ctx.fillText(say('tip', null, 'Cashback').slice(0, 14), b.x - 10, b.y - 8);
      ctx.fillStyle = C.gold; ctx.fillRect(b.x - 46, b.y + 22, 92 * Math.max(0, b.t / num('tip.lasts', 3.5)), 5);
    });
    S.fx.forEach(function (f) {
      if (f.t < 0) return;
      if (f.burst === 3) { ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.globalAlpha = Math.max(0, (0.5 - f.t) * 4); ctx.beginPath(); ctx.arc(f.x, f.y, 10 + (f.t - 0.25) * 110, 0, 7); ctx.stroke(); }
      else if (f.burst) { ctx.strokeStyle = f.burst === 1 ? C.warn : C.gold; ctx.lineWidth = 5; ctx.globalAlpha = 1 - f.t * 2; ctx.beginPath(); ctx.arc(f.x, f.y, 20 + f.t * 120, 0, 7); ctx.stroke(); }
      else { var k = f.t * 2, e2 = k * k; ctx.globalAlpha = k < 0.8 ? 1 : (1 - k) * 5; var fx = f.x + (W * 0.25 - f.x) * e2, fy = f.y + (58 - f.y) * e2 - Math.sin(k * 3.14) * 30; if (art('coin')) sprite('coin', fx, fy, 18); else { ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(fx, fy, 5, 0, 7); ctx.fill(); } }
    });
    ctx.globalAlpha = 1;
    if (S.phase !== 'intro' && (!pair2() || S.rival.connected)) crook(S.rival, pair2() ? (S.swap ? 'crook' : 'rival') : (art('ai') ? 'ai' : 'rival'), S.swap ? C.you : C.rival, t + 1);
    if (a.air) { ctx.strokeStyle = '#f4f2ec66'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(a.tx, a.ty, 12, 0, 7); ctx.stroke(); }
    if (S.safe > 0 && Math.sin(t * 40) > 0) ctx.globalAlpha = 0.4;
    crook(a, S.swap ? 'rival' : 'crook', S.swap ? C.rival : C.you, t);
    ctx.globalAlpha = 1;
    for (i = 0; i < S.hazards.length; i++) {
      var h = S.hazards[i], hx = h.x, hy = h.y, flash = Math.sin(t * 30) > 0;
      if (h.kind === 'otp' && h.state === 'warn') {
        hx += Math.sin(t * 60) * 3;
        ctx.strokeStyle = C.warn; ctx.lineWidth = 3; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(h.x + h.dx * 900, h.y + h.dy * 900); ctx.stroke(); ctx.setLineDash([]);
      }
      if (h.kind === 'captcha' && (h.state === 'come' || flash)) { ctx.strokeStyle = C.warn; ctx.lineWidth = 5; rr(h.target.x - 64, h.target.y - 49, 128, 98, 16); ctx.stroke(); }
      ctx.fillStyle = C.card; ctx.strokeStyle = C.warn; ctx.lineWidth = 2; rr(hx - 26, hy - 26, 52, 52, 10); ctx.fill(); ctx.stroke();
      sprite(h.kind, hx, hy, 44, C.warn);
    }
    for (i = 0; i < S.carriers.length; i++) {
      var c = S.carriers[i];
      ctx.fillStyle = c.own ? C.warn : C.gold; ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(c.x, c.y, 46, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = c.own ? C.warn : C.gold; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(c.x, c.y, 46, -1.57, -1.57 + 6.283 * Math.max(0, c.t / c.T)); ctx.stroke();
      sprite('bag', c.x, c.y + Math.sin(t * 16) * 3, 66, C.gold);
      text(c.own ? say('bag_tap', null, 'Tap it!') : say('bag_steal', null, 'Grab it!'), c.x, c.y - 56, '800 15px system-ui', C.ink);
      text(money(c.holds), c.x, c.y + 54, '800 14px system-ui', C.gold);
    }
    ctx.restore();
    if (sh) { ctx.fillStyle = S.swap ? C.rival : C.you; ctx.globalAlpha = sh * 0.8; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    hud();
  }

  // ---------- loop: fixed step, capped per frame
  var last = 0, acc = 0;
  function frame(now) {
    acc += Math.min(0.1, (now - last) / 1000 || 0); last = now;
    while (acc >= DT) { step(); acc -= DT; }
    pairTick(); draw(); requestAnimationFrame(frame);
  }

  // ---------- input: one tap
  var lastTap = 0, CNT = { taps: 0, hops: 0, tapsToBag: 0 };
  function tap(e) {
    try { if (GAME.AUDIO && GAME.AUDIO.unlock) GAME.AUDIO.unlock(); } catch (er) {}
    var tg = e.target && e.target.tagName;
    if (tg === 'BUTTON') return;
    if (e.cancelable) e.preventDefault();
    var now = performance.now(); if (now - lastTap < 80) return; lastTap = now;   // pointerdown + touchstart for one touch
    if (!$('pair').hidden) return;
    if (S.phase === 'intro') { leave(); play('ghost'); return; }           // a tap skips the demo into practice
    if (S.phase !== 'play') return;
    var pt = e.touches && e.touches[0] ? e.touches[0] : e;
    var rc = cv.getBoundingClientRect(), x = pt.clientX - rc.left, y = pt.clientY - rc.top, best = null, bd = 1e9, bag = null, bg = 1e9, i;
    if (Math.abs(rc.width - W) > 1 || Math.abs(rc.height - H) > 1) resize();
    CNT.taps++; S.fx.push({ x: x, y: y, t: 0.25, burst: 3 });
    // the card under the finger, else the nearest
    S.spots.forEach(function (o) {
      if (o.kind === 'bait' && !S.bait.length) return;
      var dx = Math.max(0, Math.abs(o.x - x) - 77), dy = Math.max(0, y < o.y ? o.y - y - 62 : y - o.y - 90), d = Math.hypot(dx, dy);
      if (d < bd) { bd = d; best = o; }
    });
    // a bag takes the tap only when the finger is on it, or it is nearer than any card
    for (i = 0; i < S.carriers.length; i++) { var d = Math.hypot(S.carriers[i].x - x, S.carriers[i].y - y); if (d < bg) { bg = d; bag = S.carriers[i]; } }
    if (bag && (bg <= 44 || (bg < 70 && bg < bd))) { CNT.tapsToBag++; grab(bag); return; }
    if (!best) return;
    if (best.kind === 'source' && !best.open) { toast(say('locked', null, 'Locked') + '. ' + say('locked_hint', null, 'Try another account.'), 1.2); best.jolt = 0.3; }
    if (!S.actor.air && Math.hypot(S.actor.x - best.x, S.actor.y - best.y - 48) < 3) S.jump = 0.22;   // already there: hop in place
    hop(S.actor, best.x, best.y + 48); CNT.hops++; sfx('hop'); S.hopAt = Math.round(S.t * 1000);
  }
  window.addEventListener('touchstart', tap, { passive: false });
  window.addEventListener('pointerdown', tap, { passive: false });
  $('bghost').addEventListener('click', function () { leave(); play('ghost'); });
  $('bstart').addEventListener('click', function () { pair('start'); });
  $('bjoin').addEventListener('click', function () { pair('join'); });
  $('endbtn').addEventListener('click', function () {
    if (performance.now() - endAt < 400) return;
    if (S.mode === 'pair') rematch(); else play('ghost');
  });
  $('endmenu').addEventListener('click', function () { if (performance.now() - endAt > 400) { leave(); menu(); } });
  function muteShow() { var A = GAME.AUDIO; $('mute').hidden = !A || !A.mute; $('mute').textContent = A && A.muted ? '🔇' : '🔊'; }
  $('mute').addEventListener('click', function () { var A = GAME.AUDIO; try { if (A && A.mute) A.mute(!A.muted); } catch (e) {} muteShow(); });
  muteShow();
  window.addEventListener('resize', resize); window.addEventListener('orientationchange', function () { setTimeout(resize, 200); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
  setTimeout(resize, 300); setTimeout(resize, 1500);
  window.addEventListener('pagehide', function () { if (S.phase === 'play' && GAME.report) try { GAME.report(record('quit')); } catch (e) {} });

  // ---------- harness
  GAME.state = function () {
    var a = S.actor, r = S.rival, live = S.phase === 'play';
    return { phase: S.phase, level: 'round', mode: S.mode, stash: S.phase === 'intro' ? 0 : Math.round(S.stash), quota: Math.max(1, Math.round(aiLoot()) + 1), crew: Math.round(crew()), ai: { stash: Math.round(aiLoot()) }, taps: CNT.taps, hops: CNT.hops, tapsToBag: CNT.tapsToBag,
      partner: pair2() ? { stash: Math.round(r.stash), x: r.x, y: r.y, connected: r.connected } : null, exposure: Math.round(S.exposure),
      secsLeft: Math.max(0, num('round.secs', 60) - S.t), result: live || S.phase === 'intro' ? null : S.result,
      actor: { x: a.x, y: a.y, air: a.air },
      rival: { stash: Math.round(aiLoot()), x: r.x, y: r.y, connected: r.connected, ghost: r.ghost, ai: true },
      sources: S.sources.map(function (s) { return { id: s.id, x: s.x, y: s.y, value: s.rate, open: s.open }; }),
      shelters: S.shelters.map(function (s) { return { id: s.id, x: s.x, y: s.y }; }),
      hazards: S.hazards.map(function (h) { return { id: h.id, kind: h.kind, x: h.x, y: h.y, warn: !!h.warn, target: h.target ? h.target.id : null }; }),
      carriers: S.carriers.map(function (c) { return { x: c.x, y: c.y, holds: Math.round(c.holds), own: c.own }; }),
      bait: S.bait.map(function (b) { return { x: b.x, y: b.y }; }) };
  };
  GAME.assets = function () {
    var out = [], k;
    var sp = (DATA.art && DATA.art.sprites) || {};
    for (k in sp) out.push({ kind: 'sprite', id: k, label: sp[k].label || k, svg: sp[k].svg, draw: sp[k].draw });
    out.push({ kind: 'level', id: 'round', label: say('bank', null, 'Fort Nocks'), data: DATA.levels || null });
    var ln = (DATA.story && DATA.story.lines) || {};
    for (k in ln) { var t = ln[k]; if (Array.isArray(t)) t = t.join(' / '); if (typeof t === 'string') out.push({ kind: 'line', id: k, label: k, text: t }); }
    [['sound', DATA.sound], ['music', DATA.music]].forEach(function (p) {
      var tb = (p[1] && (p[1].sounds || p[1])) || {};
      for (var id in tb) out.push({ kind: p[0], id: id, label: (tb[id] && tb[id].label) || id,
        play: (tb[id] && tb[id].play) || (function (i) { return function () { sfx(i); }; })(id) });
    });
    return out;
  };
  // hooks for pairing (same file, later section) and for tests
  GAME.play = play; GAME.menu = menu; GAME._S = S; GAME._gift = gift; GAME._launch = launch; GAME._say = say; GAME._num = num; GAME._toast = toast; GAME._end = end;

  // ---------- go
  resize();
  if (new URLSearchParams(location.search).get('goto')) play('ghost'); else menu();
  requestAnimationFrame(frame);
})();
