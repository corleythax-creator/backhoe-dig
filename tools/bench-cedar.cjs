// Run with Playwright installed and the site served locally.
// node tools/bench-cedar.cjs http://localhost:8080/cedar.html
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch();
 try{
  for(const [width,height,deviceScaleFactor] of [[844,390,3],[1440,810,1]]){
   const page=await browser.newPage({viewport:{width,height},deviceScaleFactor,hasTouch:deviceScaleFactor>1});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
   await page.goto(process.argv[2]||'http://localhost:8080/cedar.html');
   await page.waitForFunction(()=>typeof renderer!=='undefined'&&renderer.info.render.frame>0);
   console.log({width,readyMs:await page.evaluate(()=>performance.now())});
   for(const id of ['cedarGo','camp','dock','ridge','cedarGo']){
    const result=await page.evaluate(async id=>{
     const times=[];let last=performance.now();document.getElementById(id).click();
     for(let i=0;i<180;i++){
      await new Promise(ok=>requestAnimationFrame(ok));
      const t=performance.now();times.push(t-last);last=t;
      if(i===30)wk.yaw+=.4;
     }
     const first=times[0];times.sort((a,b)=>a-b);
     return {first,fps:180000/times.reduce((a,b)=>a+b),p95:times[170],worst:times[179],stalls:times.filter(t=>t>50).length,draws:renderer.info.render.calls,ratio:renderer.getPixelRatio()};
    },id);
    console.log(id,result);await page.screenshot({path:'cedar-'+width+'-'+id+'.png'});
   }
   await page.evaluate(()=>{
    const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_lose_context');
    if(!ext)throw Error('Context loss test unsupported');
    canvas.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),350),{once:true});
    ext.loseContext();
   });
   await page.waitForFunction(()=>document.querySelector('#notice').textContent==='Graphics restored');
   await page.waitForFunction(()=>renderer.info.render.frame>4&&!renderer.getContext().isContextLost());
   assert.deepEqual(errors,[]);await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
