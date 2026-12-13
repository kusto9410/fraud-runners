// Synthesised sound effects. No audio files. Owner: sound.
// DATA.sound[id] = { label, play() } and GAME.SOUND.play(id). Nothing here throws.
window.DATA = window.DATA || {};
window.GAME = window.GAME || {};
(function () {
  var own = null;

  function audio() { return window.DATA.audio || (window.GAME && window.GAME.AUDIO) || null; }
  function ctx() {
    var a = audio();
    if (a && a.ensure) { var c = a.ensure(); if (c) return c; }
    if (!own) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      own = new AC();
    }
    return own;
  }
  var cur = null; // id being built, so each voice lands on its own mix input
  function out(c) {
    var a = audio();
    if (!a || a.ctx !== c) return c.destination;
    return (a.input && a.input(cur)) || a.sfx || c.destination;
  }

  // One oscillator voice: glide f0 -> f1 over dur, quick attack, smooth decay.
  function tone(c, o) {
    var t = c.currentTime + (o.at || 0), d = o.dur;
    var osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f0, t);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol, t + (o.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g); g.connect(out(c));
    osc.start(t); osc.stop(t + d + 0.02);
  }

  var noiseBuf = null;
  // Filtered noise burst: rustles, thumps, whooshes.
  function noise(c, o) {
    var t = c.currentTime + (o.at || 0), d = o.dur;
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate);
      var ch = noiseBuf.getChannelData(0);
      for (var i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }
    var src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = noiseBuf;
    f.type = o.filter || 'bandpass';
    f.frequency.setValueAtTime(o.f0, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + d);
    f.Q.value = o.q || 1;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(f); f.connect(g); g.connect(out(c));
    src.start(t, Math.random() * 0.2); src.stop(t + d + 0.02);
  }

  var coinStep = 0;

  // The table: one row per sound id. gap = shortest time between two plays (s).
  var table = {
    hop: { label: 'Crook hops to an account (quick whoosh-boing)', gap: 0.06, make: function (c) {
      tone(c, { f0: 300, f1: 620, dur: 0.1, vol: 0.16 });
      noise(c, { f0: 900, f1: 2600, q: 1.2, dur: 0.08, vol: 0.05 });
    } },
    drain: { label: 'Draining an account (coin tick, climbs as you go)', gap: 0.07, make: function (c) {
      // A little climbing coin scale so a long drain sounds like a counter running up.
      var steps = [1, 1.122, 1.26, 1.335, 1.498, 1.682];
      var f = 1320 * steps[coinStep % steps.length];
      coinStep++;
      tone(c, { type: 'triangle', f0: f, dur: 0.07, vol: 0.12, attack: 0.003 });
      tone(c, { f0: f * 2.01, dur: 0.05, vol: 0.04, attack: 0.003 });
    } },
    warn: { label: 'Security check incoming (two-tone alert)', gap: 0.35, make: function (c) {
      tone(c, { type: 'square', f0: 740, dur: 0.09, vol: 0.07 });
      tone(c, { type: 'square', f0: 554, dur: 0.12, vol: 0.07, at: 0.11 });
      tone(c, { f0: 740, dur: 0.09, vol: 0.1 });
      tone(c, { f0: 554, dur: 0.12, vol: 0.1, at: 0.11 });
    } },
    hit: { label: 'Caught! Bag walks off (buzzer thump)', gap: 0.2, make: function (c) {
      tone(c, { f0: 180, f1: 60, dur: 0.22, vol: 0.32 });
      tone(c, { type: 'sawtooth', f0: 156, f1: 110, dur: 0.26, vol: 0.09, attack: 0.01 });
      noise(c, { filter: 'lowpass', f0: 1800, f1: 400, dur: 0.16, vol: 0.12 });
    } },
    tackle: { label: 'Bag tackled back (thud + cash-register ching)', gap: 0.1, make: function (c) {
      noise(c, { filter: 'lowpass', f0: 700, f1: 200, dur: 0.07, vol: 0.2 });
      tone(c, { type: 'triangle', f0: 1568, dur: 0.1, vol: 0.16, at: 0.06, attack: 0.003 });
      tone(c, { type: 'triangle', f0: 2093, dur: 0.24, vol: 0.18, at: 0.13, attack: 0.003 });
      tone(c, { f0: 4186, dur: 0.18, vol: 0.04, at: 0.13, attack: 0.003 });
    } },
    escaped: { label: 'Bag escaped to the rival (sliding away, sad blip)', gap: 0.3, make: function (c) {
      tone(c, { type: 'triangle', f0: 620, f1: 190, dur: 0.32, vol: 0.2 });
      noise(c, { f0: 2400, f1: 600, q: 1.5, dur: 0.3, vol: 0.05 });
      tone(c, { type: 'triangle', f0: 175, f1: 150, dur: 0.16, vol: 0.18, at: 0.3 });
    } },
    tick: { label: 'Last seconds countdown (clock tick)', gap: 0.2, make: function (c) {
      tone(c, { type: 'square', f0: 990, dur: 0.045, vol: 0.08, attack: 0.002 });
      tone(c, { f0: 990, dur: 0.09, vol: 0.14, attack: 0.002 });
    } },
    start: { label: 'Round starts (ready-go beeps)', gap: 0.5, make: function (c) {
      tone(c, { type: 'triangle', f0: 523, dur: 0.1, vol: 0.18 });
      tone(c, { type: 'triangle', f0: 523, dur: 0.1, vol: 0.18, at: 0.14 });
      tone(c, { type: 'triangle', f0: 1047, dur: 0.28, vol: 0.2, at: 0.28 });
    } },
    tip: { label: 'Tip-off taken (sneaky sparkle)', gap: 0.15, make: function (c) {
      [988, 1319, 1760].forEach(function (f, i) {
        tone(c, { f0: f, dur: 0.12, vol: 0.13, at: i * 0.05, attack: 0.004 });
      });
    } },
    win: { label: 'You win the round (jackpot fanfare)', gap: 1, make: function (c) {
      [523, 659, 784, 1047].forEach(function (f, i) {
        tone(c, { type: 'triangle', f0: f, dur: i === 3 ? 0.5 : 0.15, vol: 0.2, at: i * 0.1 });
      });
      tone(c, { type: 'triangle', f0: 784, dur: 0.5, vol: 0.1, at: 0.3 });
      // coins raining
      [2093, 2637, 3136, 2637, 3520].forEach(function (f, i) {
        tone(c, { f0: f, dur: 0.07, vol: 0.05, at: 0.38 + i * 0.07, attack: 0.003 });
      });
    } },
    lose: { label: 'Rival wins the round (falling sad trombone)', gap: 1, make: function (c) {
      [392, 370, 349].forEach(function (f, i) {
        tone(c, { type: 'triangle', f0: f, f1: f * 0.97, dur: 0.2, vol: 0.2, at: i * 0.19 });
      });
      tone(c, { type: 'triangle', f0: 330, f1: 247, dur: 0.6, vol: 0.2, at: 0.57, attack: 0.02 });
      tone(c, { type: 'sawtooth', f0: 165, f1: 123, dur: 0.6, vol: 0.04, at: 0.57, attack: 0.02 });
    } },
    draw: { label: 'Dead heat, a draw (two level notes)', gap: 1, make: function (c) {
      tone(c, { type: 'triangle', f0: 587, dur: 0.2, vol: 0.2 });
      tone(c, { type: 'triangle', f0: 587, dur: 0.2, vol: 0.2, at: 0.22 });
      tone(c, { type: 'triangle', f0: 440, dur: 0.4, vol: 0.14, at: 0.22 });
    } }
  };

  var sound = {};
  Object.keys(table).forEach(function (id) {
    var row = table[id], last = -1;
    sound[id] = {
      label: row.label,
      play: function () {
        try {
          var c = ctx();
          if (!c) return;
          if (c.state === 'suspended' && c.resume) { var p = c.resume(); if (p && p.catch) p.catch(function () {}); }
          if (c.currentTime - last < row.gap) return;
          last = c.currentTime;
          if (id === 'hop' || id === 'start') coinStep = 0; // a new account starts the coin scale again
          cur = id;
          row.make(c);
          var a = audio();
          if (a && a.duck) a.duck(id);
        } catch (e) { /* a sound that cannot play does nothing */ }
      }
    };
  });
  window.DATA.sound = sound;

  var SOUND = {
    play: function (id) { try { if (sound[id]) sound[id].play(); } catch (e) {} },
    ids: Object.keys(table)
  };
  window.GAME.SOUND = SOUND;
  // If a later script replaces window.GAME, put SOUND back on it.
  function heal() { try { if (window.GAME && !window.GAME.SOUND) window.GAME.SOUND = SOUND; } catch (e) {} }
  if (window.addEventListener) {
    window.addEventListener('DOMContentLoaded', heal);
    window.addEventListener('load', heal);
  }
})();
