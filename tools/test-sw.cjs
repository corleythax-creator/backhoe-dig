// The quick start after a release, on a device that kept the last one's files: every script it runs must be the new
// one's (v653 paired a kept js/cedar.js with three new scripts and could not start). Checked with today's sw.js on
// the device, and with an older one if given (a device runs the sw.js of its last visit the first time back).
//   node tools/test-sw.cjs <folder of three@0.180.0> [an older sw.js]
const fs=require('fs'),path=require('path'),{open,root}=require('./quickstart.cjs');
const S=['cedarland','retreat','cedarart','cedar'].map(n=>`js/${n}.js`),list=JSON.parse(fs.readFileSync(path.join(root,'data/files.json'))),OLD='throw new Error("kept from the last release");';
const visit=async(name,sw)=>{let old=true;const q=await open({three:process.argv[2],size:{width:480,height:300},file:rel=>{
    if(rel==='sw.js')return fs.readFileSync(old?sw:path.join(root,'sw.js'));if(rel==='index.html')return '<title>game</title>';
    if(old&&S.includes(rel))return OLD;if(old&&rel==='data/files.json')return JSON.stringify({f:{...list.f,...Object.fromEntries(S.map(s=>[s,'0123456789']))}})}});
  try{const p=q.page,url=q.url;await p.goto(url+'index.html');await p.evaluate(async()=>{await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready});
    await p.goto(url+'index.html');const kept=await p.evaluate(async S=>{for(const s of S)await(await fetch(s)).text();await new Promise(r=>setTimeout(r,300));return (await(await caches.open('bhd-files')).keys()).length},S);
    if(kept<4)throw new Error('the last release was not kept: the check proves nothing');
    old=false;for(const turn of ['first','second']){await p.goto(url+'cedar.html');
      const r=await p.waitForFunction(()=>document.querySelector('canvas.on')?'opened':/Could not/.test(document.querySelector('#notice').textContent)&&'failed').then(h=>h.jsonValue());
      if(r!=='opened')throw new Error(`${name}: the ${turn} visit after a release did not open`)}
    console.log(`OK ${name}: opened twice after a release`)}finally{await q.close()}};
Promise.all([visit('sw.js',path.join(root,'sw.js')),process.argv[3]&&visit('older sw.js',process.argv[3])]).catch(e=>{console.error(e.message);process.exit(1)});
