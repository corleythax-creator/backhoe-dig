// Corley's Island: bind the offline bodies to the game's rigs. Existing controls,
// cargo, seats and physics retain their original parents. Until *all* resources
// arrive the original body stays in use, including when offline.
const islandFleet=(()=>{
 const T=THREE,rigs=[],extras=[],packs={},pivot=new T.Object3D();
 const axles={pickup:[.86,1.85,.41],atv:[.47,.64,.312],golf:[.50,.82,.23],kart:[.52,.52,.14,-.53,.15]};
 let clock=0,pressure=0,slow=0,stable=0,materials;
 function init(){
  for(const h of hvs)if(axles[h.k]){
   // Only the two simple shell meshes (body and glass), never a load, steering wheel or instrument panel.
   const shell=h.g.children.filter(m=>m.isMesh&&(m.material===famMat||m.material===hvGlassMat));
   rigs.push({h,shell,copies:{},angle:0,active:null})
  }
  for(const h of hvs)if(['semi','dozer','loader','backhoe'].includes(h.k))
   extras.push({par:h.g,key:h.k,visible:()=>mdl.hvOn&&h.mdl&&!h.far});
  extras.push({par:house,key:'excavator',visible:()=>mdl.on},{par:tBody,key:'truck',visible:()=>mdl.trOn});
  for(const [key,par] of [['skid',skid.children[0]],['mini',hvs[mnI].mnHouse],['mower',mower]])
   extras.push({par,key,visible:()=>mdl.kitOn&&mdlSide(par).kit&&!mdlSide(par).far})
 }
 function surfaces(){
  if(materials)return materials;
  const loader=new T.TextureLoader();
  materials=Promise.all(['fleet','fleet-rm'].map(k=>loader.loadAsync('textures/'+k+'.png'))).then(([map,rm])=>{
   map.flipY=rm.flipY=false;// The game linearizes the combined sRGB map and vertex color in core.js.
   map.anisotropy=2;
   const body=new T.MeshStandardMaterial({map,metalness:1,roughness:1,metalnessMap:rm,roughnessMap:rm,vertexColors:true,envMap:skyEnv,envMapIntensity:.77});
   const window=new T.MeshStandardMaterial({color:0x8db6c5,envMap:skyEnv,envMapIntensity:.82,transparent:true,opacity:.235,depthWrite:false,roughness:.12,side:T.DoubleSide});
   window.forceSinglePass=true;
   return {body,window}
  }).catch(e=>{materials=null;throw e});
  return materials
 }
 function request(level){
  if(packs[level])return;
  const state=packs[level]={};
  const failed=()=>{if(packs[level]===state)setTimeout(()=>{if(packs[level]===state)delete packs[level]},30000)};
  mdlLoaderReady(()=>{
   const file=level==='lite'?'fleet-lite':'fleet';
   Promise.all([surfaces(),new T.GLTFLoader().loadAsync('models/'+file+'.glb')]).then(([mat,gl])=>{
    const geo={};gl.scene.traverse(o=>{if(o.isMesh)geo[o.name]=o.geometry});
    for(const k in axles)if(!geo[k]||!geo[k+'_axle0'])throw Error('Incomplete vehicle pack');
    if(!geo.kart_axle1||!geo.pickup_window||!geo.golf_window)throw Error('Missing vehicle parts');
    state.data={geo,mat};clock=0
   }).catch(failed)
  })
 }
 function mesh(parent,g,m,n=0){
  const a=n?new T.InstancedMesh(g,m,n):new T.Mesh(g,m);
  a.userData.fleet=true;a.name='fleetPart';a.receiveShadow=a.castShadow=!m.transparent;
  if(m.transparent)a.renderOrder=2;else a.layers.enable(RAIN_LAYER);
  parent.add(a);return a
 }
 function build(r,level){
  const k=r.h.k,{geo,mat}=packs[level].data,root=new T.Group();
  root.name='fleet_'+k+'_'+level;
  mesh(root,geo[k],mat.body);
  if(geo[k+'_window'])mesh(root,geo[k+'_window'],mat.window);
  const wheels=[mesh(root,geo[k+'_axle0'],mat.body,k==='kart'?2:4)];
  if(k==='kart')wheels.push(mesh(root,geo.kart_axle1,mat.body,2));
  r.h.g.add(root);return {root,wheels}
 }
 function pose(r){
  const {h,active}=r,[x,z,R,rear=-z,rr=R]=axles[h.k];
  for(const [j,w] of active.wheels.entries()){
   for(let i=0;i<w.count;i++){
    const back=j===1||i>=2,s=i%2?1:-1;
    pivot.position.set(s*x,back?rr:R,back?rear:z);
    pivot.rotation.set(s*r.angle/(back?rr:R),(s<0?Math.PI:0)-(back?0:h.steer),0,'YXZ');
    pivot.updateMatrix();w.setMatrixAt(i,pivot.matrix)
   }
   w.instanceMatrix.needsUpdate=true;
   // Rotation and steering cannot carry a wheel outside this local axle envelope.
   w.boundingSphere=w._fleetEnvelope||=new T.Sphere(new T.Vector3(0,R,0),Math.hypot(x,z)+R*1.4)
  }
  r.steer=h.steer
 }
 function swap(r,level){
  if(r.level===level)return;
  const next=level?(r.copies[level]||=build(r,level)):null;
  if(r.active)r.active.root.visible=false;
  r.level=level;r.active=next;
  for(const m of r.shell)m.visible=!next;
  if(next){next.root.visible=true;pose(r)}
  r.h.fleetBody=!!next;
  if(r.h.pb)pbPose(r.h)
 }
 function sample(f,enabled){
  if(!enabled){stable=slow=0;if(!gfxCur.auto)pressure=0;return}
  if(f<56){stable=0;if(++slow>=3){pressure=Math.min(2,pressure+1);slow=0}}
  else if(f>=59){slow=0;if(++stable>=24){pressure=Math.max(0,pressure-1);stable=0}}
  else stable=slow=0
 }
 function tick(dt){
  if(!rigs.length)init();
  const poll=(clock-=dt)<=0;
  if(poll)clock=.2;
  const lite=PHONE||!mdl.want||gfxKey==='work'||pressure>0;
  for(const r of rigs){
   const h=r.h;
   if(poll){
    const d=h.g.position.distanceToSquared(camera.position);
    const limit=(lite?52:108)*(pressure===2?.65:1)+(r.active?10:0);
    if(d<limit*limit){
     const level=lite?'lite':'full';
     if(packs[level]?.data)swap(r,level);
     else request(level)
    }else if(r.active)swap(r,null);
    if(d<160*160&&!pressure)request(lite?'lite':'full')
   }
   if(r.active&&(Math.abs(h.v)>.001||r.steer!==h.steer)){
    r.angle+=dt*h.v;pose(r)
   }
  }
  if(!poll)return;
  const full=packs.full?.data;
  if(!lite&&!full&&extras.some(e=>e.visible()&&e.par.getWorldPosition(_mdlV).distanceToSquared(camera.position)<6400))request('full');
  if(full)for(const e of extras){
   const show=!lite&&e.visible()&&e.par.getWorldPosition(_mdlV).distanceToSquared(camera.position)<3600;
   if(show&&!e.g&&full.geo[e.key+'_trim']){
    e.g=new T.Group();e.par.add(e.g);const detail=mesh(e.g,full.geo[e.key+'_trim'],full.mat.body);detail.castShadow=false
   }
   if(e.g)e.g.visible=!!show
  }
 }
 return {tick,sample}
})();

// Opt-in device check. Use the real interval between rendered frames, before
// the physics delta is capped. No network, timers, storage or UI in normal play.
const fleetMeter=new URLSearchParams(location.search).has('fleetstats')?(()=>{
 const ring=new Float32Array(300),out=document.createElement('output');
 out.style.cssText='position:fixed;z-index:9999;top:max(5px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);padding:5px 9px;border-radius:6px;color:white;background:#11232be6;font:12px monospace;white-space:nowrap;pointer-events:none';
 out.hidden=true;document.body.appendChild(out);
 let lastTime=0,n=0,at=0,show=0;
 function reset(){n=at=lastTime=show=0;out.hidden=true}
 document.addEventListener('visibilitychange',reset);
 return now=>{
  if(!LOADP.done||document.hidden||edOn||!help.hidden||bench.on||vrOn()){reset();return}
  if(lastTime&&now>lastTime){ring[at]=now-lastTime;at=(at+1)%ring.length;n=Math.min(n+1,ring.length)}
  lastTime=now;
  if(n<30||now<show)return;
  show=now+1000;
  const frames=ring.slice(0,n).sort(),sum=frames.reduce((a,b)=>a+b,0);
  out.textContent=(n*1000/sum).toFixed(1)+' fps · p95 '+frames[Math.ceil(.95*n)-1].toFixed(1)+' ms · '+frames.filter(v=>v>50).length+' over 50 ms';
  out.hidden=false
 }
})():null;
