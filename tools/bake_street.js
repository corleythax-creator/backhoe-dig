// Bakes the street the town's shop windows reflect (idea 28; forgetown.js stBake): the game headless on Ultra, a 360°
// picture of Main Street from the middle of the street at eye height, by day and by night, saved as two equirect JPEGs
// (textures/street_env_day.jpg, _night.jpg) and textures/street_env.json (where it was taken, and the scale each
// picture was stored at: the scene is brighter than 1 in places, so it is scaled to fit and scaled back when shown).
// The game never draws the scene a second time for its glass (that froze the owner's PC, stProbe); it loads these.
// Run it again when Main Street changes:
//   FORGE_LOCAL=../forge-studio NODE_PATH=$(npm root -g) node tools/play.js --boot 8000 --steps tools/bake_street.js
const fs=require('fs'),path=require('path');
const AT={x:0,z:655,h:1.7},TIMES=[['day',14],['night',22]];
module.exports=async(page)=>{const out={x:AT.x,z:AT.z,h:AT.h,k:{}};
  await page.evaluate(()=>{ultraGuardOff=true;setGfx('ultra');setWeather('dry');weather.r=0;
    viewPin={};viewPinApply=()=>{camera.position.set(0,hAt(0,655)+1.7,655);camera.lookAt(0,hAt(0,655)+1.7,600)};firstCam=true});
  // the town's buildings come from the Forge after the rest: wait for them to be placed and drawn
  for(let i=0;i<120;i++){await page.waitForTimeout(5000);if(await page.evaluate('!!(bf.lots&&bf.lots.length&&!loadHold())'))break}
  await page.waitForTimeout(60000);
  for(const [name,t] of TIMES){
    await page.evaluate(t=>dnSet(t*60),t);
    for(let i=0;i<60;i++){await page.waitForTimeout(5000);if(!await page.evaluate('loadHold()'))break}
    await page.waitForTimeout(20000);
    const r=await page.evaluate(a=>{const n=512,cube=new THREE.WebGLCubeRenderTarget(n,{type:THREE.HalfFloatType}),cc=new THREE.CubeCamera(0.3,20000,cube);
      cc.position.set(a.x,surfAt(a.x,a.z)+a.h,a.z);cc.updateMatrixWorld();
      const hide=[tufts,turfGroup,...brushIMs].filter(o=>o&&o.visible);hide.forEach(o=>o.visible=false);
      const W=1024,H=512,rt=new THREE.WebGLRenderTarget(W,H,{type:THREE.FloatType});
      try{cc.update(renderer,scene)}finally{hide.forEach(o=>o.visible=true)}
      // the cube unrolled the way three.js reads an equirect picture (equirectUv: u by atan(z, x), v by asin(y))
      const m=new THREE.ShaderMaterial({uniforms:{tC:{value:cube.texture}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}',
        fragmentShader:'uniform samplerCube tC;varying vec2 vUv;void main(){float a=(vUv.x-0.5)*6.2831853,e=(vUv.y-0.5)*3.1415927;\n'+
          'vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a));gl_FragColor=vec4(textureCube(tC,d).rgb,1.0);}',depthTest:false,depthWrite:false});
      const q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m),s=new THREE.Scene();q.frustumCulled=false;s.add(q);
      const t0=renderer.getRenderTarget(),tm=renderer.toneMapping;renderer.setRenderTarget(rt);renderer.render(s,camera);renderer.setRenderTarget(t0);
      const px=new Float32Array(W*H*4);renderer.readRenderTargetPixels(rt,0,0,W,H,px);cube.dispose();rt.dispose();m.dispose();
      // stored scaled so the brightest 2% just clip
      let sum=0;for(let i=0;i<px.length;i+=4)sum+=px[i+1];console.error("bake mean g "+sum/(W*H));const mx=[];for(let i=0;i<px.length;i+=16)mx.push(Math.max(px[i],px[i+1],px[i+2]));mx.sort((a,b)=>a-b);
      const top=Math.max(1e-4,mx[Math.floor(mx.length*0.98)]),sc=0.95/top;
      const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d'),im=g.createImageData(W,H);
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=((H-1-y)*W+x)*4,o=(y*W+x)*4;
        for(let c=0;c<3;c++){const v=Math.min(1,Math.max(0,px[i+c]*sc));im.data[o+c]=Math.round(255*(v<=0.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-0.055))}im.data[o+3]=255}
      g.putImageData(im,0,0);return {url:cv.toDataURL('image/jpeg',0.86),k:1/sc}},AT);
    fs.writeFileSync(path.join(__dirname,'..','textures','street_env_'+name+'.jpg'),Buffer.from(r.url.split(',')[1],'base64'));
    out.k[name]=+r.k.toFixed(4)}
  fs.writeFileSync(path.join(__dirname,'..','textures','street_env.json'),JSON.stringify(out)+'\n');
  return out};
