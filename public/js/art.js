// LOOK — night heist at Fort Nocks (board/STYLE.md)
// palette: night #0B1226, steel #1E2A4A, gold #FFC233, crook coral #FF5A4F, rival teal #12B5A6; alarm red #FF2D55 is only ever a hazard
// outline: 3px near-black ink on bank things; the crooks are cyberpunk runners: dark bodies drawn in neon lines of their own colour, with a glow
// shapes: chunky rounded steel safes and cards with gold detail, flat fills, one glow (the vault)
// mood: lights off, alarms armed, two cheeky crooks in the dark
(function () {
  window.DATA = window.DATA || {};
  var C = { night: '#0B1226', ink: '#060A16', steel: '#1E2A4A', steel2: '#33416B', steel3: '#5A6A9A', gold: '#FFC233', gold2: '#C98A00',
            coral: '#FF5A4F', teal: '#12B5A6', red: '#FF2D55', red2: '#8F0F2B', cream: '#FFF4DC', violet: '#9B6BFF', muted: '#8A93B8' };
  var S = 'stroke="' + C.ink + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  function svg(body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' + body + '</svg>'; }
  function line(d, col, w) { return '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + (w || 3) + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  var DOLLAR = 'c-1.500-3-10-3-10 1.500s10 2.500 10 7-8.500 4.500-10 1.500';

  // crook: cyberpunk runner — dark hooded bean, neon outline + glow in the player's tint, wraparound visor, mohawk, facing right
  function crook(col) {
    var body = 'M13 36c0-13 8-21 19-21s19 8 19 21v9c0 6-4 10-10 10H23c-6 0-10-4-10-10z';
    var hawk = 'M17 19l1-11 6 6 3-10 5 8 5-9 3 10 7-5-1 11z';
    var dark = '#141C36';
    return svg(
      '<path d="' + body + hawk + '" fill="none" stroke="' + col + '" stroke-width="10" stroke-linejoin="round" opacity=".45"/>' +
      '<rect x="19" y="52" width="10" height="9" rx="3" fill="' + dark + '" stroke="' + col + '" stroke-width="2.500"/><rect x="36" y="52" width="10" height="9" rx="3" fill="' + dark + '" stroke="' + col + '" stroke-width="2.500"/>' +
      '<path d="' + hawk + '" fill="' + col + '" stroke="' + col + '" stroke-width="2.500" stroke-linejoin="round"/>' +
      '<path d="' + body + '" fill="' + dark + '" stroke="' + col + '" stroke-width="4.500" stroke-linejoin="round"/>' +
      '<path d="' + body + '" fill="' + col + '" opacity=".38"/>' +
      // visor: glowing bar wrapping to the right
      '<path d="M17 27h35l5 3.500v5L52 39H17z" fill="' + C.ink + '"/>' +
      '<path d="M20 30h30l3 2v2l-3 2H20z" fill="#fff"/>' +
      // jacket: collar zip, chest light, cable
      line('M24 55V45l8 5 8-5v10', C.cream, 2.500) +
      '<circle cx="45" cy="47" r="2.500" fill="' + C.gold + '"/>' +
      line('M13 40h-5v8', col, 2.500) + '<circle cx="8" cy="50" r="2.200" fill="' + C.cream + '"/>');
  }

  // small steel safe with a gold dial; n = number of gold bars showing how rich it is
  function safe(inner) {
    return svg('<rect x="14" y="54" width="8" height="6" rx="2" fill="' + C.ink + '"/><rect x="42" y="54" width="8" height="6" rx="2" fill="' + C.ink + '"/>' +
      '<rect x="6" y="8" width="52" height="48" rx="8" fill="' + C.steel2 + '" ' + S + '/>' +
      '<rect x="12" y="14" width="40" height="36" rx="5" fill="' + C.steel + '" stroke="' + C.steel3 + '" stroke-width="2"/>' + inner);
  }

  var sprites = {
    crook: { label: 'Crook (coral)', svg: crook(C.coral) },
    rival: { label: 'Rival crook (teal)', svg: crook(C.teal) },
    ai: { label: 'THE AI (cold robot runner)', svg: svg(
      '<path d="M12 16h40a5 5 0 0 1 5 5v26a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5V21a5 5 0 0 1 5-5zM32 16V6" fill="none" stroke="' + C.violet + '" stroke-width="10" stroke-linejoin="round" opacity=".4"/>' +
      line('M32 16V7', '#fff', 3) + '<circle cx="32" cy="6" r="3.500" fill="' + C.violet + '" stroke="#fff" stroke-width="1.500"/>' +
      '<rect x="16" y="51" width="11" height="10" rx="2" fill="#C9CEE8" stroke="' + C.ink + '" stroke-width="2"/><rect x="37" y="51" width="11" height="10" rx="2" fill="#C9CEE8" stroke="' + C.ink + '" stroke-width="2"/>' +
      '<rect x="8" y="16" width="48" height="37" rx="6" fill="#F2F4FF" stroke="' + C.violet + '" stroke-width="3"/>' +
      '<rect x="14" y="23" width="40" height="13" rx="3" fill="' + C.ink + '"/>' +
      '<rect x="36" y="26" width="13" height="7" rx="2" fill="' + C.violet + '"/><rect x="38.500" y="28" width="5" height="3" rx="1" fill="#fff"/>' +
      line('M17 29.500h13', C.violet, 2) +
      line('M22 44h6M32 44h6M42 44h6', '#9AA3C7', 3) +
      '<rect x="3" y="28" width="5" height="12" rx="2" fill="#C9CEE8" stroke="' + C.violet + '" stroke-width="1.500"/>') },
    chequing: { label: 'Chequing account', svg: safe(
      '<circle cx="26" cy="32" r="8" fill="' + C.gold + '" ' + S + '/>' + line('M26 27v10', C.ink, 2.500) +
      line('M40 24h7M40 32h7M40 40h7', C.steel3, 3)) },
    savings: { label: 'Savings account', svg: safe(
      '<g fill="' + C.gold + '" ' + S + '><rect x="16" y="38" width="15" height="8" rx="2"/><rect x="33" y="38" width="15" height="8" rx="2"/><rect x="24.500" y="28" width="15" height="8" rx="2"/></g>' +
      line('M17 20h10', C.steel3, 3)) },
    vault: { label: 'The Vault', svg: svg(
      '<circle cx="32" cy="32" r="31" fill="' + C.gold + '" opacity=".22"/><circle cx="32" cy="32" r="28" fill="' + C.gold + '" opacity=".25"/>' +
      '<circle cx="32" cy="32" r="24" fill="' + C.gold + '" ' + S + '/>' +
      '<circle cx="32" cy="32" r="18" fill="none" stroke="' + C.gold2 + '" stroke-width="2.500" stroke-dasharray="2 4.300"/>' +
      '<circle cx="32" cy="32" r="12.500" fill="' + C.steel + '" ' + S + '/>' +
      line('M37 27' + DOLLAR + 'M32 22v20', C.gold, 3) +
      '<rect x="53" y="26" width="9" height="12" rx="3" fill="' + C.gold2 + '" ' + S + '/>') },
    terms: { label: 'Blind spot (hide here)', svg: svg(
      '<rect x="4" y="4" width="56" height="56" rx="12" fill="' + C.ink + '" stroke="' + C.steel3 + '" stroke-width="2.500" stroke-dasharray="5 5"/>' +
      '<path d="M12 24h26a3 3 0 0 1 3 3v2l10-6v20l-10-6v2a3 3 0 0 1-3 3H12z" fill="' + C.steel2 + '" stroke="' + C.muted + '" stroke-width="2.500" stroke-linejoin="round"/>' +
      '<circle cx="24" cy="33" r="5" fill="' + C.ink + '" stroke="' + C.muted + '" stroke-width="2"/>' +
      line('M12 52L52 12', C.cream, 5)) },
    tip: { label: 'Tip-off (bait)', svg: svg(
      '<rect x="5" y="15" width="54" height="38" rx="5" fill="' + C.gold + '" ' + S + '/>' +
      line('M5 18l27 20 27-20', C.ink) + line('M6 52l19-17M58 52L39 35', C.gold2, 2.500) +
      '<circle cx="48" cy="14" r="10" fill="' + C.cream + '" ' + S + '/>' + line('M48 8.500v6', C.ink, 3.500) + '<circle cx="48" cy="19" r="1.800" fill="' + C.ink + '"/>') },
    captcha: { label: 'Scanner eye (hazard)', svg: svg(
      '<path d="M32 36L8 62h48z" fill="' + C.red + '" opacity=".35"/>' +
      '<path d="M3 26C10 13 20 7 32 7s22 6 29 19c-7 13-17 19-29 19S10 39 3 26z" fill="' + C.cream + '" ' + S + '/>' +
      '<circle cx="32" cy="26" r="13" fill="' + C.red + '" ' + S + '/><circle cx="32" cy="26" r="5.500" fill="' + C.ink + '"/><circle cx="36" cy="21" r="2.500" fill="#fff"/>') },
    otp: { label: 'Keypad lock (hazard)', svg: svg(
      line('M21 26v-8a11 11 0 0 1 22 0v8', C.ink, 9) + line('M21 26v-8a11 11 0 0 1 22 0v8', C.steel3, 4) +
      '<rect x="9" y="24" width="46" height="37" rx="7" fill="' + C.red + '" ' + S + '/>' +
      '<g fill="' + C.cream + '"><rect x="16" y="30" width="8" height="7" rx="2"/><rect x="28" y="30" width="8" height="7" rx="2"/><rect x="40" y="30" width="8" height="7" rx="2"/><rect x="16" y="40" width="8" height="7" rx="2"/><rect x="28" y="40" width="8" height="7" rx="2" fill="' + C.ink + '"/><rect x="40" y="40" width="8" height="7" rx="2"/><rect x="16" y="50" width="8" height="7" rx="2"/><rect x="28" y="50" width="8" height="7" rx="2"/><rect x="40" y="50" width="8" height="7" rx="2"/></g>') },
    bag: { label: 'Runaway money bag', svg: svg(
      line('M22 54l-5 6M40 54l7 5', C.cream, 8) + line('M22 54l-5 6M40 54l7 5', C.ink, 5) +
      '<path d="M24 14l-5-9 8 3 5-4 5 4 8-3-5 9z" fill="' + C.gold + '" ' + S + '/>' +
      '<path d="M24 16h16c9 7 15 16 15 26 0 9-7 14-23 14S9 51 9 42c0-10 6-19 15-26z" fill="' + C.gold + '" ' + S + '/>' +
      line('M22 16h20', C.ink, 5) + line('M37 31c-2-3-10-3-10 2s10 3 10 8-8 5-10 2M32 26v24', C.ink)) },
    coin: { label: 'Coin (loot fx)', svg: svg(
      '<circle cx="32" cy="32" r="24" fill="' + C.gold + '" ' + S + '/>' +
      line('M39 25c-2-4-13-4-13 2s13 4 13 10-11 6-13 2M32 18v28', C.ink)) },
    alarm: { label: 'Alarm (caught fx)', svg: svg(
      '<path d="M32 3l7 12 13-6-3 14 13 5-11 8 7 12-14-1-3 14-9-11-11 9-1-14-14-2 10-10-8-12 14 0 2-14z" fill="' + C.red + '" ' + S + '/>' +
      line('M32 20v15', '#fff', 6) + '<circle cx="32" cy="44" r="3.500" fill="#fff"/>') }
  };

  DATA.art = {
    colors: {
      bg: C.night, ink: C.cream, text: C.cream, card: C.steel, hairline: C.steel2, muted: C.muted, accent: C.gold, accentSoft: C.steel2,
      you: C.coral, rival: C.teal, ai: C.violet, warn: C.red, warnSoft: C.red2, gold: C.gold, shelter: '#141C36', outline: C.ink,
      suspicion: [C.gold, C.red, C.red]   // low -> high
    },
    sprites: sprites,
    // one crook shape, any tint: DATA.art.crookSvg(DATA.art.colors.you) or (colors.rival)
    crookSvg: function (tint) { return crook(tint || C.coral); }
  };
})();
