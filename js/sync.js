// Corley's Island: sync the saved site between devices with a sync code. One device makes a code (shown as 7Q4K-M2XP),
// another types it in, and from then on both read and write the same save: the ground, the machines and the lawn
// and any map-editor changes (the bhd_site, bhd_rigs, bhd_lawn, bhd_map, bhd_stats and bhd_plant saves), and what the townsfolk remember of you and your past conversations (TALK_MEM: talk.js's mind's two memory stores, never its owner key; key bindings and settings stay per device), kept in a Supabase table (for now in the fuel-model project; supabase/island_sync.sql sets it up) that the page reaches only through two database
// functions. A device pulls a newer save when it opens or comes back into view, and pushes its own changes every 15 s and
// when it is hidden. If two devices both change the site, the save that reached the server first wins and the other
// device reloads into it. Only on the Vercel site: the claude.ai artifact cannot reach the sync server.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const SYNC_URL='https://wcrsomethkjlfhhuurmh.supabase.co',SYNC_KEY='sb_publishable_CmmhyRA-D2HdL37h445BIQ_0O3GEpMP';
const TALK_MEM=['bhd_talk_on-brain','bhd_talk_on-talk','bhd_rep','bhd_pursuits','bhd_bonds','bhd_needs','bhd_days','bhd_couples','bhd_isle'];  // + what the town knows of you (lives.js), and the townsfolk's own lives (pursuits.js, bonds.js, needs.js, days.js, couples.js)
  // HumanForgeMind's memoryKeys for talk.js's storage 'bhd_talk_on'
const SYNC_KEYS=['bhd_site','bhd_rigs','bhd_lawn','bhd_map','bhd_stats','bhd_plant','bhd_look',...TALK_MEM],SYNC_ABC='23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const sync={code:'',base:0,last:null,busy:false,state:'',okT:0,
  on:!!SYNC_URL&&/(^|\.)vercel\.app$|^localhost$|^127\./.test(location.hostname)&&!/\/versions\//.test(location.pathname)};
function syncLs(k,v){try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){}return null}
function syncHash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)+':'+s.length}
function syncPayload(){const o={};for(const k of SYNC_KEYS)o[k]=syncLs(k);return JSON.stringify(o)}
function syncFmt(c){return c.slice(0,4)+'-'+c.slice(4)}
async function syncRpc(fn,body,keepalive){
  const r=await fetch(SYNC_URL+'/rest/v1/rpc/'+fn,{method:'POST',keepalive:!!keepalive,
    headers:{'Content-Type':'application/json',apikey:SYNC_KEY,Authorization:'Bearer '+SYNC_KEY},body:JSON.stringify(body)});
  if(!r.ok)throw new Error('sync '+r.status);return r.json()}
function syncSet(state){sync.state=state;syncShow()}
// the cloud save replaces this device's: written straight into storage, then the page reloads into it. The saves that
// run as the page unloads are held off so they can't write the old site back over it
function syncApply(row){window.syncHold=true;let o={};try{o=JSON.parse(row.data)}catch(e){}
  for(const k of SYNC_KEYS)if((k!=='bhd_stats'&&k!=='bhd_plant'&&k!=='bhd_look'&&!TALK_MEM.includes(k))||k in o)syncLs(k,typeof o[k]==='string'?o[k]:null);
  syncLs('bhd_sync_t',String(row.t));syncLs('bhd_sync_h',syncHash(syncPayload()));location.reload()}
async function syncPull(){if(!sync.code||sync.busy)return;sync.busy=true;
  try{const t=await syncRpc('island_peek',{p_code:sync.code});
    if(t>sync.base){const rows=await syncRpc('island_get',{p_code:sync.code});
      // (v624) the cloud's save is this device's own, sent as the page closed: the page was gone before it could note the
      // time the server gave it, so every opening took its own save for a newer one and loaded twice (the owner's PC,
      // the v623 test: a reload 4.6 s in on all three new windows). Same save as here, or as it was when the page
      // opened: only the time is noted
      if(rows&&rows[0]){const d=rows[0].data,p=syncPayload();if(typeof d==='string'&&(d===p||d===sync.p0)&&!window.syncHold){sync.base=+rows[0].t||t;syncLs('bhd_sync_t',String(sync.base));if(d===p){sync.last=p;syncLs('bhd_sync_h',syncHash(p))}}
        else{syncSet('Loading the newer save…');syncApply(rows[0]);return}}}
    sync.okT=Date.now();syncSet('ok')}
  catch(e){syncSet('offline')}finally{sync.busy=false}}
async function syncPush(keepalive){if(!sync.code||sync.busy||window.syncHold||(typeof bench!=='undefined'&&bench.on))return;
  const p=syncPayload();if(p===sync.last)return;
  if(keepalive&&p.length>60000)keepalive=false;
  sync.busy=true;
  try{const t=await syncRpc('island_put',{p_code:sync.code,p_data:p,p_base:sync.base},keepalive);
    if(t>0){sync.base=t;sync.last=p;sync.okT=Date.now();syncLs('bhd_sync_t',String(t));syncLs('bhd_sync_h',syncHash(p));syncSet('ok')}
    // another device saved first: its site wins
    else{sync.busy=false;sync.base=-1;await syncPull();return}}
  catch(e){syncSet('offline')}finally{sync.busy=false}}
function syncNewCode(){const b=new Uint8Array(8);crypto.getRandomValues(b);let c='';for(const x of b)c+=SYNC_ABC[x%SYNC_ABC.length];return c}
async function syncStart(){const c=syncNewCode();syncSet('Making a code…');
  try{const t=await syncRpc('island_put',{p_code:c,p_data:syncPayload(),p_base:0});if(!(t>0))throw 0;
    sync.code=c;sync.base=t;sync.last=syncPayload();syncLs('bhd_sync',c);syncLs('bhd_sync_off',null);syncLs('bhd_sync_t',String(t));syncLs('bhd_sync_h',syncHash(sync.last));sync.okT=Date.now();syncSet('ok')}
  catch(e){syncSet('Could not reach the sync server. Try again in a minute.')}}
async function syncJoin(raw){const c=raw.toUpperCase().replace(/[^0-9A-Z]/g,'');
  if(c.length!==8){syncSet('A code is 8 letters and numbers, like 7Q4K-M2XP.');return}
  syncSet('Looking for that code…');
  try{const rows=await syncRpc('island_get',{p_code:c});if(!rows||!rows[0]){syncSet('No save with that code. Check it on your other device.');return}
    syncLs('bhd_sync',c);syncLs('bhd_sync_off',null);syncApply(rows[0])}
  catch(e){syncSet('Could not reach the sync server. Try again in a minute.')}}
// (stopping it here is remembered, bhd_sync_off, so the device does not start saving to the server again by itself)
function syncStop(){sync.code='';sync.base=0;sync.last=null;for(const k of ['bhd_sync','bhd_sync_t','bhd_sync_h'])syncLs(k,null);syncLs('bhd_sync_off','1');syncSet('')}
// a save just made on this device goes up now rather than at the next 15 s (the map editor: each saved change a
// moment later, and Done at once, tell: a caption says it is on the server, or that it could not get there). A
// device with no code yet makes its own first
let syncT=0;
function syncSoon(tell){if(!sync.on||navigator.webdriver||window.syncHold)return;clearTimeout(syncT);syncT=setTimeout(async()=>{
  if(!sync.code&&syncLs('bhd_sync_off'))return;for(let i=0;i<8&&sync.busy;i++)await new Promise(r=>setTimeout(r,500));
  if(!sync.code){await syncStart();if(!sync.code)syncSet('')}else await syncPush();
  if(tell&&!window.syncHold){const ok=!!sync.code&&syncPayload()===sync.last;toast(say(ok?'edCloud':'edCloudNo'),ok?'':'bad',ok?2500:5000)}},tell?0:1500)}
// ---------- the Sync panel ----------
const syncBox=$('#syncBox');
function syncShow(){if(syncBox.hidden)return;const on=!!sync.code;
  $('#syncOff').hidden=on;$('#syncOn').hidden=!on;if(on)$('#syncCode').textContent=syncFmt(sync.code);
  const s=sync.state;$('#syncMsg').textContent=s==='ok'?(on?`Synced ${new Date(sync.okT).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}. Changes go up every 15 seconds.`:''):
    s==='offline'?'Can\'t reach the sync server right now. Your site is still saved here and goes up when it can.':s}
function showSync(on){syncBox.hidden=!on;if(on){syncShow();if(sync.code)syncPull()}}
$('#syncBtn').hidden=!sync.on;
$('#syncBtn').onclick=()=>{showSync(true);showMenu(false)};
$('#syncDone').onclick=$('#syncDone2').onclick=()=>showSync(false);
$('#syncNew').onclick=()=>syncStart();
$('#syncJoin').onclick=()=>syncJoin($('#syncIn').value);
$('#syncIn').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')syncJoin(e.target.value)});
$('#syncIn').addEventListener('keyup',e=>e.stopPropagation());
$('#syncStop').onclick=()=>syncStop();
syncBox.addEventListener('pointerdown',e=>{if(e.target===syncBox)showSync(false)});
// ---------- start, then keep in step ----------
// (v624) a test window: ?nosync opens the game without reading or writing the cloud save, for this tab's whole
// session (reloads too), so tests on the owner's PC do not play into his save. Reports still go up
sync.test=(()=>{try{if(/[?&]nosync\b/.test(location.search))sessionStorage.setItem('bhd_nosync','1');return sessionStorage.getItem('bhd_nosync')==='1'}catch(e){return false}})();
if(sync.test)$('#syncBtn').hidden=true;
if(sync.on&&!sync.test){sync.code=syncLs('bhd_sync')||'';sync.base=+syncLs('bhd_sync_t')||0;sync.p0=syncPayload();
  if(sync.code){const p=syncPayload();if(syncLs('bhd_sync_h')===syncHash(p))sync.last=p;syncPull().then(()=>syncPush())}
  // saved on the server by default: a device with no code makes its own a little after opening (and tries again each
  // few minutes while it can't reach the server), unless syncing was stopped here; never for a test browser. The Sync
  // panel shows the code, to type into another device
  else if(!syncLs('bhd_sync_off')&&!navigator.webdriver){const auto=()=>{if(!sync.code&&!syncLs('bhd_sync_off')&&!sync.busy&&!window.syncHold)syncStart().then(()=>{if(!sync.code){syncSet('');setTimeout(auto,180000)}})};setTimeout(auto,20000)}
  setInterval(()=>{if(!document.hidden)syncPush()},15000);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)syncPush(true);else syncPull()});
  // (the push as the page closes is made from main.js's own pagehide, the last one, after every other save has been written)
  sync.bye=true}
