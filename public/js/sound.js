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
    hop: { label: 'Crook hops to an account (soft app tap)', gap: 0.06, make: function (c) {
      noise(c, { filter: 'highpass', f0: 2600, dur: 0.02, vol: 0.07 });
      tone(c, { f0: 520, f1: 780, dur: 0.07, vol: 0.14, attack: 0.004 });
    } },
    drain: { label: 'Draining an account (coins clattering, climbing)', gap: 0.075, make: function (c) {
      // Two metallic partials per coin, pitch climbing so a long drain runs upward.
      var steps = [1, 1.122, 1.26, 1.335, 1.498, 1.682];
      var f = 1400 * steps[coinStep % steps.length] * (0.96 + Math.random() * 0.08);
      coinStep++;
      noise(c, { filter: 'highpass', f0: 4500, dur: 0.02, vol: 0.07 });
      tone(c, { type: 'triangle', f0: f, dur: 0.07, vol: 0.13, attack: 0.002 });
      tone(c, { f0: f * 2.76, dur: 0.05, vol: 0.06, attack: 0.002 });
      tone(c, { type: 'triangle', f0: f * 1.34, dur: 0.05, vol: 0.07, at: 0.03, attack: 0.002 });
    } },
    warn: { label: 'Security closing in (short klaxon blip)', gap: 0.35, make: function (c) {
      [0, 0.13].forEach(function (at) {
        tone(c, { type: 'sawtooth', f0: 520, f1: 780, dur: 0.11, vol: 0.1, at: at, attack: 0.01 });
        tone(c, { type: 'square', f0: 520, f1: 780, dur: 0.11, vol: 0.06, at: at, attack: 0.01 });
        tone(c, { type: 'triangle', f0: 260, f1: 390, dur: 0.11, vol: 0.14, at: at, attack: 0.01 });
      });
    } },
    warnCaptcha: { label: 'Captcha arriving (checkbox ticks)', gap: 0.3, make: function (c) {
      noise(c, { filter: 'highpass', f0: 3500, dur: 0.02, vol: 0.14 });
      tone(c, { type: 'triangle', f0: 1400, dur: 0.04, vol: 0.1, attack: 0.002 });
      noise(c, { filter: 'highpass', f0: 3500, dur: 0.02, vol: 0.14, at: 0.1 });
      tone(c, { type: 'triangle', f0: 1760, dur: 0.07, vol: 0.12, at: 0.1, attack: 0.002 });
    } },
    warnOtp: { label: 'One-time code arriving (keypad beeps)', gap: 0.3, make: function (c) {
      [[697, 1209], [770, 1336], [852, 1477]].forEach(function (pair, i) {
        tone(c, { f0: pair[0], dur: 0.06, vol: 0.07, at: i * 0.085, attack: 0.004 });
        tone(c, { f0: pair[1], dur: 0.06, vol: 0.07, at: i * 0.085, attack: 0.004 });
      });
    } },
    hit: { label: 'Caught, bag knocked loose (fat cartoon thwack)', gap: 0.2, make: function (c) {
      noise(c, { filter: 'lowpass', f0: 3200, f1: 300, dur: 0.12, vol: 0.34 });
      tone(c, { f0: 210, f1: 45, dur: 0.24, vol: 0.4, attack: 0.003 });
      tone(c, { type: 'square', f0: 140, f1: 70, dur: 0.1, vol: 0.1, attack: 0.003 });
      // dizzy wobble after the smack
      tone(c, { type: 'triangle', f0: 520, f1: 330, dur: 0.09, vol: 0.12, at: 0.14 });
      tone(c, { type: 'triangle', f0: 470, f1: 290, dur: 0.11, vol: 0.1, at: 0.24 });
    } },
    tackle: { label: 'Bag snatched back (slide whistle up + ching)', gap: 0.1, make: function (c) {
      noise(c, { filter: 'lowpass', f0: 900, f1: 250, dur: 0.06, vol: 0.2 });
      tone(c, { f0: 380, f1: 1900, dur: 0.2, vol: 0.24, attack: 0.01 });
      tone(c, { type: 'triangle', f0: 760, f1: 3800, dur: 0.2, vol: 0.05, attack: 0.01 });
      tone(c, { type: 'triangle', f0: 2093, dur: 0.1, vol: 0.16, at: 0.2, attack: 0.003 });
      tone(c, { type: 'triangle', f0: 2637, dur: 0.26, vol: 0.18, at: 0.27, attack: 0.003 });
    } },
    escaped: { label: 'Bag escaped to the rival (cheeky wah-wah down)', gap: 0.3, make: function (c) {
      [[466, 415], [392, 311]].forEach(function (n, i) {
        var at = i * 0.2, d = i ? 0.3 : 0.17;
        tone(c, { type: 'sawtooth', f0: n[0], f1: n[1], dur: d, vol: 0.09, at: at, attack: 0.03 });
        tone(c, { type: 'triangle', f0: n[0], f1: n[1], dur: d, vol: 0.2, at: at, attack: 0.03 });
      });
    } },
    lockdown: { label: 'Accounts frozen (dull thunk)', gap: 0.5, make: function (c) {
      tone(c, { f0: 130, f1: 48, dur: 0.3, vol: 0.34 });
      noise(c, { filter: 'lowpass', f0: 500, f1: 120, dur: 0.2, vol: 0.2 });
      tone(c, { type: 'triangle', f0: 311, f1: 294, dur: 0.3, vol: 0.08, at: 0.03 });
    } },
    tick: { label: 'Last seconds countdown (clock tick)', gap: 0.2, make: function (c) {
      noise(c, { filter: 'highpass', f0: 3000, dur: 0.015, vol: 0.08 });
      tone(c, { f0: 990, dur: 0.08, vol: 0.14, attack: 0.002 });
    } },
    start: { label: 'Round starts (punchy GO hit)', gap: 0.5, make: function (c) {
      noise(c, { filter: 'lowpass', f0: 2500, f1: 300, dur: 0.1, vol: 0.25 });
      tone(c, { f0: 160, f1: 55, dur: 0.2, vol: 0.34, attack: 0.003 });
      tone(c, { type: 'sawtooth', f0: 523, dur: 0.3, vol: 0.1, attack: 0.01 });
      tone(c, { type: 'sawtooth', f0: 784, dur: 0.3, vol: 0.08, attack: 0.01 });
      tone(c, { type: 'triangle', f0: 1047, dur: 0.32, vol: 0.16, attack: 0.01 });
    } },
    tip: { label: 'Tip-off sent to the rival (cheeky spring boing)', gap: 0.15, make: function (c) {
      tone(c, { type: 'triangle', f0: 330, f1: 990, dur: 0.09, vol: 0.2, attack: 0.004 });
      tone(c, { type: 'triangle', f0: 520, f1: 1320, dur: 0.09, vol: 0.2, at: 0.09, attack: 0.004 });
      tone(c, { type: 'square', f0: 1760, dur: 0.12, vol: 0.06, at: 0.18, attack: 0.004 });
      tone(c, { f0: 1760, dur: 0.16, vol: 0.14, at: 0.18, attack: 0.004 });
    } },
    win: { label: 'You win the round (brassy sting)', gap: 1, make: function (c) {
      // ta-ta-ta-TAAA: saw + square stacked like a small brass section
      [[392, 0, 0.1], [392, 0.11, 0.1], [392, 0.22, 0.1], [523, 0.33, 0.6]].forEach(function (n) {
        var long = n[2] > 0.3;
        tone(c, { type: 'sawtooth', f0: n[0], dur: n[2], vol: 0.13, at: n[1], attack: 0.015 });
        tone(c, { type: 'square', f0: n[0] * 2, dur: n[2], vol: 0.05, at: n[1], attack: 0.015 });
        tone(c, { type: 'triangle', f0: n[0], dur: n[2], vol: 0.16, at: n[1], attack: 0.01 });
        if (long) {
          tone(c, { type: 'sawtooth', f0: 659, dur: n[2], vol: 0.09, at: n[1], attack: 0.02 });
          tone(c, { type: 'sawtooth', f0: 784, dur: n[2], vol: 0.08, at: n[1], attack: 0.02 });
        }
      });
      [2093, 2637, 3136, 3520].forEach(function (f, i) { // coins landing
        tone(c, { f0: f, dur: 0.07, vol: 0.05, at: 0.5 + i * 0.07, attack: 0.003 });
      });
    } },
    lose: { label: 'Rival wins the round (sad trombone wah-wah-waaah)', gap: 1, make: function (c) {
      [[370, 349, 0.22], [349, 330, 0.22], [330, 311, 0.22], [311, 208, 0.7]].forEach(function (n, i) {
        var at = i * 0.25;
        tone(c, { type: 'sawtooth', f0: n[0], f1: n[1], dur: n[2], vol: 0.1, at: at, attack: 0.04 });
        tone(c, { type: 'triangle', f0: n[0], f1: n[1], dur: n[2], vol: 0.2, at: at, attack: 0.04 });
      });
    } },
    emptied: { label: 'Fort Nocks is empty, crowd goal reached (vault jackpot)', gap: 1.5, make: function (c) {
      tone(c, { f0: 110, f1: 55, dur: 0.3, vol: 0.3 }); // vault door
      [523, 659, 784, 1047, 1319, 1568].forEach(function (f, i) {
        tone(c, { type: 'triangle', f0: f, dur: i === 5 ? 0.6 : 0.13, vol: 0.18, at: 0.12 + i * 0.08 });
        tone(c, { type: 'sawtooth', f0: f / 2, dur: i === 5 ? 0.6 : 0.13, vol: 0.06, at: 0.12 + i * 0.08, attack: 0.015 });
      });
      for (var i = 0; i < 10; i++) { // coins pouring out
        tone(c, { f0: 2000 + Math.random() * 1800, dur: 0.06, vol: 0.05, at: 0.6 + i * 0.06, attack: 0.003 });
      }
    } },
    draw: { label: 'Dead heat, a draw (two level notes)', gap: 1, make: function (c) {
      tone(c, { type: 'triangle', f0: 587, dur: 0.2, vol: 0.2 });
      tone(c, { type: 'triangle', f0: 587, dur: 0.2, vol: 0.2, at: 0.22 });
      tone(c, { type: 'triangle', f0: 440, dur: 0.4, vol: 0.14, at: 0.22 });
    } },
    // ---- Alternates for Robert to review in the gallery. Not played by the game yet. ----
    hopB: { label: 'ALT hop: cartoon zip-dash', gap: 0.06, make: function (c) {
      noise(c, { f0: 700, f1: 5000, q: 2.5, dur: 0.11, vol: 0.14 });
      tone(c, { type: 'triangle', f0: 240, f1: 960, dur: 0.1, vol: 0.14, attack: 0.004 });
    } },
    drainB: { label: 'ALT drain: cash-register bell ticks', gap: 0.075, make: function (c) {
      var f = [1568, 1760, 1976, 2349][coinStep % 4]; coinStep++;
      tone(c, { f0: f, dur: 0.09, vol: 0.12, attack: 0.002 });
      tone(c, { f0: f * 2.4, dur: 0.05, vol: 0.05, attack: 0.002 });
      noise(c, { filter: 'bandpass', f0: 6500, q: 3, dur: 0.03, vol: 0.06 });
    } },
    hitB: { label: 'ALT hit: boxing punch + alarm bell', gap: 0.2, make: function (c) {
      noise(c, { filter: 'lowpass', f0: 1800, f1: 200, dur: 0.1, vol: 0.4 });
      tone(c, { f0: 150, f1: 40, dur: 0.2, vol: 0.4, attack: 0.003 });
      [0.08, 0.16, 0.24].forEach(function (at) { // bell: ding-ding-ding
        tone(c, { f0: 1245, dur: 0.12, vol: 0.14, at: at, attack: 0.002 });
        tone(c, { f0: 1245 * 2.7, dur: 0.07, vol: 0.05, at: at, attack: 0.002 });
      });
    } },
    tackleB: { label: 'ALT tackle: punch + coins scooped up', gap: 0.1, make: function (c) {
      noise(c, { filter: 'lowpass', f0: 1500, f1: 250, dur: 0.08, vol: 0.32 });
      tone(c, { f0: 170, f1: 60, dur: 0.12, vol: 0.3, attack: 0.003 });
      [1319, 1568, 1976, 2637].forEach(function (f, i) {
        tone(c, { type: 'triangle', f0: f, dur: i === 3 ? 0.22 : 0.07, vol: 0.16, at: 0.1 + i * 0.05, attack: 0.003 });
      });
    } },
    winB: { label: 'ALT win: funk horn stabs (in key with the music)', gap: 1, make: function (c) {
      // G minor stabs: short, short, long, with the top note bending up
      [[0, 0.09, [392, 466, 587]], [0.18, 0.09, [392, 466, 587]], [0.36, 0.6, [466, 587, 784]]].forEach(function (n) {
        n[2].forEach(function (f, i) {
          tone(c, { type: 'sawtooth', f0: f * (n[1] > 0.3 ? 0.94 : 1), f1: f, dur: n[1], vol: 0.1, at: n[0], attack: 0.012 });
          tone(c, { type: 'triangle', f0: f, dur: n[1], vol: 0.1, at: n[0], attack: 0.01 });
        });
        noise(c, { filter: 'lowpass', f0: 1200, f1: 200, dur: 0.07, vol: 0.2, at: n[0] });
        tone(c, { f0: 98, f1: 60, dur: 0.12, vol: 0.25, at: n[0], attack: 0.003 });
      });
    } },
    loseB: { label: 'ALT lose: tape slowing to a stop + thud', gap: 1, make: function (c) {
      tone(c, { type: 'sawtooth', f0: 392, f1: 70, dur: 0.75, vol: 0.12, attack: 0.02 });
      tone(c, { type: 'triangle', f0: 587, f1: 105, dur: 0.75, vol: 0.18, attack: 0.02 });
      noise(c, { filter: 'lowpass', f0: 500, f1: 100, dur: 0.18, vol: 0.3, at: 0.72 });
      tone(c, { f0: 90, f1: 40, dur: 0.25, vol: 0.34, at: 0.72, attack: 0.003 });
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
