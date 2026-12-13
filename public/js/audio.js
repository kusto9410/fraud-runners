// The one audio engine and the mix. Owner: mastering.
// GAME.AUDIO: unlock() on every touch, sfx + music inputs, mute(on), a limiter.
// With no effects and no music it does nothing, and it never throws.
window.GAME = window.GAME || {};
window.DATA = window.DATA || {};
(function () {
  var MUTE_KEY = 'fr_mute';

  // THE MIX: one row per sound id and per track. level = gain on that input.
  // The sound heard most often is the quietest; win and lose are the loudest.
  // duck = seconds the music is held down under that effect.
  var MIX = {
    master: 0.9,
    sfx: 2.2,
    music: 0.34,
    duckTo: 0.3,
    ids: {
      drain:   { level: 0.5 },
      hop:     { level: 0.65 },
      tick:    { level: 0.8 },
      tip:     { level: 0.85 },
      start:   { level: 0.7,  duck: 0.5 },
      warn:    { level: 0.9 },
      warnCaptcha: { level: 0.9 },
      warnOtp: { level: 0.9 },
      lockdown: { level: 1.0, duck: 0.8 },
      tackle:  { level: 1.0,  duck: 0.4 },
      hit:     { level: 0.9, duck: 0.6 },
      escaped: { level: 1.0,  duck: 0.7 },
      emptied: { level: 1.25, duck: 1.8 },
      hopB: { level: 0.65 }, drainB: { level: 0.5 }, hitB: { level: 0.9, duck: 0.6 }, tackleB: { level: 1.0, duck: 0.4 },
      winB: { level: 1.25, duck: 1.8 }, loseB: { level: 1.25, duck: 1.8 },
      draw:    { level: 1.15, duck: 1.4 },
      win:     { level: 1.25, duck: 1.8 },
      lose:    { level: 1.5, duck: 1.8 }
    }
  };

  // Tracks: file is relative to the page. No file, no download, no sound.
  var TRACKS = {
    // The file holds 0.3 s before the loop and 0.3 s after it; the loop itself is 16 bars.
    chase: { label: 'Fort Nocks chase (funk drums and bass loop)', file: 'sound/chase.mp3', loopStart: 0.3, loopLen: 28.236 }
  };

  var ctx = null, master = null, sfx = null, music = null, inputs = {};
  var muted = false;
  try { muted = window.localStorage.getItem(MUTE_KEY) === '1'; } catch (e) {}

  function ensure() {
    if (ctx) return ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      var lim = ctx.createDynamicsCompressor();
      lim.threshold.value = -6; lim.knee.value = 4; lim.ratio.value = 16;
      lim.attack.value = 0.003; lim.release.value = 0.12;
      master = ctx.createGain(); master.gain.value = muted ? 0 : MIX.master;
      sfx = ctx.createGain(); sfx.gain.value = MIX.sfx;
      music = ctx.createGain(); music.gain.value = MIX.music;
      sfx.connect(master); music.connect(master);
      master.connect(lim); lim.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }

  // The mix input for one effect id (its own level, into sfx).
  function input(id) {
    if (!ensure()) return null;
    if (inputs[id]) return inputs[id];
    var g = ctx.createGain();
    g.gain.value = (MIX.ids[id] && MIX.ids[id].level) || 0.8;
    g.connect(sfx);
    inputs[id] = g;
    return g;
  }

  // Hold the music down briefly under an important effect.
  function duck(id) {
    try {
      var row = MIX.ids[id];
      if (!ctx || !row || !row.duck) return;
      var t = ctx.currentTime, g = music.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(MIX.music * MIX.duckTo, t + 0.04);
      g.setValueAtTime(MIX.music * MIX.duckTo, t + 0.04 + row.duck);
      g.linearRampToValueAtTime(MIX.music, t + 0.04 + row.duck + 0.5);
    } catch (e) {}
  }

  // ---- music: fetched only after the first touch; a failure is silent ----
  var buffers = {}, loading = {}, playing = null, playingId = null, wanted = null;

  // Cut the decoded file to exactly one loop, blending its last 30 ms into the
  // audio that leads up to the loop start, so the repeat has no click.
  function cutLoop(buf, row) {
    try {
      if (!row.loopLen) return buf;
      var sr = buf.sampleRate, ls = Math.round((row.loopStart || 0) * sr);
      var len = Math.round(row.loopLen * sr), n = Math.min(Math.round(0.03 * sr), ls);
      if (ls + len > buf.length) return buf;
      var out = ctx.createBuffer(buf.numberOfChannels, len, sr);
      for (var ch = 0; ch < buf.numberOfChannels; ch++) {
        var a = buf.getChannelData(ch), o = out.getChannelData(ch);
        for (var i = 0; i < len; i++) o[i] = a[ls + i];
        for (var k = 0; k < n; k++) {
          var t = k / n, j = len - n + k;
          o[j] = o[j] * (1 - t) + a[ls - n + k] * t;
        }
      }
      return out;
    } catch (e) { return buf; }
  }

  function startTrack(id) {
    try {
      var row = TRACKS[id], buf = buffers[id];
      if (!row || !buf || !ctx) return;
      stopMusic();
      var src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      src.connect(music);
      src.start(0);
      playing = src; playingId = id;
    } catch (e) {}
  }
  function stopMusic() {
    try { if (playing) playing.stop(); } catch (e) {}
    playing = null; playingId = null;
  }
  function playMusic(id) {
    try {
      id = id || Object.keys(TRACKS)[0];
      var row = TRACKS[id];
      if (!row || !row.file || !ensure()) return;
      wanted = id;
      if (buffers[id]) { if (playingId !== id) startTrack(id); return; }
      if (loading[id]) return;
      loading[id] = true;
      fetch(row.file).then(function (r) {
        if (!r.ok) throw new Error('no music');
        return r.arrayBuffer();
      }).then(function (ab) {
        return new Promise(function (ok, no) { ctx.decodeAudioData(ab, ok, no); });
      }).then(function (buf) {
        buffers[id] = cutLoop(buf, row);
        if (wanted === id) startTrack(id);
      }).catch(function () { loading[id] = false; });
    } catch (e) {}
  }

  var touched = false;
  // Call on EVERY touch: an iPhone can silence the page mid-game with no error.
  function unlock() {
    try {
      if (!ensure()) return;
      if (ctx.state !== 'running' && ctx.resume) {
        var p = ctx.resume();
        if (p && p.catch) p.catch(function () {});
      }
      if (!touched) {
        touched = true;
        // Music waits until the game has had its first touch and a moment to draw.
        setTimeout(function () { playMusic(); }, 600);
      }
    } catch (e) {}
  }

  function mute(on) {
    muted = !!on;
    try { window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) {}
    try {
      if (ctx) {
        var t = ctx.currentTime;
        master.gain.cancelScheduledValues(t);
        master.gain.setTargetAtTime(muted ? 0 : MIX.master, t, 0.02);
      }
    } catch (e) {}
    return muted;
  }

  var AUDIO = {
    MIX: MIX,
    unlock: unlock,
    mute: mute,
    input: input,
    duck: duck,
    ensure: ensure,
    playMusic: playMusic,
    stopMusic: stopMusic
  };
  Object.defineProperty(AUDIO, 'ctx', { get: function () { return ctx; } });
  Object.defineProperty(AUDIO, 'sfx', { get: function () { return sfx; } });
  Object.defineProperty(AUDIO, 'music', { get: function () { return music; } });
  Object.defineProperty(AUDIO, 'muted', { get: function () { return muted; } });

  // Gallery rows: DATA.music[id] = { label, play() }.
  var rows = {};
  Object.keys(TRACKS).forEach(function (id) {
    rows[id] = { label: TRACKS[id].label, play: function () {
      try { unlock(); if (playingId === id) stopMusic(); else playMusic(id); } catch (e) {}
    } };
  });
  window.DATA.music = rows;
  window.DATA.audio = AUDIO;
  window.GAME.AUDIO = AUDIO;

  // If a later script replaces window.GAME, put AUDIO back on it.
  function heal() { try { if (window.GAME && !window.GAME.AUDIO) window.GAME.AUDIO = AUDIO; } catch (e) {} }
  if (window.addEventListener) {
    window.addEventListener('DOMContentLoaded', heal);
    window.addEventListener('load', heal);
    // Belt and braces: unlock on any touch even if the engine forgets to.
    window.addEventListener('pointerdown', function () { heal(); unlock(); }, true);
    window.addEventListener('touchend', unlock, true);
  }
})();
