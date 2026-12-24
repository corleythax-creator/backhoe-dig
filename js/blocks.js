// Corley's Island: blocks: any size from 1 in to 10 ft each way, in plain concrete or any library material, set down
// under the bucket, in front of the worker in Walk mode, or at the middle of the screen in first person (the wheel
// pushes it out and pulls it in); stacking, settling and machine collisions. surfAt() is the ground-or-block height
// everything that rides or lands uses.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
// ---------- blocks ----------
// blocks snap to a world grid (1 ft, or finer: blkGrid) and/or to the faces of the blocks already set, so they line up into walls and stacks; or go wherever you aim (blkLock). Each is a box w (east-west) by d (north-south)
// by h (tall), in metres, of material m (0 plain concrete, otherwise its MAT_LIST id). It rests on the highest ground or
// block top under its footprint and drops when what holds it is dug out or picked up. Tracks and tires roll over a 1 ft
// block; taller ones stop them
const FT=0.3048,IN=FT/12,BLK_MAX=240,BLK_CLIMB=0.35,BLK_FT=10,BLK_REACH=[3,80],blocks=[];
// the size being set (inches, from BLK_IN), its material, and how far out the first-person aim reaches (ft)
const blkDim={w:24,d:24,h:24},BLK_IN=[1,2,3,4,6,8,12,18,24,36,48,60,72,84,96,108,120];
// how a block lands: 'grid' on a whole-foot grid, 'blocks' the grid plus flush against nearby blocks, 'free' exactly where aimed
const BLK_LOCKS=[['grid','Grid'],['gridblocks','Grid + blocks'],['blocks','Blocks only'],['free','Free']];let blkLock='grid';
// the grid's cell, in inches (BLK_GRIDS, finest to coarsest)
const BLK_GRIDS=[1,2,3,6,12];let blkGrid=12;
// remembered on this device
try{const q=JSON.parse(localStorage.getItem('bhd_blkSnap')||'null');if(q){if(BLK_LOCKS.some(l=>l[0]===q.lock))blkLock=q.lock;if(BLK_GRIDS.includes(q.grid))blkGrid=q.grid}}catch(e){}
function blkSnapSave(){try{localStorage.setItem('bhd_blkSnap',JSON.stringify({lock:blkLock,grid:blkGrid}))}catch(e){}}
let blkOn=false,blkWake=0,blkMat=0,blkReach=12,blkFPTold=false;
// what the bar sets down: '' a block, or a kind of thing from the map editor's catalogue (props.js: thPlace and the rest)
let blkThing='';
// one instanced mesh per material in use; the texture is laid on in world space so any size tiles it evenly and
// neighbouring blocks line up. Plain concrete (blkMesh) gets its texture in applyTextures (truck.js)
const blkGeo=new THREE.BoxGeometry(1,1,1),blkMeshes=[];
function blkTileMat(mt,ft){mt.onBeforeCompile=sh=>{sh.uniforms.uTile={value:1/(ft*FT)};
  sh.vertexShader='uniform float uTile;\n'+sh.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
  #ifdef USE_MAP
  {vec4 bw=modelMatrix*instanceMatrix*vec4(transformed,1.0);vec3 an=abs(normal);vMapUv=(an.x>0.5?bw.zy:an.y>0.5?bw.xz:bw.xy)*uTile;}
  #endif`)}}
function blkNewMesh(mt){const im=new THREE.InstancedMesh(blkGeo,mt,BLK_MAX);
  im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(BLK_MAX*3),3);
  im.castShadow=im.receiveShadow=true;im.frustumCulled=false;im.count=0;im.layers.enable(RAIN_LAYER);wetPatch(mt);scene.add(im);return im}
const blkMesh=blkMeshes[0]=blkNewMesh(M(0xffffff));blkTileMat(blkMesh.material,4);
// a library material's mesh, made the first time a block of it is set; its mean colour shows until the texture is in
// shiny ones (sh) get a tight highlight and the sky mirrored in them, plainly face-on too, as metal does (the Fresnel
// patch in core.js keeps paint and glass faint face-on)
function blkMeshOf(m){let im=blkMeshes[m];if(im)return im;const d=matDef(m),
    mt=M(0xffffff,d.sh?{shininess:90*d.sh,specular:new THREE.Color().setScalar(0.6*d.sh),envMap:skyEnv,combine:THREE.MixOperation,reflectivity:0.9*d.sh}:null);mt.color.setRGB(d.c[0],d.c[1],d.c[2]);
  blkTileMat(mt,Math.min(d.ft,6));if(d.sh){const ob=mt.onBeforeCompile;mt.onBeforeCompile=sh=>{ob(sh);sh.fragmentShader=sh.fragmentShader.replace(/\(0\.12\+0\.88\*/g,'(0.45+0.55*')}}
  im=blkMeshes[m]=blkNewMesh(mt);
  matImgOf(m,img=>{const t=new THREE.Texture(img);t.needsUpdate=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    mt.map=t;mt.color.setScalar(1);mt.needsUpdate=true});
  return im}
const blkMatName=m=>m?matDef(m).n:'Concrete';
// placement preview: a see-through box with bright edges where the block will land; red when it can't go there
const blkGhost=new THREE.Group(),ghostFill=new THREE.MeshBasicMaterial({color:0xf5c518,transparent:true,opacity:0.22,depthWrite:false,toneMapped:false}),
  ghostLine=new THREE.LineBasicMaterial({color:0xf5c518,toneMapped:false});
blkGhost.add(new THREE.Mesh(new THREE.BoxGeometry(1,1,1),ghostFill),new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1,1,1)),ghostLine));
blkGhost.visible=false;scene.add(blkGhost);
const blkO=new THREE.Object3D(),blkCol=new THREE.Color(),blkP={x:0,z:0,y:0,w:FT,d:FT,h:FT,ok:false,why:''},blkV=new THREE.Vector3(),blkE=new THREE.Vector3();
function blkReset(){blocks.length=0;for(const im of blkMeshes)if(im)im.count=0;blkWake=0}
// centre for a block w long on one axis so its edges sit on the grid
function blkSnap(v,w){const g=blkGrid*IN;return Math.round((v-w/2)/g)*g+w/2}
// pull a block's faces flush with the faces of blocks within 1 ft, on each axis
function blkMagnet(x,z,w,d){const R=0.3;let bx=R,bz=R,ox=0,oz=0;
  for(const b of blocks){
    if(Math.abs(b.z-z)<(b.d+d)/2+R)for(const e of [b.x-b.w/2,b.x+b.w/2])for(const s of [-1,1]){const dx=e-(x+s*w/2);if(Math.abs(dx)<bx){bx=Math.abs(dx);ox=dx}}
    if(Math.abs(b.x-x)<(b.w+w)/2+R)for(const e of [b.z-b.d/2,b.z+b.d/2])for(const s of [-1,1]){const dz=e-(z+s*d/2);if(Math.abs(dz)<bz){bz=Math.abs(dz);oz=dz}}}
  return [x+ox,z+oz]}
// the size as shown: inches under a foot, otherwise feet
const blkInTxt=n=>n<12?`${n} in`:`${+(n/12).toFixed(2)} ft`;
function blkOver(a,x,z,w,d){return Math.abs(a.x-x)<(a.w+w)/2-0.01&&Math.abs(a.z-z)<(a.d+d)/2-0.01}
// highest ground under a footprint, sampled about every 6 in
function blkGround(x,z,w,d){const mx=Math.max(1,Math.ceil(w/CELL)),mz=Math.max(1,Math.ceil(d/CELL));let y=-1e9;
  for(let a=0;a<=mx;a++)for(let b=0;b<=mz;b++)y=Math.max(y,hAt(x-w/2+w*a/mx,z-d/2+d*b/mz));return y}
// ground or block top at a point: what tracks, tires and flying dirt land on
function surfAt(x,z,lim){let y=hAt(x,z,lim);
  for(const b of blocks)if(Math.abs(x-b.x)<=b.w/2&&Math.abs(z-b.z)<=b.d/2&&b.y+b.h>y)y=b.y+b.h;return MOVE_DECKS.length?moveDeckAt(x,z,y):y}
// moving decks that are ground to drive on: the equipment trailer's (trailer.js). Each: its origin x, y, z, heading (s, c:
// sin and cos) and pitch (sp, cp), the deck from u0 back to u1 (along it) within hw across, top high; and its two ramps
// (rl long at ±rx, rw half wide), ground when they are down (ramp 1)
const MOVE_DECKS=[];
function moveDeckAt(x,z,y){for(const d of MOVE_DECKS){const dx=x-d.x,dz=z-d.z;if(dx*dx+dz*dz>d.r2)continue;const u=dx*d.s+dz*d.c,v=dx*d.c-dz*d.s;
    if(Math.abs(v)>d.hw)continue;let yl=-1e9;
    if(u<=d.u0&&u>=d.u1)yl=d.top;
    else if(d.ramp>0.99&&u<d.u1&&Math.abs(Math.abs(v)-d.rx)<d.rw){const a=Math.asin(Math.min(1,d.top/d.rl)),t=d.u1-u;if(t<=d.rl*Math.cos(a))yl=d.top-t*Math.tan(a)}
    if(yl>-1e8){const wy=d.y+yl*d.cp-u*d.sp;if(wy>y)y=wy}}
  return y}
function blkHit(x,y,z){for(const b of blocks)if(Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2&&y>b.y-0.05&&y<b.y+b.h)return b;return null}
// a machine is a row of circles of radius r along its heading (offsets lz); pushes it out of blocks too tall to climb.
// over: how tall a thing (m) the machine rolls straight over (its tires or tracks: a log, a stump, a small boulder, a
// sandbag wall; solids carrying lo, their height), scaled by Tuning's overH; and a machine that rolls over 1 ft or more
// also pushes through the light things (soft: traffic drums, cones, barricades, signs, bins), with a jolt as it goes
function blkCircleD(o,lz,b){const cx=o.x+Math.sin(o.yaw)*lz,cz=o.z+Math.cos(o.yaw)*lz,hx=b.w/2,hz=b.d/2;
  return Math.hypot(cx-Math.max(b.x-hx,Math.min(b.x+hx,cx)),cz-Math.max(b.z-hz,Math.min(b.z+hz,cz)))}
const blkNear=new WeakMap();
// every solid's place and reach as plain numbers, x, z, reach, foot (Dec 24): read off the 4,000 things themselves, of a
// dozen shapes, each number was a small thing to throw away, a tenth of all a frame in town throws away. Read again once
// a quarter second or when one is added or taken, for everyone who asks (blkPush, walker.js wkSolidsNear)
const solT={A:new Float64Array(0),n:-1,t:0};
function solTable(now){const T=solT,n=SOLIDS.length;if(T.n===n&&now-T.t<=250&&now>=T.t)return T.A;T.n=n;T.t=now;if(T.A.length<n*4)T.A=new Float64Array(n*4+400);const A=T.A;
  for(let i=0,k=0;i<n;i++){const s=SOLIDS[i];A[k++]=s.x;A[k++]=s.z;A[k++]=s.sn!==undefined?Math.hypot(s.lx,s.lz):Math.max(s.hx,s.hz)*1.42;A[k++]=s.foot?1:0}return A}
function blkPush(o,lzs,r,over,P){let hit=false,ov=false,px0=o.x,pz0=o.z,lzS=0,lzN=0;const up=(over||0)*TU.overH,climb=Math.max(BLK_CLIMB,up);o.crStep=climb;
  // the islands' buildings and the things placed in the map editor; the ones nowhere near (beyond the machine's reach
  // plus the solid's own) are skipped first: there are a few thousand and this runs for every machine every frame
  let R=r;for(const lz of lzs)R=Math.max(R,Math.abs(lz)+r);if(P)for(const [a,b] of P)R=Math.max(R,Math.hypot(a,b));
  // (and the few that are near are kept for a quarter second, or until the machine has gone 13 ft or a solid was added
  // or taken: six parked machines each read all 4,000 every frame, 1.8 ms at the harbor, v461's Profiler)
  let N=blkNear.get(o);const now=performance.now();
  if(!N||N.n!==SOLIDS.length||N.R<R||now-N.t>250||Math.abs(o.x-N.x)>4||Math.abs(o.z-N.z)>4){if(!N)blkNear.set(o,N={L:[],W:[]});N.n=SOLIDS.length;N.R=R;N.t=now;N.x=o.x;N.z=o.z;N.L.length=0;N.W.length=0;
    const A=solTable(now),ox=o.x,oz=o.z;for(let i=0,k=0,n=SOLIDS.length;i<n;i++,k+=4){const e=R+10+A[k+2];if(A[k+3]===1||Math.abs(ox-A[k])>e||Math.abs(oz-A[k+1])>e)continue;N.L.push(SOLIDS[i])}
    // and the raised floors near (walk pads: porches, slabs, steps, decks of things), as turned boxes
    const seen=new Set(),e=R+10;for(let a=Math.floor((o.x-e)/WP_C);a<=Math.floor((o.x+e)/WP_C);a++)for(let b=Math.floor((o.z-e)/WP_C);b<=Math.floor((o.z+e)/WP_C);b++){const L=WP_G.get(wpKey(a,b));
      if(L)for(const q of L){if(q.up||seen.has(q))continue;seen.add(q);N.W.push({p:q,x:q.x,z:q.z,lx:q.hx,lz:q.hz,cs:q.c,sn:q.s,hx:Math.abs(q.c)*q.hx+Math.abs(q.s)*q.hz,hz:Math.abs(q.s)*q.hx+Math.abs(q.c)*q.hz})}}}
  const sy=Math.sin(o.yaw),cy=Math.cos(o.yaw),pts=[];for(const lz of lzs)pts.push([o.x+sy*lz,o.z+cy*lz,r,lz]);
  // the footprint's corners too (P: [side, forward]), so a square corner can't cut into a post the round ends miss
  if(P)for(const [lx,lz] of P)pts.push([o.x+lx*cy+lz*sy,o.z-lx*sy+lz*cy,0.12,lz]);
  for(const s of N.L){if(s.foot)continue;const e=R+(s.sn!==undefined?Math.hypot(s.lx,s.lz):Math.max(s.hx,s.hz)*1.42);
    if(Math.abs(o.x-s.x)>e||Math.abs(o.z-s.z)>e)continue;const pass=up>0&&((s.lo!==undefined&&s.lo<=up)||(s.soft&&up>=0.3));
    for(const q of pts){const p=solidOut(s,q[0]+o.x-px0,q[1]+o.z-pz0,q[2]*(pass?0.6:1));if(!p)continue;if(pass){ov=true;if(s.soft&&s.a)crKnock(s,o);continue}hit=true;o.x+=p[0];o.z+=p[1];lzS+=q[3];lzN++}}
  // a raised floor whose edge is more than the machine's step above the ground beside it (a porch, a loading dock, a
  // slab): a ledge, stopped against like a wall. Up to one it climbs (mGround); one far above is overhead
  for(const w of N.W){const e=R+Math.hypot(w.lx,w.lz);if(Math.abs(o.x-w.x)>e||Math.abs(o.z-w.z)>e)continue;
    for(const q of pts){const x=q[0]+o.x-px0,z=q[1]+o.z-pz0,p=solidOut(w,x,z,q[2]);if(!p)continue;
      const top=padTopNear(w.p,x,z),ex=x+p[0],ez=z+p[1];if(top<o.y+climb||top>o.y+2.5)continue;PAD_ALL=true;const g=surfAt(ex,ez,top-climb);PAD_ALL=false;
      if(top-g<=climb)continue;hit=true;o.x+=p[0];o.z+=p[1];lzS+=q[3];lzN++}}
  // the town's cars, driving or parked (townfolk.js), as turned boxes; the car takes the hit too (crCarHit, crash.js)
  if(typeof tf!=='undefined'&&tf.drive)for(const c of tf.drive){const e=R+c.len;if(Math.abs(o.x-c.x)>e||Math.abs(o.z-c.z)>e)continue;
    const w={x:c.x,z:c.z,lx:c.wid/2,lz:c.len/2,cs:Math.cos(c.yaw),sn:Math.sin(c.yaw)};
    for(const q of pts){const p=solidOut(w,q[0]+o.x-px0,q[1]+o.z-pz0,q[2]);if(!p)continue;hit=true;o.x+=p[0];o.z+=p[1];lzS+=q[3];lzN++;crCarHit(o,c,p)}}
  // rolling over: a jolt and a little drag as it goes on, none while it stays over
  if(ov){if(!o.crOv&&Math.abs(o.v||0)>0.6){if(blkRidden(o)){shake=Math.max(shake,reduceMotion?0:0.08);rumble(160,0.45)}o.v*=0.8}o.v*=0.995}o.crOv=ov;
  for(const b of blocks){if(b.y+b.h<o.y+climb||b.y>o.y+3)continue;const hx=b.w/2,hz=b.d/2;
    for(const lz of lzs){const cx=o.x+Math.sin(o.yaw)*lz,cz=o.z+Math.cos(o.yaw)*lz,dx=cx-b.x,dz=cz-b.z,px=hx+r-Math.abs(dx),pz=hz+r-Math.abs(dz);
      if(px<=0||pz<=0)continue;
      const nx=dx-Math.max(-hx,Math.min(hx,dx)),nz=dz-Math.max(-hz,Math.min(hz,dz)),d=Math.hypot(nx,nz);
      if(d>1e-4){if(d>=r)continue;o.x+=nx/d*(r-d);o.z+=nz/d*(r-d)}
      else if(px<pz)o.x+=Math.sign(dx||1)*px;else o.z+=Math.sign(dz||1)*pz;
      hit=true;lzS+=lz;lzN++}}
  // the hit: which way it was pushed out is the wall's face; crash.js bounces, scrapes and sounds it
  if(hit)crHit(o,o.x-px0,o.z-pz0,lzS/lzN,r);
  return hit}
// a walk pad's top at its point nearest x, z (a stair or ramp pad rises along it)
function padTopNear(p,x,z){const dx=x-p.x,dz=z-p.z,u=Math.max(-p.hx,Math.min(p.hx,dx*p.c-dz*p.s)),v=Math.max(-p.hz,Math.min(p.hz,dx*p.s+dz*p.c));
  const wx=p.x+u*p.c+v*p.s,wz=p.z-u*p.s+v*p.c;return (p.l===null?p.t:baseHeight(wx,wz)+p.l)+(p.rise?p.rise*(v+p.hz)/(2*p.hz):0)}
// a machine's ground under one of its wheels or track ends (i: which one, the same each frame): surfAt, but a raised
// floor (a walk pad: a curb, a step, a porch, a slab) only if its top is within the machine's step (mStep, set by
// blkPush) of where that wheel stood a moment ago, so it climbs a curb or a low step and never jumps up onto a porch
// it is still beside (blkPush stops it there)
function mGround(o,i,x,z){const G=o.crMg||(o.crMg=[]),c=G[i],st=o.crStep||BLK_CLIMB;PAD_ALL=true;
  const ref=c&&Math.abs(c[0]-x)+Math.abs(c[1]-z)<1.5?c[2]:Math.max(surfAt(x,z,-1e9),Math.min(o.y===undefined?-1e9:o.y,surfAt(x,z)));
  const y=surfAt(x,z,ref+st);PAD_ALL=false;if(c){c[0]=x;c[1]=z;c[2]=y}else G[i]=[x,z,y];return y}
// the machine the worker is driving (only it shakes the camera)
function blkRidden(o){if(typeof wk==='undefined'||!wk.inside||typeof WK_RIDES==='undefined')return false;const R=WK_RIDES[wk.inside];return !!R&&R.o===o}
const EX_C=[0.85,-0.85],EX_R=1.25,TR_C=[2.2,-0.4,-2.6,-3.6],TR_R=1.25;
// points round each machine's footprint ([side, forward] metres) that must stay off ground too steep to drive
const EX_P=[[-1.1,1.9],[1.1,1.9],[-1.1,-1.9],[1.1,-1.9],[0,2.1],[0,-2.1]],TR_P=[[-1.1,3.6],[1.1,3.6],[0,3.8],[-1.1,-3.3],[1.1,-3.3]],MW_P=[[-0.5,1.6],[0.5,1.6],[-0.6,-0.3],[0.6,-0.3]];
// first person on foot: blocks go where the middle of the screen points
const blkFP=()=>mode==='walk'&&camMode==='cab';
// from the eyes along the middle of the screen, out to the reach: the last clear point before the ground or a block
// (hit), or the point at full reach if nothing is in the way
function blkRay(far){camera.getWorldPosition(blkE);camera.getWorldDirection(blkV);const o=blkE,v=blkV,max=(far||blkReach)*FT;
  let px=o.x,py=o.y,pz=o.z,hit=null;
  const n=Math.ceil(max/0.1);
  for(let i=1;i<=n;i++){const t=max*i/n,x=o.x+v.x*t,y=o.y+v.y*t,z=o.z+v.z*t;
    if(y<hAt(x,z)){hit='ground';break}const b=blkHit(x,y,z);if(b){hit=b;break}px=x;py=y;pz=z}
  return {x:px,y:py,z:pz,hit}}
// where the centre of a block of the chosen size goes: under the bucket; on foot just in front of the feet; in first
// person where the aim meets the ground or a block top, or against the side of the block it meets
function blkTarget(w,d){
  if(mode!=='walk')return [tip.x,tip.z];
  if(blkFP()){const r=blkRay(),b=r.hit;
    if(b&&b!=='ground'&&r.y<b.y+b.h-0.02){const ox=Math.abs(r.x-b.x)-b.w/2,oz=Math.abs(r.z-b.z)-b.d/2;
      if(ox>oz)return [b.x+Math.sign(r.x-b.x)*(b.w+w)/2,r.z];return [r.x,b.z+Math.sign(r.z-b.z)*(b.d+d)/2]}
    return [r.x,r.z]}
  const k=WK_R+Math.max(w,d)/2+0.12;return [wk.x+Math.sin(wk.yaw)*k,wk.z+Math.cos(wk.yaw)*k]}
// where a block of the chosen size would land and whether it may go there
function blkAim(){const w=blkDim.w*IN,d=blkDim.d*IN,h=blkDim.h*IN,[ax,az]=blkTarget(w,d);let x=ax,z=az;
  if(blkLock==='grid'||blkLock==='gridblocks'){x=blkSnap(ax,w);z=blkSnap(az,d)}
  if(blkLock==='gridblocks'||blkLock==='blocks')[x,z]=blkMagnet(x,z,w,d)
  let y=blkGround(x,z,w,d);
  for(const b of blocks)if(blkOver(b,x,z,w,d))y=Math.max(y,b.y+b.h);
  const p=blkP;p.x=x;p.z=z;p.y=y;p.w=w;p.d=d;p.h=h;p.ok=false;
  const t={x,z,w,d},walk=mode==='walk';
  if(blocks.length>=BLK_MAX)p.why=say('blkFull',{n:BLK_MAX});
  else if(!walk&&y>tip.y+0.6)p.why=say('blkRaise');
  else if(walk&&!blkFP()&&y+Math.min(h,FT*3)>wk.y+TU.wkReachUp)p.why=say('blkTooHigh');
  else if(walk&&Math.abs(wk.x-x)<w/2+WK_R&&Math.abs(wk.z-z)<d/2+WK_R&&y<wk.y+WK_H&&y+h>wk.y+0.02)p.why=say('blkStandingThere');
  else if(EX_C.some(lz=>blkCircleD(st,lz,t)<EX_R+0.05))p.why=say('blkTooCloseEx');
  else if(TR_C.some(lz=>blkCircleD(tr,lz,t)<TR_R+0.05))p.why=say('blkUnderTruck');
  else{p.ok=true;p.why=''}
  return p}
const blkSizeTxt=(w,d,h)=>`${blkInTxt(w)} × ${blkInTxt(d)} × ${blkInTxt(h)}`;
// only with Blocks on: a stray place key or button never turns them on or sets one (B, the block button, does)
function placeBlock(){if(!blkOn){toast(say('blkIsOff'),'tip',1800);return}
  if(blkThing){thPlace();return}
  if(mode!=='dig'&&mode!=='walk'){toast(say('blkWrongMode'));return}
  const p=blkAim();if(!p.ok){toast(p.why);return}
  const v=0.88+Math.random()*0.12,y=mode==='walk'?p.y+0.05:Math.max(p.y,Math.min(tip.y-0.25-p.h,p.y+4)),m=blkMat;
  blocks.push({x:p.x,z:p.z,y,w:p.w,d:p.d,h:p.h,m,vy:0,c:m?[v,v,v]:[0.66*v,0.65*v,0.62*v]});
  blkWake=1.5;started();
  toast(say('blkSet',{size:blkSizeTxt(blkDim.w,blkDim.d,blkDim.h),mat:blkMatName(m).toLowerCase(),n:blocks.length}),'good',1600)}
const blkFt=b=>blkSizeTxt(Math.round(b.w/IN),Math.round(b.d/IN),Math.round(b.h/IN));
// the highest block the bucket is over or touching comes away; on foot, the highest one within reach just in front;
// in first person, the first one the middle of the screen meets (out to the longest reach)
function removeBlock(){if(!blkOn){toast(say('blkIsOff'),'tip',1800);return}
  if(blkThing){thLift();return}
  if(mode!=='dig'&&mode!=='walk'){toast(say('blkLiftMode'));return}
  let best=-1,top=-1e9;const walk=mode==='walk';
  if(blkFP()){const r=blkRay(TU.blkReach/FT);if(r.hit&&r.hit!=='ground')best=blocks.indexOf(r.hit)}
  else{const fx=walk?wk.x+Math.sin(wk.yaw)*(WK_R+0.3):tip.x,fz=walk?wk.z+Math.cos(wk.yaw)*(WK_R+0.3):tip.z;
    for(let i=0;i<blocks.length;i++){const b=blocks[i],e=walk?0.12:0.2,t=b.y+b.h;
      const inY=walk?t<=wk.y+TU.wkReachUp+0.3&&t>wk.y-0.8||b.y<wk.y+TU.wkReachUp&&t>wk.y:tip.y>b.y-0.3&&tip.y<t+1.5;
      if(Math.abs(fx-b.x)<b.w/2+e&&Math.abs(fz-b.z)<b.d/2+e&&inY&&t>top){top=t;best=i}}}
  if(best<0){toast(say(!blocks.length?'blkNone':blkFP()?'blkDot':walk?'blkFace':'blkBucket'));return}
  const b=blocks.splice(best,1)[0];blkWake=1.5;
  toast(say('blkLifted',{size:blkFt(b),n:blocks.length}),'good',1600)}
// ---------- the block bar ----------
// any change of mode or machine puts them away (setMode), so they are on only right after B or the block button
function setBlocks(on){if(on&&!$('#blkWhat').options.length)blkWhatOpts();if(on&&mode!=='dig'&&mode!=='walk'){toast(say('blkOnFoot'),'tip',2200);return}
  blkOn=on;const btn=$('#blkBtn');btn.setAttribute('aria-pressed',on);$('#blkBar').hidden=!on;blkUI()}
const blkReachEl=$('#blkReach');
function blkUI(){for(const k of ['w','d','h'])$(`#blkBar .bstep[data-k="${k}"] b`).textContent=blkInTxt(blkDim[k]);
  $('#blkGridRow b').textContent=blkInTxt(blkGrid);$('#blkGridRow').hidden=blkLock!=='grid'&&blkLock!=='gridblocks';
  $('#blkLock').textContent=BLK_LOCKS.find(l=>l[0]===blkLock)[1];
  blkReachEl.querySelector('b').textContent=`${Math.round(blkReach)} ft`;blkReachEl.hidden=!blkFP();
  const s=$('#blkMat');if(+s.value!==blkMat)s.value=blkMat;
  // a thing: no size or material, but a colour for the lights and the ones that take the house colours
  const th=!!blkThing,P=PROPS[blkThing];for(const e of document.querySelectorAll('#blkBar .bstep[data-k="w"],#blkBar .bstep[data-k="d"],#blkBar .bstep[data-k="h"],#blkMat'))e.hidden=th;
  const w=$('#blkWhat');if(w.value!==blkThing)w.value=blkThing;
  const cs=$('#blkCol'),cl=th&&(propGlow(blkThing)?LAMP_COL_N:P.tint?PROP_TINT.map((_,i)=>i?'Colour '+i:'White'):P.wood?BOARD_WOODS.map(w=>w.n):null);cs.hidden=!cl;
  if(cl&&cs.dataset.k!==blkThing){cs.dataset.k=blkThing;cs.innerHTML=cl.map((n,i)=>`<option value="${i}">${n}</option>`).join('');thCol=Math.min(thCol,cl.length-1)}
  if(cl)cs.value=thCol;$('#blkTurn').setAttribute('aria-label',th?'Turn the thing an eighth of a turn':'Turn the block a quarter turn')}
// the What list: a block, then every kind of thing by its group in the Things library
function setBlkThing(t){blkThing=PROPS[t]?t:'';thTurn=0;blkUI()}
function blkWhatOpts(){const s=$('#blkWhat');s.textContent='';s.add(new Option('Block',''));
  ED_KIND_CATS.forEach((c,ci)=>{const ks=Object.keys(PROPS).filter(k=>(PROPS[k].cat||3)===ci);if(!ks.length)return;const g=document.createElement('optgroup');g.label=c;
    for(const k of ks)g.appendChild(new Option(PROPS[k].n,k));s.appendChild(g)});
  s.value=blkThing;s.onchange=()=>{setBlkThing(s.value);s.blur()};
  $('#blkCol').onchange=e=>{thCol=+e.target.value;e.target.blur()}}
// one step up or down the BLK_IN list
function blkStepDim(k,dir){const i=BLK_IN.findIndex(v=>v>=blkDim[k]),j=dir>0?(BLK_IN[i]>blkDim[k]?i:i+1):i-1;
  blkDim[k]=BLK_IN[clamp(j,0,BLK_IN.length-1)];blkUI()}
function blkLockNext(){blkLock=BLK_LOCKS[(BLK_LOCKS.findIndex(l=>l[0]===blkLock)+1)%BLK_LOCKS.length][0];blkSnapSave();blkUI();return BLK_LOCKS.find(l=>l[0]===blkLock)[1]}
// the size key and the D-pad step through cubes, 1 to 10 ft
function blkCube(dir){if(blkThing||!blkOn)return;const n=((Math.round(Math.max(blkDim.w,blkDim.d,blkDim.h)/12)-1+dir)%BLK_FT+BLK_FT)%BLK_FT+1;blkDim.w=blkDim.d=blkDim.h=n*12;blkUI();
  toast(say('blkSize',{size:blkSizeTxt(n*12,n*12,n*12)}),'',1200)}
// turn the block a quarter turn: width and length swap
function blkTurn(){if(!blkOn)return;if(blkThing){thTurnBy();return}[blkDim.w,blkDim.d]=[blkDim.d,blkDim.w];blkUI()}
function blkReachBy(ft){blkReach=clamp(blkReach+ft,BLK_REACH[0],TU.blkReach/FT);blkUI()}
function setBlkMat(m){m=m|0;blkMat=matIdOk(m)?m:0;blkUI()}
function blkTerrainMoved(){if(blocks.length)blkWake=Math.max(blkWake,0.3)}
// settle bottom-up: each block sits on the ground or the blocks already settled under it; dirt pushed under one lifts it
function blkTick(dt){
  if(blkWake>0){blkWake-=dt;
    const order=blocks.slice().sort((a,b)=>a.y-b.y);let moving=false;
    // a block in the thumb's jaws (coupler.js) goes where the thumb takes it
    for(let i=0;i<order.length;i++){const b=order[i];if(b===cpl.held)continue;let ty=blkGround(b.x,b.z,b.w,b.d);
      for(let j=0;j<i;j++){const o=order[j];if(blkOver(o,b.x,b.z,b.w,b.d))ty=Math.max(ty,o.y+o.h)}
      if(ty>=b.y){b.y=ty;b.vy=0}
      else{b.vy+=9.8*dt;b.y=Math.max(ty,b.y-b.vy*dt);if(b.y>ty)moving=true;
        else{const n=Math.cbrt(b.w*b.d*b.h)/FT;if(b.vy>2.5&&n>1.2){shake=reduceMotion?0:Math.min(0.2,0.04*n);rumble(160,Math.min(1,0.2*n))}b.vy=0}}}
    if(moving)blkWake=Math.max(blkWake,0.1);
    for(const im of blkMeshes)if(im)im.count=0;
    for(const b of blocks){const im=blkMeshOf(b.m),i=im.count++;blkO.position.set(b.x,b.y+b.h/2,b.z);blkO.scale.set(b.w,b.h,b.d);blkO.updateMatrix();
      im.setMatrixAt(i,blkO.matrix);im.setColorAt(i,blkCol.setRGB(b.c[0],b.c[1],b.c[2]))}
    for(const im of blkMeshes)if(im){im.instanceMatrix.needsUpdate=true;im.instanceColor.needsUpdate=true}}
  blkGhost.visible=blkOn&&!blkThing&&(mode==='dig'||mode==='walk')&&!bench.on;thTick();
  if(blkGhost.visible){const p=blkAim(),c=p.ok?0xf5c518:0xff5143;
    blkGhost.position.set(p.x,p.y+p.h/2+0.005,p.z);blkGhost.scale.set(p.w+0.01,p.h+0.01,p.d+0.01);ghostFill.color.setHex(c);ghostLine.color.setHex(c)}
  if(blkOn&&blkReachEl.hidden===blkFP()){blkUI();
    if(blkFP()&&!blkFPTold){blkFPTold=true;toast(say('blkFP'),'tip',4200)}}}
// its button runs it through act (keys.js b, controls.js)
document.querySelectorAll('#blkBar .bstep button[data-d]').forEach(b=>b.onclick=()=>{const k=b.parentNode.dataset.k,s=+b.dataset.d;
  if(k==='reach')blkReachBy(s*2);else if(k==='grid'){blkGrid=BLK_GRIDS[clamp(BLK_GRIDS.indexOf(blkGrid)+s,0,BLK_GRIDS.length-1)];blkSnapSave();blkUI()}else blkStepDim(k,s)});
// the material list: plain concrete, then the library by group
// (made again when the owner's own textures arrive, ownmat.js)
function blkMatOpts(){const s=$('#blkMat');s.textContent='';s.add(new Option('Concrete (plain)',0));
  MAT_CATS.forEach((c,ci)=>{const g=document.createElement('optgroup');g.label=c;
    MAT_LIST.forEach((d,i)=>{if(d.cat===ci)g.appendChild(new Option(d.n,i+1))});s.appendChild(g)});
  s.value=blkMat;s.onchange=()=>{setBlkMat(+s.value);s.blur()}}
blkMatOpts();
