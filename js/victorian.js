// Corley's Island: the Victorian house east of the brewery, Corley's own design, whole and furnished: a turret, a
// wraparound porch, eleven rooms on three floors, an iron fence. Walk up the path and in; the doors open as you come.
//   What it is made of: tools/victorian (the design as code, its light, its files). js/victorianplan.js says where its
//     walls, doors, rooms and furniture stand; models/victorian and textures/victorian are what is drawn. All of it is in
//     the house's own space (metres, y 0 the yard, +z its front) under one group, turned a quarter to face the brewery:
//     world x = place.x - z, world z = place.z + x. Never mirrored.
//   Loading: nothing at the start but its collisions. In play, once you are near, the building comes, then (nearer) its
//     furniture and its light, each made ready out of sight before it is shown (cedar.js does the same).
//   Light: the game's own sun and sky cannot find their way indoors, and a real lamp more would have every material in the
//     world built again (gfx.js ltOne). So the light in the house was traced beforehand (tools/victorian/bake.c) on a grid of
//     points: from an even sky, from the sun at five places in the winter's path and the summer's, and from the lamps. mix()
//     adds them up by the sky's and sun's colour now, a slice a frame, into one pair of small volumes that every surface of
//     the house reads (HOUSE_GLSL). Indoors that replaces the game's own light, but for the sun coming through the windows,
//     whose shadow the building really casts; outdoors it only says how much open sky a place sees (the porch is in shade).
//   Which corners are indoors: _vha.x, worked out by the build. _vha also has how a painted, brass or iron part shines.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const victorian=(()=>{
  const T=THREE,P=VIC_PLAN,X0=P.place.x,Z0=P.place.z,Y0=VIC_YARD.y,[F1,F2,F3]=P.floors,[TX,TZ,TR]=P.turret;
  const root=new T.Group();root.name='Victorian house';root.position.set(X0,Y0,Z0);root.rotation.y=P.place.yaw;scene.add(root);root.updateMatrixWorld();
  // ---------- what you bump into and stand on (at load, so the map editor and everything else knows of it) ----------
  // a rectangle of the house, x0 z0 x1 z1, as a pad: a quarter turn, so its sides stay square to the world
  const pad=(x0,z0,x1,z1,top,o)=>walkPad(X0-(z0+z1)/2,Z0+(x0+x1)/2,(z1-z0)/2,(x1-x0)/2,0,Y0+top,o);
  // a flight climbing from z a (at y0) to z b: its far end is the high one
  const flight=(x0,x1,a,b,y0,rise,up)=>walkPad(X0-(a+b)/2,Z0+(x0+x1)/2,(x1-x0)/2,Math.abs(b-a)/2,b<a?Math.PI/2:-Math.PI/2,Y0+y0,{rise,up});
  {
    pad(-1.7,5.5,3.4,8.05,.82);pad(-6,-5.5,6,5.5,F1);pad(-4.9,5.4,-2.1,6.4,F1);pad(-.6,-7,1.1,-5.4,.82);
    for(const y of [F2,F3])for(const r of [[-6,-5.5,-1.8,5.5],[-.7,-5.5,6,5.5],[-1.85,-5.5,-.65,-2.1],[-1.85,2.8,-.65,5.5]])pad(...r,y,{up:1});
    for(const y of P.floors)for(const a of [.25,.55,.785,1.02,1.32])pad(TX-TR*Math.sin(a),TZ-TR*Math.cos(a),TX+TR*Math.sin(a),TZ+TR*Math.cos(a),y,{up:y>F1?1:0});
    flight(-1.8,-.6,2.95,-2.15,F1,F2-F1,1);flight(-1.8,-.6,2.95,-2.15,F2,F3-F2,1);flight(-1.5,.9,9.5,8,0,.82);flight(-.6,1.1,-8.3,-6.9,0,.82);
    pad(-1.3,9.3,.7,13.6,.035);pad(-.6,-10,1.1,-8.1,.035);for(const b of [[-2.1,9.8,-1.4,12.4],[.8,9.8,1.5,12.4],[-6.4,7.8,-2.2,8.4]])pad(...b,.05);
    for(const s of P.solids){let q;const base=s[0]==='b'?s[5]:s[5],top=s[6],fl=base<F2-.4?(base<F1-.2?0:F1):base<F3-.4?F2:F3;if(top-fl<.35)continue;
      if(s[0]==='b')rmSolid(X0-(s[3]+s[4])/2,Z0+(s[1]+s[2])/2,0,(s[4]-s[3])/2,(s[2]-s[1])/2,Y0+top);
      else{const ax=X0-s[2],az=Z0+s[1],bx=X0-s[4],bz=Z0+s[3];rmSolid((ax+bx)/2,(az+bz)/2,Math.atan2(bx-ax,bz-az),s[7],Math.hypot(bx-ax,bz-az)/2,Y0+top)}
      q=SOLIDS[SOLIDS.length-1];q.y0=Y0+base;q.y1=Y0+top}
    const room=(x0,z0,x1,z1,y,top)=>{rmRoom(X0-(z0+z1)/2,Z0+(x0+x1)/2,0,(z1-z0)/2,(x1-x0)/2,Y0+y,Y0+top).clad='siding'};
    for(const [x0,y0,z0,x1,y1,z1] of P.rooms)room(x0,z0,x1,z1,y0,y1);
    room(-4.7,5.35,-2.3,6.3,F1,4.2);for(const [y,t] of [[F1,4.2],[F2,7.5],[F3,10.3]])room(TX-1.6,TZ-1.6,TX+1.6,TZ+1.6,y,t);room(-5.2,-5.3,5.2,5.3,F3,10.8);
    fxDecl('Victorian house',VIC_YARD.x,VIC_YARD.z,VIC_YARD.hx,VIC_YARD.hz);
  }
  // ---------- the light ----------
  const [NX,NY,NZ]=P.grid.n,N=NX*NY*NZ,vol=()=>{const t=new T.Data3DTexture(new Uint8Array(N*4),NX,NY,NZ);t.format=T.RGBAFormat;t.minFilter=t.magFilter=T.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;return t};
  const U={uVhM:{value:new T.Matrix4()},uVhC:{value:null},uVhD:{value:null},uVhP:{value:new T.Vector2(1,0)},uVhL:{value:0},uVhS:{value:1},uVhW:typeof wetAllU==='object'?wetAllU:{value:0}};
  const v3=a=>`vec3(${a.map(x=>x.toFixed(3)).join()})`;
  // vhE: light on a surface facing n from the point's colour and lean (a cosine lobe the narrower the more it leans).
  // vhAt: a place of the house in the volumes. vhC: rgb the light ^1/4, a how open to the sky; vhD: rgb the lean, a the
  // porch lamps' light outdoors
  const HOUSE_GLSL=`precision highp sampler3D;uniform sampler3D uVhC,uVhD;uniform mat4 uVhM;uniform vec2 uVhP;uniform float uVhL,uVhS,uVhW,uShade,uVary;varying vec4 vVh;
vec3 vhAt(vec3 p){return clamp(((p-${v3(P.grid.min)})/${P.grid.step.toFixed(3)}+.5)/${v3(P.grid.n)},vec3(.008),vec3(.992));}
vec3 vhE(vec3 e,vec3 r,vec3 n){float m=length(r);vec3 h=m>1e-4?r/m:n;m=min(m,.98);float q=.5+.5*dot(h,n),p=1.+2.*m,a=(1.-m)/(1.+m);return e*(a+(1.-a)*(p+1.)*pow(q,p));}
float vhN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(12.99,78.23)),dot(i+vec2(1,0),vec2(12.99,78.23)),dot(i+vec2(0,1),vec2(12.99,78.23)),dot(i+vec2(1),vec2(12.99,78.23))))*43758.5);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
`;
  const LIGHTS=T.ShaderChunk.lights_fragment_begin.replace('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )','reflectedLight.directDiffuse*=1.-vhI;reflectedLight.directSpecular*=1.-vhI;\n#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )');
  // a material of the house: the game's own standard one with the light above (one shader for nearly all of it: every
  // picture is always there, a blank one where the design has none, and plain parts are drawn as instances of one)
  function house(m,own={},leafy){const u={uShade:{value:own.shade||0},uVary:{value:own.vary||0}};m.userData.noWet=true;
    m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U,u);
      sh.vertexShader='attribute vec4 _vha;varying vec4 vVh;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvVh=_vha;');
      let f=HOUSE_GLSL+sh.fragmentShader;
      f=f.replace('#include <map_fragment>',`vec3 vhW=cameraPosition+(-vViewPosition)*mat3(viewMatrix),vhP=(uVhM*vec4(vhW,1.)).xyz;float vhI=step(.5,vVh.x);
        vec3 vhG=(uVhM*vec4(inverseTransformDirection(normalize(vNormal),viewMatrix),0.)).xyz;${leafy?'':'if(!gl_FrontFacing)vhG=-vhG;'}
        vec3 vhU=vhAt(vhP+vhG*mix(.3,.15,vhI));vec4 vhTC=texture(uVhC,vhU),vhTD=texture(uVhD,vhU);
        float vhO=min(1.,vhTC.a*2.5);{vec3 q=max(abs(vhP-vec3(.5,7.8,.75))-vec3(8.2,7.4,8.4),0.);vhO=mix(vhO,1.,min(1.,(q.x+q.y+q.z)*1.5));}vhO=mix(max(vhO,.2),0.,vhI);
        #include <map_fragment>`)
       .replace('#include <color_fragment>','#include <color_fragment>\nif(uVary>0.)diffuseColor.rgb*=1.+uVary*(vhN(vhP.xy*.8+vhP.zz*1.1)+vhN(vhP.zy*2.3+vhP.xx*2.1)-1.);\nvec3 vhDry=diffuseColor.rgb;')
       .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nfloat vhWet=uVhW*vhO*vhO;roughnessFactor=mix(roughnessFactor*vVh.y,min(roughnessFactor*vVh.y,.3),vhWet*.8);')
       .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=min(1.,metalnessFactor+vVh.z);')
       .replace('#include <lights_fragment_begin>',LIGHTS+'\nreflectedLight.directDiffuse*=mix(1.,uVhS,vhI);reflectedLight.directSpecular*=mix(1.,uVhS,vhI);')
       .replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
        {vec3 hn=(uVhM*vec4(inverseTransformDirection(normal,viewMatrix),0.)).xyz,hr=(uVhM*vec4(inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix),0.)).xyz;
        vec3 e=vhTC.rgb*vhTC.rgb;e*=e*uVhP.x;vec3 r=(vhTD.rgb*255.-128.)/127.;
        irradiance*=vhO;iblIrradiance=mix(iblIrradiance*vhO+vec3(1.,.62,.32)*(vhTD.a*vhTD.a*uVhP.y*uVhL*16.),vhE(e,r,hn)*3.14159,vhI);vec3 mr=vhE(e,r,hr);if(roughnessFactor<.35&&vhI>.5){vec3 q=texture(uVhC,vhAt(vhP+vhG*.1+hr*2.6)).rgb;q*=q;q*=q*uVhP.x;mr=mix(q*1.6,mr,smoothstep(.08,.35,roughnessFactor));}radiance=mix(radiance*vhO,mr,vhI);}`);
      sh.fragmentShader=f};
    m.customProgramCacheKey=()=>'victorian'+(leafy?' leaf':'');if(typeof snPatch==='function'&&!m.transparent)snPatch(m,own.snow??1);
    // (after the snow's own change, snow.js, which puts snow on whatever faces up: none of it stays indoors)
    const f0=m.onBeforeCompile;m.onBeforeCompile=function(sh,r){f0.call(this,sh,r);sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>',`totalEmissiveRadiance*=step(.5,vhO);diffuseColor.rgb=mix(vhDry,diffuseColor.rgb,smoothstep(.45,.8,vhO))*(1.-.3*vhWet);
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=vhDry*vVh.w*(.25+uVhL*5.)+uShade*smoothstep(.32,.6,dot(vhDry,vec3(.3,.6,.1)))*vec3(1.,.66,.34)*uVhL*1.3;`)};return m}
  // the traced light, read once: each source's planes r g b x y z a byte a point, colours as (v/peak)^1/4
  const Q4=new Float32Array(256);for(let i=0;i<256;i++)Q4[i]=(i/255)**4;
  const L={src:{},info:null,ix:null,w:null,want:null,at:-1,A:null,B:null,T:0,lamp:0};
  async function bytes(f){const r=await fetch('models/victorian/'+f);if(!r.ok)throw new Error(f);return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}
  // (a slice at a time: read in one go it held a frame up by a quarter second)
  const rest=()=>new Promise(r=>setTimeout(r,0));
  async function lightLoad(){L.info=await(await fetch('models/victorian/light.json')).json();const d=seasonDay(),se=d>79&&d<266?'summer':'winter',ids=['sky','lamps',...P.suns.filter(s=>s.season===se).map(s=>s.id)];
    L.suns=P.suns.filter(s=>s.season===se);const got=await Promise.all([bytes('light_open.bin.gz'),...ids.map(i=>bytes(`light_${i}.bin.gz`))]);
    ids.forEach((id,i)=>L.src[id]={b:got[i+1],peak:L.info.src.find(s=>s.id===id).peak});L.C=vol();L.D=vol();const o=got[0],c=L.C.image.data,q=L.D.image.data,s=L.src.sky.b,m=L.src.lamps.b,ix=[];
    for(let i=0;i<N;i++){if(i&&i%30000===0)await rest();c[i*4+3]=o[i];q[i*4+3]=o[N+i];q[i*4]=q[i*4+1]=q[i*4+2]=128;if(s[i]||s[N+i]||m[i]||m[N+i])ix.push(i)}
    L.ix=Uint32Array.from(ix);U.uVhC.value=L.C;U.uVhD.value=L.D;U.uVhP.value.y=L.info.lampOut;mixWant();mixStart();while(L.at>=0){mixGo(4);await rest()}}
  // how strong each source is now, as r g b: the sky as the game's hemisphere and sky picture give it, the sun by where
  // it stands between the two nearest it was traced from, the lamps
  const skyC=new T.Color();
  function mixWant(){const w=L.want={},k=6*(TU.vicDay??1),H=hemiL0;skyC.copy(H.color).lerp(H.groundColor,.12).multiplyScalar(H.intensity/Math.PI*1.7*k);w.sky=[skyC.r,skyC.g,skyC.b];
    const a=Math.atan2(LIGHT_DIR.x,LIGHT_DIR.z),S=L.suns,I=sun.intensity*k*ss(-.02,.14,LIGHT_DIR.y);let i=0;while(i<S.length-2&&a<S[i+1].az)i++;const t=clamp((S[i].az-a)/(S[i].az-S[i+1].az),0,1);
    for(const [s,q] of [[S[i],1-t],[S[i+1],t]])if(q*I>1e-3)w[s.id]=[sun.color.r*I*q,sun.color.g*I*q,sun.color.b*I*q];
    const l=L.lamp*3.2*(TU.vicLamp??1);w.lamps=[l,l,l]}
  const far=(a,b)=>{let m=0,d=0;for(const k of new Set([...Object.keys(a),...Object.keys(b)]))for(let i=0;i<3;i++){const p=L.src[k].peak,x=(a[k]?a[k][i]:0)*p,y=(b[k]?b[k][i]:0)*p;m=Math.max(m,x,y);d=Math.max(d,Math.abs(x-y))}return d/(m+1e-5)};
  function mixStart(){L.w=L.want;L.at=0;L.go=Object.entries(L.w).filter(([,c])=>c[0]+c[1]+c[2]>1e-5).map(([k,c])=>{const s=L.src[k];return {b:s.b,r:c[0]*s.peak,g:c[1]*s.peak,u:c[2]*s.peak}});
    L.pk=Math.max(1e-5,L.go.reduce((m,s)=>m+Math.max(s.r,s.g,s.u),0));if(!L.A)L.A=new Uint8Array(L.ix.length*6)}
  // a slice of the points each frame into L.A, then all of it into the volumes at once
  function mixGo(ms){const t0=performance.now(),ix=L.ix,n=ix.length,A=L.A,go=L.go,K=255,ip=1/L.pk,q=Math.sqrt;
    while(L.at<n){const e=Math.min(n,L.at+4000);for(let j=L.at;j<e;j++){const i=ix[j];let r=0,g=0,u=0,x=0,y=0,z=0,w=1e-9;
        for(const s of go){const b=s.b,a=Q4[b[i]]*s.r,c=Q4[b[N+i]]*s.g,d=Q4[b[2*N+i]]*s.u,l=a*.3+c*.6+d*.1;r+=a;g+=c;u+=d;w+=l;x+=l*(b[3*N+i]-128);y+=l*(b[4*N+i]-128);z+=l*(b[5*N+i]-128)}
        const o=j*6;A[o]=Math.min(K,q(q(r*ip))*K+.5);A[o+1]=Math.min(K,q(q(g*ip))*K+.5);A[o+2]=Math.min(K,q(q(u*ip))*K+.5);A[o+3]=x/w+128.5;A[o+4]=y/w+128.5;A[o+5]=z/w+128.5}
      L.at=e;if(performance.now()-t0>ms)return}
    const c=L.C.image.data,d=L.D.image.data;for(let j=0;j<n;j++){const i=ix[j]*4,o=j*6;c[i]=A[o];c[i+1]=A[o+1];c[i+2]=A[o+2];d[i]=A[o+3];d[i+1]=A[o+4];d[i+2]=A[o+5]}
    L.C.needsUpdate=L.D.needsUpdate=true;U.uVhP.value.x=L.pk;L.at=-1}
  // ---------- materials ----------
  const one=(r,g,b)=>{const t=new T.DataTexture(new Uint8Array([r,g,b,255]),1,1);t.needsUpdate=true;return t},W1=one(255,255,255),N1=one(128,128,255),R1=one(255,255,0),R0=one(255,255,255),pics=new Map(),LITE=()=>typeof gfxKey==='string'&&gfxKey==='low';
  const pic=f=>{if(pics.has(f))return pics.get(f);const t=new T.TextureLoader().load(`textures/victorian/${f}`);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.colorSpace=T.NoColorSpace;pics.set(f,t);return t};
  // leaves, petals and the stained glass are painted here
  let sd=99;const rnd=(a=0,b=1)=>{sd=sd*16807%2147483647;return a+(b-a)*sd/2147483647};
  function paint(draw,cut){const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d',{willReadFrequently:true});draw(g,0);
    if(cut){const a=document.createElement('canvas');a.width=a.height=512;const h=a.getContext('2d',{willReadFrequently:true});draw(h,1);const p=g.getImageData(0,0,512,512),q=h.getImageData(0,0,512,512);for(let i=0;i<p.data.length;i+=4)p.data[i+3]=q.data[i];const t=new T.DataTexture(new Uint8Array(p.data.buffer),512,512);t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t}
    const t=new T.CanvasTexture(c);t.colorSpace=T.NoColorSpace;return t}
  const PAINT={
    foliage(g,cut){sd=99;g.fillStyle=cut?'#000':'#7d9a55';g.fillRect(0,0,512,512);for(let i=0;i<46;i++){const a=rnd(0,6.283),r=190*Math.sqrt(rnd()),l=rnd(60,105),k=rnd(.7,1.15);g.save();g.translate(256+Math.cos(a)*r,256+Math.sin(a)*r);g.rotate(rnd(0,6.283));
      g.fillStyle=cut?'#fff':`rgb(${125*k|0},${154*k|0},${82*k|0})`;g.beginPath();g.moveTo(0,0);g.bezierCurveTo(l*.42,-l*.25,l*.3,-l*.75,0,-l);g.bezierCurveTo(-l*.3,-l*.75,-l*.42,-l*.25,0,0);g.fill();
      if(!cut){g.strokeStyle='rgba(205,220,150,.6)';g.lineWidth=2;g.beginPath();g.moveTo(0,0);g.lineTo(0,-l*.95);for(let q=1;q<5;q++)for(const e of [-1,1]){g.moveTo(0,-l*q/6);g.lineTo(e*l*.2,-l*(q/6+.16))}g.stroke()}g.restore()}},
    petal(g,cut){sd=55;g.fillStyle=cut?'#000':'#ddd';g.fillRect(0,0,512,512);for(let r=4;r>0;r--)for(let i=0;i<9;i++){const a=i*.698+r*.35+rnd(-.1,.1),R=60*r;g.save();g.translate(256,256);g.rotate(a);
      if(cut)g.fillStyle='#fff';else{const q=g.createRadialGradient(0,R*.2,5,0,R*.6,R*.6);q.addColorStop(0,'#8d8d8d');q.addColorStop(1,'#fff');g.fillStyle=q}g.beginPath();g.ellipse(0,R*.62,R*.27,R*.4,0,0,7);g.fill();if(!cut){g.strokeStyle='rgba(60,30,30,.25)';g.lineWidth=2;g.stroke()}g.restore()}},
    stained(g){sd=7;const pal=['#a3281d','#c07d1c','#1f5b43','#1f4678','#5a2a66','#e0c489'];g.fillStyle='#e2cf9c';g.fillRect(0,0,512,512);g.strokeStyle='#17140f';g.lineWidth=6;
      for(let i=0;i<8;i++)for(let j=0;j<8;j++)if(i%7===0||j%7===0){g.fillStyle=pal[(i*2+j*3)%5];g.fillRect(i*64,j*64,64,64);g.strokeRect(i*64,j*64,64,64)}
      g.lineWidth=3;for(let i=1;i<7;i++){g.beginPath();for(const [a,b,c,d] of [[64,i*64,i*64,64],[448,i*64,512-i*64,64],[64,512-i*64,i*64,448],[448,512-i*64,512-i*64,448]]){g.moveTo(a,b);g.lineTo(c,d)}g.stroke()}
      g.lineWidth=6;for(let r=2;r>0;r--)for(let p=0;p<8;p++){const R=76*r;g.fillStyle=pal[p%2+(r===1?3:0)];g.save();g.translate(256,256);g.rotate(p*.7854+(r===1?.39:0));g.beginPath();g.moveTo(0,0);g.bezierCurveTo(R*.5,R*.4,R*.3,R*.85,0,R);g.bezierCurveTo(-R*.3,R*.85,-R*.5,R*.4,0,0);g.fill();g.stroke();g.restore()}
      g.fillStyle=pal[1];g.beginPath();g.arc(256,256,24,0,7);g.fill();g.stroke();for(let i=0;i<60;i++){g.fillStyle=`rgba(${rnd()<.5?'255,255,255':'0,0,0'},${rnd(0,.05)})`;g.beginPath();g.ellipse(rnd(0,512),rnd(0,512),rnd(4,26),rnd(2,9),rnd(0,3),0,7);g.fill()}}};
  const mats={};
  // a looking-glass: a picture of its room taken from in front of it (textures/victorian/mirrors.jpg, all round, a strip a
  // glass), looked up where the view's reflection meets the room's walls, as bright as the room's middle is now (uB: what
  // it was when the picture was taken)
  const MB=[.307,.269,.289,.285];
  function mirror(){const M=P.mirrors,n=M.length,box=i=>M[i].room||[-6,F1,-5.5,6,4.2,5.5];return new T.ShaderMaterial({uniforms:{...U,uT:{value:pic('mirrors.jpg')},uA:{value:M.map((m,i)=>new T.Vector3(...box(i)))},uZ:{value:M.map((m,i)=>new T.Vector3(...box(i).slice(3)))},uE:{value:M.map(m=>new T.Vector3(...m.at.map((v,e)=>v+m.n[e]*.5)))},uB:{value:MB.slice(0,n)}},
    vertexShader:`uniform mat4 uVhM;varying vec3 vP,vN;varying float vI;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vP=(uVhM*w).xyz;vN=mat3(uVhM)*mat3(modelMatrix)*mat3(instanceMatrix)*normal;vI=uv.x;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`precision highp sampler3D;uniform sampler3D uVhC;uniform vec2 uVhP;uniform mat4 uVhM;uniform sampler2D uT;uniform vec3 uA[${n}],uZ[${n}],uE[${n}];uniform float uB[${n}];varying vec3 vP,vN;varying float vI;
      void main(){int i=int(vI+.5);vec3 a=uA[i],z=uZ[i],e=uE[i],c=(uVhM*vec4(cameraPosition,1.)).xyz,r=reflect(normalize(vP-c),normalize(vN)),t=max((a-vP)/r,(z-vP)/r);vec3 h=vP+r*min(t.x,min(t.y,t.z)),d=normalize(h-e);
      vec2 u=vec2(atan(d.x,d.z)/6.2831853+.5,1.-(float(i)+clamp(acos(clamp(d.y,-1.,1.))/3.14159265,.004,.996))/float(${n}));vec3 q=textureGrad(uT,u,dFdx(vP.xy+vP.zz)*vec2(.03,.01),dFdy(vP.xy+vP.zz)*vec2(.03,.01)).rgb;q=pow(q,vec3(2.2))*4.;
      vec3 l=texture(uVhC,((a+z)*.5-vec3(${P.grid.min.map(x=>x.toFixed(3)).join()}))/${(P.grid.step).toFixed(3)}/vec3(${P.grid.n.map(x=>x.toFixed(1)).join()})).rgb;l*=l;l*=l*uVhP.x;
      gl_FragColor=vec4(q*min(3.,dot(l,vec3(.3,.6,.1))/uB[i])*vec3(.92,.95,.94),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`})}
  function mat(id){if(mats[id])return mats[id];if(id==='mirror')return mats[id]=mirror();const d=P.mats[id]||{},c=new T.Color(...(d.c||[1,1,1])),lite=LITE();
    if(id==='glow')return mats[id]=new T.MeshBasicMaterial({color:0x222222,transparent:true,opacity:1,vertexColors:true});
    if(id==='stained')return mats[id]=new T.MeshBasicMaterial({map:paint(PAINT.stained),vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.96});
    if(id==='glass')return mats[id]=house(new T.MeshStandardMaterial({color:0x000000,vertexColors:true,transparent:true,opacity:.16,roughness:.03,metalness:0,envMap:skyEnv,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}));
    if(d.cut)return mats[id]=house(new T.MeshStandardMaterial({color:c,vertexColors:true,map:PAINT[d.cut]?paint(PAINT[d.cut],1):pic(d.cut+'.webp'),alphaTest:.45,roughness:d.rough??.8,metalness:0,envMap:skyEnv,side:T.DoubleSide}),{snow:.5},1);
    const rm=d.r?pic(d.r+'_r.jpg'):R1;
    return mats[id]=house(new T.MeshStandardMaterial({color:c,vertexColors:true,map:d.d?pic(d.d+'_d.jpg'):W1,normalMap:!lite&&d.n?pic(d.n+'_n.jpg'):N1,normalScale:new T.Vector2(d.k||1,d.k||1),roughnessMap:rm,metalnessMap:rm,roughness:d.rough??1,metalness:d.scan?(d.r?d.metal:0):0,envMap:skyEnv,side:T.DoubleSide}),{shade:d.shade,vary:d.vary})}
  // ---------- drawing it ----------
  const part={},ID=new T.Matrix4();for(const k of ['out','f0','f1','f2','t0','t1','t2','tout','leaves']){part[k]=new T.Group();part[k].name='Victorian '+k}
  // (every mesh is a set of instances, one or many, so building and furniture take the same shader)
  function inst(g,id,list,shadow){const m=new T.InstancedMesh(g,mat(id),list.length);list.forEach((x,i)=>m.setMatrixAt(i,x));m.receiveShadow=id!=='glass';m.castShadow=!!shadow;m.name='vic_'+id;
    if(id==='glass')m.renderOrder=2;if(id==='glow'||id==='stained')m.renderOrder=1;return m}
  const put=(par,m)=>{par.add(m);m.updateMatrix();m.matrixAutoUpdate=false};
  const gltf=f=>new Promise((ok,no)=>mdlLoaderReady(()=>new T.GLTFLoader().load('models/victorian/'+f,ok,undefined,no)));
  // a file's meshes: [part's name, its materials' name, geometry with the file's own scaling put in]
  // (the loader makes a group of a mesh with several materials, and packed positions carry a scale on the mesh)
  function meshes(gl){const out=[];gl.scene.updateMatrixWorld(true);gl.scene.traverse(o=>{if(!o.isMesh)return;let p=o;while(p.parent&&p.parent!==gl.scene)p=p.parent;const as=gl.parser.associations.get(o),n=gl.parser.json.meshes[as.meshes].name;out.push([n,o.material.name,o.geometry,o.matrixWorld.clone()])});return out}
  const doors=[];
  async function buildHouse(){const gl=await gltf('house.glb'),leaf={};
    for(const [n,id,g,M] of meshes(gl)){
      if(n==='cast'){const m=new T.Mesh(g,new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:T.DoubleSide}));m.material.shadowSide=T.DoubleSide;m.matrix.copy(M);m.matrixAutoUpdate=false;m.castShadow=true;m.name='vic_cast';m.layers.enable(RAIN_LAYER);S.cast=m;part.out.add(m);continue}
      if(n.startsWith('leaf_')){(leaf[n.slice(5)]||=[]).push([id,g,M]);continue}
      const m=inst(g,id,[M]);put(part[n],m);if(id==='glow'){S.glow=m}}
    for(const d of P.doors){const h=new T.Group();h.position.set(d.x,d.y,d.z);h.rotation.y=d.yaw;for(const [id,g,M] of leaf[d.leaf])put(h,inst(g,id,[M]));part.leaves.add(h);doors.push({...d,h,a:0})}}
  async function buildThings(){const gl=await gltf('things.glb');for(const [n,id,g,M] of meshes(gl)){const k=g.attributes.position.count;
      g.setAttribute('_vha',new T.BufferAttribute(new Uint8Array(k*4),4,true));g.setAttribute('color',new T.BufferAttribute(new Uint8Array(k*3).fill(255),3,true));
      const by=P.things[n]||{};for(const f in by){const h=f==='out'?g.clone():g,a=h.attributes._vha.array;if(f==='out')h.setAttribute('_vha',new T.BufferAttribute(new Uint8Array(k*4),4,true));const b=h.attributes._vha.array;for(let i=0;i<k;i++){b[i*4]=f==='out'?0:255;b[i*4+1]=255}
        put(part[f==='out'?'tout':'t'+f[1]],inst(h,id,by[f].map(x=>new T.Matrix4().fromArray(x).multiply(M))))}}
    for(const [x,y,z] of P.flames){const g=cedarArt.fire(.6);g.scale.set(1.15,.62,1);g.position.set(x,y-.02,z);part['t'+(y<4.3?0:1)].add(g)}}
  // ---------- coming in, a step at a time (as cedar.js: made ready out of sight, drawn once unseen, then shown) ----------
  const S={step:0,busy:false,ahead:null,glow:null,cast:null,err:0,in:new Set()};// (in: the groups made ready so far)
  function bring(groups,done){for(const g of groups)g.visible=true;const hold=new T.Group();hold.name='Victorian house';for(const g of groups)hold.add(g);const t0=performance.now();
    root.updateMatrixWorld(true);hold.matrix.copy(root.matrixWorld);hold.matrixAutoUpdate=false;hold.updateMatrixWorld(true);
    const look=R=>{if(warmPend(hold)===2&&performance.now()-t0<60000)return setTimeout(look,250,R);
      // (behind the loading cover the near world's step draws it, unless that is under way already)
      if(!loadLate()){for(const g of groups){g.visible=false;root.add(g)}return done()}
      const all=[];for(const g of groups){g.visible=false;root.add(g);g.traverse(o=>{if(o.isMesh)all.push([g,o])})}S.ahead={all,done,R}};
    warmSlow(hold,'Victorian house',()=>away()<100,true).then(look,()=>look())}
  // (each part is drawn once in a 16 by 16 corner of the picture, one new shader at a time (aheadStep, main.js): what counts is that the card has seen it)
  function drawAhead(){const A=S.ahead,rt=typeof postRT!=='undefined'&&postRT,box=renderer.getScissor(new T.Vector4()),was=renderer.getScissorTest(),rb=rt&&rt.scissor.clone(),rw=rt&&rt.scissorTest;
    renderer.setScissor(0,0,16,16);renderer.setScissorTest(true);if(rt){rt.scissor.set(0,0,16,16);rt.scissorTest=true}
    let end;A.now=away()<130;
    try{end=aheadStep(A,q=>{q[0].visible=true;try{warmNearOne(q[1])}catch(e){}q[0].visible=false},q=>q[1])}
    finally{renderer.setScissor(box);renderer.setScissorTest(was);if(rt){rt.scissor.copy(rb);rt.scissorTest=rw}}
    if(end){S.ahead=null;pfMark('Victorian house drawn unseen',A.t,aheadSay(A));A.done()}}
  // (its pictures too, 20 s at most: what came in after it was shown would turn up a piece at a time)
  const picsIn=async()=>{const t0=performance.now();while(performance.now()-t0<20000&&[...pics.values()].some(t=>!t.image||!(t.image.width||t.image.length)))await new Promise(r=>setTimeout(r,100))};
  function load(d){if(S.busy||S.err>2)return;const run=async(f,next)=>{S.busy=true;const t0=performance.now();try{await f();S.step=next;pfMark(next===1?'Victorian house in':'Victorian house furnished',t0,`${Math.round(d/FT)} ft off, ${renderer.info.programs.length} shaders`)}catch(e){S.err++;console.warn('Victorian house:',e);setTimeout(()=>S.busy=false,8000);return}S.busy=false};
    const ready=g=>new Promise(r=>bring(g,r)),mark=async(n,f)=>{const t=performance.now();await f();pfMark('Victorian house '+n+' read',t)};
    if(S.step===0&&d<300)run(async()=>{await mark('light',lightLoad);await mark('walls',buildHouse);await mark('pictures',picsIn);
      // (its outside shows as soon as that is ready: the rooms are only seen from close by, and waiting for them kept the house away 10 to 17 s longer)
      for(const g of [[part.out,part.leaves],[part.f0],[part.f1],[part.f2]]){await ready(g);for(const x of g)S.in.add(x)}},1);
    else if(S.step===1&&d<(LOADP.done?130:200))run(async()=>{await mark('furniture',buildThings);await mark('furniture pictures',picsIn);for(const g of [[part.t0],[part.t1],[part.t2,part.tout]])await ready(g)},2)}
  // ---------- each frame ----------
  const V=new T.Vector3(),W=new T.Vector3(),inv=new T.Matrix4();let mixT=0;
  // the lamps by the clock: lit from dusk, most put out for the night, a low light by day
  function lampWant(){const h=townHour(),dark=1-ss(-3,7,dn.el);return dark*(h>5.4&&h<23.4?1:.3)+(1-dark)*.4}
  // the first time a floor is shown its parts come in a few a frame (all together was a 0.17 s frame on the owner's PC),
  // from a little further off than it is seen: until then the window panes are dark. At once indoors and behind the
  // loading cover
  const NEW=new Map(),FEW=5;
  function show(k,d,near,now){const g=part[k];if(NEW.get(g)===0){g.visible=now||d<near;return}
    if(!now&&d>=near+10){g.visible=false;return}
    let q=NEW.get(g);if(!q){q=[];g.traverse(o=>{if(o.isMesh&&o.visible)q.push(o)});for(const o of q)o.visible=false;NEW.set(g,q)}
    g.visible=true;for(let i=now||!LOADP.done?q.length:FEW-NEW.n;i>0&&q.length;i--){q.pop().visible=true;NEW.n++}if(!q.length)NEW.set(g,0)}
  function shown(){NEW.n=0;const c=V,dx=Math.max(0,Math.abs(c.x-.5)-7),dz=Math.max(0,Math.abs(c.z-.5)-7),d=Math.hypot(dx,dz,Math.max(0,c.y-12)),near=(LITE()?14:34)*(TU.vicRooms??1),fl=c.y<4.1?0:c.y<7.4?1:2,inn=d<.01&&Math.abs(c.x)<8;
    for(let i=0;i<3;i++){const n=inn?(Math.abs(i-fl)<2?1:-99):near*(i===2?.7:1);if(S.in.has(part['f'+i]))show('f'+i,d,n,inn&&n>0);if(S.step>1)show('t'+i,d,n,inn&&n>0);else part['t'+i].visible=false}
    part.tout.visible=S.step>1&&d<90;part.leaves.visible=d<120;
    // from further off a window is a dark pane by day and a lit one at night
    if(S.glow){const k=S.step<1?1:ss(near*.72,near*.98,d),m=S.glow.material,l=Math.min(1,L.lamp*1.05);S.glow.visible=!inn&&k>.01;m.opacity=k;const n=l>.4?(l-.3):0,a=Math.min(1,(hemiL0.intensity/Math.PI)*.35);m.color.setRGB(.1*a+n*1,.11*a+n*.68,.13*a+n*.34)}
    if(mats.stained){const a=Math.min(1,hemiL0.intensity/Math.PI*2.1+(inn?.12:L.lamp*.8));mats.stained.color.setScalar(Math.sqrt(a))}
    U.uVhS.value=renderer.shadowMap.enabled&&sun.castShadow&&d<32?1:0}
  function doorTick(dt){const foot=ctxFoot();W.set(wk.x,wk.y,wk.z).applyMatrix4(inv);for(const d of doors){const mx=d.x+Math.cos(d.yaw)*d.w/2,mz=d.z-Math.sin(d.yaw)*d.w/2,r=Math.hypot(W.x-mx,W.z-mz),on=foot&&r<(d.a>.5?2.1:1.75)&&Math.abs(W.y-d.y)<1.6?1:0;
      if(on&&!d.on)creak(d);d.on=on;if(d.a!==on){d.a=on>d.a?Math.min(1,d.a+dt*2.4):Math.max(0,d.a-dt*1.3);const e=d.a*d.a*(3-2*d.a);d.h.rotation.y=d.yaw+d.dir*e*1.72}}}
  function creak(d){if(!snd?.ready||!snd.amb||!snd.noise||!actx||actx.state!=='running')return;V.set(d.x,0,d.z).applyMatrix4(root.matrixWorld);const {out,t}=plsIceOut(V.x,V.z,.4);plsNoise(out,t,'bandpass',420,300,6,.35,.16);plsNoise(out,t,'lowpass',160,90,1,.12,.5)}
  let tune=0;
  function piano(){if(!snd?.ready||!snd.amb||!actx||actx.state!=='running')return;const hz=m=>440*2**((m-69)/12),q=[[[48,60,64,67],[76,74,72]],[[45,57,60,64],[72,71,69]],[[41,57,60,65],[69,72,77]],[[43,55,59,65],[74,71,67]]][tune++%4],p=P.uses.find(u=>u.kind==='piano');
    V.set(p.x,p.y,p.z).applyMatrix4(root.matrixWorld);const {out,t}=plsIceOut(V.x,V.z,.8);
    const note=(f,at,len,v)=>{const o=actx.createOscillator(),g=sndGain(0,out);o.frequency.value=f;o.connect(g);g.gain.setValueAtTime(0,t+at);g.gain.linearRampToValueAtTime(v,t+at+.008);g.gain.exponentialRampToValueAtTime(.0008,t+at+len);o.start(t+at);o.stop(t+at+len+.05)};
    q[0].forEach((m,i)=>[1,2,3].forEach(h=>note(hz(m)*h,i?.28+i%2*.28:0,1.6/h,.09/h/h)));q[1].forEach((m,i)=>[1,2,3].forEach(h=>note(hz(m)*h,i*.28,1.4/h,.15/h/h)))}
  function use(){if(S.step<2||!vicYard(wk.x,wk.z))return null;W.set(wk.x,wk.y,wk.z).applyMatrix4(inv);const p=P.uses.find(u=>u.kind==='piano'&&Math.hypot(W.x-u.x,W.z-u.z)<1.5&&W.y>F1-.5&&W.y<F2-1);return p?{lbl:say('vicPiano'),run:piano}:null}
  // (opening the game close by, where you left off: it is made behind the loading cover, which waits for it, start.js
  // loadStep, 15 s at most. NIGH is its yard and the street before it: the marina, where a first visit starts, is 82 m off, and
  // from there or anywhere else loading never touches it)
  const NIGH=55;
  const away=()=>{const c=camera.position,f=p=>Math.hypot(p.x-VIC_YARD.x,p.z-VIC_YARD.z);return LOADP.done?f(c):Math.min(f(c),wk.inside?1e9:f(wk))};
  // (v671: and from anywhere within 300 m, not on a phone, where the start at the marina is: made in play, its first drawing froze the
  // owner's PC up to 5.5 s, a rest before it or not, v668 rows 1028 and 1030. main.js loadMade waits for it, a little)
  const making=()=>{const d=away();return !LOADP.done&&d<300&&S.err<3&&S.step<(d<200?2:1)};
  function wait(){return S.step<2&&S.err<3&&!document.hidden&&away()<NIGH}
  function tick(dt){const c=camera.position,d=away();if(!LOADP.done&&(d>=(PHONE?NIGH:300)||!LOADP.gameT))return;load(d);// (behind the cover it draws only once the game's own shaders are through, main.js loadHold)
    if(S.ahead){if(!loadHold()&&(LOADP.done||warmFar.done))drawAhead();if(!S.in.size)return}
    if(!S.in.size)return;root.visible=d<420;if(!root.visible)return;
    root.updateMatrixWorld();inv.copy(root.matrixWorld).invert();U.uVhM.value.copy(inv);V.copy(c).applyMatrix4(inv);
    const w=lampWant();L.lamp+=(w-L.lamp)*Math.min(1,dt*1.2);if(Math.abs(w-L.lamp)<.01)L.lamp=w;U.uVhL.value=L.lamp*(TU.vicLamp??1);
    if(L.at>=0)mixGo(2.5);else if((mixT-=dt)<0){mixT=d<60?.5:3;mixWant();if(far(L.want,L.w)>.03)mixStart()}
    if(S.cast)S.cast.castShadow=d<110;for(const k of ['out'])part[k].visible=true;shown();if(d<60){doorTick(dt);cedarArt.FU.uT.value=(cedarArt.FU.uT.value+dt)%600}}
  return {tick,use,wait,making,root,get step(){return S.step},S,L,U,part,doors,mats,
    /** the world place of a point of the house (tests) */at:(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(root.matrixWorld)}})();
