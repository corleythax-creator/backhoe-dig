// Standalone entry. Keep the same cabin, actions, terrain profile and trail as the island.
const T=THREE,$=s=>document.querySelector(s),canvas=$('#view'),scene=new T.Scene(),
 camera=new T.PerspectiveCamera(68,1,.045,190),renderer=new T.WebGLRenderer({canvas,antialias:false}),
 RAIN_LAYER=2,SOLIDS=[],pads=[],walkPad=(x,z,hx,hz,_,y)=>pads.push({x,z,hx,hz,y}),
 ss=(a,b,x)=>T.MathUtils.smoothstep(x,a,b),shopStd=(color,metalness=0,roughness=.9,opts={})=>{
 const m=new T.MeshStandardMaterial({color,metalness,roughness,...opts});m.userData.ft=4;return m};
const CEDAR_PATH=[[30,770],[46,775],[57,770],[74,777],[88,774],[100,781],[109,779],[116,783],[122,781],[128,782],[134,785],[135,790],[133,797],[138,804],[131,810],[119,813],[127,820],[121,824],[111,830],[102,828],[97,833]];
function cedarX(z){return 146+1.1*Math.sin((z-794)*0.44)}
function cedarLevel(z){return 2.55+(z-794)*0.12+1.45*ss(799,800,z)+Math.max(0,z-802)*0.17}
function cedarGround(x,z,y){
  if(z<780||z>823||x<110||x>162)return y;
  const flat=(cx,cz,w,d,h)=>{const r=Math.max(Math.abs(x-cx)-w,Math.abs(z-cz)-d);if(r<2)y=h+(y-h)*ss(0,2,r)};
  flat(116,790,3.9,4.6,3);flat(126,785,3.4,2.9,2.35);
  flat(133.5,790,2,1.6,2.55);
  const r=Math.hypot((x-146)/9,(z-790)/6);
  if(r<1.55)y=1.77+0.93*ss(0.56,1.09,r)+(y-2.7)*ss(1.09,1.55,r);
  if(z>=794&&z<818){
    const u=Math.abs(x-cedarX(z)),k=ss(794,796,z)*(1-ss(815,818,z));
    if(u<3.4)y+=(cedarLevel(z)-0.26+0.65*ss(0.55,1.55,u)-y)*k*(1-ss(1.55,3.4,u));
  }
  return y;
}
function fhStrip(K,mat,P,u0,u1,lift){const Q=[],n=P.length,tri=(a,b,c)=>{if((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])<0)[b,c]=[c,b];Q.push(...a,...b,...c)};
  const at=(i,u)=>{
    // Shared vertices keep the worn edges continuous between neighboring segments.
    u*=1+.094*Math.sin(i*.49)+.064*Math.cos(i*1.83+Math.sign(u));
    const a=P[Math.max(0,i-1)],b=P[Math.min(n-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,x=P[i][0]-(b[1]-a[1])/l*u,z=P[i][1]+(b[0]-a[0])/l*u;return [x,baseHeight(x,z)+lift,z]};
  for(let i=0;i<n-1;i++){const a=at(i,u0),b=at(i,u1),c=at(i+1,u0),d=at(i+1,u1);tri(a,c,b);tri(b,c,d)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(Q,3));K.put(mat,g)}
// the trail's points every 1.5 m, each [x, z]
function fhDense(P,step){const out=[];for(let i=0;i<P.length-1;i++){const [ax,az]=P[i],[bx,bz]=P[i+1],n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/step));
  for(let k=0;k<n;k++)out.push([ax+(bx-ax)*k/n,az+(bz-az)*k/n])}out.push(P[P.length-1].slice());return out}
function shopKit(){const parts=new Map(),O=new THREE.Object3D(),n=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3();O.rotation.order='YXZ';
  function put(mat,g,x,y,z,ry,rx){O.position.set(x||0,y||0,z||0);O.rotation.set(rx||0,ry||0,0);O.updateMatrix();
    if(g.index)g=g.toNonIndexed();g.applyMatrix4(O.matrix);const P=g.attributes.position.array,t=1/(mat.userData.ft*0.3048),uv=new Float32Array(P.length/3*2);
    for(let i=0;i<P.length;i+=9){a.set(P[i+3]-P[i],P[i+4]-P[i+1],P[i+5]-P[i+2]);b.set(P[i+6]-P[i],P[i+7]-P[i+1],P[i+8]-P[i+2]);n.crossVectors(a,b);
      const ax=Math.abs(n.x),ay=Math.abs(n.y),az=Math.abs(n.z);
      for(let k=0;k<3;k++){const q=i+k*3,o=(i/3+k)*2;if(ay>=ax&&ay>=az){uv[o]=P[q]*t;uv[o+1]=P[q+2]*t}else if(ax>=az){uv[o]=P[q+2]*t;uv[o+1]=P[q+1]*t}else{uv[o]=P[q]*t;uv[o+1]=P[q+1]*t}}}
    g.setAttribute('uv',new THREE.BufferAttribute(uv,2));if(!parts.has(mat))parts.set(mat,[]);parts.get(mat).push(g)}
  return {put,box:(mat,w,h,d,x,y,z,ry,rx)=>put(mat,new THREE.BoxGeometry(w,h,d),x,y,z,ry,rx),
    cyl:(mat,r,h,x,y,z)=>put(mat,new THREE.CylinderGeometry(r,r,h,10),x,y,z),
    // a sheet lying on the ground, lift above it, x0 to x1 by z0 to z1
    sheet:(mat,x0,x1,z0,z1,lift)=>{const g=new THREE.PlaneGeometry(x1-x0,z1-z0,Math.max(1,Math.round((x1-x0)/2)),Math.max(1,Math.round((z1-z0)/2)));g.rotateX(-Math.PI/2);
      const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i)+(x0+x1)/2,z=p.getZ(i)+(z0+z1)/2;p.setXYZ(i,x,baseHeight(x,z)+lift,z)}put(mat,g)},
    add(to){for(const [mat,list] of parts){let n=0;for(const g of list)n+=g.attributes.position.count;const P=new Float32Array(n*3),U=new Float32Array(n*2);let o=0;
      for(const g of list){P.set(g.attributes.position.array,o*3);U.set(g.attributes.uv.array,o*2);o+=g.attributes.position.count;g.dispose()}
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(P,3));geo.setAttribute('uv',new THREE.BufferAttribute(U,2));geo.computeVertexNormals();geo.computeBoundingSphere();
      const m=new THREE.Mesh(geo,mat);m.castShadow=true;m.receiveShadow=true;m.layers.enable(RAIN_LAYER);(to||scene).add(m)}}}}
let seed=723,rand=()=>((seed=seed*16807%2147483647)/2147483647);
function baseHeight(x,z){
 const hill=ss(794,825,z)*(9+Math.sin(x*.13)*2)+ss(828,850,z)*6;
 return cedarGround(x,z,2.74+hill+.22*Math.sin(x*.46)*Math.cos(z*.34)+ss(31,69,Math.hypot(x-120,z-800))*(8+2.4*Math.sin(x*.17)+1.8*Math.cos(z*.19))+ss(819,833,z)*4);
}
const surfaces={};
function shopLib(id){
 if(surfaces[id])return surfaces[id];
 const c=document.createElement('canvas');c.width=c.height=512;
 const g=c.getContext('2d'),wood=id==='planks',stone=id==='flagstone',roof=id==='shingles';
 g.fillStyle=id==='dirt2'?'#bea980':wood?'#ab774c':stone?'#867f73':roof?'#3a4340':'#937456';g.fillRect(0,0,512,512);
 if(wood||stone||roof){
  const h=wood?64:roof?32:128,w=wood?512:roof?64:170;
  for(let y=0;y<512;y+=h)for(let x=-(y/h%2)*w/2;x<512;x+=w){
   g.fillStyle='rgba(23,14,8,'+rand()*.32+')';g.fillRect(x,y,w,h);
   g.strokeStyle='#2e211b99';g.lineWidth=3;g.strokeRect(x,y,w,h);
   g.fillStyle='#ffedbb42';g.fillRect(x,y+2,w,2);
   if(wood){
    g.beginPath();g.ellipse(x+65+rand()*315,y+32,12,4,.1,0,Math.PI*2);g.fillStyle='#46200788';g.fill();
   }
   if(wood)for(let i=0;i<110;i++){
    const v=y+rand()*h;g.strokeStyle=rand()<.5?'#38190030':'#ffe3bb30';g.lineWidth=rand()*1.4;
    g.beginPath();g.moveTo(x,v);g.bezierCurveTo(x+110,v-7,x+230,v+rand()*12,x+w,v);g.stroke();
   }
  }
 }
 if(id==='dirt2')for(let j=0;j<3400;j++){
  const x=rand()*512,y=rand()*512;
  g.fillStyle=['#53351661','#73553576','#efdbab72','#3d371645'][j%4];
  g.beginPath();g.ellipse(x,y,1+rand()*6,.4+rand()*1.8,rand()*Math.PI,0,Math.PI*2);g.fill();
 }
 for(let j=0;j<18000;j++){g.fillStyle=rand()<.5?'#120e0626':'#fff1a021';g.fillRect(rand()*512,rand()*512,rand()*4,2)}
 const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 return surfaces[id]=shopStd(0xffffff,0,.89,{map,bumpMap:map,bumpScale:.016});
}
function famSign(rows,w,h,x,y,z,yaw,bg,fg){
 const c=document.createElement('canvas');c.width=512;c.height=168;const g=c.getContext('2d');
 g.fillStyle=bg;g.fillRect(0,0,512,168);g.textAlign='center';g.fillStyle=fg;g.font='bold 48px sans-serif';g.fillText(rows[0],256,72);
 g.font='34px sans-serif';g.fillText(rows[1],256,128);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
 const sign=new T.Mesh(new T.BoxGeometry(w,h,.08),shopStd(0xffffff,0,1,{map}));sign.position.set(x,y,z);sign.rotation.y=yaw;scene.add(sign);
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
// A stand of pines and broadleaf crowns. Bake the fine branch silhouettes once.
function canopyMap(pine){
 const c=document.createElement('canvas');c.width=384;c.height=512;
 const g=c.getContext('2d');
 const line=(x,y,X,Y,width,color)=>{
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
 };
 const foliage=['#859580','#bac4a6','#dce0b5','#a2b08c','#eef2ce'];
 function spray(x,y,r){
  g.fillStyle=foliage[Math.floor(rand()*5)];
  g.beginPath();g.ellipse(x,y,r,r*(.4+.36*rand()),rand()*1.6-.8,0,Math.PI*2);g.fill();
 }
 if(pine){
  line(192,506,192,12,4,'#605139');
  for(let i=0;i<78;i++){
   const t=(i+1)/79,side=i%2?1:-1,y=8+426*t;
   const span=side*(9+159*Math.pow(t,.74))*(.49+.51*rand()),lift=(rand()-.21)*54*t;
   line(192,y,192+span,y+lift,1+3*t,'#564d38');
   for(let j=0;j<29;j++){
    const f=j/29,x=192+span*f,v=y+lift*f,len=(4+rand()*23)*(1.3-.66*f);
    line(x,v,x+side*len*.6,v+len,2,'#819077');
    for(let k=0;k<4;k++)spray(x+side*len*k*.19,v+len*k*.29-3,3+rand()*5);
   }
  }
 }else{
  for(let j=0;j<32;j++){
   const a=j*2.4,r=Math.sqrt(rand()),x=192+125*r*Math.sin(a),y=217+155*r*Math.cos(a);
   line(192,500,191+(x-192)*.28,365,7,'#614e38');
   line(191+(x-192)*.28,365,x,y,4,'#6b593e');
   for(let k=0;k<125;k++){
    const b=rand()*6.28,d=rand()*50;spray(x+Math.cos(b)*d,y+Math.sin(b)*d,5+rand()*11);
   }
  }
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map;
}
function crownGeometry(){
 const g=new T.BufferGeometry(),p=[],uv=[];
 for(let i=0;i<3;i++){
  const a=i*Math.PI/3,x=Math.cos(a),z=Math.sin(a);
  for(const [u,v] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){
   p.push((u-.5)*x,v,(u-.5)*z);uv.push(u,v);
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.computeVertexNormals();return g;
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
 const day=seasonDay(),autumn=day>252&&day<329,winter=day<66||day>=329;
 const land=new T.PlaneGeometry(164,164,176,176).rotateX(-Math.PI/2).translate(122,0,802),p=land.attributes.position;
 const colors=[],col=new T.Color();
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),y=baseHeight(x,z);p.setY(i,y);
  col.set(y<2.5?0x9d895e:(winter?0x827352:autumn?0xa07a3c:0x61723a)).multiplyScalar(.73+.17*Math.sin(x*.8)*Math.cos(z*.7)+rand()*.22);colors.push(col.r,col.g,col.b);
 }
 land.setAttribute('color',new T.Float32BufferAttribute(colors,3));land.computeVertexNormals();
 const soil=shopLib('dirt2').map.clone();soil.repeat.set(46,46);soil.needsUpdate=true;
 const floor=new T.Mesh(land,new T.MeshLambertMaterial({color:0xffefdf,vertexColors:true,map:soil}));floor.receiveShadow=true;scene.add(floor);
 const path=fhDense(CEDAR_PATH,1),onPath=(x,z)=>path.some(([u,v])=>(x-u)**2+(z-v)**2<3);
 const o=new T.Object3D(),trunks=[],pines=[],oaks=[],grass=[];
 function add(list,x,y,z,w,h,d,color){o.position.set(x,y,z);o.rotation.y=rand()*6.28;o.scale.set(w,h,d);o.updateMatrix();list.push([o.matrix.clone(),color])}
 const plots=new Set();
 for(let i=0;i<1450;i++){
  const x=51+rand()*144,z=730+rand()*145,y=baseHeight(x,z),h=7+rand()*14,r=.12+h*.009;
  const plot=Math.floor(x/3)*1000+Math.floor(z/3);
  if(plots.has(plot)||(x>107&&x<136&&z>773&&z<799)||(z>781&&z<818&&x>134&&x<158)||onPath(x,z)||Math.hypot(96-x,834-z)<5)continue;
  // Keep the sightline from both the standing and seated ridge positions open.
  const depth=833-z;
  if(depth>0&&depth<54&&Math.abs(x-97-depth*.45)<5+depth*.32)continue;
  plots.add(plot);
  const oak=i%4===0,width=h*(oak?.64:.36+rand()*.15);
  add(trunks,x,y+h*.34-.55,z,r,h*.68+1.1,r,[0x635142,0x584338,0x756457][i%3]);
  SOLIDS.push({x,z,hx:r,hz:r});
  const tint=oak?(autumn?0xe58436:winter?0x887752:0x819644):[0x42634d,0x587855,0x305345,0x618057,0x455e3b][i%5];
  const base=oak?.28:.13+rand()*.22;
  add(oak?oaks:pines,x,y+h*base,z,width,h*(1-base),width,tint);
 }
 for(let i=0;i<2700;i++){
  const x=85+rand()*80,z=765+rand()*80;
  if((x>121&&x<131&&z>780&&z<789)||onPath(x,z)||(x>112&&x<120&&z>785&&z<794))continue;
  const h=.09+rand()*.26;
  for(let j=0;j<3;j++){
   const u=x+rand()*.63,v=z+rand()*.63,y=baseHeight(u,v);
   if(y<2.48)continue;
   add(grass,u,y-.027,v,.145,h*(.68+rand()*.57),.145,winter?(i%2?0xb59b62:0x938451):i%2?0x98ac53:0x758e42);
  }
 }
 const crown=crownGeometry();
 const bark=shopLib('dirt2').map.clone();bark.repeat.set(3,1);bark.needsUpdate=true;
 for(const [list,geo] of [[trunks,new T.CylinderGeometry(.33,1,1,7,1,true)],[pines,crown],[oaks,crown],[grass,tuftGeometry()]]){
  const material=list===trunks?new T.MeshLambertMaterial({map:bark}):list===grass?
    new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}):
    new T.MeshLambertMaterial({side:T.DoubleSide,map:canopyMap(list===pines),alphaTest:.42});
  const cells=new Map(),size=list===grass?18:48;
  for(const entry of list){
    const e=entry[0].elements,key=Math.floor(e[12]/size)+','+Math.floor(e[14]/size);
    if(!cells.has(key))cells.set(key,[]);cells.get(key).push(entry);
  }
  for(const cell of cells.values()){
   const inst=new T.InstancedMesh(geo,material,cell.length);
   cell.forEach(([m,c],i)=>{inst.setMatrixAt(i,m);inst.setColorAt(i,col.set(c))});
   inst.castShadow=list!==grass;inst.receiveShadow=list===trunks||list===grass;scene.add(inst);
   inst.computeBoundingSphere();inst.userData.cut=list===grass?19:72;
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
 const porch=new T.PointLight(0xffbc66,3.4,6);
 porch.position.set(116,5,786.4);scene.add(porch);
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
 const sky=new T.HemisphereLight(0xfff6e4,0x8e826d,1.5),sun=new T.DirectionalLight(0xffdda3,2.25);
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
 $('#dock').onclick=()=>go(139.3,790,Math.PI/2);$('#ridge').onclick=()=>{go(97,832.5,Math.PI-.43);pitch=-.24};
 $('#camp').onclick=()=>go(126,782,.4);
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
   if(pondSurface)pondSurface.material.envMapIntensity=h>19||h<6?.04:.65;
   lightX=wk.x;oldHour=h;const d=Math.max(0,Math.sin((h-5.8)*Math.PI/13)),night=h>19||h<6;
   scene.background.set(night?0x192744:d<.32?0xf1bb90:0xbed9eb);tintSky(h,night);
   skyStars.visible=night;porch.intensity=night?6:1.25;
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
  if(!ready){ready=true;toast('Drag to look · Stick or WASD to walk · E to interact',null,4800)}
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
 tick(0);renderer.setAnimationLoop(loop);
}
