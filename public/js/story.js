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
    premise: 'Two crooks. One crew. One AI.',
    reason: 'His Serene Highness also emailed an AI.',
    goal: 'Out-steal the AI. Together.',
    btn_start: 'Start a crew',
    btn_join: 'Join a crew',
    btn_ghost: 'Practise vs the AI',

    // ---- pairing ----------------------------------------------------------
    pair_code: 'Your crew number',
    pair_show: 'Tell your partner this number.',
    pair_how: 'They tap Join a crew and type it.',
    pair_enter: 'Type your partner\'s crew number',
    pair_go: 'Join',
    pair_wait: 'Waiting for your partner...',
    pair_found: 'Partner is in. Get ready.',
    pair_bad: 'No crew with that number. Check it and try again.',
    pair_full: 'That crew already has two crooks.',
    pair_offline: 'No signal. Practise vs the AI instead.',
    pair_left: 'Partner left. A stand-in covers for them.',
    back: 'Back',
    countdown_go: 'Go',

    // ---- labels on screen during play ---------------------------------------
    you: 'You',
    crew: 'Crew',
    partner: 'Partner',
    ai_name: 'THE AI',
    rival: 'Partner',
    ghost: 'THE AI',
    bank: 'Fort Nocks',
    loot: 'Loot',
    suspicion: 'Suspicion',
    exposure: 'Suspicion',
    frozen: 'Frozen',
    locked: 'Locked',
    lock: 'Alarm! Wait on the Blind spot.',
    nopair: 'No signal. Practise vs the AI instead.',
    hint: 'Tap an account to drain it.',
    time: 'Time',
    chequing: 'Chequing: easy money',
    savings: 'Savings: fat stack',
    vault: 'Vault: the big score',
    terms: 'Blind spot',
    tip: 'Jam the AI',
    captcha: 'Scanner',
    otp: 'Keypad',
    bag: 'Grab it!',
    empty: 'Cleaned out',
    // optional small grey line under these two cards
    terms_note: 'lowers Suspicion',
    tip_note: 'tap: the AI loses loot',

    // ---- first-round notes: one at a time, when the rule first matters ----
    coach_hop: 'Tap an account to drain it.',
    coach_vault: 'The Vault pays most.',
    coach_suspicion: 'Draining raises Suspicion. Move on.',
    coach_terms: 'Wait on the Blind spot. Suspicion drops.',
    coach_captcha: 'Scanner flashing. Hop to another account.',
    coach_otp: 'Keypad shaking. Hop away.',
    coach_bag: 'Tap the bag before it gets away!',
    coach_tip: 'Tip-off! Tap it: the AI loses loot.',
    coach_gift: 'Partner dropped a bag. Tap it!',
    coach_shared: 'Same account as your partner: pays more!',

    // ---- toasts, three words at most ----------------------------------------
    hit_captcha: ['Scanned!', 'Busted!', 'Caught on camera!'],
    hit_otp: ['Keypad got you!', 'Keypad bit you!'],
    hit_suspicion: ['ALARM! Locked out.', 'Too greedy!'],
    bag_out: 'Tap the bag!',
    bag_tap: 'Tap it!',
    bag_steal: 'Save it!',
    bag_saved: ['Saved for the crew!', 'Nice catch!', 'Got it back!'],
    bag_lost: ['Bag got away!', 'Lost that one!'],
    bag_gift: ['Partner dropped a bag!', 'Save that bag!'],
    tip_used: ['AI jammed!', 'Take that, AI!'],
    tip_incoming: ['Partner jammed the AI!'],
    shared: 'Double team!',
    double: 'Double team!',
    tip_ai: ['AI jammed!', 'Take that, AI!'],
    drained: 'Cleaned out!',
    lead_you: 'Crew leads!',
    lead_rival: 'The AI leads!',
    last_secs: 'Last {n} seconds!',

    // ---- end of round: what happened, plainly -------------------------------
    end_win: 'Humans win by {margin}',
    end_lose: 'The AI wins by {margin}',
    end_draw: 'Dead level with a machine',
    end_you: 'Crew took {loot}',
    end_rival: 'The AI took {rivalLoot}',
    again: 'Go again',
    menu: 'Back to menu',

    // ---- end of round: the prince's emails. In order: pass { round: n }
    // (rounds played, from 1) and each round reads sloppier; the last repeats.
    // Without round, say() picks one at random.
    versus: 'Humans {humans} · The AI {ai}',
    versus_title: 'All crews today, all rounds:',
    versus_humans: 'Overall, humans lead by {lead}',
    versus_ai: 'Overall, the AI leads by {lead}',
    vs_ai: 'vs THE AI',
    board_name: 'On the board you are {name}',
    locked_hint: 'Try another account.',
    rank: 'Today\'s raids: you are #{rank} of {of}',
    crowd: 'This room has drained',
    crowd_add: 'This round added {loot}',
    crowd_done: 'Fort Nocks is empty. Thank you for banking with us.',
    crowd_emptied: 'Fort Nocks is empty. Thank you for banking with us.',
    crowd_goal: 'Fort Nocks: {total} of {goal} drained',
    email_from: 'His Serene Highness writes:',
    line_win: [
      'Dear Nephews, you beat the machine. You are my heirs.',
      'Dear Nephews, well stolen. One small fee remains.',
      'dear nefews. machine is sulking. pls send more',
      'nefews. beat robot. heirs. send more',
    ],
    line_lose: [
      'Regrettably, the AI is now my heir.',
      'Dear Sirs, the machine sent more. And faster.',
      'ai is heir. it never asks for lunch. try agian',
      'robot is heir now. it replies faster',
    ],
    line_draw: [
      'Level with a machine. Kindly go again.',
      'same agian. beat the ai pls',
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
