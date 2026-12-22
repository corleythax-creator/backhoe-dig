// A local copy of the site for checking the quick start (cedar.html) headless, with three.js from an npm copy.
//   open({three, file, date}) -> {browser, page, url, close}; file(rel, text) may hand back other contents for a file
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const root=path.join(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg','.css':'text/css'};
exports.root=root;
exports.open=async({three,file,date,size={width:1980,height:900}})=>{
  const srv=http.createServer((q,r)=>{const rel=decodeURIComponent(new URL(q.url,'http://x').pathname).slice(1),head={'Content-Type':types[path.extname(rel)]||'application/octet-stream','Cache-Control':'no-cache'};
    if(rel.startsWith('three/')){const f=path.join(three,'build',path.basename(rel));if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,head);return r.end(fs.readFileSync(f))}
    const f=path.join(root,rel),own=file&&file(rel);if(own==null&&(!fs.existsSync(f)||fs.statSync(f).isDirectory())){r.writeHead(404);return r.end()}
    let b=own!=null?own:fs.readFileSync(f);if(rel==='cedar.html')b=String(b).replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\/build\//,'/three/');
    r.writeHead(200,head);r.end(b)});
  await new Promise(r=>srv.listen(0,r));
  const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),ctx=await browser.newContext({viewport:size}),page=await ctx.newPage();
  page.setDefaultTimeout(170000);if(date)await page.clock.setFixedTime(new Date(date));
  return {browser,page,url:`http://localhost:${srv.address().port}/`,close:async()=>{await browser.close();srv.close()}}};
