// Corley's Island: dogs on leads (town detail item 146). Two of the townsfolk walking the town's sidewalks have a
// retriever with them on a lead: it walks a step ahead at their side, trots to catch up, sits when they stop, and goes
// with them; when its walker turns into a shop or goes out of the camera's reach, the dog is handed to someone else
// walking nearby, out of sight. The dogs are Forge Studio's Animal Forge retrievers, from the same runtime and library
// that draw the bar's cats (pets.js: they wait for it to have loaded). The lead is one thin box from hand to collar.
// Every so often the dog stops to sniff and its walker waits on it (Tuning `tfManner` off: no stops).
// Scenery only: not saved. Tuning: Town `dogs` (how many, 0 none).
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const DOG_IDS=['retriever_yellow_01','retriever_black_01','retriever_chocolate_01'],DOG_NEAR=90;
const dogs={st:0,d:[],t:0};
async function dogsLoad(){dogs.st=1;const zoo=pets.zoo;
  try{const M=new THREE.MeshBasicMaterial({color:0x2a1c14}),G=new THREE.BoxGeometry(0.012,0.012,1);G.translate(0,0,0.5);
    for(let i=0;i<2;i++){const a=await zoo.animal(DOG_IDS[i]);a.object.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false}});
      if(typeof gpuWarm==='function'){const hid=[];a.object.traverse(o=>{if(!o.visible){hid.push(o);o.visible=true}});try{await gpuWarm(a.object)}catch(e){}for(const o of hid)o.visible=false}
      a.object.visible=false;scene.add(a.object);const lead=new THREE.Mesh(G,M);lead.visible=false;lead.castShadow=false;scene.add(lead);
      dogs.d.push({id:DOG_IDS[i],a,lead,p:null,x:0,z:0,h:0,clip:'',stop:0,v:zoo.gaitSpeed(DOG_IDS[i],'walk')||1.2,vt:zoo.gaitSpeed(DOG_IDS[i],'trot')||2.4})}
    dogs.st=2}catch(e){console.warn('The dogs did not load',e);dogs.st=3}}
// a walker who can take a dog: on a sidewalk (not in a shop, a car, a room or crossing), near the camera, unseen
function dogWalker(cx,cz){if(typeof tf!=='object'||!tf.people)return null;let best=null,bd=DOG_NEAR*0.8;
  for(const p of tf.people){if(!p.w||p.w.x||p.room||p.goTo||p.go||p.drv||p.path||p.inside||p.dead||p.hurt||p.hid||p.dog||p.kid)continue;
    const d=Math.hypot(p.x-cx,p.z-cz);if(d<bd&&d>12&&!tfSeen(p.x,p.z,1.5)){bd=d;best=p}}return best}
function dogPlay(g,k){if(g.clip!==k){g.clip=k;g.a.play(k)}}
// every frame (main.js, after petsTick)
function dogsTick(dt){const want=Math.min(2,TU.dogs??2),cx=camera.position.x,cz=camera.position.z,inTown=Math.abs(cx)<160&&cz>520&&cz<780;
  if(!dogs.st){if(want>0&&inTown&&typeof pets==='object'&&pets.st===2)dogsLoad();return}
  if(dogs.st!==2)return;
  if((dogs.t-=dt)<=0){dogs.t=1;dogs.d.forEach((g,i)=>{const p=g.p,gone=!p||i>=want||!inTown||p.inside||p.room||p.goTo||p.go||p.path||p.drv||p.dead||p.hurt||p.hid||!tf.people.includes(p)||Math.hypot(p.x-cx,p.z-cz)>DOG_NEAR;
    if(gone&&p&&(!tfSeen(g.x,g.z,1)||!p||p.inside||p.room||p.goTo)){p.dog=null;g.p=null}
    if(!g.p&&i<want&&inTown){const q=dogWalker(cx,cz);if(q){q.dog=g;g.p=q;const r=-Math.cos(q.yaw),rs=Math.sin(q.yaw);g.x=q.x+Math.sin(q.yaw)*0.7+r*0.5;g.z=q.z+Math.cos(q.yaw)*0.7+rs*0.5;g.h=q.yaw;g.clip=''}}})}
  let any=false;
  for(const g of dogs.d){const p=g.p,o=g.a.object;if(!p){o.visible=g.lead.visible=false;continue}any=true;
    const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw),rx=-fz,rz=fx,moving=p.spd>0.15;
    // now and then a stop to sniff (a lamp post, a planter, the grass): the dog's nose down, its walker waiting on it
    if(g.sn>0){g.sn-=dt;if(p.wait<0.3&&g.sn>0.3)p.wait=0.3;dogPlay(g,'graze');const y=surfAt(g.x,g.z);g.a.object.position.set(g.x,y,g.z);
      const hx=p.x+rx*0.28+fx*0.1,hy=(p.y||y)+0.85*(p.sc||1),hz=p.z+rz*0.28+fz*0.1,nx=g.x+Math.sin(g.h)*0.42,ny=y+0.35,nz=g.z+Math.cos(g.h)*0.42,L=g.lead;
      L.position.set(hx,hy,hz);L.lookAt(nx,ny,nz);L.scale.z=Math.hypot(nx-hx,ny-hy,nz-hz);o.visible=L.visible=true;continue}
    if(moving&&p.w&&!p.w.x&&!p.goal&&!p.tg&&!(p.wait>0)&&(TU.tfManner??1)>0){if(!(g.snT>0))g.snT=15+Math.random()*30;else if((g.snT-=dt)<=0){g.sn=2.5+Math.random()*4.5;g.snT=0;
      p.wait=g.sn+0.4;p.look=Math.atan2(g.x-p.x,g.z-p.z)}}
    // its place: a step ahead of them on the walk side, or sitting at their feet when they stop
    const tx=p.x+fx*(moving?0.75:0.45)+rx*0.55,tz=p.z+fz*(moving?0.75:0.45)+rz*0.55,dx=tx-g.x,dz=tz-g.z,d=Math.hypot(dx,dz);
    if(d>6){g.x=tx;g.z=tz;g.h=p.yaw}
    else if(d>0.12){const fast=d>1.2||p.spd>1.7,sp=Math.min(d/Math.max(dt,1e-3),(fast?g.vt:Math.max(g.v,p.spd))*1.05);let a=Math.atan2(dx,dz)-g.h;a=Math.atan2(Math.sin(a),Math.cos(a));
      g.h+=a*Math.min(1,dt*6);g.x+=Math.sin(g.h)*sp*dt;g.z+=Math.cos(g.h)*sp*dt;dogPlay(g,fast?'trot':'walk');g.stop=0}
    else{let a=p.yaw-g.h;a=Math.atan2(Math.sin(a),Math.cos(a));g.h+=a*Math.min(1,dt*3);g.stop+=dt;dogPlay(g,g.stop>2.5?'sit':'idle')}
    const y=surfAt(g.x,g.z);o.position.set(g.x,y,g.z);o.rotation.y=g.h;o.visible=true;
    // the lead: from their hand (right side, at the hip) to the collar, sagging a little by being a straight line
    const hx=p.x+rx*0.28+fx*0.1,hy=(p.y||y)+0.85*(p.sc||1),hz=p.z+rz*0.28+fz*0.1,nx=g.x+Math.sin(g.h)*0.42,ny=y+0.55,nz=g.z+Math.cos(g.h)*0.42,L=g.lead;
    L.position.set(hx,hy,hz);L.lookAt(nx,ny,nz);L.scale.z=Math.hypot(nx-hx,ny-hy,nz-hz);L.visible=true}
  // the bar's cats update the zoo while the camera is near them; out of their reach the dogs do it
  if(any&&typeof PET_HOME==='object'&&Math.hypot(cx-PET_HOME.x,cz-PET_HOME.z)>PET_NEAR)pets.zoo.update(dt,camera)}
