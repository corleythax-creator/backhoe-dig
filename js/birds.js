// Corley's Island: birds (realism item 42). Gulls wheel over the marina by day, crows sit on the wires behind Main
// Street and lift off when someone comes near, songbirds peck about under the trees near you and flit to the next tree.
// All of them are three instanced meshes (one draw each, no shadows) sharing one small shader: the wings flap in the
// vertex shader (iF: phase, flap, beat; a negative flap folds them), so nothing is skinned and nothing new is loaded.
// Tuning: Island time `birds`. Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const BIRD={on:false,t:0,G:[],C:[],S:[],sT:0,sAt:null,day:0};
const BIRD_U={uT:{value:0}};
// a bird along +z: body, head, tail, and two wings (aW: signed distance out along the wing, 0 on the body); colours per
// vertex (wing tips and backs), tinted per kind by the instance colour
function birdGeo(L,span,tipC,backC,bellyC,beakC=tipC){const P=[],C=[],W=[],tri=(a,b,c,ca,cb,cc,wa=0,wb=0,wc=0)=>{P.push(...a,...b,...c);C.push(...ca,...cb,...cc);W.push(wa,wb,wc)};
  const h=L*0.13,w=L*0.12,n=[0,0,L*0.62],t=[0,h*0.1,-L*0.5],u=[0,h,0],d=[0,-h,0],l=[-w,0,0],r=[w,0,0];
  // body: a lathe of rings along z (tail base to beak), the head raised; back colour above, belly below
  const PR=[[-0.42,0.035,0],[-0.26,0.1,0],[-0.05,0.13,0],[0.16,0.115,0.01],[0.27,0.07,0.04],[0.34,0.085,0.06],[0.44,0.06,0.06],[0.5,0.012,0.05]],S=7,ring=[];
  for(const [z,rr,dy] of PR){const R=[];for(let k=0;k<S;k++){const an=k/S*6.2832;R.push([Math.cos(an)*rr*L*0.95,dy*L+Math.sin(an)*rr*L*0.9,z*L])}ring.push(R)}
  const col=p=>p[1]>h*0.1?backC:bellyC;
  for(let i=0;i<PR.length-1;i++)for(let k=0;k<S;k++){const a=ring[i][k],b=ring[i][(k+1)%S],c=ring[i+1][(k+1)%S],e=ring[i+1][k];
    const beak=i===PR.length-2?beakC:null;tri(a,c,b,col(a),beak||col(c),col(b));tri(a,e,c,col(a),beak||col(e),beak||col(c))}
  // tail fan
  const tf=[0,h*0.15,-L*0.42];tri(tf,[-w*1.3,h*0.1,-L*0.68],[w*1.3,h*0.1,-L*0.68],backC,tipC,tipC);tri(tf,[w*1.3,h*0.1,-L*0.68],[-w*1.3,h*0.1,-L*0.68],backC,tipC,tipC);
  // wings: a broad inner part and a swept tip, both faces
  for(const s of [-1,1]){const a=[s*w*0.6,h*0.4,L*0.22],b=[s*w*0.6,h*0.4,-L*0.12],c=[s*span*0.55,h*0.4,L*0.12],e=[s*span*0.55,h*0.4,-L*0.12],f=[s*span,h*0.4,-L*0.18];
    const wa=s*w*0.6,wc=s*span*0.55,wf=s*span;
    for(const flip of [0,1]){const T=(p,q,o,cp,cq,co,x,y,z)=>flip?tri(p,o,q,cp,co,cq,x,z,y):tri(p,q,o,cp,cq,co,x,y,z);
      T(a,c,b,backC,backC,backC,wa,wc,wa);T(b,c,e,backC,backC,backC,wa,wc,wc);T(c,f,e,backC,tipC,backC,wc,wf,wc)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
  g.setAttribute('aW',new THREE.Float32BufferAttribute(W,1));g.computeVertexNormals();return g}
function birdMat(){const m=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  m.onBeforeCompile=sh=>{sh.uniforms.uT=BIRD_U.uT;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aW;attribute vec3 iF;uniform float uT;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
  {float s=sign(aW),d=abs(aW),fold=max(0.0,-iF.y),fl=max(0.0,iF.y);
   float a=fl*0.85*sin(uT*iF.z+iF.x)+0.08*(1.0-fold);
   transformed.x=s*d*cos(a)*(1.0-0.88*fold);transformed.y+=d*sin(a)-0.25*fold*d*0.3;transformed.z-=fold*d*0.35;
   if(aW==0.0)transformed.x=position.x;}`);};
  m.customProgramCacheKey=()=>'birds';return m}
function birdMesh(geo,n,mat){const m=new THREE.InstancedMesh(geo,mat,n);m.count=0;m.frustumCulled=false;m.castShadow=false;m.receiveShadow=false;
  m.geometry.setAttribute('iF',new THREE.InstancedBufferAttribute(new Float32Array(n*3),3));m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3).fill(1),3);
  scene.add(m);return m}
function birdsInit(){if(BIRD.on)return;BIRD.on=true;const M=birdMat();
  const wht=[0.95,0.95,0.94],grey=[0.62,0.66,0.7],blk=[0.06,0.06,0.07],brn=[0.42,0.32,0.22],buff=[0.78,0.68,0.52];
  BIRD.gm=birdMesh(birdGeo(0.5,0.68,blk,grey,wht,[0.9,0.72,0.2]),10,M);
  BIRD.cm=birdMesh(birdGeo(0.44,0.48,[0.03,0.03,0.04],blk,[0.08,0.08,0.09]),8,M);
  BIRD.sm=birdMesh(birdGeo(0.15,0.13,[0.25,0.18,0.12],brn,buff,[0.2,0.18,0.15]),12,M);
  // (145) pigeons: slate grey with dark wing bars, on the square by the fountain and on Main Street's walks
  BIRD.pm=birdMesh(birdGeo(0.36,0.66,[0.16,0.17,0.2],[0.42,0.45,0.52],[0.55,0.56,0.62],[0.3,0.28,0.3]),18,M);
  BIRD.PF=[[SQ.ax+3,SQ.fz-6,7],[-6.2,639,5],[6.2,668,6]].map(([x,z,k],j)=>({x,z,st:'peck',t:0,R:9+j*2,B:Array.from({length:k},(_,i)=>({dx:(Math.random()-0.5)*3,dz:(Math.random()-0.5)*2.4,yaw:Math.random()*6.283,t:Math.random(),ph:j*3+i*1.7}))}));
  // gulls: each its own circle over the marina and the water off it
  const cx=MAR.x,cz=MAR.z0-32;for(let i=0;i<10;i++){const r=12+((i*37)%23),h=7+((i*13)%11);
    BIRD.G.push({cx:cx+((i*29)%30)-15,cz:cz+((i*17)%24)-12,r,h,a:i*1.7,w:(0.18+((i*7)%5)*0.03)*(i%3?1:-1),fl:0,fT:Math.random()*4})}
  // crows: perches on the wires behind Main Street, from the poles (mainland.js mainAlleys)
  BIRD.perch=[];const P=typeof MAIN_POLES!=='undefined'?MAIN_POLES:[];
  for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1];if(a[0]!==b[0]||Math.abs(b[1]-a[1])>45)continue;const L=Math.abs(b[1]-a[1]),sg=0.35+0.0025*L*L/10;
    for(const tx of [-1.05,1.05]){const ya=baseHeight(a[0],a[1])+9.4,yb=baseHeight(b[0],b[1])+9.4;
      for(const t of [0.3,0.38,0.62,0.7])BIRD.perch.push({x:a[0]+tx,z:a[1]+(b[1]-a[1])*t,y:ya+(yb-ya)*t-sg*4*t*(1-t)+0.05,yaw:b[1]>a[1]?Math.PI/2:-Math.PI/2})}}
  const hs=k=>{const x=Math.sin(k*91.7)*43758.5;return x-Math.floor(x)};
  if(BIRD.perch.length)for(let i=0;i<8;i++){const p=BIRD.perch[Math.floor(hs(i+3)*BIRD.perch.length)];BIRD.C.push({p,x:p.x,y:p.y,z:p.z,st:'sit',t:0,yaw:p.yaw+(hs(i)<0.5?0:Math.PI),fl:0,ph:hs(i*5)*6})}
  for(let i=0;i<12;i++)BIRD.S.push({x:0,y:-999,z:0,vx:0,vz:0,yaw:0,st:'off',t:0,ph:i*1.3,hx:0,hz:0,fl:0});
  if(typeof gpuWarm==='function')try{gpuWarm(BIRD.gm)}catch(e){}}
const BIRD_M=new THREE.Matrix4(),BIRD_Q=new THREE.Quaternion(),BIRD_E=new THREE.Euler(0,0,0,'YXZ'),BIRD_V=new THREE.Vector3(),BIRD_S=new THREE.Vector3(1,1,1);
function birdPut(mesh,i,x,y,z,yaw,pitch,roll,ph,fl,beat){BIRD_E.set(pitch,yaw,roll);BIRD_Q.setFromEuler(BIRD_E);BIRD_M.compose(BIRD_V.set(x,y,z),BIRD_Q,BIRD_S);mesh.setMatrixAt(i,BIRD_M);
  const f=mesh.geometry.attributes.iF.array;f[i*3]=ph;f[i*3+1]=fl;f[i*3+2]=beat}
function birdDone(mesh,n){mesh.count=n;if(n){mesh.instanceMatrix.needsUpdate=true;mesh.geometry.attributes.iF.needsUpdate=true}}
// where the worker or the machine he drives is: what birds shy from
function birdNear(){if(mode==='walk'&&!wk.inside)return [wk.x,wk.z,5];const R=typeof WK_RIDES!=='undefined'&&WK_RIDES[wk.inside||'ex'];const o=R?R.o:st;return [o.x,o.z,11]}
// a songbird spot: under a leafy tree near the camera, off roads and water
function birdTree(x0,z0,rmax,not){let best=null,n=0;for(const gname in treeGroups)for(const a of treeGroups[gname]){const d=Math.hypot(a.x-x0,a.z-z0);if(d>rmax||d<4||(not&&Math.hypot(a.x-not[0],a.z-not[1])<6))continue;
    if(Math.random()*(++n)<1)best=a}
  if(!best)return null;const an=Math.random()*6.283,r=1+Math.random()*2.2,x=best.x+Math.cos(an)*r,z=best.z+Math.sin(an)*r;
  if(baseHeight(x,z)<WATER+0.3)return null;roadAt(x,z);if(RD_o<0.5)return null;return [x,z]}
function birdsTick(dt){if(typeof TU!=='undefined'&&TU.birds===0){if(BIRD.on){BIRD.gm.count=BIRD.cm.count=BIRD.sm.count=BIRD.pm.count=0}return}
  if(!BIRD.on){if(typeof MAR==='undefined'||typeof treeGroups==='undefined')return;birdsInit()}
  BIRD.t+=dt;BIRD_U.uT.value=BIRD.t;
  const day=ss(0.0,0.12,LIGHT_DIR.y)*(1-ss(0.55,0.9,typeof weather==='object'?weather.r||0:0)),cx=camera.position.x,cz=camera.position.z,[nx,nz,nr]=birdNear();
  // gulls: wheeling, a few beats now and then, then a long glide; only by day and when the camera is within 400 m
  let n=0;if(day>0.3&&Math.hypot(cx-MAR.x,cz-MAR.z0)<400)for(const g of BIRD.G){g.a+=g.w*dt*(14/g.r);g.fT-=dt;if(g.fT<=0){g.fl=g.fl?0:1;g.fT=g.fl?1+Math.random()*1.5:3+Math.random()*6}
    const x=g.cx+Math.cos(g.a)*g.r,z=g.cz+Math.sin(g.a)*g.r,y=WATER+g.h+Math.sin(g.a*2.3)*1.2,yaw=Math.atan2(-Math.sin(g.a)*Math.sign(g.w),Math.cos(g.a)*Math.sign(g.w));
    birdPut(BIRD.gm,n++,x,y,z,yaw,0,-0.35*Math.sign(g.w),g.a*3,g.fl?1:0.06,g.fl?7:2)}
  birdDone(BIRD.gm,n);
  // crows: on the wire till someone comes close, then up and off in a loop, back to a wire after a while
  n=0;if(BIRD.C.length&&day>0.15)for(const c of BIRD.C){const dn=Math.hypot(c.x-nx,c.z-nz);
    if(c.st==='sit'){if(dn<nr+4){c.st='fly';c.t=0;c.ax=c.x;c.az=c.z;c.dir=Math.atan2(c.x-nx,c.z-nz)+(Math.random()-0.5)}
      birdPut(BIRD.cm,n++,c.x,c.y,c.z,c.yaw+Math.sin(BIRD.t*0.7+c.ph)*0.15,0.15,0,0,-1,0)}
    else{c.t+=dt;const T=c.t,R=18,a=c.dir;
      if(T<14){// out and round in a wide loop, climbing then gliding
        const k=T/14,ang=a+k*Math.PI*2*0.9,x=c.ax+Math.sin(a)*R*Math.sin(k*Math.PI)+Math.sin(ang)*R*0.5*k,z=c.az+Math.cos(a)*R*Math.sin(k*Math.PI)+Math.cos(ang)*R*0.5*k,y=c.p.y+4*Math.sin(k*Math.PI);
        const yaw=Math.atan2(x-c.x,z-c.z);c.x=x;c.z=z;c.y=y;birdPut(BIRD.cm,n++,x,y,z,yaw,0,0,c.ph,T<4||T>11?1:0.15,8)}
      else{// settle on another perch away from whoever scared it
        let best=c.p,bd=-1;for(let k=0;k<6;k++){const p=BIRD.perch[Math.floor(Math.random()*BIRD.perch.length)];const d=Math.hypot(p.x-nx,p.z-nz);if(d>bd){bd=d;best=p}}
        c.p=best;c.x=best.x;c.y=best.y;c.z=best.z;c.yaw=best.yaw+(Math.random()<0.5?0:Math.PI);c.st='sit'}}}
  birdDone(BIRD.cm,n);
  // songbirds: a little flock on the ground under a tree near the camera, pecking and hopping; startled or bored, they
  // flit off together in a bounding flight to the next tree
  n=0;
  if(day>0.4){BIRD.sT-=dt;const fl=BIRD.S;
    if(!BIRD.sAt||Math.hypot(BIRD.sAt[0]-cx,BIRD.sAt[1]-cz)>45){const p=birdTree(cx,cz,32);if(p){BIRD.sAt=p;for(const b of fl){b.x=p[0]+(Math.random()-0.5)*2.4;b.z=p[1]+(Math.random()-0.5)*2.4;b.st='peck';b.t=Math.random()*2}BIRD.sT=20+Math.random()*25}}
    else{const scare=Math.hypot(BIRD.sAt[0]-nx,BIRD.sAt[1]-nz)<nr+1.5;
      if((scare||BIRD.sT<=0)&&fl[0].st!=='fly'){const p=birdTree(BIRD.sAt[0],BIRD.sAt[1],30,scare?[nx,nz]:BIRD.sAt);if(p){BIRD.sAt=p;BIRD.sT=20+Math.random()*30;
          for(const b of fl){b.st='fly';b.t=-Math.random()*0.5;b.fx=b.x;b.fz=b.z;b.hx=p[0]+(Math.random()-0.5)*2.4;b.hz=p[1]+(Math.random()-0.5)*2.4}}}}
    if(BIRD.sAt)for(const b of fl){b.t+=dt;let y,yaw=b.yaw,f=-1,beat=0;
      if(b.st==='fly'){const L=Math.hypot(b.hx-b.fx,b.hz-b.fz),T=Math.max(1.2,L/7),k=Math.max(0,Math.min(1,b.t/T));b.x=b.fx+(b.hx-b.fx)*k;b.z=b.fz+(b.hz-b.fz)*k;
        y=baseHeight(b.x,b.z)+0.1+Math.sin(k*Math.PI)*Math.min(4,1+L*0.12)+0.25*Math.sin(b.t*9+b.ph)*(1-Math.abs(2*k-1));yaw=b.yaw=Math.atan2(b.hx-b.fx,b.hz-b.fz);f=0.5+0.5*Math.sin(b.t*4+b.ph)>0.4?1:0.05;beat=24;
        if(k>=1){b.st='peck';b.t=0}}
      else{// pecking: hop a little now and then, the body tipping down to peck
        if(b.t>0.6+(b.ph%1.3)){b.t=0;if(Math.random()<0.45){const a=Math.random()*6.283;b.x+=Math.cos(a)*0.15;b.z+=Math.sin(a)*0.15;b.yaw=a}}
        y=hAt(b.x,b.z)+0.035+(b.t<0.15?Math.sin(b.t/0.15*Math.PI)*0.04:0)}
      if(b.st==='peck'&&Math.hypot(b.x-cx,b.z-cz)>60)continue;
      birdPut(BIRD.sm,n++,b.x,y,b.z,yaw,b.st==='peck'&&b.t>0.3&&b.t<0.45?0.5:0,0,b.ph,f,beat)}}
  birdDone(BIRD.sm,n)
  // pigeons: a small flock each, walking and pecking; someone within a few steps and they clatter up together, wheel
  // round over the roofs and come down again once the walk is clear
  n=0;if(day>0.25&&BIRD.PF)for(const F of BIRD.PF){if(Math.hypot(F.x-cx,F.z-cz)>90)continue;F.t+=dt;const near=Math.hypot(F.x-nx,F.z-nz)<nr+2.5;
    if(F.st==='peck'&&near){F.st='fly';F.t=0}
    if(F.st==='fly'&&F.t>9&&!near){F.st='land';F.t=0}F.a=(F.a||0)+dt*0.55;
    for(const b of F.B){let x,y,z,yaw=b.yaw,f=-1,beat=0,pt=0;const g=hAt(F.x+b.dx,F.z+b.dz);
      if(F.st==='peck'){b.t+=dt;if(b.t>0.5+(b.ph%0.9)){b.t=0;if(Math.random()<0.5){b.yaw+=(Math.random()-0.5)*1.6;b.dx=Math.max(-2.4,Math.min(2.4,b.dx+Math.sin(b.yaw)*0.12));b.dz=Math.max(-2,Math.min(2,b.dz+Math.cos(b.yaw)*0.12))}}
        x=F.x+b.dx;z=F.z+b.dz;y=g+0.06+(b.t<0.12?0.02:0);yaw=b.yaw;pt=b.t>0.25&&b.t<0.4?0.45:0}
      else{const a=F.a+b.ph,up=F.st==='fly'?Math.min(1,F.t/2.5):Math.max(0,1-F.t/3),r=F.R*(0.6+0.4*up)+(b.ph%2);
        x=F.x+b.dx*(1-up)+Math.cos(a)*r*up;z=F.z+b.dz*(1-up)+Math.sin(a)*r*up;y=g+0.06+up*(7+(b.ph%3))+Math.sin(a*1.7)*0.6*up;yaw=up>0.2?Math.atan2(-Math.sin(a),Math.cos(a)):b.yaw;f=up>0.05?(F.t%3<1.6||F.st==='land'?1:0.1):-1;beat=11;
        if(F.st==='land'&&F.t>=3){F.st='peck';F.t=0}}
      birdPut(BIRD.pm,n++,x,y,z,yaw,pt,0,b.ph,f,beat)}}
  birdDone(BIRD.pm,n)}