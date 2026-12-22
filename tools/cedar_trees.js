// The quick start's trees (js/retreat.js treeCards): pictures of the game's own spruce, red pine, oak and birch, four to a
// sheet, with snow on them and in leaf. Remakes textures/cedar_trees_snow.webp and _green.webp from trees.js's models:
//   NODE_PATH=$(npm root -g) node tools/play.js --steps tools/cedar_trees.js
const fs=require('fs'),path=require('path');
const draw=()=>{const W=1024,H=2048,out={},R=renderer,sc=new THREE.Scene(),sun=new THREE.DirectionalLight(0xffffff,2.1);
  sun.position.set(-4,7,11);sc.add(sun,new THREE.HemisphereLight(0xe8f0ff,0x9a9284,3.4));
  const S=SEASON_U.uSeason.value,was={w:S.w,tone:R.toneMapping,rt:R.getRenderTarget(),ac:R.autoClear,cc:R.getClearColor(new THREE.Color()),ca:R.getClearAlpha(),sh:R.shadowMap.autoUpdate};
  const rt=new THREE.WebGLRenderTarget(W,H,{samples:4});R.shadowMap.autoUpdate=false;R.autoClear=true;R.toneMapping=THREE.NoToneMapping;
  for(const snow of [1,0]){const cv=document.createElement('canvas');cv.width=2048;cv.height=1024;const g=cv.getContext('2d');g.imageSmoothingQuality='high';S.w=snow?0.6:0;let col=0;
    // species (TREE_SP), and how wide and tall a picture is taken, in its own height
    for(const [k,w,h] of [[0,0.52,1.04],[1,0.6,1.05],[2,1.55,1.16],[4,0.76,1.15]]){const sp=TREE_SP[k],leafy=sp.t==='leafy',hh=sp.h*h,ww=sp.h*w;for(const o of sc.children.filter(o=>o.isMesh))sc.remove(o);
      sp.hi.forEach((m,i)=>{const G=m.geometry.clone();if(i)G.setAttribute('iBare',new THREE.InstancedBufferAttribute(new Float32Array([leafy&&snow?0.93:0]),1));
        const im=new THREE.InstancedMesh(G,m.material,1);im.setMatrixAt(0,new THREE.Matrix4());if(i)im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(leafy?snow?[0.6,0.5,0.4]:[0.7,0.8,0.5]:[0.72,0.8,0.66]),3);im.frustumCulled=false;sc.add(im)});
      const cam=new THREE.OrthographicCamera(-ww/2,ww/2,hh,0,0.1,100);cam.position.set(0,0,40);cam.layers.enableAll();cam.updateMatrixWorld();
      R.setRenderTarget(rt);R.setClearColor(leafy?0x4a4036:snow?0x77807a:0x2b3a24,0);R.clear();R.render(sc,cam);
      const px=new Uint8Array(W*H*4),c=document.createElement('canvas');R.readRenderTargetPixels(rt,0,0,W,H,px);c.width=W;c.height=H;
      const x=c.getContext('2d'),d=x.createImageData(W,H),up=Array.from({length:256},(_,i)=>255*Math.min(1,i/255*(snow?1.25:1.7))**(1/2.2));
      for(let r=0;r<H;r++)for(let q=0;q<W*4;q++){const v=px[(H-1-r)*W*4+q];d.data[r*W*4+q]=q%4===3?v:up[v]}
      x.putImageData(d,0,0);g.drawImage(c,col++*512,0,512,1024)}
    out[snow?'snow':'green']=cv.toDataURL('image/webp',0.82)}
  S.w=was.w;R.toneMapping=was.tone;R.setRenderTarget(was.rt);R.autoClear=was.ac;R.setClearColor(was.cc,was.ca);R.shadowMap.autoUpdate=was.sh;rt.dispose();return out};
module.exports=async page=>{const out=await page.evaluate(draw);
  for(const k in out)fs.writeFileSync(path.join(__dirname,'..','textures','cedar_trees_'+k+'.webp'),Buffer.from(out[k].split(',')[1],'base64'));return Object.keys(out)};
