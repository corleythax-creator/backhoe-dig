// The quick start's opening pictures (textures/cedar_still_snow.webp, _green.webp): its own first view, in winter and in
// leaf. Take them again when that view changes: node tools/cedar_still.cjs <folder of three@0.180.0>
const fs=require('fs'),path=require('path'),{open,root}=require('./quickstart.cjs');
(async()=>{await Promise.all([['snow','2026-12-20'],['green','2026-06-20']].map(async([name,day])=>{
  const q=await open({three:process.argv[2],date:day+'T18:00:00Z'});
  try{await q.page.goto(q.url+'cedar.html');await q.page.waitForSelector('canvas.on',{state:'attached'});await q.page.waitForTimeout(6000);
    const u=await q.page.evaluate(()=>{renderer.setAnimationLoop(null);renderer.setPixelRatio(1);renderer.shadowMap.needsUpdate=true;renderer.render(scene,camera);return canvas.toDataURL('image/webp',.8)});
    fs.writeFileSync(path.join(root,'textures',`cedar_still_${name}.webp`),Buffer.from(u.split(',')[1],'base64'));console.log(name,u.length*3/4|0,'bytes')}
  finally{await q.close()}}))})().catch(e=>{console.error(e);process.exit(1)});
