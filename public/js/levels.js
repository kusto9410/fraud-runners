// Rules table for Fraud Runners. Owner: game lead. Every tunable number lives here.
window.DATA = window.DATA || {};
window.DATA.levels = {
  rev: 'r7',             // bump on every rules change; the engine appends it to GAME.BUILD
  round: {
    secs: 60,          // length of one round
    hardCap: 75,       // the round is force-ended here whatever happens
    countdown: 3       // seconds between second player joining and the start
  },

  // Spots on the board, as fractions (0..1) of board width and height.
  board: [
    { id: 'chequing', kind: 'source',  x: 0.25, y: 0.20 },
    { id: 'savings',  kind: 'source',  x: 0.75, y: 0.20 },
    { id: 'vault',    kind: 'source',  x: 0.50, y: 0.50 },
    { id: 'terms',    kind: 'shelter', x: 0.25, y: 0.80 },
    { id: 'tip',      kind: 'bait',    x: 0.75, y: 0.80 }
  ],
  start: { x: 0.50, y: 0.80 },   // where the crook stands at the start

  actor: {
    hopSpeed: 2.6,     // board-widths per second
    rest: 0.16         // seconds after landing before draining starts
  },

  sources: {
    chequing: { rate: 60,  heat: 10 },   // dollars a second; suspicion a second
    savings:  { rate: 100, heat: 15 },
    vault:    { rate: 180, heat: 26 }
  },
  contestedShare: 1.25,  // DOUBLE TEAM: each partner's pay multiplier when both stand on one account

  suspicion: {
    max: 100,
    cool: 9,             // falls this much a second when not draining
    shelterMult: 3,      // falls this many times faster on the terms card
    floorRise: 0.9,      // the floor creeps up this much a second, so nobody stalls
    floorMax: 50,        // the floor never passes this
    lockdown: 3.5        // seconds every account is shut at 100; then suspicion drops to 60
  },

  hazards: {
    quiet: 2.5,          // seconds after the player's first dollar before any hazard
    gapCalm: 3.8,        // seconds between hazards at suspicion 0
    gapHot: 1.6,         // seconds between hazards at suspicion 100
    lateBoost: 0.25,     // gaps are this much shorter in the last 20 seconds
    captcha: {
      walkSpeed: 0.55,   // board-widths a second, walking to the player's account
      warn: 1.0,         // seconds it flashes on arrival before it can hurt
      lock: 4            // seconds the account stays locked afterwards
    },
    otp: {
      warn: 0.9,         // seconds it shakes before the dash
      dashSpeed: 3.2,    // board-widths a second, straight through where the crook stood
      reach: 0.09        // hit if it passes within this fraction of board width
    }
  },

  hit: {
    share: 0.25,         // share of loot a hit puts in the money bag
    min: 1,              // a bag holds at least this; kept tiny so a hit never takes everything
    max: 1500,           // and never more than this: a hit cannot wipe a player out
    safe: 1.3            // seconds of safety after a hit
  },

  bag: {
    tackleWindow: 1.5,   // seconds to tap the bag on your own screen
    tackleBack: 0.85,    // share of the bag a tackle returns
    stealWindow: 3,      // seconds the rival has to tap an escaped bag
    stealShare: 1.0      // share of a partner's escaped bag you save for the crew by tapping it
  },

  tip: {
    every: 11,           // seconds between tip cards appearing
    first: 8,            // seconds into the round before the first one
    lasts: 3.5,          // seconds a tip card stays
    bonus: 100           // dollars for grabbing it, as well as the captcha sent
  },

  ghost: {
    rate: 62,            // ghost's average dollars a second
    wobble: 0.35,        // how much its rate swings up and down
    hitEvery: 13,        // seconds between the ghost losing a bag to the player's screen
    hitLoss: 0.22,       // share of its loot the ghost loses then
    stealChance: 0.5,    // chance the ghost grabs a bag the player failed to tackle
    tipEvery: 17         // seconds between the ghost sending the player a captcha
  },

  // THE TWIST (30:00): co-operative. The two players are one crew; the AI is the opponent.
  mode: 'crew',
  ai: {
    totalSolo: 2400,     // what the AI ends a 60 s round with against ONE player (before tips)
    totalPair: 4600,     // what the AI ends with against a crew of two (before tips)
    swing: 0.12,         // the end total varies by this share either way, fixed by the room seed
    tipHit: 150          // each tip card a crew member grabs knocks this much off the AI
  },

  crowdGoal: 250000,     // dollars the whole room drains together

  sync: {
    paired: 500,         // ms between syncs while two real players are in a round
    idle: 2000,          // ms between syncs otherwise
    timeout: 2500,       // ms before a call counts as failed
    lostAfter: 5000      // ms without news before the rival shows as disconnected
  }
};
