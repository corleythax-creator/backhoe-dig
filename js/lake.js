// Corley's Island: the lake. The swells are the same three waves lakeY (walker.js) rides, so boats and the swimmer
// keep to the surface; on top of them the drawn water has fine wind ripples from a generated slope map (lkNrm, two
// layers drifting different ways, a third close up on High and Ultra), sky reflections that grow at a slant (Fresnel),
// a glitter of sun, colour from how deep it is (the lake bed baked from baseHeight into lkBed, so the sand shows
// faintly through the murky shallows and the deep water dark teal), foam lapping the waterline with the swells, and rain rings while
// it rains. What it costs is the Graphics setting lakeQ (0 Low: two ripple layers, no rain rings); the water itself,
// where it stands and what floats on it, is the same on every device.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
// ---------- lake ----------
// the slope map: 256 px a side, tiling; r and g the surface's slope east and south (wind waves, most from the
// south-west), b a soft noise for the foam's lace
const lkNrm=(function(){const N=256,d=new Uint8Array(N*N*4),sx=new Float32Array(N*N),sz=new Float32Array(N*N),fo=new Float32Array(N*N);
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const W=[];for(let n=0;n<44;n++){const k=2+Math.pow(rnd(),1.6)*26,a=(rnd()-0.5)*2.4+(rnd()<0.15?Math.PI:0)+0.7,
    kx=Math.round(Math.cos(a)*k),kz=Math.round(Math.sin(a)*k);if(!kx&&!kz)continue;const m=Math.hypot(kx,kz);W.push([kx,kz,Math.pow(m,-0.9),rnd()*6.283])}
  const F=[];for(let n=0;n<10;n++)F.push([Math.round((rnd()-0.5)*14),Math.round((rnd()-0.5)*14),rnd()*6.283]);
  let mx=0;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const u=i/N*6.283,v=j/N*6.283,o=j*N+i;let a=0,b=0,f=0;
    for(const [kx,kz,A,p] of W){const c=A*Math.cos(kx*u+kz*v+p);a+=c*kx;b+=c*kz}
    for(const [kx,kz,p] of F)f+=Math.cos(kx*u+kz*v+p);
    sx[o]=a;sz[o]=b;fo[o]=f;mx=Math.max(mx,Math.abs(a),Math.abs(b))}
  for(let o=0;o<N*N;o++){d[o*4]=128+127*sx[o]/mx;d[o*4+1]=128+127*sz[o]/mx;d[o*4+2]=Math.max(0,Math.min(255,128+fo[o]*32));d[o*4+3]=255}
  const t=new THREE.DataTexture(d,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t})();
// the lake bed: one byte a cell, 2 m cells over the whole lake round the islands (LK_BOX: x0, z0, width, depth), the
// bed's height from LK_TOP (just above the water) down 12.75 m; outside the box it is deep. Baked a few rows a frame
// (lkBedTick) once the game is up, and the map editor's changes again (lkBedEdit)
const LK_BOX=[-512,-640,1024,1536],LK_C=2,LK_NX=LK_BOX[2]/LK_C,LK_NZ=LK_BOX[3]/LK_C,LK_TOP=WATER+1;
const lkBedA=new Uint8Array(LK_NX*LK_NZ).fill(255),lkBed=new THREE.DataTexture(lkBedA,LK_NX,LK_NZ,THREE.RedFormat);
lkBed.magFilter=lkBed.minFilter=THREE.LinearFilter;lkBed.needsUpdate=true;
// the rows still to bake: [i0, i1, j0, j1, next row]
const lkBedJobs=[[0,LK_NX-1,0,LK_NZ-1,0]];
function lkBedEdit(x0,x1,z0,z1){const i0=Math.max(0,Math.floor((x0-LK_BOX[0])/LK_C)-1),i1=Math.min(LK_NX-1,Math.ceil((x1-LK_BOX[0])/LK_C)+1),
  j0=Math.max(0,Math.floor((z0-LK_BOX[1])/LK_C)-1),j1=Math.min(LK_NZ-1,Math.ceil((z1-LK_BOX[1])/LK_C)+1);if(i0<=i1&&j0<=j1)lkBedJobs.push([i0,i1,j0,j1,j0])}
function lkBedTick(ms){if(!lkBedJobs.length)return;const until=performance.now()+ms;
  while(lkBedJobs.length){const b=lkBedJobs[0];
    for(;b[4]<=b[3];b[4]++){if(performance.now()>until){lkBed.needsUpdate=true;return}const j=b[4],z=LK_BOX[1]+(j+0.5)*LK_C;
      for(let i=b[0];i<=b[1];i++){const h=baseHeight(LK_BOX[0]+(i+0.5)*LK_C,z);lkBedA[j*LK_NX+i]=Math.max(0,Math.min(255,Math.round((LK_TOP-h)*20)))}}
    lkBedJobs.shift()}
  lkBed.needsUpdate=true}
// the shores in the water (Graphics lkRef, High and Ultra; idea Q06): a reflected ray from each lake pixel stepped out
// through last frame's picture and its distances (post.js pudSsrTick: the same half-size copy the puddles read), long
// steps for the far shore, then halved back to what it passes behind; what it meets (cliffs, islands, the town, boats)
// takes the place of the sky's reflection there, its colour turned back from the screen's (ACES, lkUntone) so the
// lake's own light and Fresnel work on it as on the sky. Nothing is drawn again for it: no camera, no new shaders for
// anything but the lake. Off the edges of last frame's picture the sky's reflection stays
const LK_NL=12;let lkRefOn=false;const lkRefU={uLkRef:{value:new THREE.Vector3(0,0.8,1)}};
const lkU={uTime:timeU,uNrm:{value:lkNrm},uBed:{value:lkBed},uBedBox:{value:new THREE.Vector4(LK_BOX[0],LK_BOX[1],1/LK_BOX[2],1/LK_BOX[3])},
  uChop:{value:1},uRain:{value:0},uSwell:{value:1},uCap:{value:0},uIce:{value:0},uIceS:{value:0},uIceSnow:{value:0},uChan:{value:null},uIceN:{value:null},uGustB:{value:new THREE.Vector3(0.8,0.6,0)},
  uLkL:{value:Array.from({length:LK_NL},()=>new THREE.Vector4())},uLkG:{value:new THREE.Vector2(0.06,0)},uLkNt:{value:0}};
const lkMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.05,metalness:0,envMap:skyEnv,transparent:true,
  blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
lkMat.defines={LAKE_Q:2,LK_TOP:LK_TOP.toFixed(3)};
lkMat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,lkU,lkRefU,pudSsrU);
  // the swells (as lakeY) and their slope, which the ripples ride on
  sh.vertexShader='uniform float uTime,uSwell;\nvarying vec3 vWP;\nvarying vec2 vSl;\n'+sh.vertexShader
    .replace('#include <beginnormal_vertex>',`vec4 wp0=modelMatrix*vec4(position,1.0);
      float sa=wp0.x*0.09+uTime*1.1,sb=wp0.z*0.11+uTime*0.8,sc=(wp0.x+wp0.z)*0.23+uTime*1.7;
      vSl=vec2(0.0144*cos(sa)+0.0138*cos(sc),-0.0143*sin(sb)+0.0138*cos(sc))*uSwell;
      vec3 objectNormal=normalize(vec3(-vSl.x,1.0,-vSl.y));`)
    .replace('#include <begin_vertex>',`vec3 transformed=vec3(position);
      transformed.y+=(sin(sa)*0.16+cos(sb)*0.13+sin(sc)*0.06)*uSwell;vWP=(modelMatrix*vec4(transformed,1.0)).xyz;`);
  sh.fragmentShader=`uniform float uTime,uChop,uRain,uCap,uIce,uIceS,uIceSnow;uniform vec3 uGustB;uniform sampler2D uNrm,uBed,uChan,uIceN;uniform vec4 uBedBox;
varying vec3 vWP;varying vec2 vSl;
float lkD,lkFoam,lkF,lkDist,lkSh=0.0;vec3 lkN;vec4 lkR=vec4(0.0);
#if LAKE_Q>1
uniform sampler2D tSsr;uniform mat4 uPrevVP;uniform vec4 uSsr;uniform vec3 uLkRef;uniform vec4 uLkL[12];uniform vec2 uLkG;uniform float uLkNt;vec3 lkGl=vec3(0.0);
// a colour as shown (x: ACES filmic, else plain) back to the light that made it, at exposure y
vec3 lkUntone(vec3 c){if(uLkRef.x<0.5)return c/uLkRef.y;
  vec3 v=mat3(0.643038,0.059269,0.005962,0.311187,0.931436,0.063929,0.045775,0.009295,0.930118)*clamp(c,0.0,0.985);
  vec3 A=v*0.983729-1.0,B=v*0.432951-0.0245786,C=v*0.238081+0.000090537;
  vec3 r=(-B-sqrt(max(B*B-4.0*A*C,0.0)))/(2.0*A);
  return max(mat3(1.764741,-0.147028,-0.036337,-0.675778,1.160252,-0.162436,-0.088963,-0.013224,1.198773)*r,0.0)*0.6/uLkRef.y;}
vec4 lkTrace(vec3 p,vec3 d){float t=0.0,st=0.4,prev=0.0;
  for(int i=0;i<34;i++){prev=t;t+=st;st*=1.22;vec4 c=uPrevVP*vec4(p+d*t,1.0);if(c.w<=0.05)break;
    vec2 uv=c.xy/c.w*0.5+0.5;if(uv.x<0.0||uv.y<0.0||uv.x>1.0||uv.y>1.0)break;float sa=texture2D(tSsr,uv).a,dz=c.w-sa;
    // (Dec 22) what stands there must stand over the water: the lake's own surface, a pixel of it 30 ft long far out, was
    // met as if it stood in the way, and hard-edged dark patches lay in the mountains' reflection
    if(dz>0.0&&dz<1.0+t*0.3&&cameraPosition.y+(p.y+d.y*t-cameraPosition.y)*sa/c.w-p.y>0.7+0.0025*c.w){float a=prev,b=t;for(int j=0;j<5;j++){float m=0.5*(a+b);vec4 cm=uPrevVP*vec4(p+d*m,1.0);if(cm.w>texture2D(tSsr,cm.xy/cm.w*0.5+0.5).a)b=m;else a=m;}
      vec4 cb=uPrevVP*vec4(p+d*b,1.0);uv=cb.xy/cb.w*0.5+0.5;vec2 e=smoothstep(0.0,0.06,uv)*smoothstep(0.0,0.06,1.0-uv);
      // (v609) by night what stands far off drops out of the mirror: the ranges, pale with haze against a darker sky,
      // were mirrored with the dark sky between their peaks standing on the lake like a row of black trees
      return vec4(lkUntone(texture2D(tSsr,uv).rgb),e.x*e.y*(1.0-uLkNt*smoothstep(380.0,700.0,b+lkDist)));}}
  return vec4(0.0);}
#endif
vec2 lkS(vec2 p){return texture2D(uNrm,p).xy*2.0-1.0;}
#if LAKE_Q>0
// rings spreading from raindrops: a drop in each cell of a 0.6 m grid, each at its own time
vec2 lkRain(vec2 p,float t){vec2 s=vec2(0.0);p*=1.6;vec2 c=floor(p);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=c+vec2(float(i),float(j));
    vec3 h=fract(sin(vec3(dot(g,vec2(127.1,311.7)),dot(g,vec2(269.5,183.3)),dot(g,vec2(419.2,371.9))))*43758.5453);
    float ph=fract(t*0.9+h.z);vec2 d=p-g-h.xy;float r=length(d),w=r-ph*1.3;
    s+=d/(r+1e-3)*sin(w*30.0)*exp(-w*w*60.0)*(1.0-ph)*(1.0-ph);}
  return s*0.5;}
#endif
`+sh.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
      lkDist=length(cameraPosition-vWP);vec3 lkV=(cameraPosition-vWP)/lkDist;
      vec2 bu=(vWP.xz-uBedBox.xy)*uBedBox.zw;
      float bed=(bu.x<0.0||bu.y<0.0||bu.x>1.0||bu.y>1.0)?-99.0:LK_TOP-12.75*texture2D(uBed,bu).r;
      lkD=max(vWP.y-bed,0.0);
      // a skin of ice along the shore on a hard frost (uIce), out to where the water is about 4 ft deep at most
      float lkIce=uIce>0.001?uIce*(1.0-smoothstep(0.7,1.0,(lkD+0.25*texture2D(uNrm,vWP.xz/17.0).b)/(0.15+1.15*uIce))):0.0;
      // (item 246) the lake frozen over in the coldest weeks (uIceS, lkSheet): the sheet forms over the shallows first and
      // out over the deep water as the weeks go (lkSheetAt, the same sum), opened where boats have broken through (uChan),
      // broken plates along a channel's edges
      if(uIceS>0.001){float dn=min(lkD/12.0,1.0),ch=(bu.x<0.0||bu.y<0.0||bu.x>1.0||bu.y>1.0)?1.0:texture2D(uChan,bu).r;
        lkSh=clamp((uIceS*2.0-dn-0.05)*4.0,0.0,1.0)*smoothstep(0.3,0.75,ch+0.35*(texture2D(uNrm,vWP.xz/5.0).b-0.5));lkIce=max(lkIce,lkSh);}
      // ripples: fainter far off, where they would only sparkle; calmer on the last foot of the shallows
      float near=1.0-0.75*smoothstep(20.0,450.0,lkDist),calm=0.35+0.65*smoothstep(0.0,0.6,lkD);
      // seen at a slant the ripples flatten out (they would only tip the reflection below the horizon)
      near*=mix(0.3,1.0,smoothstep(0.02,0.3,lkV.y));
      vec2 s=vSl;
      // (item 223) gusts cross the lake as cat's paws: bands of rougher water moving downwind (the same bands that
      // cross the grass, turf.js, drawn out to the lake's size), smooth water between them; uGustB.z their strength
      {float gb=pow(0.5+0.5*sin(dot(vWP.xz,uGustB.xy)*0.045-uTime*0.42+1.6*sin(dot(vWP.xz,vec2(-uGustB.y,uGustB.x))*0.011+uTime*0.05)),3.0);
       near*=1.0+uGustB.z*(1.7*gb-0.45);}
      s+=lkS(vWP.xz/37.0+vec2(0.009,0.004)*uTime)*0.07*uChop*near;
      s+=lkS(mat2(0.8,-0.6,0.6,0.8)*vWP.xz/13.0+vec2(-0.005,0.016)*uTime)*0.06*uChop*near*calm;
      #if LAKE_Q>1
      s+=lkS(mat2(0.28,0.96,-0.96,0.28)*vWP.xz/4.1+vec2(0.021,-0.013)*uTime)*0.05*uChop*calm*(1.0-smoothstep(8.0,70.0,lkDist))*near;
      #endif
      #if LAKE_Q>0
      if(uRain>0.01&&lkDist<45.0)s+=lkRain(vWP.xz,uTime)*uRain*(1.0-lkDist/45.0);
      #endif
      s*=1.0-0.92*lkIce;
      lkN=normalize(vec3(-s.x,1.0,-s.y));
      // light through the water: the path down to the bed and back (bent at the surface) dims it, a lake's green
      // murk hiding the bed within a few feet; the shallows take a silty green, the deep water dark teal
      float cv=max(dot(lkV,lkN),0.02),ct=sqrt(1.0-(1.0-cv*cv)/1.78),T=exp(-lkD/ct*0.95);
      diffuseColor.rgb=mix(vec3(0.085,0.13,0.085),vec3(0.014,0.048,0.05),smoothstep(0.2,4.0,lkD));
      diffuseColor.a=1.0-T;
      // foam lapping the waterline (it rides the swells, since lkD does), in lace from the noise
      float fn=texture2D(uNrm,vWP.xz/9.0+vec2(0.0,0.006)*uTime).b;
      lkFoam=(1.0-smoothstep(0.0,0.16,lkD))*smoothstep(0.5,0.8,fn+0.3*sin(lkD*40.0-uTime*1.9+fn*4.0))*0.75+(1.0-smoothstep(0.0,0.035,lkD))*0.45;
      // whitecaps when the wind is up (uCap): broken white on the crests out in open water, drifting downwind
      if(uCap>0.01&&lkDist<600.0){float cn=texture2D(uNrm,vWP.xz/21.0+vec2(0.011,0.007)*uTime).b,cr=0.5+0.5*sin(dot(vWP.xz,vec2(0.55,0.42))-uTime*2.1+cn*5.0);
        lkFoam+=uCap*smoothstep(0.88,1.02,cn*0.55+cr*0.6)*smoothstep(0.8,2.5,lkD)*(1.0-smoothstep(250.0,600.0,lkDist))*0.9;}
      lkFoam=clamp(lkFoam*(1.0-lkIce),0.0,1.0);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.6),lkFoam);diffuseColor.a=max(diffuseColor.a,lkFoam);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.52,0.57,0.6),lkIce);diffuseColor.a=max(diffuseColor.a,lkIce*0.9);
      // the sheet: grey lake ice, darker where it froze clear, cracked in long lines at two sizes, dusted with snow in
      // drifts (more after snow: uIceSnow); opaque, so the lake bed no longer shows
      // (uIceN, lkIceTex: r and b soft noise, g the distance to a crack, made once the first time the lake freezes)
      if(lkSh>0.001){vec4 a=texture2D(uIceN,vWP.xz/96.0),b=texture2D(uIceN,mat2(0.8,-0.6,0.6,0.8)*vWP.xz/23.0+0.37),c=texture2D(uIceN,vWP.zx/7.3);
        float n1=a.r,n2=b.b,n3=c.r;
        float cr=(1.0-smoothstep(0.0,0.035,a.g))*0.8+(1.0-smoothstep(0.0,0.05,b.g))*0.45*smoothstep(90.0,15.0,lkDist);
        vec3 ic=mix(vec3(0.2,0.25,0.29),vec3(0.52,0.57,0.6),smoothstep(0.25,0.75,n1*0.7+n3*0.3));
        float sn=smoothstep(0.45,0.8,n2*0.6+n1*0.25+n3*0.15+uIceSnow*0.4-0.1)*(0.4+0.6*uIceSnow);
        ic=mix(ic,vec3(0.14,0.17,0.19),min(cr,1.0)*(1.0-sn));ic=mix(ic,vec3(0.84,0.86,0.89),sn);
        diffuseColor.rgb=mix(diffuseColor.rgb,ic,lkSh);diffuseColor.a=mix(diffuseColor.a,1.0,lkSh);}
      lkF=(0.02+0.98*pow(1.0-cv,5.0))*(1.0-0.7*lkSh);
      #if LAKE_Q>1
      // (the ripples only half as steep for it, so the shore's image wavers rather than breaking up)
      if(uSsr.y>0.0&&lkF>0.03&&lkFoam<0.6){vec3 rd=reflect(-lkV,normalize(mix(vec3(0.0,1.0,0.0),lkN,0.5)));
        if(rd.y>0.0){lkR=lkTrace(vWP+vec3(0.0,0.05,0.0),rd);lkR.a*=uLkRef.z*(1.0-lkFoam)*(1.0-lkSh);}}
      // (item 222) the lamps along the shores drawn out into long streaks on the water at night: for each of the
      // nearest waterside lamps (uLkL, lkLampTick), how likely a ripple here is tipped just so as to mirror it to the
      // eye (the slope it would take, against the spread of the ripples' slopes, uLkG.x). Across the line to the lamp
      // that slope changes fast, along it slowly, hence a streak; broken into glints close up
      if(uLkG.y>0.001){float gn=texture2D(uNrm,vWP.xz/2.3+vec2(0.03,-0.02)*uTime).b*texture2D(uNrm,vWP.zx/6.1-vec2(0.017,0.011)*uTime).b;
        float gl=mix(0.25+3.0*gn,1.0,smoothstep(50.0,260.0,lkDist));
        for(int i=0;i<12;i++){if(uLkL[i].w<=0.0)continue;vec3 Lv=uLkL[i].xyz-vWP;float dl=length(Lv);Lv/=dl;vec3 Hh=normalize(Lv+lkV);
          vec2 ds=-Hh.xz/max(Hh.y,0.05)-vSl;float P=exp(-dot(ds,ds)/(2.0*uLkG.x*uLkG.x));
          lkGl+=vec3(1.0,0.74,0.42)*(uLkL[i].w*P*(0.02+0.98*pow(1.0-max(dot(lkV,Hh),0.0),5.0))*1.15*110.0/(110.0+dl));}
        lkGl*=gl*uLkG.y*(1.0-lkFoam)*(1.0-0.8*lkIce);}
      #endif`)
    .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(0.04,0.15,smoothstep(15.0,700.0,lkDist))+lkFoam*0.6+lkIce*0.25+lkSh*0.4;`)
    .replace('#include <normal_fragment_maps>',`normal=normalize((viewMatrix*vec4(lkN,0.0)).xyz);`)
    .replace('#include <lights_fragment_maps>','#include <lights_fragment_maps>\n#if LAKE_Q>1&&defined( RE_IndirectSpecular )\nradiance=mix(radiance,lkR.rgb,clamp(lkR.a,0.0,1.0));\n#endif\n')
    // the water's own light is let through by alpha, its reflection on top; the bed shows through what is left
    .replace('#include <opaque_fragment>',`vec3 lkDf=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,lkSp=reflectedLight.directSpecular+reflectedLight.indirectSpecular;
      float lkA=diffuseColor.a+(1.0-diffuseColor.a)*lkF*(1.0-lkFoam);
      gl_FragColor=vec4(lkDf*diffuseColor.a+lkSp*(1.0-0.7*lkFoam),lkA);
      #if LAKE_Q>1
      gl_FragColor.rgb+=lkGl;
      #endif`)
    .replace('#include <fog_fragment>',THREE.ShaderChunk.fog_fragment.replace('hzColor, fogFactor','hzColor*gl_FragColor.a, fogFactor'))};
const lake=new THREE.Mesh(new THREE.PlaneGeometry(3400,3400,150,150).rotateX(-Math.PI/2),lkMat);
lake.position.y=WATER;lake.receiveShadow=true;lake.renderOrder=-1;scene.add(lake);
// the Graphics setting (gfx.js)
function lakeRefGfx(on){lkRefOn=!!on}
function lakeGfx(q){if(lkMat.defines.LAKE_Q!==q){lkMat.defines.LAKE_Q=q;lkMat.needsUpdate=true}}
// (item 222) the lamps whose light streaks the lake: every lit lamp head (props.js propHalos, and the game's own street,
// bridge, dock and promenade lamps, family.js FAM_LAMPS) with open water within 160 m of it, one a 20 m square; the
// twelve that count most from where the camera is (near ones, and those ahead of it before those behind), looked up
// every 3 s at night (Tuning lakeStreak). v609: the bridges' and the town's lamps count too, at any height
const lkLamp={t:0,n:-1,low:[],k:0};
function lkLampTick(dt){const U=lkU.uLkL.value,G=lkU.uLkG.value,a=typeof propHalos!=='undefined'&&propHalos.visible&&propHalos.geometry.attributes.position,
    fl=typeof dnHalos!=='undefined'&&dnHalos[0]&&dnHalos[0].visible&&typeof FAM_LAMPS!=='undefined'?FAM_LAMPS:null,on=(a||fl)&&lkMat.defines.LAKE_Q>1&&(TU.lakeStreak??1)>0;
  lkLamp.k+=((on?1:0)-lkLamp.k)*Math.min(1,dt*0.6);G.set(0.032+0.042*Math.min(2,lkU.uChop.value),lkLamp.k<0.004?0:lkLamp.k*(TU.lakeStreak??1));
  if(!on||(lkLamp.t-=dt)>0)return;lkLamp.t=3;
  const n=(a?a.count:0)+(fl?fl.length*10007:0);
  if(lkLamp.n!==n){lkLamp.n=n;const seen=new Set(),L=lkLamp.low=[];
    const take=(x,y,z)=>{const k=Math.round(x/20)+':'+Math.round(z/20);if(seen.has(k)||y<WATER+1.2)return;
      let wet=false;for(let q=0;q<32&&!wet;q++){const an=q*0.785,r=[28,60,110,160][q>>3];wet=hAt(x+Math.cos(an)*r,z+Math.sin(an)*r)<WATER-0.3}if(!wet)return;seen.add(k);L.push([x,y,z])};
    if(a)for(let i=0;i<a.count;i++)take(a.getX(i),a.getY(i),a.getZ(i));
    if(fl)for(const l of fl)take(l[0],l[1],l[2])}
  const c=camera.position,e=camera.matrixWorld.elements,fx=-e[8],fz=-e[10];
  const L=lkLamp.low.map(l=>{const dx=l[0]-c.x,dz=l[2]-c.z,d=dx*dx+dz*dz;const f=(dx*fx+dz*fz)/(Math.sqrt(d)*Math.hypot(fx,fz)+1e-6);return [d*(f<0?400:f<0.45?6:1),l,d]}).filter(e=>e[2]<1440000).sort((p,q)=>p[0]-q[0]);
  for(let i=0;i<LK_NL;i++){const e=L[i];if(e)U[i].set(e[1][0],e[1][1],e[1][2],1);else U[i].w=0}}
// every frame: more of the bed, and the wind's chop and the rain on the water
// (item 246) the lake frozen over: from about the third week of December the sheet forms over the shallows and spreads out
// over the deep water into January, and goes out again in March (by the calendar, as the seasons go: season.js; Tuning
// Island time lakeSheet: 0 never, 2 frozen now). It is the same on every device, since it is what the lake does: it
// takes your weight where it stands whole (lkIceTop, the walker's floor), the swells die under it, and a boat breaks a
// channel through it wherever it goes (lkIceBreak, boats.js and lakeboats.js), which freezes over again in half an hour
// or so (lkChan, a byte for each 2 m cell of the lake bed's box, 255 whole; not saved). Drawn by the lake's own shader
const lkChanA=new Uint8Array(LK_NX*LK_NZ).fill(255),lkChan=new THREE.DataTexture(lkChanA,LK_NX,LK_NZ,THREE.RedFormat);
lkChan.magFilter=lkChan.minFilter=THREE.LinearFilter;lkChan.needsUpdate=true;lkU.uChan.value=lkChan;
const lkSheet={s:0,box:null,up:0,fz:0,whole:true};
// the ice's own noise (uIceN): 128 px, tiling; r and b soft value noise at three sizes, g how far to the nearest crack
// (the edges of a jittered cell pattern), made the first time the sheet shows (about 10 ms), never at load
function lkIceTex(){const N=128,A=new Uint8Array(N*N*4),h=(i,j,s)=>{let n=(i*374761393+j*668265263+s*982451653)|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296};
  const vn=(x,y,P,s)=>{const i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),m=k=>((k%P)+P)%P,
      a=h(m(i),m(j),s),b=h(m(i+1),m(j),s),c=h(m(i),m(j+1),s),d=h(m(i+1),m(j+1),s);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v};
  const C=5,pts=[];for(let j=0;j<C;j++)for(let i=0;i<C;i++)pts.push([(i+0.15+0.7*h(i,j,7))/C,(j+0.15+0.7*h(i,j,8))/C]);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N,v=y/N,k=(y*N+x)*4;
    const f=(s)=>(vn(u*4,v*4,4,s)*0.5+vn(u*8,v*8,8,s+1)*0.3+vn(u*16,v*16,16,s+2)*0.2);
    // nearest two cell points (wrapping): the gap between their distances is small on a crack
    let d1=9,d2=9;const wu=u+(vn(u*6,v*6,6,11)-0.5)*0.06,wv=v+(vn(u*6,v*6,6,12)-0.5)*0.06,ci=Math.floor(wu*C),cj=Math.floor(wv*C);
    for(let dj=-2;dj<=2;dj++)for(let di=-2;di<=2;di++){const ii=((ci+di)%C+C)%C,jj=((cj+dj)%C+C)%C,p=pts[jj*C+ii];
      const px=p[0]+Math.floor((ci+di)/C),py=p[1]+Math.floor((cj+dj)/C);
      const dx=px-wu,dy=py-wv,d=Math.hypot(dx,dy);if(d<d1){d2=d1;d1=d}else if(d<d2)d2=d}
    A[k]=Math.round(255*f(0));A[k+1]=Math.max(0,Math.min(255,Math.round((d2-d1)*C*255+(vn(u*24,v*24,24,9)-0.5)*16)));A[k+2]=Math.round(255*f(5));A[k+3]=255}
  const t=new THREE.DataTexture(A,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t}
function lkSheetDay(){const v=TU.lakeSheet??1;if(v<=0)return 0;if(v>=1.5)return 1;
  const d=typeof seasonDay==='function'?seasonDay():180,w=(d-335+365)%365;return ss(12,32,w)*(1-ss(92,112,w))}
// how much of the sheet stands at x, z (0 to 1): as the shader works it out, from the depth there and the channels
function lkSheetAt(x,z){const S=lkSheet.s;if(S<=0)return 0;const i=Math.floor((x-LK_BOX[0])/LK_C),j=Math.floor((z-LK_BOX[1])/LK_C),
    inb=i>=0&&j>=0&&i<LK_NX&&j<LK_NZ,dn=inb?Math.min(1,Math.max(0,WATER-(LK_TOP-lkBedA[j*LK_NX+i]/20))/12):1,ch=inb?lkChanA[j*LK_NX+i]/255:1;
  return Math.min(1,Math.max(0,(S*2-dn-0.05)*4))*ss(0.3,0.75,ch)}
// the ice's top where it will bear you (the sheet whole there), else nothing
function lkIceTop(x,z){return lkSheet.s>0&&lkSheetAt(x,z)>0.9?WATER+0.03:-1e9}
// a boat at x, z with a hull r m about its middle breaks the ice there
function lkIceBreak(x,z,r){if(lkSheet.s<=0)return;const i0=Math.max(0,Math.floor((x-r-LK_BOX[0])/LK_C)),i1=Math.min(LK_NX-1,Math.floor((x+r-LK_BOX[0])/LK_C)),
    j0=Math.max(0,Math.floor((z-r-LK_BOX[1])/LK_C)),j1=Math.min(LK_NZ-1,Math.floor((z+r-LK_BOX[1])/LK_C));if(i0>i1||j0>j1)return;let hit=false;
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const cx=LK_BOX[0]+(i+0.5)*LK_C-x,cz=LK_BOX[1]+(j+0.5)*LK_C-z,d=Math.hypot(cx,cz);if(d>r+1)continue;
    const v=d<r?0:Math.round(255*(d-r)),k=j*LK_NX+i;if(lkChanA[k]>v){lkChanA[k]=v;hit=true}}
  if(!hit)return;const b=lkSheet.box;lkSheet.box=b?[Math.min(b[0],i0),Math.max(b[1],i1),Math.min(b[2],j0),Math.max(b[3],j1)]:[i0,i1,j0,j1];lkSheet.whole=false;lkSheet.up=1}
function lkSheetTick(dt,fr){const S=lkSheetDay();lkSheet.s=S;lkU.uIceS.value=S;if(S>0&&!lkU.uIceN.value)lkU.uIceN.value=lkIceTex();
  lkU.uIceSnow.value=Math.max(0.3,typeof seasonCold==='function'?seasonCold()[1]:0);
  // (no sheet: every channel closed again, for the next winter)
  if(S<=0&&!lkSheet.whole){lkChanA.fill(255);lkSheet.whole=true;lkSheet.box=null;lkSheet.up=1}
  // broken ice freezing over again: a step every 7 s over the box where boats have been
  if((lkSheet.fz-=dt)<=0&&lkSheet.box){lkSheet.fz=7;const [i0,i1,j0,j1]=lkSheet.box;let any=false;
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*LK_NX+i;if(lkChanA[k]<255){lkChanA[k]++;any=true}}
    if(!any){lkSheet.box=null;lkSheet.whole=true}lkSheet.up=1}
  // sent to the graphics card at most four times a second
  if(lkSheet.up&&(lkSheet.upT=(lkSheet.upT||0)-dt)<=0){lkSheet.upT=0.25;lkSheet.up=0;lkChan.needsUpdate=true}}
function lakeTick(dt){lkBedTick(4);lkLampTick(dt);
  const g=typeof amb!=='undefined'&&amb?amb.gust:0.5,r=weather.r;
  lkRefU.uLkRef.value.set(renderer.toneMapping===THREE.ACESFilmicToneMapping?1:0,renderer.toneMappingExposure,TU.lakeRef??1);
  // the day's wind (wind.js): glassy at a still dawn, choppy and capped white in a blow; the swells grow with it, and
  // lakeY (walker.js) with them, so boats and swimmers ride the same water; ice along the shore on a hard frost
  const ws=typeof DWIND==='object'?DWIND.s||0:3,e=Math.min(1,dt*0.5),T=typeof smo==='object'?smo.T:50,fr=typeof seasonCold==='function'?seasonCold()[0]:0;
  lkU.uChop.value+=((0.22+0.13*ws)*(0.85+0.3*g)+0.9*ss(0.1,1,r)-lkU.uChop.value)*e;lkU.uRain.value=ss(0.02,0.6,r);
  {const w=typeof treeWDU==='object'?treeWDU.value:null;lkU.uGustB.value.set(w?w.x:0.8,w?w.y:0.6,(TU.lakeGust??1)*ss(1.5,7,ws)*(1-0.7*ss(0.3,1,r)))}
  lkSheetTick(dt,fr);
  // (under a sheet of ice the swells die away; what open water is left has no fetch for them)
  lkU.uSwell.value+=(Math.min(1.7,0.45+0.11*ws+0.5*ss(0.3,1,r))*(1-0.95*lkSheet.s)-lkU.uSwell.value)*e;lakeSwell=lkU.uSwell.value;
  lkU.uLkNt.value=(typeof skyU==='object'?skyU.uStars.value:0)*Math.min(1,TU.lakeNight??1);
  lkU.uCap.value=ss(6,11,ws);lkU.uIce.value=ss(34,22,T)*(0.5+0.5*fr)*(TU.lakeIce??1)}
