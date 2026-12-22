#!/usr/bin/env node
// Looks at the Victorian house on its own, headless, in seconds (the whole game takes minutes):
//   NODE_PATH=$(npm root -g) node tools/victorian/view/view.cjs OUTDIR views.json     views: [{n: name, at: [x,y,z],
//     to: [x,y,z] in house space, h: hour (kept till the next), snow: 0 to 1, fov}]
//   NODE_PATH=$(npm root -g) node tools/victorian/view/view.cjs --mirrors    takes the looking-glasses' pictures again
//     (textures/victorian/mirrors.jpg; prints the numbers for MB in js/victorian.js): after changing the rooms or the light
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');const R=path.resolve(__dirname,'../../..'),[A,B]=process.argv.slice(2);
const T={'.html':'text/html','.js':'text/javascript','.jpg':'image/jpeg','.json':'application/json','.webp':'image/webp'};
const s=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]),f=u.startsWith('/three/')?path.join(__dirname,'../node_modules/three',u.slice(7)):u.startsWith('/view')?path.join(__dirname,path.basename(u)):path.join(R,u);
  if(!f.startsWith(R)||!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
s.listen(0,async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:1000,height:600}});
  p.on('pageerror',e=>console.log('ERROR',e.message.slice(0,1500)));p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/ReadPixels/.test(m.text()))console.log(m.text().slice(0,1800))});
  await p.goto(`http://localhost:${s.address().port}/view.html`);
  await p.evaluate(async()=>{setHour(13);camera.position.copy(victorian.at(0,2,14));for(let i=0;i<600&&victorian.step<2&&victorian.S.err<2;i++){victorian.tick(.03);await new Promise(r=>setTimeout(r,50))}await new Promise(r=>setTimeout(r,2500))});
  const save=(f,u)=>fs.writeFileSync(f,Buffer.from(u.split(',')[1],'base64'));
  if(A==='--mirrors'){const r=await p.evaluate(()=>takeMirrors());save(path.join(R,'textures/victorian/mirrors.jpg'),r.u);console.log('MB',JSON.stringify(r.lum))}
  else for(const v of JSON.parse(fs.readFileSync(B))){const r=await p.evaluate(v=>shot(v),v);save(path.join(A,`m_${v.n}.jpg`),r.u);console.log(v.n,r.ms+' ms',r.calls+' draws',r.tris+' triangles',r.programs+' shaders')}
  await b.close();s.close()});
