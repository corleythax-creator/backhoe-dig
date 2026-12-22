// Corley's Island: what Cedar Creek is made of (cedar.js puts it together), shared by the game and the quick start
// (cedar.html): photo-scanned log, stone, shingle and floor pictures, cloth painted here, the kit that joins parts by
// material keeping their round edges smooth, log walls, and the firelight.
//   Light: a real lamp added to the game would mean every material in the world being built again for one light more
//     (gfx.js ltOne), so the hearth, the campfire and the lanterns light Cedar Creek's own materials from a small patch
//     (lit, uCl): six lights, each either indoors or out, so the hearth never shines through the logs. Indoors the
//     sky's light is held back too. The snow outside takes the fire's glow from soft pools laid on it (cedar.js).
//   Fire: three flames, each a card that stands upright and turns to you, drawn by a small noise shader (FIRE_FS), over a
//     bed of coals by the same one.
// Nothing is loaded or painted until cedar.js builds the place. Everything shown is in the makers' own colours: the game
// turns colours linear in its shaders (core.js), so its pictures are read as they are (COL below); the quick start uses
// three.js's own way. Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const cedarArt=(()=>{
  const T=THREE,QUICK=typeof beginRetreat==='function',COL=QUICK?T.SRGBColorSpace:T.NoColorSpace;
  // ---------- light ----------
  // xyz where, w how strong now; colour, and 1 when it is inside the cabin
  const N=6,U={uCl:{value:Array.from({length:N},()=>new T.Vector4(0,-99,0,0))},uCc:{value:Array.from({length:N},()=>new T.Vector4(1,.6,.3,0))}};
  const INSIDE='step(113.05,cp.x)*step(cp.x,118.95)*step(787.86,cp.z)*step(cp.z,793.12)*step(3.1,cp.y)*step(cp.y,7.56-.508*abs(cp.x-116.))';
  // under the roof, porch and all: snow lies on none of it (put back to what it was before snow.js covered it)
  const COVER='step(abs(cv.x-116.),3.3)*step(785.1,cv.z)*step(cv.z,793.9)*step(3.02,cv.y)*step(cv.y,7.5-.508*abs(cv.x-116.))';
  const LIT=`{vec3 cq=cameraPosition+(-vViewPosition)*mat3(viewMatrix),cn=inverseTransformDirection(normal,viewMatrix),cp=cq+cn*.07,cs=vec3(0.);
    float ci=${INSIDE};
    for(int i=0;i<${N};i++){vec3 L=uCl[i].xyz-cq;float d2=dot(L,L);
      cs+=uCc[i].rgb*(uCl[i].w*max(0.,dot(cn,L)/sqrt(d2)*.74+.26)/(1.+1.1*d2)*(1.-smoothstep(20.,110.,d2))*(uCc[i].w>.5?ci:1.-ci));}
    reflectedLight.indirectDiffuse*=1.-${QUICK?'.25':'.45'}*ci;reflectedLight.indirectSpecular*=1.-.8*ci;
    reflectedLight.directDiffuse+=diffuseColor.rgb*cs*${QUICK?'1.2':'2.3'};}
`;
  function lit(m){const old=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.onBeforeCompile=function(sh,r){if(old)old.call(this,sh,r);Object.assign(sh.uniforms,U);
      sh.fragmentShader=`uniform vec4 uCl[${N}];uniform vec4 uCc[${N}];\n`+sh.fragmentShader
        .replace('#include <color_fragment>','#include <color_fragment>\nvec3 cdDry=diffuseColor.rgb;')
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\n{vec3 cv=cameraPosition+(-vViewPosition)*mat3(viewMatrix);diffuseColor.rgb=mix(diffuseColor.rgb,cdDry,${COVER});}`)
        .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+LIT)};
    m.customProgramCacheKey=()=>key+'|cedar';return m}
  // ---------- materials ----------
  const texs=new Map();
  function pic(name,colour=true){if(texs.has(name))return texs.get(name);
    const t=new T.TextureLoader().load('textures/'+name+'.jpg');t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.colorSpace=colour?COL:T.NoColorSpace;texs.set(name,t);return t}
  // As few shaders as can be, since each is a wait before a first picture and counts against the game's load guard: a
  // plain colour is a white picture tinted, what has no scanned relief draws both sides, and snow.js's patch is on all
  // of it (at 0 where none lies). The quick start has no relief at all, so there it is one shader
  const blank=(()=>{const t=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);t.colorSpace=COL;t.needsUpdate=true;return t})();
  // tile: metres a picture covers; snow: how much the day's snow lies on it (the game's snow.js)
  function mat(color,o={}){const {tile=1.2,snow=0,rough=.9,metal=0,plain,...rest}=o,m=shopStd(color,metal,rough,rest.normalMap?rest:{map:blank,...rest,side:T.DoubleSide});
    // (see-through and two-sided: drawn once, not back then front)
    if(rest.transparent)m.forceSinglePass=true;
    m.userData.tile=tile;if(!plain)lit(m);if(!plain&&typeof snPatch==='function')snPatch(m,snow);return m}
  const relief=(name,n=1)=>QUICK?{}:{normalMap:pic(name+'_n',false),roughnessMap:pic(name+'_r',false),normalScale:new T.Vector2(n,n)};
  const photo=(name,tile,o={})=>{const {tint=0xffffff,n=1,...rest}=o;return mat(tint,{map:pic(name),...relief(name,n),rough:QUICK?.9:1,tile,...rest})};
  // cloth and small things, painted: draw(g, size) on a square canvas
  function paint(size,draw,o={}){const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);
    const t=new T.CanvasTexture(c);t.colorSpace=COL;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return mat(0xffffff,{map:t,rough:.96,...o})}
  let sd=4711;const rnd=()=>((sd=sd*16807%2147483647)/2147483647);
  // threads over a painted cloth: fine crossing lines, light and dark
  function weave(g,S,step=3){for(let i=0;i<S;i+=step){g.fillStyle=`rgba(0,0,0,${.05+.1*rnd()})`;g.fillRect(i,0,1,S);g.fillStyle=`rgba(255,240,215,${.03+.08*rnd()})`;g.fillRect(0,i,S,1)}}
  // a patchwork quilt: nine-patch and pinwheel blocks in barn red, pine and cream, each quilted
  function quilt(g,S){const n=4,w=S/n,C=['#7c2a22','#2f4a38','#c9b48c','#96502f','#3d5164','#d8c8a4'];
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=i*w,y=j*w;g.fillStyle=(i+j)%2?'#d9caa8':'#cdbb94';g.fillRect(x,y,w,w);
      if((i+j)%2){const a=C[(i*2+j)%2?0:3];for(let q=0;q<4;q++){g.save();g.translate(x+w/2,y+w/2);g.rotate(q*Math.PI/2);g.fillStyle=q%2?a:C[1];g.beginPath();g.moveTo(0,0);g.lineTo(0,-w*.42);g.lineTo(w*.42,-w*.42);g.fill();g.restore()}}
      else for(let k=0;k<9;k++){if(k%2)continue;g.fillStyle=C[(k+i*3+j)%5];g.fillRect(x+w*(.08+.28*(k%3)),y+w*(.08+.28*Math.floor(k/3)),w*.28,w*.28)}
      g.strokeStyle='rgba(60,40,25,.35)';g.lineWidth=1.5;g.strokeRect(x+1,y+1,w-2,w-2);
      g.setLineDash([4,4]);g.strokeStyle='rgba(255,250,235,.5)';g.lineWidth=1;for(const f of [.2,.4,.6,.8]){g.beginPath();g.moveTo(x+w*f,y);g.lineTo(x+w*f,y+w);g.moveTo(x,y+w*f);g.lineTo(x+w,y+w*f);g.stroke()}g.setLineDash([])}
    weave(g,S,4)}
  // a woven rug: a deep red field, stepped diamonds down the middle, banded ends
  function rug(g,S){g.fillStyle='#6d241d';g.fillRect(0,0,S,S);const u=S/32,B=['#c8ad79','#26382f','#c8ad79','#8f3a26','#26382f'];
    for(const e of [0,1])for(let k=0;k<5;k++){g.fillStyle=B[k];const y=(1.2+k*.95)*u;g.fillRect(0,e?S-y-u*.6:y,S,u*.6)}
    for(let c=0;c<3;c++){const cx=S*(c*2+1)/6,cy=S/2;for(const [r,col] of [[7,'#c8ad79'],[6,'#26382f'],[4.4,'#a8512f'],[2.8,'#d8c294'],[1.5,'#26382f']])
      for(let s=-r;s<=r;s+=.5){const h=(r-Math.abs(s))*1.15;g.fillStyle=col;g.fillRect(cx+s*u*.72,cy-h*u,u*.4,2*h*u)}}
    g.fillStyle='#26382f';g.fillRect(0,0,u*.7,S);g.fillRect(S-u*.7,0,u*.7,S);weave(g,S,2)}
  // the cut end of a log: rings, a check or two, bark round it
  function rings(g,S){g.fillStyle='#b98d5c';g.fillRect(0,0,S,S);for(let r=S*.5;r>1;r-=2.2+rnd()*2){g.strokeStyle=`rgba(${rnd()<.5?'92,54,26':'225,186,132'},${.25+.4*rnd()})`;g.lineWidth=1+rnd()*1.4;g.beginPath();g.ellipse(S/2,S/2,r,r*.97,0,0,7);g.stroke()}
    g.strokeStyle='#4b2d18';for(let k=0;k<3;k++){const a=rnd()*6.3;g.lineWidth=2.4;g.beginPath();g.moveTo(S/2,S/2);g.lineTo(S/2+Math.cos(a)*S*.36,S/2+Math.sin(a)*S*.36);g.stroke()}}
  // red and black buffalo check
  function plaid(g,S){const w=S/4;for(let j=0;j<4;j++)for(let i=0;i<4;i++){g.fillStyle=i%2&&j%2?'#171310':i%2||j%2?'#511a16':'#8f241c';g.fillRect(i*w,j*w,w,w)}weave(g,S,3)}
  // ---------- the kit: parts joined into one mesh a material ----------
  // As shopKit, but a part keeps its own smooth shading, and its own picture layout when its geometry says so (own(g));
  // anything else is laid flat along whichever way its face points, tile metres to a picture
  const own=g=>{g.userData.uv=1;return g};
  function kit(){const parts=new Map(),O=new T.Object3D(),n=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();O.rotation.order='YXZ';
    function put(m,g,x=0,y=0,z=0,ry=0,rx=0,rz=0){O.position.set(x,y,z);O.rotation.set(rx,ry,rz);O.updateMatrix();const keep=g.userData.uv&&g.attributes.uv;
      if(g.index)g=g.toNonIndexed();if(!g.attributes.normal)g.computeVertexNormals();g.applyMatrix4(O.matrix);
      if(!keep){const P=g.attributes.position.array,t=1/(m.userData.tile||1.2),uv=new Float32Array(P.length/3*2);
        for(let i=0;i<P.length;i+=9){a.set(P[i+3]-P[i],P[i+4]-P[i+1],P[i+5]-P[i+2]);b.set(P[i+6]-P[i],P[i+7]-P[i+1],P[i+8]-P[i+2]);n.crossVectors(a,b);const ax=Math.abs(n.x),ay=Math.abs(n.y),az=Math.abs(n.z);
          for(let k=0;k<3;k++){const q=i+k*3,o=(i/3+k)*2;if(ay>=ax&&ay>=az){uv[o]=P[q]*t;uv[o+1]=P[q+2]*t}else if(ax>=az){uv[o]=P[q+2]*t;uv[o+1]=P[q+1]*t}else{uv[o]=P[q]*t;uv[o+1]=P[q+1]*t}}}
        g.setAttribute('uv',new T.BufferAttribute(uv,2))}
      if(!parts.has(m))parts.set(m,[]);parts.get(m).push(g)}
    const box=(m,x,y,z,w,h,d,ry,rx,rz)=>put(m,new T.BoxGeometry(w,h,d),x,y,z,ry,rx,rz);
    const cyl=(m,r,h,x,y,z,o={})=>put(m,new T.CylinderGeometry(o.top??r,r,h,o.n||12),x,y,z,o.ry,o.rx,o.rz);
    const ball=(m,x,y,z,w,h,d,ry)=>put(m,new T.SphereGeometry(1,16,10).scale(w,h,d),x,y,z,ry);
    // a round log from a to b ([x, y, z]), its picture running along it: one of the seven photographed logs, the picture's
    // edges meeting along the top and bottom, where the next log hides them; ends: the cut faces
    let turn=0;const V=new T.Vector3(0,1,0),A=new T.Vector3(),B=new T.Vector3(),Q=new T.Quaternion(),M=new T.Matrix4(),one=new T.Vector3(1,1,1);
    function log(m,end,p,q,r,o={}){A.set(...p);B.set(...q);const L=A.distanceTo(B),sides=o.n||12,g=new T.CylinderGeometry(r*(o.taper||1),r,L,sides,1,true),uv=g.attributes.uv,row=(turn++*3+(turn>>3))%7,u0=(turn*.37)%1;
      for(let i=0;i<uv.count;i++){const c=uv.getX(i)*2,v=(row+.07+.86*(c<=1?c:2-c))/7;uv.setXY(i,u0+uv.getY(i)*L/1.45,1-v)}
      // (the seam starts at the cylinder's +z; turned a quarter it lies along the top of a level log)
      g.rotateY(o.roll??Math.PI/2);const set=G=>{Q.setFromUnitVectors(V,B.clone().sub(A).normalize());M.compose(A.clone().add(B).multiplyScalar(.5),Q,one);G.applyMatrix4(M);return own(G)};
      put(m,set(own(g)));
      if(end)for(const s of [-1,1])put(end,set(own(new T.CircleGeometry(s>0?r*(o.taper||1):r,sides).rotateX(-s*Math.PI/2).translate(0,s*L/2,0))))}
    function add(to){return [...addEach(to)]}
    function* addEach(to){for(const [m,list] of parts){let c=0;for(const g of list)c+=g.attributes.position.count;const G=new T.BufferGeometry();
        for(const [k,s] of [['position',3],['normal',3],['uv',2]]){const F=new Float32Array(c*s);let o=0;for(const g of list){F.set(g.attributes[k].array,o);o+=g.attributes[k].array.length}G.setAttribute(k,new T.BufferAttribute(F,s))}
        for(const g of list)g.dispose();G.computeBoundingSphere();const e=new T.Mesh(G,m);e.castShadow=e.receiveShadow=true;if(m.transparent)e.castShadow=false;e.layers.enable(RAIN_LAYER);to.add(e);yield e}
      parts.clear()}
    return {put,box,cyl,ball,log,add,addEach,own}}
  // a boulder: a rounded stone knocked out of true, smooth across its faces
  function boulder(r,seed,d=2){const g=new T.IcosahedronGeometry(1,d),P=g.attributes.position,Nn=g.attributes.normal,v=new T.Vector3(),s=seed*7.13,sx=.8+.4*Math.abs(Math.sin(s)),sy=.55+.25*Math.abs(Math.sin(s*1.7)),sz=.75+.4*Math.abs(Math.cos(s*2.3));
    const f=(x,y,z)=>1+.13*Math.sin(x*2.3+s)*Math.cos(z*2.1-s)+.08*Math.sin(y*4.1+x*3.2+s*2)+.05*Math.sin(z*7.3-y*5.1+s);
    for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i);const k=f(v.x,v.y,v.z)*r;P.setXYZ(i,v.x*k*sx,v.y*k*sy,v.z*k*sz)}
    // (normals from the bumps' slope, worked out per corner by direction, so neighbouring faces agree)
    const e=.04,a=new T.Vector3(),b=new T.Vector3(),t1=new T.Vector3(),t2=new T.Vector3(),at=(q,o)=>{o.copy(q).normalize();const k=f(o.x,o.y,o.z)*r;return o.set(o.x*k*sx,o.y*k*sy,o.z*k*sz)},c=new T.Vector3(),w=new T.Vector3();
    const I=new T.IcosahedronGeometry(1,d).attributes.position;
    for(let i=0;i<P.count;i++){v.fromBufferAttribute(I,i);t1.set(-v.z,0,v.x);if(t1.lengthSq()<1e-4)t1.set(1,0,0);t1.normalize();t2.crossVectors(v,t1);
      at(w.copy(v),c);at(w.copy(v).addScaledVector(t1,e),a).sub(c);at(w.copy(v).addScaledVector(t2,e),b).sub(c);a.cross(b).normalize();if(a.dot(v)<0)a.negate();Nn.setXYZ(i,a.x,a.y,a.z)}
    return g}
  // ---------- fire ----------
  const FU={uT:{value:0}};
  const FIRE_FS=`uniform float uT,uSeed,uOn;varying vec2 vF;varying float vBed;
float fH(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float fN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fH(i),fH(i+vec2(1,0)),f.x),mix(fH(i+vec2(0,1)),fH(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 c;float a;
  if(vBed>.5){float r=length(vF),n=fN(vF*7.+uSeed),g=fN(vF*4.+vec2(uT*.35,uSeed-uT*.2)),k=smoothstep(1.,.35,r+.35*(n-.5));
    float h=k*smoothstep(.3,.95,n*.55+g*.6);c=mix(vec3(.018,.012,.01),vec3(2.6,.42,.04),h);a=k;}
  else{float x=vF.x*2.-1.,y=vF.y,s=uT*(1.25+.2*sin(uSeed));
    float n=fN(vec2(x*1.7+uSeed,y*1.6-s*1.5)),m=fN(vec2(x*4.2-uSeed,y*3.4-s*2.9)),q=fN(vec2(x*9.+uSeed,y*7.-s*4.6));
    x+=(n-.5)*1.15*y+(m-.5)*.5*y;
    float w=.62*pow(max(0.,1.-y),.62)*smoothstep(-.12,.16,y)+.02,b=1.-abs(x)/w;
    b-=(1.-smoothstep(.0,.55,m*.6+q*.45))*(.35+1.1*y);b*=smoothstep(1.,.72,y+.25*(n-.5));
    float f=clamp(b,0.,1.);a=smoothstep(0.,.32,f)*uOn;
    c=mix(vec3(1.05,.13,.012),vec3(2.7,.92,.13),smoothstep(.08,.5,f));c=mix(c,vec3(2.7,1.45,.34),smoothstep(.45,.95,f)*smoothstep(.75,.1,y));}
  if(a<.004)discard;
  // light over what is behind it: flames add, and hardly hide
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*a,a*(vBed>.5?1.:.55));}`;
  // a flame w by h standing at its foot, always square to you but upright; bed: lying flat, a bed of coals
  function fireMat(seed,bed){return new T.ShaderMaterial({forceSinglePass:true,uniforms:{uT:FU.uT,uSeed:{value:seed},uOn:{value:1}},transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,defines:bed?{BED:1}:{},
    vertexShader:`varying vec2 vF;varying float vBed;void main(){
    #ifdef BED
      vBed=1.;vF=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    #else
      vBed=0.;vF=uv;vec3 o=(modelMatrix*vec4(0.,0.,0.,1.)).xyz,r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));
      vec2 s=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));gl_Position=projectionMatrix*viewMatrix*vec4(o+r*position.x*s.x+vec3(0.,(position.y+.5)*s.y,0.),1.);
    #endif
    }`,fragmentShader:FIRE_FS})}
  const flameG=new T.PlaneGeometry(1,1),bedG=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  function fire(size){const g=new T.Group(),bed=new T.Mesh(bedG,fireMat(3.1,true));bed.scale.set(size*1.15,1,size*.9);bed.position.y=.02;g.add(bed);
    for(const [x,z,w,h,s] of [[0,.02,.78,1.12,1.3],[-.24,-.05,.52,.74,4.7],[.25,.05,.5,.82,8.9]]){const m=new T.Mesh(flameG,fireMat(s));m.scale.set(w*size,h*size,1);m.position.set(x*size,0,z*size);m.frustumCulled=false;m.renderOrder=3;g.add(m)}
    return g}
  return {QUICK,U,FU,lit,pic,mat,photo,paint,weave,quilt,rug,rings,plaid,kit,own,boulder,fire,rnd};
})();
