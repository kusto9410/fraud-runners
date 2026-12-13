// POST /collect: the play-record collector. Insert-only, and the same for any game.
//
// The game sends one small JSON record per finished run with navigator.sendBeacon, which arrives as plain
// text, so the raw body is read and parsed here. A record is stored only if it is small and made of nothing
// but numbers and short fixed labels: no free text can get in, so nothing a player types can end up in front
// of an agent or on Robert's screen. Accepted and rejected posts get the same empty answer, so the page
// never sees a failure and can never tell the difference.
//
// Nothing about the sender is stored or logged: no address, no headers. No route reads records back.
// They are read from the pod with `wrangler d1 execute` (Robert's page does this for the Analytics tab).

const MAX_BYTES = 4096;
const KEY = /^[A-Za-z][A-Za-z0-9_]{0,31}$/;
const LABEL = /^[A-Za-z0-9 :._\/-]{1,48}$/;
const SOURCE = /^(player|bot(:[A-Za-z0-9_-]{1,24})?)$/;
const EMPTY = () => new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });

// Keeps numbers, short labels and up to two levels of nesting; anything else rejects the whole record.
function clean(o, depth) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const out = {};
  let n = 0;
  for (const [k, v] of Object.entries(o)) {
    if (++n > 64 || !KEY.test(k)) return null;
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof v === 'boolean') out[k] = v ? 1 : 0;
    else if (typeof v === 'string') { if (!LABEL.test(v)) return null; out[k] = v; }
    else if (v && typeof v === 'object' && depth < 2) { const c = clean(v, depth + 1); if (!c) return null; out[k] = c; }
    else return null;
  }
  return out;
}

export async function onRequestPost({ request, env }) {
  try {
    const text = await request.text();
    if (!text || text.length > MAX_BYTES) return EMPTY();
    const rec = clean(JSON.parse(text), 0);
    if (!rec || typeof rec.build !== 'string') return EMPTY();
    if (rec.source === undefined) rec.source = 'player';
    if (typeof rec.source !== 'string' || !SOURCE.test(rec.source)) return EMPTY();
    await env.REPORTS.prepare('INSERT INTO reports (received, build, source, body) VALUES (?1, ?2, ?3, ?4)')
      .bind(Date.now(), rec.build, rec.source, JSON.stringify(rec)).run();
  } catch (e) { /* a bad record or a storage fault: the page must never know */ }
  return EMPTY();
}
