// Corley's Island: Cedar Creek, on the eastern spur of Lookout Trail: a log cabin with a hearth, a camp, a pond to fish,
// a brook and a trail up to a lookout. What stops you, what you stand on and where you can sit are set at load; the place
// itself is built (build) the first time you come near, or a few seconds into play, so the game's start waits on none
// of it. The ground is cedarland.js; the materials, the light and the fire are cedarart.js. The quick start (cedar.html,
// retreat.js) runs this same file. In play only near things move, and only while the camera is close.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const cedar=(()=>{
  const T=THREE,A=cedarArt,G=baseHeight,root=new T.Group(),seats=[],QUICK=A.QUICK,LOOK=CEDAR_LOOK;
  let seed=113;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const wall=(x,z,w,d)=>SOLIDS.push({x,z,hx:w/2,hz:d/2});
  const seat=(x,y,z,yaw,kind)=>seats.push({x,y,z,yaw,kind,sit:1});
  // ---------- what stops you, holds you up and seats you ----------
  walkPad(116,789.5,3.25,3.95,0,3.15);walkPad(137.3,790,3.3,0.925,0,2.68);
  for(const s of [-1,1]){const x=116+s*3;wall(x,790.5,0.28,5.6);wall(x,785.8,0.2,0.2);wall(116+s*1.86,787.8,2.38,0.26)}
  wall(116,793.2,6.1,0.28);wall(116,792.55,2,1.12);wall(113.91,791.56,1.26,2.33);wall(113.64,789.62,.72,.68);
  wall(118.46,789.64,.74,2.45);wall(117.36,790.62,.6,.6);
  for(const [x,y,z] of [[117.8,3.15,787.15],[117.8,3.15,791.8]]){wall(x,z,1.65,0.5);seat(x,y,z,Math.PI,'bench')}
  seat(140,2.68,790,Math.PI/2,'dock');seat(125,2.35,785.9,Math.PI,'log');seat(123.1,2.35,784.2,Math.PI/2,'stump');
  for(const [x,z] of [[LOOK.x,LOOK.z],[138,805]])seat(x,G(x,z),z,x===LOOK.x?Math.PI-.2:Math.PI,'rock');
  // the old surveyor's hearth, behind the lookout
  const RUIN={x:LOOK.x-1.2,z:LOOK.z+2.6};wall(RUIN.x,RUIN.z,2.3,0.6);
  const camp=[125,2.35,784],hearth=[116,3.33,792.36];
  const fires=[{x:125,z:784,lit:false,k:0},{x:116,z:791.99,lit:false,k:0}];
  let built=false,time=0,P={};
  const pack=()=>typeof snowPack==='function'?snowPack():0;
  // ---------- the drawn ground ----------
  // its height on the triangles as drawn (the meshes run straight between their points), so what is laid on it lies
  // on it: the finest of the ground's meshes there, else the ground's own height
  function drawnY(x,z){const L=typeof mainGround!=='undefined'?[mainGround[7],townGround,mainGround[6],mainGround[5],mainGround[2]]:typeof cedarLand!=='undefined'?[cedarLand]:[];
    for(const p of L){const fx=(x-p.X0)/p.CO,fz=(z-p.Z0)/p.CO,i=Math.floor(fx),j=Math.floor(fz);if(i<0||j<0||i>=p.NX||j>=p.NZ)continue;
      const a=p.g.attributes.position.array,y=(u,v)=>a[(v*p.VX+u)*3+1],u=fx-i,v=fz-j,b=y(i+1,j),c=y(i,j+1);
      if(u+v<=1){const q=y(i,j);return q+(b-q)*u+(c-q)*v}const d=y(i+1,j+1);return d+(c-d)*(1-u)+(b-d)*(1-v)}
    return G(x,z)}
  // trodden earth: a strip along points L, w either side, its edges worn away in ragged patches and, in winter, snow
  // trampled into it; or, with r, a round clearing about L
  function tread(L,w,r){const p=[],uv=[],c=[],ix=[],across=r?6:8,push=(x,z,a)=>{p.push(x,drawnY(x,z)+.014,z);uv.push(x/1.4,z/1.4);c.push(1,1,1,a)};let rows=0;
    if(r){const n=40;for(let i=0;i<=n;i++){const a=i/n*Math.PI*2;for(let k=0;k<=across;k++)push(L[0]+Math.cos(a)*r*k/across,L[1]+Math.sin(a)*r*.9*k/across,1-(k/across)**2)}rows=n+1}
    else{L.forEach((q,i)=>{const a=L[Math.max(0,i-1)],b=L[Math.min(L.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l;
        for(let k=0;k<=across;k++){const u=k/across*2-1,s=u*w*(1+.12*Math.sin(i*.23)+.07*Math.sin(i*.61+2));push(q[0]+nx*s,q[1]+nz*s,1-Math.abs(u)**2.2)}});rows=L.length}
    for(let i=0;i<rows-1;i++)for(let k=0;k<across;k++){const a=i*(across+1)+k,b=a+across+1;ix.push(...(r?[a,b,a+1,a+1,b,b+1]:[a,a+1,b,a+1,b+1,b]))}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(c,4));
    g.setIndex(ix);g.computeVertexNormals();const n=g.attributes.normal;for(let i=0;i<n.count;i++)if(n.getY(i)<0)n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i));
    const m=new T.Mesh(g,P.soil);m.receiveShadow=true;m.renderOrder=-1;root.add(m)}
  const treadU={uPk:{value:0}};
  function treadMat(){const m=A.photo('dirt2',1.4,{tint:QUICK?0xc9bda9:0xcabfae,transparent:true,depthWrite:false,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,side:T.DoubleSide});
    const old=m.onBeforeCompile;m.onBeforeCompile=function(sh,r){old.call(this,sh,r);sh.uniforms.uPk=treadU.uPk;
      sh.fragmentShader=`uniform float uPk;float tH(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float tN(vec2 p){p=mat2(.8,.6,-.6,.8)*p;vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(tH(i),tH(i+vec2(1,0)),f.x),mix(tH(i+vec2(0,1)),tH(i+vec2(1,1)),f.x),f.y);}
`+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
{vec2 tp=vMapUv*1.4;float hot=1.-smoothstep(1.1,2.5,distance(tp,vec2(125.,784.)));tp+=.45*vec2(tN(tp*.7+4.),tN(tp*.9+17.))+.16*vec2(tN(tp*4.3+31.),tN(tp*5.1+7.));
float a=tN(tp*1.1),b=tN(tp.yx*vec2(2.7,-2.9)+tp*.9+9.),c=tN(tp*mat2(.3,.95,-.95,.3)*7.3+3.),n=a*.5+b*.32+c*.18,e=diffuseColor.a;
diffuseColor.a=smoothstep(.2,.72,e+(n-.5)*.9)*.95;
// in snow: packed grey-white underfoot, the soil showing through where it is worn and round the
// campfire, whose heat keeps it bare
float sn=uPk*smoothstep(.3,.74,b*.45+c*.3+a*.25+.42*(1.-e))*(1.-.9*hot);
diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.2*uPk),vec3(.6,.62,.66)*(.88+.2*c),sn*.93);}`)};
    const key=m.customProgramCacheKey();m.customProgramCacheKey=()=>key+'|tread2';return m}
  // ---------- building it ----------
  // (a generator: in play it is built a few milliseconds a frame, tick() below; all at once it was a 0.22 s frame on the
  // owner's PC a quarter minute after every load, v658)
  function* build(){built=true;
  const kit=A.kit(),warm=A.kit(),own=A.own;
  const mesh=(g,m,x,y,z,parent=root)=>{const a=new T.Mesh(g,m);a.position.set(x,y,z);parent.add(a);return a};
  // (relief and sheen on the photographs; the quick start draws them plain)
  const timber=A.photo('cedar_log',1.4,{snow:1,n:1.1,tint:QUICK?0xe6dbcd:0xd6d8cc}),end=A.paint(128,A.rings,{snow:0}),board=A.photo('wood_floor',2.3,{tint:QUICK?0xc9a27c:0xc2b496}),
    deck=A.photo('wood_floor',2.3,{tint:QUICK?0x8d7663:0x8f8676,snow:.6}),stone=A.photo('flagstone',2,{snow:.7}),roof=A.photo('roof_grey',4.3,{tint:0xb9b2aa}),rock=A.photo('granite',2.2,{snow:.8,tint:0xd8d4cc}),ring=A.photo('granite',2.2,{tint:0xb3aca2}),
    chink=A.mat(0xa39880),dark=A.mat(0x2a2623,{rough:.8}),soot=A.mat(0x14110f,{rough:1}),iron=A.mat(0x34363a,{metal:.4,rough:.6}),brass=A.mat(0xc9a052,{metal:.6,rough:.4}),
    green=A.mat(0x27483a,{rough:.7}),trim=A.mat(0xcfc09c,{rough:.8,snow:.5}),linen=A.mat(0xe2d6bd,{rough:.98}),red=A.mat(0x8c2f24,{rough:.85}),clay=A.mat(0x9a5a3c,{rough:.8}),needle=A.mat(0x2c5132,{rough:.9}),
    quilt=A.paint(512,A.quilt),rug=A.paint(512,A.rug),plaid=A.paint(128,A.plaid,{side:T.DoubleSide}),
    lamp=new T.MeshBasicMaterial({color:0xffd9a0});
  P.soil=treadMat();P.lamp=lamp;
  const {box,cyl,ball,log,put}=kit,pebble=(x,y,z,r,d)=>put(rock,A.boulder(r,1+rand()*50,d||(r>.45?3:r>.2?2:1)),x,y,z,rand()*6);
  yield;
  // ---------- the cabin ----------
  // a stone plinth, the porch's boards, and walls of round logs saddled over each other at the corners, chinked between
  box(stone,116,2.78,789.5,6.3,.5,7.7);box(deck,116,3.09,786.72,6.6,.12,2.3);box(board,116,3.09,790.5,6.1,.12,5.4);
  for(let i=0;i<9;i++)box(dark,116,3.152,785.72+i*.245,6.6,.002,.012);
  const R=.137,H=.237,Y0=3.25,rowsN=12,wob=()=>(rand()-.5)*.012;
  const openings=[[115.3,116.7,3,5.5],[113.4,114.88,4.03,5.27],[117.12,118.6,4.03,5.27]];
  for(let i=0;i<rowsN;i++){const y=Y0+i*H,r=()=>R*(.96+.08*rand());
    // the front, cut round the door and windows; the back whole
    let from=112.66;const cuts=openings.filter(o=>y+R*.7>o[2]&&y-R*.7<o[3]).sort((a,b)=>a[0]-b[0]);
    for(const c of [...cuts,[119.34]]){if(c[0]-from>.05)log(timber,end,[from,y+wob(),787.8],[c[0],y+wob(),787.8],r());from=c[1]}
    log(timber,end,[112.66,y+wob(),793.2],[119.34,y+wob(),793.2],r());
    for(const s of [-1,1])log(timber,end,[116+s*3,y+H/2+wob(),787.44],[116+s*3,y+H/2+wob(),793.56],r())}
  for(const z of [787.8,793.2])for(let y=Y0+rowsN*H;y<7.36;y+=H){const h=Math.min(3.3,(7.44-y)/.508);log(timber,end,[116-h,y,z],[116+h,y,z],R)}
  for(const s of [-1,1])box(chink,116+s*3,4.6,790.5,.13,2.9,5.3);box(chink,116,4.6,793.2,5.9,2.9,.13);
  for(const [x,w,y,h] of [[116,6,5.7,.44],[113.15,.5,4.6,2.9],[118.85,.5,4.6,2.9],[115.1,.42,4.6,2.9],[116.9,.42,4.6,2.9],[114.14,1.5,3.6,.86],[117.86,1.5,3.6,.86]])box(chink,x,y,787.8,w,h,.12);
  yield;
  // the roof: boards on log rafters, shingles over, fascias; the ridge capped
  const SL=.47,cs=Math.cos(SL),sn=Math.sin(SL),slope=(s,u,z,n=0)=>[116+s*(u*cs+n*sn),7.6-u*sn+n*cs,z];
  function plane(m,s,w,l,z,n,rep){const g=new T.PlaneGeometry(w,l),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/rep,uv.getY(i)*l/rep);
    const N=new T.Vector3(s*sn,cs,0),Y=new T.Vector3(-s*cs,sn,0),X=new T.Vector3().crossVectors(Y,N),c=slope(s,l/2-.04,z,n);g.applyMatrix4(new T.Matrix4().makeBasis(X,Y,N).setPosition(...c));put(m,own(g))}
  for(const s of [-1,1]){
    const c=slope(s,1.98,789.5,-.03);box(board,c[0],c[1],c[2],3.96,.05,8.7,0,0,-s*SL);plane(roof,s,8.86,4.06,789.5,.045,4.3);
    const e=slope(s,3.98,789.5,0);box(dark,e[0],e[1]-.01,e[2],.05,.15,8.84,0,0,-s*SL);
    for(const z of [785.1,793.9]){const g=slope(s,1.98,z,-.03);box(trim,g[0],g[1],g[2],4.04,.19,.06,0,0,-s*SL)}
    for(let z=785.5;z<794;z+=1.13)if(Math.abs(z-792.86)>.4)log(timber,null,slope(s,.1,z,-.14),slope(s,3.85,z,-.14),.075,{n:8})}
  log(timber,end,[116,7.36,784.98],[116,7.36,794.02],.12);box(dark,116,7.665,789.5,.26,.03,8.88);
  for(const z of [789.5,791.6])log(timber,end,[113.1,5.93,z],[118.9,5.93,z],.11);
  yield;
  // the porch: posts on stones, a beam, knee braces, a rail of peeled poles
  log(timber,end,[112.75,5.8,785.8],[119.25,5.8,785.8],.13);
  for(const s of [-1,1]){const x=116+s*3;box(stone,x,3.2,785.8,.36,.16,.36);log(timber,null,[x,3.2,785.8],[x,5.72,785.8],.115);
    log(timber,null,[x,5.1,785.8],[x-s*.62,5.72,785.8],.06,{n:8});log(timber,null,[x,5.85,785.7],[x,5.85,787.8],.11);
    log(timber,null,[x,4.06,785.8],[x,4.06,787.7],.055,{n:8});log(timber,null,[x,3.36,785.8],[x,3.36,787.7],.045,{n:8});
    for(let i=1;i<9;i++)log(timber,null,[x,3.36,785.8+i*.215],[x,4.05,785.8+i*.215],.026,{n:6})}
  yield;
  // windows: trim, sill, bars, plank shutters, curtains; the panes
  const glass=A.mat(0xb6d7da,{metal:.2,rough:.12,transparent:true,opacity:.2,depthWrite:false,emissive:0xff8a30,emissiveIntensity:0});P.glass=glass;
  for(const s of [-1,1]){const a=116+s*1.86;
    for(const k of [-1,1]){box(trim,a+k*.74,4.65,787.7,.1,1.36,.26);for(let j=0;j<3;j++)box(green,a+k*(.92+j*.125)-k*.02,4.65,787.63,.115,1.3,.035);for(const h of [-.42,.42])box(green,a+k*1.03,4.65+h,787.6,.36,.09,.03)}
    box(trim,a,5.3,787.7,1.62,.11,.28);box(trim,a,4.0,787.67,1.7,.08,.36);box(dark,a,4.65,787.8,.04,1.22,.05);box(dark,a,4.65,787.8,1.4,.04,.05);box(glass,a,4.65,787.82,1.4,1.2,.012);
    kit.cyl(brass,.014,1.6,a,5.32,788.02,{rz:Math.PI/2});
    for(const k of [-1,1]){const g=new T.PlaneGeometry(.42,1.28,18,3),q=g.attributes.position;for(let i=0;i<q.count;i++)q.setZ(i,.035*Math.sin(q.getX(i)*44)+.02*Math.sin(q.getY(i)*2));g.computeVertexNormals();put(plaid,g,a+k*.55,4.67,788.02)}}
  for(const s of [-1,1])box(trim,116+s*.7,4.3,787.7,.12,2.34,.3);box(trim,116,5.5,787.7,1.52,.14,.3);box(board,116,3.16,787.8,1.3,.03,.34);
  yield;
  // the hearth: fieldstone jambs and breast round a sooty firebox, a raised slab, a log mantel, andirons
  for(const s of [-1,1])box(stone,116+s*.76,3.86,792.62,.42,1.42,.86);box(stone,116,4.46,792.62,1.94,.36,.86);box(stone,116,3.23,792.3,2.14,.16,1.5);
  box(soot,116,3.86,792.98,1.12,1.2,.06);for(const s of [-1,1])box(soot,116+s*.545,3.85,792.66,.012,1.1,.74);box(soot,116,4.275,792.66,1.1,.012,.74);box(soot,116,3.314,792.66,1.1,.006,.74);
  box(stone,116,6.35,792.86,1.04,3.5,.66);
  for(let i=0;i<26;i++){const s=i%2?1:-1;pebble(116+s*(.62+rand()*.3),3.35+Math.floor(i/2)*.098,792.19,.075+rand()*.03,1)}
  for(let i=0;i<9;i++)pebble(115.4+i*.15,4.42+.12*Math.sin(i/8*Math.PI),792.19,.09,1);
  log(timber,end,[114.86,4.74,792.36],[117.14,4.74,792.36],.1);
  for(const s of [-1,1]){box(iron,116+s*.3,3.42,792.16,.03,.24,.03);ball(brass,116+s*.3,3.56,792.16,.03,.03,.03);box(iron,116+s*.3,3.38,792.4,.03,.03,.5)}
  for(const [a,b] of [[[115.62,3.45,792.3],[116.4,3.43,792.4]],[[115.66,3.43,792.55],[116.36,3.47,792.5]],[[115.74,3.58,792.5],[116.3,3.55,792.36]]])log(timber,end,a,b,.065,{n:9});
  yield;
  // chimney above the roof: a corbelled cap and a clay pot
  box(rock,116,8.12,792.86,1.2,.1,.82);kit.cyl(clay,.15,.34,116,8.32,792.86,{top:.12,n:14});kit.cyl(soot,.1,.01,116,8.495,792.86);
  yield;
  // on the mantel: a clock, candles, a jug of winter greens; over it, snowshoes
  box(dark,116.02,4.96,792.4,.2,.26,.1);kit.cyl(linen,.075,.012,116.02,4.98,792.34,{rx:Math.PI/2,n:18});
  for(const [x,h] of [[115.3,.16],[115.43,.11],[116.7,.14]]){kit.cyl(brass,.045,.02,x,4.85,792.36);kit.cyl(linen,.022,h,x,4.86+h/2,792.36);ball(lamp,x,4.89+h,792.36,.009,.021,.009)}
  kit.cyl(clay,.05,.15,116.92,4.92,792.38,{top:.035});for(let i=0;i<14;i++)put(needle,new T.ConeGeometry(.03,.26,5).translate(0,.13,0),116.92,4.98,792.38,i*2.4,.25+.5*rand());
  for(const s of [-1,1]){put(board,new T.TorusGeometry(.16,.014,6,24).scale(.8,1.75,1),116+s*.2,5.68,792.49,0,0,s*.35);for(let i=-3;i<4;i++)box(linen,116+s*.2-s*i*.024,5.68+i*.07,792.49,.22,.008,.008,0,0,s*.35)}
  yield;
  // firewood: a basket by the hearth, a stack on the porch
  put(board,new T.CylinderGeometry(.27,.21,.34,16,1,true),117.42,3.32,792.55);for(let i=0;i<7;i++){const a=i*2.4,r=.04+.06*(i%3);log(timber,end,[117.42+Math.cos(a)*r*1.5,3.24,792.55+Math.sin(a)*r],[117.42+Math.cos(a)*r*2.4,3.72+.05*(i%2),792.55+Math.sin(a)*r*2],.045,{n:7})}
  for(let i=0;i<5;i++)for(let j=0;j<7-(i>3?2:0);j++)log(timber,end,[113.24+.02*rand(),3.24+i*.155,786.12+j*.165+(i%2)*.08],[113.62+.05*rand(),3.24+i*.155,786.12+j*.165+(i%2)*.08],.079,{n:9});
  yield;
  // the rug, the bed under its quilt, a nightstand with a lamp and books
  put(rug,own(new T.PlaneGeometry(2.35,2.5).rotateX(-Math.PI/2)),116,3.168,790.1);
  for(const s of [-1,1])for(let j=0;j<44;j++)box(linen,114.86+j*.053,3.163,790.1+s*1.3,.012,.006,.12);
  for(const z of [790.42,792.72])for(const s of [-1,1])log(timber,end,[113.91+s*.62,3.15,z],[113.91+s*.62,z>792?4.25:3.95,z],.06,{n:9});
  for(const [z,y] of [[790.42,3.86],[790.42,3.5],[792.72,4.15],[792.72,3.8]])log(timber,null,[113.3,y,z],[114.52,y,z],.045,{n:8});
  for(const s of [-1,1])log(timber,null,[113.91+s*.6,3.45,790.42],[113.91+s*.6,3.45,792.72],.06,{n:9});
  box(linen,113.91,3.58,791.57,1.16,.24,2.2);
  {const W=1.62,L=1.86,g=new T.PlaneGeometry(W,L,40,40),q=g.attributes.position;for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i),o=Math.max(0,Math.abs(x)-.6),f=Math.max(0,-y-.86);
      q.setXYZ(i,x>0?Math.min(x,.6+.02*Math.sin(y*14)+o*.12):Math.max(x,-.6-.02*Math.sin(y*14)-o*.12),Math.max(y,-.89),.13*(1-Math.pow(Math.abs(x)/.85,4))*.35+.012*Math.sin(x*9+y*5)+.01*Math.sin(y*13-x*4)-Math.min(.34,o*1.35)-f*2.2)}
    g.computeVertexNormals();put(quilt,own(g.rotateX(-Math.PI/2)),113.91,3.72,791.33)}
  for(const [x,m] of [[113.62,linen],[114.2,plaid]])put(m,new T.SphereGeometry(1,18,12).scale(.27,.085,.19),x,3.8,792.42,.1*(x-113.9),-.22);
  put(plaid,new T.BoxGeometry(1.24,.05,.42,8,1,4),113.91,3.79,790.66);
  box(board,113.64,3.72,789.62,.6,.04,.56);for(const a of [-1,1])for(const b of [-1,1])box(board,113.64+a*.25,3.42,789.62+b*.23,.05,.58,.05);box(board,113.64,3.6,789.62,.54,.17,.5);ball(brass,113.92,3.6,789.62,.016,.016,.016);
  kit.cyl(brass,.075,.03,113.6,3.755,789.62,{n:16});kit.cyl(brass,.016,.26,113.6,3.89,789.62);put(lamp,new T.CylinderGeometry(.085,.16,.18,20,1,true),113.6,4.09,789.62);
  for(let j=0;j<3;j++)box([green,red,linen][j],113.8,3.76+j*.036,789.72,.2,.034,.14,j*.2-.1);
  yield;
  // the galley: cupboards, a scrubbed worktop, an iron sink and pump, the stove and its kettle, a shelf of crockery
  box(green,118.52,3.56,789.64,.6,.82,2.4);box(board,118.49,4.0,789.64,.7,.06,2.5);
  for(let i=0;i<4;i++){const z=788.75+i*.59;box(green,118.205,3.6,z,.03,.66,.53);box(trim,118.187,3.6,z,.006,.46,.34);ball(brass,118.175,3.72,z+(i%2?-.2:.2),.018,.018,.018)}
  box(iron,118.46,4.037,789.03,.46,.02,.56);box(soot,118.46,4.049,789.03,.4,.006,.5);kit.cyl(iron,.022,.32,118.72,4.18,789.03);kit.cyl(iron,.014,.2,118.63,4.3,789.03,{rz:Math.PI/2});box(iron,118.76,4.38,789.03,.18,.02,.02,0,0,.5);
  box(iron,118.46,4.06,790.33,.5,.07,.62);for(const z of [790.18,790.48])kit.cyl(soot,.1,.012,118.44,4.1,z,{n:18});
  put(red,new T.SphereGeometry(.13,20,12).scale(1,.82,1),118.44,4.2,790.18);kit.cyl(iron,.05,.03,118.44,4.31,790.18);put(iron,new T.TorusGeometry(.1,.009,6,18,Math.PI),118.44,4.3,790.18);kit.cyl(red,.017,.13,118.3,4.24,790.18,{rz:1,top:.012});
  for(const y of [4.72,5.1]){box(board,118.7,y,789.64,.3,.035,2.3);for(let i=0;i<9;i++){const z=788.65+i*.245;if((i+(y>5?1:0))%3===0)kit.cyl(clay,.055,.15,118.7,y+.09,z,{top:.045});else if(i%3===1)for(let k=0;k<4;k++)kit.cyl(linen,.085-.004*k,.012,118.7,y+.026+k*.014,z,{n:18});else{kit.cyl([red,green,linen][i%3],.037,.085,118.68,y+.06,z);put([red,green,linen][i%3],new T.TorusGeometry(.024,.006,5,12),118.64,y+.06,z)}}}
  yield;
  // the table with coffee and a book; benches; a hooked rail by the door with a coat and a lantern; boots
  kit.cyl(board,.38,.05,117.36,3.87,790.62,{n:26});kit.cyl(timber,.06,.7,117.36,3.5,790.62);for(let i=0;i<3;i++)box(timber,117.36+Math.cos(i*2.1)*.15,3.19,790.62+Math.sin(i*2.1)*.15,.34,.05,.06,-i*2.1);
  kit.cyl(linen,.038,.09,117.3,3.94,790.7,{n:16});kit.cyl(soot,.033,.004,117.3,3.984,790.7);put(linen,new T.TorusGeometry(.024,.006,6,12),117.345,3.945,790.7);box(red,117.45,3.91,790.5,.22,.03,.16,.4);box(linen,117.45,3.926,790.5,.2,.008,.15,.4);
  for(const [x,z] of [[117.8,787.15],[117.8,791.8]]){const y=3.15;for(const d of [-.12,.12])log(timber,end,[x-.84,y+.43,z+d],[x+.84,y+.43,z+d],.1,{n:9});for(const s of [-1,1]){log(timber,null,[x+.62*s,y,z-.17],[x+.62*s,y+.42,z-.12],.045,{n:7});log(timber,null,[x+.62*s,y,z+.17],[x+.62*s,y+.95,z+.27],.045,{n:7})}for(const h of [.68,.87])log(timber,null,[x-.8,y+h,z+.25],[x+.8,y+h,z+.25],.05,{n:8})}
  box(board,116.98,4.95,787.965,.38,.09,.03);put(plaid,new T.CylinderGeometry(.07,.17,.72,12,3,true).scale(1,1,.6),116.98,4.56,788.03);
  for(const x of [116.9,117.08]){ball(dark,x,3.21,788.2,.05,.06,.13);kit.cyl(dark,.05,.2,x,3.31,788.13)}
  yield;
  // lanterns: two on the porch, one over the table
  P.lanterns=[];
  const lantern=(x,y,z,top)=>{kit.cyl(iron,.075,.02,x,y-.12,z);kit.cyl(iron,.08,.05,x,y+.13,z,{top:.03});for(let i=0;i<4;i++)box(iron,x+Math.cos(i*1.57+.78)*.068,y,z+Math.sin(i*1.57+.78)*.068,.008,.24,.008);kit.cyl(iron,.007,top-y-.13,x,(top+y+.13)/2,z,{n:5});ball(lamp,x,y-.03,z,.032,.055,.032);P.lanterns.push([x,y,z])};
  for(const s of [-1,1])lantern(116+s*2.35,4.98,785.8,5.68);lantern(117,5.2,789.5,5.83);
  yield;
  // Christmas: a wreath on the door and a string of small lights along the porch beam (December 1 to January 6)
  const xmas=new T.Group();root.add(xmas);const xk=A.kit(),wx=.61;
  yield;
  // the door: planks, two battens and a brace, strap hinges; it swings in the wind's lee, onto the porch
  const hinge=new T.Group();root.add(hinge);hinge.position.set(115.39,3.17,787.68);{const d=A.kit();
    for(let i=0;i<6;i++)d.box(green,.102+i*.2035,1.13,0,.198,2.26,.05);for(const y of [.42,1.86])for(const z of [-.045,.045])d.box(green,.61,y,z,1.12,.15,.035);d.box(green,.61,1.14,.045,.12,1.62,.03,0,0,-.62);
    for(const y of [.42,1.86])d.box(iron,.34,y,-.068,.62,.045,.012);for(const z of [-.09,.09]){d.ball(iron,1.1,1.08,z,.032,.032,.032);d.box(iron,1.1,1.08,z*.55,.06,.18,.012)}d.add(hinge)}
  for(let i=0;i<150;i++){const a=i*.42,r=.19+.045*Math.sin(i*2.7);xk.put(needle,new T.ConeGeometry(.017,.17,4).translate(0,.06,0),Math.cos(a)*r,Math.sin(a)*r,-.03*rand(),0,-.6-.6*rand(),a+.9)}
  for(let i=0;i<9;i++)xk.ball(red,Math.cos(i*.7)*.2,Math.sin(i*.7)*.2,-.05,.017,.017,.017);
  for(const s of [-1,1]){xk.put(red,new T.TorusGeometry(.05,.017,6,14).scale(1.2,.7,1),s*.055,-.2,-.07,0,0,s*.4);xk.box(red,s*.035,-.31,-.06,.03,.17,.008,0,0,s*.25)}
  P.wreath=new T.Group();P.wreath.position.set(wx,1.5,-.07);hinge.add(P.wreath);xk.add(P.wreath);
  const bulbs=new T.InstancedMesh(new T.SphereGeometry(.017,6,5),lamp,64),bm=new T.Matrix4(),wire=[];
  for(let i=0;i<64;i++){const f=i/63*7,k=f%1,x=112.8+i/63*6.4,y=5.7-.13*4*k*(1-k)-.01;bm.makeTranslation(x,y-.02,785.64);bulbs.setMatrixAt(i,bm);wire.push(new T.Vector3(x,y,785.64))}
  xmas.add(bulbs,new T.Line(new T.BufferGeometry().setFromPoints(wire),new T.LineBasicMaterial({color:0x1d2b20,transparent:true})));P.xmas=xmas;
  yield;
  // ---------- pond, brook and dock ----------
  for(let j=0;j<16;j++)box(deck,134.2+j*.413,2.645,790,.395,.045,1.86,0,wob());for(const z of [789.25,790.75])log(timber,end,[133.95,2.54,z],[140.65,2.54,z],.08,{n:8});
  for(const x of [135,137.8,140.5])for(const z of [789.05,790.95])log(timber,end,[x,1.2,z],[x,x>140?3.25:2.95,z],.09,{n:9});
  log(timber,end,[140,2.67,790],[140,3.12,790],.24,{n:16});
  const water=shopStd(0x306561,0.08,0.17,{transparent:true,opacity:0.88,side:T.DoubleSide});
  yield;
  // Reuse one tiled wave field for pond specular highlights and stream flow.
  const waves=document.createElement('canvas');waves.width=waves.height=128;
  const ink=waves.getContext('2d');ink.fillStyle='#808080';ink.fillRect(0,0,128,128);
  for(let j=0;j<140;j++){
    const x=rand()*128,y=rand()*128;
    ink.strokeStyle=j%2?'#ffffff70':'#00000070';ink.lineWidth=.45+rand();
    for(const dx of [-128,0]){ink.beginPath();ink.moveTo(x+dx,y);ink.bezierCurveTo(x+dx+7,y-1,x+dx+15,y+1,x+dx+20,y);ink.stroke()}
  }
  const wave=new T.CanvasTexture(waves);wave.wrapS=wave.wrapT=T.RepeatWrapping;wave.repeat.set(.46,.94);
  water.forceSinglePass=true;water.bumpMap=wave;water.bumpScale=.042;water.opacity=.69;water.depthWrite=false;
  const pond=new T.CircleGeometry(1,96).scale(9.5,6.35,1),edge=pond.attributes.position;
  for(let i=1;i<edge.count;i++){
    const a=(i-1)*Math.PI/48,r=.99+.045*Math.sin(5*a)+.025*Math.sin(13*a);
    edge.setXY(i,edge.getX(i)*r,edge.getY(i)*r);
  }
  yield;
  // Keep the pond separate from the stream so depth colors survive material batching.
  const rings=14,segments=edge.count-1,vertices=[],tones=[],texCoords=[],faces=[];
  const deep=new T.Color(0x174442),shallows=new T.Color(0x72957a),tint=new T.Color();
  for(let row=0;row<=rings;row++)for(let i=0;i<segments;i++){
    const f=row/rings,x=edge.getX(i+1)*f,z=-edge.getY(i+1)*f;
    const y=G(146+x,790+z),depth=T.MathUtils.clamp((2.43-y)/.65,0,1);
    tint.copy(shallows).lerp(deep,depth);
    vertices.push(x,0,z);tones.push(tint.r,tint.g,tint.b);texCoords.push(x*.72,z*.89);
    if(row){
      const a=row*segments+i,b=row*segments+(i+1)%segments;
      faces.push(a-segments,a,b);if(row>1)faces.push(a-segments,b,b-segments);
    }
  }
  pond.dispose();
  const basin=new T.BufferGeometry();
  for(const [name,values,n] of [['position',vertices,3],['color',tones,3],['uv',texCoords,2]])
    basin.setAttribute(name,new T.Float32BufferAttribute(values,n));
  basin.setIndex(faces);basin.computeVertexNormals();
  const lake=water.clone();lake.vertexColors=true;lake.color.set(0xffffff);lake.side=T.FrontSide;
  lake.opacity=.63;lake.roughness=.14;lake.userData.cedarWater=true;
  mesh(basin,lake,146,2.43,790);
  for(let j=0;j<100;j++){if(j%8===7)yield;
    const a=j*2.4,r=rand()*.81,x=146+8.2*r*Math.cos(a),z=790+5.5*r*Math.sin(a);
    pebble(x,G(x,z),z,.04+rand()*.155,1);
  }
  const pad=A.mat(0x527445,{rough:.6});
  for(let j=0;j<26;j++){
    const a=j*2.4,r=rand()*1.1;
    warm.put(pad,new T.CircleGeometry(.09+rand()*.12,11,0,5.94),148+r*Math.cos(a),2.442+(j%3)*.003,786.35+r*.62*Math.sin(a),a,-Math.PI/2);
  }
  for(let i=0;i<85;i++){if(i%4===3)yield;
    const a=rand()*6.28,x=146+8.12*Math.cos(a),z=790+5.4*Math.sin(a);
    if(Math.abs(z-790)>1.18&&Math.abs(x-146)>1.2)pebble(x,G(x,z),z,0.1+rand()*0.43);
  }
  yield;
  // Cattails and sedges grow in clumps, leaving gaps to cast through; straw-coloured from fall to spring
  const straw=seasonDay()>285||seasonDay()<100,sedge=A.mat(straw?0xa08a58:0x687038,{rough:.92,side:T.DoubleSide}),
    blade=(x,z,b,h,lean)=>{const g=new T.PlaneGeometry(.03,h,1,4).translate(0,h/2,0),q=g.attributes.position;for(let i=0;i<q.count;i++){const v=q.getY(i)/h;q.setX(i,q.getX(i)*(1-v*.9));q.setZ(i,lean*h*v*v)}g.computeVertexNormals();put(sedge,g,x,G(x,z)-.05,z,b)};
  for(let j=0;j<22;j++){yield;const a=rand()*6.28;if(Math.cos(a)<-0.82||Math.abs(Math.cos(a))<0.21)continue;
    for(let i=0;i<22;i++){const b=a+rand()*.19,x=146+(7.3+rand())*Math.cos(b),z=790+(5+rand()*.7)*Math.sin(b),h=.5+rand()*.8;blade(x,z,rand()*6.3,h,.15+.5*rand());
      if(i%9===0){const y=G(x,z)-.06;kit.cyl(sedge,.008,h+.25,x,y+(h+.25)/2,z,{n:5});kit.cyl(dark,.022,.17,x,y+h+.2,z,{n:8})}}}
  const stream=[];
  for(let i=0;i<88;i++){if(i%4===3)yield;
    const z=794+i/4,a=cedarX(z),b=cedarX(z+0.25),h=cedarLevel(z),k=cedarLevel(z+0.25);
    const A=[a-1.22,h,z],B=[a+1.22,h,z],C=[b-1.22,k,z+0.25],D=[b+1.22,k,z+0.25];
    stream.push(...A,...C,...B,...B,...C,...D);
    if(i%2===0)for(const s of [-1,1])pebble(a+s*(1.1+rand()*0.3),h+0.03,z,0.25+rand()*0.47);
  }
  const ribbon=new T.BufferGeometry();ribbon.setAttribute('position',new T.Float32BufferAttribute(stream,3));ribbon.computeVertexNormals();kit.put(water,ribbon);
  yield;
  // ---------- the trail and the camp ----------
  const path=fhDense(CEDAR_PATH,.3);yield tread(path,.92);tread(fhDense([[128,782],[127,784.4]],.3),.75);tread([125,784.3],0,2.7);tread([LOOK.x,LOOK.z],0,2.5);tread([116,784.1],0,1.7);
  for(let i=14;i<path.length;i+=38){const [a,b]=path[i-1],[u,v]=path[i+1],len=Math.hypot(u-a,v-b)||1,x=path[i][0]+(v-b)/len*1.15,z=path[i][1]-(u-a)/len*1.15,y=drawnY(x,z);
    log(timber,end,[x,y-.1,z],[x,y+1,z],.06,{n:9});kit.cyl(brass,.064,.07,x,y+.84,z);kit.cyl(lamp,.063,.025,x,y+.895,z)}
  function sign(x,z,name,sub){const y=G(x,z);log(timber,end,[x,y-.1,z+.03],[x,y+2,z+.03],.075,{n:10});famSign([name,sub],2.1,.69,x,y+1.48,z-.08,Math.PI,'#264438','#ffe6af');P.signs.push([x,y+1.83,z-.08])}
  P.signs=[];sign(32,770,'CEDAR CREEK','Cabin & pond  →');sign(119.9,784.3,'CEDAR CREEK','Camp · Pond · Falls  →');sign(133.9,792.2,'RIDGE TRAIL','Falls  ↑   ·   Follow the gold');
  for(const [x,z] of [[LOOK.x,LOOK.z],[138,805]])yield put(rock,A.boulder(1.05,3.3,3),x,G(x,z)-.3,z);
  yield;for(let row=0;row<6;row++)for(let j=0;j<4;j++){if(j===0)yield;if(row>=3&&(j===0||j===3))continue;const x=RUIN.x-.8+j*.52+(row%2)*.13;put(rock,A.boulder(.36,row*4+j+1,2),x,G(x,RUIN.z)+.08+row*.24,RUIN.z,rand())}
  for(let i=0;i<14;i++)yield put(ring,A.boulder(.17+rand()*.04,1+rand()*50,2),125+Math.cos(i*.449)*.7,2.4,784+Math.sin(i*.449)*.7,rand()*6);
  for(let i=0;i<5;i++){const a=i*1.257+.3;log(timber,end,[125+Math.cos(a)*.44,2.4,784+Math.sin(a)*.44],[125+Math.cos(a+.5)*.05,2.86,784+Math.sin(a+.5)*.05],.055,{n:8})}
  log(timber,end,[123.85,2.58,785.9],[126.15,2.58,785.9],.225,{n:18});log(timber,end,[123.1,2.3,784.2],[123.1,2.77,784.2],.23,{n:18});
  yield;
  // a chopping block with its axe, split wood under the trees
  log(timber,end,[122.2,2.3,786.6],[122.2,2.85,786.6],.27,{n:18});log(board,null,[122.25,2.93,786.55],[122.85,3.45,786.35],.018,{n:7});box(iron,122.24,2.92,786.56,.05,.12,.2,.3,0,-.7);
  for(let i=0;i<9;i++){const a=i*2.4,x=122.2+Math.cos(a)*(.5+.05*i),z=786.75+Math.sin(a)*(.4+.04*i),b=rand()*3;log(timber,end,[x-Math.cos(b)*.2,2.42,z-Math.sin(b)*.2],[x+Math.cos(b)*.2,2.42,z+Math.sin(b)*.2],.07,{n:7})}
  for(const [x,z,b,l] of [[106.5,835.5,.4,2.6],[99.2,829.2,2.2,1.9],[109.5,836.5,1.1,2.2]]){const c=Math.cos(b)*l/2,s=Math.sin(b)*l/2;log(timber,end,[x-c,G(x-c,z-s)+.1,z-s],[x+c,G(x+c,z+s)+.1,z+s],.15)}
  yield;
  // fallen leaves, hidden once snow lies on them
  const leaves=[0x6e4a28,0x8a5a2a,0x59402a].map(c=>A.mat(c,{rough:.95,side:T.DoubleSide}));
  for(let j=0;j<420;j++){if(j%16===15)yield;const x=102+rand()*37,z=773+rand()*36;if((x>112.5&&x<119.5&&z>785.3&&z<794)||G(x,z)<2.45)continue;warm.put(leaves[j%3],new T.CircleGeometry(.05+rand()*.04,5).scale(1,.6,1),x,drawnY(x,z)+.025,z,rand()*6,-1.45+rand()*.2)}
  for(const e of kit.addEach(root))yield e;P.warm=new T.Group();root.add(P.warm);warm.add(P.warm);
  yield;
  // ---------- the tent, pitched or rolled ----------
  const canvas=A.mat(0xb98a4a,{rough:.95,side:T.DoubleSide,snow:.7}),tent=P.tent=new T.Group();root.add(tent);tent.position.set(128,2.35,785);{const k=A.kit();
    // two sagging panels from the ridge to their pegs, the back wall, flaps tied open, guy lines
    for(const s of [-1,1]){const g=new T.PlaneGeometry(2.7,1.78,14,10),q=g.attributes.position;for(let i=0;i<q.count;i++){const u=q.getX(i),v=q.getY(i)/1.78+.5,sag=.07*Math.sin(v*Math.PI)*(1-.25*Math.cos(u*4.6));q.setXYZ(i,s*(1.08*(1-v)-sag),1.42*v-sag*.5-.04*v*Math.cos(u*2.3)*-1-.04*v,u)}g.computeVertexNormals();k.put(canvas,g);
      const f=new T.BufferGeometry();f.setAttribute('position',new T.Float32BufferAttribute([s*1.05,0,-1.35,s*.5,.02,-1.52,s*.05,1.4,-1.35],3));f.computeVertexNormals();k.put(canvas,f);
      for(const z of [-1.27,1.27]){k.log(timber,null,[0,0,z],[0,1.5,z],.022,{n:7});k.log(linen,null,[0,1.45,z],[s*.5,0,z*1.75],.004,{n:4})}for(const z of [-1.2,0,1.2])k.box(iron,s*1.12,.05,z,.015,.14,.015,0,0,s*.4);
      k.box(s>0?plaid:red,.38*s,.11,.1,.6,.14,1.9);k.put(linen,new T.SphereGeometry(1,12,8).scale(.2,.06,.13),.38*s,.2,.85)}
    const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute([-1.06,0,1.3,1.06,0,1.3,0,1.4,1.3],3));b.computeVertexNormals();k.put(canvas,b);k.box(dark,0,.02,0,2.1,.03,2.6);k.add(tent)}
  const roll=P.roll=new T.Group();root.add(roll);roll.position.set(128,2.5,784.6);{const k=A.kit();k.cyl(canvas,.17,1.05,0,0,0,{rz:Math.PI/2,n:18});for(const s of [-1,1])k.cyl(dark,.176,.04,s*.3,0,0,{rz:Math.PI/2,n:18});k.add(roll)}
  yield;
  // ---------- snow on what stands here ----------
  // a blanket on the roof, thin at the eaves and melted back round the chimney, caps on rails, logs, stacks and signs,
  // icicles along the eaves: built for the day's pack, and again when it has changed
  const snowM=A.mat(0xe9eef6,{rough:.84}),iceM=A.mat(0xbfd6e6,{rough:.08,metal:.1,transparent:true,opacity:.62}),drift=P.drift=new T.Group();root.add(drift);let lain=-1;
  P.snow=k=>{if(Math.abs(k-lain)<.07&&(k>.12)===(lain>.12))return;lain=k;while(drift.children.length){const o=drift.children.pop();o.geometry.dispose()}if(k<.12)return;seed=977;const K=A.kit();
    const hump=(x,y,z,w,d,h,ry=0,rz=0,round=0)=>{const g=new T.PlaneGeometry(w,d,10,8).rotateX(-Math.PI/2),q=g.attributes.position,o=rand()*9;for(let i=0;i<q.count;i++){const u=Math.abs(q.getX(i)/w*2),v=Math.abs(q.getZ(i)/d*2),e=round?Math.max(0,1-(u*u+v*v)):Math.max(0,1-u**5)*Math.max(0,1-v**3.4);if(round){const l=Math.hypot(u,v);if(l>1){q.setX(i,q.getX(i)/l);q.setZ(i,q.getZ(i)/l)}}q.setY(i,h*k*Math.sqrt(e)*(1+.18*Math.sin(q.getX(i)*5+o)*Math.cos(q.getZ(i)*6-o))-.012*(1-e))}g.computeVertexNormals();K.put(snowM,g,x,y,z,ry,0,rz)};
    for(const s of [-1,1]){const g=new T.PlaneGeometry(8.95,4.12,56,26),q=g.attributes.position,N=new T.Vector3(s*sn,cs,0),Y=new T.Vector3(-s*cs,sn,0),X=new T.Vector3().crossVectors(Y,N);
      for(let i=0;i<q.count;i++){const a=q.getX(i),v=2.06-q.getY(i),z=789.5+X.z*a,e=Math.min(1,(4.475-Math.abs(a))/.22),b=Math.min(1,(4.12-v)/.2),m=Math.min(1,Math.max(0,Math.hypot((z-792.86)*.9,v*1.1)-.62)/.55);
        q.setZ(i,.05+.23*k*Math.sqrt(Math.max(0,e*b))*Math.sqrt(m)*(1+.16*Math.sin(z*1.9+s)+.1*Math.sin(v*3.1+z*3.7))-.03*(1-m))}
      g.computeVertexNormals();const c=slope(s,2.06,789.5,0);g.applyMatrix4(new T.Matrix4().makeBasis(X,Y,N).setPosition(...c));K.put(snowM,g);
      for(let z=785.2;z<793.8;z+=.09+rand()*.2){const l=(.06+.34*rand()**2.4)*(.4+.6*Math.abs(Math.sin(z*1.3+s)))*k,p=slope(s,4.03,z,-.02);K.put(iceM,new T.ConeGeometry(.012+l*.035,l,6).rotateX(Math.PI).translate(0,-l/2,0),p[0],p[1],z)}
      const x=116+s*3;hump(x,4.105,786.72,.12,1.8,.07);}
    hump(116,8.17,792.6,1.1,.24,.1);hump(125,2.79,785.9,2.2,.36,.12);hump(123.1,2.775,784.2,.45,.45,.1,0,0,1);hump(113.43,3.96,786.55,.42,.95,.1);
    for(const [x,y,z] of P.signs)hump(x,y,z,2.1,.12,.09);
    // banked against the plinth, scuffed away at the steps
    for(const s of [-1,1])for(let z=786;z<793.6;z+=1.25)hump(116+s*3.5,2.93,z,.95,1.7,.34);for(let x=112.8;x<119.6;x+=1.3)hump(x,2.93,793.75,1.8,.9,.4);for(const x of [113.2,114.4,117.7,118.9])hump(x,2.93,785.35,1.6,.6,.18);
    // the pond skinned over round its edge, open where the line goes out
    {const n=segments,p=[],c=[];for(let i=0;i<=n;i++){const j=i%n,ex=edge.getX(j+1),ez=-edge.getY(j+1),a=j/n*6.283,f=.995-(.13+.05*Math.sin(a*3+1)+.035*Math.sin(a*8)+.02*Math.sin(a*19))*Math.min(1,k*1.2)*(Math.cos(a)<-.7?.5:1);p.push(ex,.012,ez,ex*f,.006,ez*f)}
      for(let i=0;i<n;i++){const a=i*2;c.push(a,a+2,a+1,a+1,a+2,a+3)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(c);g.computeVertexNormals();if(g.attributes.normal.getY(0)<0){g.index.array.reverse();g.computeVertexNormals()}
      const uv=new Float32Array(p.length/3*2);g.setAttribute('uv',new T.BufferAttribute(uv,2));K.put(snowM,own(g),146,2.43,790)}
    for(const o of K.add(drift))if(o.material===iceM)o.castShadow=false};
  yield;
  // ---------- fires, smoke, glow ----------
  const c=document.createElement('canvas');c.width=c.height=64;
  const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32);for(let i=0;i<=8;i++)grad.addColorStop(i/8,`rgba(255,255,255,${(Math.cos(i/8*Math.PI)*.5+.5)**1.4})`);ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
  const soft=new T.CanvasTexture(c);
  function glow(x,y,z,color,opacity,w,h,add=false){const m=new T.SpriteMaterial({color,map:soft,opacity,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending}),s=new T.Sprite(m);s.scale.set(w,h,1);s.position.set(x,y,z);root.add(s);return s}
  const pool=(x,y,z,w,d,color)=>{const m=mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:soft,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,color,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),x,y,z);m.rotation.x=-Math.PI/2;m.visible=false;return m};
  for(const [x,y,z,w,d] of [[113.91,3.172,791.56,1.9,2.9],[117.8,3.158,787.15,2.2,.95],[117.8,3.172,791.8,2.2,.95],[117.36,3.172,790.62,1.1,1.1],[118.4,3.172,789.64,1.3,3.1],[125,2.375,785.9,2.9,1]]){
    const m=mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:soft,color:0x120a05,transparent:true,opacity:.6,depthWrite:false}),x,y,z);m.rotation.x=-Math.PI/2}
  fires[0].group=A.fire(1.3);fires[1].group=A.fire(.92);
  [camp,hearth].forEach(([x,y,z],i)=>{const f=fires[i];f.group.position.set(x,y+(i?.03:.06),z);f.group.visible=false;root.add(f.group);f.halo=glow(x,y+.5,z,0xff5a10,.1,i?1.7:2.4,i?1.5:2.2,true)});
  P.pools=[pool(125,2.385,784,7.5,7.5,0xff6a1c),pool(116,3.18,791,3,2.6,0xff6a1c),pool(114.14,3.17,785.6,2.6,3.6,0xffa04a),pool(117.86,3.17,785.6,2.6,3.6,0xffa04a),pool(116,2.96,784,7,3.4,0xffa860)];
  P.halos=[...P.lanterns.slice(0,2).map(([x,y,z])=>glow(x,y,z-.05,0xffa040,.16,.7,.7,true))];
  P.smoke=Array.from({length:14},(_,i)=>glow(i<8?116:125,8,784,0x9a9b9c,0,1,1));
  const embers=P.embers=new T.InstancedMesh(new T.SphereGeometry(.008,4,3),new T.MeshBasicMaterial({color:0xff9a3c}),28);embers.frustumCulled=false;root.add(embers);
  yield;
  // ---------- small life ----------
  const pose=new T.Object3D(),shoal=new T.InstancedMesh(new T.SphereGeometry(1,10,6).scale(.045,.06,.2),new T.MeshBasicMaterial({color:0x26281d}),8);shoal.frustumCulled=false;root.add(shoal);
  const spray=Array.from({length:4},()=>glow(146,3.2,798.8,0xd9f1ee,.24,1,1));
  P.detail=t=>{
    wave.offset.set(.028*t+.02*Math.sin(t*.37),-.095*t);lake.bumpScale=.036+.011*Math.sin(t*.52);
    const pondNear=Math.hypot(camera.position.x-146,camera.position.z-790)<34;shoal.visible=pondNear;
    if(pondNear){for(let j=0;j<8;j++){const a=t*(.19+.021*j)+j*2.4,r=1+j*.42;pose.position.set(146+r*Math.sin(a),2.08+.121*Math.sin(2*a),790+.66*r*Math.cos(a));
        pose.rotation.set(0,Math.atan2(Math.cos(a),-.66*Math.sin(a))+.15*Math.sin(t*8+j),0);pose.scale.setScalar(1);pose.updateMatrix();shoal.setMatrixAt(j,pose.matrix)}shoal.instanceMatrix.needsUpdate=true}
    spray.forEach((s,j)=>{s.visible=pondNear;if(!pondNear)return;const u=(t*.76+j*.25)%1;s.position.set(cedarX(799)+Math.sin(j*4)*.66,cedarLevel(799)+u*.81,799-u*.58);s.scale.setScalar(.44+u*1.25);s.material.opacity=.42*(1-u)});
    let n=0;fires.forEach((f,j)=>{if(f.k<.2)return;for(let i=0;i<(j?8:20);i++){const u=(t*(.3+i*.013)+i*.37)%1,h=j?.7:2.3;
        pose.position.copy(f.group.position);pose.position.x+=Math.sin(i*3+t*1.3+u*4)*(.1+u*(j?.05:.4));pose.position.y+=.2+u*h;pose.position.z+=Math.cos(i*5+t+u*3)*(.05+u*(j?.02:.3));
        pose.rotation.set(0,0,0);pose.scale.setScalar((1-u)*(.5+.5*((i*7)%5)/4));pose.updateMatrix();embers.setMatrixAt(n++,pose.matrix)}});
    embers.visible=n>0;embers.count=n;if(n)embers.instanceMatrix.needsUpdate=true};
  P.mist=Array.from({length:7},()=>glow(142+rand()*10,2.85+rand()*0.4,786+rand()*8,0xcddbd6,0,10,1.9));
  const dust=new T.BufferGeometry(),pts=new Float32Array(180*3);
  for(let i=0;i<pts.length;i+=3){pts[i]=105+rand()*49;pts[i+2]=780+rand()*32;pts[i+1]=G(pts[i],pts[i+2])+rand()*4}
  dust.setAttribute('position',new T.BufferAttribute(pts,3));
  const pollen=P.pollen=new T.Points(dust,new T.PointsMaterial({size:0.05,map:soft,transparent:true,depthWrite:false,color:0xffebaf}));root.add(pollen);
  const foam=new T.InstancedMesh(new T.SphereGeometry(1,5,3),new T.MeshBasicMaterial({color:0xc3dcd9,transparent:true,opacity:0.46,depthWrite:false}),76);
  root.add(foam);foam.frustumCulled=false;
  const matrix=new T.Matrix4(),streak=new T.Vector3();
  function flow(t){
    for(let i=0;i<foam.count;i++){
      const fall=i>37,z=fall?800-(i*0.31+t*1.75)%1.2:815-(i*1.51+t*1.25)%20;
      const x=cedarX(z)+Math.sin(i*56)*0.77;
      matrix.makeRotationX(fall?-1.05:-0.18);
      matrix.scale(streak.set(0.025,0.016,fall?0.24:0.14));
      matrix.setPosition(x,cedarLevel(z)+0.025,z);foam.setMatrixAt(i,matrix);
    }
    foam.instanceMatrix.needsUpdate=true;
  }
  P.flow=flow;P.foam=foam;P.hinge=hinge;
  yield;
  // A pair of cottontails. Pause and listen before hopping away in short bounds.
  function rabbit(x,z){
    const g=new T.Group();root.add(g);g.position.set(x,G(x,z),z);
    const fur=A.mat(0x80624a,{rough:1});
    const part=(a,b,d,w,h,l,m=fur)=>mesh(new T.SphereGeometry(1,10,8).scale(w,h,l),m,a,b,d,g);
    part(0,0.19,0,0.145,0.175,0.24);part(0,0.34,0.19,0.12,0.123,0.13);
    part(0,0.2,-0.23,0.061,0.06,0.072,A.mat(0xe8ddc9));
    for(const s of [-1,1]){
      part(s*0.061,0.528,0.14,0.034,0.16,0.047).rotation.set(-0.25,0,-0.19*s);
      part(s*0.096,0.363,0.25,0.016,0.018,0.016,dark);
      part(s*0.104,0.116,-0.083,0.075,0.108,0.13);
      part(s*0.068,0.06,0.14,0.033,0.066,0.081);
    }
    let phase=0,wait=0;
    return dt=>{
      const p=g.position,d=Math.hypot(wk.x-p.x,wk.z-p.z);g.visible=camera.position.distanceTo(p)<32;
      if(!g.visible)return;g.children[1].rotation.x=.1*Math.sin(time*3);
      if(!phase){
        if((wait-=dt)>0&&d>3)return;
        if(d<4)g.rotation.y=Math.atan2(p.x-wk.x,p.z-wk.z);
        else if(Math.hypot(x-p.x,z-p.z)>5)g.rotation.y=Math.atan2(x-p.x,z-p.z);
        else g.rotation.y+=rand()*3-1.5;
        phase=0.001;
      }
      const step=Math.min(1-phase,dt*2.9);
      phase+=step;p.x+=Math.sin(g.rotation.y)*step*0.78;p.z+=Math.cos(g.rotation.y)*step*0.78;
      p.y=G(p.x,p.z)+0.21*Math.sin(Math.PI*phase);
      if(phase>=1){phase=0;wait=d<4?0.03:1+rand()*5}
    };
  }
  const hares=[rabbit(111,783),rabbit(132,797)];
  P.hares=hares;
  yield;
  // The line has no timer to beat. A fish stays until you reel it in.
  const tackle=new T.Group();root.add(tackle);tackle.position.set(140,2.68,790);
  const rod=mesh(new T.CylinderGeometry(0.006,0.021,2.6,8),dark,1.33,1.49,0.24,tackle);
  rod.rotation.z=-1.07;
  const float=mesh(new T.SphereGeometry(0.074,12,8),red,5,-0.22,0.24,tackle);
  const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(2.47,2.11,0.24),new T.Vector3(5,-0.22,0.24)]),new T.LineBasicMaterial({color:0xd0d8c7,transparent:true,opacity:0.58}));
  tackle.add(line);
  const ripple=mesh(new T.RingGeometry(0.95,1,36),new T.MeshBasicMaterial({transparent:true,depthWrite:false,color:0xd9efed}),5,-0.23,0.24,tackle);
  ripple.rotation.x=-Math.PI/2;
  function fish(){
    if(!docked())cast=null;
    tackle.visible=!!cast;if(!cast)return;
    const bite=time>=cast.bite,e=(time*(bite?1.8:0.6))%1;
    const u=Math.min(1,(time-cast.start)*1.6);
    float.position.x=2.47+2.53*u;
    ripple.visible=u===1;
    rod.rotation.z=-1.07+.12*Math.sin(u*Math.PI)+(bite?.04*Math.sin(time*13):0);
    float.position.y=2.33*(1-u)+1.08*Math.sin(Math.PI*u)-0.22+Math.sin(time*3)*0.024-(bite?0.13*Math.sin(e*Math.PI):0);
    const a=line.geometry.attributes.position;a.setXYZ(0,1.33-1.3*Math.sin(rod.rotation.z),1.49+1.3*Math.cos(rod.rotation.z),.24);a.setXYZ(1,float.position.x,float.position.y,.24);a.needsUpdate=true;
    ripple.scale.setScalar(0.08+e*(bite?0.56:0.29));ripple.material.opacity=0.7*(1-e);
  }
  P.fish=fish;
  P.snow(pack());light(0);
  }
  // ---------- light and smoke, every frame ----------
  function light(dt){const C=A.U.uCl.value,K=A.U.uCc.value,t=time,h=townHour(),dusk=h>=16.6||h<7.6,k=pack();
    fires.forEach((f,i)=>{f.k+=((f.lit?1:0)-f.k)*Math.min(1,dt*(f.lit?1.4:2.2));if(!f.lit&&f.k<.02)f.k=0;
      const fl=.86+.09*Math.sin(t*9.1+i)+.07*Math.sin(t*14.3+2*i)+.05*Math.sin(t*23.7);f.group.visible=f.halo.visible=f.k>0;f.now=f.k*fl;
      f.group.scale.setScalar(.35+.65*f.k);for(const m of f.group.children)m.material.uniforms.uOn.value=Math.min(1,f.k*1.6);f.halo.material.opacity=(dusk?.13:.05)*f.now;
      const [x,y,z]=i?hearth:camp;C[i?0:1].set(x+.03*Math.sin(t*11),y+.5+.04*Math.sin(t*13+i),z-(i?.34:0),(i?3.4:3.8)*f.now);K[i?0:1].set(1,.52,.21,i?1:0)});
    // lanterns from dusk to eleven and before dawn; the lamps' glass pale by day
    P.dusk=(P.dusk??0)+((dusk&&(h<23.2&&h>12||h>5.6&&h<12)?1:0)-(P.dusk??0))*Math.min(1,dt*.8+(dt?0:1));const q=P.dusk;
    P.lanterns.forEach(([x,y,z],i)=>{C[2+i].set(x,y-.02,z,(i<2?1.5:1.35)*q);K[2+i].set(1,.68,.38,i<2?0:1)});C[5].set(113.6,4.1,789.62,1*q);K[5].set(1,.7,.42,1);
    P.lamp.color.setRGB(.42+.58*q,.38+.47*q,.32+.3*q);P.halos.forEach(s=>s.material.opacity=.2*q);
    const inside=Math.min(1,q*.8+fires[1].now*.7),day=dusk?1:.25,pools=[fires[0].now*.42*(dusk?1:.4),fires[1].now*.16,inside*.16*day,inside*.16*day,q*.1];P.glass.emissiveIntensity=dusk?inside*1.5:0;P.glass.opacity=.2+(dusk?.22*inside:0);P.pools.forEach((m,i)=>{m.visible=pools[i]>.005;m.material.opacity=pools[i]});
    const lum=typeof DAY==='object'&&DAY&&DAY.lum!==undefined?Math.max(.12,Math.min(1,DAY.lum)):dusk?.35:.9;
    P.smoke.forEach((s,i)=>{const f=fires[i<8?1:0],n=i<8?8:6;s.visible=f.k>.15;if(!s.visible)return;const u=(t*(i<8?.13:.2)+(i%8)/n)%1;
      if(i<8){s.position.set(116+u*u*2.6+.1*Math.sin(t+i),8.55+u*4.4,792.86+.3*Math.sin(t*.4+u*3));s.scale.setScalar(.35+u*2.4)}else{s.position.set(125+u*u*1.1+.1*Math.sin(t+i*2),3.3+u*3.2,784+.25*Math.sin(t*.5+i+u*2));s.scale.setScalar(.4+u*1.6)}
      s.material.color.setScalar(.72*lum);s.material.opacity=f.k*Math.min(1,u*5)*(1-u)**1.3*(i<8?.42:.26)});
    treadU.uPk.value=Math.min(1,k*1.25);P.warm.visible=k<.3}
  let cast=null,soundT=0,callT=0;
  const docked=()=>bar.seat?.sp.kind==='dock'&&wk.sit;
  function seated(){
    if(!docked())return null;
    if(!cast)return {lbl:'Cast line',run(){cast={start:time,bite:time+6+rand()*12};toast('Watch the float. Walk to stand up.')}};
    return {lbl:time>=cast.bite?'Reel & release':'Reel in',run(){
      if(time>=cast.bite)toast('You released a '+['bluegill','yellow perch','smallmouth bass'][Math.floor(rand()*3)]+'.','good');
      cast=null;
    }};
  }
  function sleep(){
    const mins=(420-dnMin(dn.t)+1440)%1440;
    dn.t+=(mins||1440)*60000;dnSave();dn.uiT=0;
    for(const f of fires)f.lit=false;
    toast('Morning at Cedar Creek · 7 AM');
  }
  function pitch(){town.tent=!town.tent;town.sig++;toast(town.tent?'Tent up. Sleep at the open end.':'Tent packed.')}
  function sit(sp){barSitDown({sp,R:null})}
  function use(){
    if(wk.x<90||wk.x>160||wk.z<775||wk.z>840||wk.swim)return null;
    const near=(x,z,d)=>Math.hypot(wk.x-x,wk.z-z)<d;
    if(near(113.91,791.56,1.65))return {lbl:'Sleep to 7 AM',run:sleep};
    if(town.tent&&near(128,783.8,1.21))return {lbl:'Sleep to 7 AM',run:sleep};
    if(near(128,785,2.1))return {lbl:town.tent?'Pack tent':'Pitch tent',run:pitch};
    for(const f of fires)if(near(f.x,f.z,1.75))return {lbl:f.lit?'Put out fire':'Light fire',run(){f.lit=!f.lit}};
    for(const sp of seats)if(near(sp.x,sp.z,1.32)&&Math.abs(wk.y-sp.y)<1.1)
      return {lbl:sp.kind==='dock'?'Sit & fish':'Sit on '+sp.kind,run:()=>sit(sp)};
    return null;
  }
  $('#cedarGo').onclick=()=>{
    showMenu(false);if(bench.on||pbS.hold)return;
    if(wk.sit)barStand();tpSet({x:116,z:780.4});tpGo('foot',true);wk.yaw=wk.view=0;
    toast(shown===2?'Cedar Creek · Cabin ahead. Follow the gold markers right for camp and fishing.':'Cedar Creek · Getting the cabin ready. It appears here in a moment.','',6000);
  };
  $('#cedarSit').onclick=()=>{
    showMenu(false);
    if(wk.sit){barStand();return}
    if(!ctxFoot()||wk.swim||!wk.ground||pbS.hold)return toast('Stand on dry ground with empty hands.');
    const sp=seats.find(s=>Math.hypot(s.x-wk.x,s.z-wk.z)<1.2);
    sit(sp||{x:wk.x,y:wk.y-0.42,z:wk.z,yaw:wk.yaw,sit:1,kind:'ground'});
  };
  function audio(dt){
    if(!snd?.ready||!snd.amb||!snd.noise||!actx||actx.state!=='running')return;
    callT-=dt;
    if((soundT-=dt)>0)return;
    soundT=0.42;
    const dist=(x,z)=>Math.hypot(camera.position.x-x,camera.position.z-z);
    if(dist(146,799)<45){
      const {out,t}=plsIceOut(146,799,0.36/(1+dist(146,799)*0.22));
      plsNoise(out,t,'bandpass',1400+rand()*260,1100,0.47,2,0.66);
      plsNoise(out,t,'lowpass',440,360,0.6,1.6,0.43);
    }
    for(const f of fires)if(f.lit&&dist(f.x,f.z)<12){
      const {out,t}=plsIceOut(f.x,f.z,0.24/(1+dist(f.x,f.z)*0.48));
      plsNoise(out,t,'lowpass',720,220,0.6,1.3,0.7);
      for(let i=0;i<3;i++)plsNoise(out,t+rand()*0.4,'highpass',1500,3600,1,0.026+rand()*0.07,rand()*0.65);
    }
    if(callT<=0&&dist(122,799)<47){
      callT=14+rand()*24;
      const night=townHour()<5||townHour()>=19;
      const {out,t}=plsIceOut(113+rand()*26,803+rand()*11,0.027);
      for(const k of [0,1,2]){
        const at=t+k*(night?0.5:0.16),len=night?0.39:0.11;
        const o=actx.createOscillator(),gain=sndGain(0,out);o.connect(gain);
        o.frequency.setValueAtTime(night?435:2700+k*140,at);
        o.frequency.exponentialRampToValueAtTime(night?336:2120,at+len);
        gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(0.6,at+len*0.21);
        gain.gain.exponentialRampToValueAtTime(0.001,at+len);o.start(at);o.stop(at+len);
      }
    }
  }
  // Shown only when the card has it all (Dec 21: the owner's PC took 23 s over its shaders in the background, and
  // arriving meanwhile froze 4.9 s, the first draw waiting behind them). Its shaders and pictures are made, then each
  // part is drawn once out of sight, a few milliseconds' worth a frame, then the place appears. Behind the loading cover the load does this
  // itself, and the quick start builds its shaders before its first picture. shown: 0 being made, 1 drawing ahead, 2 in
  let close=false,idle=0,snowT=0,shown=0,ahead=null,making=null,makeT=0;
  const loading=()=>typeof LOADP==='object'&&!LOADP.done&&typeof loadLate==='function'&&!PHONE&&!!LOADP.gameT;
  function ready(){
    if(typeof gpuWarm!=='function'||!LOADP.done&&!loading()){scene.add(root);shown=2;return}
    // (behind the loading cover the near world's step draws it, unless that is under way already: then as in play)
    if(!LOADP.done){scene.add(root);gpuWarm(root).then(()=>{if(!loadLate()){shown=2;return}
      ahead={all:[],R:{last:performance.now()},rest:3};root.traverse(o=>{if(o.isMesh||o.isPoints||o.isLine||o.isSprite)ahead.all.push(o)});shown=1});return}
    const t0=performance.now(),look=R=>{if(warmPend(root)===2&&performance.now()-t0<60000)return setTimeout(look,250,R);
      scene.add(root);ahead={all:[],R,rest:3};root.traverse(o=>{if(o.isMesh||o.isPoints||o.isLine||o.isSprite)ahead.all.push(o)});shown=1};
    warmSlow(root,'Cedar Creek',()=>close).then(look,()=>look())}
  function drawAhead(near){
    root.visible=true;ahead.now=near;
    if(aheadStep(ahead,o=>{const up=[];for(let p=o.parent;p&&p!==root;p=p.parent)if(!p.visible){p.visible=true;up.push(p)}try{warmNearOne(o)}catch(e){}for(const p of up)p.visible=false},o=>o)){pfMark('Cedar Creek drawn unseen',ahead.t,aheadSay(ahead));shown=2}
    root.visible=false}
  function tick(dt){
    const inWoods=ctxFoot()&&wk.x>88&&wk.x<165&&wk.z>769&&wk.z<843;
    if(document.body.classList.contains('cedar-woods')!==inWoods)document.body.classList.toggle('cedar-woods',inWoods);
    if(!docked())cast=null;
    const p=camera.position,near=close=Math.hypot(p.x-102,p.z-803)<165;
    // (built out of sight a quarter minute into play, or when you get here first, then shown once it is ready: below)
    // (and after the Victorian house if that is coming in: one at a time, the nearer first)
    if(!built){if(!near&&!loading()&&!(typeof LOADP==='object'&&LOADP.done&&(idle+=dt)>15&&!(typeof victorian==='object'&&victorian.S.busy)))return;making=build();makeT=performance.now()}
    if(making){const t0=performance.now(),slow=typeof gpuWarm==='function'&&(LOADP.done||loading());let r;
      do r=making.next();while(!r.done&&!(slow&&performance.now()-t0>(LOADP.done?3:12)));
      if(!r.done)return;making=null;root.visible=false;if(slow)pfMark('Cedar Creek built',makeT);ready()}
    if(shown<2){if(shown&&LOADP.done)drawAhead(near);return}
    root.visible=near;if(!near)return;
    time+=dt;A.FU.uT.value=time%600;light(dt);P.detail(time);
    if((snowT-=dt)<0){snowT=3;P.snow(pack());const d=seasonDay();P.xmas.visible=P.wreath.visible=d>=335||d<=6}
    const open=Math.hypot(wk.x-116,wk.z-787.7)<2.85,hinge=P.hinge;
    hinge.rotation.y=T.MathUtils.damp(hinge.rotation.y,open?1.62:0,open?5:3,dt);
    if(Math.abs(wk.z-787.7)<.9&&Math.abs(wk.x-116)<1)hinge.rotation.y=Math.max(hinge.rotation.y,1.5);
    P.tent.visible=town.tent;P.roll.visible=!town.tent;P.fish();
    P.foam.visible=Math.hypot(p.x-146,p.z-799)<65;
    if(P.foam.visible)P.flow(time);
    const h=townHour(),fog=0.04+0.24*Math.max(0,1-Math.abs(h-6)/3)+weather.r*0.09,pollen=P.pollen;
    P.mist.forEach((s,i)=>{s.position.x=146+Math.sin(time*0.057+i)*5;s.material.opacity=fog});
    pollen.visible=weather.r<0.2&&h>6&&h<19&&seasonDay()>82&&seasonDay()<285;
    pollen.position.set(Math.sin(time*0.17)*1.6,Math.sin(time*0.29)*0.31,Math.cos(time*0.14)*1.3);
    for(const step of P.hares)step(Math.min(dt,0.1));
    audio(dt);
  }
  return {tick,use,seated,root,fires,kit:P,get shown(){return shown===2},making:()=>loading()&&!shown};
})();
