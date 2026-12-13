// LOOK — follows board/STYLE.md: "nothing is wrong here, please continue banking"
// palette: ground #F4F2EC, ink navy #14213D, bank blue #2F6FDE, crook coral #FF5A4F, rival teal #12B5A6; amber #F2A900 for warnings only, never red
// outline: bank things get a grey hairline (1.5px); only the crooks and the runaway bag get a fat 3px navy outline
// shapes: bank = flat white rounded cards and real-looking UI widgets; crooks = chunky masked blobs, far too cartoonish for the app
// mood: a calm, serious banking app being robbed by two loud blobs
(function () {
  window.DATA = window.DATA || {};
  var C = { ground: '#F4F2EC', ink: '#14213D', blue: '#2F6FDE', blueSoft: '#DCE7FB', coral: '#FF5A4F', teal: '#12B5A6',
            amber: '#F2A900', amberSoft: '#FFF1CC', white: '#FFFFFF', hair: '#C9CDD6', grey: '#8A93A6', greySoft: '#E6E8EC', gold: '#F2C14E' };
  var S = 'stroke="' + C.ink + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  var H = 'stroke="' + C.hair + '" stroke-width="1.5"';
  function svg(body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' + body + '</svg>'; }
  function line(d, col, w) { return '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + (w || 3) + '" stroke-linecap="round" stroke-linejoin="round"/>'; }

  // crook: bean body, eye mask, flat cap, facing right
  function crook(col) {
    return svg(
      '<ellipse cx="32" cy="59" rx="16" ry="3" fill="' + C.ink + '" opacity=".18"/>' +
      '<rect x="20" y="50" width="9" height="8" rx="3" fill="' + C.ink + '"/><rect x="36" y="50" width="9" height="8" rx="3" fill="' + C.ink + '"/>' +
      '<path d="M14 34c0-13 8-21 19-21s19 8 19 21v10c0 6-4 10-10 10H24c-6 0-10-4-10-10z" fill="' + col + '" ' + S + '/>' +
      '<path d="M15 28h36v9H15z" fill="' + C.ink + '"/>' +
      '<ellipse cx="31" cy="32.5" rx="4.5" ry="3.5" fill="#fff"/><ellipse cx="44" cy="32.5" rx="4.5" ry="3.5" fill="#fff"/>' +
      '<circle cx="33" cy="32.5" r="2" fill="' + C.ink + '"/><circle cx="46" cy="32.5" r="2" fill="' + C.ink + '"/>' +
      line('M34 44q6 4 11-1', C.ink) +
      '<path d="M13 21c2-10 10-14 20-14s17 4 19 12l7 3c1 1 0 3-2 3H13z" fill="' + col + '" ' + S + '/>');
  }
  // bank-app card: white, hairline, soft shadow
  function card(fill, inner) {
    return svg('<rect x="5" y="13" width="54" height="42" rx="8" fill="' + C.ink + '" opacity=".08"/>' +
      '<rect x="5" y="11" width="54" height="42" rx="8" fill="' + fill + '" ' + H + '/>' + inner);
  }

  var sprites = {
    crook: { label: 'Crook (you, coral)', svg: crook(C.coral) },
    rival: { label: 'Rival crook (teal)', svg: crook(C.teal) },
    chequing: { label: 'Chequing account', svg: card(C.white,
      '<circle cx="18" cy="24" r="6" fill="' + C.blueSoft + '"/>' + line('M15 24h6M18 21v6', C.blue, 2) +
      line('M29 22h20', C.ink) + line('M29 28h12', C.hair) +
      line('M12 40h10', C.hair) + line('M12 46h16', C.hair) + line('M40 43h12', C.blue, 4)) },
    savings: { label: 'Savings account', svg: card(C.white,
      '<circle cx="18" cy="24" r="6" fill="' + C.blueSoft + '"/>' + line('M15 26l3-4 3 4', C.blue, 2) +
      line('M29 22h20', C.ink) + line('M29 28h12', C.hair) +
      '<g fill="' + C.blue + '"><rect x="12" y="42" width="7" height="6" rx="1.5"/><rect x="22" y="38" width="7" height="10" rx="1.5"/><rect x="32" y="34" width="7" height="14" rx="1.5"/><rect x="42" y="38" width="7" height="10" rx="1.5" opacity=".35"/></g>') },
    vault: { label: 'The Vault', svg: svg(
      '<rect x="3" y="5" width="58" height="58" rx="10" fill="' + C.ink + '" opacity=".12"/>' +
      '<rect x="3" y="3" width="58" height="58" rx="10" fill="' + C.ink + '"/>' +
      '<rect x="57" y="14" width="6" height="10" rx="2" fill="' + C.gold + '"/><rect x="57" y="40" width="6" height="10" rx="2" fill="' + C.gold + '"/>' +
      '<circle cx="31" cy="32" r="23" fill="' + C.gold + '"/>' +
      '<circle cx="31" cy="32" r="17" fill="none" stroke="' + C.ink + '" stroke-width="2" stroke-dasharray="2 4.500"/>' +
      '<circle cx="31" cy="32" r="12" fill="' + C.ink + '"/>' +
      line('M36 27c-1.500-3-10-3-10 1.500s10 2.500 10 7-8.500 4.500-10 1.500M31 22v20', C.gold, 3)) },
    terms: { label: 'Terms & Conditions (hide here)', svg: svg(
      '<rect x="7" y="6" width="50" height="54" rx="7" fill="' + C.ink + '" opacity=".08"/>' +
      '<rect x="7" y="4" width="50" height="54" rx="7" fill="' + C.greySoft + '" ' + H + '/>' +
      '<text x="32" y="25" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-weight="800" font-size="17" fill="' + C.grey + '">T&amp;C</text>' +
      line('M14 33h36M14 38h36M14 43h36', C.hair, 2) +
      '<rect x="14" y="48" width="7" height="7" rx="2" fill="#fff" stroke="' + C.grey + '" stroke-width="1.5"/>' + line('M25 51.500h16', C.grey, 2.500)) },
    tip: { label: 'Cashback (bait)', svg: svg(
      '<rect x="6" y="19" width="52" height="30" rx="15" fill="' + C.ink + '" opacity=".08"/>' +
      '<rect x="6" y="17" width="52" height="30" rx="15" fill="' + C.blue + '"/>' +
      '<circle cx="21" cy="32" r="10" fill="#fff"/>' + line('M24 28c-1.500-2-7-2-7 1.500s7 1.500 7 5-6 3-7 1M21 25v14', C.blue, 2.200) +
      line('M36 32h14M45 27l5 5-5 5', '#fff', 3)) },
    captcha: { label: 'The checkbox (hazard)', svg: svg(
      '<rect x="3" y="18" width="58" height="32" rx="5" fill="' + C.ink + '" opacity=".1"/>' +
      '<rect x="3" y="16" width="58" height="32" rx="5" fill="#fff" stroke="' + C.amber + '" stroke-width="2.5"/>' +
      '<rect x="9" y="23" width="18" height="18" rx="3" fill="' + C.amberSoft + '" stroke="' + C.ink + '" stroke-width="2.5"/>' +
      line('M13 32l4 5 8-11', C.blue, 3.5) +
      line('M33 28h22', C.ink, 3) + line('M33 36h14', C.hair, 3)) },
    otp: { label: 'The code (hazard)', svg: svg(
      '<rect x="2" y="22" width="60" height="26" rx="5" fill="' + C.ink + '" opacity=".1"/>' +
      '<rect x="2" y="20" width="60" height="26" rx="5" fill="#fff" stroke="' + C.amber + '" stroke-width="2.5"/>' +
      '<g fill="' + C.amberSoft + '" stroke="' + C.ink + '" stroke-width="1.5"><rect x="6" y="25" width="8" height="16" rx="2"/><rect x="15.300" y="25" width="8" height="16" rx="2"/><rect x="24.600" y="25" width="8" height="16" rx="2"/><rect x="33.900" y="25" width="8" height="16" rx="2"/><rect x="43.200" y="25" width="8" height="16" rx="2" fill="#fff"/><rect x="52.500" y="25" width="8" height="16" rx="2" fill="#fff"/></g>' +
      '<g fill="' + C.ink + '"><circle cx="10" cy="33" r="2"/><circle cx="19.300" cy="33" r="2"/><circle cx="28.600" cy="33" r="2"/><circle cx="37.900" cy="33" r="2"/></g>' +
      line('M47.200 29v8', C.blue, 2)) },
    bag: { label: 'Runaway money bag', svg: svg(
      line('M22 54l-5 6M40 54l7 5', C.ink, 5) +
      '<path d="M24 14l-5-9 8 3 5-4 5 4 8-3-5 9z" fill="' + C.gold + '" ' + S + '/>' +
      '<path d="M24 16h16c9 7 15 16 15 26 0 9-7 14-23 14S9 51 9 42c0-10 6-19 15-26z" fill="' + C.gold + '" ' + S + '/>' +
      line('M22 16h20', C.ink, 5) + line('M37 31c-2-3-10-3-10 2s10 3 10 8-8 5-10 2M32 26v24', C.ink)) },
    coin: { label: 'Coin (drain / loot fx)', svg: svg(
      '<circle cx="32" cy="32" r="24" fill="' + C.gold + '" ' + S + '/>' +
      line('M39 25c-2-4-13-4-13 2s13 4 13 10-11 6-13 2M32 18v28', C.ink)) },
    alarm: { label: 'Security notice (caught fx)', svg: svg(
      '<path d="M32 6l27 48H5z" fill="' + C.amber + '" ' + S + '/>' + line('M32 24v14', C.ink, 5) + '<circle cx="32" cy="46" r="3" fill="' + C.ink + '"/>') }
  };

  DATA.art = {
    colors: {
      bg: C.ground, ink: C.ink, text: C.ink, card: C.white, hairline: C.hair, muted: C.grey, accent: C.blue, accentSoft: C.blueSoft,
      you: C.coral, rival: C.teal, warn: C.amber, warnSoft: C.amberSoft, gold: C.gold, shelter: C.greySoft,
      suspicion: [C.blue, C.amber, C.amber]   // low -> high; never red
    },
    sprites: sprites,
    // one crook shape, any tint: DATA.art.crookSvg(DATA.art.colors.you) or (colors.rival)
    crookSvg: function (tint) { return crook(tint || C.coral); }
  };
})();
