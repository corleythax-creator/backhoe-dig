// Corley's Island: snow that stays (idea 92). A snowfall no longer melts by the same afternoon: season.js's snow days
// build a snowpack (snowPack: each snow day adds to it, each day after takes some away, faster as the season warms and
// in rain, a little through each afternoon), which is what the ground, the grass and everything else show (uSeason.w).
// The same snow lies on what faces up on the town's buildings (their roofs, sills and porch roofs: snPatch, given to the
// Daylight buildings' shell materials by forgetown.js, never their furniture) and on the town's cars (their paint, townfolk.js tfCarPaint),
// and while there is a good pack the plough's piles stand along Main Street's and the cross street's curbs (snowPiles,
// one instanced draw, hidden otherwise). Bare branches, footprints in it and drifts are not done. Snow is the real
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
  float snS=smoothstep(0.7-0.5*uSeason.w,0.85-0.3*uSeason.w,snN)*uSeason.w*smoothstep(0.55,0.9,snUp)*uSnK;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.9,0.92,0.96),snS*0.92);}}
`;
const SNOW_VN=`float snH(vec2 c){return fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453);}
float snVN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(snH(i),snH(i+vec2(1,0)),f.x),mix(snH(i+vec2(0,1)),snH(i+vec2(1,1)),f.x),f.y);}
`;
// k: how much it takes (a uniform of its own, so materials that take none, a building's floors and furniture, share the
// same shader as those that do: the town's buildings all get the patch, forgetown.js bfPhong, and their shells k 1)
// (Daylight names floors 'floor ...', library pieces by their model: those stay dry even on a shell)
const SN_DRY=/floor|furniture|collision|sofa|_/i;
function snPatch(m,k){if(!m||!(m.isMeshStandardMaterial||m.isMeshPhongMaterial||m.isMeshLambertMaterial))return m;
  if(m.userData.snP){if(k&&m.userData.snK&&!SN_DRY.test(m.name||'')&&!m.transparent)m.userData.snK.value=Math.max(m.userData.snK.value,k);return m}
  m.userData.snP=1;const K={value:k==null||SN_DRY.test(m.name||'')||m.transparent?0:k};Object.defineProperty(m.userData,'snK',{value:K,enumerable:false});
  // the program's key: what it was (its own patches' code) and this one's, so it never shares a program it should not
  const key=m.customProgramCacheKey()+'|sn',old=m.onBeforeCompile;m.onBeforeCompile=function(sh,r){if(old)old.call(this,sh,r);if(sh.fragmentShader.includes('uniform float uSnK;'))return;
    Object.assign(sh.uniforms,SEASON_U);sh.uniforms.uSnK=K;const head=sh.fragmentShader.includes('uniform vec4 uSeason;')?'':'uniform vec4 uSeason;\n';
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
