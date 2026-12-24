// Corley's Island: the sky in a shower. Heaps of cloud (in 3D from Medium up, with their shadows on the land) drift over the island with the wind: a few
// fair-weather clouds on a dry day, rolling in grey and then dark and solid before a shower (weather.c, rain.js), and
// clearing after. While the sky is heavy, grey curtains of rain hang under it out over the lake and drift with it, so a
// shower can be seen coming. In a hard shower lightning strikes now and then somewhere off the island: the bolt, the
// flash on the clouds and the land, and the thunder after it, a second for about every 1,100 ft away.
// How it looks only: the weather itself is rain.js. Game scripts share one global scope and load in index.html order;
// see CLAUDE.md.

// ---------- the clouds ----------
const CL_Y=420,CL_S=5200,clAg=new THREE.Color();
const STORM_GLSL='float sh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n'+
  'float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+1.0),f.x),f.y);}\n'+
  'float fbm(vec2 p){float s=0.0,a=0.5;for(int i=0;i<5;i++){s+=a*sn(p);p=p*2.03+17.1;a*=0.5;}return s;}\n';
const cloudMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide,
  uniforms:{uC:{value:0.18},uQ:{value:1},uT:{value:0},uOff:{value:new THREE.Vector2()},uCam:{value:new THREE.Vector3()},uFog:{value:new THREE.Color()},uSunI:rainSunI,uFlash:{value:0},uDay:{value:DAY.cloud}},
  vertexShader:'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:'uniform float uC,uQ,uT,uSunI,uFlash;uniform vec2 uOff;uniform vec3 uCam,uFog,uDay;varying vec3 vW;\n'+STORM_GLSL+
    // density: billowing noise thresholded by how much of the sky is covered; thick cloud is dark underneath in a storm
    'void main(){vec2 p=(vW.xz+uOff)/950.0;float d=fbm(p);if(uQ>0.5)d=d*0.75+0.25*fbm(p*3.3+vec2(uT*0.004,0.0));\n'+
    'float th=0.78-0.62*uC,den=smoothstep(th,th+0.22-0.12*uC,d);\n'+
    'vec3 lit=vec3(1.0,0.98,0.95)*(0.72+0.28*uSunI),dark=mix(vec3(0.6,0.63,0.67),vec3(0.2,0.22,0.25),smoothstep(0.5,1.0,uC));\n'+
    'vec3 col=mix(lit,dark,smoothstep(0.1,0.9,den)*(0.35+0.65*uC)*(0.7+0.3*smoothstep(0.55,0.95,d)))*uDay+uFlash*vec3(0.75,0.8,1.0)*den;\n'+
    'float dist=length(vW.xz-uCam.xz);col=mix(col,uFog,smoothstep(400.0,2200.0,dist)*0.8);\n'+
    'gl_FragColor=vec4(col,den*(1.0-smoothstep(1500.0,2350.0,dist)));}'});
const clouds=new THREE.Mesh(new THREE.PlaneGeometry(CL_S,CL_S,1,1).rotateX(-Math.PI/2),cloudMat);
clouds.frustumCulled=false;clouds.renderOrder=-0.9;scene.add(clouds);

// ---------- the clouds in 3D (Medium and up, gfx.js cloudQ; the flat layer above is Low's and VR's) ----------
// Real heaps of cloud with a base about 1,500 ft up (Cloud base, TUNE) that tower higher where they are thickest, drawn
// by marching each ray through the layer: a cover map (where the clouds are, its values spread evenly 0 to 1, so the
// share of sky covered is just 1 - the threshold) shaped by billowing 3D noise, lit by the sun through the cloud toward
// it (dark undersides, bright rims round the sun) and by the sky. The layer curves down with the earth (a small earth,
// so it meets the horizon in about 4 miles), fades into the haze with distance, and is drawn at a half or a third of
// the screen's size (it is soft) before each frame, blended with the frames before, then laid over the sky behind everything nearer. The
// ground beneath gets the same cover map as moving shadows (CS_U, core.js), cast along the sun's slant.
const CL_MAP=6000,CL_R=40000,CL_MAXD=14000,CL_Q=[null,{d:3,n:28,l:3,det:0},{d:2,n:40,l:4,det:1},{d:2,n:64,l:6,det:1}];
const clV={on:false,q:0,mat:{},done:false,rt:null,frame:0,off3:new THREE.Vector3()};
// the cover map: tiling noise, smooth and lumpy, ranked so its values are spread evenly over 0 to 1
function* clMakeMap(){const N=512,v=new Float32Array(N*N),hs=(x,y,s)=>{const h=Math.sin(x*127.1+y*311.7+s*74.7)*43758.5453;return h-Math.floor(h)};
  const vn=(x,y,p,s)=>{const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,u=fx*fx*(3-2*fx),w=fy*fy*(3-2*fy),a=(ix%p+p)%p,b=(iy%p+p)%p,a1=(a+1)%p,b1=(b+1)%p;
    return (hs(a,b,s)*(1-u)+hs(a1,b,s)*u)*(1-w)+(hs(a,b1,s)*(1-u)+hs(a1,b1,s)*u)*w};
  const wo=(x,y,p,s)=>{const ix=Math.floor(x),iy=Math.floor(y);let m=9;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const cx=ix+i,cy=iy+j,a=(cx%p+p)%p,b=(cy%p+p)%p;
    const dx=cx+hs(a,b,s+1)-x,dy=cy+hs(a,b,s+2)-y;m=Math.min(m,dx*dx+dy*dy)}return Math.sqrt(m)};
  for(let y=0;y<N;y++){if(!(y&7))yield;for(let x=0;x<N;x++){const u=x/N,w=y/N;let f=0,a=0.5;for(let o=0,p=4;o<5;o++,p*=2){f+=a*vn(u*p,w*p,p,o);a*=0.5}
    v[y*N+x]=0.5*f+0.35*(1-wo(u*10,w*10,10,9))+0.15*(1-wo(u*24,w*24,24,19))}}
  yield;const ix=Array.from(v.keys()).sort((a,b)=>v[a]-v[b]),d=new Uint8Array(N*N);ix.forEach((k,r)=>d[k]=r*255/(N*N-1));
  const t=new THREE.DataTexture(d,N,N,THREE.RedFormat,THREE.UnsignedByteType);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t}
// the billows (beach-simulator's cumulus.js, after "The Real-time Volumetric Cloudscapes of Horizon Zero Dawn"): two
// tiling 3D textures made on the GPU a few slices a frame while loading. Shape (128 cube): r Perlin noise dilated by
// layered inverted Worley cells (connected, round billows), g b a Worley cells at three sizes; detail (32 cube): finer
// Worley cells that eat into the edges (cauliflower tops, wisps at the bottom). Replaced the extruded smooth noise
// that made every heap a bell (owner, Dec 7: "fix the clouds like beach sim")
const CL_NOISE_GLSL=`
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float pnoise(vec3 p,float per){vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.0-15.0)+10.0);float n[8];
  for(int k=0;k<8;k++){vec3 o=vec3(float(k&1),float((k>>1)&1),float((k>>2)&1));vec3 g=normalize(h33(mod(i+o,per))*2.0-1.0);n[k]=dot(g,f-o);}
  return mix(mix(mix(n[0],n[1],u.x),mix(n[2],n[3],u.x),u.y),mix(mix(n[4],n[5],u.x),mix(n[6],n[7],u.x),u.y),u.z);}
float worley(vec3 p,float per){vec3 i=floor(p),f=fract(p);float d=1.0;
  for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 o=vec3(float(x),float(y),float(z));vec3 r=o+h33(mod(i+o,per))-f;d=min(d,dot(r,r));}
  return 1.0-sqrt(d);}
float worleyFbm(vec3 p,float fq){return worley(p*fq,fq)*0.625+worley(p*fq*2.0,fq*2.0)*0.25+worley(p*fq*4.0,fq*4.0)*0.125;}
float perlinFbm(vec3 p,float fq){float s=0.0,a=1.0,w=0.0;for(int o=0;o<7;o++){s+=a*pnoise(p*fq,fq);w+=a;a*=0.5;fq*=2.0;}return s/w;}
float remap(float v,float lo,float ho,float ln,float hn){return ln+(v-lo)*(hn-ln)/(ho-lo);}
`;
const CL_GEN=[`uniform float uZ;varying vec2 vUv;${CL_NOISE_GLSL}
void main(){vec3 p=vec3(vUv,uZ);float pf=clamp(perlinFbm(p,4.0)*0.5+0.5,0.0,1.0);pf=clamp(remap(pf,0.25,0.75,0.0,1.0),0.0,1.0);
  float w1=worleyFbm(p,4.0),w2=worleyFbm(p,8.0),w3=worleyFbm(p,16.0);gl_FragColor=vec4(clamp(remap(pf,0.0,1.0,w1,1.0),0.0,1.0),w1,w2,w3);}`,
  `uniform float uZ;varying vec2 vUv;${CL_NOISE_GLSL}
void main(){vec3 p=vec3(vUv,uZ);gl_FragColor=vec4(worleyFbm(p,2.0),worleyFbm(p,4.0),worleyFbm(p,8.0),1.0);}`];
// a 3D noise of n slices, made k slices at a time (yield between); returns its render target
function* clMake3D(n,frag,k){const rt=new THREE.WebGL3DRenderTarget(n,n,n,{depthBuffer:false}),t=rt.texture;t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;
  t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.generateMipmaps=false;
  const m=new THREE.ShaderMaterial({uniforms:{uZ:{value:0}},depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 vUv;void main(){vUv=position.xy*0.5+0.5;gl_Position=vec4(position.xy,0.0,1.0);}',fragmentShader:frag});
  // (v629) its shader asked for in the background first and waited for between steps: drawn at once, the page sat
  // 2.3 to 2.7 s here on the owner's reloads while the card built it (v627/v628 tests, rows 753 and 759)
  {let ok=false;const was=renderer.getRenderTarget();try{clQuad.material=m;renderer.setRenderTarget(rt,0);const q=renderer.compileAsync(clScene,clCam);q.then(()=>ok=true,()=>ok=true)}catch(e){ok=true}
    finally{renderer.setRenderTarget(was)}// (behind the loading cover for as long as it takes: 15 s in, with Chrome making all its shaders again, the page stood
    // still 21 s for this one on the owner's v681 row 1110)
    const t0=performance.now();while(!ok&&(!LOADP.done||performance.now()-t0<15000))yield 'wait'}
  for(let z=0;z<n;z++){if(z%k===0)yield;const was=renderer.getRenderTarget(),xr=renderer.xr.enabled;renderer.xr.enabled=false;
    clQuad.material=m;m.uniforms.uZ.value=(z+0.5)/n;renderer.setRenderTarget(rt,z);renderer.render(clScene,clCam);renderer.setRenderTarget(was);renderer.xr.enabled=xr}
  m.dispose();return rt}
const clU={uWx:CS_U.uCSMap,uShape:{value:null},uDetail:{value:null},uCov:{value:0.1},uCam:{value:new THREE.Vector3()},uPI:{value:new THREE.Matrix4()},uCW:{value:new THREE.Matrix4()},
  uSun:{value:new THREE.Vector3()},uSunC:{value:new THREE.Color()},uAmbT:{value:new THREE.Color()},uAmbB:{value:new THREE.Color()},uFog:{value:new THREE.Color()},
  uOff:{value:new THREE.Vector2()},uOff3:{value:new THREE.Vector3()},uTh:{value:0.8},uW:{value:0.1},uDen:{value:0.02},uFlash:{value:0},uFrame:{value:0},
  uBase:{value:460},uTop:{value:1300},uHaze:{value:5000},uCir:{value:0},uBeam:{value:0},uBow:{value:0},uShaft:{value:0},uMid:{value:800},uSlant:{value:new THREE.Vector2()},uTown:{value:new THREE.Vector3(0,600,0)},uWd:{value:new THREE.Vector2(0.8,0.6)}};
function clVolMat(q){const Q=CL_Q[q];return new THREE.ShaderMaterial({uniforms:clU,depthTest:false,depthWrite:false,
  defines:{STEPS:Q.n,LSTEPS:Q.l,DET:Q.det,CL_SH:'1500.0',CL_DE:'220.0',CL_R:CL_R.toFixed(1),CL_MAXD:CL_MAXD.toFixed(1),CL_MAP:CL_MAP.toFixed(1),CL_CIR:'8000.0'},
  vertexShader:'uniform mat4 uPI,uCW;varying vec3 vD;void main(){vec4 v=uPI*vec4(position.xy,1.0,1.0);vD=mat3(uCW)*(v.xyz/v.w);gl_Position=vec4(position.xy,0.0,1.0);}',
  fragmentShader:'precision highp sampler3D;uniform sampler2D uWx;uniform sampler3D uShape,uDetail;uniform vec3 uCam,uSun,uSunC,uAmbT,uAmbB,uFog,uOff3,uTown;uniform vec2 uOff;\n'+
    'uniform float uTh,uW,uDen,uFlash,uFrame,uBase,uTop,uHaze,uCir,uBeam,uBow,uMid,uCov,uShaft;uniform vec2 uSlant,uWd;varying vec3 vD;\n'+
    'float hg(float c,float g){float g2=g*g;return (1.0-g2)/pow(max(1.0+g2-2.0*g*c,1e-4),1.5);}\n'+
    'vec2 sph(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.0)return vec2(-1.0);h=sqrt(h);return vec2(-b-h,-b+h);}\n'+
    'float remap(float v,float lo,float ho,float ln,float hn){return ln+(v-lo)*(hn-ln)/(ho-lo);}\n'+
    // (the noise channels come out of the generator squeezed into part of 0..1: each stretched back here)
    'float nW(float v){return clamp((v-0.3)/0.44,0.0,1.0);}\n'+
    // how thick the cloud is at p (per m), h its height through the layer (0 base, 1 top): how much cloud each place has
    // is the cover map (as the shadows on the ground); the 3D billows shape what grows there, a flat base rounded off
    // toward the top, taller where the cover is deeper, finer billows eating the edges, crisp lobes, wispy bottoms
    'float dens(vec3 p,float h,bool det){if(h<=0.0||h>=1.0)return 0.0;float cov=clamp((texture(uWx,(p.xz+uOff)/CL_MAP).r-uTh)/uW,0.0,1.0);if(cov<0.02)return 0.0;\n'+
    '  vec3 q=p+vec3(uWd.x,0.0,uWd.y)*h*150.0;vec4 lf=texture(uShape,(q+uOff3)/CL_SH);\n'+
    '  float pw=clamp((lf.r-0.62)/0.26,0.0,1.0),wf=nW(lf.g)*0.625+nW(lf.b)*0.25+nW(lf.a)*0.125,shape=clamp(remap(pw,wf-1.0,1.0,0.0,1.0),0.0,1.0);\n'+
    '  float hb=(h+(lf.g-0.5)*0.22*smoothstep(0.4,0.7,uCov))/(0.3+0.7*cov),hgr=clamp(hb/0.06,0.0,1.0)*clamp(remap(hb,0.25,1.0,1.0,0.0),0.0,1.0);\n'+
    '  float c=remap(shape*hgr,1.0-cov,1.0,0.0,1.0)*cov;if(c<=0.0)return 0.0;\n'+
    '  if(det){vec3 hf=texture(uDetail,(q+uOff3*1.7)/CL_DE).rgb;float hd=nW(hf.r)*0.625+nW(hf.g)*0.25+nW(hf.b)*0.125;c=remap(c,mix(hd,1.0-hd,clamp(h*8.0,0.0,1.0))*0.35,1.0,0.0,1.0);}\n'+
    '  return clamp(c*5.0,0.0,1.0)*(0.7+0.3*c)*mix(0.45,1.0,clamp(h*3.0,0.0,1.0))*uDen;}\n'+
    // a rainbow's colours across its band, x 0 the violet inside edge to 1 the red outside
    'vec3 bowc(float x){float h=(1.0-x)*0.78;return clamp(vec3(abs(h*6.0-3.0)-1.0,2.0-abs(h*6.0-2.0),2.0-abs(h*6.0-4.0)),0.0,1.0)*sin(x*3.14159);}\n'+
    'void main(){vec3 d=normalize(vD),C=vec3(uCam.x,-CL_R,uCam.z),o=uCam-C;float r0=length(o);\n'+
    '  vec2 a=sph(o,d,CL_R+uBase),b=sph(o,d,CL_R+uTop);float t0=0.0,t1=-1.0;\n'+
    '  if(r0<CL_R+uBase){t0=a.y;t1=b.y;}else if(r0<CL_R+uTop){t0=0.0;t1=a.x>0.0?a.x:b.y;}else if(b.x>=0.0){t0=b.x;t1=a.x>0.0?a.x:b.y;}\n'+
    '  t1=min(t1,CL_MAXD);float jit=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453+uFrame*0.618034);\n'+
    '  float cs=dot(d,uSun),T=1.0,tw=0.0,ws=0.0;vec3 col=vec3(0.0);\n'+
    '  if(t1>t0){float dt=(t1-t0)/float(STEPS),ph=min(4.0,0.5*hg(cs,0.6)+0.5*hg(cs,-0.25)),t=t0+dt*jit;\n'+
    // long strides through clear air, short ones inside a cloud
    '  float di=max(10.0,dt*0.3);\n'+
    '  for(int i=0;i<STEPS*3;i++){if(t>t1)break;vec3 p=uCam+d*t;float h=(length(p-C)-CL_R-uBase)/(uTop-uBase),s=dens(p,h,DET==1),st=s>0.00005?di:dt;\n'+
    '    if(s>0.00005){float od=0.0,ls=30.0*(0.7+0.6*jit);vec3 q=p;\n'+
    '      for(int j=0;j<LSTEPS;j++){q+=uSun*ls;od+=dens(q,(length(q-C)-CL_R-uBase)/(uTop-uBase),DET==1&&j<2)*ls;ls*=1.75;}\n'+
    // light toward the sun scattered once and many times (octaves: weaker, reaching deeper, broader), forward toward
    // the sun the silver lining; the step is energy-conserving, so edges stay crisp with no banding
    '      float E=0.0,ka=1.0,kb=1.0,kg=1.0;for(int k=0;k<3;k++){E+=ka*exp(-od*kb)*min(24.0,mix(hg(cs,-0.2*kg),hg(cs,0.86*kg),0.62));ka*=0.5;kb*=0.4;kg*=0.5;}\n'+
    // (item 232) at night the town's lamps light the undersides of low cloud over it: warm, fading up through the cloud
    // and with distance from the town (uTown: its x and z, and the strength, set in clTick)
    '      vec3 Sl=(uSunC*E*0.8+mix(uAmbB,uAmbT,clamp(h*1.3,0.0,1.0))+vec3(1.0,0.62,0.3)*(uTown.z*(1.0-clamp(h*1.8,0.0,1.0))*exp(-length(p.xz-uTown.xy)/650.0)))*s;float ts=exp(-s*st);\n'+
    '      col+=T*(Sl-Sl*ts)/max(s,1e-6);tw+=T*(1.0-ts)*t;ws+=T*(1.0-ts);T*=ts;if(T<0.01)break;}\n'+
    '    t+=st;}}\n'+
    '  float A=1.0-T;if(A>0.002){float md=tw/max(ws,1e-5),fd=1.0-smoothstep(CL_MAXD*0.55,CL_MAXD,md);\n'+
    '    col=mix(col,uFog*A,1.0-exp(-md/uHaze));col+=uFlash*vec3(0.75,0.8,1.0)*A;col*=fd;A*=fd;}else{col=vec3(0.0);A=0.0;}\n'+
    // high thin cloud about 26,000 ft up behind the heaps: streaks drawn out along the wind, in patches
    '  if(uCir>0.001&&d.y>-0.01){float tc=sph(o,d,CL_R+CL_CIR).y;if(tc>0.0){vec2 w=(uCam+d*tc).xz+uOff*1.8,q=vec2(dot(w,uWd),dot(w,vec2(-uWd.y,uWd.x)));\n'+
    // (v609) the streaks bent by a slow wander and the finer ones laid a little across the wind, and the far ones
    // faded sooner: dead straight and repeating every 3 km across the wind, they read from the PC as fine even stripes
    '    float pa=texture(uWx,w/(CL_MAP*4.0)).r;q.y+=2600.0*(texture(uWx,w/(CL_MAP*1.7)+0.31).r-0.5)+700.0*sin(q.x/5200.0+pa*6.0);vec2 q2=vec2(q.x*0.94+q.y*0.34,q.y*0.94-q.x*0.34);\n'+
    '    float n=nW(texture(uShape,vec3(q.x/60000.0,0.47,q.y/9000.0)).r)*0.7+nW(texture(uShape,vec3(q2.x/17000.0,0.13+q.x/90000.0,q2.y/4700.0)).g)*0.3;\n'+
    '    float cc=smoothstep(0.55,0.9,n*0.75+pa*0.45-0.35*(1.0-uCir))*uCir*(1.0-smoothstep(16000.0,42000.0,tc))*smoothstep(-0.01,0.05,d.y);\n'+
    '    vec3 lc=uSunC*(0.5+0.1*hg(cs,0.7))+uAmbT;lc=mix(lc,uFog,1.0-exp(-tc/(uHaze*7.0)));float ca=cc*0.5;col+=(1.0-A)*lc*ca;A+=(1.0-A)*ca;}}\n'+
    // sunbeams: the haze under the clouds lit by the sun between their shadows, out to the cloud base, brightest near the sun
    '  if(uBeam>0.001&&d.y>-0.05){float tb=t1>t0?min(t0,3000.0):3000.0,sb=tb/8.0,li=0.0;\n'+
    '    for(int i=0;i<8;i++){vec3 p=uCam+d*(sb*(float(i)+jit));li+=1.0-smoothstep(uTh,uTh+0.1,texture(uWx,(p.xz+uSlant*(uMid-p.y)+uOff)/CL_MAP).r);}\n'+
    '    col+=uSunC*min(8.0,hg(cs,0.7))*0.03*uBeam*(li/8.0-uTh*0.85)*(tb/3000.0)*(1.0-A*0.7);}\n'+
    // (item 231) rain shafts: under the deepest cover far off, grey veils hanging from the cloud base to the ground,
    // streaked and leaning with the wind; eight samples along the view between half a mile and four miles out
    '  if(uShaft>0.001&&d.y>-0.04&&d.y<0.3){float va=0.0;for(int i=0;i<8;i++){vec3 p=uCam+d*(900.0+(float(i)+jit)*800.0);float hb=(uBase-p.y)/uBase;if(hb<0.0)break;\n'+
    '      vec2 w=p.xz+uOff-uWd*(uBase-p.y)*0.3,wu=(p.xz+uOff)/CL_MAP;const float e=280.0/CL_MAP;\n'+
    // (the cover read soft, four taps 280 m out, or a shaft takes the cover map's own hard edge)
    '      float cv=clamp(((texture(uWx,wu+vec2(e,e)).r+texture(uWx,wu+vec2(-e,e)).r+texture(uWx,wu+vec2(e,-e)).r+texture(uWx,wu-vec2(e,e)).r)*0.25-uTh)/uW,0.0,1.0);\n'+
    '      va+=smoothstep(0.5,1.0,cv)*(0.35+1.3*nW(texture(uShape,vec3(w.x/2600.0,0.37,w.y/2600.0)).g))*smoothstep(0.0,0.3,hb);}\n'+
    '    va=min(0.45,va*0.1*uShaft);vec3 vc=mix(uFog,uAmbB,0.55)*0.85;col=col*(1.0-va)+vc*va;A+=(1.0-A)*va;}\n'+
    // a rainbow opposite the sun after rain while the sun shines: the bow at 42 degrees, the fainter second bow outside
    // it the other way round, and the sky a little brighter inside
    '  if(uBow>0.001&&d.y>0.0){float ang=degrees(acos(clamp(-cs,-1.0,1.0))),x1=(ang-40.4)/2.2,x2=(53.8-ang)/3.4;vec3 rb=vec3(0.04)*smoothstep(40.6,36.0,ang);\n'+
    '    if(x1>0.0&&x1<1.0)rb+=bowc(x1);if(x2>0.0&&x2<1.0)rb+=bowc(x2)*0.35;col+=rb*uBow*0.3*(1.0-A*0.85)*smoothstep(0.0,0.08,d.y);}\n'+
    '  gl_FragColor=vec4(col,A);}'})}
// laid over the sky: a ball round the camera drawn at the far plane, so anything nearer (the mountains too) hides the clouds
const clLay=new THREE.Mesh(new THREE.SphereGeometry(2300,32,16),new THREE.ShaderMaterial({uniforms:{uRT:{value:null},uRes:{value:new THREE.Vector2(1,1)}},
  transparent:true,depthWrite:false,fog:false,side:THREE.BackSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor,
  vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position.z=gl_Position.w*0.99999;}',
  fragmentShader:'uniform sampler2D uRT;uniform vec2 uRes;void main(){gl_FragColor=texture(uRT,gl_FragCoord.xy/uRes);}'}));
clLay.frustumCulled=false;clLay.renderOrder=-0.9;clLay.visible=false;scene.add(clLay);
const clQuad=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))),
  clScene=new THREE.Scene(),clCam=new THREE.Camera(),clSz=new THREE.Vector2();
clQuad.frustumCulled=false;clScene.add(clQuad);
// each frame's march is blended with the last frame's, found again by direction (the clouds are far off, so turning the
// camera is what moves them) and held to the new frame's neighbours so nothing smears: the march's grain averages out
const clHist={rt:[null,null],i:0,fresh:true,pvp:new THREE.Matrix4(),vr:new THREE.Matrix4()};
const clBlend=new THREE.ShaderMaterial({uniforms:{tNew:{value:null},tOld:{value:null},uPI:clU.uPI,uCW:clU.uCW,uPVP:{value:clHist.pvp},uK:{value:0},uTx:{value:new THREE.Vector2()}},
  depthTest:false,depthWrite:false,
  vertexShader:'uniform mat4 uPI,uCW;varying vec3 vD;varying vec2 vUv;void main(){vec4 v=uPI*vec4(position.xy,1.0,1.0);vD=mat3(uCW)*(v.xyz/v.w);vUv=position.xy*0.5+0.5;gl_Position=vec4(position.xy,0.0,1.0);}',
  fragmentShader:'uniform sampler2D tNew,tOld;uniform mat4 uPVP;uniform float uK;uniform vec2 uTx;varying vec3 vD;varying vec2 vUv;\n'+
    'void main(){vec4 c=texture(tNew,vUv);if(uK<=0.0){gl_FragColor=c;return;}vec4 lo=c,hi=c;\n'+
    '  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec4 n=texture(tNew,vUv+vec2(i,j)*uTx);lo=min(lo,n);hi=max(hi,n);}\n'+
    '  vec4 q=uPVP*vec4(normalize(vD),0.0);if(q.w<=0.0){gl_FragColor=c;return;}vec2 uv=q.xy/q.w*0.5+0.5;\n'+
    '  if(uv.x<0.0||uv.y<0.0||uv.x>1.0||uv.y>1.0){gl_FragColor=c;return;}\n'+
    '  gl_FragColor=mix(c,clamp(texture(tOld,uv),lo,hi),uK);}'});
// before each frame is drawn (post.js postRender): the clouds into clV.rt from the camera as it now is, then blended
function clVolRender(){if(!clV.on){clHist.fresh=true;return}const Q=CL_Q[clV.q];renderer.getDrawingBufferSize(clSz);
  const w=Math.max(1,Math.round(clSz.x/Q.d)),h=Math.max(1,Math.round(clSz.y/Q.d));
  if(!clV.rt||clV.rt.width!==w||clV.rt.height!==h){for(const r of [clV.rt,...clHist.rt])if(r)r.dispose();
    const mk=()=>{const r=new THREE.WebGLRenderTarget(w,h,{depthBuffer:false,type:THREE.HalfFloatType});r.texture.minFilter=r.texture.magFilter=THREE.LinearFilter;return r};
    clV.rt=mk();clHist.rt=[mk(),mk()];clHist.fresh=true}
  clLay.material.uniforms.uRes.value.copy(clSz);
  camera.updateMatrixWorld();clU.uCam.value.copy(camera.position);clU.uPI.value.copy(camera.projectionMatrixInverse);clU.uCW.value.copy(camera.matrixWorld);
  clU.uFrame.value=clV.frame=(clV.frame+1)%64;clLay.position.copy(camera.position);
  clQuad.material=clV.mat[clV.q]||(clV.mat[clV.q]=clVolMat(clV.q));
  const t=renderer.getRenderTarget(),xr=renderer.xr.enabled;renderer.xr.enabled=false;renderer.setRenderTarget(clV.rt);renderer.render(clScene,clCam);
  const bu=clBlend.uniforms,a=clHist.rt[clHist.i],b=clHist.rt[1-clHist.i];bu.tNew.value=clV.rt.texture;bu.tOld.value=b.texture;
  bu.uK.value=clHist.fresh||clV.q!==clHist.q?0:0.85;bu.uTx.value.set(1/w,1/h);clQuad.material=clBlend;renderer.setRenderTarget(a);renderer.render(clScene,clCam);
  clLay.material.uniforms.uRT.value=a.texture;clHist.i=1-clHist.i;clHist.fresh=false;clHist.q=clV.q;
  // this frame's view, turned only, to find its pixels again next frame
  clHist.vr.copy(camera.matrixWorldInverse).setPosition(0,0,0);clHist.pvp.multiplyMatrices(camera.projectionMatrix,clHist.vr);
  renderer.setRenderTarget(t);renderer.xr.enabled=xr}
// the march's and the blend's shaders asked for in the background, for the clouds' level q: each level has a march of its own, and left to
// the first frame drawn it was built there and then, behind the loading cover and after every change of Graphics (gfx.js gfxHold)
const clWarmRT=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false,type:THREE.HalfFloatType});
function clWarm(q=gfxCur.cloudQ|0){if(!CL_Q[q]||renderer.xr.isPresenting)return null;const was=renderer.getRenderTarget(),m0=clQuad.material,L=[];
  try{renderer.setRenderTarget(clWarmRT);for(const m of [clV.mat[q]||(clV.mat[q]=clVolMat(q)),clBlend]){clQuad.material=m;L.push(renderer.compileAsync(clScene,clCam))}
    // (and the clouds as the sky's reflection shows them, clEnv: met first when the sky was next caught, in dnTick, 21 s on row 1110)
    renderer.setRenderTarget(skyEnvRT,0);L.push(renderer.compileAsync(skyEnvScene,skyEnvCam.children[0]))}
  finally{clQuad.material=m0;renderer.setRenderTarget(was)}return Promise.all(L)}
const clSunC=new THREE.Color();let clGen=null;
// a different sky each day (idea 86): each day of the lake's calendar draws its own kind of sky, by the season, before
// the weather has its say (the rain's grey deck still closes over any of them): a fair day's heaps; a day of high thin
// cloud (cirrus) with fewer heaps; a summer afternoon's towering heaps, taller, denser and more of them from late morning
// to evening; a grey lid (a thin, low layer over most of the sky, no high cloud, the sun through its gaps). Rolled from the
// island's calendar day (isle.js isleR, as the day's wind is), so every device sees the same sky on the same day; looks only (Tuning clDay 0: always the fair day's)
const CL_DAYS={fair:{cov:0,top:0,den:1,cir:1,lid:0},cirrus:{cov:-0.03,top:0,den:0.9,cir:1.7,lid:0},towers:{cov:0.06,top:450,den:1.2,cir:0.6,lid:0},lid:{cov:0,top:-250,den:0.6,cir:0,lid:0.8}};
let clDayK='fair',clDayN=-1;
function clDay(){const c=typeof isleCal==='function'?isleCal():null;if(c&&c.no!==clDayN){clDayN=c.no;const r=isleR(c.no,23),m=c.m-1,
    P=m>=4&&m<=8?[['fair',0.45],['cirrus',0.2],['towers',0.25],['lid',0.1]]:[['fair',0.45],['cirrus',0.25],['towers',0.05],['lid',0.25]];
    let a=0;clDayK='fair';for(const [k,p] of P){a+=p;if(r<a){clDayK=k;break}}}
  const k=TU.clDay===0?'fair':clDayK,K=CL_DAYS[k],hr=dnMin(dn.t)/60,f=k==='towers'?ss(10.5,14,hr)*(1-ss(18,21,hr)):1;
  return {k,cov:K.cov*f,top:K.top*f,den:1+(K.den-1)*f,cir:K.cir,lid:K.lid}}
const clReady=[];// by level: 1 its shaders asked for, 2 made
function clVolTick(dt,cv,off){let q=gfxCur.cloudQ|0,on=q>0&&!renderer.xr.isPresenting&&!!CL_Q[q];
  // built a few ms a frame (it is about 2.7 s of work, a long freeze on a phone); the flat clouds show until it is done
  if(on&&!clU.uDetail.value){if(!clGen)clGen=(function*(){try{const p=clWarm(q);if(p)p.catch(()=>{})}catch(e){}CS_U.uCSMap.value=yield* clMakeMap();clU.uShape.value=(yield* clMake3D(128,CL_GEN[0],4)).texture;clU.uDetail.value=(yield* clMake3D(32,CL_GEN[1],8)).texture})();
    const t0=performance.now();let r;do r=clGen.next();while(!r.done&&r.value!=='wait'&&performance.now()-t0<5);if(!r.done)on=false}
  // each level's march is a shader of its own, drawn only once it is made; till then the clouds stay at the level they had, or flat (Medium
  // picked during a load stood still 1.8 s at its first draw, v688 row 1135)
  if(on&&clReady[q]!==2){if(!clReady[q]){const k=q,ok=()=>{clReady[k]=2};clReady[k]=1;let p=null;try{p=clWarm(k)}catch(e){}if(p)p.then(ok,ok);else ok()}
    if(clReady[q]!==2){if(clReady[clV.q]===2)q=clV.q;else on=false}}
  clV.on=on;clV.q=q;clLay.visible=on;clouds.visible=!on;
  if(!on){CS_U.uCSA.value.w=0;clEnv.visible=false;return}
  // the share of sky covered: a few fair-weather heaps on a dry day, a solid grey deck before a shower
  const D=clDay(),cover=Math.min(1,Math.max(D.lid,0.06+D.cov+0.94*Math.pow(cv,1.15))),th=1-cover,base=TU.clBase,thick=TU.clDense;clU.uCov.value=cover;
  clU.uTh.value=Math.max(0.0,th-0.04);clU.uW.value=0.22+0.1*cv;clU.uOff.value.copy(off);
  clU.uOff3.value.x=off.x*0.25;clU.uOff3.value.z=off.y*0.25;clU.uOff3.value.y=(clU.uOff3.value.y+dt*1.2)%1e5;
  clU.uBase.value=base-80*ss(0.5,1,cv);clU.uTop.value=Math.max(base+160,base+420+700*ss(0.3,0.9,cv)+D.top*(1-ss(0.6,0.95,cv)));
  clU.uDen.value=0.03*thick*(1+2.5*ss(0.4,1,cv))*D.den;clU.uHaze.value=4200*gfxFog*(1-0.55*ss(0.4,1,cv));
  // lit by the sun (or the moon at night) as it reaches the land, rain and all, and by the sky's own colour
  clU.uSun.value.copy(LIGHT_DIR);clSunC.copy(sun.color).multiplyScalar(1.5*sun.intensity/SUN_I);clU.uSunC.value.copy(clSunC);
  // the afterglow (idea 31): for a while after sunset, and before sunrise, the cloud bases 1,500 ft up still see the sun
  // from under the horizon when the land no longer does, lit from below in red and orange, strongest a degree or two
  // after it sets and gone by about 7 degrees down (Tuning clGlow)
  {const g=(TU.clGlow??1)*ss(-7,-1.5,dn.el)*(1-ss(-1,4,dn.el));
    if(g>0.001){clU.uSun.value.lerp(SUN_DIR,Math.min(1,g*1.5)).normalize();clU.uSunC.value.add(clAg.setRGB(1.0,0.42,0.26).multiplyScalar(1.3*g*(1-0.6*ss(0.5,1,cv))))}}
  const amb=clU.uAmbT.value.copy(skyU.uTop.value).lerp(skyU.uHor.value,0.35).multiplyScalar(0.85*(1-0.45*ss(0.5,1,cv)));
  amb.lerp(DAY.cloud,0.25*DAY.lum);clU.uAmbB.value.copy(amb).multiplyScalar(0.5);
  clU.uFog.value.copy(scene.fog.color);clU.uFlash.value=cloudMat.uniforms.uFlash.value;
  // far rain shafts (item 231): under a heavy sky, fainter while it pours here (the rain hides them; Tuning rainShaft)
  clU.uShaft.value=(TU.rainShaft??1)*ss(0.45,0.75,cv)*(1-0.6*ss(0.2,0.8,weather.r));
  // the town's lamps under the cloud (item 232): by night only, dimmer after the shops shut (Tuning clTown)
  {const hr=typeof townHour==='function'?townHour():0;clU.uTown.value.set(DN_TOWN[0],DN_TOWN[1],0.05*(TU.clTown??1)*skyU.uStars.value*(hr>=23||hr<5?0.6:1))}
  // the shadows: the same cover cast down the sun's slant; softer once the whole sky is grey (the sun is gone then)
  const sy=Math.max(0.12,LIGHT_DIR.y),S=CS_U;S.uCSA.value.set(off.x,off.y,1/CL_MAP,TU.clShadow*ss(-2,8,dn.el)*(1-0.7*ss(0.55,0.95,cv)));
  S.uCSB.value.set(LIGHT_DIR.x/sy,LIGHT_DIR.z/sy,(clU.uBase.value+clU.uTop.value)*0.5-0.15*(clU.uTop.value-clU.uBase.value),clU.uTh.value+0.02);S.uCSW.value=0.16;
  clU.uSlant.value.set(S.uCSB.value.x,S.uCSB.value.y);clU.uMid.value=S.uCSB.value.z;
  // high thin cloud: some on a fair day, more as a front comes in ahead of the rain, hidden once the deck closes over
  clU.uCir.value=TU.clCirrus*D.cir*(0.45+0.55*ss(0.2,0.6,cv))*(1-ss(0.7,0.95,cv));
  // sunbeams where the sun breaks between the clouds: none from a clear sky or a solid grey one
  clU.uBeam.value=TU.clBeams*ss(0.12,0.35,cv)*(1-ss(0.75,0.95,cv))*ss(-1,4,dn.el);
  // a rainbow: rain in the air (a while after it stops too) with the sun out behind you, below 42 degrees up
  clV.wet=Math.max((clV.wet||0)-dt/240,ss(0.04,0.3,weather.r));
  clU.uBow.value=TU.clRainbow*clV.wet*skySunVis.value*ss(0.5,4,dn.el)*(1-ss(36,42,dn.el));
  clEnvTick()}
// the clouds in the reflections (core.js skyEnv): the same cover seen on a plane through the clouds' middle, plainly lit,
// in the dome-and-ground scene the reflections are caught from; daynight.js catches it again as they drift
const clEnv=new THREE.Mesh(new THREE.SphereGeometry(1000,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,transparent:true,depthWrite:false,fog:false,
  uniforms:{uWx:CS_U.uCSMap,uOff:clU.uOff,uTh:clU.uTh,uW:clU.uW,uSunC:clU.uSunC,uAmb:clU.uAmbT,uFog:clU.uFog,uMid:clU.uMid,uSun:clU.uSun,uC:{value:new THREE.Vector2()}},
  vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'uniform sampler2D uWx;uniform vec2 uOff,uC;uniform float uTh,uW,uMid;uniform vec3 uSunC,uAmb,uFog,uSun;varying vec3 vD;\n'+
    'void main(){vec3 d=normalize(vD);if(d.y<0.02){gl_FragColor=vec4(0.0);return;}float t=min(uMid/d.y,12000.0);\n'+
    '  float c=clamp((texture2D(uWx,(uC+d.xz*t+uOff)/'+CL_MAP.toFixed(1)+').r-uTh)/uW,0.0,1.0),a=smoothstep(0.0,0.5,c)*(1.0-smoothstep(5000.0,12000.0,t));\n'+
    '  vec3 col=mix(uSunC*(0.55+0.35*max(0.0,dot(d,uSun)))+uAmb*0.8,uAmb*0.7,smoothstep(0.3,1.0,c)*0.6);col=mix(col,uFog,smoothstep(1500.0,9000.0,t));\n'+
    '  gl_FragColor=vec4(col,a);}'}));
clEnv.renderOrder=1;clEnv.visible=false;skyEnvScene.add(clEnv);
function clEnvTick(){clEnv.visible=clV.on;clEnv.material.uniforms.uC.value.set(camera.position.x,camera.position.z)}
// what daynight.js compares to know the reflections need catching again: the clouds every 60 m of drift
function clEnvSig(){return clV.on?Math.round(clU.uOff.value.x/60)+'/'+Math.round(clU.uOff.value.y/60)+'/'+Math.round(clU.uTh.value*40):''}

// ---------- curtains of rain out over the water ----------
// each is a tall streaky sheet turned to the camera, from the lake up into the cloud, 500 to 1,300 m out; they drift with
// the cloud and a new one starts on the far side when one passes
const CU_N=6,curtMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,
  uniforms:{uA:{value:0},uT:{value:0},uFog:{value:new THREE.Color()}},
  vertexShader:'attribute float aS;varying vec2 vU;varying float vS;void main(){vU=uv;vS=aS;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'uniform float uA,uT;uniform vec3 uFog;varying vec2 vU;varying float vS;\n'+STORM_GLSL+
    'void main(){float e=smoothstep(0.0,0.3,vU.x)*smoothstep(1.0,0.7,vU.x)*smoothstep(0.0,0.12,vU.y)*smoothstep(1.0,0.75,vU.y);\n'+
    'float s=fbm(vec2(vU.x*9.0+vS*7.0,vU.y*2.0+uT*0.25))*0.7+0.3*sn(vec2(vU.x*60.0+vS,vU.y*4.0+uT));e*=smoothstep(0.25,0.7,fbm(vec2(vU.x*3.0+vS*3.0,vU.y*0.7+vS)));\n'+
    'gl_FragColor=vec4(mix(uFog,vec3(0.33,0.36,0.4),0.45),uA*e*(0.45+0.55*s));}'});
const curtains=[];
for(let i=0;i<CU_N;i++){const g=new THREE.PlaneGeometry(1,1).translate(0,0.5,0);g.setAttribute('aS',new THREE.Float32BufferAttribute(new Array(4).fill(i*1.37),1));
  const m=new THREE.Mesh(g,curtMat);m.frustumCulled=false;m.renderOrder=-0.8;m.visible=false;scene.add(m);curtains.push(m)}
// (item 231, v609) far rain veils: the same sheets, wider and darker, standing out over the lake inside the ring of the
// mountains (within 740 m of the map's middle, at least 380 m from the camera), leaning with the wind, so far rain
// hangs in front of the ranges (the cloud shader's own shafts are drawn at the sky's distance, and the ranges, 790 m
// out and more, hide them). Their material is the curtains' (one shader), with its own strength and a slate grey
const VL_N=5,veilMat=curtMat.clone(),veils=[];
for(let i=0;i<VL_N;i++){const g=new THREE.PlaneGeometry(1,1).translate(0,0.5,0);g.setAttribute('aS',new THREE.Float32BufferAttribute(new Array(4).fill(11+i*2.11),1));
  const m=new THREE.Mesh(g,veilMat);m.frustumCulled=false;m.renderOrder=-0.85;m.visible=false;scene.add(m);veils.push(m)}
function veilPlace(m,c,far){let x=0,z=0;for(let t=0;t<8;t++){const a=far?Math.atan2(-STORM_WD.y,-STORM_WD.x)+(Math.random()-0.5)*2.4:Math.random()*Math.PI*2,r=far?560+Math.random()*170:260+Math.random()*470;
    x=Math.cos(a)*r;z=Math.sin(a)*r;if(Math.hypot(x-c.x,z-c.z)>380)break}
  m.position.set(x,WATER,z);m.scale.set(300+Math.random()*340,clU.uBase.value+30-WATER,1)}
function curtPlace(m,c,far){const a=Math.random()*Math.PI*2,d=far?1100+Math.random()*200:500+Math.random()*800,w=180+Math.random()*260;
  m.position.set(c.x+Math.cos(a)*d,WATER,c.z+Math.sin(a)*d);m.scale.set(w,CL_Y+20-WATER,1)}

// ---------- lightning ----------
const boltMat=new THREE.LineBasicMaterial({color:0xeef3ff,transparent:true,opacity:1,fog:false,blending:THREE.AdditiveBlending,depthWrite:false});
// (always drawn, see-through between strikes: hidden until the first strike, its shader was built in the middle of that
// flash, which froze the game for a moment)
boltMat.opacity=0;const bolt=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([0,-900,0,0,-900,0],3)),boltMat);bolt.frustumCulled=false;bolt.renderOrder=-0.7;scene.add(bolt);
// a jagged line from a to b, halving each piece and pushing its middle aside; a couple of shorter forks off it
function boltPath(ax,ay,az,bx,by,bz,rough,out){let pts=[[ax,ay,az],[bx,by,bz]];
  for(let l=0;l<6;l++){const n=[pts[0]];for(let i=1;i<pts.length;i++){const p=pts[i-1],q=pts[i],len=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]);
      n.push([(p[0]+q[0])/2+(Math.random()-0.5)*len*rough,(p[1]+q[1])/2+(Math.random()-0.5)*len*rough*0.3,(p[2]+q[2])/2+(Math.random()-0.5)*len*rough]);n.push(q)}pts=n}
  for(let i=1;i<pts.length;i++)out.push(...pts[i-1],...pts[i]);return pts}
let lgT=20,lgAge=9,lgPulse=[];
function lightning(){const c=camera.position,a=Math.random()*Math.PI*2,d=450+Math.random()*2000,x=c.x+Math.cos(a)*d,z=c.z+Math.sin(a)*d,out=[];
  const pts=boltPath(x,CL_Y,z,x+(Math.random()-0.5)*120,WATER,z+(Math.random()-0.5)*120,0.45,out);
  for(let f=0;f<2;f++){const p=pts[8+(Math.random()*30|0)],l=60+Math.random()*120;boltPath(p[0],p[1],p[2],p[0]+(Math.random()-0.5)*l,p[1]-l,p[2]+(Math.random()-0.5)*l,0.5,out)}
  bolt.geometry.dispose();bolt.geometry=new THREE.BufferGeometry();bolt.geometry.setAttribute('position',new THREE.Float32BufferAttribute(out,3));
  // two or three flickers over a fifth of a second
  lgAge=0;lgPulse=[0,0.07+Math.random()*0.05,0.16+Math.random()*0.08].slice(0,2+(Math.random()<0.6?1:0));
  stats.bolts++;if(!stats.boltNear||d<stats.boltNear)stats.boltNear=d;statDirty=true;
  if(typeof sndThunder==='function')sndThunder(d)}

// ---------- every frame (from rainFxTick, after it sets the sky and the lights) ----------
const STORM_WD=new THREE.Vector2(0.8,0.6),stormFog=new THREE.Color();
function stormTick(dt){const c=camera.position,cv=weather.c,r=weather.r,u=cloudMat.uniforms;u.uQ.value=gfxCur.cloudQ===0?0:1;
  u.uC.value=cv;u.uT.value=(u.uT.value+dt)%10000;u.uOff.value.addScaledVector(STORM_WD,-dt*(4+TU.rainWind*3));
  u.uCam.value.copy(c);u.uFog.value.copy(scene.fog.color);clouds.position.set(c.x,CL_Y,c.z);
  // under a heavy sky the blue goes out of the dome down to the horizon
  sky.material.color.lerp(stormFog.setRGB(0.72,0.75,0.78),0.75*ss(0.45,1,cv));
  // the curtains: only while the sky is heavy, and fainter once the rain is here (it is all round you then)
  const ca=0.55*ss(0.55,0.95,cv)*(1-0.6*ss(0.2,0.8,r));curtMat.uniforms.uA.value=ca;curtMat.uniforms.uT.value=(curtMat.uniforms.uT.value+dt)%1000;
  curtMat.uniforms.uFog.value.copy(scene.fog.color);
  for(const m of curtains){const was=m.visible;m.visible=ca>0.01;if(!m.visible)continue;if(!was)curtPlace(m,c,false);
    m.position.x+=STORM_WD.x*dt*(4+TU.rainWind*3);m.position.z+=STORM_WD.y*dt*(4+TU.rainWind*3);
    const d=Math.hypot(m.position.x-c.x,m.position.z-c.z);if(d>1500||d<350)curtPlace(m,c,true);
    m.rotation.y=Math.atan2(c.x-m.position.x,c.z-m.position.z)}
  {const va=0.8*(TU.rainShaft??1)*ss(0.45,0.75,cv)*(1-0.6*ss(0.2,0.8,r)),V=veilMat.uniforms;V.uA.value=Math.min(0.9,va);V.uT.value=curtMat.uniforms.uT.value*0.5;V.uFog.value.copy(scene.fog.color).multiplyScalar(0.42);
    for(const m of veils){const was=m.visible;m.visible=va>0.01;if(!m.visible)continue;if(!was)veilPlace(m,c,false);
      m.position.x+=STORM_WD.x*dt*(4+TU.rainWind*3);m.position.z+=STORM_WD.y*dt*(4+TU.rainWind*3);
      if(Math.hypot(m.position.x,m.position.z)>745||Math.hypot(m.position.x-c.x,m.position.z-c.z)<300)veilPlace(m,c,true);
      m.rotation.set(0,Math.atan2(c.x-m.position.x,c.z-m.position.z),0.1,'YXZ')}}
  // lightning in a hard shower, about every 15 to 60 s
  if(r>0.55&&!bench.on&&(lgT-=dt*r)<=0){lgT=10+Math.random()*30;lightning()}
  lgAge+=dt;let f=0;for(const p of lgPulse){const t=lgAge-p;if(t>=0)f+=Math.exp(-t*22)*(t<0.05?1:0.7)}
  boltMat.opacity=f>0.05?Math.min(1,f):0;u.uFlash.value=f;
  if(f>0.01){if(hemiL)hemiL.intensity+=f*1.4*LI;scene.background.lerp(stormFog.setRGB(0.85,0.88,0.95),Math.min(0.6,f*0.5));scene.fog.color.copy(scene.background)}
  clVolTick(dt,cv,u.uOff.value)}
