// GET /scores[?build=<build>][&me=<run id>]: the leaderboard and the crowd total. The same for any game.
//
// It answers from the play records the collector stored (functions/collect.js), counting players only:
//   { players, plays, total, top: [{ name, score }], all: [scores, best first], me: { name } }
// - top   the twenty best players, by each player's best score
// - all   every player's best score, best first (at most 500), so a page can work out its own rank:
//         rank = 1 + all.filter(s => s > myBest).length
// - total every player's score from every finished run, added up: the crowd's progress toward a shared goal
// - me    the name this page load will appear under, when the page passes its run id
//
// Nobody types a name. A name is made here from the run id, out of two fixed word lists, so nothing a
// player writes can reach the screen, and the run id itself is never sent to anyone else.
// The answer is remembered for a few seconds, so fifty phones asking at once cost one database read.

const ADJ = ['Sneaky', 'Sleepy', 'Brave', 'Hungry', 'Lucky', 'Quiet', 'Speedy', 'Clever', 'Jolly', 'Fuzzy', 'Daring', 'Gentle', 'Mighty', 'Nimble', 'Proud', 'Rowdy',
  'Shy', 'Sunny', 'Swift', 'Tidy', 'Witty', 'Zesty', 'Bold', 'Calm', 'Eager', 'Fancy', 'Giddy', 'Humble', 'Keen', 'Merry', 'Plucky', 'Snappy'];
const NOUN = ['Otter', 'Badger', 'Heron', 'Moth', 'Lynx', 'Newt', 'Robin', 'Stoat', 'Tapir', 'Vole', 'Wren', 'Yak', 'Bison', 'Crane', 'Finch', 'Gecko',
  'Hare', 'Ibis', 'Koala', 'Lemur', 'Mole', 'Panda', 'Quail', 'Raven', 'Seal', 'Toad', 'Walrus', 'Zebra', 'Beetle', 'Marten', 'Puffin', 'Shrew'];

const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const nameFor = run => { const h = hash(String(run)); return ADJ[h % ADJ.length] + ' ' + NOUN[(h >>> 5) % NOUN.length] + ' ' + ((h >>> 10) % 90 + 10); };

const KEEP_MS = 4000;
const memo = new Map();            // build -> { at, board }; lives as long as this copy of the function does

const json = (body, status) => new Response(JSON.stringify(body), { status: status || 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

async function read(env, build) {
  const where = "source = 'player' AND json_extract(body, '$.score') IS NOT NULL" + (build ? ' AND build = ?1' : '');
  const best = env.REPORTS.prepare(`SELECT json_extract(body, '$.run') AS run, MAX(CAST(json_extract(body, '$.score') AS REAL)) AS score FROM reports WHERE ${where} AND json_extract(body, '$.run') IS NOT NULL GROUP BY run ORDER BY score DESC LIMIT 500`);
  const sum = env.REPORTS.prepare(`SELECT COALESCE(SUM(CAST(json_extract(body, '$.score') AS REAL)), 0) AS total, COUNT(*) AS plays FROM reports WHERE ${where}`);
  const [b, s] = await Promise.all([(build ? best.bind(build) : best).all(), (build ? sum.bind(build) : sum).first()]);
  const rows = b.results || [];
  return { players: rows.length, plays: (s && s.plays) || 0, total: Math.round((s && s.total) || 0),
    top: rows.slice(0, 20).map(r => ({ name: nameFor(r.run), score: r.score })), all: rows.map(r => r.score) };
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const build = url.searchParams.get('build') || '', me = url.searchParams.get('me') || '';
  let board = { players: 0, plays: 0, total: 0, top: [], all: [] };
  try {
    if (build && !/^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/.test(build)) return json({ error: 'bad build' }, 400);
    const hit = memo.get(build);
    if (hit && Date.now() - hit.at < KEEP_MS) board = hit.board;
    else { board = await read(env, build); memo.set(build, { at: Date.now(), board }); if (memo.size > 50) memo.clear(); }
  } catch (e) { /* a storage fault: an empty board, never an error the game has to handle */ }
  return json(/^[A-Za-z0-9]{4,32}$/.test(me) ? Object.assign({}, board, { me: { name: nameFor(me) } }) : board);
}
