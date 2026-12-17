// Goal of the Year voting. Needs a D1 database bound to the Pages project as GOTY_DB.
// GET  -> voting status for this browser. The tally is never returned here;
//         it is only on the private page in functions/2026goty-results.js.
// POST -> { "goal": "<id>" } records one vote per browser.
import config from '../../hugo-site/data/goty2026.json';

const COOKIE = 'goty2026';
const GOAL_IDS = config.goals.map((g) => g.id);

const isClosed = () => Date.now() >= Date.parse(config.closes_at);

function voterId(request) {
  const match = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)goty2026=([0-9a-f-]{36})(?:;|$)/);
  return match && match[1];
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers },
  });
}

export async function ensureTable(db) {
  await db
    .prepare('CREATE TABLE IF NOT EXISTS votes_2026 (voter TEXT PRIMARY KEY, goal TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)')
    .run();
}

async function statusFor(db, voter) {
  const row = voter && (await db.prepare('SELECT goal FROM votes_2026 WHERE voter = ?').bind(voter).first());
  return { voted: Boolean(row), closed: isClosed(), ...(row && { mine: row.goal }) };
}

export async function onRequestGet({ request, env }) {
  await ensureTable(env.GOTY_DB);
  const voter = voterId(request);
  const headers = voter
    ? {}
    : { 'Set-Cookie': `${COOKIE}=${crypto.randomUUID()}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax` };
  return json(await statusFor(env.GOTY_DB, voter), 200, headers);
}

export async function onRequestPost({ request, env }) {
  const voter = voterId(request);
  if (!voter) return json({ error: 'Please allow cookies for this site, then reload and try again.' }, 400);
  if (isClosed()) return json({ error: 'Sorry, voting has closed.' }, 403);

  let goal;
  try {
    ({ goal } = await request.json());
  } catch {
    return json({ error: 'Invalid vote.' }, 400);
  }
  if (!GOAL_IDS.includes(goal)) return json({ error: 'Invalid vote.' }, 400);

  await ensureTable(env.GOTY_DB);
  // The primary key keeps the first vote if the same browser submits twice.
  await env.GOTY_DB.prepare('INSERT OR IGNORE INTO votes_2026 (voter, goal) VALUES (?, ?)').bind(voter, goal).run();
  return json(await statusFor(env.GOTY_DB, voter));
}
