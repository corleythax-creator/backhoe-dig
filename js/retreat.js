// The quick start's world (cedar.html): Cedar Creek alone, under its own woods and sky. The ground's shape (cedarland.js),
// the materials and firelight (cedarart.js) and the place itself (cedar.js) are the game's own files; here are the woods,
// the sky, walking, and small stand-ins for what those files ask of the game.
//   Every material is a plain one (Lambert), and nothing here is a lamp but the sun: a full PBR material with its shadow,
//   relief and lamps is thousands of lines for the graphics driver to build before the first picture.
const T=THREE,$=s=>document.querySelector(s),canvas=$('#view'),scene=new T.Scene(),
 camera=new T.PerspectiveCamera(68,1,.045,190),renderer=new T.WebGLRenderer({canvas,antialias:false}),
 RAIN_LAYER=2,SOLIDS=[],pads=[],walkPad=(x,z,hx,hz,_,y)=>pads.push({x,z,hx,hz,y}),
 ss=(a,b,x)=>T.MathUtils.smoothstep(x,a,b),shopStd=(color,metalness=0,roughness=.9,opts={})=>{
 const m=new T.MeshLambertMaterial({color,...opts});m.userData.ft=4;return m};
// the trail's points every 1.5 m, each [x, z]
function fhDense(P,step){const out=[];for(let i=0;i<P.length-1;i++){const [ax,az]=P[i],[bx,bz]=P[i+1],n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/step));
  for(let k=0;k<n;k++)out.push([ax+(bx-ax)*k/n,az+(bz-az)*k/n])}out.push(P[P.length-1].slice());return out}
// the ground as drawn, for what is laid on it (cedar.js drawnY)
let cedarLand;
let seed=723,rand=()=>((seed=seed*16807%2147483647)/2147483647);
function baseHeight(x,z){
 const hill=ss(794,825,z)*(9+Math.sin(x*.13)*2)+ss(828,850,z)*6;
 return cedarGround(x,z,2.74+hill+.22*Math.sin(x*.46)*Math.cos(z*.34)+ss(31,69,Math.hypot(x-120,z-800))*(8+2.4*Math.sin(x*.17)+1.8*Math.cos(z*.19))+ss(819,833,z)*4);
}
// how deep the snow lies: the whole winter through here, as there is no weather of its own
const winterNow=()=>{const d=seasonDay();return d<66||d>=329},snowPack=()=>winterNow()?.8:0;
// the ground's own fine grain: soil and leaf litter, or snow with the wind's ripples in it
function groundMap(snow){
 const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');
 g.fillStyle=snow?'#f1f4f8':'#bea980';g.fillRect(0,0,512,512);
 const tones=snow?['#ffffff80','#d3dcea55','#c2cfe240','#ffffff60']:['#53351661','#73553576','#efdbab72','#3d371645'];
 for(let j=0;j<(snow?2600:3400);j++){
  const x=rand()*512,y=rand()*512;g.fillStyle=tones[j%4];
  g.beginPath();g.ellipse(x,y,1+rand()*(snow?15:6),.4+rand()*(snow?3:1.8),snow?.3*rand():rand()*Math.PI,0,Math.PI*2);g.fill();
 }
 const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
function famSign(rows,w,h,x,y,z,yaw,bg,fg){
 const c=document.createElement('canvas');c.width=512;c.height=168;const g=c.getContext('2d');
 g.fillStyle=bg;g.fillRect(0,0,512,168);g.textAlign='center';g.fillStyle=fg;g.font='bold 48px sans-serif';g.fillText(rows[0],256,72);
 g.font='34px sans-serif';g.fillText(rows[1],256,128);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
 const sign=new T.Mesh(new T.BoxGeometry(w,h,.08),cedarArt.mat(0xffffff,{map}));sign.position.set(x,y,z);sign.rotation.y=yaw;scene.add(sign);
}
const wk={x:116,z:778,yaw:0,ground:true},bar={},town={sig:0},weather={r:0},dn={t:8*3600000},
 dnMin=t=>Math.floor(t/60000)%1440,townHour=()=>dnMin(dn.t)/60,seasonDay=()=>Math.floor((Date.now()-Date.UTC(new Date().getUTCFullYear(),0,0))/86400000),
 ctxFoot=()=>true,bench={},pbS={},showMenu=()=>{},tpSet=p=>Object.assign(wk,p),tpGo=()=>{pitch=.05},dnSave=()=>{};
try{town.tent=localStorage.getItem('cedar-tent')==='yes'}catch{}
let pitch=.06,timer,actx;
function toast(s,kind,d=3200){clearTimeout(timer);$('#notice').hidden=false;$('#notice').textContent=s;timer=setTimeout(()=>$('#notice').hidden=true,d)}
function barStand(){if(bar.origin)Object.assign(wk,bar.origin);bar.origin=bar.seat=null;wk.sit=false}
function barSitDown(o){bar.origin={x:wk.x,z:wk.z,yaw:wk.yaw};bar.seat=o;Object.assign(wk,o.sp,{sit:true});pitch=-.16}
const snd={amb:true},sndGain=(v,out)=>{const g=actx.createGain();g.gain.value=v;g.connect(out);return g};
function plsIceOut(x,z,v){return {out:sndGain(v/(1+.06*Math.hypot(x-wk.x,z-wk.z)),actx.destination),t:actx.currentTime}}
function plsNoise(out,t,type,a,b,d,v,len){
 const src=actx.createBufferSource(),f=actx.createBiquadFilter(),g=sndGain(0,out);src.buffer=snd.noise;
 f.type=type;f.frequency.setValueAtTime(a,t);f.frequency.linearRampToValueAtTime(b,t+d);
 src.connect(f);f.connect(g);g.gain.linearRampToValueAtTime(v*.2,t+.04);g.gain.linearRampToValueAtTime(0,t+len+.06);src.start(t,Math.random());src.stop(t+len+.1);
}
$('#audio').onclick=async()=>{
 if(!actx){actx=new AudioContext();snd.noise=actx.createBuffer(1,actx.sampleRate*4,actx.sampleRate);
 const a=snd.noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
 const wind=actx.createBufferSource(),filter=actx.createBiquadFilter();
 wind.buffer=snd.noise;wind.loop=true;filter.type='lowpass';filter.frequency.value=380;
 wind.connect(filter);filter.connect(sndGain(.086,actx.destination));wind.start();
 }
 snd.ready=!snd.ready;if(snd.ready)await actx.resume();else await actx.suspend();$('#audio').textContent=snd.ready?'Sound on':'Sound off';
};
// The trees are pictures of the game's own spruce, red pine, oak and birch (tools/cedar_trees.js): four to a sheet, one
// sheet with snow on the boughs and bare twigs, one green. Each tree is one upright card that turns to face you, and in
// the shadow pass to face the sun.
function treeCards(){
 const map=new T.TextureLoader().load('textures/cedar_trees_'+(winterNow()?'snow':'green')+'.webp');map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const turn=m=>{m.onBeforeCompile=sh=>{sh.vertexShader='attribute float iU;\n'+sh.vertexShader
   .replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv.x=(vMapUv.x+iU)*.25;')
   .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.,1.,0.);')
   .replace('#include <begin_vertex>','vec2 cr=normalize(vec2(viewMatrix[0][0],viewMatrix[2][0]));vec3 transformed=vec3(cr.x*position.x,position.y,cr.y*position.x);')};m.customProgramCacheKey=()=>'card';return m};
 return {mat:turn(new T.MeshLambertMaterial({map,alphaTest:.4,side:T.DoubleSide})),depth:turn(new T.MeshDepthMaterial({map,alphaTest:.4,depthPacking:T.RGBADepthPacking,side:T.DoubleSide}))};
}
function tuftGeometry(){
 const p=[],c=[];
 for(let i=0;i<9;i++){
  const a=i*2.4,r=.2+rand()*.7,x=Math.cos(a),z=Math.sin(a),h=.38+rand()*.62;
  p.push(x*r-z*.09,0,z*r+x*.09,x*r+z*.09,0,z*r-x*.09,x*(r+.53),h,z*(r+.53));
  c.push(.24,.29,.19,.42,.44,.32,1,.96,.72);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();return g;
}
function woods(){
 const day=seasonDay(),autumn=day>252&&day<329,winter=winterNow();
 const land=new T.PlaneGeometry(164,164,176,176).rotateX(-Math.PI/2).translate(122,0,802),p=land.attributes.position;
 const colors=[],col=new T.Color();
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),y=baseHeight(x,z);p.setY(i,y);
  const wet=y<2.5&&Math.hypot((x-146)/9.6,(z-790)/6.6)<1.12;
  if(winter&&!wet)col.setRGB(.8,.85,.93).multiplyScalar(.93+.05*Math.sin(x*.5)*Math.cos(z*.4)+rand()*.04);
  else col.set(wet||y<2.5?0x9d895e:autumn?0xa07a3c:0x61723a).multiplyScalar(.73+.17*Math.sin(x*.8)*Math.cos(z*.7)+rand()*.22);
  colors.push(col.r,col.g,col.b);
 }
 land.setAttribute('color',new T.Float32BufferAttribute(colors,3));land.computeVertexNormals();
 cedarLand={g:land,X0:40,Z0:720,CO:164/176,NX:176,NZ:176,VX:177};
 const soil=groundMap(winter);soil.repeat.set(46,46);
 const floor=new T.Mesh(land,new T.MeshLambertMaterial({color:winter?0xffffff:0xffefdf,vertexColors:true,map:soil}));floor.receiveShadow=true;scene.add(floor);
 const path=fhDense(CEDAR_PATH,1),onPath=(x,z)=>path.some(([u,v])=>(x-u)**2+(z-v)**2<3);
 const o=new T.Object3D(),trees=[],grass=[];
 function add(list,x,y,z,w,h,d,color,kind){o.position.set(x,y,z);o.rotation.y=kind===undefined?rand()*6.28:0;o.scale.set(w,h,d);o.updateMatrix();list.push([o.matrix.clone(),color,kind])}
 const plots=new Set();
 for(let i=0;i<1450;i++){
  const x=51+rand()*144,z=730+rand()*145,y=baseHeight(x,z),h=7+rand()*14,r=.12+h*.009;
  const plot=Math.floor(x/3)*1000+Math.floor(z/3);
  if(plots.has(plot)||cedarClear(x,z,.8)||(x>107&&x<136&&z>773&&z<799)||Math.hypot(CEDAR_LOOK.x-x,CEDAR_LOOK.z-z)<6)continue;
  // Keep the sightline from both the standing and seated ridge positions open.
  const depth=CEDAR_LOOK.z-z;
  if(depth>0&&depth<54&&Math.abs(x-CEDAR_LOOK.x-depth*.3)<4+depth*.36)continue;
  plots.add(plot);
  // half spruce, a quarter red pine, the rest oak and birch; each picture as wide for its height as it was drawn
  const kind=[0,0,1,2,0,3,0,1][i%8],tone=.84+.3*rand(),tint=kind>1&&autumn?[0xe58436,0xc98f3a,0xb5602c][i%3]:0xffffff;
  const w=h*[.5,.57,1.336,.66][kind];
  add(trees,x,y-.15,z,w,h,w,new T.Color(tint).multiplyScalar(tone),kind);
  SOLIDS.push({x,z,hx:r,hz:r});
 }
 for(let i=0;i<2700;i++){
  const x=85+rand()*80,z=765+rand()*80;
  if((x>121&&x<131&&z>780&&z<789)||onPath(x,z)||(x>112&&x<120&&z>785&&z<794))continue;
  if(winter&&i%6)continue;
  const h=.09+rand()*.26;
  for(let j=0;j<3;j++){
   const u=x+rand()*.63,v=z+rand()*.63,y=baseHeight(u,v);
   if(y<2.48)continue;
   add(grass,u,y-.027,v,.145,h*(.68+rand()*.57),.145,winter?(i%2?0xb59b62:0x938451):i%2?0x98ac53:0x758e42);
  }
 }
 const card=new T.PlaneGeometry(1,1).translate(0,.5,0),cards=treeCards();
 for(const [list,geo] of [[trees,card],[grass,tuftGeometry()]]){
  const material=list===trees?cards.mat:new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  const cells=new Map(),size=list===grass?18:48;
  for(const entry of list){
    const e=entry[0].elements,key=Math.floor(e[12]/size)+','+Math.floor(e[14]/size);
    if(!cells.has(key))cells.set(key,[]);cells.get(key).push(entry);
  }
  for(const cell of cells.values()){
   const g=list===trees?geo.clone():geo,inst=new T.InstancedMesh(g,material,cell.length);
   if(list===trees){g.setAttribute('iU',new T.InstancedBufferAttribute(new Float32Array(cell.map(e=>e[2])),1));inst.customDepthMaterial=cards.depth}
   cell.forEach(([m,c],i)=>{inst.setMatrixAt(i,m);inst.setColorAt(i,col.set(c))});
   inst.castShadow=list!==grass;inst.receiveShadow=list===grass;scene.add(inst);
   inst.computeBoundingSphere();inst.userData.cut=list===grass?19:88;
  }
 }
}
function beginRetreat(){
 woods();
 const cells=scene.children.filter(o=>o.userData.cut);
 // Build a skyline reflection without rendering the entire forest six more times.
 const faces=Array.from({length:6},(_,i)=>{
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d');g.fillStyle=i===3?'#243e32':'#c4e1f1';g.fillRect(0,0,128,128);
  if(i!==2&&i!==3){
   g.fillStyle='#304d39';g.fillRect(0,64,128,64);
   for(let j=0;j<38;j++){
    const x=rand()*128;g.beginPath();g.moveTo(x-8,65);g.lineTo(x,28+rand()*31);g.lineTo(x+8,65);g.fill();
   }
  }
  return c;
 });
 const reflection=new T.CubeTexture(faces);reflection.colorSpace=T.SRGBColorSpace;reflection.needsUpdate=true;
 let pondSurface;
 const stars=new T.BufferGeometry(),points=[];
 for(let i=0;i<540;i++){
  const a=rand()*Math.PI*2,h=rand()*1.5;
  points.push(Math.sin(a)*115*Math.cos(h),115*Math.sin(h),Math.cos(a)*115*Math.cos(h));
 }
 stars.setAttribute('position',new T.Float32BufferAttribute(points,3));
 const skyStars=new T.Points(stars,new T.PointsMaterial({size:.21,fog:false}));scene.add(skyStars);

 // Color the horizon separately from the zenith without a postprocessing pass.
 const domeGeo=new T.SphereGeometry(145,32,16),domePos=domeGeo.attributes.position;
 const domeColors=new T.BufferAttribute(new Float32Array(domePos.count*3),3);
 domeGeo.setAttribute('color',domeColors);
 const dome=new T.Mesh(domeGeo,new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.BackSide,depthWrite:false}));
 dome.renderOrder=-100;scene.add(dome);
 function tintSky(h,night){
  const dawn=h<=7||h>=17,zenith=new T.Color(night?0x101931:dawn?0x7084ab:0x5389b4);
  const base=new T.Color(night?0x303953:dawn?0xfad1a0:0xdbe7e4),tint=new T.Color();
  scene.fog.color.copy(base);
  for(let i=0;i<domePos.count;i++){
   tint.copy(base).lerp(zenith,Math.pow(Math.max(0,domePos.getY(i)/145),.53));
   domeColors.setXYZ(i,tint.r,tint.g,tint.b);
  }
  domeColors.needsUpdate=true;
 }
 const sky=new T.HemisphereLight(0xfff6e4,0x8e826d,1.5),sun=new T.DirectionalLight(0xffecd0,2.25);
 scene.add(sky,sun,sun.target);scene.background=new T.Color();scene.fog=new T.FogExp2(0xd3dddc,.017);
 renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;
 Object.assign(sun.shadow.camera,{left:-28,right:28,top:28,bottom:-28,near:1,far:115});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.027;sun.shadow.bias=-.0003;sun.castShadow=true;
 const ceiling=()=>Math.min(devicePixelRatio,1.45,Math.sqrt(1800000/(innerWidth*innerHeight)));
 let scale=Math.min(1.15,ceiling()),lost=false,last=0,frames=[],ready=false,elapsed=0,goodMs=0,bad=0,
  worst=0,stalls=0,total=0,span=0,save=-1,oldHour=-1,lightX=-100,lastAction='',fallback;
 function resize(){
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(scale,ceiling()));
  renderer.setSize(innerWidth,innerHeight);
 }
 resize();addEventListener('resize',resize);
 const keys=new Set();let sx=0,sz=0;
 function releaseStick(){sx=sz=0;$('#stick i').style.transform=''}
 function stop(){keys.clear();releaseStick();last=0;frames=[];elapsed=goodMs=bad=0}
 addEventListener('blur',stop);document.addEventListener('visibilitychange',stop);
 canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();lost=true;stop();toast('Restoring graphics…','',12000);
  fallback=setTimeout(()=>{if(lost){$('#reload').hidden=false;toast('Graphics interrupted. Tap Retry.','',60000)}},6000)
 });
 canvas.addEventListener('webglcontextrestored',()=>{
  clearTimeout(fallback);$('#reload').hidden=true;scale=.8;resize();renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  last=0;lost=false;toast('Graphics restored');
 });
 $('#reload').onclick=()=>location.reload();
 // Index static colliders once. Include the player radius in each bucket.
 const grid=new Map(),key=(x,z)=>Math.floor(x/4)*1024+Math.floor(z/4);
 for(const b of SOLIDS){
  for(let x=Math.floor((b.x-b.hx-.21)/4);x<=Math.floor((b.x+b.hx+.21)/4);x++)
   for(let z=Math.floor((b.z-b.hz-.21)/4);z<=Math.floor((b.z+b.hz+.21)/4);z++){
    const k=x*1024+z;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(b);
   }
 }
 const ground=(x,z)=>{let y=baseHeight(x,z);for(const p of pads)if(Math.abs(x-p.x)<=p.hx&&Math.abs(z-p.z)<=p.hz)y=Math.max(y,p.y);return y};
 function move(dx,dz){
  let x=wk.x+dx,z=wk.z+dz;
  if(x<78||x>166||z<758||z>849)return;
  for(const s of grid.get(key(x,z))||[]){
   const a=s.hx+.21-Math.abs(x-s.x),b=s.hz+.21-Math.abs(z-s.z);
   if(a>0&&b>0){if(a<b)x+=Math.sign(x-s.x||1)*a;else z+=Math.sign(z-s.z||1)*b}
  }
  if(ground(x,z)<2.39&&x>136&&z<797&&z>783)return;
  wk.x=x;wk.z=z;
 }
 function go(x,z,yaw=0){barStand();Object.assign(wk,{x,z,yaw});pitch=-.1;lightX=-100}
 $('#dock').onclick=()=>go(139.3,790,Math.PI/2);$('#ridge').onclick=()=>{go(CEDAR_LOOK.x,CEDAR_LOOK.z-.4,Math.PI-.35);pitch=-.2};
 // (a step back from the stones, facing the fire, inside its reach: cedar.js use)
 $('#camp').onclick=()=>go(125.6,782.6,-.4);
 $('#clock').onclick=()=>{const h=[6,9,14,18,21].find(h=>h>townHour())||6;dn.t=h*3600000;toast(h+':00')};
 $('#stats').onclick=()=>$('#meter').hidden=!$('#meter').hidden;
 const action=()=>wk.sit?cedar.seated():cedar.use();
 $('#use').onclick=()=>action()?.run();
 addEventListener('keydown',e=>{if(!e.repeat&&e.code==='KeyE')$('#use').click();keys.add(e.code)});
 addEventListener('keyup',e=>keys.delete(e.code));
 function drag(el,stick){
  let id,x,y;
  el.onpointerdown=e=>{if(id!=null)return;id=e.pointerId;el.setPointerCapture(id);x=e.clientX;y=e.clientY};
  el.onpointermove=e=>{
   if(e.pointerId!==id)return;
   const dx=e.clientX-x,dy=e.clientY-y;
   if(stick){const r=Math.max(30,Math.hypot(dx,dy));sx=dx/r;sz=-dy/r;$('#stick i').style.transform='translate('+sx*25+'px,'+(-sz*25)+'px)'}
   else {wk.yaw-=dx*.005;pitch=T.MathUtils.clamp(pitch-dy*.005,-1.38,1.38);x=e.clientX;y=e.clientY}
  };
  el.onlostpointercapture=e=>{if(id===e.pointerId){id=null;if(stick)releaseStick()}};
 }
 drag(canvas,false);drag($('#stick'),true);
 function tick(dt){
  const f=sz+keys.has('KeyW')-keys.has('KeyS'),r=sx+keys.has('KeyD')-keys.has('KeyA'),v=dt*(keys.has('ShiftLeft')?5:2.8)/Math.max(1,Math.hypot(f,r));
  if(f||r){if(wk.sit)barStand();const s=Math.sin(wk.yaw),c=Math.cos(wk.yaw);const steps=Math.max(1,Math.ceil(v*Math.hypot(f,r)/.1));
   for(let i=0;i<steps;i++)move((s*f-c*r)*v/steps,(c*f+s*r)*v/steps)}
  wk.y=wk.sit?bar.seat.sp.y:ground(wk.x,wk.z);
  camera.position.set(wk.x,wk.y+(wk.sit?1.18:1.61),wk.z);camera.rotation.set(pitch,Math.PI+wk.yaw,0,'YXZ');
  cedar.tick(dt);
  const budget=scale<.7?.72:1;
  for(const o of cells)o.visible=o.boundingSphere.center.distanceToSquared(camera.position)<(budget*o.userData.cut+o.boundingSphere.radius)**2;
  if(!pondSurface)scene.traverse(o=>{if(o.material?.userData.cedarWater){pondSurface=o;o.material.envMap=reflection}});
  skyStars.position.copy(camera.position);dome.position.copy(camera.position);

  if(town.sig!==save){save=town.sig;try{localStorage.setItem('cedar-tent',town.tent?'yes':'no')}catch{}}
  const label=action()?.lbl||'';
  if(label!==lastAction){$('#use').hidden=!label;$('#use').textContent=label;lastAction=label}
  const seatLabel=wk.sit?'Stand':'Sit';if($('#cedarSit').textContent!==seatLabel)$('#cedarSit').textContent=seatLabel;
  const h=townHour();
  if(h!==oldHour||Math.abs(lightX-wk.x)>15||Math.abs(sun.target.position.z-wk.z)>15){
   if(pondSurface)pondSurface.material.reflectivity=h>19||h<6?.05:.42;
   lightX=wk.x;oldHour=h;const d=Math.max(0,Math.sin((h-5.8)*Math.PI/13)),night=h>19||h<6;
   scene.background.set(night?0x192744:d<.32?0xf1bb90:0xbed9eb);tintSky(h,night);
   skyStars.visible=night;
   sky.intensity=.32+1.48*d;sun.intensity=night?.18:.85+1.9*d;
   sun.position.set(wk.x+(h<12?-29:29),wk.y+14+35*d,wk.z-22);sun.target.position.set(wk.x,wk.y,wk.z);
   renderer.shadowMap.needsUpdate=true;
  }
 }
 function loop(now){
  if(lost||renderer.getContext().isContextLost()||document.hidden)return;
  const ms=last?now-last:0;last=now;
  // Bound long pauses but retain real walking speed through ordinary hitches.
  tick(Math.min(.25,ms/1000));renderer.render(scene,camera);
  if(!ready){ready=true;canvas.classList.add('on');toast('Drag to look · Stick or WASD to walk · E to interact',null,4800)}
  if(ms<=0)return;
  elapsed+=ms;span+=ms;frames.push(ms);total++;worst=Math.max(worst,ms);if(ms>50)stalls++;
  bad=ms>=75?bad+1:0;
  if(elapsed<850&&bad<2)return;
  frames.sort((a,b)=>a-b);
  const n=frames.length,p=frames[Math.ceil(.95*n)-1],fps=n*1000/elapsed;
  const meter=$('#meter');
  if(!meter.hidden)meter.textContent=fps.toFixed(1)+' FPS · p95 '+p.toFixed(1)+' ms · '+renderer.info.render.calls+' draws · '+canvas.width+'×'+canvas.height+
    '\nSession '+(total*1000/span).toFixed(1)+' FPS · '+stalls+' >50 ms · worst '+worst.toFixed(0)+' ms';
  goodMs=fps>=58&&p<18?goodMs+elapsed:0;
  const cap=ceiling(),floor=Math.min(.55,cap);
  let next=scale;
  if(bad>=2)next=scale*.62;
  else if(n>=4&&fps<52&&p>20)next=scale*(fps<34?.77:.91);
  else if(goodMs>=7500)next=scale+.07;
  next=T.MathUtils.clamp(next,floor,cap);
  if(Math.abs(next-scale)>.005){scale=next;resize();goodMs=0}
  frames.length=0;elapsed=0;
 }
 tick(0);
 // the shaders built side by side while the notice still shows, then the first picture
 const start=()=>renderer.setAnimationLoop(loop);
 renderer.compileAsync(scene,camera).then(start,start);
}
