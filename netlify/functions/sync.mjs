// Mega Wireless POS cloud sync endpoint: POST /api/sync
import { getStore } from '@netlify/blobs';
import { emptyState, applyChanges, changesSince, countItems, digest } from '../sync-logic.mjs';

const STATE_KEY = 'state-v1', AUTH_KEY = 'auth-v1';

async function sha256(s){
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s)));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function json(body, status = 200){
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}

export default async (req) => {
  if(req.method !== 'POST') return json({ error: 'POST only' }, 405);
  let body;
  try { body = await req.json(); } catch { return json({ error: 'Bad JSON' }, 400); }
  const key = String(req.headers.get('x-sync-key') || '').trim();
  if(key.length < 12) return json({ error: 'Missing or short sync key' }, 401);

  const isTest = body.ns === 'selftest';
  const store = globalThis.__mwTestStore || getStore({ name: isTest ? 'mw-pos-sync-selftest' : 'mw-pos-sync', consistency: 'strong' });
  if(isTest && body.action === 'diag'){
    const a = await store.setJSON('diag', { n: 1 });
    const g = await store.getWithMetadata('diag', { type: 'json' });
    const b = await store.setJSON('diag', { n: 2 }, { onlyIfMatch: g && g.etag });
    const c = await store.setJSON('diag', { n: 3 }, { onlyIfMatch: g && g.etag });
    const m = await store.getMetadata ? await store.getMetadata('diag') : null;
    return json({ a, getEtag: g && g.etag, b, c, m });
  }
  if(isTest && body.action === 'reset'){ await store.delete(AUTH_KEY); await store.delete(STATE_KEY); return json({ ok: true, reset: true }); }
  const hash = await sha256('mw-pos|' + key);
  const auth = await store.get(AUTH_KEY, { type: 'json' });

  if(body.action === 'setup'){
    if(!auth){
      if(!body.create) return json({ error: 'No store is set up yet. Start sync on the main computer first.' }, 404);
      await store.setJSON(AUTH_KEY, { hash, createdAt: new Date().toISOString() });
      return json({ ok: true, created: true, rev: 0, items: 0 });
    }
    if(auth.hash !== hash) return json({ error: 'Wrong sync code' }, 403);
    const st = (await store.get(STATE_KEY, { type: 'json' })) || emptyState();
    return json({ ok: true, created: false, rev: st.rev, items: countItems(st) });
  }

  if(!auth || auth.hash !== hash) return json({ error: 'Wrong sync code' }, 403);

  if(body.action === 'digest'){
    const st = (await store.get(STATE_KEY, { type: 'json' })) || emptyState();
    return json({ ok: true, ...digest(st) });
  }

  const since = Number(body.since) || 0;
  const changes = body.changes && typeof body.changes === 'object' ? body.changes : {};
  const hasChanges = Object.keys(changes).some(c => Object.keys(changes[c] || {}).length);

  const dbg = [];
  for(let attempt = 0; attempt < 6; attempt++){
    const got = await store.getWithMetadata(STATE_KEY, { type: 'json' });
    const state = (got && got.data) || emptyState();
    if(!hasChanges){
      return json({ ok: true, ...changesSince(state, since) });
    }
    const { rejected, touched } = applyChanges(state, changes);
    if(touched){
      const opts = got ? (got.etag ? { onlyIfMatch: got.etag } : {}) : { onlyIfNew: true };
      const res = await store.setJSON(STATE_KEY, state, opts);
      if(isTest) dbg.push({ attempt, exists: !!got, etag: !!(got && got.etag), opt: Object.keys(opts)[0] || 'none', modified: res && res.modified });
      if(res && res.modified === false){ await new Promise(r => setTimeout(r, 80 + Math.random() * 200)); continue; }
    }
    return json({ ok: true, ...changesSince(state, since, rejected), ...(isTest ? { dbg } : {}) });
  }
  return json({ error: 'Busy, try again' }, 409);
};

export const config = { path: '/api/sync' };
