// Corley's Island: the mountains round the lake. Real land, worn down by simulated rivers (tools/mountains: ridges that
// join into one crest, spurs coming off them, valleys that branch upward), made ahead and kept as a ring of heights
// (models/mountains.bin, 1,280 points round by 121 out, r 790 to 1,500 m from the lake's middle) with how open the sky is
// over each spot and how high the ridges stand to its east, south and west, plus two pictures finer than that grid
// (textures/mountain_n.jpg the relief, mountain_m.jpg steepness, hollows and running water). Behind the town they rise
// out of the foothills (terrain.js mainHeight) and over the freight line's tunnels a spur comes down.
// Drawn per pixel: rock on what is steep, in beds; forest up to the tree line, bare or in leaf by the date; snow from
// the snow line up, lying in the gullies and on the ledges and blown off the ribs, the line down by the water in winter
// and up near the summits by August; ridges shade the valleys behind them as the sun moves; then the air between
// (haze that thickens with distance and lies in the valleys, glowing toward the sun). Low draws every other point and
// skips the pictures. Everything that draws the mountains' own air (farwoods.js) shares MTN_U and MTN_HAZE.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const MTN_MESH=[],mtn={g:null,full:[],low:[],on:0,d:-1,try:0};
const MTN_U={uSun:{value:new THREE.Vector3()},uSunC:{value:new THREE.Color()},uHaze:{value:scene.fog.color},uHzD:{value:2900},uHzB:{value:1},uGlow:{value:1},
  uSnowH:{value:200},uMSn:{value:0},uLeaf:{value:new THREE.Color(0.06,0.1,0.035)},uMead:{value:new THREE.Color(0.1,0.12,0.05)},uMN:{value:null},uMM:{value:null}};
// the air between, for a fragment at world place P: mixes gl_FragColor toward the haze
const MTN_HAZE=P=>`{vec3 mv=${P}-cameraPosition;float md=length(mv),mz=max(${P}.y-(${WATER.toFixed(2)}),0.0);
  float hz=1.0-exp(-max(md-150.0,0.0)/uHzD*mix(1.3,0.6,smoothstep(0.0,300.0,mz)));float sg=max(dot(mv/md,uSun),0.0);
  // far air is blue where it lies over dark ground, whiter down at the water
  vec3 hzc=uHaze*mix(vec3(1.0),vec3(0.68,0.87,1.10),uHzB*smoothstep(10.0,150.0,mz));
  // the low ground at their feet lies in the same haze as the far lake before them, so they rise out of it
  hz=max(hz,0.85*exp(-mz/38.0)*smoothstep(450.0,900.0,md));
  gl_FragColor.rgb=mix(gl_FragColor.rgb,hzc+uSunC*(0.3*pow(sg,6.0)+0.45*pow(sg,40.0))*uGlow,clamp(hz,0.0,1.0));}`;
const mtnMk=low=>{const m=new THREE.MeshLambertMaterial({fog:false});
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,MTN_U);
    sh.vertexShader='attribute vec4 aSky;varying vec3 vMtnP,vMtnN;varying vec4 vMtnS;varying vec2 vMtnUv;\n'+sh.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvMtnP=(modelMatrix*vec4(transformed,1.0)).xyz;vMtnN=normal;vMtnS=aSky;vMtnUv=uv;');
    sh.fragmentShader=(low?'':'#define MTN_FINE\n')+`uniform vec3 uSun,uSunC,uHaze,uLeaf,uMead;uniform float uHzD,uHzB,uGlow,uSnowH,uMSn;uniform sampler2D uMN,uMM;
varying vec3 vMtnP,vMtnN;varying vec4 vMtnS;varying vec2 vMtnUv;
float mH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float mN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mH(i),mH(i+vec2(1.0,0.0)),f.x),mix(mH(i+vec2(0.0,1.0)),mH(i+1.0),f.x),f.y);}
`+sh.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
  vec3 nG=normalize(vMtnN);float mh=vMtnP.y-(${WATER.toFixed(2)}),n1=mN(vMtnP.xz/45.0),n2=mN(vMtnP.xz/11.0+vMtnP.y/17.0);
  #ifdef MTN_FINE
    // the relief finer than the grid (slopes round and out, turned to the world), and the same picture again eight times
    // as small on the bare rock, for its cracks and ledges
    vec2 er=normalize(vMtnP.xz),et=vec2(-er.y,er.x);vec3 mm=texture2D(uMM,vMtnUv).rgb,tn=texture2D(uMN,vMtnUv).xyz*2.0-1.0;
    float steep=mm.r/1.6;vec3 t2=texture2D(uMN,vMtnUv*vec2(9.0,8.0)+vec2(0.0,vMtnP.y/90.0)).xyz*2.0-1.0;
    vec2 sl=-tn.xy/max(tn.z,0.2)-t2.xy/max(t2.z,0.2)*0.75*smoothstep(0.12,0.4,steep);
    vec2 gW=-nG.xz/max(nG.y,0.15)+et*sl.x+er*sl.y;vec3 nW=normalize(vec3(-gW.x,1.0,-gW.y));float hol=mm.g*2.0-1.0,run=mm.b;
  #else
    vec3 nW=nG;float steep=1.0-nG.y,hol=0.0,run=0.3;
  #endif
  float ms=1.0-nW.y;
  // bare rock: grey, in beds that dip a little, warmer and cooler by the bed, ribs lighter than the clefts
  float bed=mN(vec2(vMtnP.y/5.0+(vMtnP.x+vMtnP.z)*0.03,n1*3.0)),bed2=mN(vec2(vMtnP.y/19.0+(vMtnP.x-vMtnP.z)*0.012,7.0));
  vec3 rock=mix(vec3(0.062,0.062,0.066),vec3(0.135,0.122,0.112),bed2)*(0.72+0.5*bed)*(1.0+0.45*hol);
  // scree and thin turf over the tree line, the forest under it: fir and spruce, and the leaf trees low down
  vec3 turf=mix(uMead,vec3(0.17,0.16,0.145),smoothstep(0.2,0.75,n2+0.3*smoothstep(0.15,0.4,steep)));
  float leafy=smoothstep(0.42,0.62,n1*0.55+n2*0.45)*(1.0-smoothstep(45.0,120.0,mh));
  float n3=mN(vMtnP.xz/3.6);vec3 wood=mix(vec3(0.022,0.04,0.026),uLeaf,leafy*0.85)*(0.45+1.0*n3);
  float tl=165.0+60.0*(n1-0.5)+35.0*hol*0.5,tree=(1.0-smoothstep(tl-30.0,tl+22.0,mh+26.0*(n3-0.5)))*(1.0-smoothstep(0.34,0.52,steep+0.1*(n2-0.5)));
  tree*=1.0-0.75*smoothstep(0.62,0.95,run)*smoothstep(60.0,130.0,mh);   // slide paths down the gullies
  vec3 mc=mix(turf,rock,smoothstep(0.22,0.38,ms*0.5+steep*0.5+0.08*(n2-0.5)));
  // snow: from the line up, more in the hollows, off what is too steep to hold it; under the trees it shows between them
  float sn=smoothstep(-26.0,34.0,mh-uSnowH+34.0*(n1-0.5)+10.0*(n2-0.5)-30.0*hol)*(1.0-smoothstep(0.31+0.12*uMSn,0.40+0.15*uMSn,ms+0.10*hol+0.10*(bed-0.5)));
  vec3 snC=vec3(0.80,0.84,0.90)*(0.93+0.07*n2);mc=mix(mc,snC,sn);
  float gap=smoothstep(0.62,0.9,n3+0.25*(n2-0.5));wood=mix(wood,snC*0.8,sn*(0.26+0.3*gap+0.2*leafy));
  mc=mix(mc,wood,tree);
  diffuseColor.rgb=mc*(0.35+0.65*smoothstep(0.35,0.95,vMtnS.x))*(1.0+0.18*hol);`)
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize((viewMatrix*vec4(nW,0.0)).xyz);')
      // the ridges' own shadows: the sun (or moon) against how high the land stands that way (east, south, west)
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
  {float q=clamp(atan(max(uSun.z,0.0),uSun.x)/1.5707963,0.0,2.0),h=q<1.0?mix(vMtnS.y,vMtnS.z,q):mix(vMtnS.z,vMtnS.w,q-1.0);
   reflectedLight.directDiffuse*=smoothstep(-0.05,0.05,uSun.y-h);}`)
      .replace('#include <fog_fragment>',MTN_HAZE('vMtnP'))};
  m.customProgramCacheKey=()=>low?'mtn2l':'mtn2';return m};
const mtnMat=mtnMk(false),mtnLowMat=mtnMk(true);
// the ring from the file's numbers: points, their normals from the grid, the sky bytes spread to every point; in 12
// pieces round, so only those in view are drawn, each with its every-other-point twin for Low
function mtnBuild(buf){const H=new Uint16Array(buf,0,8),NA=H[2],NR=H[3],R0=H[4],R1=H[5],hh=new Uint16Array(buf,16,NA*(NR+1)),S=new Uint8Array(buf,16+hh.byteLength),W=NR+1,n=(NA+1)*W;
  const P=new Float32Array(n*3),N=new Int8Array(n*4),K=new Uint8Array(n*4),UV=new Uint16Array(n*2),y=(a,r)=>hh[((a+NA)%NA)*W+Math.max(0,Math.min(NR,r))]/H[6]-H[7],dr=(R1-R0)/NR,W2=NR/2+1,NA2=NA/2;
  for(let ai=0;ai<=NA;ai++){const t=ai/NA*Math.PI*2,c=Math.cos(t),s=Math.sin(t);for(let ri=0;ri<=NR;ri++){const q=ai*W+ri,r=R0+dr*ri;P[q*3]=c*r;P[q*3+1]=WATER+y(ai,ri);P[q*3+2]=s*r;
      const gu=(y(ai+1,ri)-y(ai-1,ri))/(4*Math.PI*r/NA),gv=(y(ai,ri+1)-y(ai,ri-1))/(dr*(ri===0||ri===NR?1:2)),x=-(gu*-s+gv*c),z=-(gu*c+gv*s),l=127/Math.hypot(x,1,z);
      N[q*4]=x*l;N[q*4+1]=l;N[q*4+2]=z*l;UV[q*2]=Math.round(ai/NA*65535);UV[q*2+1]=Math.round(ri/NR*65535);
      const a0=(ai>>1)%NA2,a1=((ai+1)>>1)%NA2,r0=ri>>1,r1=(ri+1)>>1;for(let k=0;k<4;k++)K[q*4+k]=(S[(a0*W2+r0)*4+k]+S[(a1*W2+r1)*4+k])/2}}
  const at={position:new THREE.BufferAttribute(P,3),normal:new THREE.BufferAttribute(N,4,true),uv:new THREE.BufferAttribute(UV,2,true),aSky:new THREE.BufferAttribute(K,4,true)};
  const M=12;for(const st of [1,2])for(let k=0;k<M;k++){const a0=Math.round(k*NA/M/4)*4,a1=Math.round((k+1)*NA/M/4)*4,I=new Uint32Array((a1-a0)/st*NR/st*6);let o=0;
      const g=new THREE.BufferGeometry();for(const a in at)g.setAttribute(a,at[a]);
      for(let a=a0;a<a1;a+=st)for(let r=0;r<NR;r+=st){const q=a*W+r,p=q+st*W;I[o++]=q;I[o++]=p;I[o++]=q+st;I[o++]=q+st;I[o++]=p;I[o++]=p+st}
      // (its bounds from its own points: the arrays are the whole ring's)
      const b=new THREE.Box3(),v=new THREE.Vector3();for(let a=a0;a<=a1;a++)for(let r=0;r<=NR;r++)b.expandByPoint(v.fromArray(P,(a*W+r)*3));
      g.setIndex(new THREE.BufferAttribute(I,1));g.boundingBox=b;g.boundingSphere=b.getBoundingSphere(new THREE.Sphere());(st===1?mtn.full:mtn.low).push(g)}
  mtn.g={P,NA,NR,W};
  for(let k=0;k<M;k++){const m=new THREE.Mesh(mtn.full[k],mtnMat);m.name='mountains';m.renderOrder=-0.5;m.matrixAutoUpdate=false;scene.add(m);MTN_MESH.push(m)}
  mtnGfx(mtn.on)}
// every triangle's three points (farwoods.js stands trees on them)
function mtnTris(){let n=0,o=0;for(const g of mtn.full)n+=g.index.count;const I=new Uint32Array(n);for(const g of mtn.full){I.set(g.index.array,o);o+=g.index.count}return I}
function mtnGfx(on){mtn.on=on?1:0;MTN_MESH.forEach((m,i)=>{m.material=on?mtnMat:mtnLowMat;m.geometry=(on?mtn.full:mtn.low)[i]});
  if(on&&!MTN_U.uMN.value){const T=u=>{const t=new THREE.TextureLoader().load(u);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t};MTN_U.uMN.value=T('textures/mountain_n.jpg');MTN_U.uMM.value=T('textures/mountain_m.jpg')}}
// (counted by the loading cover like any model)
(function get(){const L=THREE.DefaultLoadingManager,u='models/mountains.bin';L.itemStart(u);
  fetch(u).then(r=>{if(!r.ok)throw new Error(u+' '+r.status);return r.arrayBuffer()}).then(b=>{mtnBuild(b);if(typeof farWoodsGfx==='function')farWoodsGfx(fw.want)})
    .catch(e=>{if(mtn.try++<2)setTimeout(get,3000);else console.error(e)}).finally(()=>L.itemEnd(u))})();
// the date on the mountains: the snow line comes down from Tuning's summer height to the shore from October into
// December and goes back up from March to July; the leaf woods and the high turf turn with the island's
const MTN_LEAF=[[0,0.075,0.062,0.052],[95,0.075,0.064,0.05],[135,0.075,0.125,0.035],[250,0.055,0.095,0.03],[285,0.26,0.10,0.025],[305,0.2,0.085,0.03],[325,0.085,0.066,0.052],[366,0.075,0.062,0.052]];
function mtnSeason(){const d=typeof seasonDay==='function'?seasonDay():180;if(d===mtn.d&&mtn.sh===TU.mtnSnow)return;mtn.d=d;mtn.sh=TU.mtnSnow;
  const w=d>200?ss(272,345,d):1-ss(75,190,d);mtn.win=w;let k=1;while(k<MTN_LEAF.length-1&&MTN_LEAF[k][0]<d)k++;
  const a=MTN_LEAF[k-1],b=MTN_LEAF[k],f=clamp((d-a[0])/(b[0]-a[0]),0,1);MTN_U.uLeaf.value.setRGB(...[1,2,3].map(i=>a[i]+(b[i]-a[i])*f),THREE.LinearSRGBColorSpace);
  const g=d>200?ss(255,300,d):1-ss(100,160,d);MTN_U.uMead.value.setRGB(0.075+0.075*g,0.105+0.01*g,0.038+0.027*g,THREE.LinearSRGBColorSpace)}
// every frame (main.js): the sun as it is, the tunings, the snow
function mtnTick(){const u=MTN_U;mtnSeason();u.uSun.value.copy(LIGHT_DIR);
  u.uSunC.value.copy(sun.color).multiplyScalar(Math.min(1,sun.intensity/(1.6*LI))*Math.min(1,Math.max(0,LIGHT_DIR.y*4+0.3)));
  const sn=typeof SEASON_U==='object'?SEASON_U.uSeason.value.w:0;u.uSnowH.value=TU.mtnSnow+(38-TU.mtnSnow)*mtn.win-75*sn;u.uMSn.value=Math.min(1,mtn.win*0.6+sn*0.6);
  // in rain the ranges go into the grey with the rest of the far world: the haze's reach shrinks with the wet haze
  // (core.js uHzWx), so a downpour all but hides them and a shower softens them
  const wx=HZ_U.uHzWx.value.x;u.uHzB.value=(1-wx)*(0.35+0.65*dayKU.value);u.uHzD.value=2900/Math.max(0.05,TU.mtnHaze)*(1-0.93*wx);u.uGlow.value=TU.mtnGlow*(1-wx);
  HZ_U.uHzLow.value.w=mtn.g?u.uHzB.value:0}
