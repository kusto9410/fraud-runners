// GAME.NET: the page's way of asking the server for the leaderboard and the crowd total.
// GAME.NET.scores() resolves to the /scores answer or null. It never throws, gives up after two
// seconds, and the game must never wait on it: when it is null, hide the board, bar and name.
//   { players, plays, total, top: [{ name, score }], all: [best scores], me: { name } }
// The run id is GAME.RUN (set by telemetry.js, 4-32 letters and digits), the same `run` the play record carries.
(function () {
  var G = window.GAME = window.GAME || {};
  var LIMIT_MS = 2000, GAP_MS = 10000;
  var last = null, lastAt = 0, pending = null;

  function runId() {
    var r = String(G.RUN || '');
    return /^[A-Za-z0-9]{4,32}$/.test(r) ? r : '';
  }

  function ask() {
    try {
      if (typeof fetch !== 'function') return Promise.resolve(null);
      var ctl = typeof AbortController === 'function' ? new AbortController() : null;
      var timer, me = runId();
      var limit = new Promise(function (done) { timer = setTimeout(function () { if (ctl) ctl.abort(); done(null); }, LIMIT_MS); });
      var req = fetch('/scores' + (me ? '?me=' + me : ''), { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
        .then(function (res) { return res.ok ? res.json() : null; })
        .then(function (b) { return b && typeof b.players === 'number' && Array.isArray(b.all) ? b : null; })
        .catch(function () { return null; });
      return Promise.race([req, limit]).then(function (b) { clearTimeout(timer); return b; }, function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }

  // scores()            at most one request every ten seconds; in between, the last answer (use this in play)
  // scores({fresh:true}) asks now (use this once, on the end screen)
  function scores(opt) {
    var fresh = opt && opt.fresh;
    if (pending) return pending;
    if (!fresh && lastAt && Date.now() - lastAt < GAP_MS) return Promise.resolve(last);
    pending = ask().then(function (b) { last = b; lastAt = Date.now(); pending = null; return b; });
    return pending;
  }

  // rank(board, myBest) -> { rank, of } or null: "You are 7th of 31"
  function rank(board, myBest) {
    if (!board || !Array.isArray(board.all) || typeof myBest !== 'number') return null;
    var r = 1 + board.all.filter(function (s) { return s > myBest; }).length;
    return { rank: r, of: Math.max(board.players || 0, r) };
  }

  G.NET = { scores: scores, rank: rank };
})();
