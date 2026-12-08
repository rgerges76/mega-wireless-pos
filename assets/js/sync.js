/* Mega Wireless POS — cloud sync client (talks to /api/sync, Netlify Function + Blobs) */
(function(){
'use strict';

var API='/api/sync',META='mw_sync',PUSH_LIMIT=1500,POLL_MS=30000,HIDDEN_POLL_MS=120000;
var COLLS={
  inv:{k:'mw_inv',t:'map'},
  cust:{k:'mw_cust',t:'map'},
  cfg:{k:'mw_cfg',t:'map'},
  clk:{k:'mw_clk',t:'map'},
  users:{k:'mw_users',t:'list',id:function(x){return String(x.id);}},
  sales:{k:'mw_sales',t:'list',id:function(x){return String(x.id);},sort:function(a,b){return (Date.parse(a.time)||Number(a.id)||0)-(Date.parse(b.time)||Number(b.id)||0);}},
  repairs:{k:'mw_repairs',t:'list',id:function(x){return String(x.id);},sort:function(a,b){return (Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0);}},
  clog:{k:'mw_clog',t:'list',id:function(x){return String(x.id)+'|'+String(x.time);},sort:function(a,b){return (Date.parse(b.time)||0)-(Date.parse(a.time)||0);}}
};
var COUNTERS={invno:'mw_invno',repno:'mw_repno'};
var busy=false,again=false,timer=null,pushT=null,state='off',lastErr='',lastOk=0;

/* ---------- utils ---------- */
function rd(k,d){try{var v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}}
function wr(k,v){localStorage.setItem(k,JSON.stringify(v));}
function meta(){var m=rd(META,null);return m&&typeof m==='object'?m:null;}
function saveMeta(m){try{wr(META,m);}catch(e){console.error('sync meta save failed',e);}}
function hash(v){var s=JSON.stringify(v==null?null:v),h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(36)+'.'+s.length.toString(36);}
function toMap(name){
  var c=COLLS[name],raw=rd(c.k,c.t==='map'?{}:[]),m={};
  if(c.t==='map'){if(raw&&typeof raw==='object'&&!Array.isArray(raw))m=raw;return m;}
  if(Array.isArray(raw))raw.forEach(function(x){if(x&&typeof x==='object')m[c.id(x)]=x;});
  return m;
}
function writeMap(name,m){
  var c=COLLS[name];
  if(c.t==='map'){wr(c.k,m);return;}
  var old=rd(c.k,[]),seen={},out=[];
  if(Array.isArray(old))old.forEach(function(x){if(!x||typeof x!=='object')return;var id=c.id(x);if(m[id]!==undefined&&!seen[id]){out.push(m[id]);seen[id]=1;}});
  Object.keys(m).forEach(function(id){if(!seen[id])out.push(m[id]);});
  if(c.sort)out.sort(c.sort);
  wr(c.k,out);
  if(name==='repairs'){ // keep the platform mirror identical, otherwise deleted tickets come back
    var db=rd('mw_platform_v1',{});if(!db||typeof db!=='object'||Array.isArray(db))db={};db.repairs=out;wr('mw_platform_v1',db);
  }
}
function genCode(){
  var A='ABCDEFGHJKMNPQRSTUVWXYZ23456789',b=new Uint8Array(12),s='';
  crypto.getRandomValues(b);for(var i=0;i<12;i++){s+=A[b[i]%A.length];if(i===3||i===7)s+='-';}
  return 'MEGA-'+s;
}
function post(key,body){
  return fetch(API,{method:'POST',headers:{'content-type':'application/json','x-sync-key':key},body:JSON.stringify(body),cache:'no-store'})
    .then(function(r){return r.json().catch(function(){return {};}).then(function(j){if(!r.ok){var e=new Error(j.error||('Server error '+r.status));e.status=r.status;throw e;}return j;});});
}

/* ---------- core cycle ---------- */
function computeDelta(m){
  var now=Date.now(),changes={},sent={},n=0;
  Object.keys(COLLS).forEach(function(name){
    if(n>=PUSH_LIMIT)return;
    var cur=toMap(name),H=(m.hashes&&m.hashes[name])||{},ch={},se={};
    Object.keys(cur).forEach(function(id){if(n>=PUSH_LIMIT)return;var hh=hash(cur[id]);if(H[id]!==hh){ch[id]={v:cur[id],t:now};se[id]=hh;n++;}});
    Object.keys(H).forEach(function(id){if(n>=PUSH_LIMIT)return;if(cur[id]===undefined){ch[id]={d:1,t:now};se[id]='D';n++;}});
    if(Object.keys(ch).length){changes[name]=ch;sent[name]=se;}
  });
  var cc={};
  Object.keys(COUNTERS).forEach(function(k){var val=Number(rd(COUNTERS[k],0))||0;if(val>(Number((m.cnt||{})[k])||0))cc[k]={v:val,t:now};});
  if(Object.keys(cc).length)changes.counters=cc;
  return {changes:changes,sent:sent,n:n,full:n>=PUSH_LIMIT};
}
function applyServer(m,changes,sent){
  var touched={};
  Object.keys(changes||{}).forEach(function(name){
    var items=changes[name]||{};
    if(name==='counters'){
      m.cnt=m.cnt||{};
      Object.keys(items).forEach(function(k){
        if(!COUNTERS[k])return;var sv=Number(items[k].v)||0,lv=Number(rd(COUNTERS[k],0))||0;
        if(sv>lv){wr(COUNTERS[k],sv);touched.counters=1;}
        if(sv>(Number(m.cnt[k])||0))m.cnt[k]=sv;
      });
      return;
    }
    if(!COLLS[name])return;
    var cur=toMap(name),H=(m.hashes[name]=m.hashes[name]||{}),se=(sent&&sent[name])||{},dirty=false;
    Object.keys(items).forEach(function(id){
      var it=items[id],localNow=cur[id]!==undefined?hash(cur[id]):'D',expect=se[id]!==undefined?se[id]:(H[id]||'D');
      if(localNow!==expect)return; // edited here while the request was in flight - keep local, push next round
      if(it.d){if(cur[id]!==undefined){delete cur[id];dirty=true;}delete H[id];}
      else{var nh=hash(it.v);if(localNow!==nh){cur[id]=it.v;dirty=true;}H[id]=nh;}
    });
    if(dirty){writeMap(name,cur);touched[name]=1;}
  });
  return Object.keys(touched);
}
function cycle(){
  var m=meta();if(!m||!m.key){setState('off');return Promise.resolve();}
  if(busy){again=true;return Promise.resolve();}
  busy=true;again=false;setState('syncing');
  m.hashes=m.hashes||{};
  var d=computeDelta(m);
  return post(m.key,{since:m.rev||0,changes:d.changes}).then(function(res){
    m=meta()||m;m.hashes=m.hashes||{};
    var touched=applyServer(m,res.changes,d.sent);
    m.rev=res.rev||0;m.lastOk=Date.now();lastOk=m.lastOk;saveMeta(m);
    lastErr='';setState('ok');
    if(touched.length)refreshApp(touched);
    if(res.more||d.full)again=true;
  }).catch(function(e){
    lastErr=e.message||String(e);
    setState(e.status===403?'denied':'offline');
    console.warn('sync failed:',lastErr);
  }).then(function(){
    busy=false;
    if(again){again=false;setTimeout(cycle,250);}
    schedule();
  });
}
function schedule(){clearTimeout(timer);if(!meta())return;timer=setTimeout(function(){if(Date.now()-lastHeal>HEAL_MS&&!document.hidden)heal().then(cycle);else cycle();},document.hidden?HIDDEN_POLL_MS:POLL_MS);}
/* self-heal: every few minutes compare with the server and re-send anything the server lost */
var lastHeal=0,HEAL_MS=5*60*1000;
function heal(){
  var m=meta();if(!m||!m.key||busy)return Promise.resolve();
  lastHeal=Date.now();
  return post(m.key,{action:'digest'}).then(function(res){
    m=meta();if(!m)return;
    if((res.rev||0)!==(m.rev||0))return; // not caught up yet; next cycle will pull first
    var resend=0,missing=0;
    Object.keys(COLLS).forEach(function(name){
      var cur=toMap(name),H=(m.hashes&&m.hashes[name])||{},S=(res.d&&res.d[name])||{};
      Object.keys(H).forEach(function(id){
        if(cur[id]===undefined||hash(cur[id])!==H[id])return; // local edit pending anyway
        if(S[id]===H[id]||S[id]==='D')return;
        delete H[id];resend++; // server lost our version - push it again
      });
      Object.keys(S).forEach(function(id){if(S[id]!=='D'&&H[id]===undefined&&cur[id]===undefined)missing++;});
    });
    if(missing)m.rev=0; // we are missing records the server has - pull everything again (safe, idempotent)
    if(resend||missing){saveMeta(m);console.warn('sync heal: resend',resend,'missing',missing);return cycle();}
  }).catch(function(e){console.warn('sync heal failed',e.message);});
}
window.mwSyncHeal=heal;
window.mwSyncMark=function(){if(!meta())return;clearTimeout(pushT);pushT=setTimeout(cycle,1500);};
window.mwSyncNow=function(){return cycle();};

/* ---------- refresh the running POS after remote changes ---------- */
function refreshApp(colls){
  var has=function(n){return colls.indexOf(n)>-1;},w=window;
  try{
    if(has('inv'))w.inv=rd('mw_inv',{});
    if(has('cust'))w.custom=rd('mw_cust',{});
    if(has('sales'))w.sales=rd('mw_sales',[]);
    if(has('clk'))w.clkSt=rd('mw_clk',{});
    if(has('clog'))w.clkLog=rd('mw_clog',[]);
    if(has('users')){w.users=rd('mw_users',w.users);if(w.curUser){for(var i=0;i<w.users.length;i++)if(w.users[i].id===w.curUser.id)w.curUser=w.users[i];}}
    if(has('cfg')){var s=rd('mw_cfg',{});w.settings=s;if(s.tax)w.TAX=s.tax/100;if(s.ls)w.LS_TH=s.ls;if(s.lsr)w.LS_RULES=s.lsr;if(s.ob)w.OB=s.ob;if(s.email)w.RE=s.email;}
    if(!w.curUser){if(has('users')&&typeof buildUL==='function')buildUL();return;}
    var act=document.activeElement,editing=act&&(act.tagName==='INPUT'||act.tagName==='TEXTAREA'||act.tagName==='SELECT');
    if(has('inv')||has('cust')){if(typeof filterItems==='function'&&!(editing&&act.id==='srch'))filterItems();if(typeof checkLS==='function')checkLS();if(typeof renderInv==='function'&&!(editing&&document.getElementById('tinv').contains(act)))renderInv();}
    if(has('sales')&&typeof renderRpts==='function'&&!editing)renderRpts();
    if((has('clk')||has('clog'))&&typeof renderClock==='function')renderClock();
    if(has('users')&&typeof renderEmpList==='function')renderEmpList();
    var dash=document.getElementById('tdash'),rep=document.getElementById('trep');
    if(dash&&dash.style.display!=='none'&&w.renderDash)renderDash();
    if(rep&&rep.style.display!=='none'&&w.renderRepairs&&!editing)renderRepairs();
    if(has('repairs')){var rc=document.getElementById('repcount');if(rc&&w.renderRepairs){/* count refresh */var n=rd('mw_repairs',[]).filter(function(r){return ['Completed','Paid','Cancelled'].indexOf(r.status)<0;}).length;rc.textContent=n;rc.style.display=n?'':'none';}}
  }catch(e){console.error('sync refresh error',e);}
}

/* ---------- status pill ---------- */
function ago(t){if(!t)return 'never';var s=Math.round((Date.now()-t)/1000);if(s<10)return 'just now';if(s<60)return s+'s ago';if(s<3600)return Math.round(s/60)+'m ago';return new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});}
function setState(s){state=s;paint();}
function paint(){
  var el=document.getElementById('syncst');
  if(!el){var tr=document.querySelector('#app .topbar .tr');if(!tr)return;el=document.createElement('div');el.id='syncst';el.className='syncst';el.onclick=function(){if(meta())cycle();else if(window.curUser&&curUser.role==='admin'){showTab('set');}};tr.insertBefore(el,tr.firstChild);}
  var m=meta(),txt,cls;
  if(!m){txt='Sync off';cls='off';el.style.display=(window.curUser&&curUser.role==='admin')?'':'none';}
  else{el.style.display='';
    if(state==='syncing'){txt='Syncing…';cls='busy';}
    else if(state==='offline'){txt='Offline — retrying';cls='bad';}
    else if(state==='denied'){txt='Sync code rejected';cls='bad';}
    else{txt='Synced';cls='ok';}
  }
  el.className='syncst '+cls;el.textContent=txt;el.title=m?('Last sync: '+ago((m&&m.lastOk)||lastOk)+(lastErr?' · '+lastErr:'')+' · click to sync now'):'Cloud sync is off';
  var card=document.getElementById('synccard');if(card)renderCard();
}
setInterval(paint,15000);

/* ---------- settings card ---------- */
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function renderCard(){
  var grid=document.querySelector('#tset .sgrid');if(!grid)return;
  var card=document.getElementById('synccard');
  if(!card){card=document.createElement('div');card.className='sc';card.id='synccard';grid.insertBefore(card,grid.firstChild);}
  var isA=window.curUser&&curUser.role==='admin';card.style.display=isA?'':'none';if(!isA)return;
  var m=meta(),x='<h3>&#9729;&#65039; Cloud Sync</h3>';
  if(!m){
    x+='<p style="font-size:12px;color:#64748b;line-height:1.5;margin-bottom:12px">Keep sales, inventory, repairs, employees and time clock the same on every computer and phone. Data is stored privately on your Netlify site.</p>'+
      '<button class="bt btb" style="width:100%" onclick="mwSyncStart()">Start sync on this computer</button>'+
      '<div style="font-size:10.5px;color:#94a3b8;margin:5px 0 12px">Do this first, on the main store computer — its data becomes the starting copy.</div>'+
      '<button class="bt bto" style="width:100%" onclick="mwSyncJoin()">Join with a sync code</button>'+
      '<div style="font-size:10.5px;color:#94a3b8;margin-top:5px">For other computers and phones, after the main computer is set up.</div>';
  }else{
    var ok=state==='ok';
    x+='<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><span class="syncst '+(ok?'ok':state==='syncing'?'busy':'bad')+'" style="cursor:default">'+(ok?'Synced':state==='syncing'?'Syncing…':'Not synced')+'</span><span style="font-size:11px;color:#64748b">Last sync '+ago(m.lastOk)+'</span></div>'+
      (lastErr&&!ok?'<div style="font-size:11px;color:#dc2626;margin-bottom:8px">'+esc(lastErr)+'</div>':'')+
      '<label class="fl">Sync code (enter it on other devices)</label>'+
      '<div id="synccode" style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:15px;font-weight:700;letter-spacing:1px;background:#f2f2f7;border:1.5px solid #e5e5ea;border-radius:9px;padding:9px 11px;margin-bottom:8px">'+esc(m.key.slice(0,9))+'••••-••••</div>'+
      '<div style="display:flex;gap:6px;margin-bottom:10px"><button class="bt bto" style="flex:1" onclick="mwSyncShowCode()">Show code</button><button class="bt bto" style="flex:1" onclick="mwSyncCopy()">Copy</button></div>'+
      '<button class="bt btb" style="width:100%" onclick="mwSyncNow()">Sync now</button>'+
      '<button class="bt bto" style="width:100%;margin-top:8px;color:#ff3b30" onclick="mwSyncOff()">Turn off sync on this device</button>';
  }
  card.innerHTML=x;
}
window.mwSyncShowCode=function(){var m=meta(),el=document.getElementById('synccode');if(m&&el)el.textContent=m.key;};
window.mwSyncCopy=function(){var m=meta();if(!m)return;try{navigator.clipboard.writeText(m.key);toast('Sync code copied','ok');}catch(e){prompt('Copy this sync code:',m.key);}};
window.mwSyncOff=function(){
  if(!confirm('Turn off cloud sync on this device? Data on this device stays, but it will stop updating.'))return;
  localStorage.removeItem(META);clearTimeout(timer);setState('off');toast('Sync turned off on this device','ok');
};
window.mwSyncStart=function(){
  if(!confirm('Start cloud sync using THIS computer\'s data as the main copy?\n\nOnly do this on the main store computer, one time.'))return;
  var key=genCode();
  post(key,{action:'setup',create:true}).then(function(res){
    saveMeta({key:key,rev:0,hashes:{},cnt:{},since:new Date().toISOString(),role:'main'});
    toast('Cloud sync started — uploading data','ok');
    renderCard();cycle().then(function(){renderCard();});
    setTimeout(function(){alert('Cloud sync is ON.\n\nYour sync code:\n'+key+'\n\nWrite it down. On the other computer or phone: Settings > Cloud Sync > Join with a sync code.');},300);
  }).catch(function(e){
    if(e.status===403)alert('A cloud store already exists for this site. Use "Join with a sync code" and enter the code from the main computer.');
    else alert('Could not start sync: '+e.message);
  });
};
window.mwSyncJoin=function(){
  var key=prompt('Enter the sync code from the main computer (looks like MEGA-XXXX-XXXX-XXXX):','');
  if(!key)return;key=key.trim().toUpperCase().replace(/\s+/g,'');
  post(key,{action:'setup'}).then(function(res){
    if(res.items>0){
      if(!confirm('Join the store?\n\nThe store has '+res.items+' records. The data on THIS device will be replaced with the store\'s data.\nA backup file of this device downloads first.'))return;
      backupLocal();
      Object.keys(COLLS).forEach(function(n){localStorage.removeItem(COLLS[n].k);});
      var db=rd('mw_platform_v1',null);if(db&&typeof db==='object'){db.repairs=[];wr('mw_platform_v1',db);}
      refreshApp(Object.keys(COLLS));
    }
    saveMeta({key:key,rev:0,hashes:{},cnt:{},since:new Date().toISOString(),role:'member'});
    toast('Joined — downloading store data…','ok');
    cycle().then(function(){
      refreshApp(Object.keys(COLLS).concat(['counters']));renderCard();
      toast('This device is now synced','ok');
    });
  }).catch(function(e){
    if(e.status===404)alert('No store is set up yet. On the main computer: Settings > Cloud Sync > Start sync on this computer.');
    else if(e.status===403)alert('That sync code is not correct. Check it and try again.');
    else alert('Could not join: '+e.message);
  });
};
function backupLocal(){
  try{
    var data={kind:'mega-wireless-device-backup',exported:new Date().toISOString(),keys:{}};
    for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf('mw_')===0&&k!==META)data.keys[k]=localStorage.getItem(k);}
    var b=new Blob([JSON.stringify(data)],{type:'application/json'}),a=document.createElement('a');
    a.href=URL.createObjectURL(b);a.download='mega-wireless-device-backup-before-sync-'+new Date().toISOString().slice(0,10)+'.json';a.click();
  }catch(e){console.error('backup before join failed',e);}
}

/* ---------- start ---------- */
document.addEventListener('visibilitychange',function(){if(!document.hidden&&meta())cycle();});
window.addEventListener('online',function(){if(meta())cycle();});
window.addEventListener('storage',function(e){if(e.key&&e.key.indexOf('mw_')===0&&e.key!==META)window.mwSyncMark();}); // repair.html / admin.html in another tab
window.mwSyncUI=function(){paint();renderCard();};
function boot(){paint();if(meta())setTimeout(cycle,800);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
