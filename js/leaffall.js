// Corley's Island: leaves fall in autumn (idea 97). From early October to late November (season.js's day; most at
// the end of October) leaves come off the leaf trees near the camera, more when the wind gusts (wind.js DWIND), and
// flutter down, spinning and drifting downwind, in each species' colours (maples red and orange, oaks russet and
// brown, birches yellow). On the ground they are gone in a moment: the litter under the trees and in the gutters is
// litter.js's. One instanced draw of up to LEAF_N small leaves, hidden when none are falling; half as many on Low.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.

const LEAF_N=360,leafF={L:[],trees:[],treeT:0,acc:0,o:new THREE.Object3D(),c:new THREE.Color(),q:new THREE.Quaternion(),e:new THREE.Euler()};
const LEAF_COL={oak:[0x8a5a2a,0x9a6a30,0x6e4424,0xa8783a],maple:[0xc0361c,0xd8641e,0xe08a24,0xa82a18],birch:[0xe0b83a,0xd4a42c,0xc8a040,0xead060]};
const leafIM=(()=>{const s=new THREE.Shape();s.moveTo(0,-0.05);s.quadraticCurveTo(0.045,-0.01,0,0.05);s.quadraticCurveTo(-0.045,-0.01,0,-0.05);
  const g=new THREE.ShapeGeometry(s,3);const m=new THREE.MeshLambertMaterial({side:THREE.DoubleSide});
  const im=new THREE.InstancedMesh(g,m,LEAF_N);im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);im.setColorAt(0,new THREE.Color());
  im.count=0;im.visible=false;im.frustumCulled=false;im.castShadow=false;im.userData.noWet=true;scene.add(im);return im})();
// how much is coming down today (0..1)
function leafRate(){const d=typeof seasonDay==='function'?seasonDay():300;const t=Math.min(1,Math.max(0,(d-276)/50));return Math.sin(Math.PI*t)**1.5*(TU.leafFall??1)}
// the leaf trees within reach of the camera: [x, z, crown height, crown radius, species]
function leafTrees(){const c=camera.position,T=[];if(typeof treeGroups==='undefined')return T;
  for(const gname in treeGroups)for(const a of treeGroups[gname]){const dx=a.x-c.x,dz=a.z-c.z;if(dx*dx+dz*dz>1600)continue;
    const sp=TREE_SP[treeSpecies(a.t,a.x,a.z)];if(sp.t!=='leafy')continue;const s=a.s||1,hu=sp.hull;
    T.push([a.x,a.z,hAt(a.x,a.z)+hu[3]*s,hu[1]*s,sp.id]);if(T.length>=60)return T}
  return T}
// every frame (main.js)
function leafTick(dt){if(typeof bench==='object'&&bench.on)return;
  if((leafF.treeT-=dt)<=0){leafF.treeT=2;leafF.rate=leafRate();leafF.trees=leafF.rate>0.01?leafTrees():[]}
  const W=typeof DWIND==='object'?DWIND:{x:0,z:0,s:1},ws=Math.min(14,W.s||0),
    cap=gfxKey==='low'?LEAF_N>>1:LEAF_N,L=leafF.L;
  // new leaves: a few a second per tree near, many more in a gust
  if(leafF.trees.length){leafF.acc+=dt*leafF.rate*leafF.trees.length*(0.6+0.15*ws*ws/4);
    while(leafF.acc>=1&&L.length<cap){leafF.acc-=1;const t=leafF.trees[(Math.random()*leafF.trees.length)|0],a=Math.random()*6.283,r=Math.sqrt(Math.random())*t[3],P=LEAF_COL[t[4]]||LEAF_COL.oak;
      L.push({x:t[0]+Math.cos(a)*r,y:t[2]+(Math.random()-0.3)*t[3]*0.8,z:t[1]+Math.sin(a)*r,vx:0,vz:0,ph:Math.random()*6.28,sp:2+Math.random()*4,rx:Math.random()*6.28,ry:Math.random()*6.28,
        fall:0.55+Math.random()*0.5,col:P[(Math.random()*P.length)|0],s:0.8+Math.random()*0.6,land:0})}
    if(leafF.acc>3)leafF.acc=3}
  // fluttering down, downwind
  const im=leafIM,o=leafF.o,wx=W.x*ws*0.6,wz=W.z*ws*0.6;let n=0;
  for(let i=L.length-1;i>=0;i--){const f=L[i];f.ph+=dt*f.sp;
    if(f.land){f.land+=dt;if(f.land>1.2){L.splice(i,1);continue}}
    else{const e=Math.min(1,dt*1.5);f.vx+=(wx-f.vx)*e;f.vz+=(wz-f.vz)*e;
      f.x+=(f.vx+Math.cos(f.ph)*0.6)*dt;f.z+=(f.vz+Math.sin(f.ph*0.7)*0.6)*dt;f.y-=f.fall*(0.7+0.5*Math.abs(Math.sin(f.ph)))*dt;f.rx+=dt*f.sp*0.9;f.ry+=dt*f.sp*0.5;
      const g=hAt(f.x,f.z)+0.02;if(f.y<=g){f.y=g;f.land=0.001;f.rx=-Math.PI/2;f.ry=f.ph}}}
  for(const f of L){if(n>=LEAF_N)break;o.position.set(f.x,f.y,f.z);o.rotation.set(f.rx,f.ry,0);o.scale.setScalar(f.s*(f.land?Math.max(0,1-f.land/1.2):1));o.updateMatrix();
    im.setMatrixAt(n,o.matrix);im.setColorAt(n,leafF.c.setHex(f.col));n++}
  im.count=n;im.visible=n>0;if(n){im.instanceMatrix.needsUpdate=true;im.instanceColor.needsUpdate=true}}
