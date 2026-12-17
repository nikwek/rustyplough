// Private Goal of the Year tally: /2026goty-results?key=<key>
// Only the key's SHA-256 hash is stored here, so the repo does not reveal the link.
import config from '../hugo-site/data/goty2026.json';
import { ensureTable } from './api/2026goty.js';

const KEY_HASH = '9ffc2f5ba0dece99c56d8e4dde457694e734cbf921538e5f95daee9a78da6eeb';

async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function onRequestGet({ request, env }) {
  const headers = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex',
  };
  const key = new URL(request.url).searchParams.get('key') || '';
  if ((await sha256(key)) !== KEY_HASH) return new Response('Not found', { status: 404, headers });

  await ensureTable(env.GOTY_DB);
  const { results } = await env.GOTY_DB.prepare('SELECT goal, COUNT(*) AS n FROM votes_2026 GROUP BY goal').all();
  const counts = Object.fromEntries(results.map((r) => [r.goal, r.n]));
  const goals = config.goals.map((g) => ({ ...g, n: counts[g.id] || 0 })).sort((a, b) => b.n - a.n);
  const total = goals.reduce((sum, g) => sum + g.n, 0);
  const rows = goals
    .map(({ title, n }) => {
      const pct = total ? Math.round((n / total) * 100) : 0;
      return `<div class="row"><div class="label"><strong>${title}</strong><span>${n} ${n === 1 ? 'vote' : 'votes'} (${pct}%)</span></div><div class="bar"><span style="width:${pct}%"></span></div></div>`;
    })
    .join('');

  // Deliberately standalone: the site template loads analytics, which would log the private link.
  return new Response(
    `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="20">
<title>Goal of the Year 2026: results</title>
<style>
  body { margin: 0; background: #000; color: #fff; font-family: system-ui, sans-serif; }
  main { max-width: 700px; margin: 0 auto; padding: 2rem 1rem; }
  h1 { color: #FFCC08; }
  .row { margin: 1.25rem 0; }
  .label { display: flex; justify-content: space-between; gap: 1rem; margin-bottom: 0.3rem; }
  .bar { height: 20px; background: #3d3d3d; border-radius: 4px; overflow: hidden; }
  .bar span { display: block; height: 100%; background: #FFCC08; }
</style>
</head>
<body><main>
<h1>Goal of the Year 2026</h1>
<p>${total} ${total === 1 ? 'vote' : 'votes'} so far. Private page, updates every 20 seconds.</p>
${rows}
</main></body>
</html>`,
    { headers }
  );
}
