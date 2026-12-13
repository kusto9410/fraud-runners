// LOOK — "Fort Nocks after hours"
// palette: night navy #14213d, vault gold #ffc233, cash mint #2ed3a0, alarm red #ff4d5e, paper cream #fff4dc (rival: violet #b85cff)
// outline: one ink line (#0b1226), 3px on a 64 box, round joins, everywhere
// shapes: chunky rounded blobs and cards, flat fills, one highlight, no gradients
// mood: comic heist — cheeky crooks, pompous bank, red only ever means danger
(function () {
  window.DATA = window.DATA || {};
  var C = { ink: '#0b1226', navy: '#14213d', navy2: '#22335c', gold: '#ffc233', gold2: '#e09a00',
            mint: '#2ed3a0', mint2: '#149c74', red: '#ff4d5e', red2: '#c72238', cream: '#fff4dc',
            crook: '#2ed3a0', rival: '#b85cff', white: '#ffffff' };
  var S = 'stroke="' + C.ink + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function svg(body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' + body + '</svg>'; }

  // crook: bean body, eye mask, flat cap, facing right
  function crook(col, cap) {
    return svg(
      '<ellipse cx="32" cy="59" rx="16" ry="3" fill="' + C.ink + '" opacity=".25"/>' +
      '<rect x="20" y="50" width="9" height="8" rx="3" fill="' + C.ink + '"/>' +
      '<rect x="36" y="50" width="9" height="8" rx="3" fill="' + C.ink + '"/>' +
      '<path d="M14 34c0-13 8-21 19-21s19 8 19 21v10c0 6-4 10-10 10H24c-6 0-10-4-10-10z" fill="' + col + '" ' + S + '/>' +
      '<path d="M15 28h36v9H15z" fill="' + C.ink + '"/>' +
      '<ellipse cx="31" cy="32.5" rx="4.5" ry="3.5" fill="#fff"/><ellipse cx="44" cy="32.5" rx="4.5" ry="3.5" fill="#fff"/>' +
      '<circle cx="33" cy="32.5" r="2" fill="' + C.ink + '"/><circle cx="46" cy="32.5" r="2" fill="' + C.ink + '"/>' +
      '<path d="M34 44q6 4 11-1" fill="none" ' + S + '/>' +
      '<path d="M13 21c2-10 10-14 20-14s17 4 19 12l7 3c1 1 0 3-2 3H13z" fill="' + cap + '" ' + S + '/>');
  }
  // account card: cream card, coloured band, big symbol
  function card(band, inner) {
    return svg('<rect x="5" y="11" width="54" height="42" rx="7" fill="' + C.cream + '" ' + S + '/>' +
      '<path d="M5 20h54v9H5z" fill="' + band + '" ' + S + '/>' + inner);
  }
  var coin = function (x, y, r) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + C.gold + '" ' + S + '/>' +
      '<path d="M' + x + ' ' + (y - r * .55) + 'v' + (r * 1.1) + '" ' + S + '/>';
  };

  var sprites = {
    crook: { label: 'Crook (you)', svg: crook(C.crook, C.navy2) },
    rival: { label: 'Rival crook', svg: crook(C.rival, C.red) },
    chequing: { label: 'Chequing account', svg: card(C.mint,
      '<path d="M12 38h22M12 45h14" fill="none" ' + S + '/>' + coin(46, 41, 8)) },
    savings: { label: 'Savings account', svg: svg(
      '<rect x="18" y="46" width="7" height="10" rx="2" fill="' + C.mint2 + '" ' + S + '/><rect x="38" y="46" width="7" height="10" rx="2" fill="' + C.mint2 + '" ' + S + '/>' +
      '<path d="M8 34c0-11 10-18 23-18 8 0 14 3 18 7l7-3-1 9c3 1 4 3 4 6s-2 5-5 6c-3 7-11 11-23 11C18 52 8 45 8 34z" fill="' + C.mint + '" ' + S + '/>' +
      '<path d="M24 20h14" stroke="' + C.ink + '" stroke-width="4" stroke-linecap="round"/>' +
      '<circle cx="45" cy="31" r="2.5" fill="' + C.ink + '"/><path d="M8 34q-4-1-3-6" fill="none" ' + S + '/>' +
      coin(31, 10, 6)) },
    vault: { label: 'The Vault', svg: svg(
      '<rect x="4" y="4" width="56" height="56" rx="9" fill="' + C.navy2 + '" ' + S + '/>' +
      '<circle cx="32" cy="32" r="22" fill="' + C.gold + '" ' + S + '/>' +
      '<circle cx="32" cy="32" r="14" fill="' + C.gold2 + '" ' + S + '/>' +
      '<path d="M32 14v36M14 32h36M19 19l26 26M45 19L19 45" ' + S + '/>' +
      '<circle cx="32" cy="32" r="6" fill="' + C.cream + '" ' + S + '/>' +
      '<rect x="56" y="16" width="5" height="9" rx="2" fill="' + C.ink + '"/><rect x="56" y="39" width="5" height="9" rx="2" fill="' + C.ink + '"/>') },
    terms: { label: 'Terms & Conditions (hide here)', svg: svg(
      '<path d="M13 5h30l10 10v44H13z" fill="' + C.cream + '" ' + S + '/><path d="M43 5v10h10" fill="' + C.navy2 + '" ' + S + '/>' +
      '<path d="M20 22h24M20 29h24M20 36h24M20 43h13" stroke="' + C.navy2 + '" stroke-width="3" stroke-linecap="round"/>' +
      '<rect x="36" y="44" width="11" height="11" rx="2" fill="' + C.mint + '" ' + S + '/><path d="M38.5 49.5l2.5 3 4-5" fill="none" stroke="' + C.ink + '" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>') },
    tip: { label: 'Hot tip (bait)', svg: svg(
      '<rect x="6" y="18" width="52" height="36" rx="5" fill="' + C.gold + '" ' + S + '/>' +
      '<path d="M6 21l26 19 26-19" fill="none" ' + S + '/>' +
      '<path d="M32 3l3.5 7.5 8 1-6 5.5 1.5 8-7-4-7 4 1.5-8-6-5.5 8-1z" fill="' + C.cream + '" ' + S + '/>') },
    captcha: { label: 'CAPTCHA (hazard)', svg: svg(
      '<rect x="5" y="5" width="54" height="54" rx="7" fill="' + C.red + '" ' + S + '/>' +
      '<g fill="' + C.cream + '" ' + S + '><rect x="11" y="11" width="12" height="12" rx="2"/><rect x="26" y="11" width="12" height="12" rx="2" fill="' + C.navy2 + '"/><rect x="41" y="11" width="12" height="12" rx="2"/>' +
      '<rect x="11" y="26" width="12" height="12" rx="2" fill="' + C.navy2 + '"/><rect x="26" y="26" width="12" height="12" rx="2"/><rect x="41" y="26" width="12" height="12" rx="2" fill="' + C.navy2 + '"/></g>' +
      '<rect x="11" y="43" width="11" height="11" rx="2" fill="#fff" ' + S + '/><path d="M27 49h26" stroke="' + C.cream + '" stroke-width="4" stroke-linecap="round"/>') },
    otp: { label: 'One-time code (hazard)', svg: svg(
      '<rect x="8" y="14" width="26" height="46" rx="6" fill="' + C.navy2 + '" ' + S + '/><rect x="13" y="21" width="16" height="28" rx="2" fill="' + C.cream + '"/><circle cx="21" cy="54.5" r="2" fill="' + C.cream + '"/>' +
      '<path d="M24 4h34v22H38l-8 8v-8h-6z" fill="' + C.red + '" ' + S + '/>' +
      '<g fill="#fff"><circle cx="33" cy="15" r="3"/><circle cx="41" cy="15" r="3"/><circle cx="49" cy="15" r="3"/></g>') },
    bag: { label: 'Runaway money bag', svg: svg(
      '<path d="M22 54l-5 6M40 54l7 5" fill="none" stroke="' + C.ink + '" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M24 14l-5-9 8 3 5-4 5 4 8-3-5 9z" fill="' + C.gold + '" ' + S + '/>' +
      '<path d="M24 16h16c9 7 15 16 15 26 0 9-7 14-23 14S9 51 9 42c0-10 6-19 15-26z" fill="' + C.gold + '" ' + S + '/>' +
      '<path d="M22 16h20" stroke="' + C.ink + '" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M37 31c-2-3-10-3-10 2s10 3 10 8-8 5-10 2M32 26v24" fill="none" ' + S + '/>') },
    coin: { label: 'Coin (drain / loot fx)', svg: svg(
      '<circle cx="32" cy="32" r="24" fill="' + C.gold + '" ' + S + '/><circle cx="32" cy="32" r="17" fill="none" stroke="' + C.gold2 + '" stroke-width="3"/>' +
      '<path d="M39 25c-2-4-13-4-13 2s13 4 13 10-11 6-13 2M32 18v28" fill="none" ' + S + '/>') },
    alarm: { label: 'Caught! (hit fx)', svg: svg(
      '<path d="M32 3l7 12 13-6-3 14 13 5-11 8 7 12-14-1-3 14-9-11-11 9-1-14-14-2 10-10-8-12 14 0 2-14z" fill="' + C.red + '" ' + S + '/>' +
      '<path d="M32 20v15" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="32" cy="44" r="3.5" fill="#fff"/>') }
  };

  DATA.art = {
    colors: {
      ink: C.ink, bg: C.navy, panel: C.navy2, gold: C.gold, mint: C.mint, danger: C.red, paper: C.cream,
      you: C.crook, rival: C.rival, text: C.cream,
      suspicion: [C.mint, C.gold, C.red]   // low -> high
    },
    sprites: sprites
  };
})();
