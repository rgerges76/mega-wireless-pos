// Pure merge logic for Mega Wireless POS cloud sync (no I/O, unit-testable).
// State: { rev, c: { coll: { id: { v, d, t, r } } } }
//   v = value, d = 1 if deleted, t = client edit time (ms), r = server rev when stored.
// Collection "counters" keeps the max numeric value (invoice / ticket numbers).

export function emptyState(){ return { rev: 0, c: {} }; }

const MAX_ITEMS_PER_REQ = 20000;

export function applyChanges(state, changes){
  if(!state || typeof state !== 'object') state = emptyState();
  if(!state.c) state.c = {};
  const rejected = {};
  let n = 0, touched = false;
  const nextRev = (state.rev || 0) + 1;
  for(const coll of Object.keys(changes || {})){
    if(!/^[a-z]{2,20}$/.test(coll)) continue;
    const items = changes[coll] || {};
    const store = state.c[coll] || (state.c[coll] = {});
    for(const id of Object.keys(items)){
      if(++n > MAX_ITEMS_PER_REQ) break;
      const inc = items[id] || {};
      const t = Number(inc.t) || 0;
      const ex = store[id];
      if(coll === 'counters'){
        const val = Number(inc.v) || 0;
        if(!ex || val > (Number(ex.v) || 0)){ store[id] = { v: val, t, r: nextRev }; touched = true; }
        else if(val < (Number(ex.v) || 0)){ (rejected[coll] || (rejected[coll] = {}))[id] = ex; }
        continue;
      }
      if(!ex || t >= (Number(ex.t) || 0)){
        store[id] = inc.d ? { d: 1, t, r: nextRev } : { v: inc.v, t, r: nextRev };
        touched = true;
      } else {
        (rejected[coll] || (rejected[coll] = {}))[id] = ex;
      }
    }
  }
  if(touched) state.rev = nextRev;
  return { state, rejected, touched };
}

export function changesSince(state, since, rejected, limit){
  since = Number(since) || 0; limit = Number(limit) || 4000;
  const c = (state && state.c) || {};
  const list = [];
  for(const coll of Object.keys(c)){
    for(const id of Object.keys(c[coll])){
      const it = c[coll][id];
      if((it.r || 0) > since) list.push([it.r || 0, coll, id, it]);
    }
  }
  list.sort((a, b) => a[0] - b[0]);
  const out = {};
  let rev = (state && state.rev) || 0, more = false, n = 0;
  for(let i = 0; i < list.length; i++){
    const [r, coll, id, it] = list[i];
    if(n >= limit && r !== list[i - 1][0]){ more = true; rev = list[i - 1][0]; break; }
    (out[coll] || (out[coll] = {}))[id] = it.d ? { d: 1, t: it.t } : { v: it.v, t: it.t };
    n++;
  }
  for(const coll of Object.keys(rejected || {})){
    for(const id of Object.keys(rejected[coll])){
      const it = rejected[coll][id];
      (out[coll] || (out[coll] = {}))[id] = it.d ? { d: 1, t: it.t } : { v: it.v, t: it.t };
    }
  }
  return { changes: out, rev, more };
}

export function countItems(state){
  let n = 0; const c = (state && state.c) || {};
  for(const coll of Object.keys(c)) for(const id of Object.keys(c[coll])) if(!c[coll][id].d) n++;
  return n;
}

// Same hash as the browser client (FNV-1a over JSON + length) so devices can verify what the server holds.
export function hashValue(v){
  const s = JSON.stringify(v == null ? null : v); let h = 2166136261;
  for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36) + '.' + s.length.toString(36);
}
export function digest(state){
  const out = {}; const c = (state && state.c) || {};
  for(const coll of Object.keys(c)){
    if(coll === 'counters') continue;
    const o = out[coll] = {};
    for(const id of Object.keys(c[coll])){ const it = c[coll][id]; o[id] = it.d ? 'D' : hashValue(it.v); }
  }
  return { rev: (state && state.rev) || 0, d: out };
}
