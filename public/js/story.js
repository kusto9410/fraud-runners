// Every word the player reads. Words only: every number comes from levels.js
// through {slots}. Engine: DATA.story.say('id', { secs: 60 }) returns one
// string (random pick when the id holds a list, {slots} filled).
// A list plus { round: n } gives the nth line in order (last one repeats).
// Unknown id returns ''. DATA.story.name() returns a generated crook name.
window.DATA = window.DATA || {};
DATA.story = {
  lines: {
    // ---- title screen ---------------------------------------------------
    title: 'Fraud Runners',
    premise: 'Two crooks. One bank. {secs} seconds.',
    reason: 'His Serene Highness will name ONE heir: whoever brings more.',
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
    pair_offline: 'Service unavailable. Practise against a ghost instead.',
    pair_left: 'Rival left. A ghost took over.',
    back: 'Back',
    countdown_go: 'Go',

    // ---- labels on screen during play ---------------------------------------
    you: 'You',
    rival: 'Rival',
    ghost: 'Ghost',
    bank: 'Fort Nocks',
    loot: 'Loot',
    suspicion: 'Suspicion',
    exposure: 'Suspicion',
    frozen: 'Frozen',
    locked: 'Locked',
    lock: 'Frozen for your protection. Wait on Terms.',
    nopair: 'Service unavailable. Practise against a ghost instead.',
    hint: 'Tap an account to drain it.',
    time: 'Time',
    chequing: 'Chequing (mostly fees)',
    savings: 'Savings (since 2019)',
    vault: 'Vault (most watched)',
    terms: 'Terms & Conditions',
    tip: 'Cashback 0.1%',
    captcha: 'I\'m not a robot',
    otp: 'Enter code',
    bag: 'Reversing…',
    empty: 'Balance: nil',
    // optional small grey line under these two cards
    terms_note: 'lowers Suspicion',
    tip_note: 'tap: stalls your rival',

    // ---- first-round notes: one at a time, when the rule first matters ----
    coach_hop: 'Tap an account to drain it.',
    coach_vault: 'The Vault pays most.',
    coach_suspicion: 'Draining raises Suspicion. Move on.',
    coach_terms: 'Wait on Terms. Suspicion drops.',
    coach_captcha: 'Checkbox flashing. Hop to another account.',
    coach_otp: 'Code shaking. Hop away.',
    coach_bag: 'Tap the bag before it gets away!',
    coach_tip: 'Tap Cashback. Your rival gets a checkbox.',
    coach_gift: 'Rival lost a bag. Tap it!',
    coach_shared: 'Same account as your rival. Half pay.',

    // ---- toasts, three words at most ----------------------------------------
    hit_captcha: ['I\'m not a robot.', 'Are you human?', 'Select all crooks.'],
    hit_otp: ['Code sent. Probably.', 'Code expired.', 'We\'ll wait.'],
    hit_suspicion: ['Frozen for your protection.', 'Unusual activity noticed.'],
    bag_out: 'Tap the bag!',
    bag_tap: 'Tap it!',
    bag_steal: 'Grab it!',
    bag_saved: ['Yoink.', 'Mine again.'],
    bag_lost: ['Rival says thanks.', 'Rival kept it.'],
    bag_gift: ['Finders keepers.', 'Rival dropped this.'],
    tip_used: ['Enjoy the checkbox.', 'Rival is verifying.'],
    tip_incoming: ['Rival sent a checkbox.', 'A gift. From rival.'],
    shared: 'Shared: half pay',
    drained: 'Balance: nil',
    lead_you: 'You lead. Gloat.',
    lead_rival: 'Rival is gloating.',
    last_secs: 'Last {n} seconds!',

    // ---- end of round: what happened, plainly -------------------------------
    end_win: 'You win by {margin}',
    end_lose: 'Out-robbed by {margin}',
    end_draw: 'Dead level. Equally crooked.',
    end_you: 'You took {loot}',
    end_rival: 'They took {rivalLoot}',
    again: 'Go again',
    menu: 'Back to menu',

    // ---- end of round: the prince's emails. In order: pass { round: n }
    // (rounds played, from 1) and each round reads sloppier; the last repeats.
    // Without round, say() picks one at random.
    rank: 'Today\'s raids: you are #{rank} of {of}',
    crowd: 'This room has drained',
    crowd_add: 'This round added {loot}',
    crowd_done: 'Fort Nocks is empty. We apologise for the inconvenience.',
    crowd_emptied: 'Fort Nocks is empty. We apologise for the inconvenience.',
    crowd_goal: 'All players today: {total} of {goal} drained',
    email_from: 'His Serene Highness writes:',
    line_win: [
      'Dear Esteemed Nephew, you are my heir.',
      'Dear Nephew, still my heir. One small fee remains.',
      'dear nefew. u are heir. pls send more',
      'nefew. heir. fee agian pls. urgnt',
    ],
    line_lose: [
      'Regrettably, the other one is my heir.',
      'Dear Sir or Nephew, the other one sent more.',
      'not heir. other one is heir. try agian',
      'who is this. send mony',
    ],
    line_draw: [
      'I cannot name two heirs. Kindly go again.',
      'Still equal. One of you send more.',
      'same agian. 1 heir only. pls',
    ],
  },

  // ---- generated crook names: one from each list ----------------------------
  names: {
    rank: ['Acting', 'Interim', 'Deputy', 'Junior', 'Assistant', 'Regional', 'Associate', 'Temp'],
    condition: ['Petty', 'Dormant', 'Overdrawn', 'Unverified', 'Pending', 'Itemised', 'Contactless', 'Rounded-Up'],
    relation: ['Nephew', 'Cousin', 'Heir', 'Signatory', 'Beneficiary', 'Godson', 'In-Law', 'Ward'],
  },

  say: function (id, slots) {
    var v = this.lines[id];
    if (v == null) return '';
    if (Array.isArray(v)) {
      var r = slots && slots.round;
      v = r >= 1 ? v[Math.min(Math.floor(r), v.length) - 1] : v[Math.floor(Math.random() * v.length)];
    }
    return String(v).replace(/\{(\w+)\}/g, function (m, k) {
      return slots && slots[k] != null ? slots[k] : m;
    });
  },

  name: function () {
    var n = this.names, pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
    return pick(n.rank) + ' ' + pick(n.condition) + ' ' + pick(n.relation);
  },
};
