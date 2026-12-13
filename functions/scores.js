// GET /scores[?build=<build>][&me=<run id>]: the leaderboard and the crowd total. The same for any game.
//
// It answers from the play records the collector stored (functions/collect.js), counting players only:
//   { players, plays, total, humans, ai, aiBest, rounds, top: [{ name, score }], all: [scores, best first], me: { name } }
// - top   the twenty best players, by each player's best score
// - all   every player's best score, best first (at most 500), so a page can work out its own rank:
//         rank = 1 + all.filter(s => s > myBest).length
// - total every player's score from every finished run, added up: the crowd's progress toward a shared goal
// - me    the name this page load will appear under, when the page passes its run id
//
// Nobody types a name. A name is made here from the run id, out of three fixed word lists, so nothing a
// player writes can reach the screen, and the run id itself is never sent to anyone else.
// The answer is remembered for a few seconds, so fifty phones asking at once cost one database read.

// Fort Nocks crook names, the same three fixed lists as DATA.story.names: "Acting Overdrawn Nephew 42".
const RANK = ['Acting', 'Interim', 'Deputy', 'Junior', 'Assistant', 'Regional', 'Associate', 'Temp'];
const CONDITION = ['Petty', 'Dormant', 'Overdrawn', 'Unverified', 'Pending', 'Itemised', 'Contactless', 'Rounded-Up'];
const RELATION = ['Nephew', 'Cousin', 'Heir', 'Signatory', 'Beneficiary', 'Godson', 'In-Law', 'Ward'];

const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const nameFor = run => { const h = hash(String(run)); return RANK[h % 8] + ' ' + CONDITION[(h >>> 7) % 8] + ' ' + RELATION[(h >>> 13) % 8] + ' ' + ((h >>> 19) % 90 + 10); };

const KEEP_MS = 4000;
const memo = new Map();            // build -> { at, board }; lives as long as this copy of the function does

const json = (body, status) => new Response(JSON.stringify(body), { status: status || 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

// Humans against the AI: both sums count only builds from e16 on (the crew-against-the-AI game), so they start level.
//   humans  every player's own loot from every finished round, added up
//   ai      the AI's loot from the same rounds (`rivalLoot`). Both phones of a paired round report the same AI,
//           so a paired round's AI counts as half from each. `aiBest` is its best single round.
const SINCE = 16;
const CREW = `CAST(substr(build, 2) AS INTEGER) >= ${SINCE}`;
const AI = `CAST(COALESCE(json_extract(body, '$.rivalLoot'), 0) AS REAL)`;
const PAIR = `json_extract(body, '$.mode') = 'pair'`;

async function read(env, build) {
  const where = "source = 'player' AND json_extract(body, '$.score') IS NOT NULL" + (build ? ' AND build = ?1' : '');
  const best = env.REPORTS.prepare(`SELECT json_extract(body, '$.run') AS run, MAX(CAST(json_extract(body, '$.score') AS REAL)) AS score FROM reports WHERE ${where} AND json_extract(body, '$.run') IS NOT NULL GROUP BY run ORDER BY score DESC LIMIT 500`);
  const sum = env.REPORTS.prepare(`SELECT COALESCE(SUM(CAST(json_extract(body, '$.score') AS REAL)), 0) AS total, COUNT(*) AS plays,
    COALESCE(SUM(CASE WHEN ${CREW} THEN CAST(json_extract(body, '$.score') AS REAL) ELSE 0 END), 0) AS humans,
    COALESCE(SUM(CASE WHEN ${CREW} THEN ${AI} * (CASE WHEN ${PAIR} THEN 0.5 ELSE 1 END) ELSE 0 END), 0) AS ai,
    COALESCE(MAX(CASE WHEN ${CREW} THEN ${AI} ELSE 0 END), 0) AS aiBest,
    COALESCE(SUM(CASE WHEN ${CREW} THEN 1 ELSE 0 END), 0) AS rounds FROM reports WHERE ${where}`);
  const [b, s] = await Promise.all([(build ? best.bind(build) : best).all(), (build ? sum.bind(build) : sum).first()]);
  const rows = b.results || [], n = k => Math.round((s && s[k]) || 0);
  return { players: rows.length, plays: (s && s.plays) || 0, total: n('total'), humans: n('humans'), ai: n('ai'), aiBest: n('aiBest'), rounds: n('rounds'),
    top: rows.slice(0, 20).map(r => ({ name: nameFor(r.run), score: r.score })), all: rows.map(r => r.score) };
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const build = url.searchParams.get('build') || '', me = url.searchParams.get('me') || '';
  let board = { players: 0, plays: 0, total: 0, humans: 0, ai: 0, aiBest: 0, rounds: 0, top: [], all: [] };
  try {
    if (build && !/^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/.test(build)) return json({ error: 'bad build' }, 400);
    const hit = memo.get(build);
    if (hit && Date.now() - hit.at < KEEP_MS) board = hit.board;
    else { board = await read(env, build); memo.set(build, { at: Date.now(), board }); if (memo.size > 50) memo.clear(); }
  } catch (e) { /* a storage fault: an empty board, never an error the game has to handle */ }
  return json(/^[A-Za-z0-9]{4,32}$/.test(me) ? Object.assign({}, board, { me: { name: nameFor(me) } }) : board);
}
