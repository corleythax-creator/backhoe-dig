// Corley's Island: wet footprints and tyre marks. While the paving, roads, decks and blocks are wet from rain (rain.js
// wetAll), and through the minutes they take to dry, the worker's steps leave dark wet prints on hard ground (not the
// grass or soil, which mud.js marks in its own way) and whatever he drives leaves two dark tyre tracks behind it. Each
// mark dries out over TU.printDry seconds, faster as the ground dries. While snow lies (snow.js, uSeason.w), the
// worker's boots and the machines' tyres press prints and tracks into it instead, on the open ground that shows the
// snow (not paving, pads or decks): blue-grey hollows that last TU.printSnow seconds and go with the snow. The
// townsfolk walking outdoors within PR_FOLK_R of the camera leave theirs in it too (prFolk; not on the sidewalks,
// which show no snow). One instanced mesh of PR_N marks, reused oldest
// first, drawn in one call only while any is showing. Only how it looks: nothing is saved.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const PR_N=1400,PR={i:0,on:0,lx:1e9,lz:1e9,side:1,vx:1e9,vz:1e9,t:0,age:new Float32Array(PR_N).fill(1e9),k:new Float32Array(PR_N),mesh:null};
// a sole (kind 0: a rounded shoe print, heel and ball) or a tyre's tread (kind 1: a band with cross grooves), dark and
// see-through, fading by the alpha in instanceColor.r; kinds 2 and 3 the same pressed into snow (a lit blue-grey
// hollow, so Lambert: lit by the sun and lamps as the snow round it is)
function prMesh(){const g=new THREE.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);
  const m=new THREE.MeshLambertMaterial({color:0xffffff,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6});
  m.onBeforeCompile=sh=>{sh.vertexShader='varying vec2 vPU;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPU=uv;');
    sh.fragmentShader='varying vec2 vPU;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  {vec3 vC=vec3(1.0);
#ifdef USE_COLOR
  vC=vColor.rgb;
#endif
  vec2 q=vPU*2.0-1.0;float a;
  float kd=vC.g,ty=mod(kd,2.0);
  if(ty<0.5){float ball=1.0-smoothstep(0.75,1.0,length(vec2(q.x*1.05,(q.y-0.28)*1.55))),heel=1.0-smoothstep(0.7,1.0,length(vec2(q.x*1.25,(q.y+0.62)*2.6)));
    a=max(ball,heel)*(0.75+0.25*step(0.5,fract(q.y*7.0)));}
  else{a=(1.0-smoothstep(0.82,1.0,abs(q.x)))*(0.55+0.45*step(0.45,fract(vPU.y*vC.b+q.x*0.6)));}
  diffuseColor=kd>1.5?vec4(0.5,0.56,0.68,a*vC.r*0.6*(0.8+0.2*q.y)):vec4(0.015,0.02,0.025,a*vC.r*0.55);}`)};
  m.customProgramCacheKey=()=>'wetprint2';
  const im=new THREE.InstancedMesh(g,m,PR_N);im.count=0;im.frustumCulled=false;im.renderOrder=1;
  im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(PR_N*3),3);im.visible=false;scene.add(im);return im}
// whether x, z is hard ground (paving, a road, a deck, a block, a painted hard material), as the footstep sounds judge it
function prHard(x,z,y){const g=hAt(x,z);if(y>g+0.3||Math.abs(y-deckAt(x,z))<0.15)return true;if(lakeY(x,z)>y-0.05)return false;
  const m=paintAt(x,z),id=m?MAT_LIST[m-1].id:'';if(id)return!/grass|sod|lawn|moss|clover|meadow|dirt|mud|soil|sand|gravel/.test(id);
  return!(Math.abs(g-h0At(x,z))<0.04&&roadAmt(x,z)<0.5)}
// whether x, z (the worker at height y) is open ground that shows the snow: the ground itself, not a pad, deck or the lake,
// nor a road or the town's two streets, plowed bare (a print there lay on the bricks as a grey patch, like worn paint)
const prStreet=(x,z)=>roadAmt(x,z)>0.3||Math.abs(x)<MST.x+MST.curb&&z>MST.z0&&z<MST.z1||Math.abs(z-MST.cz)<MST.cw+MST.curb&&Math.abs(x)<140;
function prSnowy(x,z,y){const g=hAt(x,z);if(y>g+0.3||lakeY(x,z)>g-0.05||prStreet(x,z))return false;return padAt(x,z)<g-0.05&&deckAt(x,z)<g-0.05}
const PR_FOLK_R=70;
// the townsfolk's steps in snow (townfolk.js tf.people: outdoors, on their feet and walking), one print a stride
function prFolk(){if(typeof tf!=='object'||!tf.on||!tf.people)return;const cx=camera.position.x,cz=camera.position.z,R2=PR_FOLK_R*PR_FOLK_R;
  for(const p of tf.people){if(p.wn&&(p.wn.sk||p.wn.flat)||p.room||p.go||p.inside||p.drv||p.dead||p.sit||!isFinite(p.x))continue;
    if((p.x-cx)**2+(p.z-cz)**2>R2){p.prx=undefined;continue}
    if(p.prx===undefined){p.prx=p.x;p.prz=p.z;p.prs=1;continue}
    const d=Math.hypot(p.x-p.prx,p.z-p.prz),st=0.68*(p.sc||1);if(d>4){p.prx=p.x;p.prz=p.z;continue}if(d<st)continue;
    p.prx=p.x;p.prz=p.z;p.prs=-p.prs;const yaw=p.yaw,ox=Math.cos(yaw)*0.1*p.prs,oz=-Math.sin(yaw)*0.1*p.prs;
    if(prSnowy(p.x+ox,p.z+oz,p.y))prAdd(p.x+ox,p.z+oz,yaw,0.11*(p.sc||1),0.29*(p.sc||1),2)}}
const prO=new THREE.Object3D();
function prAdd(x,z,yaw,w,l,kind,rep){if(!PR.mesh)PR.mesh=prMesh();const i=PR.i;PR.i=(PR.i+1)%PR_N;
  prO.position.set(x,hAt(x,z)+0.012,z);prO.rotation.set(0,yaw,0);prO.scale.set(w,1,l);prO.updateMatrix();PR.mesh.setMatrixAt(i,prO.matrix);
  PR.age[i]=0;PR.k[i]=kind;PR.mesh.instanceColor.setXYZ(i,1,kind,rep||1);PR.mesh.count=Math.max(PR.mesh.count,i+1)}
// every frame: lay new marks while the ground is wet, and dry the old ones
function printsTick(dt){const wet=typeof wetAll==='number'?wetAll:0,on=(TU.prints??1)>0.5,snow=typeof SEASON_U==='object'?SEASON_U.uSeason.value.w:0,sn=snow>0.3;
  if(on&&sn&&mode){prFolk();
    if(!wk.inside&&mode==='walk'){const d=Math.hypot(wk.x-PR.lx,wk.z-PR.lz);if(d>5){PR.lx=wk.x;PR.lz=wk.z}
      else if(d>0.68){PR.lx=wk.x;PR.lz=wk.z;PR.side=-PR.side;const yaw=wk.yaw,ox=Math.cos(yaw)*0.11*PR.side,oz=-Math.sin(yaw)*0.11*PR.side;
        if(prSnowy(wk.x+ox,wk.z+oz,wk.y))prAdd(wk.x+ox,wk.z+oz,yaw,0.12,0.31,2)}}
    else if(wk.inside&&WK_RIDES[wk.inside]){const o=WK_RIDES[wk.inside].o;if(o&&o.x!==undefined){const d=Math.hypot(o.x-PR.vx,o.z-PR.vz);
      if(d>6){PR.vx=o.x;PR.vz=o.z}else if(d>0.6){const yaw=Math.atan2(o.x-PR.vx,o.z-PR.vz),mx=(o.x+PR.vx)/2,mz=(o.z+PR.vz)/2,c=Math.cos(yaw),s=Math.sin(yaw),hw=o.track||0.8;
        PR.vx=o.x;PR.vz=o.z;for(const sd of [-1,1]){const x=mx+c*hw*sd,z=mz-s*hw*sd;if(prSnowy(x,z,hAt(x,z)))prAdd(x,z,yaw,0.3,d+0.05,3,d*5)}}}}}
  else if(on&&wet>0.12&&mode){
    if(!wk.inside&&mode==='walk'){const d=Math.hypot(wk.x-PR.lx,wk.z-PR.lz);if(d>5){PR.lx=wk.x;PR.lz=wk.z}
      else if(d>0.68){PR.lx=wk.x;PR.lz=wk.z;PR.side=-PR.side;const yaw=wk.yaw,ox=Math.cos(yaw)*0.11*PR.side,oz=-Math.sin(yaw)*0.11*PR.side;
        if(prHard(wk.x+ox,wk.z+oz,wk.y))prAdd(wk.x+ox,wk.z+oz,yaw,0.11,0.29,0)}}
    else if(wk.inside&&WK_RIDES[wk.inside]){const o=WK_RIDES[wk.inside].o;if(o&&o.x!==undefined){const d=Math.hypot(o.x-PR.vx,o.z-PR.vz);
      if(d>6){PR.vx=o.x;PR.vz=o.z}else if(d>0.6){const yaw=Math.atan2(o.x-PR.vx,o.z-PR.vz),mx=(o.x+PR.vx)/2,mz=(o.z+PR.vz)/2,c=Math.cos(yaw),s=Math.sin(yaw),hw=o.track||0.8;
        PR.vx=o.x;PR.vz=o.z;for(const sd of [-1,1]){const x=mx+c*hw*sd,z=mz-s*hw*sd;if(prHard(x,z,hAt(x,z)))prAdd(x,z,yaw,0.24,d+0.05,1,d*5)}}}}}
  if(!PR.mesh)return;
  // drying: faster as the ground dries, never longer than TU.printDry
  // (in snow: TU.printSnow, and only as long as the snow lies)
  const life=(TU.printDry??120)*(0.35+0.65*Math.min(1,wet/0.6)),lifeS=TU.printSnow??900,sk=Math.min(1,Math.max(0,(snow-0.15)/0.25)),C=PR.mesh.instanceColor.array;let any=false;
  for(let i=0;i<PR.mesh.count;i++){if(PR.age[i]>1e8)continue;PR.age[i]+=dt;const S=PR.k[i]>1.5,a=(1-PR.age[i]/(S?lifeS:life))*(S?sk:1);if(a<=0){PR.age[i]=1e9;C[i*3]=0;continue}C[i*3]=Math.min(1,a*(S?4:1.6));any=true}
  PR.mesh.instanceColor.needsUpdate=true;PR.mesh.instanceMatrix.needsUpdate=true;PR.mesh.visible=any}
