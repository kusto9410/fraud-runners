// Every word the player reads. Words only: every number comes from levels.js
// through {slots}. Engine: DATA.story.say('id', { secs: 60 }) returns one
// string (random pick when the id holds a list, {slots} filled).
// Unknown id returns ''. DATA.story.name() returns a generated crook name.
window.DATA = window.DATA || {};
DATA.story = {
  lines: {
    // ---- title screen ---------------------------------------------------
    title: 'Fraud Runners',
    premise: 'Two crooks. One bank app. {secs} seconds.',
    reason: 'His Serene Highness will name ONE heir.',
    goal: 'Steal more than your rival in {secs} seconds.',
    btn_start: 'Start a game',
    btn_join: 'Join a game',
    btn_ghost: 'Practise against a ghost',

    // ---- pairing ----------------------------------------------------------
    pair_code: 'Your game number',
    pair_show: 'Tell your rival this number.',
    pair_enter: 'Type your rival\'s game number',
    pair_go: 'Join',
    pair_wait: 'Waiting for your rival...',
    pair_found: 'Rival is in. Get ready.',
    pair_bad: 'No game with that number. Check it and try again.',
    pair_full: 'That game already has two crooks.',
    pair_offline: 'Can\'t reach the bank. Practise against a ghost instead.',
    pair_left: 'Rival left. A ghost took over.',
    back: 'Back',
    countdown_go: 'Raid!',

    // ---- labels on screen during play ---------------------------------------
    you: 'You',
    rival: 'Rival',
    ghost: 'Ghost',
    bank: 'Fort Nocks',
    loot: 'Loot',
    suspicion: 'Suspicion',
    time: 'Time',
    chequing: 'Chequing',
    savings: 'Savings',
    vault: 'The Vault',
    terms: 'Terms & Conditions',
    tip: 'Hot tip',
    captcha: 'CAPTCHA',
    otp: 'Passcode',
    bag: 'Money bag',
    empty: 'Empty',

    // ---- first-round notes: one at a time, when the rule first matters ----
    coach_hop: 'Tap an account to drain it.',
    coach_vault: 'The Vault pays most.',
    coach_suspicion: 'Draining raises Suspicion. Move on.',
    coach_terms: 'Wait on Terms. Suspicion drops.',
    coach_captcha: 'CAPTCHA incoming. Hop away.',
    coach_otp: 'Passcode check. Leave that account.',
    coach_bag: 'Tap the bag before it gets away!',
    coach_tip: 'Tap the tip. Security chases it.',

    // ---- toasts, three words at most ----------------------------------------
    hit_captcha: ['Not a robot?', 'Caught by CAPTCHA!', 'Pick the bicycles!'],
    hit_otp: ['Wrong code!', 'Passcode failed!', 'Code expired!'],
    hit_suspicion: ['Account frozen!', 'Too greedy!', 'Flagged!'],
    bag_out: 'Tap the bag!',
    bag_saved: ['Got it back!', 'Tackled!', 'Mine again!'],
    bag_lost: ['Rival got it.', 'Bag got away.'],
    bag_gift: ['Free bag!', 'Rival dropped one!'],
    tip_used: ['Decoy sent!', 'They bought it!'],
    drained: 'Empty!',
    lead_you: 'You lead!',
    lead_rival: 'Rival leads!',
    last_secs: 'Last {n} seconds!',

    // ---- end of round: what happened, plainly -------------------------------
    end_win: 'You win by {margin}',
    end_lose: 'Rival wins by {margin}',
    end_draw: 'Dead level',
    end_you: 'You took {loot}',
    end_rival: 'Rival took {rivalLoot}',
    again: 'Go again',
    menu: 'New rival',

    // ---- end of round: the voice --------------------------------------------
    line_win: [
      'His Serene Highness has chosen. It\'s you.',
      'The heir is named. Wear the crown indoors.',
      'Fort Nocks sends its regards. And its money.',
      'Crime pays. Today, it pays you.',
    ],
    line_lose: [
      'His Serene Highness has chosen. Not you.',
      'Your rival is the heir. You are the spare.',
      'So close. The palace has a waiting list.',
      'Fort Nocks thanks you for banking with us.',
    ],
    line_draw: [
      'His Serene Highness cannot decide. Again!',
      'Two heirs. One throne. Awkward.',
    ],
  },

  // ---- generated crook names: one from each list ----------------------------
  names: {
    rank: ['Prince', 'Count', 'Baron', 'Lady', 'Sir', 'Dame', 'Duke', 'Dr'],
    first: ['Phil', 'Robin', 'Nick', 'Penny', 'Bill', 'Rich', 'Cash', 'Grant', 'Lottie', 'Goldie'],
    last: ['McSwipe', 'Pilfer', 'Von Phish', 'Nabbit', 'Skimm', 'Swindell', 'De Posit', 'Lightfinger', 'Pocket', 'Grabb'],
  },

  say: function (id, slots) {
    var v = this.lines[id];
    if (v == null) return '';
    if (Array.isArray(v)) v = v[Math.floor(Math.random() * v.length)];
    return String(v).replace(/\{(\w+)\}/g, function (m, k) {
      return slots && slots[k] != null ? slots[k] : m;
    });
  },

  name: function () {
    var n = this.names, pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
    return pick(n.rank) + ' ' + pick(n.first) + ' ' + pick(n.last);
  },
};
