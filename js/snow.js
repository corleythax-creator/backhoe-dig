// Corley's Island: snow that stays (idea 92). A snowfall no longer melts by the same afternoon: season.js's snow days
// build a snowpack (snowPack: each snow day adds to it, each day after takes some away, faster as the season warms and
// in rain, a little through each afternoon), which is what the ground, the grass and everything else show (uSeason.w).
// The same snow lies on what faces up on the town's buildings (their roofs, sills and porch roofs: snPatch, given to the
// Daylight buildings' shell materials by forgetown.js, never their furniture) and on the town's cars (their paint, townfolk.js tfCarPaint),
// and while there is a good pack the plough's piles stand along Main Street's and the cross street's curbs (snowPiles,
// one instanced draw, hidden otherwise). It lies along the trees' branches and on the evergreens' needles (snPatch on
// treeMats, k 2), is banked in drifts against the lee walls of buildings (snowDrifts: away from the day's wind, wind.js,
// gaps left at doors and none where a plough clears the road), and takes the worker's footprints and machines' tracks
// (prints.js, kinds 2 and 3). Snow is the real
// calendar's, the same on every device; only how much of it is drawn could ever change with the Graphics setting.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.

const SNOW={pack:0,key:'',piles:0};
// the snowpack today (0..1) from the last three weeks of season.js's snow days: a snow day lays 0.55, a day takes away
// 0.08 in the heart of winter up to 0.6 by early spring, a rainy day half as much again; at the day's hour, the
// afternoon's share of today's melt
function snowPack(){if(typeof seasonColdDay!=='function')return 0;const d=seasonDay(),c=typeof isleCal==='function'?isleCal():null,no=TU.seasonDay?d:c&&c.no||d,
    h=typeof townHour==='function'?townHour():9,key=d+'/'+no+'/'+Math.round(TU.seasonCold||0);
  if(key!==SNOW.key){SNOW.key=key;let p=0;
    for(let k=20;k>=0;k--){const dd=((d-k-1)%365+365)%365+1,day=seasonColdDay(dd,no-k),deep=dd>200?seasonSS(dd,330,352):1-seasonSS(dd,45,70);
      if(k>0)p=Math.max(0,p-(0.08+0.52*(1-deep))*(day.snow?0.3:1));if(day.snow)p=Math.min(1,p+0.55)}
    SNOW.day=p;SNOW.melt=0.08+0.52*(1-(d>200?seasonSS(d,330,352):1-seasonSS(d,45,70)))}
  const wet=typeof weather==='object'?weather.r||0:0;
  return Math.max(0,SNOW.day-SNOW.melt*(0.5+0.5*seasonSS(wet,0.2,0.7))*seasonSS(h,10,16))}
// snow on what faces up, for a material that has no season patch of its own (Standard and Physical: buildings, cars)
const SNOW_GLSL=`{if(uSeason.w*uSnK>0.001){vec3 snU=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz);float snUp=clamp(dot(normalize(normal),snU),0.0,1.0);
  vec3 snW=cameraPosition+(-vViewPosition)*mat3(viewMatrix);float snN=0.55*snVN(snW.xz*2.3)+0.45*snVN(snW.xz*0.6+4.1);
  float snT=step(1.5,uSnK),snS=smoothstep(0.7-0.5*uSeason.w,0.85-0.3*uSeason.w,snN)*smoothstep(0.1,0.38,uSeason.w)*smoothstep(mix(0.55,0.12,snT),mix(0.9,0.55,snT),snUp)*min(uSnK,1.0);
  // (Dec 22) a wood further off is grey twigs and dark boughs with snow among them: left as white as a near branch, its
  // thin bright twigs broke up into speckles from across the bay
  snS*=1.0-0.66*step(1.1,uSnK)*smoothstep(14.0,120.0,length(vViewPosition));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.9,0.92,0.96),snS*0.92);
  // (item 220) snow sparkles in low sun: here and there a crystal faces you and flashes, changing as you move
  if(uSnSp>0.001){float spD=length(vViewPosition);if(spD<32.0){float spQ=64.0/exp2(floor(log2(max(1.0,spD*0.3))));vec3 spV=normalize(vViewPosition);
    float spR=snH(floor(snW.xz*spQ)+floor(spV.x*9.0+spV.z*7.0+spV.y*5.0)*17.0);
    totalEmissiveRadiance+=vec3(1.0,0.96,0.88)*(step(0.993,spR)*snS*uSnSp*(1.0-smoothstep(10.0,32.0,spD))*2.2);}}}}
`;
const SNOW_VN=`float snH(vec2 c){return fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453);}
float snVN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(snH(i),snH(i+vec2(1,0)),f.x),mix(snH(i+vec2(0,1)),snH(i+vec2(1,1)),f.x),f.y);}
`;
// k: how much it takes (0 to 1; 1.4 for leaves and needles, which keep less of it further off; 2 for thin things, the trees' branches and needles: as much, on surfaces only partly
// facing up, as snow lies along the top of a branch) (a uniform of its own, so materials that take none, a building's floors and furniture, share the
// same shader as those that do: the town's buildings all get the patch, forgetown.js bfPhong, and their shells k 1)
// (Daylight names floors 'floor ...', library pieces by their model: those stay dry even on a shell)
const SN_DRY=/floor|furniture|collision|sofa|_/i;
function snPatch(m,k){if(!m||!(m.isMeshStandardMaterial||m.isMeshPhongMaterial||m.isMeshLambertMaterial))return m;
  if(m.userData.snP){if(k&&m.userData.snK&&!SN_DRY.test(m.name||'')&&!m.transparent)m.userData.snK.value=Math.max(m.userData.snK.value,k);return m}
  m.userData.snP=1;const K={value:k==null||SN_DRY.test(m.name||'')||m.transparent?0:k};Object.defineProperty(m.userData,'snK',{value:K,enumerable:false});
  // the program's key: what it was (its own patches' code) and this one's, so it never shares a program it should not
  const key=m.customProgramCacheKey()+'|sn',old=m.onBeforeCompile;m.onBeforeCompile=function(sh,r){if(old)old.call(this,sh,r);if(sh.fragmentShader.includes('uniform float uSnK;'))return;
    Object.assign(sh.uniforms,SEASON_U);sh.uniforms.uSnK=K;
    // (declared at the very top, and any other patch's own line taken out: the shop windows' stands inside their #ifdef, so with the
    // rooms behind the glass off, going down to Low, the shader did not build)
    const head='uniform vec4 uSeason;\nuniform float uSnSp;\n';sh.fragmentShader=sh.fragmentShader.replaceAll('uniform vec4 uSeason;','').replaceAll('uniform float uSnSp;','');
    sh.fragmentShader=head+'uniform float uSnK;\n'+SNOW_VN+sh.fragmentShader.replace('#include <emissivemap_fragment>',SNOW_GLSL+'#include <emissivemap_fragment>')};
  m.customProgramCacheKey=()=>key;m.needsUpdate=true;return m}
// the plough's piles along the curbs: lumpy mounds every few metres, as tall as the pack allows
const SNOW_PILE_N=96;
// (Dec 22) smooth and lumpy, and grey with the street's grit: they were white facets (their corners were not shared, so
// every triangle had a light of its own) that burnt out to a glow under the street lamps at night
const snowPileMat=(()=>{const m=new THREE.MeshStandardMaterial({color:0xb9bec6,roughness:0.95});
  m.onBeforeCompile=sh=>{sh.fragmentShader=SNOW_VN+sh.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  {vec3 pW=cameraPosition+(-vViewPosition)*mat3(viewMatrix);vec2 pQ=pW.xz+pW.y*vec2(0.7,-0.6);float pA=snVN(pQ*2.1),pB=snVN(pQ*7.0+3.7),pC=snVN(pQ*23.0);
  // crumbs and lumps in the light, fading out before they are smaller than a pixel
  float pH=(0.05*pB+0.014*pC)*(1.0-smoothstep(8.0,28.0,length(vViewPosition)));vec3 pX=dFdx(-vViewPosition),pY=dFdy(-vViewPosition),pR=cross(pY,normal),pS=cross(normal,pX);float pD=dot(pX,pR);
  normal=normalize(abs(pD)*normal-sign(pD)*(dFdx(pH)*pR+dFdy(pH)*pS));
  float pG=smoothstep(0.35,0.95,0.5*pA+0.35*pB+0.15*pC+0.25*(1.0-clamp(dot(normal,normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz)),0.0,1.0)));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.2,0.185,0.165),pG*0.75);}`)
  // held back where a lamp or a shop window is close, so the lumps still show there instead of burning out
  .replace('#include <opaque_fragment>','{float pL=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)),pE=max(0.0,pL-0.45);if(pE>0.0)outgoingLight*=(0.45+pE/(1.0+2.2*pE))/pL;}\n#include <opaque_fragment>')};
  m.customProgramCacheKey=()=>'snpile2';return m})();
const snowPileIM=(()=>{const src=new THREE.IcosahedronGeometry(1,6),S=src.attributes.position,at=new Map(),P=[],I=[];
  for(let i=0;i<S.count;i++){const x=S.getX(i),y=S.getY(i),z=S.getZ(i),k=[x,y,z].map(v=>Math.round(v*1e4)).join();let n=at.get(k);
    if(n===undefined){n=P.length/3;at.set(k,n);const r=1+0.18*Math.sin(x*5.1+z*3.7)*Math.cos(y*4.3+x*2.1)+0.07*Math.sin(x*11.3-z*4.9+1.3)*Math.cos(z*9.7+y*6.1)+0.03*Math.sin(x*23+z*19);P.push(x*r,Math.max(-0.1,y)*r,z*r)}I.push(n)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();
  const im=new THREE.InstancedMesh(g,snowPileMat,SNOW_PILE_N);im.count=0;im.visible=false;im.receiveShadow=true;scene.add(im);return im})();
// the drifts and the icicles' plain snow
const snowDriftMat=new THREE.MeshStandardMaterial({color:0xe8ecf2,roughness:0.82});
function snowPiles(k){const im=snowPileIM;if(k<0.25){if(im.visible){im.visible=false;im.count=0}return}
  if(Math.abs(k-SNOW.piles)<0.05&&im.visible)return;SNOW.piles=k;const o=new THREE.Object3D(),s=ss(0.25,0.8,k);let n=0;
  const put=(x,z,a,i)=>{if(n>=SNOW_PILE_N)return;const r=Math.sin(i*12.9898)*43758.5453,j=r-Math.floor(r);
    o.position.set(x,hAt(x,z)-0.05,z);o.rotation.set(0,a+j,0);o.scale.set((0.8+0.6*j)*(0.5+0.5*s),(0.25+0.3*j)*s+0.05,(0.5+0.3*j)*(0.5+0.5*s));o.updateMatrix();im.setMatrixAt(n++,o.matrix)};
  // Main Street's two curbs (x = +-MST.x), then the cross street's (z = MST.cz +- MST.cw), a pile every 7 m or so (skipping some, as a plough leaves them)
  for(let i=0,z=MST.z0+6;z<MST.z1-4;z+=7,i++){if(i%4===3||Math.abs(z-MST.cz)<MST.cw+4)continue;put(-MST.x+0.5,z,0,i);put(MST.x-0.5,z+3,0,i+50)}
  for(let i=0,x=MST_XW.x[0]+4;x<MST_XW.x[1]-4;x+=7,i++){if(Math.abs(x)<MST.x+3||i%4===3)continue;put(x,MST.cz-MST.cw+0.45,Math.PI/2,i+90);put(x+3,MST.cz+MST.cw-0.45,Math.PI/2,i+130)}
  im.count=n;im.visible=n>0;im.instanceMatrix.needsUpdate=true}
// the trees' bark and leaves (trees.js treeMats; the undergrowth keeps its own season look, brush.js): snow along the
// tops of the branches and on the needles, their own uniform so the same shaders serve with and without it
// (125) the leaf cards take it only where they face up (k 1): at k 2 every card's sunny side caught a fleck, and a crown
// still in leaf read from the street as white specks; the branches keep k 2
for(const k of ['bark','birch','pbark','fol'])if(typeof treeMats!=='undefined'&&treeMats[k])snPatch(treeMats[k],k==='fol'?1.4:2);
// drifts: one long low bank along the lee side of each building's footprint (SOLIDS foot:1, the side facing the way the
// day's wind blows to, DWIND), deepest at the wall and tapering out, broken where a door is (RM_DOORS) and left off where
// the ground in front is a plough's road (roadAmt). Drawn in the plain snow (snowDriftMat); built again when the
// pack, the day's wind or the buildings change (the map editor moves them), looked at every few seconds
const SNOW_DRIFT_N=240;
const snowDriftIM=(()=>{const g=new THREE.PlaneGeometry(1,1,16,6);g.rotateX(-Math.PI/2);const P=g.attributes.position;
  // x along the wall (-0.5..0.5), z out from it (0 at the wall to 1): highest at the wall, ends rounded, a few ripples
  for(let i=0;i<P.count;i++){const u=P.getX(i)*2,v=P.getZ(i)+0.5,e=Math.pow(Math.max(0,1-u*u),0.45),r=1+0.12*Math.sin(u*7.3+v*3.1);
    P.setXYZ(i,u/2,Math.pow(Math.max(0,1-v),1.6)*e*r-0.04,v*(0.75+0.25*e))}
  g.computeVertexNormals();const im=new THREE.InstancedMesh(g,snowDriftMat,SNOW_DRIFT_N);im.count=0;im.visible=false;im.receiveShadow=true;im.frustumCulled=false;scene.add(im);return im})();
SNOW.dk='';SNOW.dt=0;
function snowDrifts(k,dt){const im=snowDriftIM;if(k<0.2){if(im.visible){im.visible=false;im.count=0;SNOW.dk=''}return}
  if((SNOW.dt-=dt||0.5)>0&&im.visible)return;SNOW.dt=4;
  const wx=typeof DWIND!=='undefined'?DWIND.x:0.8,wz=typeof DWIND!=='undefined'?DWIND.z:0.6;let h=0,nf=0;
  for(const b of SOLIDS)if(b.foot){h=(h*31+Math.round(b.x*10)+Math.round(b.z*7)+Math.round(b.hx*3))|0;nf++}
  const key=[Math.round(k*12),Math.round(Math.atan2(wx,wz)*8),nf,h].join('/');if(key===SNOW.dk)return;SNOW.dk=key;
  const o=new THREE.Object3D(),s=ss(0.2,0.8,k),D=typeof RM_DOORS!=='undefined'?RM_DOORS:[];let n=0;
  for(const b of SOLIDS){if(!b.foot||n>=SNOW_DRIFT_N)continue;
    // the lee faces: outward normal (nx, nz) along the wind
    for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){const d=nx*wx+nz*wz;if(d<0.3)continue;
      const L=nx?b.hz:b.hx,cx=b.x+nx*b.hx,cz=b.z+nz*b.hz,tx=nz?1:0,tz=nx?1:0;
      // the doors on this face: gaps 2.6 m wide
      const gaps=[];for(const q of D){const off=(q.x-cx)*nx+(q.z-cz)*nz,along=(q.x-cx)*tx+(q.z-cz)*tz;if(Math.abs(off)<1.6&&Math.abs(along)<L+1)gaps.push(along)}
      gaps.sort((a,b)=>a-b);let a0=-L+0.6;
      for(const g of gaps.concat([L-0.6+1.3])){const a1=g-1.3;if(a1-a0>=1.8&&n<SNOW_DRIFT_N){const m=(a0+a1)/2,len=a1-a0,x=cx+tx*m,z=cz+tz*m,dep=(1.2+1.4*d)*(0.5+0.5*s);
          const fx=x+nx*dep*0.6,fz=z+nz*dep*0.6;
          if(!(typeof roadAmt==='function'&&roadAmt(fx,fz)>0.5)&&!(typeof lakeY==='function'&&lakeY(fx,fz)>hAt(fx,fz)-0.05)){
            const y=Math.min(hAt(x,z),hAt(fx,fz),hAt(x+tx*len*0.4,z+tz*len*0.4),hAt(x-tx*len*0.4,z-tz*len*0.4));
            // (turned to face (nx, nz), the plane's x runs along the wall and its z out from it)
            o.position.set(x,y,z);o.rotation.set(0,Math.atan2(nx,nz),0);o.scale.set(len,(0.12+0.32*d)*s+0.04,dep);o.updateMatrix();im.setMatrixAt(n++,o.matrix)}}
        a0=g+1.3}}}
  im.count=n;im.visible=n>0;im.instanceMatrix.needsUpdate=true}
// (item 214) icicles along the eaves: after snow has lain on the roofs through a thaw and the cold comes back, rows of
// icicles hang from the low edges of the town's pitched roofs. The eaves are read from the Daylight buildings' own
// shingle roofs (forgetown.js bfPack K.roofs: every Daylight shingle roof, see iceEaves): of their up-facing sloped triangles,
// each level edge that is its triangle's lowest and that no other such triangle shares. Found once a building
// (B.ice), in world space; drawn for the buildings within 130 m as one InstancedMesh with the piles' material (one
// shader), built again when the camera has moved 25 m, the buildings change or the ice grows or melts. How much ice:
// the snow pack, the air below freezing, and the day's own roll (three winter days in five have had their thaw);
// longest in clusters along an eave, none on a stretch here and there. Tuning icicles (0 none)
const ICE_N=4000,ICE={k:-1,t:0,x:1e9,z:1e9,n:0,sig:0,force:0};
const iceIM=(()=>{const g=new THREE.ConeGeometry(1,1,5,1,true);g.translate(0,-0.5,0);g.rotateX(Math.PI);g.translate(0,-1,0);
  const im=new THREE.InstancedMesh(g,snowDriftMat,ICE_N);im.count=0;im.visible=false;im.frustumCulled=false;scene.add(im);return im})();
// (v614) the roofs come from the building's kind (forgetown.js bfPack: K.roofs, every mesh whose material is Daylight's
// 'shingle', taken before the shell is joined and instanced), so every pitched shingle roof in town gets them, not only
// the three that kept their own picture; the eaves are found once a kind, in its own space, and placed per building
function iceEdges(R){const E=[],v=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()],n=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3();
  const seen=new Map(),f=u=>Math.round(u*50);
  for(const P of R){const nt=Math.min(20000,P.length/9);
    for(let t=0;t<nt;t++){for(let q=0;q<3;q++)v[q].fromArray(P,(t*3+q)*3);
      // (a roof may be wound either way and drawn two-sided: its slope is read without the sign)
      n.crossVectors(a.subVectors(v[1],v[0]),b.subVectors(v[2],v[0]));const A=n.length();if(A<0.004)continue;const ny=Math.abs(n.y)/A;if(ny<0.3||ny>0.985)continue;
      for(let q=0;q<3;q++){const p=v[q],r=v[(q+1)%3],o=v[(q+2)%3],len=Math.hypot(r.x-p.x,r.z-p.z);if(Math.abs(p.y-r.y)>0.03||len<0.5)continue;
        const k1=f(p.x)+','+f(p.y)+','+f(p.z),k2=f(r.x)+','+f(r.y)+','+f(r.z),key=k1<k2?k1+'|'+k2:k2+'|'+k1,top=Math.max(p.y,r.y);
        let e=seen.get(key);if(!e){const mx=(p.x+r.x)/2,mz=(p.z+r.z)/2;let ox=mx-o.x,oz=mz-o.z;const ux=(r.x-p.x)/len,uz=(r.z-p.z)/len,d=ox*ux+oz*uz;ox-=d*ux;oz-=d*uz;const h=Math.hypot(ox,oz)||1;
          seen.set(key,e={x0:p.x,z0:p.z,x1:r.x,z1:r.z,y:(p.y+r.y)/2,nx:ox/h,nz:oz/h,len,lo:0,hi:0})}
        // (the eave's face rises from it; an edge a face also hangs down from is a ridge or a seam)
        if(o.y>top+0.005)e.lo=1;else if(o.y<top-0.005)e.hi=1}}}
  // a roof laid in courses has a low edge on every course: the eave is the one with no course just below and outward
  const C=[...seen.values()].filter(e=>e.lo&&!e.hi).sort((p,q)=>p.y-q.y).slice(0,4000);
  for(let i=0;i<C.length&&E.length<400;i++){const e=C[i],mx=(e.x0+e.x1)/2,mz=(e.z0+e.z1)/2;let low=true;
    for(let j=0;j<i;j++){const g=C[j],dy=e.y-g.y;if(dy>0.7)continue;if(dy<0.01)break;if(g.nx*e.nx+g.nz*e.nz<0.95)continue;
      const s=(g.x0-mx)*e.nx+(g.z0-mz)*e.nz;if(s<-0.05||s>1)continue;const ux=g.x1-g.x0,uz=g.z1-g.z0,t=((mx-g.x0)*ux+(mz-g.z0)*uz)/(ux*ux+uz*uz);if(t>-0.05&&t<1.05){low=false;break}}
    if(low)E.push(e)}
  return E}
// a building's eaves in world space: its kind's, turned and moved to where it stands
function iceEaves(B){const K=B.K;if(!K||!K.roofs)return [];if(!K.eaves){K.eaves=iceEdges(K.roofs);K.roofs=null}
  B.g.updateMatrixWorld(true);const M=B.g.matrixWorld,e=M.elements,p=new THREE.Vector3(),q=new THREE.Vector3();
  return K.eaves.map(E=>{p.set(E.x0,E.y,E.z0).applyMatrix4(M);q.set(E.x1,E.y,E.z1).applyMatrix4(M);const nx=e[0]*E.nx+e[8]*E.nz,nz=e[2]*E.nx+e[10]*E.nz,h=Math.hypot(nx,nz)||1;
    return {x0:p.x,z0:p.z,x1:q.x,z1:q.z,y:(p.y+q.y)/2,nx:nx/h,nz:nz/h,len:E.len}})}
function snowIcicles(s,dt){const im=iceIM;if(typeof bf!=='object')return;
  const c=typeof isleCal==='function'?isleCal():null,roll=c&&typeof isleR==='function'?isleR(c.no,31):0.5,T=typeof airTemp==='function'?airTemp():30;
  let k=ICE.force||(TU.icicles??1)*ss(0.2,0.6,s)*ss(34,27,T)*(roll<0.6?0.45+0.9*roll:0);k=Math.round(Math.min(1.6,k)*10)/10;
  if(k<=0){if(im.visible){im.visible=false;im.count=0;ICE.k=-1}return}
  if((ICE.t-=dt||0.5)>0)return;ICE.t=2;const cam=camera.position;let sig=0;for(const L of bf.lots)if(L.b&&L.b.g.visible)sig+=1+Math.round(L.b.g.position.x*3+L.b.g.position.z*7);
  if(k===ICE.k&&sig===ICE.sig&&Math.hypot(cam.x-ICE.x,cam.z-ICE.z)<25)return;ICE.k=k;ICE.sig=sig;ICE.x=cam.x;ICE.z=cam.z;
  const o=new THREE.Object3D();let n=0,made=0;
  const near=bf.lots.filter(L=>L.b&&L.b.g.visible).map(L=>[Math.hypot(L.b.g.position.x-cam.x,L.b.g.position.z-cam.z)-(L.b.rad||12),L.b]).filter(x=>x[0]<=130).sort((a,b)=>a[0]-b[0]);
  for(const [,B] of near){const p=B.g.position;
    const pk=Math.round(p.x*10)+'/'+Math.round(p.z*10)+'/'+Math.round(B.g.rotation.y*100);
    if(!B.ice||B.iceK!==pk){if(made>=1){ICE.x=1e9;continue}made++;B.ice=iceEaves(B);B.iceK=pk}
    for(const e of B.ice){const m=Math.floor(e.len/0.17),hs=Math.sin(e.x0*12.9898+e.z0*78.233)*43758.5453;
      for(let i=0;i<m&&n<ICE_N;i++){const u=(i+0.5)/m,r=Math.sin((i+1)*91.7+hs)*43758.5453,j=r-Math.floor(r),cl=0.5+0.5*Math.sin(u*e.len*1.9+hs)*Math.sin(u*e.len*0.53+hs*1.7);
        if(j<0.25||cl<0.18)continue;const len=(0.09+0.55*cl*Math.sqrt(cl)*(0.4+0.6*j))*k;
        o.position.set(e.x0+(e.x1-e.x0)*u+e.nx*0.05,e.y-0.04,e.z0+(e.z1-e.z0)*u+e.nz*0.05);o.rotation.set(0,j*6,0);o.scale.set(0.012+0.035*len,len,0.012+0.035*len);o.updateMatrix();im.setMatrixAt(n++,o.matrix)}}}
  im.count=n;im.visible=n>0;im.instanceMatrix.needsUpdate=true;ICE.n=n}
