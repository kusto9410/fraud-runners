// window.NET (also GAME.NET): the page's way of asking the server. Pairing, the rival's numbers, the leaderboard.
// No live connection: the engine asks again. Every call gives up after DATA.levels.sync.timeout (2.5 s).
//
//   NET.start()        -> Promise { room, pid: 1, seed, startAt: null }           room = three-digit string
//   NET.join(room)     -> Promise { room, pid: 2, seed, startAt }                 rejects Error('no_room') for a wrong or stale number
//   NET.sync({ loot, hx, hy, ht, bags, tips })
//                      -> Promise { now, startAt, seed, round, rival }           rival: null | { loot, hx, hy, ht, bags, tips, age }
//   NET.again()        -> Promise { room, pid, seed, startAt }                    "Go again", same partner; both phones get the same startAt
//   NET.leave()           forget the room (back to the first screen, or into a ghost game)
//   NET.now()             server-clock ms, as good as the last answer; compare with startAt
//   NET.room              null, or { room, pid, seed, round, startAt }
//   Pairing calls reject with Error('no_room' | 'timeout' | 'down' | 'no_run'): the engine then offers the ghost.
//
//   NET.scores(opt)    -> Promise board or null; never rejects. Hide the board, bar and name when null.
//                         { players, plays, total, crowd, top: [{ name, score, loot }], all, me: { name }, place, of,
//                           goal, emptied, bank, inBank, humans, ai, lead, aiBest, aiRow }
//                           humans / ai = everything the players / the AI have stolen in all sessions (builds e16 on);
//                           lead = humans - ai; aiRow = { name, loot, ai: true }, the AI's best round, for the top list  goal = DATA.levels.crowdGoal; emptied = banks emptied so far;
//                           bank = emptied + 1; inBank = crowd % goal (progress in the bank being drained now)
//                         scores() asks at most every ten seconds (in play); scores({ fresh: true }) asks now (end screen, once).
//   NET.submit({ loot })  after a round: remembers my best loot, so `place` is right. Sends nothing (telemetry.js sends the record).
//   NET.rank(board, myBest) -> { rank, of } or null
//
// The run id is GAME.RUN (telemetry.js), the same `run` the play record carries. Without telemetry.js one is made here.
(function () {
  var G = window.GAME = window.GAME || {};
  var RUN = /^[A-Za-z0-9]{4,32}$/;
  var room = null, skew = 0, best = null;
  var last = null, lastAt = 0, pending = null, GAP_MS = 10000;

  function limit() { try { return (window.DATA.levels.sync.timeout) || 2500; } catch (e) { return 2500; } }

  function runId() {
    var r = String((window.GAME && window.GAME.RUN) || '');
    if (RUN.test(r)) return r;
    if (!G._netRun) G._netRun = 'n' + Math.random().toString(36).slice(2, 11).replace(/[^a-z0-9]/g, '0') + '000';
    return G._netRun;
  }

  // Resolves { status, body } or rejects Error('timeout' | 'down').
  function call(path, body, ms) {
    return new Promise(function (ok, fail) {
      var done = false, ctl = null, timer;
      function end(fn, v) { if (done) return; done = true; clearTimeout(timer); fn(v); }
      try {
        ctl = typeof AbortController === 'function' ? new AbortController() : null;
        timer = setTimeout(function () { end(fail, new Error('timeout')); try { if (ctl) ctl.abort(); } catch (e) {} }, ms);
        var sent = Date.now();
        var opt = { cache: 'no-store', signal: ctl ? ctl.signal : undefined };
        if (body) { opt.method = 'POST'; opt.body = JSON.stringify(body); opt.headers = { 'content-type': 'text/plain' }; }
        fetch(path, opt).then(function (res) {
          return res.json().then(function (b) {
            if (b && typeof b.now === 'number') skew = b.now - (sent + Date.now()) / 2;
            end(ok, { status: res.status, body: b });
          });
        }).catch(function () { end(fail, new Error('down')); });
      } catch (e) { end(fail, new Error('down')); }
    });
  }

  function seat(path, body) {
    return call(path, body, limit()).then(function (r) {
      var b = r.body;
      if (b && b.error === 'no_room') throw new Error('no_room');
      if (r.status !== 200 || !b || !b.room) throw new Error('down');
      room = { room: b.room, pid: b.pid, seed: b.seed, round: b.round, startAt: b.startAt };
      return { room: b.room, pid: b.pid, seed: b.seed, round: b.round, startAt: b.startAt };
    });
  }

  function start() { return seat('/join', { run: runId() }); }
  function join(n) {
    n = String(n == null ? '' : n);
    if (!/^[0-9]{3}$/.test(n)) return Promise.reject(new Error('no_room'));
    return seat('/join', { run: runId(), room: n });
  }
  function again() {
    if (!room) return Promise.reject(new Error('no_room'));
    return seat('/join', { run: runId(), room: room.room, again: 1 });
  }
  function leave() { room = null; }

  function sync(s) {
    if (!room) return Promise.reject(new Error('no_room'));
    s = s || {};
    var mine = room;
    return call('/sync', { room: mine.room, run: runId(), round: mine.round, loot: +s.loot || 0, hx: s.hx == null ? 0.5 : +s.hx, hy: s.hy == null ? 0.5 : +s.hy, ht: +s.ht || 0, bags: +s.bags || 0, tips: +s.tips || 0 }, limit())
      .then(function (r) {
        var b = r.body;
        if (b && b.error === 'no_room') { if (room === mine) room = null; throw new Error('no_room'); }
        if (r.status !== 200 || !b || typeof b.now !== 'number') throw new Error('down');
        if (room === mine) { mine.startAt = b.startAt; mine.round = b.round; mine.seed = b.seed; }
        return { now: b.now, startAt: b.startAt, seed: b.seed, round: b.round, rival: b.rival || null };
      });
  }

  function rank(board, myBest) {
    if (!board || !Array.isArray(board.all) || typeof myBest !== 'number') return null;
    var r = 1 + board.all.filter(function (x) { return x > myBest; }).length;
    return { rank: r, of: Math.max(board.players || 0, r) };
  }

  function dress(b) {
    if (!b || typeof b.players !== 'number' || !Array.isArray(b.all) || !Array.isArray(b.top)) return null;
    // Humans against the AI, all sessions: the two totals, who leads, and the AI as a row for the top list.
    b.humans = +b.humans || 0; b.ai = +b.ai || 0; b.aiBest = +b.aiBest || 0;
    b.lead = b.humans - b.ai;                                   // above 0: the humans are ahead
    b.aiRow = { name: 'THE AI', score: b.aiBest, loot: b.aiBest, ai: true };   // its best single round
    b.crowd = b.total || 0;
    // The room's bank: when the crowd empties one, the total carries on into the next ("bank no. 2").
    var goal = 0; try { goal = +window.DATA.levels.crowdGoal || 0; } catch (e) {}
    b.goal = goal; b.emptied = goal > 0 ? Math.floor(b.crowd / goal) : 0;   // banks emptied so far
    b.bank = b.emptied + 1; b.inBank = goal > 0 ? b.crowd % goal : b.crowd;  // which bank is being drained, and how far
    b.top.forEach(function (t) { t.loot = t.score; });
    var p = rank(b, best);
    b.place = p ? p.rank : null; b.of = p ? p.of : b.players;
    return b;
  }

  function scores(opt) {
    try {
      if (pending) return pending;
      if (!(opt && opt.fresh) && lastAt && Date.now() - lastAt < GAP_MS) return Promise.resolve(last ? dress(last) : null);
      var me = runId();
      pending = call('/scores?me=' + me, null, 2000)
        .then(function (r) { return r.status === 200 ? dress(r.body) : null; }, function () { return null; })
        .then(function (b) { last = b; lastAt = Date.now(); pending = null; return b; }, function () { pending = null; return null; });
      return pending;
    } catch (e) { pending = null; return Promise.resolve(null); }
  }

  function submit(r) { var l = r && +r.loot; if (isFinite(l) && (best === null || l > best)) best = l; }

  var NET = { start: start, join: join, sync: sync, again: again, leave: leave, now: function () { return Date.now() + skew; },
    scores: scores, submit: submit, rank: rank };
  Object.defineProperty(NET, 'room', { get: function () { return room; } });
  window.NET = G.NET = NET;
  // game.js may replace window.GAME after this script: put NET back on it once the page has loaded.
  function again2() { if (window.GAME && !window.GAME.NET) window.GAME.NET = NET; }
  if (typeof document !== 'undefined' && document.addEventListener) { document.addEventListener('DOMContentLoaded', again2); window.addEventListener && window.addEventListener('load', again2); }
})();
