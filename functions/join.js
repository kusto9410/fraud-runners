// POST /join: put two phones in one room. Body: { run, room?, again? }: the page's run id and digits only.
//   { run }                 opens a room and answers its three-digit number (pid 1)
//   { run, room }           takes the second seat (pid 2); the round starts three seconds later, on this clock.
//                           Asked again by a page already in the room (a reload), it answers the same seat.
//   { run, room, again: 1 } "Go again" with the same partner: a new round starts three seconds later.
//                           The second phone to ask gets the same start.
// Answer: { room, pid, seed, round, now, startAt } (startAt: server ms, null while waiting) or { error: 'no_room' }.
// Rooms live in the collector's database, in their own table, and are freed after five quiet minutes.
// Nothing a player types is stored except the digits of a room number, and those are only ever compared.

const RUN = /^[A-Za-z0-9]{4,32}$/, ROOM = /^[0-9]{3}$/;
const COUNTDOWN_MS = 3000, FREE_MS = 5 * 60 * 1000, AGAIN_AFTER_MS = 20000;
const json = (body, status) => new Response(JSON.stringify(body), { status: status || 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const SEAT = s => `${s}_loot INTEGER NOT NULL DEFAULT 0, ${s}_hx REAL NOT NULL DEFAULT 0.5, ${s}_hy REAL NOT NULL DEFAULT 0.5, ${s}_ht INTEGER NOT NULL DEFAULT 0, ${s}_bags INTEGER NOT NULL DEFAULT 0, ${s}_tips INTEGER NOT NULL DEFAULT 0, ${s}_seen INTEGER NOT NULL DEFAULT 0`;
const TABLE = `CREATE TABLE IF NOT EXISTS rooms (room TEXT PRIMARY KEY, active INTEGER NOT NULL, start INTEGER NOT NULL DEFAULT 0, round INTEGER NOT NULL DEFAULT 1, seed INTEGER NOT NULL, a_run TEXT NOT NULL, b_run TEXT, ${SEAT('a')}, ${SEAT('b')})`;
const ZERO = ['a', 'b'].map(s => `${s}_loot = 0, ${s}_hx = 0.5, ${s}_hy = 0.5, ${s}_ht = 0, ${s}_bags = 0, ${s}_tips = 0`).join(', ');
let ready = false;

const answer = (r, run, now) => ({ room: r.room, pid: r.a_run === run ? 1 : 2, seed: r.seed, round: r.round, now, startAt: r.start || null });
const seed = () => Math.floor(Math.random() * 2147483647);

export async function onRequestPost({ request, env }) {
  try {
    const text = await request.text();
    if (!text || text.length > 256) return json({ error: 'bad' }, 400);
    const q = JSON.parse(text), run = String(q.run || ''), room = q.room == null ? '' : String(q.room), now = Date.now();
    if (!RUN.test(run) || (room && !ROOM.test(room))) return json({ error: 'bad' }, 400);
    const db = env.REPORTS;
    if (!ready) { await db.prepare(TABLE).run(); ready = true; }

    if (!room) {   // open a room under a number that is not in use
      await db.prepare('DELETE FROM rooms WHERE active < ?1').bind(now - FREE_MS).run();
      for (let i = 0; i < 12; i++) {
        try {
          const r = await db.prepare('INSERT INTO rooms (room, active, seed, a_run, a_seen) VALUES (?1, ?2, ?3, ?4, ?2) RETURNING *')
            .bind(String(100 + Math.floor(Math.random() * 900)), now, seed(), run).first();
          if (r) return json(answer(r, run, now));
        } catch (e) { /* that number is in use: try another */ }
      }
      return json({ error: 'busy' }, 503);
    }

    if (q.again) {   // only once the last round is well under way, so two taps give one new round
      const r = await db.prepare(`UPDATE rooms SET start = ?3, round = round + 1, seed = ?4, active = ?5, ${ZERO} WHERE room = ?1 AND (a_run = ?2 OR b_run = ?2) AND b_run IS NOT NULL AND start > 0 AND start < ?6 AND active > ?7 RETURNING *`)
        .bind(room, run, now + COUNTDOWN_MS, seed(), now, now - AGAIN_AFTER_MS, now - FREE_MS).first();
      if (r) return json(answer(r, run, now));
    } else {
      const r = await db.prepare('UPDATE rooms SET b_run = ?2, b_seen = ?3, active = ?3, start = ?4 WHERE room = ?1 AND b_run IS NULL AND a_run != ?2 AND active > ?5 RETURNING *')
        .bind(room, run, now, now + COUNTDOWN_MS, now - FREE_MS).first();
      if (r) return json(answer(r, run, now));
    }
    const mine = await db.prepare('SELECT * FROM rooms WHERE room = ?1 AND (a_run = ?2 OR b_run = ?2) AND active > ?3').bind(room, run, now - FREE_MS).first();
    return mine ? json(answer(mine, run, now)) : json({ error: 'no_room' }, 404);
  } catch (e) { return json({ error: 'down' }, 503); }
}
