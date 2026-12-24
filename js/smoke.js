// Corley's Island: chimney smoke, breath and steam (idea 93). The air has a temperature now (airTemp, degrees F): the
// season's (the real day of the year, season.js), the hour's (coldest at dawn, warmest mid-afternoon), the day's own
// (rolled from the date, like its wind and frost), colder on a snow day and in rain. From it:
//   Chimneys: the Daylight buildings' chimneys (Town Hall, the family house, Jessica's cottage, the hunting cabin) smoke
//     when it is below about 55 F, thicker the colder, the smoke leaning and drifting with the day's wind (wind.js).
//   Furnace flues: on a cold day each house on the mainland breathes a white plume of vapour from its roof.
//   Kitchens: the café, bakery, diner and the breweries steam from their roofs while they are open, more in the cold.
//   Breath: below about 40 F you and the townsfolk near you breathe out small clouds.
// All puffs are one Points draw with a soft sprite, lit by the day's light (DAY.lum); a phone on Low makes half as many.
// Where they come from is read from the Daylight buildings as they arrive (forgetown.js puts chim and roof on each lot).
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.

const SMK_N=1200,smo={n:0,t:0,src:[],srcT:0,cam:new THREE.Vector3(),breath:new Map(),T:60,tT:0,
  p:new Float32Array(SMK_N*3),v:new Float32Array(SMK_N*3),age:new Float32Array(SMK_N),life:new Float32Array(SMK_N),
  s0:new Float32Array(SMK_N),s1:new Float32Array(SMK_N),a0:new Float32Array(SMK_N),k:new Float32Array(SMK_N),
  sz:new Float32Array(SMK_N),al:new Float32Array(SMK_N),sh:new Float32Array(SMK_N)};
const smkSS=(x,a,b)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
// how far through the day's warmth it is, 0 (coldest, half past five, before dawn) to 1 (warmest, three in the afternoon)
const airDay=h=>{const up=9.5,u=(h-5.5+24)%24;return 0.5-0.5*Math.cos(Math.PI*(u<up?u/up:1-(u-up)/(24-up)))};
// the air's temperature now, degrees F: the season, the time of day, the day's own luck and the weather. While the snow
// lies or the lake is frozen over it stays winter through the afternoon (a snowfield keeps the air over it cold), so
// the icicles, the frozen puddles and people's breath last as long as the snow does
function airTemp(){const d=typeof seasonDay==='function'?seasonDay():340,h=typeof townHour==='function'?townHour():12,
    no=typeof isleCal==='function'?isleCal().no:d,w=airDay(h),pack=typeof snowPack==='function'?smkSS(snowPack(),0.05,0.35):0,ice=typeof lkSheetDay==='function'?lkSheetDay():0;
  let T=55-26*Math.cos(2*Math.PI*(d-20)/365)+18*(w-0.5)+(isleR(no,21)-0.5)*14;
  if(typeof seasonColdDay==='function'&&seasonColdDay(d,no).snow)T=Math.min(T,30+5*w);
  T=Math.min(T,T+(36-T)*ice,T+(24+5*w-T)*pack);
  if(typeof weather==='object')T-=5*(weather.r||0);
  return T+(TU.airTemp||0)}
// a soft, lumpy puff
const smkTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),im=g.createImageData(64,64);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){const dx=(x-31.5)/32,dy=(y-31.5)/32,r=Math.hypot(dx,dy),n=0.75+0.25*Math.sin(x*0.55+Math.sin(y*0.4)*2)*Math.sin(y*0.5+Math.cos(x*0.3)*2);
    const a=Math.max(0,1-r)**1.6*n,i=(y*64+x)*4;im.data[i]=im.data[i+1]=im.data[i+2]=255;im.data[i+3]=Math.round(255*Math.min(1,a))}
  g.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);return t})();
// (item 229) uTint: the low sun's colour on the smoke at sunset and sunrise; uLamp: the street's lamps warming the
// puffs that hang within a few metres of the ground at night (x: strength, y: the ground's height by the camera)
const smkU={map:{value:smkTex},uLum:{value:1},uH:{value:500},uTint:{value:new THREE.Color(1,1,1)},uLamp:{value:new THREE.Vector2(0,0)}};
const smkMat=new THREE.ShaderMaterial({uniforms:smkU,transparent:true,depthWrite:false,
  vertexShader:`attribute float aS,aA,aC;uniform float uH;uniform vec2 uLamp;varying float vA,vC,vL;
    void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);float d=-mv.z;vA=aA*clamp(1.6-d/300.0,0.0,1.0);vC=aC;vL=uLamp.x*(1.0-smoothstep(uLamp.y+3.0,uLamp.y+14.0,position.y));
      // (a breath a step or two from your eyes is thinned out: it hid the face you were looking at)
      if(aS<0.6)vA*=0.6+0.4*smoothstep(1.0,4.0,d);
      gl_PointSize=aA>0.001?min(512.0,aS*uH/max(0.3,d)):0.0;gl_Position=projectionMatrix*mv;
      // (a small puff is drawn as if 15 cm nearer (half a metre showed it through the back of whoever breathed it): cut off where it met someone's coat, a breath left a hard-edged pale patch on it)
      if(aS<0.6){vec4 q=projectionMatrix*vec4(mv.xyz*max(0.2,1.0-0.15/max(0.3,d)),1.0);gl_Position.z=q.z/q.w*gl_Position.w;}}`,
  fragmentShader:`uniform sampler2D map;uniform float uLum;uniform vec3 uTint;varying float vA,vC,vL;
    void main(){float a=texture2D(map,gl_PointCoord).a*vA;if(a<0.004)discard;gl_FragColor=vec4(vec3(vC)*uLum*uTint+vec3(1.0,0.62,0.32)*vL,a);}`});
const smkGeo=new THREE.BufferGeometry();
smkGeo.setAttribute('position',new THREE.BufferAttribute(smo.p,3).setUsage(THREE.DynamicDrawUsage));
smkGeo.setAttribute('aS',new THREE.BufferAttribute(smo.sz,1).setUsage(THREE.DynamicDrawUsage));
smkGeo.setAttribute('aA',new THREE.BufferAttribute(smo.al,1).setUsage(THREE.DynamicDrawUsage));
smkGeo.setAttribute('aC',new THREE.BufferAttribute(smo.sh,1).setUsage(THREE.DynamicDrawUsage));
const smkPts=new THREE.Points(smkGeo,smkMat);smkPts.frustumCulled=false;smkPts.renderOrder=3;smkPts.visible=false;scene.add(smkPts);
// the kinds of puff: [size at birth, size at the end, life s, rise m/s, opacity, shade]
const SMK_K={smoke:[0.5,4.8,14,0.9,0.8,0.62],flue:[0.35,2.4,5,1.1,0.75,0.95],steam:[0.45,2.8,5,1.2,0.65,0.97],breath:[0.05,0.34,1.3,-0.14,0.75,0.97],spray:[0.3,1.8,0.9,0.5,0.45,0.85]};
function smkPuff(kind,x,y,z,vx,vz,k){if(smo.n>=SMK_N*(gfxKey==='low'?0.5:1))return;const K=SMK_K[kind],i=smo.n++,j=Math.random();
  smo.p[i*3]=x;smo.p[i*3+1]=y;smo.p[i*3+2]=z;smo.v[i*3]=vx||0;smo.v[i*3+1]=K[3]*(0.8+0.4*j);smo.v[i*3+2]=vz||0;smo.age[i]=0;smo.life[i]=K[2]*(0.75+0.5*j);
  smo.s0[i]=K[0];smo.s1[i]=K[1]*(0.8+0.4*Math.random());smo.a0[i]=K[4]*(k==null?1:k);smo.k[i]=K[5]+(Math.random()-0.5)*0.06}
// where puffs come from, every 2 s: the buildings within reach of the camera, with how many a second
const SMK_KITCHEN=/brew|caf[eé]|bak|diner|coffee|grill|pizza|kitchen/i;
function smkSources(){const S=[],T=smo.T,cx=smo.cam.x,cz=smo.cam.z,h=typeof townHour==='function'?townHour():12,heat=smkSS(T,58,22);
  if(typeof bf==='undefined'||!bf.lots)return S;
  for(const L of bf.lots){if(!L.roof||Math.abs(L.roof[0])>5e4)continue;const d=Math.hypot(L.roof[0]-cx,L.roof[1]-cz);if(d>420)continue;
    if(L.chim&&L.chim.length){if(heat>0.04)for(const c of L.chim)S.push({k:'smoke',x:c[0],y:c[2]+0.1,z:c[1],r:1+3*heat,a:0.55+0.45*heat,t:0});continue}
    const name=L.name||'';
    if(SMK_KITCHEN.test(name)||/brew/.test(L.id||'')){if(h>6&&h<22)S.push({k:'steam',x:L.roof[0],y:L.roof[2]+0.3,z:L.roof[1],r:0.5+0.9*heat,a:0.25+0.75*smkSS(T,70,30),t:0});continue}
    // (157) wood stoves: about half the houses burn wood on a cold morning and evening, a grey smoke that drifts
    // further than the furnace's white vapour (hashed by the house, so it is the same houses each day)
    if(L.area==='homes'&&T<52){const hs=Math.sin(L.roof[0]*12.9898+L.roof[1]*78.233)*43758.5453,hh=hs-Math.floor(hs),eve=Math.max(smkSS(h,15.5,18)*(1-smkSS(h,23,24)),smkSS(h,5.5,6.5)*(1-smkSS(h,9,11)));
      if(hh<0.5&&eve>0.05){S.push({k:'smoke',x:L.roof[0]+0.4,y:L.roof[2]+0.5,z:L.roof[1],r:(0.5+1.6*heat)*eve,a:(0.35+0.45*heat)*Math.max(0.5,eve),t:Math.random()});continue}}
    if(L.area==='homes'&&T<45)S.push({k:'flue',x:L.roof[0],y:L.roof[2]+0.25,z:L.roof[1],r:0.6+0.8*heat*(h<9||h>17?1.4:1),a:smkSS(T,45,20),t:Math.random()})}
  return S}
// how high someone's mouth is: their own height's (a child's breath hung over their head)
function smkMouth(p){const c=tf.chars&&tf.chars[p.ci],h=c&&c.folk&&c.folk.h;return h?h*0.905:1.55}
// every frame (main.js): the air's temperature now and then, new puffs, and every puff moved on
function smkTick(dt){if(typeof bench==='object'&&bench.on)return;
  if((smo.tT-=dt)<=0){smo.tT=5;smo.T=airTemp()}
  smo.cam.copy(camera.position);
  if((smo.srcT-=dt)<=0){smo.srcT=2;smo.src=smkSources()}
  const W=typeof DWIND==='object'?DWIND:{x:0,z:0,s:0},ws=Math.min(9,W.s||0),wx=W.x*ws,wz=W.z*ws;
  // emit
  for(const s of smo.src){s.t-=dt*s.r;while(s.t<=0){s.t+=1;const j=()=>(Math.random()-0.5)*0.3;smkPuff(s.k,s.x+j(),s.y,s.z+j(),wx*0.3,wz*0.3,s.a)}}
  // breath: you and the nearest townsfolk, below about 40 F
  const cold=smkSS(smo.T,42,25);
  if(cold>0.02){const B=smo.breath,now=performance.now()/1000,who=[];
    if(typeof mode!=='undefined'&&mode==='walk'&&!wk.inside&&!wk.swim&&!ply.on)who.push(['me',wk.x,wk.y+plyEye()-0.2,wk.z,wk.yaw,wk.spd||0]);// (your mouth at your own height, look.js; none while the creator is up)
    if(typeof tf==='object'&&tf.people){const near=[];for(const p of tf.people){if(p.inside||p.hid)continue;const d=(p.x-smo.cam.x)**2+(p.z-smo.cam.z)**2;if(d<400)near.push([d,p])}
      near.sort((a,b)=>a[0]-b[0]);for(const [,p] of near.slice(0,8))who.push([p,p.x,(p.y||0)+smkMouth(p)*(p.sc||1),p.z,p.yaw||0,p.spd||0])}
    for(const [id,x,y,z,yaw,spd] of who){let b=B.get(id);if(!b){b={t:now+Math.random()*3};B.set(id,b)}
      if(now>=b.t){b.t=now+(spd>2?1.6:3.4)*(0.85+Math.random()*0.3);const fx=Math.sin(yaw),fz=Math.cos(yaw);
        // (not indoors: a heated taproom showed everyone's breath, interiors.js rmRoomAt; a roof deck is outdoors)
        if(typeof rmRoomAt==='function'&&rmRoomAt(x,z,y-1.25))continue;
        // (out and a little down, as from a mouth and nose, and carried along by whoever is walking: rising straight up, or
        // left hanging for them to walk into, it hid the face of anyone coming toward you; it comes in slowly, smkTick's
        // alpha below, so there is no white dot at the lips)
        const go=Math.min(spd,4)*0.9,k0=cold*(id==='me'&&Math.hypot(x-smo.cam.x,z-smo.cam.z)<1?0.15:1);// (your own, through your own eyes, only a hint)
        for(let k=0;k<3;k++)smkPuff('breath',x+fx*0.16,y-0.03,z+fz*0.16,fx*(0.35+0.15*k+go),fz*(0.35+0.15*k+go),k0)}}
    if(B.size>60)B.clear()}
  // move, grow, fade; dead ones swapped out
  for(let i=0;i<smo.n;i++){smo.age[i]+=dt;const t=smo.age[i]/smo.life[i];
    if(t>=1){const l=--smo.n;if(i!==l){for(const A of [smo.p,smo.v])for(let c=0;c<3;c++)A[i*3+c]=A[l*3+c];
        for(const A of [smo.age,smo.life,smo.s0,smo.s1,smo.a0,smo.k])A[i]=A[l]}i--;continue}
    // (the wind takes a breath slowly: at the rate it takes smoke, anyone facing it had theirs blown back through their head)
    const br=smo.s0[i]<0.1,e=Math.min(1,dt*(br?0.15:0.7));smo.v[i*3]+=(wx-smo.v[i*3])*e;smo.v[i*3+2]+=(wz-smo.v[i*3+2])*e;smo.v[i*3+1]*=1-Math.min(1,dt*0.25);
    for(let c=0;c<3;c++)smo.p[i*3+c]+=smo.v[i*3+c]*dt;
    smo.sz[i]=smo.s0[i]+(smo.s1[i]-smo.s0[i])*Math.sqrt(t);smo.al[i]=smo.a0[i]*Math.min(1,t*(br?4:8))*Math.pow(1-t,1.2);smo.sh[i]=smo.k[i]}
  smkPts.visible=smo.n>0;if(!smo.n)return;
  smkGeo.setDrawRange(0,smo.n);for(const k of ['position','aS','aA','aC']){const a=smkGeo.attributes[k];a.needsUpdate=true;a.clearUpdateRanges&&a.clearUpdateRanges();a.addUpdateRange&&a.addUpdateRange(0,smo.n*a.itemSize)}
  smkU.uLum.value=typeof DAY==='object'?0.08+0.92*DAY.lum:1;
  if(typeof dn==='object'&&typeof dnSunC==='object'){const h=dn.el,k=(TU.smkGlow??1)*smkSS(h,-4,1)*(1-smkSS(h,6,16));smkU.uTint.value.setRGB(1,1,1).lerp(dnSunC,Math.min(1,0.7*k)).multiplyScalar(1+0.35*k);
    smkU.uLamp.value.set(0.16*(TU.smkGlow??1)*(1-dayKU.value)*(TU.lampLight??1),surfAt(camera.position.x,camera.position.z))}
smkU.uH.value=renderer.domElement.height*0.5*camera.projectionMatrix.elements[5]}
