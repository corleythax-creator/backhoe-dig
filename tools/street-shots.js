// A fixed set of pictures, day and night, to look over before a release (item 254): the same five views every time
// (Main Street at 2 PM and 9:30 PM, the marina by day and by night, the mesa by day), taken headless on High and set
// against the last kept set, so a change that darkens the street, drops a building or washes out the night shows up
// as a number and a pair of pictures before the owner sees it.
//   NODE_PATH=$(npm root -g) node tools/play.js --gfx0 high --steps tools/street-shots.js
//   STREET_KEEP=1 ... the same, and the new set becomes the kept one (after a release whose pictures are meant)
// New pictures go to tools/street/new/, the kept set is tools/street/*.jpg (not deployed: .vercelignore). The result
// lists each view's difference from the kept picture: the mean change of a pixel, 0 to 255, at 96 x 54. People, cars,
// clouds and the software renderer's own noise move it by 2 to 6; a view over about 12 wants a look. It takes 10 to 20
// minutes (the town's buildings arrive first; a frame takes a second or more here). Not part of release.py.
const fs=require('fs'),path=require('path');
const DIR=path.join(__dirname,'street'),NEW=path.join(DIR,'new');
const VIEWS=[['main-street-2pm',2.5,575,0,14*60],['main-street-930pm',2.5,575,0,21.5*60],['marina-2pm',105,470,1.9,14*60],['marina-930pm',105,470,1.9,21.5*60],['mesa-2pm',6,14,2.4,14*60]];
module.exports=async(page)=>{fs.mkdirSync(NEW,{recursive:true});
  await page.waitForFunction(()=>typeof bf==='undefined'||(bf.ready&&bf.done!==false),null,{timeout:25*60000,polling:2000}).catch(()=>{});
  await page.waitForFunction(()=>typeof loadHold!=='function'||!loadHold(),null,{timeout:10*60000,polling:2000}).catch(()=>{});
  const out={views:{}};
  for(const [name,x,z,yaw,min] of VIEWS){
    // stand there at that hour, in fair weather, and let 10 frames go by (the first few still fade things in)
    await page.evaluate(async([x,z,yaw,min])=>{setMode('walk');wk.x=x;wk.z=z;wk.yaw=wk.view=yaw;if(typeof wkFloor==='function')wk.y=wkFloor(x,z,0,1e9);dnSet(min);if(typeof dn==='object')dn.run=false;
      if(typeof setWeather==='function'){setWeather('dry',false);weather.r=0;weather.c=0.18}
      let f=0;const pr=postRender;postRender=function(){f++;return pr.apply(this,arguments)};const t0=Date.now();
      while(f<10&&Date.now()-t0<300000)await new Promise(r=>setTimeout(r,500));postRender=pr},[x,z,yaw,min]);
    const file=path.join(NEW,name+'.jpg');await page.screenshot({path:file,type:'jpeg',quality:72,timeout:240000});
    const old=path.join(DIR,name+'.jpg');
    if(fs.existsSync(old))out.views[name]=await page.evaluate(async([a,b])=>{const px=async s=>{const i=new Image();i.src='data:image/jpeg;base64,'+s;await i.decode();const c=document.createElement('canvas');c.width=96;c.height=54;
        const g=c.getContext('2d');g.drawImage(i,0,0,96,54);return g.getImageData(0,0,96,54).data};
      const A=await px(a),B=await px(b);let d=0,la=0,lb=0;for(let k=0;k<A.length;k+=4){d+=Math.abs(A[k]-B[k])+Math.abs(A[k+1]-B[k+1])+Math.abs(A[k+2]-B[k+2]);la+=A[k]+A[k+1]+A[k+2];lb+=B[k]+B[k+1]+B[k+2]}
      const n=A.length/4*3;return {diff:+(d/n).toFixed(1),brightness:[+(lb/n).toFixed(0),+(la/n).toFixed(0)]}},[fs.readFileSync(file).toString('base64'),fs.readFileSync(old).toString('base64')]);
    else out.views[name]='no kept picture yet';
    if(process.env.STREET_KEEP)fs.copyFileSync(file,old)}
  out.shaders=await page.evaluate(()=>renderer.info.programs.length);out.kept=!!process.env.STREET_KEEP;return out};
