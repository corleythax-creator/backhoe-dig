#!/usr/bin/env node
// Loads the game headless and prints what a release entry in data/effort.js needs, plus any errors:
//   tris   triangles in the scene (every visible mesh, instanced meshes times their count, shadow-only copies left out),
//          counted with no saved site or map, the way earlier entries were
//   chars  size in bytes of index.html, css/game.css and js/*.js (what the build log calls chars)
//   loadMs the page's load; townMs from then until every Building Forge building is in (ms)
//   streetDraws   draws in one frame standing on Main Street at 2 PM (0 if it could not be counted)
//   programs, plainMB, packedMB, codeMs   the load guard's numbers (release.py checks them against data/load-guard.json)
// Run from the repo root:  NODE_PATH=$(npm root -g) node tools/scene-check.js
// Needs Playwright and a Chromium (the cloud sessions have both; elsewhere: npm i -g playwright && npx playwright install chromium).
// Software rendering is slow (a frame can take a second or two), so the script waits rather than counting frames.
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png'};
const server=http.createServer((req,res)=>{const f=path.join(root,decodeURIComponent(req.url.split('?')[0]));
  if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)});
server.listen(0,async()=>{const port=server.address().port,errs=[];
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{const p=await b.newPage({viewport:{width:800,height:500}});
    p.on('pageerror',e=>errs.push(e.message));// (a sandbox's proxy refusing an outside host, fonts or a live service, is not the game's error)
    p.on('console',m=>{if(m.type()==='error'&&!/ERR_TUNNEL_CONNECTION_FAILED/.test(m.text()))errs.push(m.text())});
    // Main Street's buildings (forgetown.js) come from forge-studio's live site; with a forge-studio checkout beside this
    // repo they are served from it instead, for sandboxes that can't reach Vercel
    const fs2=path.resolve(root,'../forge-studio'),FS='https://corley-forge-studio.vercel.app/';
    if(fs.existsSync(path.join(fs2,'building/library/library.json')))await p.route(FS+'**',r=>{const f=path.join(fs2,new URL(r.request().url()).pathname);
      if(!f.startsWith(fs2)||!fs.existsSync(f))return r.fulfill({status:404,body:''});r.fulfill({status:200,path:f,headers:{'access-control-allow-origin':'*'}})});
    // three.js comes from jsDelivr; where a sandbox can't reach it, a `three` of the same version in the global npm
    // folder (npm i -g three@<version>) is served in its place
    {const T='https://cdn.jsdelivr.net/npm/three@',td=path.join(require('child_process').execSync('npm root -g').toString().trim(),'three');
      if(fs.existsSync(path.join(td,'build')))await p.route(T+'**',r=>{const f0=path.join(td,new URL(r.request().url()).pathname.replace(/^\/npm\/three@[^/]+\//,'')),f=fs.existsSync(f0)?f0:f0.replace(/\.min\.js$/,'.js');
        if(!f.startsWith(td)||!fs.existsSync(f))return r.continue();r.fulfill({status:200,path:f,contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}})})}
    // no saves: cleared before the page's scripts run (a reload can stall while the page saves on its way out)
    await p.addInitScript(()=>{for(const k of Object.keys(localStorage))if(k.startsWith('bhd_'))localStorage.removeItem(k)});
    const t0=Date.now();await p.goto(`http://localhost:${port}/index.html`,{waitUntil:'load',timeout:120000});const loadMs=Date.now()-t0;
    await p.waitForTimeout(5000);
    // the town's buildings come in one at a time behind the game (forgetown.js bfSync1): counted once they are all in
    // (10 minutes is plenty on most machines; TOWN_WAIT_MIN=25 in the environment gives a slow container longer)
    const TOWN_MIN=+process.env.TOWN_WAIT_MIN||10;
    const t1=Date.now();await p.waitForFunction(()=>typeof bf==='undefined'||(bf.ready&&bf.done!==false),null,{timeout:TOWN_MIN*60000,polling:1000}).catch(()=>errs.push('the town was not all in after '+TOWN_MIN+' minutes'));const townMs=Date.now()-t1+5000;
    const r=await p.evaluate(()=>{let tris=0;scene.traverse(o=>{if(!o.isMesh||o.userData.shProxy)return;for(let q=o;q;q=q.parent)if(!q.visible)return;
      const g=o.geometry;let t=(g.index?g.index.count:g.attributes.position.count)/3;if(o.isInstancedMesh)t*=o.count;tris+=t});
      const E=window.EFFORT,v=E&&E.versions[E.versions.length-1];
      // the load guard's numbers (data/load-guard.json, release.py): shader kinds built so far, picture memory, and how long the game's scripts took to run
      const M=typeof loadMem==='function'&&loadMem()||{},S=typeof PF_BOOT==='object'&&PF_BOOT.steps||{};
      return {tris:Math.round(tris),version:v&&v.v,programs:renderer.info.programs?renderer.info.programs.length:0,plainMB:M.plainMB||0,packedMB:M.packedMB||0,codeMs:Math.round(S.code||0)}});
    // Main Street's draws (item 252): the worker stood on the street at 2 PM, facing along it; every draw the engine
    // makes in one frame (view, shadows and the passes before the screen) counted over the 8th to 12th frames there, the
    // lowest taken (people and cars come and go). The load guard holds it under streetDraws (data/load-guard.json)
    const street=errs.length?0:await p.evaluate(async()=>{try{if(typeof setMode!=='function'||typeof wk==='undefined'||typeof postRender!=='function')return 0;
      setMode('walk');wk.x=2.5;wk.z=575;wk.yaw=0;if(typeof dnSet==='function')dnSet(14*60);
      let n=0,f=0,low=1e9;const rb=renderer.renderBufferDirect,pr=postRender;
      renderer.renderBufferDirect=function(){n++;return rb.apply(this,arguments)};
      postRender=function(){n=0;const r=pr.apply(this,arguments);if(++f>=8)low=Math.min(low,n);return r};
      const t0=Date.now();while(f<12&&Date.now()-t0<240000)await new Promise(r=>setTimeout(r,500));
      renderer.renderBufferDirect=rb;postRender=pr;return low<1e9?low:0}catch(e){return 0}}).catch(()=>0);
    let chars=0;for(const f of ['index.html','css/game.css',...fs.readdirSync(path.join(root,'js')).filter(f=>f.endsWith('.js')).map(f=>'js/'+f)])chars+=fs.statSync(path.join(root,f)).size;
    console.log(JSON.stringify({buildLogVersion:r.version,tris:r.tris,chars,loadMs,townMs,programs:r.programs,plainMB:r.plainMB,packedMB:r.packedMB,codeMs:r.codeMs,streetDraws:street,errors:errs},null,1));
    process.exitCode=errs.length?1:0}
  finally{await b.close();server.close()}});
