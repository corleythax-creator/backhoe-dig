// What the browser's graphics process is busy with during a freeze: opens the game in a separate Chrome (a profile folder of its own,
// nothing of the everyday one is touched), loads it once, then reloads it and records Chrome's own trace of the last of the
// loading and the first stretch of play. Prints, for each long frame, what every thread was doing in it. No packages needed (Node 22+).
//   node tools/gpu-trace.mjs [--chrome PATH] [--url URL] [--reloads 3] [--secs 50] [--out DIR] [--profile DIR] [--state FILE] [--args "..."]
// --cold: every load is made a first load after an update: each page gets fragment shaders no cache has seen (a test that is never true, with a
// number of its own, is put in each), and the whole load is recorded from its first moment, summed in 10 s pieces by thread.
// --files DIR: js files standing in DIR (DIR/js/main.js...) are used in place of the site's, to try a build that is not released.
// --query "a=1&b=2": added to the address.
// Keep the window it opens in front, uncovered, and leave the mouse and keyboard alone. DIR gets trace-N.json.gz (opens in ui.perfetto.dev) and
// summary.txt. Same --profile again: its shaders are kept from the last run.
// --state FILE: starts from another browser's saved game: a JSON object of localStorage keys and values. What syncs or identifies (the sync
// code, the owner's key) is never put in, whatever the file holds, and the address keeps ?nosync, so the cloud save is not touched.
import {spawn} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import zlib from 'node:zlib';
const A=process.argv.slice(2),arg=(n,d)=>{const i=A.indexOf('--'+n);return i<0?d:A[i+1]},nap=ms=>new Promise(r=>setTimeout(r,ms));
const guess=[process.env.PROGRAMFILES&&path.join(process.env.PROGRAMFILES,'Google/Chrome/Application/chrome.exe'),process.env.LOCALAPPDATA&&path.join(process.env.LOCALAPPDATA,'Google/Chrome/Application/chrome.exe'),'/opt/pw-browsers/chromium'].find(f=>f&&fs.existsSync(f));
const chrome=arg('chrome',guess),url=arg('url','https://corleys-island.vercel.app/?nosync')+(arg('query','')?'&'+arg('query',''):''),COLD=A.includes('--cold'),FILES=arg('files',''),out=arg('out',path.join(os.tmpdir(),'island-gpu-trace')),prof=arg('profile',path.join(out,'profile')),N=+arg('reloads',3),SECS=+arg('secs',50),CAP=+arg('cap',240)*1000;
fs.mkdirSync(prof,{recursive:true});try{fs.unlinkSync(path.join(prof,'DevToolsActivePort'))}catch{}
const kid=spawn(chrome,['--user-data-dir='+path.resolve(prof),'--remote-debugging-port=0','--no-first-run','--no-default-browser-check','--window-size=1900,1060',...(arg('args','')?arg('args').split(' '):[]),'about:blank'],{stdio:'ignore'});
let port;for(let i=0;i<150&&!port;i++){await nap(200);try{port=fs.readFileSync(path.join(prof,'DevToolsActivePort'),'utf8').split('\n')}catch{}}
if(!port)throw new Error('Chrome did not open');
const ws=new WebSocket(`ws://127.0.0.1:${port[0]}${port[1]}`);await new Promise((r,x)=>{ws.onopen=r;ws.onerror=x});
let id=0;const wait=new Map(),on={};ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const w=wait.get(m.id);wait.delete(m.id);m.error?w[1](new Error(m.error.message)):w[0](m.result)}else if(on[m.method])on[m.method](m.params)};
const send=(method,params={},sessionId)=>new Promise((r,x)=>{wait.set(++id,[r,x]);ws.send(JSON.stringify({id,method,params,sessionId}))});
const {targetInfos}=await send('Target.getTargets'),{sessionId:S}=await send('Target.attachToTarget',{targetId:targetInfos.find(t=>t.type==='page').targetId,flatten:true});
const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true},S);if(r.exceptionDetails)throw new Error(r.exceptionDetails.text);return r.result.value};
const until=async(x,ms)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(x).catch(()=>0))return true;await nap(250)}return false};
const STATE=arg('state','')?Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(arg('state'),'utf8'))).filter(([k])=>!/sync|gui_key|token|secret|code/i.test(k))):null;
if(STATE&&!/[?&]nosync\b/.test(url))throw new Error('--state needs ?nosync in the address');
const lines=[],say=s=>{lines.push(s);console.log(s)};
await send('Page.enable',{},S);await send('Page.addScriptToEvaluateOnNewDocument',{source:"try{if(!localStorage.getItem('bhd_gfx'))localStorage.setItem('bhd_gfx','high')}catch(e){}"},S);
if(STATE){await send('Page.addScriptToEvaluateOnNewDocument',{source:`try{if(location.origin===${JSON.stringify(new URL(url).origin)}&&!sessionStorage.getItem('traceState')){sessionStorage.setItem('traceState','1');const s=${JSON.stringify(STATE)};for(const k in s)localStorage.setItem(k,s[k])}}catch(e){}`},S);
  say(`saved game put in: ${Object.keys(STATE).length} keys, ${Math.round(JSON.stringify(STATE).length/1024)} KB`)}
if(COLD)await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const n=1000+Math.floor(Math.random()*8e6),P=WebGL2RenderingContext.prototype,f=P.shaderSource;window.__salt=n;window.__salted=0;
  P.shaderSource=function(s,t){if(this.getShaderParameter(s,this.SHADER_TYPE)===this.FRAGMENT_SHADER){const u=t.replace(/void\\s+main\\s*\\(\\s*(void)?\\s*\\)\\s*\\{/,m=>m+' if(gl_FragCoord.x<-'+n+'.)discard;');if(u!==t)window.__salted++;t=u}return f.call(this,s,t)}})()`},S);
if(FILES){await send('Network.enable',{},S);await send('Network.setBypassServiceWorker',{bypass:true},S);
  on['Fetch.requestPaused']=e=>{const f=path.join(FILES,decodeURIComponent(new URL(e.request.url).pathname)),mine=new URL(e.request.url).origin===new URL(url).origin&&/\.js$/.test(f)&&fs.existsSync(f);
    (mine?send('Fetch.fulfillRequest',{requestId:e.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'text/javascript'},{name:'Cache-Control',value:'no-store'}],body:fs.readFileSync(f).toString('base64')},S):send('Fetch.continueRequest',{requestId:e.requestId},S)).catch(()=>{})};
  await send('Fetch.enable',{patterns:[{urlPattern:new URL(url).origin+'/js/*'}]},S);say('js files from '+FILES)}
await send('Page.navigate',{url},S);const DONE="typeof LOADP==='object'&&LOADP.done?1:0";
say(`first load ${await until(DONE,CAP)?'done':'not done in time'}`);await nap(COLD?2000:SECS*1000);
for(let n=1;n<=N;n++){
  if(COLD){await send('Tracing.start',{transferMode:'ReturnAsStream',traceConfig:{recordMode:'recordUntilFull',traceBufferSizeInKb:900000,includedCategories:['gpu','gpu.angle','blink.user_timing'],excludedCategories:['*']}});
    await ev('window.__old=1');await send('Page.reload',{},S);await until("!window.__old&&typeof LOADP==='object'",CAP);await ev("performance.mark('isl '+performance.now())")}
  else{
  await ev('window.__old=1');await send('Page.reload',{},S);await until("!window.__old&&typeof LOADP==='object'",CAP);
  // recording starts near the end of the loading (the near world's turn), so the file stays small enough
  await until(`(${DONE})||typeof warmNear==='object'&&(warmNear.L||warmNear.done)`,CAP);
  await send('Tracing.start',{transferMode:'ReturnAsStream',traceConfig:{recordMode:'recordUntilFull',traceBufferSizeInKb:600000,includedCategories:['gpu','gpu.angle','viz','toplevel','blink.user_timing','devtools.timeline','v8','disabled-by-default-v8.gc'],excludedCategories:['*']}});
  await ev("performance.mark('isl '+performance.now())")}await until(DONE,CAP);await nap(SECS*1000);
  const P=await ev(`({cover:PF_BOOT.done,long:PF_BOOT.long.filter(l=>l[0]>PF_BOOT.done-8000&&l[1]>=200),tl:PF_BOOT.tl.filter(e=>e[1]+e[2]>PF_BOOT.done&&e[2]>=5).map(e=>[e[0],e[1],e[2],String(e[3]).slice(0,160)]),at:typeof wk==='object'?[Math.round(wk.x),Math.round(wk.z)]:[],keys:localStorage.length,heap:performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):0,vram:typeof gpuMem==='function'?Object.fromEntries(Object.entries(gpuMem()).map(([k,v])=>[k,Math.round(v/1048576)])):0,gpu:typeof gpuName==='function'?gpuName():''})`);
  const fin=new Promise(r=>on['Tracing.tracingComplete']=r);await send('Tracing.end');const {stream}=await fin,bits=[];
  for(;;){const r=await send('IO.read',{handle:stream,size:4<<20});bits.push(Buffer.from(r.data,r.base64Encoded?'base64':'utf8'));if(r.eof)break}await send('IO.close',{handle:stream});
  const raw=Buffer.concat(bits);fs.writeFileSync(path.join(out,`trace-${n}.json.gz`),zlib.gzipSync(raw));
  if(COLD){const x=await ev("({n:window.__salted,tl:PF_BOOT.tl.filter(e=>e[2]>=1000||/Slow|First frames|held back/.test(e[0])).map(e=>[e[0],e[1],e[2],String(e[3]).slice(0,400)])})");coldReport(n,P,x,readEvents(raw))}
  else report(n,P,readEvents(raw))}
fs.writeFileSync(path.join(out,'summary.txt'),lines.join('\n'));await send('Browser.close').catch(()=>{});ws.close();kid.kill();process.exit(0);

// (an event a line in Chrome's file: read so, a file past the longest string Node allows still opens)
function readEvents(raw){const L=[];let i=0;while(i<raw.length){let j=raw.indexOf(10,i);if(j<0)j=raw.length;let s=raw.toString('utf8',i,j).trim();i=j+1;s=s.replace(/^\{"traceEvents":\[/,'').replace(/,$/,'');
    if(s[0]!=='{')continue;for(const t of [s,s.replace(/\]\s*,\s*"metadata".*$/,''),s.replace(/\]\s*\}?$/,'')])try{const e=JSON.parse(t);if(e.ph)L.push(e);break}catch{}}
  if(!L.length)try{return JSON.parse(raw.toString()).traceEvents}catch{}return L}
function report(n,P,E){const pn={},tn={};for(const e of E)if(e.ph==='M'){if(e.name==='process_name')pn[e.pid]=e.args.name;if(e.name==='thread_name')tn[e.pid+':'+e.tid]=e.args.name}
  const mk=E.find(e=>/^isl /.test(e.name));say(`\n===== reload ${n}: cover ${Math.round(P.cover)} ms, ${E.length} events, ${P.gpu} =====`);if(!mk){say('no mark in the trace');return}
  const off=mk.ts/1000-+mk.name.slice(4),by={},open={};// (off: page time to trace time, ms)
  for(const e of E){const k=e.pid+':'+e.tid;if(e.ph==='X')(by[k]||=[]).push({n:e.name,c:e.cat,t:e.ts/1000-off,d:(e.dur||0)/1000,a:e.args});
    else if(e.ph==='B')(open[k]||=[]).push(e);else if(e.ph==='E'){const b=(open[k]||[]).pop();if(b)(by[k]||=[]).push({n:b.name,c:b.cat,t:b.ts/1000-off,d:(e.ts-b.ts)/1000,a:b.args})}}
  const at=t=>((t-P.cover)/1000).toFixed(2)+' s',rel=x=>`${at(x.t)} for ${Math.round(x.d)} ms`;
  say(`standing at ${P.at}, ${P.keys} saved keys, JS memory ${P.heap} MB, graphics memory MB ${JSON.stringify(P.vram)}`);
  say('marks: '+P.tl.filter(e=>/Vict|Cedar|Warmed|Shader pass$|Slow/.test(e[0])).map(e=>`${e[0]} ${at(e[1])} +${Math.round(e[2])}`).join(' | '));
  for(const [t,d] of P.long){say(`\n-- frame at ${at(t)}, ${Math.round(d)} ms`);
    for(const k in by){const L=by[k].filter(x=>x.d>=Math.min(150,d*.3)&&x.t<t+d&&x.t+x.d>t).sort((a,b)=>a.t-b.t||b.d-a.d).slice(0,14);if(!L.length)continue;
      say(`   ${pn[k.split(':')[0]]||k} / ${tn[k]||k}`);for(const x of L)say(`      ${x.n} ${rel(x)} ${x.a&&Object.keys(x.a).length?JSON.stringify(x.a).slice(0,260):''}`)}}
  // everything of the graphics process that took long by itself, frame or no frame, summed by name
  const sum={};for(const k in by)if(/GPU/i.test(pn[k.split(':')[0]]||''))for(const x of by[k])if(x.t>P.cover-1000&&x.d>=20){const q=(tn[k]||k)+' · '+x.n,s=sum[q]||=[0,0,0];s[0]++;s[1]+=x.d;s[2]=Math.max(s[2],x.d)}
  say('\ngraphics process after the cover, pieces of 20 ms or more (count, total, longest):');for(const [q,s] of Object.entries(sum).sort((a,b)=>b[1][1]-a[1][1]).slice(0,30))say(`   ${q}: ${s[0]}, ${Math.round(s[1])}, ${Math.round(s[2])} ms`)}
// a whole load, by thread: what each was busy with in every 10 s (a thing's own time, without what ran inside it), and its longest pieces
function coldReport(n,P,x,E){const pn={},tn={};for(const e of E)if(e.ph==='M'){if(e.name==='process_name')pn[e.pid]=e.args.name;if(e.name==='thread_name')tn[e.pid+':'+e.tid]=e.args.name}
  const mk=E.find(e=>/^isl /.test(e.name));say(`\n===== cold load ${n}: cover ${Math.round(P.cover)} ms, ${x.n} shaders made new, ${E.length} events, ${P.gpu} =====`);if(!mk){say('no mark in the trace');return}
  const off=mk.ts/1000-+mk.name.slice(4),by={},open={};for(const [a,t,d,w] of x.tl)say(`   ${(t/1000).toFixed(1)} s +${Math.round(d)} ms ${a} · ${w}`);
  for(const e of E){const k=e.pid+':'+e.tid;if(!/GPU/i.test(pn[e.pid]||''))continue;if(e.ph==='X')(by[k]||=[]).push({n:e.name,t:e.ts/1000-off,d:(e.dur||0)/1000});
    else if(e.ph==='B')(open[k]||=[]).push(e);else if(e.ph==='E'){const b=(open[k]||[]).pop();if(b)(by[k]||=[]).push({n:b.name,t:b.ts/1000-off,d:(e.ts-b.ts)/1000})}}
  const T={};for(const k in by){const L=by[k].sort((a,b)=>a.t-b.t||b.d-a.d),st=[];for(const e of L){e.s=e.d;while(st.length&&st[st.length-1].t+st[st.length-1].d<=e.t+1e-6)st.pop();if(st.length)st[st.length-1].s-=e.d;st.push(e)}
    const g=T[tn[k]||k]||=[];for(const e of L)g.push(e)}
  for(const g in T){const L=T[g].filter(e=>e.t+e.d>0),all=L.reduce((a,e)=>a+Math.max(0,e.s),0);if(all<300)continue;say(`-- graphics process, ${g}: ${Math.round(all)} ms busy`);
    const W={};for(const e of L){const w=W[Math.floor(Math.max(0,e.t)/1e4)]||={};const q=w[e.n]||=[0,0];q[0]++;q[1]+=Math.max(0,e.s)}
    for(const w of Object.keys(W).sort((a,b)=>a-b)){const r=Object.entries(W[w]).filter(q=>q[1][1]>=100).sort((a,b)=>b[1][1]-a[1][1]).slice(0,6);if(r.length)say(`   from ${w*10} s: `+r.map(([a,b])=>`${a} ${Math.round(b[1])} ms (${b[0]})`).join(', '))}
    say('   longest by themselves: '+L.sort((a,b)=>b.s-a.s).slice(0,12).map(e=>`${e.n} ${Math.round(e.s)} ms at ${(e.t/1000).toFixed(1)} s`).join(', '))}}
