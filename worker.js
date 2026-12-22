// Serves the quiz page and keeps one encrypted progress record.
import { DurableObject } from 'cloudflare:workers';

export class Store extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS progress (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL)');
  }
  read() {
    return this.ctx.storage.sql.exec('SELECT data FROM progress').toArray()[0]?.data ?? null;
  }
  write(data) {
    this.ctx.storage.sql.exec('INSERT INTO progress VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data', data);
  }
}

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const sha256 = async (text) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]
    .map((b) => b.toString(16).padStart(2, '0')).join('');

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (request.method !== 'POST') return reply({ error: 'method' }, 405);
    if (Number(request.headers.get('Content-Length') ?? Infinity) > 1_000_000) return reply({ error: 'size' }, 413);
    let body;
    try { body = await request.json(); } catch { return reply({ error: 'json' }, 400); }
    if (typeof body?.id !== 'string' || (await sha256(body.id)) !== env.PROGRESS_ID_HASH) return reply({ error: 'id' }, 403);
    const store = env.STORE.get(env.STORE.idFromName('progress'));
    if (pathname === '/api/get') return reply({ data: await store.read() });
    if (pathname === '/api/put' && typeof body.data === 'string') {
      await store.write(body.data);
      return reply({ data: null });
    }
    return reply({ error: 'path' }, 404);
  },
};
