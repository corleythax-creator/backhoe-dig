// Corley's Island: winter on the lake and the walks. Once the bay in front of the Landing is frozen hard enough to bear
// (lake.js lkSheetAt), the town clears a rink on it: an oval of dark, scratched ice with the shoveled snow banked round
// it, benches to lace up on and strings of bulbs lit after dark. People come down the bank, put their skates on, skate laps
// counter-clockwise (pushing, gliding, leaning into the turns, giving each other and you room), stand a while, and go home;
// children sled down the bank beside it and drag their sleds back up; and off the pier's end others sit on buckets over
// holes in the ice by a plank shanty, jigging. After a snowfall, people in the neighborhoods shovel their front walks
// and the sidewalk before their houses, morning and late afternoon, and the walks they did stay clear until it snows again.
// High and Ultra only (the crowds' own movements, winterclips.js), nothing saved, nothing made before the game is
// loaded and you are near. Tuning winterLife (0 none). wnTick runs at the end of the townsfolk's (townfolk.js tfTick);
// each person here has p.wn (what they are at) and p.path set, so the town's other plans leave them be.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.

const wn={st:0,t:0,people:[],spawnT:0,jobs:[],im:{},clods:[],filled:0};
const WN_RINK={x:-36,z:531,a:15.2,b:8.8,gate:0.86},WN_ICE=()=>WATER+0.05;
// ---------- what they wear, ride and hold ----------
// Each is one small merged mesh with its colours in its corners, drawn as instances in one shared material
function wnKit(){const L=[],O=new THREE.Object3D();O.rotation.order='YXZ';
  const add=(g,c,x,y,z,rx,ry,rz)=>{O.position.set(x||0,y||0,z||0);O.rotation.set(rx||0,ry||0,rz||0);O.updateMatrix();if(!g.attributes.normal)g.computeVertexNormals();if(g.index)g=g.toNonIndexed();g.deleteAttribute('uv');g.applyMatrix4(O.matrix);
    const k=new THREE.Color(c),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([k.r,k.g,k.b],i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));L.push(g)};
  // a round bar through points (V3s), r thick
  const rod=(P,r,c,seg,sides,closed)=>add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(p=>new THREE.Vector3(...p)),!!closed,'centripetal'),seg||P.length*4,r,sides||8,!!closed),c);
  // a board with its edges eased, w x h x d
  const board=(w,h,d,c,x,y,z,rx,ry,rz)=>{const e=Math.min(w,h,d)*0.3,s=new THREE.Shape(),X=w/2-e,Z=d/2-e;s.moveTo(-X,-Z-0);s.lineTo(X,-Z);s.lineTo(X,Z);s.lineTo(-X,Z);s.closePath();
    const g=new THREE.ExtrudeGeometry(s,{depth:Math.max(0.001,h-2*e),bevelEnabled:true,bevelSize:e,bevelThickness:e,bevelSegments:2});g.translate(0,0,-(h-2*e)/2);g.rotateX(-Math.PI/2);add(g,c,x,y,z,rx,ry,rz)};
  const lathe=(P,c,seg,x,y,z,rx,ry,rz)=>add(new THREE.LatheGeometry(P.map(p=>new THREE.Vector2(...p)),seg||20),c,x,y,z,rx,ry,rz);
  // rings of points joined up: S [z along, half width, y low, y high, roundness]
  const loft=(S,c,o)=>{const n=20,P=[],I=[];for(const [z,w,a,b,e] of S)for(let i=0;i<n;i++){const t=i/n*Math.PI*2,C=Math.cos(t),s=Math.sin(t),k=e||0.7;P.push(Math.sign(C)*Math.pow(Math.abs(C),k)*w,(a+b)/2+Math.sign(s)*Math.pow(Math.abs(s),k)*(b-a)/2,z)}
    for(let j=0;j<S.length-1;j++)for(let i=0;i<n;i++){const p=j*n+i,q=j*n+(i+1)%n;I.push(p,q,p+n,q,q+n,p+n)}
    for(const [j,f] of [[0,0],[S.length-1,1]]){const m=P.length/3,[z,,a,b]=S[j];P.push(0,(a+b)/2,z);for(let i=0;i<n;i++){const p=j*n+i,q=j*n+(i+1)%n;f?I.push(p,q,m):I.push(q,p,m)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();add(g,c,o&&o[0],o&&o[1],o&&o[2],o&&o[3],o&&o[4],o&&o[5])};
  const done=()=>{let n=0;for(const g of L)n+=g.attributes.position.count;const G=new THREE.BufferGeometry();for(const k of ['position','normal','color']){const A=new Float32Array(n*3);let o=0;for(const g of L){A.set(g.attributes[k].array,o);o+=g.attributes[k].array.length}G.setAttribute(k,new THREE.BufferAttribute(A,3))}
    for(const g of L)g.dispose();G.computeBoundingSphere();return G};
  return {add,rod,board,lathe,loft,done}}
// a skate, for the left or the right foot alike: y 0 at the ice, the ankle over z 0, the toe ahead (+z). A leather boot
// up over the ankle, laced, on a heel and sole, and a steel blade in its stanchions; k 'f' a figure skate (white, a
// curved blade with a pick), 'h' a hockey skate (black, a moulded holder, no pick)
const WN_UP=0.082;   // how far the skates lift whoever wears them
function wnSkateGeo(k){const K=wnKit(),f=k==='f',boot=f?0xe9e6df:0x17181b,sole=f?0x3a2a20:0xd8dadc,steel=0xc4cad0,lace=f?0xf7f5f0:0xe8e8e6,U=WN_UP;
  // the foot of the boot, heel to toe, then its shaft
  K.loft([[-0.085,0.026,U+0.012,U+0.085],[-0.07,0.038,U+0.008,U+0.115],[-0.03,0.042,U+0.006,U+0.13],[0.03,0.045,U+0.006,U+0.14],[0.085,0.049,U+0.006,U+0.116],[0.13,0.05,U+0.006,U+0.104],[0.165,0.042,U+0.008,U+0.09],[0.188,0.022,U+0.014,U+0.066]],boot);
  K.loft([[-0.155,0.054,-0.06,0.05,0.9],[-0.13,0.05,-0.056,0.045,0.9],[-0.05,0.046,-0.058,0.05,0.85],[0.02,0.043,-0.066,0.062,0.85]],boot,[0,U+0.075,-0.02,Math.PI/2]);
  // the tongue and the laces up the front, the collar's rolled top
  for(let i=0;i<5;i++){const t=i/5,y=U+0.128+t*0.118,z=0.066-t*0.038-(i<1?-0.018:0);K.rod([[-0.026,y,z-0.012],[0,y+0.004,z+0.006],[0.026,y,z-0.012]],0.0035,lace,6,5)}
  const top=U+0.23;K.rod([0,1,2,3,4,5,6,7].map(i=>{const a=i/8*Math.PI*2;return [Math.cos(a)*0.052,top-0.002,-0.024+Math.sin(a)*0.056]}),0.008,f?0xd9d4ca:0x2c2e33,28,7,true);
  // sole and heel (or the moulded holder)
  if(f){K.loft([[-0.088,0.03,U-0.006,U+0.012],[-0.03,0.036,U-0.006,U+0.012],[0.08,0.045,U-0.006,U+0.01],[0.16,0.036,U-0.006,U+0.012],[0.186,0.018,U,U+0.014]],sole);K.board(0.052,0.026,0.062,sole,0,U-0.016,-0.054);
    for(const [z,h] of [[-0.055,U-0.03],[0.085,U-0.006]]){K.board(0.012,h-0.022,0.05,steel,0,(h+0.022)/2,z);K.board(0.05,0.004,0.06,steel,0,h,z)}}
  else for(const [z,w] of [[-0.05,0.07],[0.095,0.085]])K.loft([[-0.04,w*0.16,0,w*0.7],[0.03,w*0.22,0,w*0.8],[U-0.026,w*0.5,-w*0.1,w*0.95]],sole,[0,0.028,z-w*0.42,-Math.PI/2]);
  // the blade: 4 mm of steel with its rocker, the pick at a figure skate's toe
  {const s=new THREE.Shape(),a=-0.125,b=f?0.195:0.18;s.moveTo(a,0.012);s.quadraticCurveTo(a+0.02,0.001,a+0.06,0);s.lineTo(b-0.07,0);
    if(f){s.quadraticCurveTo(b-0.035,0.001,b-0.018,0.007);for(let i=0;i<3;i++){s.lineTo(b-0.012+i*0.004,0.006+i*0.008);s.lineTo(b-0.014+i*0.005,0.013+i*0.008)}s.lineTo(b-0.006,0.034)}else{s.quadraticCurveTo(b-0.02,0.002,b,0.022);s.lineTo(b-0.004,0.032)}
    s.lineTo(a+0.01,0.03);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:0.004,bevelEnabled:false,curveSegments:8});g.translate(0,0,-0.002);g.rotateY(-Math.PI/2);K.add(g,steel)}
  return K.done()}
// a wooden sled on steel runners: five ash slats on two bearers, the runners swept up to the front, a steering bar
function wnSledGeo(){const K=wnKit(),ash=[0xb98a52,0xc2935b,0xb58348,0xbf8f58,0xb28045],red=0x9c1f1a,H=0.19;
  for(let i=0;i<5;i++)K.board(0.066,0.014,1.02,ash[i],(i-2)*0.078,H,-0.02);for(const z of [-0.36,0.0,0.33])K.board(0.4,0.022,0.045,0x8d6236,0,H-0.018,z);
  for(const s of [-1,1]){const x=s*0.185;K.rod([[x,0.012,-0.6],[x,0.008,-0.3],[x,0.006,0.1],[x,0.012,0.38],[x,0.05,0.53],[x,0.13,0.6],[x,0.19,0.57],[x*0.93,0.195,0.5]],0.0085,red,40,7);
    for(const z of [-0.36,0.0,0.33]){K.rod([[x,0.008,z-0.05],[x*0.97,0.1,z-0.012],[x*0.94,H-0.028,z]],0.007,red,8,6);K.rod([[x,0.008,z+0.05],[x*0.97,0.1,z+0.012],[x*0.94,H-0.028,z]],0.007,red,8,6)}}
  K.board(0.56,0.02,0.05,ash[1],0,H+0.018,0.47);K.rod([[-0.17,H,0.55],[0,H,0.6],[0.17,H,0.55]],0.008,red,12,7);
  return K.done()}
// a snow shovel, its grip at the origin's end: the shaft runs down -y from the D grip (y 0.72) to the blade (y -0.72), the
// blade's scoop facing +z; laid along the clip's own shovel (Human Forge's prop) by winter.js
function wnShovelGeo(){const K=wnKit(),wood=0xa77b48,blue=0x274a78;
  K.rod([[0,0.6,0],[0,0.1,0],[0,-0.42,0]],0.0155,wood,8,10);K.lathe([[0.017,-0.03],[0.022,-0.02],[0.022,0.03],[0.017,0.04]],0x1c1d20,12,0,0.6,0);
  K.rod([[0,0.63,0],[-0.05,0.67,0],[-0.058,0.74,0],[0,0.752,0],[0.058,0.74,0],[0.05,0.67,0]],0.0105,0x1c1d20,30,8,true);
  // the blade: a curved sheet with ribs, a steel wear strip along its edge
  const W=0.23,H=0.36,P=[],I=[],nx=12,ny=8;for(const f of [0,1])for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const u=i/nx*2-1,v=j/ny;P.push(u*W*(0.93+0.07*v),-0.4-v*H,0.075*Math.sin(v*1.9)*(1)-0.02+u*u*0.035*(1-v*0.5)-f*0.006)}
  const m=(nx+1)*(ny+1);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;I.push(a,c,b,b,c,d,m+a,m+b,m+c,m+b,m+d,m+c)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();K.add(g,blue);
  for(const x of [-0.13,0,0.13])K.rod([0.02,0.3,0.6,0.92].map(v=>[x,-0.4-v*H,0.075*Math.sin(v*1.9)-0.012+(x/W)**2*0.035*(1-v*0.5)]),0.0055,0x31578a,10,5);
  K.board(W*2,0.03,0.006,0xb9bec4,0,-0.4-H+0.012,0.053);K.lathe([[0.017,-0.05],[0.026,-0.04],[0.026,0.05],[0.017,0.07]],blue,12,0,-0.41,-0.004);
  return K.done()}
// the short rod an ice fisher jigs: the cork grip at the origin, the blank running out along +z, its reel under it
function wnRodGeo(){const K=wnKit();K.lathe([[0,-0.12],[0.012,-0.118],[0.0145,-0.09],[0.012,-0.03],[0.0135,0.05],[0.009,0.085],[0.004,0.09]],0xb98f5e,12,0,0,0,Math.PI/2);
  K.rod([[0,0,0.08],[0,0.002,0.35],[0,-0.004,0.62]],0.0032,0x20242a,10,6);for(const z of [0.2,0.36,0.5,0.62])K.rod([[0,-0.002,z],[-0.006,-0.012,z],[0,-0.018,z],[0.006,-0.012,z]],0.0012,0xc9ced3,10,4,true);
  K.lathe([[0,-0.014],[0.021,-0.013],[0.021,-0.009],[0.012,-0.007],[0.012,0.007],[0.021,0.009],[0.021,0.013],[0,0.014]],0x2f5f9e,16,0,-0.038,0.0,0,0,Math.PI/2);K.rod([[0,-0.004,0],[0,-0.03,0]],0.004,0x2b2d30,3,6);K.rod([[0.02,-0.038,0],[0.034,-0.05,0.012],[0.044,-0.05,0.012]],0.0028,0x9aa0a6,6,5);
  return K.done()}
// a bucket turned into a seat: white plastic with its ribs, a padded lid, the wire handle down
function wnBucketGeo(){const K=wnKit();K.lathe([[0,0],[0.132,0],[0.135,0.006],[0.147,0.3],[0.153,0.302],[0.153,0.312],[0.148,0.314],[0.149,0.334],[0.156,0.336],[0.156,0.346],[0.15,0.348],[0.152,0.385],[0,0.385]],0xe6e6e0,28);
  K.lathe([[0,0.385],[0.158,0.385],[0.166,0.395],[0.168,0.415],[0.158,0.434],[0.12,0.442],[0,0.444]],0x3c4636,28);K.rod([[-0.157,0.33,0],[-0.13,0.2,0.1],[-0.05,0.13,0.155],[0.05,0.13,0.155],[0.13,0.2,0.1],[0.157,0.33,0]],0.003,0x9aa0a4,24,5);return K.done()}

// a clump of thrown snow
function wnClodGeo(){const g=new THREE.IcosahedronGeometry(1,1),P=g.attributes.position;for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),r=0.8+0.35*Math.abs(Math.sin(x*7.1+y*3.3)*Math.cos(z*5.7-x*2.1));P.setXYZ(i,x*r,y*r*0.8,z*r)}g.computeVertexNormals();return g}
function wnAugerGeo(){const K=wnKit(),st=0xb03a24;K.rod([[0,0.05,0],[0,0.95,0]],0.011,0xa9aeb3,2,8);K.rod([[0,0.95,0],[0.11,0.98,0],[0.13,1.08,0],[0.11,1.18,0],[0,1.21,0],[0,1.3,0]],0.0105,st,26,8);K.lathe([[0,0],[0.03,0.004],[0.036,0.02],[0.03,0.036],[0,0.04]],0x1c1d20,12,0,1.29,0);
  // the flights
  const P=[],I=[],n=60;for(let i=0;i<=n;i++){const a=i/n*Math.PI*2*3.2,y=0.02+i/n*0.52;P.push(Math.cos(a)*0.012,y,Math.sin(a)*0.012,Math.cos(a)*0.088,y-0.012,Math.sin(a)*0.088);if(i<n){const k=i*2;I.push(k,k+1,k+2,k+1,k+3,k+2)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();K.add(g,st);return K.done()}
function wnPerchGeo(){const K=wnKit();K.loft([[-0.13,0.004,-0.03,0.03],[-0.1,0.008,-0.012,0.012],[-0.05,0.018,-0.026,0.024],[0.02,0.024,-0.036,0.034],[0.08,0.02,-0.028,0.026],[0.125,0.006,-0.008,0.008]],0x8a8a3a,[0,0.024,0,0,0,Math.PI/2]);return K.done()}
// what is drawn many times: [the shape, how many at most]
const WN_IM={skf:[()=>wnSkateGeo('f'),30],skh:[()=>wnSkateGeo('h'),30],sled:[wnSledGeo,4],shovel:[wnShovelGeo,5],rod:[wnRodGeo,5],bucket:[wnBucketGeo,5],clod:[wnClodGeo,120],
  line:[()=>new THREE.CylinderGeometry(1,1,1,5).toNonIndexed(),16]};
const WN_O=new THREE.Object3D(),WN_M=new THREE.Matrix4(),WN_V=[0,1,2,3,4,5,6,7].map(()=>new THREE.Vector3());WN_O.rotation.order='YXZ';
function wnColor(g,c){if(g.attributes.color)return g;const k=new THREE.Color(c),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([k.r,k.g,k.b],i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));g.deleteAttribute('uv');return g}
function wnMat(){return wn.mat||(wn.mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.5,envMap:skyEnv,envMapIntensity:0.5,side:THREE.DoubleSide}))}
function wnPut(k,m){const I=wn.im[k];if(I&&I.count<WN_IM[k][1])I.setMatrixAt(I.count++,m)}
// a thin line (a rope, a fishing line) r thick from a to b
function wnLine(a,b,r){const d=WN_V[7].subVectors(b,a),l=d.length();if(l<0.01)return;WN_O.position.copy(a).addScaledVector(d,0.5);WN_O.quaternion.setFromUnitVectors(WN_V[6].set(0,1,0),d.divideScalar(l));WN_O.scale.set(r,l,r);WN_O.updateMatrix();wnPut('line',WN_O.matrix)}

// ---------- the rink, its benches and lights, and the shanty: made once, a piece a frame ----------
function wnRnd(s){return ()=>{s=(s*16807)%2147483647;return s/2147483647}}
// where the rim runs: angle a, how far out k (1 the edge of the ice)
function wnRim(a,k){const R=WN_RINK,w=1+0.018*Math.sin(a*3+1)+0.012*Math.sin(a*7+2);return [R.x+Math.cos(a)*R.a*k*w,R.z+Math.sin(a)*R.b*k*w]}
// the cleared ice, painted once: dark and glassy, milky where the snow froze into it, crossed by a crack or two and by
// thousands of fine blade marks, thickest along the laps; its edge ragged where the shovels stopped
function wnIceCanvas(){const W=1024,H=620,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),R=wnRnd(9127),R0=WN_RINK,px=W/((R0.a+1)*2),PX=(X,Z)=>[(X-R0.x+R0.a+1)*px,(Z-R0.z+R0.b+1)*px*H/((R0.b+1)*2*px)];
  x.beginPath();for(let i=0;i<=140;i++){const a=i/140*Math.PI*2,k=1.0+0.012*Math.sin(i*2.3)+0.015*R(),[X,Z]=wnRim(a,k),q=PX(X,Z);i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1])}x.closePath();x.save();x.clip();
  x.fillStyle='#6c8794';x.fillRect(0,0,W,H);
  for(let i=0;i<260;i++){const X=R()*W,Y=R()*H,r=20+R()*90,g=x.createRadialGradient(X,Y,0,X,Y,r),d=R()<0.55;g.addColorStop(0,d?'rgba(84,112,126,0.2)':'rgba(206,220,228,0.15)');g.addColorStop(1,'rgba(150,170,180,0)');x.fillStyle=g;x.fillRect(X-r,Y-r,r*2,r*2)}
  // cracks: a white hairline with a paler plane falling away beside it
  for(let i=0;i<9;i++){let X=R()*W,Y=R()*H,a=R()*6.28;x.beginPath();x.moveTo(X,Y);for(let j=0;j<26;j++){a+=(R()-0.5)*0.7;X+=Math.cos(a)*17;Y+=Math.sin(a)*17;x.lineTo(X,Y)}x.strokeStyle='rgba(228,238,242,0.16)';x.lineWidth=6;x.stroke();x.strokeStyle='rgba(240,247,250,0.6)';x.lineWidth=1.1;x.stroke()}
  // the blades' marks: long shallow arcs the way the laps go, short scrapes of turning and stopping
  for(let i=0;i<5200;i++){const a=R()*6.283,k=Math.sqrt(0.06+0.86*R()),lap=R()<0.8,[X,Z]=wnRim(a,k*0.97),[X2,Z2]=wnRim(a-0.1,k*0.97);let th=Math.atan2(Z2-Z,X2-X)+(lap?(R()-0.5)*0.55:R()*6.28);const q=PX(X,Z),l=lap?14+R()*62:3+R()*10,b=(R()-0.5)*(lap?0.28:1.2);
    const mx=q[0]+Math.cos(th)*l/2-Math.sin(th)*l*b,my=q[1]+Math.sin(th)*l/2+Math.cos(th)*l*b;x.beginPath();x.moveTo(q[0],q[1]);x.quadraticCurveTo(mx,my,q[0]+Math.cos(th)*l,q[1]+Math.sin(th)*l);x.strokeStyle=`rgba(240,246,250,${(0.1+R()*0.3).toFixed(2)})`;x.lineWidth=0.5+R()*0.7;x.stroke()}
  // snow left by the shovels, in thin windrows and dust toward the rim
  for(let i=0;i<900;i++){const a=R()*6.283,k=1-Math.pow(R(),2.2)*0.3,[X,Z]=wnRim(a,k),q=PX(X,Z),r=2+R()*9*(k-0.6)*2.5;x.fillStyle=`rgba(236,241,246,${(0.08+0.4*Math.max(0,k-0.8)*3*R()).toFixed(2)})`;x.beginPath();x.ellipse(q[0],q[1],r*1.8,r*0.7,R()*3,0,6.3);x.fill()}
  x.restore();return c}
function wnIceMesh(){const R=WN_RINK,t=new THREE.CanvasTexture(wnIceCanvas());t.anisotropy=8;const g=new THREE.PlaneGeometry((R.a+1)*2,(R.b+1)*2);g.rotateX(-Math.PI/2);
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:t,roughness:0.16,metalness:0,envMap:skyEnv,envMapIntensity:0.9,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));
  m.material.userData.noWet=1;m.name='rink ice';m.position.set(R.x,WN_ICE(),R.z);m.renderOrder=4;m.receiveShadow=true;return m}
// noise for lumps of snow, 0..1
function wnN(x,z){const h=(i,j)=>{const s=Math.sin(i*127.1+j*311.7)*43758.5453;return s-Math.floor(s)},i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return (h(i,j)*(1-a)+h(i+1,j)*a)*(1-b)+(h(i,j+1)*(1-a)+h(i+1,j+1)*a)*b}
// a bank of shoveled snow along a line of points [x, z] (outward side given by the points' order), at(i) how tall, w wide
function wnBank(pts,at,w,y,mat,closed){const n=pts.length,m=11,P=[],I=[];
  for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l,h=at(i);
    for(let j=0;j<m;j++){const u=j/(m-1)*2-1,x0=pts[i][0]+nx*u*w*0.5*(0.75+0.35*wnN(i*0.31,3)),z0=pts[i][1]+nz*u*w*0.5*(0.75+0.35*wnN(i*0.31,3)),e=Math.pow(Math.max(0,1-Math.pow(Math.abs(u),2.2)),0.8);
      const lump=0.62+0.5*wnN(x0*1.7,z0*1.7)+0.28*wnN(x0*4.6+9,z0*4.6)+0.14*wnN(x0*11,z0*11+5);P.push(x0+(wnN(x0*5,z0*5)-0.5)*0.09,(typeof y==='function'?y(x0,z0):y)-0.03+h*e*lump,z0+(wnN(z0*5,x0*5+7)-0.5)*0.09)}}
  for(let i=0;i<n-1;i++)for(let j=0;j<m-1;j++){const k=i*m+j;I.push(k,k+1,k+m,k+1,k+m+1,k+m)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();
  // (either way round the line, its top faces up)
  if(g.attributes.normal.getY((n>>1)*m+(m>>1))<0){for(let i=0;i<I.length;i+=3){const t=I[i];I[i]=I[i+1];I[i+1]=t}g.setIndex(I);g.computeVertexNormals()}
  const q=new THREE.Mesh(g,mat);q.receiveShadow=true;q.userData.row=(m-1)*6;return q}
// posts, benches and what stands about the rink: [x, z] and which way they face
const WN_BENCH=[[-25.2,540.6,Math.PI+0.5],[-28.6,542.6,Math.PI+0.35]],WN_POST=[-2.55,-1.75,-0.85,0.0,1.75,2.75],WN_HOLES=[[16.6,527.2,2.6],[20.6,529.2,-2.2],[23.6,524.6,-0.6]],WN_SHANTY=[13.4,522.4,0.5];
function* wnBuild(){const G=wn.g=new THREE.Group(),R=WN_RINK,y=WN_ICE();G.name='the rink';G.visible=false;
  for(const k in WN_IM){const I=wn.im[k]=new THREE.InstancedMesh(wnColor(WN_IM[k][0](),k==='line'?0x2a2620:0xeef1f5),k==='clod'?snowDriftMat:wnMat(),WN_IM[k][1]);I.name='winter '+k;I.count=0;I.visible=false;I.frustumCulled=false;I.castShadow=k!=='line'&&k!=='clod'&&!!gfxCur.pbr;I.receiveShadow=true;wn.ig=wn.ig||new THREE.Group();wn.ig.add(I);yield}
  wn.ig.name='winter things';
  G.add(wnIceMesh());yield;G.add(wnHillMesh());yield;
  // the bank round it, open at the gate
  {const L=[],n=230,gap=0.13;for(let i=0;i<=n;i++){const a=R.gate+gap+i/n*(Math.PI*2-gap*2);L.push(wnRim(a,1.055))}
    G.add(wnBank(L,i=>(0.26+0.3*wnN(i*0.11,1)+0.12*wnN(i*0.5,8))*Math.min(1,Math.min(i,n-i)/7+0.12),1.5,y,snowDriftMat))}yield;
  // posts stuck in the bank, a sagging wire of bulbs from each to the next
  const S=shopKit(),K=wnKit(),wood=shopLib('planks'),dark=shopStd(0x23262a,0.3,0.6),bulbs=[],top=y+3.25;
  const P=WN_POST.map(a=>wnRim(a,1.075));for(const [x,z] of P){K.lathe([[0.062,-0.1],[0.058,1.2],[0.05,3.3],[0.044,3.32],[0,3.33]],0x6a5138,12,x,y,z);
    const L=[];for(let i=0;i<=8;i++){const a=i/8*6.283;L.push([x+Math.cos(a)*0.3,z+Math.sin(a)*0.3])}G.add(wnBank(L,()=>0.42,0.8,y,snowDriftMat))}
  for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(6,Math.round(d/0.75)),W=[];const sag=0.05*d;
    for(let j=0;j<=n;j++){const t=j/n,h=top-sag*4*t*(1-t)*0.6,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;W.push([x,h,z]);if(j&&j<n){K.lathe([[0,0],[0.014,0],[0.014,-0.035],[0,-0.036]],0x16181a,6,x,h,z);bulbs.push([x,h-0.062,z])}}
    K.rod(W,0.0055,0x16181a,n*2,5)}yield;
  // each a real bulb's size; they light the ice through two of the lamps' spotlights (props.js FAM_SPOT_K 5), no light of their own
  {const g=new THREE.SphereGeometry(0.032,10,8);g.scale(1,1.25,1);const m=wn.bulb=new THREE.MeshStandardMaterial({color:0xf4e6c8,emissive:0xffb45a,emissiveIntensity:0,roughness:0.3}),I=new THREE.InstancedMesh(g,m,bulbs.length);bulbs.forEach((b,i)=>{WN_O.position.set(...b);WN_O.rotation.set(0,0,0);WN_O.scale.setScalar(1);WN_O.updateMatrix();I.setMatrixAt(i,WN_O.matrix)});I.computeBoundingSphere();G.add(I);
    if(typeof FAM_SPOT_K==='object'){FAM_SPOT_K[5]={ang:1.25,dist:19,i:1.0,col:0xffd092,d:[0,-1,0]};wn.lamps=[[R.x-7,top+0.9,R.z,5],[R.x+7,top+0.9,R.z,5]]}}yield;
  // two benches of planks on log ends
  for(const [x,z,f] of WN_BENCH){const s=Math.sin(f),c=Math.cos(f),at=(a,o)=>[x+c*a+s*o,z-s*a+c*o];for(const o of [-0.1,0.1]){const q=at(0,o);S.box(wood,2.1,0.05,0.185,q[0],y+0.475,q[1],f)}
    for(const a of [-0.75,0.75]){const q=at(a,0);K.lathe([[0.17,-0.06],[0.175,0.2],[0.16,0.445]],0x5b4634,14,q[0],y,q[1]);K.lathe([[0,0.446],[0.158,0.446]],0xb59468,14,q[0],y,q[1])}}
  // a shovel left standing in the bank, a pair of boots by the bench
  {const [x,z]=wnRim(R.gate-0.42,1.08);WN_O.position.set(x,y+0.86,z);WN_O.rotation.set(0.12,0.7,0.1);WN_O.scale.setScalar(1);WN_O.updateMatrix();const m=new THREE.Mesh(wnShovelGeo(),wnMat());m.applyMatrix4(WN_O.matrix);m.castShadow=true;G.add(m)}yield;
  // the shanty: plank walls on runners, a tin roof, a stovepipe, a small window that glows after dark
  {const [x,z,f]=WN_SHANTY,s=Math.sin(f),c=Math.cos(f),at=(a,h,o)=>[x+c*a+s*o,y+h,z-s*a+c*o],tin=shopLib('corrugated'),trim=shopStd(0x7a2a20,0,0.7),W=2.1,D=1.7,H=1.95;
    const B=(m,w,h,d,a,yy,o,rx)=>{const q=at(a,yy,o);S.box(m,w,h,d,q[0],q[1],q[2],f,rx)};
    for(const e of [-1,1]){B(wood,0.09,0.14,D+0.5,e*(W/2-0.2),0.07,0);B(wood,0.04,H,D,e*W/2,0.14+H/2,0);B(trim,0.07,H+0.02,0.07,e*W/2,0.14+H/2,D/2);B(trim,0.07,H+0.02,0.07,e*W/2,0.14+H/2,-D/2)}
    B(wood,W,H,0.04,0,0.14+H/2,-D/2);B(wood,W,0.05,D,0,0.16,0);
    // the front: the door on the left, the window beside it
    B(wood,0.18,H,0.04,-W/2+0.1,0.14+H/2,D/2);B(wood,1.1,H,0.04,W/2-0.55,0.14+H/2,D/2);B(wood,0.84,0.22,0.04,-W/2+0.6,0.14+H-0.11,D/2);B(trim,0.78,1.68,0.035,-W/2+0.6,1.0,D/2+0.012);
    for(const h of [0.45,1.5])B(dark,0.3,0.03,0.012,-W/2+0.36,h,D/2+0.037);B(dark,0.03,0.12,0.04,-W/2+0.9,0.98,D/2+0.045);
    wn.glow=new THREE.MeshStandardMaterial({color:0x5b6a72,emissive:0xff9a3c,emissiveIntensity:0,roughness:0.15,envMap:skyEnv,envMapIntensity:1});wn.glow.userData.ft=4;
    B(wn.glow,0.5,0.42,0.02,W/2-0.55,1.32,D/2+0.02);for(const e of [-1,1]){B(trim,0.05,0.52,0.05,W/2-0.55+e*0.27,1.32,D/2+0.03);B(trim,0.6,0.05,0.05,W/2-0.55,1.32+e*0.235,D/2+0.03)}B(trim,0.025,0.42,0.03,W/2-0.55,1.32,D/2+0.03);
    // gables under a low roof, its tin sheets hanging over
    for(const e of [-1,1]){const q=at(0,0.14+H+0.17,e*0.46);S.box(tin,W+0.36,0.025,1.08,q[0],q[1],q[2],f,e*0.33)}
    for(const e of [-1,1]){const q=at(e*(W/2),0.14+H,0),g=new THREE.BufferGeometry(),t=0.02;g.setAttribute('position',new THREE.Float32BufferAttribute([-t,0,-D/2,-t,0,D/2,-t,0.3,0, t,0,D/2,t,0,-D/2,t,0.3,0],3));S.put(wood,g,q[0],q[1],q[2],f)}
    const q=at(0.55,0,-0.4);K.rod([[q[0],y+1.9,q[2]],[q[0],y+2.86,q[2]]],0.05,0x2b2c2e,2,12);K.lathe([[0,2.98],[0.1,2.9],[0.1,2.88],[0,2.88]],0x2b2c2e,14,q[0],y,q[2]);wn.pipe=[q[0],y+2.95,q[2]];
    // snow drifted against its back and sides
    const L=[];for(let i=0;i<=26;i++){const a=i/26*4.2+1.55-f-Math.PI*1.0+Math.PI*0.42;L.push([x+Math.cos(a)*1.45,z+Math.sin(a)*1.25])}G.add(wnBank(L,i=>0.34*Math.sin(Math.min(1,i/26)*3.1416)+0.05,0.9,y,snowDriftMat))}yield;
  // the holes: a dark round of water, slush thrown out round it
  {const P=[],water=new THREE.MeshStandardMaterial({color:0x0b1a20,roughness:0.3,envMap:skyEnv,envMapIntensity:0.22,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});water.userData.noWet=1;
    for(const [x,z] of WN_HOLES){const g=new THREE.CircleGeometry(0.105,20);g.rotateX(-Math.PI/2);g.translate(x,y+0.012,z);P.push(g);const L=[];for(let i=0;i<=22;i++){const a=i/22*6.2832;const q=0.21+0.05*wnN((i%22)*0.45,z);L.push([x+Math.cos(a)*q,z+Math.sin(a)*q])}G.add(wnBank(L,i=>0.025+0.055*wnN((i%22)*0.6,x),0.24,y+0.012,snowDriftMat))}
    for(const g of P)G.add(new THREE.Mesh(g,water));
    const [hx,hz]=WN_HOLES[0],A=new THREE.Mesh(wnAugerGeo(),wnMat());A.position.set(hx+0.9,y-0.1,hz-0.7);A.rotation.set(0.05,0.4,0.09);A.castShadow=true;G.add(A);
    const pg=wnPerchGeo();WN_HOLES.forEach(([x,z,a],h)=>{for(let i=0;i<3-h;i++){const m=new THREE.Mesh(pg,wnMat());const o=0.5+0.11*i,b=0.12*((i*7)%3)-0.1;m.position.set(x+Math.cos(a)*o+Math.sin(a)*b,y,z-Math.sin(a)*o+Math.cos(a)*b);m.rotation.y=0.4+i*0.5;G.add(m)}})}
  S.add(G);const M=new THREE.Mesh(K.done(),wnMat());M.castShadow=true;M.receiveShadow=true;G.add(M);yield;
  // everything of one material joined: the snow in one draw, the painted things in one, and the water
  {const by=new Map();for(const o of G.children.slice())if(o.isMesh&&!o.isInstancedMesh&&(o.material===snowDriftMat||o.material===wn.mat||o.material.color&&o.material.roughness===0.3)){(by.get(o.material)||by.set(o.material,[]).get(o.material)).push(o);G.remove(o)}
    for(const [m,L] of by){let n=0,k=0;for(const o of L){o.updateMatrix();o.geometry=o.geometry.clone().applyMatrix4(o.matrix);const g=o.geometry;n+=g.attributes.position.count;k+=g.index?g.index.count:g.attributes.position.count}
      const g=new THREE.BufferGeometry(),I=new Uint32Array(k),ks=m===wn.mat?['position','normal','color']:['position','normal'];for(const a of ks){const A=new Float32Array(n*3);let o=0;for(const q of L){A.set(q.geometry.attributes[a].array,o);o+=q.geometry.attributes[a].array.length}g.setAttribute(a,new THREE.BufferAttribute(A,3))}
      let v=0,i=0;for(const q of L){const X=q.geometry.index,c=q.geometry.attributes.position.count;if(X)for(let j=0;j<X.count;j++)I[i++]=X.array[j]+v;else for(let j=0;j<c;j++)I[i++]=j+v;v+=c;q.geometry.dispose()}
      g.setIndex(new THREE.BufferAttribute(I,1));g.computeBoundingSphere();const q=new THREE.Mesh(g,m);q.receiveShadow=true;q.castShadow=m===wn.mat;G.add(q)}}
  for(const o of G.children)if(o.isMesh)o.matrixAutoUpdate=(o.updateMatrix(),false)}
// solid while it stands: the benches, the shanty and the posts
function wnSolid(on){const L=wn.sol||(wn.sol=[...WN_BENCH.map(b=>({x:b[0],z:b[1],hx:1.0,hz:0.5})),{x:WN_SHANTY[0],z:WN_SHANTY[1],hx:1.2,hz:1.15},...WN_POST.map(a=>{const p=wnRim(a,1.075);return {x:p[0],z:p[1],hx:0.1,hz:0.1}})]);
  if(on===!!wn.solOn)return;wn.solOn=on;for(const s of L){const i=SOLIDS.indexOf(s);if(on&&i<0)SOLIDS.push(s);else if(!on&&i>=0)SOLIDS.splice(i,1)}
  for(const l of wn.lamps||[]){const i=FAM_LAMPS.indexOf(l);if(on&&i<0)FAM_LAMPS.push(l);else if(!on&&i>=0)FAM_LAMPS.splice(i,1)}}

// ---------- the people ----------
const WN_TOPS=[[-11,568.6],[-24.5,568.6],[3,574]],WN_DOWN=[[-16.6,561.5],[-16.8,553],[-18.5,546.5],[-23,543]];
const wnR=(a,b)=>a+Math.random()*(b-a),wnAng=a=>Math.atan2(Math.sin(a),Math.cos(a));
function wnY(x,z){const i=lkIceTop(x,z);return Math.max(baseHeight(x,z)+(z>562?tfLift(x,z):0),i>-1e8?WN_ICE():-1e9)+(x>-15.4&&x<-6.6&&z>545.4&&z<563.2?wnDeep(x,z)-0.03:0)}
// someone new, in one of the looks that can do it (k: WN_CAST) least seen in town just now
function wnPerson(k,x,z,not){const C=tf.chars,ids=WN_CAST[k].filter(id=>!(not&&not.test(id)));let b=-1,bs=1e9;for(let i=0;i<C.length;i++){if(!ids.includes(C[i].id)||tfOff(i))continue;const c=tf.M[C[i].id]&&tf.M[C[i].id].fg;if(!c||c===1||!c.clips)continue;
    // (never two of a look near each other: a face seen twice is nobody's)
    if(wn.people.some(p=>p.body===C[i].id&&Math.hypot(p.x-x,p.z-z)<120))continue;
    // (nobody on the ice while they are due at work: a shopkeeper never, Mick fished through his pub's hours; the rest seldom)
    const at=typeof lifeNow==='function'?lifeNow(C[i].id).s:'',on=at==='work'||at==='away';if(on&&TOWN_REGS.some(G=>G.look===C[i].id))continue;
    const s=tf.use[i]+(on?3:0)+Math.random();if(s<bs){bs=s;b=i}}
  if(b<0)return null;const p=tfPerson({x,z});tf.use[p.ci]--;p.ci=b;p.body=C[b].id;tf.use[b]++;tfTwin(p);p.path=[[x,z]];p.y=wnY(x,z);p.vt=1.15+Math.random()*0.25;p.wn={k,st:'',t:0,clip:null,rate:1,tilt:0,roll:0};wn.people.push(p);return p}
function wnFree(p){const w=p.wn;if(!w)return;if(w.seat)w.seat.who=null;if(w.h!=null)WN_HOLES[w.h].who=null;if(w.J&&w.J.who===p)w.J.who=null;p.sit=false;p.wn=null;p.path=null;p.carry=null;const i=wn.people.indexOf(p);if(i>=0)wn.people.splice(i,1)}
function wnGone(p){wnFree(p);if(tf.people.includes(p))tfDrop(p)}
// where they can turn up without being seen to appear: out of view, or far off
function wnHidden(x,z){const d=Math.hypot(x-camera.position.x,z-camera.position.z);return d>95||d>12&&!tfSeen(x,z,2)}
// on foot toward (x, z) at v m/s, turning as they go; true once there
function wnWalk(p,x,z,v,dt,near){const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);if(d<(near||0.25)){p.spd+=(0-p.spd)*Math.min(1,dt*8);return true}
  const a=wnAng(Math.atan2(dx,dz)-p.yaw);p.yaw+=clamp(a,-4*dt,4*dt);let vt=v*(Math.abs(a)>1?0.25:1);
  // (not into you, nor through each other)
  if(mode==='walk'){const ox=wk.x-p.x,oz=wk.z-p.z,o=Math.hypot(ox,oz);if(o<1.3&&(ox*dx+oz*dz)>0)vt=0}
  p.spd+=(vt-p.spd)*Math.min(1,dt*4);const s=Math.min(d,p.spd*dt);p.x+=Math.sin(p.yaw)*s*Math.max(0.2,Math.cos(a));p.z+=Math.cos(p.yaw)*s*Math.max(0.2,Math.cos(a));p.y+=(wnY(p.x,p.z)-p.y)*Math.min(1,dt*10);return false}
function wnAlong(p,L,v,dt){const w=p.wn;if(w.i==null)w.i=0;if(w.i>=L.length)return true;if(wnWalk(p,L[w.i][0]+(w.ox||0),L[w.i][1],v,dt,0.4))w.i++;return w.i>=L.length}
function wnSt(p,s,t){const w=p.wn;w.st=s;w.t=t||0;w.i=null;w.clip=null;w.rate=1;w.flat=0}
const WN_SEATS=WN_BENCH.flatMap(([x,z,f])=>[-0.5,0.5].map(a=>({x:x+Math.cos(f)*a,z:z-Math.sin(f)*a,f,who:null})));
// skating: steered at a point on their own lane of the oval a little ahead, speed eased, the body leaning into the turn
function wnSkate(p,dt){const w=p.wn,R=WN_RINK,A=R.a-1,B=R.b-1,ox=(p.x-R.x)/A,oz=(p.z-R.z)/B,rho=Math.hypot(ox,oz),th=Math.atan2(oz,ox),kid=WN_KID.test(p.body),now=performance.now()/1000;
  if(w.v0===undefined){w.v0=kid?wnR(1.1,2.2):wnR(2.2,4.3);w.ln=w.lnT=wnR(0.5,0.9);w.v=p.spd||0;w.end=w.end||wnR(150,420);w.lT=0;w.mT=wnR(2,8);w.stroke=1}
  w.end-=dt;if((w.lT-=dt)<=0){w.lT=wnR(4,12);w.lnT=clamp(w.v0/4.6+wnR(-0.2,0.25),0.42,0.93)}
  // pushing for a while, then riding it on both feet
  if((w.mT-=dt)<=0){w.stroke=w.stroke?0:1;w.mT=w.stroke?wnR(5,13):wnR(2,4.5);w.gl=!kid&&WN_CAST.skate.includes(p.body)&&Math.random()<0.4?'skate_easy':'skate_glide';if(w.stroke&&!w.stop&&Math.random()<(kid?0.16:0.09)){w.stop=wnR(5,16);w.stroke=0}}
  let vt=w.stroke?w.v0:w.v0*0.72,ln=w.lnT,near=9;
  // room for whoever is ahead: over a lane, or slower behind them; and for you
  const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw),give=(x,z,v)=>{const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz),f=dx*fx+dz*fz,s=dx*fz-dz*fx;if(d<0.7&&d>0.01){p.x-=dx/d*(0.7-d)*Math.min(1,dt*4);p.z-=dz/d*(0.7-d)*Math.min(1,dt*4)}
    if(f<0.1||f>1.2+w.v*1.3||Math.abs(s)>1)return;const r=Math.hypot((x-R.x)/A,(z-R.z)/B);ln+=(rho<r||r>0.86?-0.2:0.16)*(1-f/8);if(f<near){near=f;if(f<1.6+w.v*0.35)vt=Math.min(vt,Math.max(0.15,v*0.9))}};
  for(const q of wn.people)if(q!==p&&q.wn&&(q.wn.st==='skate'||q.wn.st==='togate'))give(q.x,q.z,q.wn.v||0);
  if(mode==='walk')give(wk.x,wk.z,0);
  if(p.tkHear>now||p.tkSay>now||w.stop>0){w.stop=Math.max(0,(w.stop||0)-dt);vt=0;if(w.v>0.4)ln=Math.min(0.92,Math.max(ln,0.88))}
  w.ln+=(clamp(ln,0.36,0.94)-w.ln)*Math.min(1,dt*0.9);
  // out by the gate once they have had enough
  let tx,tz;const gate=wnRim(R.gate,0.93),dg=wnAng(th-R.gate);
  if(w.end<=0&&dg>0&&dg<0.9||w.st==='togate'){w.st='togate';[tx,tz]=gate;const d=Math.hypot(tx-p.x,tz-p.z);vt=Math.min(vt||1,0.7+d*0.5);if(d<0.9){wnSt(p,'office',0);w.ang=0;p.spd=w.v;return}}
  else{const a=th-(1.5+w.v*0.55)/Math.max(3.5,w.ln*Math.hypot(A*Math.sin(th),B*Math.cos(th)));tx=R.x+Math.cos(a)*A*w.ln;tz=R.z+Math.sin(a)*B*w.ln}
  w.v+=clamp(vt-w.v,-2.2*dt,(kid?0.7:1.1)*dt);
  const da=wnAng(Math.atan2(tx-p.x,tz-p.z)-p.yaw),tr=clamp(da*2.2,-1.5,1.5);w.w=(w.w||0)+(tr*Math.min(1,0.25+w.v)-(w.w||0))*Math.min(1,dt*5);p.yaw+=w.w*dt;
  if(w.v>0.02){p.x+=Math.sin(p.yaw)*w.v*dt;p.z+=Math.cos(p.yaw)*w.v*dt}
  {const nx=(p.x-R.x)/A,nz=(p.z-R.z)/B,r=Math.hypot(nx,nz);if(r>1&&w.st==='skate'){p.x=R.x+nx/r*A;p.z=R.z+nz/r*B}}
  p.y=WN_ICE();p.spd=w.v;w.flat=1;const still=w.v<0.25&&vt<0.2;
  w.clip=still?null:kid?(w.stroke&&w.v<w.v0+0.4?'skate_kid':'skate_glide'):w.stroke?'skate':w.gl||'skate_glide';w.rate=w.stroke?clamp(0.72+w.v*0.09,0.7,1.2):1;if(still)p.spd=0;
  w.roll+=((still?0:-Math.atan(w.v*w.w/9.8)*0.85)-w.roll)*Math.min(1,dt*5);w.tilt+=(0-w.tilt)*Math.min(1,dt*5)}
function wnStepSkater(p,dt){const w=p.wn,R=WN_RINK,g0=wnRim(R.gate,1.09),g1=wnRim(R.gate,0.86);
  if(w.st==='in'){if(wnAlong(p,WN_DOWN,p.vt,dt)){const s=WN_SEATS.find(s=>!s.who);if(s){s.who=p;w.seat=s;wnSt(p,'tobench')}else{p.spd=0;w.i=WN_DOWN.length}}}
  else if(w.st==='tobench'||w.st==='offbench'){const s=w.seat,fx=Math.sin(s.f),fz=Math.cos(s.f),x=s.x+fx*0.42,z=s.z+fz*0.42;
    if(!w.i){if(wnWalk(p,x,z,w.sk?0.6:0.95,dt,0.14)){w.i=1}}else{const a=wnAng(s.f-p.yaw);p.yaw+=clamp(a,-3*dt,3*dt);p.spd=0;if(Math.abs(a)<0.1){p.x=s.x;p.z=s.z;p.yaw=s.f;p.sit=true;const on=w.st==='tobench';wnSt(p,on?'lace':'unlace',wnR(9,16))}}}
  else if(w.st==='lace'||w.st==='unlace'){p.spd=0;w.t-=dt;if(w.t<6&&!w.did){w.did=1;w.sk=w.st==='lace'?(/^(k9|m3|m1|m2|k7|cal_k)/.test(p.body)?'skh':'skf'):null}
    if(w.t<=0){const s=w.seat;p.sit=false;p.x=s.x+Math.sin(s.f)*0.42;p.z=s.z+Math.cos(s.f)*0.42;s.who=null;w.seat=null;w.did=0;const on=w.st==='lace';wnSt(p,on?'togo':'up');if(!on)w.i=0}}
  else if(w.st==='togo'){if(!w.i){if(wnWalk(p,g0[0],g0[1],0.6,dt,0.3))w.i=1}else if(wnWalk(p,g1[0],g1[1],0.75,dt,0.5)){wnSt(p,'skate');w.v=0.6;w.flat=1}}
  else if(w.st==='skate'||w.st==='togate')wnSkate(p,dt);
  else if(w.st==='office'){w.roll*=Math.max(0,1-dt*6);if(wnWalk(p,g0[0]+0.3,g0[1]+0.3,0.65,dt,0.3)){const s=WN_SEATS.find(s=>!s.who);if(s){s.who=p;w.seat=s;wnSt(p,'offbench')}else p.spd=0}}
  else if(w.st==='up'){if(wnAlong(p,wn.upP||(wn.upP=WN_DOWN.slice().reverse().concat([WN_TOPS[0]])),p.vt,dt)){wnFree(p);roJoin(p)}}}
// watching from the snow by the gate, a cup of something hot in hand
function wnStepWatch(p,dt){const w=p.wn;w.t-=dt;p.spd=0;const a=wnAng(Math.atan2(WN_RINK.x-p.x,WN_RINK.z-p.z)-p.yaw);if(Math.abs(a)>0.5)p.yaw+=clamp(a,-dt,dt);if(w.t<0&&wn.want<1&&wnHidden(p.x,p.z))wnGone(p)}
// the run down the bank: its line smoothed out of the ground once, then out over the ice as far as the snow lets it
const WN_RUN={x:-12.4,z0:559,z1:528,up:-8.6};
// the hill they have packed: snow laid thick over the grass where the sleds go down and the children climb, sinking into
// the bank's own at its edges; how deep it lies at x, z
const WN_HILL=[-15.4,-6.6,545.4,563.2];
function wnDeep(x,z){const H=WN_HILL,e=ss(0,1.1,Math.min(x-H[0],H[1]-x,(H[3]-z)*0.9,(z-H[2])*0.8)+0.25*(wnN(x*0.9,z*0.9)-0.5));if(e<=0)return 0;
  // (it fills the hollows and rounds the edges of the slope: laid over the ground's height evened out round about)
  let m=0;for(let j=-2;j<=2;j++)for(let i=-1;i<=1;i++)m+=baseHeight(x+i*0.8,z+j*0.7);return e*Math.max(0.08,m/15-baseHeight(x,z)+0.2+0.05*wnN(x*1.1+5,z*0.6))}
function wnHillMesh(){const [x0,x1,z0,z1]=WN_HILL,nx=50,nz=64,P=[],I=[];for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=x0+(x1-x0)*i/nx,z=z0+(z1-z0)*j/nz,d=wnDeep(x,z);
    // (the runners' two grooves, the trodden way up)
    const rx=Math.abs(Math.abs(x-WN_RUN.x)-0.19),gr=0.03*Math.max(0,1-rx/0.13),tr=Math.abs(x-WN_RUN.up)<0.4?0.05*wnN(x*4,z*2.6):0;P.push(x,Math.max(baseHeight(x,z),lkIceTop(x,z)>-1e8?WATER+0.03:-1e9)+d-gr-tr-0.05*(1-Math.min(1,d/0.05)),z)}
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*(nx+1)+i;I.push(k,k+nx+1,k+1,k+1,k+nx+1,k+nx+2)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();const m=new THREE.Mesh(g,snowDriftMat);m.receiveShadow=true;return m}
function wnRunY(){if(wn.run)return wn.run;const L=[],y=[],n=70,f=i=>WN_RUN.z0+2.6-i*0.5;for(let i=0;i<n;i++)y.push(Math.max(baseHeight(WN_RUN.x,f(i)),WN_ICE()-0.02)+wnDeep(WN_RUN.x,f(i))-0.02);
  for(let i=0;i<n;i++){let s=0,k=0;for(let j=-4;j<=4;j++){const q=y[clamp(i+j,0,n-1)],g=5-Math.abs(j);s+=q*g;k+=g}L.push(Math.max(s/k,y[i]))}return wn.run={L,at:z=>{const u=clamp((WN_RUN.z0+2.6-z)/0.5,0,n-1.001),i=Math.floor(u);return L[i]+(L[i+1]-L[i])*(u-i)}}}
function wnStepSled(p,dt){const w=p.wn,S=w.sled,run=wnRunY();
  if(w.st==='climb'){w.flat=0;const L=[[WN_RUN.up-1.2,Math.min(S.z+0.5,546)],[WN_RUN.up,548],[WN_RUN.up,560.4],[WN_RUN.x+1.9,560.6]];
    if(wnAlong(p,L,w.v1||(w.v1=wnR(0.95,1.3)),dt)){if(wn.want<1||w.runs<=0){if(wnHidden(p.x,p.z)){wnGone(p);return}p.spd=0}else{wnSt(p,'wait',wnR(1.5,4));w.q=wn.qn=(wn.qn||0)+1}}
    // the sled follows on its rope
    const dx=p.x-S.x,dz=p.z-S.z,d=Math.hypot(dx,dz),r=1.75;if(d>r){S.x+=dx/d*(d-r);S.z+=dz/d*(d-r);S.yaw+=wnAng(Math.atan2(dx,dz)-S.yaw)*Math.min(1,dt*6)}
    const fx=Math.sin(S.yaw)*0.45,fz=Math.cos(S.yaw)*0.45,a=wnY(S.x+fx,S.z+fz),b=wnY(S.x-fx,S.z-fz);S.y+=((a+b)/2+0.01-S.y)*Math.min(1,dt*12);S.tilt=-Math.atan2(a-b,0.9);S.rope=1}
  // in line at the top: the first sets their sled on the run, stands by it and gets on; the others wait behind
  else if(w.st==='wait'){const n=wn.people.filter(q=>q!==p&&q.wn&&q.wn.k==='sled'&&q.wn.st==='wait'&&(q.wn.q||0)<(w.q||0)).length,sx=WN_RUN.x+(n?0.3+n*0.75:0),sz=WN_RUN.z0+(n?0.5+n*0.8:0),e=Math.min(1,dt*2.5),at=wnWalk(p,sx+0.55,sz,0.8,dt,0.15);
    if(at)p.yaw+=clamp(wnAng(Math.PI-p.yaw),-3*dt,3*dt);S.yaw+=clamp(wnAng(Math.PI-S.yaw),-3*dt,3*dt);S.x+=(sx-S.x)*e;S.z+=(sz-S.z)*e;S.y+=(wnY(S.x,S.z)-S.y)*Math.min(1,dt*8);S.tilt*=1-Math.min(1,dt*4);
    S.rope=0;if(!n&&at)w.t-=dt;if(w.t<0&&!n&&at&&!wn.people.some(q=>q!==p&&q.wn&&q.wn.sled&&q.wn.st==='run'&&q.z>540)&&!(mode==='walk'&&Math.abs(wk.x-WN_RUN.x)<1.6&&wk.z<561&&wk.z>530)){wnSt(p,'run');w.v=0.3;w.jx=p.x-S.x;p.z=S.z=WN_RUN.z0;p.x=WN_RUN.x;w.dr=wnR(-0.06,0.06)}}
  else if(w.st==='run'){const y0=run.at(p.z+0.4),y1=run.at(p.z-0.4),sl=Math.atan2(y0-y1,0.8),ice=p.z<546;w.v+=(9.8*(Math.sin(sl)-(ice?0.13:0.055)*Math.cos(sl))-0.018*w.v*w.v)*dt;// (pushed off with the feet over the flat top)
    if(p.z>556.8&&w.v<1.8)w.v+=2.2*dt;
    const pushed=w.v<=0.05;w.v=Math.max(0,w.v);p.yaw=Math.PI+w.dr*(ice?1:0.3)+0.02*Math.sin(p.z*1.3);p.x+=Math.sin(p.yaw)*w.v*dt;p.z+=Math.cos(p.yaw)*w.v*dt;p.y=run.at(p.z);w.clip='sledsit';w.flat=1;w.tilt+=(sl-w.tilt)*Math.min(1,dt*9);w.roll=0.02*Math.sin(p.z*2.1)*Math.min(1,w.v*0.3);p.spd=0;
    S.x=p.x;S.z=p.z;S.y=p.y;S.yaw=p.yaw;S.tilt=w.tilt;S.rope=2;if(w.v>2.5&&Math.random()<dt*w.v*2.2)wnClod(p.x+wnR(-0.25,0.25),p.y+0.06,p.z-0.4,wnR(-0.7,0.7),wnR(0.5,1.4),-w.v*0.5,wnR(0.008,0.022));
    if(pushed||p.z<WN_RUN.z1){w.runs--;wnSt(p,'off',1.4);w.clip='sledsit';w.flat=1}}
  else if(w.st==='off'){w.clip='sledsit';w.flat=1;w.tilt*=1-Math.min(1,dt*5);w.roll=0;S.rope=0;if((w.t-=dt)<0){wnSt(p,'climb');w.tilt=0;p.x+=0.55}}}
function wnStepFish(p,dt){const w=p.wn;w.t-=dt;w.clip='icefish';w.flat=1;p.spd=0;w.rate=0.9;if(w.t<0&&wnHidden(p.x,p.z)){WN_HOLES[w.h].who=null;wnGone(p)}}

// ---------- shoveling the walks ----------
// While snow lies, it lies on the walks too: a few inches of it on every house's front walk (from the steps to the
// sidewalk) and on the sidewalk before its lot, until whoever lives there has shoveled it, which leaves the paving bare
// and a bank along one side. All the houses' snow is one mesh and all their banks another (wnWalks, made a house at a
// time the first time you come near with snow about); how far each has got is which of their triangles are in the index
// (wnWalkShow), so it is two draws however many are out shoveling. st: 0 snowed under, 1 being done, 2 done
const WN_CUT=0.42;
function wnJob(Y,k){const s=Math.sin(Y.f),c=Math.cos(Y.f),P=(o,a)=>[Y.hx+s*o+c*a,Y.hz+c*o-s*a],o0=Y.D/2+Y.pd+1.15,o1=Y.D/2+Y.set,sw=o1+SUB.SW/2,e=Y.ds>0?-1:1,h=(Y.W+7)/2;
  const J={Y,k,L:[[P(o0,Y.ds),P(o1+0.1,Y.ds),1.15],[P(sw,-e*h),P(sw,e*h),SUB.SW+0.1]],len:0,done:0,st:0,no:-1,who:null};for(const S of J.L){S.len=Math.hypot(S[1][0]-S[0][0],S[1][1]-S[0][1]);S.at=J.len;J.len+=S.len}return J}
// a stretch's two shapes into the sheets' own lists: its snow and its bank, a row of triangles every 8 in
function wnStrip(J,S,A,B){const [a,b,w]=S,n=S.n=Math.max(4,Math.round(S.len/0.2)),dx=(b[0]-a[0])/S.len,dz=(b[1]-a[1])/S.len,nx=-dz,nz=dx,m=8,first=S===J.L[0];
  S.i0=A.p.length/3;for(let i=0;i<=n;i++)for(let j=0;j<m;j++){const u=j/(m-1)*2-1,d=i/n*S.len,k=w/2*u*(1.04+0.08*(wnN(d*1.9,j<4?1:9)-0.5)),x=a[0]+dx*d+nx*k,z=a[1]+dz*d+nz*k,e=j===0||j===m-1?-0.035:j===1||j===m-2?0.045:0.055;
    A.p.push(x,hAt(x,z)+e+(e>0?0.035*wnN(x*1.3,z*1.3)+0.012*wnN(x*5,z*5):0),z)}
  const q=9,R=w/2+0.2;S.b0=B.p.length/3;for(let i=0;i<=n;i++){const d=i/n*S.len,dr=first?1:ss(1.7,2.3,Math.abs((J.Y.ds>0?1:-1)*(S.len/2-d)-J.Y.dsd)),h=(0.1+0.17*wnN(i*0.21,J.k))*Math.min(1,Math.min(i,n-i)/3+0.15)*dr;
    // (none across the driveway's mouth)
    for(let j=0;j<q;j++){const u=j/(q-1)*2-1,k=R+u*0.27*(0.8+0.4*wnN(i*0.3,J.k+3)),x=a[0]+dx*d+nx*k,z=a[1]+dz*d+nz*k;
      B.p.push(x,hAt(x,z)-0.03+h*Math.pow(Math.max(0,1-Math.abs(u)**2.2),0.8)*(0.6+0.55*wnN(x*2.1,z*2.1)+0.35*wnN(x*6,z*6)+0.15*wnN(x*13,z*13)),z)}}
  // (seen from above, whichever way the walk runs)
  const quad=(o,m,I)=>{for(let j=0;j<m-1;j++){const k=o+j;I.push(k,k+1,k+m,k+1,k+m+1,k+m)}};
  S.a=[];S.b=[];for(let i=0;i<n;i++){quad(S.i0+i*m,m,S.a);quad(S.b0+i*q,q,S.b)}S.ra=(m-1)*6;S.rb=(q-1)*6}
function* wnWalks(){const J=wn.jobs=SUB.yard.filter(y=>y.pd!==undefined).map((y,k)=>wnJob(y,k)),A={p:[]},B={p:[]};for(const j of J){for(const S of j.L)wnStrip(j,S,A,B);yield}
  const mk=(X,k)=>{let n=0;for(const j of J)for(const S of j.L)n+=S[k].length;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(X.p,3));const I=new Uint32Array(n);let o=0;for(const j of J)for(const S of j.L){I.set(S[k],o);o+=S[k].length}g.setIndex(new THREE.BufferAttribute(I,1));g.computeVertexNormals();g.computeBoundingSphere();
    if(g.attributes.normal.getY(4)<0){const N=g.attributes.normal.array;for(let i=0;i<N.length;i++)N[i]=-N[i];for(const j of J)for(const S of j.L)for(let i=0;i<S[k].length;i+=3){const t=S[k][i];S[k][i]=S[k][i+1];S[k][i+1]=t}}
    const q=new THREE.Mesh(g,snowDriftMat);q.name='snow on the walks';q.receiveShadow=true;q.visible=false;q.matrixAutoUpdate=false;scene.add(q);return q};
  wn.wa=mk(A,'a');yield;wn.wb=mk(B,'b');wn.walks=2;wn.wUp=1}
function wnWalkShow(){wn.wUp=0;for(const [q,k] of [[wn.wa,'a'],[wn.wb,'b']]){const I=q.geometry.index.array;let o=0;for(const J of wn.jobs)for(const S of J.L){const r=Math.floor(S.n*clamp((J.done-S.at)/S.len,0,1)),X=S[k],w=k==='a'?S.ra:S.rb,f=k==='a'?r*w:0,t=k==='a'?X.length:r*w;for(let i=f;i<t;i++)I[o++]=X[i]}
    q.geometry.index.needsUpdate=true;q.geometry.setDrawRange(0,o);q.visible=o>0}}
// which are done, and by when: each house its own hour, most before work, some after it; a few never do. Someone is
// out doing it if it is their time and they can start unseen; long past it, it is done already
function wnJobs(dt){if((wn.jT=(wn.jT||0)-dt)>0){if(wn.wJob&&!wn.walks)if(wn.wJob.next().done)wn.jT=0;if(wn.walks&&wn.wUp)wnWalkShow();return}
  wn.jT=0.7;const cx=camera.position.x,cz=camera.position.z,on=snowPack()>0.3,rain=typeof weather==='object'?weather.r||0:0;
  if(!wn.walks){if(on&&SUB.yard&&!wn.wJob&&SUB.yard.some(y=>Math.hypot(y.hx-cx,y.hz-cz)<170))wn.wJob=wnWalks();return}
  if(on!==wn.wOn){wn.wOn=on;if(!on){wn.wa.visible=wn.wb.visible=false;for(const J of wn.jobs){J.no=-1;if(J.who)wnFree(J.who)}return}wn.wUp=1}if(!on)return;
  const h=townHour(),no=Math.floor((dn.t-new Date(dn.t).getTimezoneOffset()*60000)/86400000);let busy=0;for(const J of wn.jobs)if(J.who)busy++;
  // (the nearest first)
  for(const J of [...wn.jobs].sort((a,b)=>Math.hypot(a.Y.hx-cx,a.Y.hz-cz)-Math.hypot(b.Y.hx-cx,b.Y.hz-cz))){const Y=J.Y,far=Math.hypot(Y.hx-cx,Y.hz-cz),u=(Y.u*37.7+no*0.618)%1,at=u<0.6?7+u*6:15+(u-0.6)*9,S=J.L[0][0],M=J.L[1],hid=()=>far>110||wnHidden(M[0][0],M[0][1])&&wnHidden(M[1][0],M[1][1])&&wnHidden((M[0][0]+M[1][0])/2,(M[0][1]+M[1][1])/2);
    if(J.no!==no){if(J.no>=0&&!hid())continue;if(J.who)continue;J.no=no;J.st=0;J.done=0;wn.wUp=1}
    // (left half done: someone else will finish it, once out of sight)
    if(J.st===1&&!J.who&&hid()){J.st=2;J.done=J.len;wn.wUp=1}
    // (some walks wait to be shoveled until you are about, any time of the day, so there is someone to see at it)
    const late=u>0.5&&h>7&&h<18.3;if(J.st||u>0.82||h<at&&!late)continue;
    if(late||h-at<1.2){if(busy<(late?2:3)&&far<125&&rain<0.3&&wnHidden(S[0],S[1])){const p=wnPerson('shovel',S[0],S[1]);if(p){busy++;J.who=p;J.st=1;p.wn.J=J;p.wn.st='dig';p.wn.clip='shovel';J.done=hid()?wnR(0,J.len*0.3):0;wn.wUp=1}}}
    else if(hid()){J.st=2;J.done=J.len;wn.wUp=1}}}
function wnStepShovel(p,dt){const w=p.wn,J=w.J,B=0.98;
  if(w.st==='dig'){let S=J.L[1];if(J.done<J.L[0].len-0.01)S=J.L[0];const a=S[0],b=S[1],yaw=Math.atan2(b[0]-a[0],b[1]-a[1]),d=J.done-S.at-B,x=a[0]+Math.sin(yaw)*d,z=a[1]+Math.cos(yaw)*d;
    if(w.S!==S){if(w.S===undefined){p.x=x;p.z=z;p.yaw=yaw;w.S=S}else{w.clip=null;w.flat=0;if(wnWalk(p,x,z,0.9,dt,0.15)){const q=wnAng(yaw-p.yaw);p.yaw+=clamp(q,-3*dt,3*dt);p.spd=0;if(Math.abs(q)<0.08)w.S=S}return}}
    w.clip='shovel';p.spd=0;const D=p.wnD||2.6,u=(p.ct||0)/D;
    // each load: a step up while the blade comes back down, the push, the lift and the throw to their right
    if(w.u!==undefined&&u<w.u-0.5){J.done=Math.min(J.len,J.done+WN_CUT);wn.wUp=1;w.thrown=0;if(J.done>=J.len-0.01){J.st=2;wnSt(p,'home');J.who=null;return}}w.u=u;
    p.yaw+=clamp(wnAng(yaw-p.yaw),-dt,dt);const k=Math.min(1,dt*1.7);p.x+=(x-p.x)*k;p.z+=(z-p.z)*k;p.y+=(hAt(p.x,p.z)-p.y)*Math.min(1,dt*8);
    if(!w.thrown&&u>0.62){w.thrown=1;const s=Math.sin(p.yaw),c=Math.cos(p.yaw);for(let i=0;i<15;i++){const f=wnR(0.5,0.85),r=wnR(0.15,0.4);wnClod(p.x+s*f-c*r,p.y+wnR(0.55,0.8),p.z+c*f+s*r,-c*wnR(1.1,2.2)+s*wnR(-0.2,0.7),wnR(0.8,2),s*wnR(1.1,2.2)+c*wnR(-0.2,0.7),wnR(0.012,0.055))}wnSnd(p,'throw')}
    if(!w.scr&&u>0.12&&u<0.3){w.scr=1;wnSnd(p,'scrape')}else if(u>0.5)w.scr=0}
  // done: up the walk to the door, the shovel at rest, and in
  else{const a=J.L[0][0];p.spd=p.spd||0;w.flat=0;if(!w.i){const m=[a[0]+Math.sin(J.Y.f)*(J.L[0].len+0.6),a[1]+Math.cos(J.Y.f)*(J.L[0].len+0.6)];if(wnWalk(p,m[0],m[1],1,dt,0.4))w.i=1}else if(wnWalk(p,a[0],a[1],1,dt,0.3)&&wnHidden(p.x,p.z))wnGone(p);p.y+=(hAt(p.x,p.z)-p.y)*Math.min(1,dt*8)}}
// snow in the air: small clumps, thrown and falling
function wnClod(x,y,z,vx,vy,vz,r){if(wn.clods.length<110)wn.clods.push({x,y,z,vx,vy,vz,r,a:Math.random()*6,g:hAt(x+vx*0.4,z+vz*0.4)})}
function wnSnd(p,k){if(typeof plsNoise!=='function'||!snd||!snd.ready||!actx||!snd.noise)return;const d=Math.hypot(p.x-camera.position.x,p.z-camera.position.z);if(d>45)return;const v=(TU.plsIce??0.7)/(1+(d/7)**2),O=plsIceOut(p.x,p.z,1);
  if(k==='scrape'){plsNoise(O.out,O.t,'bandpass',1500,2600,1.6,0.55,v*0.5);plsNoise(O.out,O.t,'highpass',4200,0,0.7,0.4,v*0.12)}else if(k==='throw')plsNoise(O.out,O.t+0.25,'lowpass',620,300,0.7,0.16,v*0.35);
  else{plsNoise(O.out,O.t,'bandpass',3200+Math.random()*1200,1900,1.4,0.34,v*0.3);plsNoise(O.out,O.t,'lowpass',420,240,0.8,0.2,v*0.16)}}

// ---------- each frame ----------
// one of theirs, stepped in place of a walk (tfTick). Shot at, run at or told to do something, they are the town's again
function wnStep(p,dt){const w=p.wn;
  // (found anywhere but the lake or its bank, however they came there: no skates, sled or rod in town)
  if(w.k!=='shovel'&&Math.hypot(p.x-WN_RINK.x,p.z-WN_RINK.z)>68){wnFree(p);roJoin(p);return}
  if(p.flee>0||p.ord||p.hurt){const J=w.J;if(J&&J.who===p)J.who=null;if(w.h!=null)WN_HOLES[w.h].who=null;const ice=lkIceTop(p.x,p.z)>-1e8;
    // (off the ice first: to the foot of the bank as fast as they can)
    if(ice||p.z<562&&p.z>520){w.sk=null;if(!w.run){wnSt(p,'flee');w.run=1;p.sit=false;if(w.seat){w.seat.who=null;w.seat=null}w.sled=null;w.tilt=w.roll=0;w.h=null}w.clip=null;if(wnAlong(p,[[-17,547],[-16.6,561.5],[-11,568.6]],p.flee>0?3.4:1.6,dt)){wnFree(p);roJoin(p)}return}
    wnFree(p);roJoin(p);return}
  if(w.run){if(wnAlong(p,[[-17,547],[-16.6,561.5],[-11,568.6]],1.4,dt)){wnFree(p);roJoin(p)}return}
  if(w.k==='skate')wnStepSkater(p,dt);else if(w.k==='watch')wnStepWatch(p,dt);else if(w.k==='sled')wnStepSled(p,dt);else if(w.k==='fish')wnStepFish(p,dt);else if(w.k==='shovel')wnStepShovel(p,dt)}
// how many want to be out there (0 to 1): by the hour, the day off, the cold and the rain
function wnWant(){const h=townHour(),off=townWeekend()||typeof rtSchoolDay==='function'&&!rtSchoolDay(),r=typeof weather==='object'?weather.r||0:0,T=typeof smo==='object'&&isFinite(smo.T)?smo.T:25;if(r>0.4&&T>33||T<-5)return 0;
  const a=ss(9,11,h)*(1-ss(20,21,h));return a*(off?1:h<15?0.4:1)*(0.6+0.4*(1-Math.abs(h-15)/8))}
function wnFill(all){const q=tf.q||1,want=wn.want=wnWant(),n=k=>wn.people.filter(p=>p.wn.k===k).length,h=townHour(),top=()=>WN_TOPS.find(t=>wnHidden(t[0],t[1])),ok=(x,z)=>all||wnHidden(x,z);
  const ns=Math.round(want*(q>1?8:5)),nd=Math.round(want*(h<17.2?q>1?3:2:0)),nf=h>7&&h<17.5&&wnWant.f!==0?Math.min(3,q>1?3:2):0;
  // (one kind a go, in turn, so a wait for one never holds up the others)
  const kd=wn.kd=((wn.kd||0)+1)%4;
  if(kd<1&&n('skate')<ns){if(all||wnHidden(WN_RINK.x,WN_RINK.z)&&wnHidden(WN_RINK.x+10,WN_RINK.z)&&wnHidden(WN_RINK.x-10,WN_RINK.z)){const a=Math.random()*6.28,k=wnR(0.5,0.85),p=wnPerson('skate',...wnRim(a,k));if(p){p.wn.sk=/^(k9|m|k7|cal_k)/.test(p.body)?'skh':'skf';wnSt(p,'skate');p.wn.v=p.spd=1.5;p.wn.end=wnR(40,420);const t=wnRim(a-0.2,k);p.yaw=Math.atan2(t[0]-p.x,t[1]-p.z)}}
    else{const t=top();if(t){const p=wnPerson('skate',t[0],t[1]);if(p){wnSt(p,'in');p.yaw=Math.PI}}}}
  else if(kd===1&&n('watch')<(ns>3?q>1?2:1:0)&&ok(-22.6,541.8)){const i=n('watch'),p=wnPerson('watch',-22.6-i*0.8,541.4+i*0.5);if(p){p.wn.t=wnR(90,300);p.yaw=Math.atan2(WN_RINK.x-p.x,WN_RINK.z-p.z);if(!i)p.carry='cup'}}
  else if(kd===2&&n('sled')<nd){const t=[WN_RUN.x+1.2+n('sled')*0.8,560+n('sled')*0.8];if(ok(...t)){const p=wnPerson('sled',...t);if(p){p.yaw=Math.PI;p.wn.runs=6+Math.floor(Math.random()*8);p.wn.sled={x:t[0],y:p.y,z:t[1]-0.6,yaw:Math.PI,tilt:0,rope:0};wnSt(p,'wait',wnR(1,5));p.wn.q=wn.qn=(wn.qn||0)+1}}}
  else if(kd===3&&n('fish')<nf){const i=WN_HOLES.findIndex(h=>!h.who&&ok(h[0],h[1]));if(i>=0){const H=WN_HOLES[i],a=H[2],p=wnPerson('fish',H[0]-Math.sin(a)*0.98,H[1]-Math.cos(a)*0.98);if(p){H.who=p;p.wn.h=i;p.wn.t=wnR(300,900);p.wn.clip='icefish';p.yaw=a}}}}
// the lake's side of it stands while the rink's ice bears: tested at its middle and round it
function wnBears(){const R=WN_RINK;for(const [x,z] of [[R.x,R.z-R.b],[R.x-R.a,R.z],[R.x+R.a,R.z],[R.x,R.z+R.b*0.8],[R.x,R.z],[WN_HOLES[2][0],WN_HOLES[2][1]]])if(!(lkSheetAt(x,z)>0.9))return false;return true}
// behind the loading cover (main.js loadMadeTick, v671), when the ice or the snow will want it: made in play, its first drawing
// froze the owner's PC up to 4.1 s (row 1030)
function wnLoad(){if(wn.ready||(TU.winterLife??1)<=0||!gfxCur.forge)return;if(!wn.look){wn.look=1;wn.bear=wnBears();wn.snow=snowPack()>0.3}
  if(!wn.job){if(!(wn.bear&&Math.hypot(wk.x-WN_RINK.x,wk.z-WN_RINK.z)<300||wn.snow))return;wn.job=wnBuild()}
  for(const t=performance.now();!wn.built&&performance.now()-t<12;)if(wn.job.next().done)wnBuilt()}
const wnMaking=()=>!!wn.job&&!wn.ready;
function wnBuilt(){wn.built=1;scene.add(wn.g,wn.ig);wn.g.visible=wn.ig.visible=false;Promise.all([gpuWarm(wn.g),gpuWarm(wn.ig)]).then(()=>{wn.ready=1})}
function wnTick(dt){dt=Math.min(dt,0.1);
  for(const p of wn.people.slice())if(!tf.people.includes(p)||p.dead||!p.wn){if(p.wn){const w=p.wn;if(w.seat)w.seat.who=null;if(w.h!=null)WN_HOLES[w.h].who=null;if(w.J)w.J.who=null;p.wn=null}const i=wn.people.indexOf(p);if(i>=0)wn.people.splice(i,1)}
  const can=(TU.winterLife??1)>0&&tf.on&&!!gfxCur.forge&&LOADP.done&&tf.F&&tf.F.st===2;if(!can){if(wn.g&&wn.g.visible){wn.g.visible=false;wnSolid(false)}if(wn.ig)wn.ig.visible=false;for(const p of wn.people.slice())wnGone(p);if(wn.walks){wn.wa.visible=wn.wb.visible=false;wn.wOn=null}return}
  const cx=camera.position.x,cz=camera.position.z,d=Math.hypot(cx-WN_RINK.x,cz-WN_RINK.z);if((wn.t-=dt)<=0){wn.t=1;wn.bear=wnBears();wn.snow=snowPack()>0.3}
  // made the first time either is wanted: a piece a frame, its shaders built before it is shown
  if(!wn.job&&(wn.bear&&d<300||wn.snow)&&performance.now()-PF_BOOT.done>(d<160?2500:12000))wn.job=wnBuild();
  if(wn.job&&!wn.built){if(wn.job.next().done)wnBuilt();return}
  if(!wn.ready)return;wn.ig.visible=true;
  const lake=wn.bear&&d<420;if(lake!==wn.g.visible){wn.g.visible=lake;wnSolid(lake);if(!lake)for(const p of wn.people.slice())if(p.wn.k!=='shovel')wnGone(p)}
  if(lake){const dark=propLampU.uK.value;wn.bulb.emissiveIntensity=dark*1.7;wn.glow.emissiveIntensity=dark*1.1;
    if(d<230){if(!wn.filled){wn.filled=1;for(let i=0;i<40;i++)wnFill(true)}if((wn.spawnT-=dt)<=0){wn.spawnT=wnR(1,3);wnFill(false)}}
    else if(d>300){wn.filled=0;for(const p of wn.people.slice())if(p.wn.k!=='shovel')wnGone(p)}}
  wnJobs(dt);
  for(const c of wn.clods){c.vy-=9.8*dt;c.x+=c.vx*dt;c.y+=c.vy*dt;c.z+=c.vz*dt;c.a+=dt*5}wn.clods=wn.clods.filter(c=>c.y>c.g-0.02)}
// one of theirs in the crowd's clip (townfolk.js tfFgClip): which, or null for the everyday ones; and how fast it plays
function wnClip(p,c){const k=p.wn.clip;if(!k||!c.clips[k])return null;p.wnD=c.clips[k].duration;return k}
// where they are drawn from (tfFgAt): lifted by their skates, leaned and tipped by what they are doing
function wnAt(p,o){const w=p.wn;if(w.sk)o.y+=WN_UP*(p.sit?0.35:1)*p.sc;o.tilt=w.tilt;o.roll=w.roll;if(w.flat)o.slope=null}
// a skate on each foot, from where the crowd's bones are: along the foot, standing in the line of the shin
function wnFeet(p,c,i){const k=p.wn.sk,[a,b,s,F,U,X]=WN_V;for(const e of ['l','r']){if(!c.boneAt(i,'foot_'+e,a)||!c.boneAt(i,'ball_'+e,b)||!c.boneAt(i,'calf_'+e,s))return;F.subVectors(b,a);const L=F.length();U.subVectors(s,a).normalize();F.divideScalar(L);
    // (the ball of the foot is lower than the ankle: the sole's own way is up from that line)
    X.crossVectors(U,F).normalize();U.crossVectors(F,X);const q=WN_FT.pitch,C=Math.cos(q),S=Math.sin(q);s.copy(F).multiplyScalar(C).addScaledVector(U,S);U.multiplyScalar(C).addScaledVector(F,-S);const z=L/WN_FT.len;
    a.addScaledVector(U,-(WN_UP+WN_FT.up)*z).addScaledVector(s,WN_FT.fwd*z);WN_M.makeBasis(X.multiplyScalar(z*(p.uh?WN_FT.wideU:WN_FT.wide)),U.multiplyScalar(z),s.multiplyScalar(z*WN_FT.long));WN_M.setPosition(a);wnPut(k,WN_M)}}
// on the way down and back up: the pair hung from the hand by their laces; stood in the snow by the bench till they are on
function wnHeld(p,c,i){const w=p.wn,k=/^(k9|m|k7|cal_k)/.test(p.body)?'skh':'skf',V=WN_V,s=clamp(p.sc,0.7,1.05)*(WN_KID.test(p.body)?0.82:1),sx=Math.cos(p.yaw),sz=-Math.sin(p.yaw),fx=-sz,fz=sx;
  if(!c.boneAt(i,'hand_r',V[0]))return;const down=w.st==='lace'||w.st==='unlace';if(down){V[0].set(p.x-sx*0.42+fx*0.35,p.y,p.z-sz*0.42+fz*0.35)}
  // (hand_r is at the wrist: the knuckles a little under it; out from the leg, which is on their right, -x of their own)
  else V[0].y-=0.07;
  for(const e of [0,1]){const o=e?0.06:-0.055,a=down?0:e?0.35:0.12,h=down?0:0.43*s+e*0.035;WN_O.position.set(V[0].x+(down?sx*o*1.6:-sx*0.07)+fx*o*(down?0:0.8),V[0].y-h,V[0].z+(down?sz*o*1.6:-sz*0.07)+fz*o*(down?0:0.8));WN_O.rotation.set(a,p.yaw+(e?0.25:-0.15),0);WN_O.scale.setScalar(s);WN_O.updateMatrix();wnPut(k,WN_O.matrix);
    if(!down){V[1].set(0,0.27,0.0).applyMatrix4(WN_O.matrix);wnLine(V[0],V[1],0.004)}}}
// (wideU: round the fuller shoes of the close-up people)
const WN_FT={len:0.139,pitch:0.285,up:0.08,fwd:0.012,wide:1.16,wideU:1.26,long:1.2};
// everything they wear and hold, after the people are placed (tfDraw): p.wnC their crowd, p.wnI their place in it
function wnDraw(){if(!wn.ready)return;for(const k in wn.im)wn.im[k].count=0;const cx=camera.position.x,cz=camera.position.z,V=WN_V;
  for(const p of wn.people){const w=p.wn,i=p.wnI,c=p.wnC;p.wnI=-1;if(!w)continue;const d2=(p.x-cx)**2+(p.z-cz)**2;
    if(w.sled&&d2<26000){const S=w.sled;WN_O.position.set(S.x,S.y+0.005,S.z);WN_O.rotation.set(S.tilt,S.yaw,0);if(w.flat)WN_O.position.add(V[2].set(0,0,0.16).applyEuler(WN_O.rotation));WN_O.scale.setScalar(1);WN_O.updateMatrix();wnPut('sled',WN_O.matrix);
      if(S.rope&&i>=0&&c.boneAt(i,'hand_r',V[0])){V[1].set(0,0.2,0.55).applyMatrix4(WN_O.matrix);wnLine(V[0],V[1],0.005)}}
    if(w.k==='fish'&&d2<14000){WN_O.position.set(p.x,WN_ICE(),p.z);WN_O.rotation.set(0,p.yaw+0.6,0);WN_O.scale.setScalar(1);WN_O.updateMatrix();wnPut('bucket',WN_O.matrix);
      if(i>=0&&d2<5000&&c.boneAt(i,'hand_r',V[0])){const H=WN_HOLES[w.h];V[1].set(H[0],WN_ICE()+0.55,H[1]);WN_O.position.copy(V[0]).y-=0.03;const dx=V[1].x-V[0].x,dz=V[1].z-V[0].z,L=Math.hypot(dx,dz);WN_O.position.x+=dx/L*0.05;WN_O.position.z+=dz/L*0.05;
        const pt=clamp(-Math.asin(clamp((V[1].y-V[0].y)/0.62,-0.9,0.9)),-0.4,0.8);WN_O.rotation.set(pt,Math.atan2(dx,dz),0);WN_O.updateMatrix();wnPut('rod',WN_O.matrix);V[2].set(0,-0.006,0.62).applyMatrix4(WN_O.matrix);V[3].set(H[0],WN_ICE(),H[1]);wnLine(V[2],V[3],0.0014)}}
    if(i==null||i<0)continue;
    if(w.sk&&d2<4900)wnFeet(p,c,i);
    else if(w.k==='skate'&&!w.run&&!w.sk&&d2<4900)wnHeld(p,c,i);
    if(w.k==='shovel'&&d2<8100){if(w.clip==='shovel'&&p.fk==='shovel'&&c.propAt(i,WN_M)){WN_M.multiply(WN_SHM);wnPut('shovel',WN_M)}
      else if(c.boneAt(i,'hand_r',V[0])){WN_O.position.set(V[0].x,V[0].y-0.12,V[0].z);WN_O.rotation.set(1.05,p.yaw,0);WN_O.scale.setScalar(1);WN_O.updateMatrix();wnPut('shovel',WN_O.matrix)}}
    if((w.clip==='skate'||w.clip==='skate_kid')&&d2<900){const u=(p.ct||0)/(p.wnD||1),h=u<0.5?0:1;if(w.sn!==h){w.sn=h;wnSnd(p,'skate')}}}
  for(const c of wn.clods){WN_O.position.set(c.x,c.y,c.z);WN_O.rotation.set(c.a,c.a*0.7,0);WN_O.scale.setScalar(c.r);WN_O.updateMatrix();wnPut('clod',WN_O.matrix)}
  for(const k in wn.im){const I=wn.im[k];I.visible=I.count>0;if(I.count)I.instanceMatrix.needsUpdate=true}}
// how the clip's own shovel lies against ours
const WN_SHM=new THREE.Matrix4().makeTranslation(0,0.58,0).multiply(new THREE.Matrix4().makeRotationZ(Math.PI)).multiply(new THREE.Matrix4().makeScale(1,0.79,1));
// what they say they are doing (talk.js talkNow)
function wnDoing(p){const k=p&&p.wn&&p.wn.k;return k==='skate'?'skating on the bay':k==='watch'?'watching the skaters on the bay':k==='sled'?'sledding down the bank':k==='fish'?'ice fishing for perch':k==='shovel'?'shoveling the walk':''}
