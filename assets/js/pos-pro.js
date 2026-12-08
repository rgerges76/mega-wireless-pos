/* Mega Wireless POS — Dashboard & Repair Orders (loaded by index.html, uses its globals) */
(function(){
'use strict';

var DBKEY='mw_platform_v1',RKEY='mw_repairs',WARRANTY_DAYS=30;
var STATUSES=[
  {k:'Received',cls:'st-received'},
  {k:'Diagnosing',cls:'st-diag'},
  {k:'Waiting Approval',cls:'st-appr'},
  {k:'Waiting for Parts',cls:'st-parts'},
  {k:'In Progress',cls:'st-prog'},
  {k:'Ready for Pickup',cls:'st-ready'},
  {k:'Completed',cls:'st-done',label:'Delivered'},
  {k:'Cancelled',cls:'st-cancel'}
];
var OPEN_ST=['Received','Diagnosing','Waiting Approval','Waiting for Parts','In Progress','Ready for Pickup'];
var CHECKS=['Powers on','Screen cracked','Back glass cracked','Water damage','Face ID / Touch ID works','Cameras work','Charging port works','Buttons work','SIM tray present','Passcode provided'];
var repFilter='open',repQuery='',editId=null,openId=null;

/* ---------- helpers ---------- */
function $(id){return document.getElementById(id);}
function h(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function money(n){n=Number(n)||0;return '$'+n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});}
function money0(n){n=Number(n)||0;return '$'+n.toLocaleString('en-US',{maximumFractionDigits:0});}
function jget(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}}
function jset(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){toast('Storage full - make a backup','err');}if(window.mwSyncMark)mwSyncMark();}
function dkey(d){var x=new Date(d);return x.getFullYear()+'-'+(x.getMonth()+1)+'-'+x.getDate();}
function fdate(d){if(!d)return '';var x=new Date(d);return x.toLocaleDateString('en-US',{month:'short',day:'numeric'});}
function fdt(d){if(!d)return '';var x=new Date(d);return x.toLocaleDateString('en-US',{month:'short',day:'numeric'})+' '+x.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});}
function who(){return (window.curUser&&curUser.name)||'Staff';}
function canMoney(){return !!(window.curUser&&(curUser.role==='admin'||(curUser.p&&curUser.p.rpt)));}
function isAdmin(){return !!(window.curUser&&curUser.role==='admin');}
function stInfo(k){if(k==='Paid')k='Completed';for(var i=0;i<STATUSES.length;i++)if(STATUSES[i].k===k)return STATUSES[i];return STATUSES[0];}
function pill(k){var s=stInfo(k);return '<span class="st '+s.cls+'">'+h(s.label||s.k)+'</span>';}
function isOpen(r){return OPEN_ST.indexOf(r.status==='Paid'?'Completed':r.status)>-1;}
function ico(name){
  var P={
    dash:'<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    cart:'<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3.5h3l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.1l1.7-6.8H6.6"/>',
    wrench:'<path d="M14.7 6.3a4 4 0 0 0 5.2 5.2l-8.6 8.6a2.1 2.1 0 0 1-3-3l8.6-8.6"/><path d="M14.7 6.3 17 4l3 3-2.3 2.3"/>',
    box:'<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    chart:'<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z"/>',
    dollar:'<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    check:'<path d="M20 6 9 17l-5-5"/>',
    shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
    alert:'<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    print:'<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    msg:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/>',
    dl:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    edit:'<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    out:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'
  };
  return '<svg viewBox="0 0 24 24">'+(P[name]||'')+'</svg>';
}

/* ---------- repair storage (shared with repair.html / admin.html) ---------- */
function loadDB(){var db=jget(DBKEY,{});if(!db||typeof db!=='object'||Array.isArray(db))db={};if(!Array.isArray(db.repairs))db.repairs=[];return db;}
function merge(a,b){
  var out=[],map={};
  [].concat(a||[],b||[]).forEach(function(r){
    if(!r||!r.id)return;var id=String(r.id);
    if(!map[id]){map[id]=JSON.parse(JSON.stringify(r));out.push(map[id]);return;}
    var o=Date.parse(map[id].updatedAt||map[id].createdAt||0)||0,n=Date.parse(r.updatedAt||r.createdAt||0)||0;
    if(n>=o){var keep=map[id];Object.keys(r).forEach(function(k){keep[k]=r[k];});}
  });
  return out;
}
function nextNo(){var n=(Number(jget('mw_repno',1000))||1000)+1;jset('mw_repno',n);return 'RP-'+n;}
function norm(r){
  if(!Array.isArray(r.payments)){
    r.payments=[];
    if(Number(r.deposit)>0)r.payments.push({amt:Number(r.deposit),method:'prior',at:r.createdAt||new Date().toISOString(),by:'',note:'Deposit (recorded before upgrade)'});
  }
  if(!Array.isArray(r.history))r.history=[{status:r.status||'Received',at:r.createdAt||new Date().toISOString(),by:''}];
  if(r.status==='Paid')r.status='Completed';
  if(!r.status)r.status='Received';
  recalc(r);
  return r;
}
function recalc(r){
  var paid=0;(r.payments||[]).forEach(function(p){paid+=Number(p.amt)||0;});
  r.total=Number(r.total)||0;r.deposit=Math.round(paid*100)/100;
  r.balance=Math.max(0,Math.round((r.total-paid)*100)/100);
}
function loadRepairs(){
  var db=loadDB(),legacy=jget(RKEY,[]),list=merge(db.repairs,Array.isArray(legacy)?legacy:[]),changed=false;
  list.sort(function(a,b){return (Date.parse(a.createdAt)||0)-(Date.parse(b.createdAt)||0);});
  list.forEach(function(r){if(!r.no){r.no=nextNo();changed=true;}norm(r);});
  list.sort(function(a,b){return (Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0);});
  if(changed)saveRepairs(list);
  return list;
}
function saveRepairs(list){var db=loadDB();db.repairs=list;jset(DBKEY,db);jset(RKEY,list);}
function findR(list,id){for(var i=0;i<list.length;i++)if(String(list[i].id)===String(id))return list[i];return null;}
function setStatus(r,st,note){
  if(r.status===st)return;
  r.status=st;r.updatedAt=new Date().toISOString();
  r.history.push({status:st,at:r.updatedAt,by:who(),note:note||''});
  if(st==='Completed'){r.deliveredAt=r.updatedAt;var w=new Date();w.setDate(w.getDate()+WARRANTY_DAYS);r.warrantyUntil=w.toISOString();}
}

/* ---------- shell ---------- */
var TITLES={dash:'Dashboard',pos:'Sell',rep:'Repair Orders',inv:'Inventory',clock:'Time Clock',rpts:'Reports',set:'Settings'};
window.proTitle=function(t){var el=$('ptitle');if(el)el.textContent=TITLES[t]||'';};
window.proStart=function(){
  var u=window.curUser;if(!u)return;
  var av=$('sfav');if(av){av.style.background=u.color||'#007aff';av.textContent=(u.name||'?').charAt(0);}
  if($('sfname'))$('sfname').textContent=u.name;
  if($('sfrole'))$('sfrole').textContent=u.role==='admin'?'Administrator':'Employee';
  loadRepairs();updCount();
  showTab('dash');
  if(window.mwSyncUI)mwSyncUI();
};
function updCount(){
  var n=loadRepairs().filter(function(r){return isOpen(r);}).length,el=$('repcount');
  if(el){el.textContent=n;el.style.display=n?'':'none';}
}
function ensureIcons(){
  var map={'tb-dash':'dash','tb-pos':'cart','tb-rep':'wrench','tb-inv':'box','tb-rpts':'chart','tb-clock':'clock','tb-set':'gear'};
  Object.keys(map).forEach(function(id){var el=$(id);if(el&&!el.querySelector('svg'))el.insertAdjacentHTML('afterbegin',ico(map[id]));});
}

/* ---------- dashboard ---------- */
function liveSales(list){return (list||[]).filter(function(s){return !s.voided&&!s.refunded;});}
window.renderDash=function(){
  var el=$('tdash');if(!el)return;
  var u=window.curUser||{},mon=canMoney(),now=new Date(),tk=dkey(now);
  var all=window.sales||[],today=liveSales(all).filter(function(s){return dkey(s.time)===tk;});
  var tot=0,cash=0,card=0,zel=0;
  today.forEach(function(s){tot+=s.grand;if(s.pay==='cash')cash+=s.grand;else if(s.pay==='card')card+=s.grand;else zel+=s.grand;});
  var reps=loadRepairs(),active=reps.filter(isOpen),ready=reps.filter(function(r){return r.status==='Ready for Pickup';});
  var soon=new Date();soon.setDate(soon.getDate()+7);
  var warr=reps.filter(function(r){return r.status==='Completed'&&r.warrantyUntil&&new Date(r.warrantyUntil)>=now&&new Date(r.warrantyUntil)<=soon;});
  var due=0;active.forEach(function(r){due+=r.balance;});
  var lowN=(typeof getLSItems==='function')?getLSItems().length:0;
  var hr=now.getHours(),greet=hr<12?'Good morning':hr<17?'Good afternoon':'Good evening';

  var x='<div class="phead"><div><h2>'+greet+', '+h((u.name||'').split(' ')[0])+'</h2><p>'+h(now.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'}))+' · Mega Wireless, Nashville</p></div></div>';
  x+='<div class="qact">'+
    qa('cart','New Sale','Scan or pick items',"showTab('pos')")+
    qa('wrench','New Repair','Check in a device','proNewRepair()')+
    qa('search','Find Ticket','Name, phone or IMEI',"showTab('rep');setTimeout(function(){var i=document.getElementById('repq');if(i)i.focus();},50)")+
    (mon?qa('chart','Reports','Sales & profit',"showTab('rpts')"):qa('clock','Time Clock','Clock in / out',"showTab('clock')"))+
  '</div>';
  x+='<div class="dgrid">';
  if(mon){
    x+='<div class="pcard kpi hero"><div class="kl">Today\'s Payments<span class="kic">'+ico('dollar')+'</span></div><div class="kv">'+money(tot)+'</div>'+
       '<div class="hsplit"><span>Cash <b>'+money0(cash)+'</b></span><span>Card <b>'+money0(card)+'</b></span><span>Zelle <b>'+money0(zel)+'</b></span></div><div class="ks">'+today.length+' transaction'+(today.length===1?'':'s')+' today</div></div>';
  }else{
    x+='<div class="pcard kpi hero"><div class="kl">Today<span class="kic">'+ico('cart')+'</span></div><div class="kv">'+today.length+'</div><div class="ks">sales completed today</div></div>';
  }
  x+=kpi('wrench','#eff6ff','#1d4ed8','Active Repairs',active.length,mon&&due>0?(money(due)+' still owed'):'in the shop now',"proRepFilter('open')");
  x+=kpi('check','#ecfdf5','#047857','Ready for Pickup',ready.length,ready.length?'text the customers':'nothing waiting',"proRepFilter('Ready for Pickup')");
  x+=warr.length||!lowN?kpi('shield','#fff7ed','#c2410c','Warranties Ending',warr.length,'within 7 days',"proRepFilter('warranty')")
                      :kpi('alert','#fef2f2','#dc2626','Low Stock',lowN,'items to reorder','showLS()');
  x+='</div>';

  x+='<div class="drow"><div class="pcard sect"><h3>Latest Repair Orders<a onclick="showTab(\'rep\')">View all</a></h3>';
  var rec=reps.slice().sort(function(a,b){return (Date.parse(b.updatedAt||b.createdAt)||0)-(Date.parse(a.updatedAt||a.createdAt)||0);}).slice(0,6);
  if(!rec.length)x+='<div class="dempty">No repair orders yet. Click <b>New Repair</b> to check in the first device.</div>';
  rec.forEach(function(r){
    x+='<div class="lrow" onclick="proOpenRepair(\''+h(r.id)+'\')"><div class="lno">'+h(r.no)+'</div><div class="lmain"><div class="lt">'+h(r.customer)+' · '+h(r.device)+'</div><div class="ls">'+h(r.issue||'')+'</div></div>'+pill(r.status)+(mon?'<div class="lamt" style="min-width:70px;text-align:right">'+money(r.total)+'</div>':'')+'</div>';
  });
  x+='</div>';
  if(mon){
    x+='<div class="pcard sect"><h3>Last 7 Days<a onclick="showTab(\'rpts\')">Reports</a></h3>'+bars(all)+'</div>';
  }else{
    x+='<div class="pcard sect"><h3>Ready for Pickup</h3>';
    if(!ready.length)x+='<div class="dempty">Nothing waiting for pickup.</div>';
    ready.slice(0,6).forEach(function(r){x+='<div class="lrow" onclick="proOpenRepair(\''+h(r.id)+'\')"><div class="lno">'+h(r.no)+'</div><div class="lmain"><div class="lt">'+h(r.customer)+'</div><div class="ls">'+h(r.device)+'</div></div></div>';});
    x+='</div>';
  }
  x+='</div>';
  if(mon){
    x+='<div class="pcard sect"><h3>Recent Sales<a onclick="proReceipts()">All receipts</a></h3>';
    var rs=all.slice(-6).reverse();
    if(!rs.length)x+='<div class="dempty">No sales yet.</div>';
    rs.forEach(function(s){
      var names=(s.items||[]).map(function(i){return i.n;}).join(', ');
      x+='<div class="lrow" onclick="reprint('+s.id+')"><div class="lno">'+h(s.inv||'')+'</div><div class="lmain"><div class="lt">'+h(names)+'</div><div class="ls">'+fdt(s.time)+' · '+h(s.cashier||'')+(s.cust&&s.cust.name?' · '+h(s.cust.name):'')+'</div></div>'+
        (s.voided||s.refunded?'<span class="st st-cancel">'+(s.voided?'Void':'Refunded')+'</span>':'<span class="st st-received">'+h((s.pay||'').toUpperCase())+'</span>')+'<div class="lamt" style="min-width:76px;text-align:right">'+money(s.grand)+'</div></div>';
    });
    x+='</div>';
  }
  el.innerHTML=x;
};
function qa(i,t,s,fn){return '<div class="pcard qa" onclick="'+fn+'"><span class="kic">'+ico(i)+'</span><div><b>'+t+'</b><small>'+s+'</small></div></div>';}
function kpi(i,bg,fg,label,val,sub,fn){return '<div class="pcard kpi click" onclick="'+fn+'"><div class="kl">'+label+'<span class="kic" style="background:'+bg+';color:'+fg+'">'+ico(i)+'</span></div><div class="kv">'+val+'</div><div class="ks">'+h(sub)+'</div></div>';}
function bars(all){
  var days=[],max=0,i;
  for(i=6;i>=0;i--){var d=new Date();d.setDate(d.getDate()-i);days.push({k:dkey(d),l:d.toLocaleDateString('en-US',{weekday:'short'}),v:0,today:i===0});}
  liveSales(all).forEach(function(s){var k=dkey(s.time);for(var j=0;j<days.length;j++)if(days[j].k===k)days[j].v+=s.grand;});
  days.forEach(function(d){if(d.v>max)max=d.v;});
  var x='<div class="bars">';
  days.forEach(function(d){var pct=max?Math.max(3,Math.round(d.v/max*100)):3;x+='<div class="bar'+(d.today?' today':'')+'"><em>'+(d.v?money0(d.v):'')+'</em><i style="height:'+pct+'%"></i><span>'+d.l+'</span></div>';});
  return x+'</div>';
}

/* ---------- repair list ---------- */
window.proRepFilter=function(f){repFilter=f;showTab('rep');};
window.renderRepairs=function(){
  var el=$('trep');if(!el)return;
  var reps=loadRepairs(),mon=canMoney(),now=new Date(),soon=new Date();soon.setDate(soon.getDate()+7);
  function inWarr(r){return r.status==='Completed'&&r.warrantyUntil&&new Date(r.warrantyUntil)>=now&&new Date(r.warrantyUntil)<=soon;}
  var counts={open:0,all:reps.length,warranty:0};
  STATUSES.forEach(function(s){counts[s.k]=0;});
  reps.forEach(function(r){counts[r.status]=(counts[r.status]||0)+1;if(isOpen(r))counts.open++;if(inWarr(r))counts.warranty++;});
  var q=repQuery.toLowerCase().trim();
  var rows=reps.filter(function(r){
    if(repFilter==='open'&&!isOpen(r))return false;
    if(repFilter==='warranty'&&!inWarr(r))return false;
    if(repFilter!=='open'&&repFilter!=='all'&&repFilter!=='warranty'&&r.status!==repFilter)return false;
    if(!q)return true;
    return [r.no,r.id,r.customer,r.phone,String(r.phone||'').replace(/\D/g,''),r.device,r.imei,r.issue,r.technician].join(' ').toLowerCase().indexOf(q)>-1;
  });
  var x='<div class="phead"><div><h2>Repair Orders</h2><p>Every device gets a numbered ticket, a status, and a clear balance.</p></div><div class="pbtns">'+
    (mon?'<button class="pbtn" onclick="proExportRepairs()">'+ico('dl')+'Export CSV</button>':'')+
    '<button class="pbtn pri" onclick="proNewRepair()">'+ico('plus')+'New Repair</button></div></div>';
  x+='<div class="rtools"><div class="rsearch">'+ico('search')+'<input id="repq" placeholder="Search ticket #, customer, phone, IMEI, device..." value="'+h(repQuery)+'" oninput="proRepSearch(this.value)"></div></div>';
  x+='<div class="chips">'+chip('open','Open',counts.open)+chip('all','All',counts.all);
  STATUSES.forEach(function(s){if(counts[s.k])x+=chip(s.k,s.label||s.k,counts[s.k]);});
  if(counts.warranty)x+=chip('warranty','Warranty ending',counts.warranty);
  x+='</div>';
  x+='<div class="pcard rtw"><table class="rtab"><thead><tr><th>Ticket</th><th>Customer</th><th>Device</th><th>Status</th>'+(mon?'<th class="num">Total</th><th class="num">Paid</th>':'')+'<th class="num">Balance</th><th>Date</th></tr></thead><tbody>';
  if(!rows.length)x+='<tr><td colspan="8"><div class="dempty">'+(reps.length?'No tickets match.':'No repair orders yet. Click <b>New Repair</b> to check in the first device.')+'</div></td></tr>';
  rows.slice(0,300).forEach(function(r){
    x+='<tr onclick="proOpenRepair(\''+h(r.id)+'\')"><td><b style="font-family:ui-monospace,Menlo,Consolas,monospace">'+h(r.no)+'</b></td>'+
      '<td><b>'+h(r.customer)+'</b><div class="sub2">'+h(r.phone||'')+'</div></td>'+
      '<td>'+h(r.device)+'<div class="sub2">'+h(r.issue||'')+'</div></td>'+
      '<td>'+pill(r.status)+'</td>'+
      (mon?'<td class="num">'+money(r.total)+'</td><td class="num">'+money(r.deposit)+'</td>':'')+
      '<td class="num '+(r.balance>0&&r.status!=='Cancelled'?'due':'zero')+'">'+money(r.status==='Cancelled'?0:r.balance)+'</td>'+
      '<td style="white-space:nowrap;color:#64748b">'+fdate(r.createdAt)+'</td></tr>';
  });
  x+='</tbody></table></div>';
  el.innerHTML=x;
  updCount();
};
function chip(k,l,n){return '<button class="chip'+(repFilter===k?' on':'')+'" onclick="proRepChip(\''+h(k)+'\')">'+h(l)+' <b>'+n+'</b></button>';}
window.proRepChip=function(k){repFilter=k;renderRepairs();};
var sT;
window.proRepSearch=function(v){repQuery=v;clearTimeout(sT);sT=setTimeout(function(){renderRepairs();var i=$('repq');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}},180);};
window.proExportRepairs=function(){
  var reps=loadRepairs(),cols=['Ticket','Created','Customer','Phone','Device','IMEI/Serial','Issue','Technician','Status','Total','Paid','Balance','Delivered','Warranty Until'];
  var lines=[cols.join(',')];
  reps.forEach(function(r){
    lines.push([r.no,r.createdAt,r.customer,r.phone,r.device,r.imei,r.issue,r.technician,(stInfo(r.status).label||r.status),r.total,r.deposit,r.balance,r.deliveredAt||'',r.warrantyUntil||'']
      .map(function(v){v=String(v==null?'':v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}).join(','));
  });
  var b=new Blob([lines.join('\n')],{type:'text/csv'}),a=document.createElement('a');
  a.href=URL.createObjectURL(b);a.download='mega-repairs-'+new Date().toISOString().slice(0,10)+'.csv';a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);},2000);
};

/* ---------- new / edit form ---------- */
function field(id,label,val,type,attrs,full){
  return '<div class="pf'+(full?' full':'')+'"><label for="'+id+'">'+label+'</label><input id="'+id+'" type="'+(type||'text')+'" value="'+h(val==null?'':val)+'" '+(attrs||'')+'></div>';
}
window.proNewRepair=function(){editId=null;formModal(null);};
window.proEditRepair=function(id){editId=id;closeOv('ov-repd');formModal(findR(loadRepairs(),id));};
function formModal(r){
  r=r||{};var chk=r.checks||[],first=!r.id;
  var x='<div class="pmh"><h3>'+(first?'New Repair Order':'Edit '+h(r.no))+'</h3><button class="x" onclick="closeOv(\'ov-rep\')">&#10005;</button></div><div class="pmb"><div class="fgrid">';
  x+='<div class="fsec">Customer</div>'+field('rf-name','Customer name *',r.customer,'text','autocomplete="off"')+field('rf-phone','Phone *',r.phone,'tel','autocomplete="off" placeholder="615-000-0000"');
  x+='<div class="fsec">Device</div>'+field('rf-dev','Device *',r.device,'text','placeholder="iPhone 13 Pro Max, Galaxy S22..." list="rf-devs"')+field('rf-imei','IMEI / Serial',r.imei,'text','autocomplete="off"');
  x+=field('rf-pass','Passcode (optional)',r.passcode,'text','autocomplete="off"')+field('rf-tech','Technician',r.technician||'','text');
  x+='<div class="pf full"><label for="rf-issue">Problem / repair requested *</label><textarea id="rf-issue" placeholder="Screen replacement, not charging, battery...">'+h(r.issue||'')+'</textarea></div>';
  x+='<div class="pf full"><label>Condition at check-in</label><div class="checks">';
  CHECKS.forEach(function(c,i){x+='<label><input type="checkbox" id="rf-c'+i+'"'+(chk.indexOf(c)>-1?' checked':'')+'>'+h(c)+'</label>';});
  x+='</div></div>';
  x+='<div class="pf full"><label for="rf-notes">Notes (scratches, missing parts, customer requests)</label><textarea id="rf-notes" style="min-height:48px">'+h(r.notes||'')+'</textarea></div>';
  x+='<div class="fsec">Price</div>'+field('rf-total','Repair price ($, before tax)',r.total||'','number','min="0" step="0.01" inputmode="decimal"')+field('rf-parts','Parts cost ($, internal)',r.partsCost||'','number','min="0" step="0.01" inputmode="decimal"');
  if(first)x+=field('rf-dep','Deposit now ($, optional)','','number','min="0" step="0.01" inputmode="decimal"',false)+'<div class="pf" style="align-self:end;font-size:11px;color:#64748b;padding-bottom:10px">The deposit goes to the Sell screen so it prints on a receipt and shows in Reports.</div>';
  x+='</div><datalist id="rf-devs">'+['iPhone 16 Pro Max','iPhone 16 Pro','iPhone 16','iPhone 15 Pro Max','iPhone 15 Pro','iPhone 15','iPhone 14 Pro Max','iPhone 14 Pro','iPhone 14','iPhone 13 Pro Max','iPhone 13 Pro','iPhone 13','iPhone 12','iPhone 11','Galaxy S24 Ultra','Galaxy S23 Ultra','Galaxy S22 Ultra','Galaxy A15','iPad 9th Gen','iPad 10th Gen'].map(function(d){return '<option value="'+d+'">';}).join('')+'</datalist></div>';
  x+='<div class="pmf"><button class="pbtn" onclick="closeOv(\'ov-rep\')">Cancel</button>'+
    (first?'<button class="pbtn" onclick="proSaveRepair(false)">Save</button><button class="pbtn pri" onclick="proSaveRepair(true)">'+ico('print')+'Save &amp; Print Ticket</button>':'<button class="pbtn pri" onclick="proSaveRepair(false)">Save Changes</button>')+'</div>';
  $('ov-rep-c').innerHTML=x;
  $('ov-rep').className='ov on';
  setTimeout(function(){var f=$(first?'rf-name':'rf-issue');if(f)f.focus();},60);
}
function v(id){var e=$(id);return e?e.value.trim():'';}
window.proSaveRepair=function(print){
  var name=v('rf-name'),phone=v('rf-phone'),dev=v('rf-dev'),issue=v('rf-issue');
  if(!name||!phone||!dev||!issue){toast('Customer name, phone, device and problem are required','err');return;}
  var total=parseFloat(v('rf-total'))||0,dep=parseFloat(v('rf-dep'))||0;
  if(dep>0&&total>0&&dep>total){toast('Deposit is more than the repair price','err');return;}
  var checks=[];CHECKS.forEach(function(c,i){var e=$('rf-c'+i);if(e&&e.checked)checks.push(c);});
  var list=loadRepairs(),now=new Date().toISOString(),r=editId?findR(list,editId):null;
  if(!r){
    r={id:'R'+Date.now(),no:nextNo(),createdAt:now,createdBy:who(),status:'Received',payments:[],history:[{status:'Received',at:now,by:who()}],paidAt:null,saleId:null};
    list.unshift(r);
  }
  r.customer=name;r.phone=phone;r.device=dev;r.imei=v('rf-imei');r.passcode=v('rf-pass');r.technician=v('rf-tech');
  r.issue=issue;r.notes=v('rf-notes');r.checks=checks;r.total=total;r.partsCost=parseFloat(v('rf-parts'))||0;r.updatedAt=now;
  recalc(r);saveRepairs(list);closeOv('ov-rep');
  toast((editId?'Saved ':'Created ')+r.no,'ok');
  var id=r.id;editId=null;
  if(print)proPrintTicket(id);
  if(dep>0){addRepairToCart(r,dep,'deposit');return;}
  refresh();proOpenRepair(id);
};
function refresh(){updCount();var t=$('trep');if(t&&t.style.display!=='none')renderRepairs();var d=$('tdash');if(d&&d.style.display!=='none')renderDash();}

/* ---------- ticket detail ---------- */
window.proOpenRepair=function(id){
  var r=findR(loadRepairs(),id);if(!r){toast('Ticket not found','err');return;}
  openId=id;var mon=canMoney(),cancelled=r.status==='Cancelled';
  var x='<div class="pmh"><div><h3>'+h(r.no)+' · '+h(r.customer)+'</h3><div style="font-size:11.5px;color:#64748b;margin-top:2px">Checked in '+fdt(r.createdAt)+(r.createdBy?' by '+h(r.createdBy):'')+'</div></div><div style="display:flex;gap:8px;align-items:center">'+pill(r.status)+'<button class="x" onclick="closeOv(\'ov-repd\')">&#10005;</button></div></div><div class="pmb">';
  x+='<div class="dtop"><div class="dbox"><small>Repair price</small><b>'+money(r.total)+'</b></div><div class="dbox"><small>Paid</small><b style="color:#16a34a">'+money(r.deposit)+'</b></div><div class="dbox"><small>Balance due</small><b style="color:'+(r.balance>0&&!cancelled?'#dc2626':'#94a3b8')+'">'+money(cancelled?0:r.balance)+'</b></div></div>';
  x+='<div class="dh" style="margin-top:0">Status</div><div class="steps">';
  var ci=-1;STATUSES.forEach(function(s,i){if(s.k===r.status)ci=i;});
  STATUSES.forEach(function(s,i){if(s.k==='Cancelled')return;x+='<button class="step'+(i===ci?' cur':(i<ci&&!cancelled?' past':''))+'" onclick="proSetStatus(\''+h(r.id)+'\',\''+s.k+'\')">'+h(s.label||s.k)+'</button>';});
  x+='</div>';
  x+='<dl class="dinfo"><dt>Phone</dt><dd><a href="tel:'+h(String(r.phone||'').replace(/[^\d+]/g,''))+'" style="color:#007aff;text-decoration:none">'+h(r.phone)+'</a></dd>'+
     '<dt>Device</dt><dd>'+h(r.device)+'</dd>'+(r.imei?'<dt>IMEI / Serial</dt><dd style="font-family:ui-monospace,Menlo,Consolas,monospace">'+h(r.imei)+'</dd>':'')+
     (r.passcode?'<dt>Passcode</dt><dd>'+h(r.passcode)+'</dd>':'')+
     '<dt>Problem</dt><dd>'+h(r.issue)+'</dd>'+(r.diagnosis?'<dt>Diagnosis</dt><dd>'+h(r.diagnosis)+'</dd>':'')+
     (r.checks&&r.checks.length?'<dt>Condition</dt><dd>'+h(r.checks.join(' · '))+'</dd>':'')+
     (r.notes?'<dt>Notes</dt><dd>'+h(r.notes)+'</dd>':'')+
     (r.technician?'<dt>Technician</dt><dd>'+h(r.technician)+'</dd>':'')+
     (mon&&r.partsCost?'<dt>Parts cost</dt><dd>'+money(r.partsCost)+' <span style="color:#64748b">(profit '+money(r.total-r.partsCost)+')</span></dd>':'')+
     (r.warrantyUntil?'<dt>Warranty until</dt><dd>'+fdate(r.warrantyUntil)+'</dd>':'')+'</dl>';
  if(r.payments.length){
    x+='<div class="dh">Payments</div><table class="paytab">';
    r.payments.forEach(function(p){x+='<tr><td>'+fdt(p.at)+'</td><td>'+h(p.note||(p.method||'').toUpperCase())+(p.inv?' · '+h(p.inv):'')+'</td><td style="color:#64748b">'+h(p.by||'')+'</td><td style="text-align:right;font-weight:700">'+money(p.amt)+'</td></tr>';});
    x+='</table>';
  }
  x+='<div class="dh">History</div><div class="hist">';
  r.history.slice().reverse().forEach(function(e){x+='<div>'+fdt(e.at)+' — <b>'+h(stInfo(e.status).label||e.status)+'</b>'+(e.by?' · '+h(e.by):'')+(e.note?' · '+h(e.note):'')+'</div>';});
  x+='</div></div>';
  x+='<div class="pmf" style="justify-content:space-between"><div class="pbtns">'+
    '<button class="pbtn sm" onclick="proPrintTicket(\''+h(r.id)+'\')">'+ico('print')+'Print</button>'+
    '<button class="pbtn sm" onclick="proText(\''+h(r.id)+'\')">'+ico('msg')+'Text customer</button>'+
    '<button class="pbtn sm" onclick="proEditRepair(\''+h(r.id)+'\')">'+ico('edit')+'Edit</button>'+
    (!cancelled&&r.status!=='Completed'?'<button class="pbtn sm dng" onclick="proCancelRepair(\''+h(r.id)+'\')">Cancel ticket</button>':'')+
    (isAdmin()?'<button class="pbtn sm dng" onclick="proDeleteRepair(\''+h(r.id)+'\')">Delete</button>':'')+
  '</div><div class="pbtns">';
  if(!cancelled&&r.status!=='Completed'){
    x+='<button class="pbtn" onclick="proTakePayment(\''+h(r.id)+'\')">'+ico('dollar')+'Take deposit</button>';
    if(r.balance>0)x+='<button class="pbtn ok" onclick="proCheckout(\''+h(r.id)+'\')">'+ico('cart')+'Collect '+money(r.balance)+' &amp; deliver</button>';
    else x+='<button class="pbtn ok" onclick="proDeliver(\''+h(r.id)+'\')">'+ico('check')+'Mark delivered</button>';
  }
  x+='</div></div>';
  $('ov-repd-c').innerHTML=x;$('ov-repd').className='ov on';
};
window.proSetStatus=function(id,st){
  var list=loadRepairs(),r=findR(list,id);if(!r)return;
  if(st==='Completed'&&r.balance>0){toast('Collect the balance first ('+money(r.balance)+')','err');return;}
  setStatus(r,st);saveRepairs(list);proOpenRepair(id);refresh();
  if(st==='Ready for Pickup')toast('Marked ready — tap "Text customer" to let them know','ok');
};
window.proDeliver=function(id){proSetStatus(id,'Completed');toast('Delivered — 30-day warranty started','ok');};
window.proCancelRepair=function(id){
  var list=loadRepairs(),r=findR(list,id);if(!r)return;
  var why=prompt('Reason for cancelling '+r.no+'?','Customer declined repair');if(why===null)return;
  if(r.deposit>0)alert('This ticket has '+money(r.deposit)+' paid. If you return it, refund that sale from Reports.');
  setStatus(r,'Cancelled',why);saveRepairs(list);proOpenRepair(id);refresh();
};
window.proDeleteRepair=function(id){
  if(!isAdmin())return;var list=loadRepairs(),r=findR(list,id);if(!r)return;
  if(!confirm('Delete '+r.no+' for '+r.customer+'? This cannot be undone.'))return;
  saveRepairs(list.filter(function(x){return String(x.id)!==String(id);}));closeOv('ov-repd');refresh();toast('Deleted '+r.no,'ok');
};
window.proTakePayment=function(id){
  var r=findR(loadRepairs(),id);if(!r)return;
  var a=prompt('Deposit amount for '+r.no+' ($, before tax)',r.balance>0?(Math.min(r.balance,Math.round(r.total/2))||''):'');
  if(a===null)return;a=parseFloat(a);
  if(!(a>0)){toast('Enter an amount','err');return;}
  if(r.total>0&&a>r.balance){toast('More than the balance ('+money(r.balance)+')','err');return;}
  addRepairToCart(r,a,'deposit');
};
window.proCheckout=function(id){var r=findR(loadRepairs(),id);if(!r)return;addRepairToCart(r,r.balance,'final');};
function addRepairToCart(r,amt,kind){
  if(!window.cart)return;
  for(var i=0;i<cart.length;i++)if(cart[i].repairId===r.id){toast(r.no+' is already in the sale','err');closeOv('ov-repd');showTab('pos');return;}
  var name='['+r.no+'] '+(kind==='final'?'Repair':'Deposit')+' - '+r.device+' - '+r.customer;
  cart.push({n:name,c:'Repair',qty:1,price:Math.round(amt*100)/100,repairId:r.id,repKind:kind,fixedQty:true});
  window.proPendingCust={name:r.customer,phone:r.phone};
  closeOv('ov-repd');showTab('pos');renderCart();
  toast(r.no+' '+(kind==='final'?'balance':'deposit')+' added — charge the customer to finish','ok');
}
/* called by completeSale() after the sale is saved */
window.proOnSale=function(sale){
  window.proPendingCust=null;
  var items=(sale.items||[]).filter(function(i){return i.repairId;});if(!items.length)return;
  var list=loadRepairs();
  items.forEach(function(it){
    var r=findR(list,it.repairId);if(!r)return;
    r.payments.push({amt:it.price*it.qty,method:sale.pay,at:sale.time,by:sale.cashier,saleId:sale.id,inv:sale.inv,note:(it.repKind==='final'?'Final payment':'Deposit')+' · '+String(sale.pay||'').toUpperCase()});
    recalc(r);r.updatedAt=new Date().toISOString();r.saleId=sale.inv||sale.id;
    if(it.repKind==='final'||(r.total>0&&r.balance<=0)){r.paidAt=sale.time;setStatus(r,'Completed','Paid on '+(sale.inv||''));}
  });
  saveRepairs(list);updCount();
};
/* called when a sale is voided or refunded */
window.proOnSaleReversed=function(sale){
  var items=(sale.items||[]).filter(function(i){return i.repairId;});if(!items.length)return;
  var list=loadRepairs();
  items.forEach(function(it){
    var r=findR(list,it.repairId);if(!r)return;
    r.payments=r.payments.filter(function(p){return String(p.saleId)!==String(sale.id);});
    recalc(r);
    if(r.status==='Completed'){setStatus(r,'Ready for Pickup','Payment '+(sale.inv||'')+' reversed');r.deliveredAt=null;r.warrantyUntil=null;}
    else{r.history.push({status:r.status,at:new Date().toISOString(),by:who(),note:'Payment '+(sale.inv||'')+' reversed'});}
  });
  saveRepairs(list);updCount();
};

/* ---------- print ticket & text ---------- */
function storeInfo(){var s=window.STORE||{};return {name:'Mega Wireless',addr:'4717 B Nolensville Pike',city:'Nashville, TN 37211',phone:s.phone||'(615) 678-5849',web:'megawirelessusa.com'};}
window.proPrintTicket=function(id){
  var r=findR(loadRepairs(),id);if(!r)return;var S=storeInfo();
  var row=function(a,b){return b?'<tr><td class="k">'+a+'</td><td>'+h(b)+'</td></tr>':'';};
  var copy=function(title,showPrice){
    return '<section><div class="hd"><div><div class="brand">MEGA <b>WIRELESS</b></div><div class="si">'+S.addr+', '+S.city+'<br>'+S.phone+' · '+S.web+'</div></div>'+
      '<div class="tk"><div class="lbl">'+title+'</div><div class="no">'+h(r.no)+'</div><div class="si">'+fdt(r.createdAt)+'</div></div></div>'+
      '<table>'+row('Customer',r.customer)+row('Phone',r.phone)+row('Device',r.device)+row('IMEI / Serial',r.imei)+row('Problem',r.issue)+
      row('Condition',(r.checks||[]).join(', '))+row('Notes',r.notes)+(showPrice?row('Repair price',money(r.total)+' + tax')+row('Paid',money(r.deposit))+row('Balance due',money(r.balance)):'')+'</table>'+
      (showPrice?'<p class="terms">Standard screen repairs carry a 30-day warranty on parts and labor from pickup. Warranty does not cover new physical or liquid damage. Please back up your data; we are not responsible for data loss. Bring this ticket to pick up your device.</p><div class="sig">Customer signature ______________________________</div>':
      (r.passcode?'<p class="terms"><b>Passcode:</b> '+h(r.passcode)+'</p>':''))+
      '</section>';
  };
  var html='<!doctype html><html><head><meta charset="utf-8"><title>'+h(r.no)+'</title><style>'+
    '*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:0;padding:18px;font-size:12px}'+
    'section{border:1.5px solid #0f172a;border-radius:10px;padding:14px 16px;margin-bottom:16px;page-break-inside:avoid}'+
    '.hd{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1.5px solid #0f172a;padding-bottom:10px;margin-bottom:10px}'+
    '.brand{font-size:20px;font-weight:800}.brand b{color:#007aff}.si{font-size:10.5px;color:#475569;margin-top:3px;line-height:1.4}'+
    '.tk{text-align:right}.lbl{font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:#475569;font-weight:700}.no{font-size:22px;font-weight:800;font-family:Menlo,Consolas,monospace}'+
    'table{width:100%;border-collapse:collapse}td{padding:4px 0;vertical-align:top}td.k{width:110px;color:#475569;font-weight:700}'+
    '.terms{font-size:9.5px;color:#475569;margin:10px 0 0;line-height:1.45}.sig{margin-top:18px;font-size:11px}'+
    '.cut{border-top:1.5px dashed #94a3b8;margin:4px 0 16px;text-align:center;font-size:9px;color:#94a3b8}'+
    '</style></head><body>'+copy('Customer Copy',true)+'<div class="cut">cut here — tag for device</div>'+copy('Shop Copy',false)+'</body></html>';
  var f=$('proPrintFrame');
  if(!f){f=document.createElement('iframe');f.id='proPrintFrame';f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';document.body.appendChild(f);}
  f.onload=function(){try{f.contentWindow.focus();f.contentWindow.print();}catch(e){toast('Could not open print dialog','err');}};
  f.srcdoc=html;
};
window.proText=function(id){
  var r=findR(loadRepairs(),id);if(!r)return;var S=storeInfo(),first=String(r.customer||'').split(' ')[0];
  var msg;
  if(r.status==='Ready for Pickup')msg='Hi '+first+', this is Mega Wireless. Your '+r.device+' (ticket '+r.no+') is ready for pickup'+(r.balance>0?'. Balance due: '+money(r.balance)+' + tax':'')+'. We are at '+S.addr+', open 10 AM-8 PM daily. Thank you!';
  else if(r.status==='Waiting Approval')msg='Hi '+first+', this is Mega Wireless about your '+r.device+' (ticket '+r.no+'). We finished checking it. Please call or text us at '+S.phone+' to approve the repair. Thank you!';
  else if(r.status==='Completed')msg='Hi '+first+', thank you for choosing Mega Wireless! Your '+r.device+' repair ('+r.no+') has a 30-day warranty. If you were happy with our service, a quick Google review helps us a lot: https://g.page/r/CfDfDLKtcJSREBM/review';
  else msg='Hi '+first+', this is Mega Wireless. Update on your '+r.device+' (ticket '+r.no+'): '+(stInfo(r.status).label||r.status)+'. Questions? Call '+S.phone+'.';
  var text=prompt('Text message to '+r.phone+' (edit if needed, then OK to open Messages):',msg);
  if(text===null)return;
  try{if(navigator.clipboard)navigator.clipboard.writeText(text);toast('Message copied — paste it if Messages does not open','ok');}catch(e){}
  var num=String(r.phone||'').replace(/[^\d+]/g,'');
  window.location.href='sms:'+num+'?&body='+encodeURIComponent(text);
};

/* ---------- receipts list (reprint any sale) ---------- */
var rcQ='',rcDays='7';
window.proReceipts=function(){rcQ='';rcDays='7';drawReceipts();$('ov-rcl').className='ov on';setTimeout(function(){var i=$('rcq');if(i)i.focus();},60);};
function drawReceipts(){
  var all=(window.sales||[]).slice().reverse(),q=rcQ.toLowerCase().trim(),cut=0;
  if(rcDays!=='all'){var d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(Number(rcDays)-1));cut=d.getTime();}
  var rows=all.filter(function(s){
    if(cut&&new Date(s.time).getTime()<cut)return false;
    if(!q)return true;
    var hay=[s.inv,s.cashier,s.cust&&s.cust.name,s.cust&&s.cust.phone,s.card4,(s.items||[]).map(function(i){return i.n+' '+(i.imei||'');}).join(' '),Number(s.grand||0).toFixed(2)].join(' ').toLowerCase();
    return hay.indexOf(q)>-1;
  });
  var x='<div class="pmh"><h3>Receipts</h3><button class="x" onclick="closeOv(\'ov-rcl\')">&#10005;</button></div><div class="pmb">';
  x+='<div class="rtools" style="margin-bottom:12px"><div class="rsearch">'+ico('search')+'<input id="rcq" placeholder="Invoice #, customer, phone, item, IMEI, amount..." value="'+h(rcQ)+'" oninput="proRcSearch(this.value)"></div>'+
     '<div class="chips">'+[['1','Today'],['7','7 days'],['30','30 days'],['all','All']].map(function(o){return '<button class="chip'+(rcDays===o[0]?' on':'')+'" onclick="proRcDays(\''+o[0]+'\')">'+o[1]+'</button>';}).join('')+'</div></div>';
  x+='<div class="pcard rtw"><table class="rtab"><thead><tr><th>Invoice</th><th>Date</th><th>Items</th><th>Customer</th><th>Pay</th><th class="num">Total</th><th></th></tr></thead><tbody>';
  if(!rows.length)x+='<tr><td colspan="7"><div class="dempty">No receipts found.</div></td></tr>';
  rows.slice(0,200).forEach(function(s){
    var names=(s.items||[]).map(function(i){return (i.qty>1?i.qty+'× ':'')+i.n;}).join(', ');
    var st=s.voided?'<span class="st st-cancel">Void</span>':s.refunded?'<span class="st st-cancel">Refunded</span>':'';
    x+='<tr onclick="reprint('+s.id+')"><td><b style="font-family:ui-monospace,Menlo,Consolas,monospace">'+h(s.inv||'')+'</b></td><td style="white-space:nowrap;color:#64748b">'+fdt(s.time)+'</td>'+
      '<td style="max-width:260px"><div class="lt" style="font-weight:500">'+h(names)+'</div>'+st+'</td><td>'+h((s.cust&&s.cust.name)||'Walk-in')+'<div class="sub2">'+h((s.cust&&s.cust.phone)||'')+'</div></td>'+
      '<td>'+h(String(s.pay||'').toUpperCase())+(s.card4?' ·'+h(s.card4):'')+'</td><td class="num"><b>'+money(s.grand)+'</b></td>'+
      '<td><button class="pbtn sm pri" onclick="event.stopPropagation();reprint('+s.id+')">'+ico('print')+'Print</button></td></tr>';
  });
  x+='</tbody></table></div>'+(rows.length>200?'<div class="ks" style="margin-top:8px">Showing newest 200 of '+rows.length+' — search to narrow.</div>':'')+'</div>';
  $('ov-rcl-c').innerHTML=x;
}
var rcT;
window.proRcSearch=function(v){rcQ=v;clearTimeout(rcT);rcT=setTimeout(function(){drawReceipts();var i=$('rcq');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}},180);};
window.proRcDays=function(d){rcDays=d;drawReceipts();};

document.addEventListener('DOMContentLoaded',ensureIcons);
if(document.readyState!=='loading')ensureIcons();
})();
