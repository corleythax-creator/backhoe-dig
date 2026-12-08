// Corley's Island: light that lands (Graphics: Light on the ground). Only a few of the town's lights can be real lights
// at once (forgetown.js bfLt, props.js propSpots), so every lamp, sign, lit window and headlight that is on also lays its
// light on what is under and beside it as a soft pool drawn over the scene, with no light added to any shader: a pool on
// the ground under a building's outside lamps and a wash up and down its wall, the light from a lit shop's front rooms
// spilling out onto the sidewalk, a neon sign's colour on the walk and its sheen toward the eye, and the town's cars'
// headlights on the road ahead with their tail lights' red behind. Forge Studio's pools.js (v1.176) brought over.
// A pool brightens what is there by its own colour (blend: what is drawn there x (1 + pool)), so dark asphalt stays dark
// and a pale sidewalk lights up, as light does; its strength is what the light would add over what the sky and the moon
// light it with (lndAmb), capped. A light that holds one of the real lights now has its pool faded out (it lights the
// ground itself). The island's own street lamps and the placed lamps keep their pools (daynight.js dnPools, props.js
// propPools). Only how it looks: nothing is saved.
//   lndTick(lamp, ll, dt) from daynight.js: the static pools dealt out every LND_EVERY s within LND_FAR of the camera,
//   the moving ones (headlights, sheen) every frame
const LND_MAX=512,LND_DYN=64,LND_EVERY=0.5,LND_FAR=160,LND_POOL=0.6,LND_HEAD=1.4,LND_TAIL=0.62;
function lndTex(n,fn){const d=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const v=Math.max(0,Math.min(1,fn((i+0.5)/n*2-1,(j+0.5)/n*2-1)))*255,k=(j*n+i)*4;d[k]=d[k+1]=d[k+2]=v;d[k+3]=255}
  const t=new THREE.DataTexture(d,n,n);t.needsUpdate=true;t.magFilter=t.minFilter=THREE.LinearFilter;return t}
const lnd=(function(){
  const G=new THREE.Group();G.name='light pools';G.visible=false;scene.add(G);
  // a pool: brightest under the light, falling away as light does, to nothing at the edge
  const round=lndTex(64,(x,y)=>{const r=Math.hypot(x,y);return r>=1?0:(1-r*r)**2/(1+6*r*r)});
  // up and down a wall from a light a quarter of the way down: a scallop, narrow at the light, wider below
  const wash=lndTex(64,(x,y)=>{const d=0.5-y,w=d>0?0.15+0.6*d:0.15;return Math.exp(-((x/w)**2)*2)*(d>0?(1-d/1.55)**2:Math.exp(d*6))});
  // a sheen on the ground: long along its length, fading toward the eye
  const streak=lndTex(64,(x,y)=>Math.exp(-(x*x)*6)*((1+y)/2)**1.4*Math.min(1,(1-y)*6));
  const mat=(map,mul)=>new THREE.MeshBasicMaterial(Object.assign({map,transparent:true,depthWrite:false,toneMapped:false,fog:false,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4},mul?{blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.DstColorFactor,blendDst:THREE.OneFactor}:{blending:THREE.AdditiveBlending}));
  const flat=new THREE.PlaneGeometry(2,2);flat.rotateX(-Math.PI/2);const up=new THREE.PlaneGeometry(1,1);
  const make=(geo,m,n,name)=>{const o=new THREE.InstancedMesh(geo,m,n);o.name=name;o.count=0;o.frustumCulled=false;o.raycast=()=>{};o.castShadow=o.receiveShadow=false;
    o.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3);o.renderOrder=3;G.add(o);return o};
  const rm=mat(round,1);
  return {G,g:make(flat,rm,LND_MAX,'light pools on the ground'),w:make(up,mat(wash,1),LND_MAX>>2,'light on walls'),d:make(flat,rm,LND_DYN,'moving light pools'),
    s:make(flat,mat(streak,0),LND_DYN,'neon on the ground'),a:make(flat,mat(round,0),LND_MAX>>3,'coloured light on the ground'),
    on:false,t:0,lit:false,amb:1,streaks:[],m:new THREE.Matrix4(),q:new THREE.Quaternion(),e:new THREE.Euler(),p:new THREE.Vector3(),sc:new THREE.Vector3(),v:new THREE.Vector3(),
    c:new THREE.Color(),cam:new THREE.Vector3(),box:new Map()}})();
function lndGfx(on){lnd.on=!!on;if(!on)lnd.G.visible=false;lnd.t=0}
lndGfx(gfxCur.pools);
function lndPut(M,i,x,y,z,yaw,sx,sy,sz,r,g,b,pitch){const L=lnd;L.e.set(pitch||0,yaw,0,'YXZ');L.q.setFromEuler(L.e);
  L.m.compose(L.p.set(x,y,z),L.q,L.sc.set(sx,sy,sz));M.setMatrixAt(i,L.m);M.instanceColor.setXYZ(i,r,g,b)}
// the ground under a pool: the highest of its middle and four points half way out (on a curb's edge it lies on the walk,
// not under it), never an upper floor over it (lim)
function lndY(x,z,r,lim){let y=hAt(x,z,lim);const h=r*0.5;for(const [a,b] of [[h,0],[-h,0],[0,h],[0,-h]])y=Math.max(y,hAt(x+a,z+b,lim));return y}
function lndGround(M,x,y,z,rx,rz,yaw,r,g,b){const i=M.count;if(i>=M.instanceMatrix.count||!(r+g+b>0.01))return;lndPut(M,i,x,y+0.04,z,yaw,rx,1,rz,r,g,b);M.count++}
function lndWall(x,y,z,nx,nz,w,h,r,g,b){const M=lnd.w,i=M.count;if(i>=M.instanceMatrix.count||!(r+g+b>0.01))return;lndPut(M,i,x+nx*0.04,y,z+nz*0.04,Math.atan2(nx,nz),w,h,1,r,g,b);M.count++}
// how strongly the sky and the moon (or the sun) light the ground now, in the units the pools' strength is worked in
function lndAmb(){return Math.max(0.08,((hemiL0?hemiL0.intensity:0)+sun.intensity*0.35)/LI)}
// a building kind's walls' box in its own space (the outside lamps' walls, the front the shops' rooms spill out of)
function lndBox(L,K){if(lnd.box.has(K))return lnd.box.get(K);const it=bf.lib[L.id];let b=null;
  if(it&&Array.isArray(it.walls)&&it.walls.length){let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const w of it.walls){x0=Math.min(x0,w[0],w[2]);x1=Math.max(x1,w[0],w[2]);z0=Math.min(z0,w[1],w[3]);z1=Math.max(z1,w[1],w[3])}b={x0,x1,z0,z1}}
  lnd.box.set(K,b);return b}
// every LND_EVERY s: the lit lamps, lit front rooms and signs of the buildings within LND_FAR, as pools
function lndDeal(lamp,ll){const L=lnd,A=L.amb=lndAmb(),cam=camera.getWorldPosition(L.cam),v=L.v,c=L.c,col=(k,cc)=>[cc.r*k,cc.g*k,cc.b*k];
  L.g.count=L.w.count=L.a.count=0;L.streaks.length=0;
  const held=new Map();if(typeof bfLt!=='undefined')for(const s of bfLt.all)if(s.l&&s.k>0)held.set(s.l,s.k*(s.e||1));
  if(typeof bf!=='undefined')for(const Lt of bf.lots){const B=Lt.b;if(!B||!B.g.visible||!B.K.lights.length)continue;
    const P=B.g.position;if(Math.hypot(cam.x-P.x,cam.z-P.z)>LND_FAR+B.rad)continue;const bx=lndBox(Lt,B.K);B.g.updateMatrixWorld();
    const f=B.g.rotation.y,cs=Math.cos(f),sn=Math.sin(f),W=(lx,lz)=>[P.x+lx*cs+lz*sn,P.z-lx*sn+lz*cs];
    for(const l of B.K.lights){const on=l.auto?lamp*(typeof bfRoomK==='function'?bfRoomK(B,l.room):1):1;if(!(on>0.02))continue;
      const lm=l.k*l.k*800,cd=lm/12.57*ll*on*(TU.lndK??1);
      if(l.out){
        // an outside lamp: a pool on the ground under it, and a wash on its wall
        v.copy(l.p).applyMatrix4(B.g.matrixWorld);const gy=lndY(v.x,v.z,2,v.y-0.3),h=Math.max(0.6,v.y-gy),E=cd/(h*h),fade=1-(held.get(l)||0);
        const k=Math.min(2.5,E/A*LND_POOL)*fade,r=Math.max(1.5,Math.min(l.r*0.6,h*1.8));
        lndGround(L.g,v.x,gy,v.z,r,r,0,...col(k,l.col));
        if(bx){const lx=l.p.x,lz=l.p.z,dx=Math.min(Math.abs(lx-bx.x0),Math.abs(lx-bx.x1)),dz=Math.min(Math.abs(lz-bx.z0),Math.abs(lz-bx.z1));
          if(Math.min(dx,dz)<0.8){const nl=dz<dx?[0,Math.sign(lz-(bx.z0+bx.z1)/2)]:[Math.sign(lx-(bx.x0+bx.x1)/2),0],nx=nl[0]*cs+nl[1]*sn,nz=-nl[0]*sn+nl[1]*cs,
            wy=Math.max(gy+1.3,v.y-0.7),kw=Math.min(1.5,cd/0.5/A*LND_POOL*1.3)*fade,
            // the wall itself, out from the lamp's place on it
            wd=Math.min(dx,dz);lndWall(v.x-nx*wd,wy,v.z-nz*wd,nx,nz,2.0,2.6,...col(kw,l.col))}}
        continue}
      if(!bx||l.lvl>0)continue;
      const fz=bx.z1;if(l.p.z<fz-3.5)continue;
      if(l.kind==='neon'){
        // a neon sign in the window: its colour on the walk outside and a sheen toward the eye
        const [x,z]=W(l.p.x,fz+1.2),gy=lndY(x,z,1.5,l.p.y+P.y),k=Math.min(0.09,0.02*cd*8);
        if(L.a.count<L.a.instanceMatrix.count)lndGround(L.a,x,gy+0.005,z,1.6,1.6,0,...col(Math.max(k,0.05),l.col));
        lndGround(L.g,x,gy,z,1.8,1.8,0,...col(Math.min(1.2,cd*8/A*0.05),l.col));
        L.streaks.push({x,y:gy,z,len:4,w:1.4,r:l.col.r*0.18,g:l.col.g*0.18,b:l.col.b*0.18});continue}
      if(l.kind&&l.kind!=='light')continue;
      // a front room's light out through the shopfront onto the sidewalk
      const [x,z]=W(l.p.x,fz+1.6),gy=lndY(x,z,1.6,P.y+l.p.y),h=Math.max(0.6,P.y+l.p.y-gy),k=Math.min(1.5,cd/(h*h)/A*0.17);
      lndGround(L.g,x,gy,z,2.2,1.6,f,...col(k,l.col))}}
  for(const M of [L.g,L.w,L.a]){M.instanceMatrix.needsUpdate=true;if(M.instanceColor)M.instanceColor.needsUpdate=true}}
// each frame: the town's cars' headlights on the road ahead and their tail lights behind, and the signs' sheen
function lndFrame(head){const L=lnd,d=L.d,s=L.s,A=L.amb,cp=camera.getWorldPosition(L.cam);d.count=0;s.count=0;
  for(const q of L.streaks){if(s.count>=LND_DYN)break;const dx=cp.x-q.x,dz=cp.z-q.z,D=Math.hypot(dx,dz)||1,l=Math.min(q.len,D*0.8);
    lndPut(s,s.count++,q.x+dx/D*l/2,q.y+0.06,q.z+dz/D*l/2,Math.atan2(dx,dz),q.w/2,1,l/2,q.r,q.g,q.b)}
  if(head>0.01&&typeof tf!=='undefined'&&tf.drive){const tk=TU.lndK??1,k=Math.min(3,LND_HEAD/A)*head*tk,kr=Math.min(1.2,LND_TAIL/A)*head*tk;
    for(const c of tf.drive){if(d.count>LND_DYN-2)break;if(c.st==='park'&&!(c.v>0.3))continue;if(Math.hypot(c.x-cp.x,c.z-cp.z)>LND_FAR)continue;
      const sx=Math.sin(c.yaw),cz=Math.cos(c.yaw),fw=c.len/2+8,x=c.x+sx*fw,z=c.z+cz*fw,gy=hAt(x,z,c.g.position.y+1);
      lndPut(d,d.count++,x,gy+0.05,z,c.yaw,2.4,1,7.5,k,k*0.93,k*0.82);
      const bw=c.len/2+0.9,rx=c.x-sx*bw,rz=c.z-cz*bw;lndPut(d,d.count++,rx,hAt(rx,rz,c.g.position.y+1)+0.05,rz,c.yaw,1.5,1,1.4,kr,kr*0.08,kr*0.06)}}
  for(const M of [d,s]){M.instanceMatrix.needsUpdate=true;M.instanceColor.needsUpdate=true}}
function lndTick(lamp,ll,dt){const L=lnd,lit=L.on&&lamp>0.01&&!edOn;L.G.visible=lit;if(!lit){L.t=0;return}
  if((L.t-=dt)<=0){L.t=LND_EVERY;lndDeal(lamp,ll)}
  lndFrame(lamp)}
