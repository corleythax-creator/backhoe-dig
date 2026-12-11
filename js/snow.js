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
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.9,0.92,0.96),snS*0.92);
  // (item 220) snow sparkles in low sun: here and there a crystal faces you and flashes, changing as you move
  if(uSnSp>0.001){float spD=length(vViewPosition);if(spD<32.0){float spQ=64.0/exp2(floor(log2(max(1.0,spD*0.3))));vec3 spV=normalize(vViewPosition);
    float spR=snH(floor(snW.xz*spQ)+floor(spV.x*9.0+spV.z*7.0+spV.y*5.0)*17.0);
    totalEmissiveRadiance+=vec3(1.0,0.96,0.88)*(step(0.993,spR)*snS*uSnSp*(1.0-smoothstep(10.0,32.0,spD))*2.2);}}}}
`;
const SNOW_VN=`float snH(vec2 c){return fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453);}
float snVN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(snH(i),snH(i+vec2(1,0)),f.x),mix(snH(i+vec2(0,1)),snH(i+vec2(1,1)),f.x),f.y);}
`;
// k: how much it takes (0 to 1; 2 for thin things, the trees' branches and needles: as much, on surfaces only partly
// facing up, as snow lies along the top of a branch) (a uniform of its own, so materials that take none, a building's floors and furniture, share the
// same shader as those that do: the town's buildings all get the patch, forgetown.js bfPhong, and their shells k 1)
// (Daylight names floors 'floor ...', library pieces by their model: those stay dry even on a shell)
const SN_DRY=/floor|furniture|collision|sofa|_/i;
function snPatch(m,k){if(!m||!(m.isMeshStandardMaterial||m.isMeshPhongMaterial||m.isMeshLambertMaterial))return m;
  if(m.userData.snP){if(k&&m.userData.snK&&!SN_DRY.test(m.name||'')&&!m.transparent)m.userData.snK.value=Math.max(m.userData.snK.value,k);return m}
  m.userData.snP=1;const K={value:k==null||SN_DRY.test(m.name||'')||m.transparent?0:k};Object.defineProperty(m.userData,'snK',{value:K,enumerable:false});
  // the program's key: what it was (its own patches' code) and this one's, so it never shares a program it should not
  const key=m.customProgramCacheKey()+'|sn',old=m.onBeforeCompile;m.onBeforeCompile=function(sh,r){if(old)old.call(this,sh,r);if(sh.fragmentShader.includes('uniform float uSnK;'))return;
    Object.assign(sh.uniforms,SEASON_U);sh.uniforms.uSnK=K;const head=(sh.fragmentShader.includes('uniform vec4 uSeason;')?'':'uniform vec4 uSeason;\n')+(sh.fragmentShader.includes('uniform float uSnSp;')?'':'uniform float uSnSp;\n');
    sh.fragmentShader=head+'uniform float uSnK;\n'+SNOW_VN+sh.fragmentShader.replace('#include <emissivemap_fragment>',SNOW_GLSL+'#include <emissivemap_fragment>')};
  m.customProgramCacheKey=()=>key;m.needsUpdate=true;return m}
// the plough's piles along the curbs: lumpy mounds every few metres, as tall as the pack allows
const SNOW_PILE_N=96;
const snowPileIM=(()=>{const g=new THREE.IcosahedronGeometry(1,2),P=g.attributes.position;
  for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),n=1+0.18*Math.sin(x*5.1+z*3.7)*Math.cos(y*4.3+x*2.1);P.setXYZ(i,x*n,Math.max(-0.1,y)*n,z*n)}g.computeVertexNormals();
  const im=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({color:0xe8ecf2,roughness:0.82}),SNOW_PILE_N);im.count=0;im.visible=false;im.receiveShadow=true;scene.add(im);return im})();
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
for(const k of ['bark','birch','pbark','fol'])if(typeof treeMats!=='undefined'&&treeMats[k])snPatch(treeMats[k],k==='fol'?1:2);
// drifts: one long low bank along the lee side of each building's footprint (SOLIDS foot:1, the side facing the way the
// day's wind blows to, DWIND), deepest at the wall and tapering out, broken where a door is (RM_DOORS) and left off where
// the ground in front is a plough's road (roadAmt). Drawn with the piles' material (one shader); built again when the
// pack, the day's wind or the buildings change (the map editor moves them), looked at every few seconds
const SNOW_DRIFT_N=240;
const snowDriftIM=(()=>{const g=new THREE.PlaneGeometry(1,1,16,6);g.rotateX(-Math.PI/2);const P=g.attributes.position;
  // x along the wall (-0.5..0.5), z out from it (0 at the wall to 1): highest at the wall, ends rounded, a few ripples
  for(let i=0;i<P.count;i++){const u=P.getX(i)*2,v=P.getZ(i)+0.5,e=Math.pow(Math.max(0,1-u*u),0.45),r=1+0.12*Math.sin(u*7.3+v*3.1);
    P.setXYZ(i,u/2,Math.pow(Math.max(0,1-v),1.6)*e*r-0.04,v*(0.75+0.25*e))}
  g.computeVertexNormals();const im=new THREE.InstancedMesh(g,snowPileIM.material,SNOW_DRIFT_N);im.count=0;im.visible=false;im.receiveShadow=true;im.frustumCulled=false;scene.add(im);return im})();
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
