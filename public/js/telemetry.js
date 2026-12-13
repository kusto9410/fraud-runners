// telemetry.js (analytics): builds and sends the play record. Never throws into the game.
// GAME.RUN            page-load run id (letters and digits)
// GAME.report(record) send one finished run; returns the cleaned record (or null)
// GAME.runs()         the last few records sent from this page, oldest first
// GAME.best()         { runs, clears, bestScore, bestSecs } for this page load
(function () {
  'use strict';
  var KEEP = 8;
  var LABEL = /^[A-Za-z0-9 :._\/-]{1,48}$/;
  var kept = [];

  function makeId() {
    var chars = 'abcdefghijklmnopqrstuvwxyz0123456789', out = '';
    try {
      var buf = new Uint8Array(10);
      crypto.getRandomValues(buf);
      for (var i = 0; i < buf.length; i++) out += chars[buf[i] % 36];
    } catch (e) {
      while (out.length < 10) out += chars[Math.floor(Math.random() * 36)];
    }
    return out;
  }

  function findSource() {
    try {
      var q = new URLSearchParams(location.search).get('source');
      if (q && /^bot(:[A-Za-z0-9._-]{1,24})?$/.test(q)) return q;
      if (navigator.webdriver) return 'bot:auto';
    } catch (e) {}
    return 'player';
  }

  var RUN = makeId();
  var SOURCE = findSource();

  // Numbers and fixed labels only, at most two levels of nesting.
  function clean(obj, depth) {
    var out = {};
    for (var k in obj) {
      if (!Object.prototype.hasOwnProperty.call(obj, k)) continue;
      if (!/^[A-Za-z0-9_]{1,32}$/.test(k)) continue;
      var v = obj[k];
      if (typeof v === 'number') {
        if (isFinite(v)) out[k] = Math.round(v * 100) / 100;
      } else if (typeof v === 'boolean') {
        out[k] = v ? 1 : 0;
      } else if (typeof v === 'string') {
        if (LABEL.test(v)) out[k] = v;
      } else if (v && typeof v === 'object' && !Array.isArray(v) && depth < 2) {
        out[k] = clean(v, depth + 1);
      }
    }
    return out;
  }

  function report(record) {
    try {
      var G = window.GAME || {};
      if (!record || typeof record !== 'object') return null;
      var r = clean(record, 0);
      r.build = LABEL.test(String(G.BUILD || '')) ? String(G.BUILD) : (r.build || 'dev');
      r.run = RUN;
      if (!/^bot(:|$)/.test(String(r.source || ''))) r.source = SOURCE;
      if (typeof r.stage !== 'string') r.stage = 'unknown';
      if (typeof r.outcome !== 'string') r.outcome = 'quit';
      if (typeof r.secs !== 'number') r.secs = 0;
      if (typeof r.score !== 'number') r.score = 0;
      kept.push(r);
      if (kept.length > KEEP) kept.shift();
      try { navigator.sendBeacon('/collect', JSON.stringify(r)); } catch (e) {}
      return r;
    } catch (e) {
      return null;
    }
  }

  function runs() { return kept.slice(); }

  function best() {
    var b = { runs: kept.length, clears: 0, bestScore: 0, bestSecs: 0 };
    for (var i = 0; i < kept.length; i++) {
      var r = kept[i];
      if (r.score > b.bestScore) b.bestScore = r.score;
      if (r.outcome === 'clear') {
        b.clears++;
        if (!b.bestSecs || r.secs < b.bestSecs) b.bestSecs = r.secs;
      }
    }
    return b;
  }

  // The engine may build window.GAME before or after this file loads, so attach now and again later.
  function attach() {
    try {
      var G = window.GAME = window.GAME || {};
      G.RUN = RUN;
      G.report = report;
      G.runs = runs;
      G.best = best;
    } catch (e) {}
  }
  attach();
  try {
    document.addEventListener('DOMContentLoaded', attach);
    window.addEventListener('load', attach);
  } catch (e) {}
})();
