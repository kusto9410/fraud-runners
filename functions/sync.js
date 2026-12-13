// POST /sync: one phone tells its room where it stands and hears where its rival stands.
// Twice a second in a paired round, every two seconds otherwise. No live connection: the page asks again.
// Body: { room, run, round, loot, hx, hy, ht, bags, tips }: numbers, but for the room digits and the run id.
//   loot    my loot now                 hx, hy  my last hop target, fractions 0..1 of the board
//   ht      when I hopped, ms since the round started
//   bags    how many of my bags have escaped so far     tips  how many tips I have sent so far
// Answer: { now, startAt, round, seed, rival } where rival is null until someone sits there, then
//   { loot, hx, hy, ht, bags, tips, age } (age: ms since the rival was last heard from), or { error: 'no_room' }.
// One row per room, each player's half overwritten at each sync, in one statement.
// Numbers from an earlier round (a late sync after "Go again") are not written.

const RUN = /^[A-Za-z0-9]{4,32}$/, ROOM = /^[0-9]{3}$/;
const json = (body, status) => new Response(JSON.stringify(body), { status: status || 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const num = (v, lo, hi, whole) => { v = Number(v); if (!Number.isFinite(v)) return lo; if (whole) v = Math.round(v); return Math.min(hi, Math.max(lo, v)); };

const F = ['loot', 'hx', 'hy', 'ht', 'bags', 'tips'];   // bound as ?3..?8; ?9 is now, ?10 the round
const SET = ['a', 'b'].map(s => F.map((f, i) => `${s}_${f} = CASE WHEN ${s}_run = ?2 AND round = ?10 THEN ?${i + 3} ELSE ${s}_${f} END`).join(', ')
  + `, ${s}_seen = CASE WHEN ${s}_run = ?2 THEN ?9 ELSE ${s}_seen END`).join(', ');
const SQL = `UPDATE rooms SET active = ?9, ${SET} WHERE room = ?1 AND (a_run = ?2 OR b_run = ?2) RETURNING *`;

export async function onRequestPost({ request, env }) {
  try {
    const text = await request.text();
    if (!text || text.length > 512) return json({ error: 'bad' }, 400);
    const q = JSON.parse(text), run = String(q.run || ''), room = String(q.room || ''), now = Date.now();
    if (!RUN.test(run) || !ROOM.test(room)) return json({ error: 'bad' }, 400);
    const r = await env.REPORTS.prepare(SQL)
      .bind(room, run, num(q.loot, 0, 1e9, 1), num(q.hx, 0, 1), num(q.hy, 0, 1), num(q.ht, 0, 1e7, 1), num(q.bags, 0, 9999, 1), num(q.tips, 0, 9999, 1), now, num(q.round, 0, 1e6, 1)).first();
    if (!r) return json({ error: 'no_room' }, 404);
    const o = r.a_run === run ? 'b' : 'a';
    const rival = o === 'b' && !r.b_run ? null
      : { loot: r[o + '_loot'], hx: r[o + '_hx'], hy: r[o + '_hy'], ht: r[o + '_ht'], bags: r[o + '_bags'], tips: r[o + '_tips'], age: now - r[o + '_seen'] };
    return json({ now, startAt: r.start || null, round: r.round, seed: r.seed, rival });
  } catch (e) { return json({ error: 'down' }, 503); }
}
