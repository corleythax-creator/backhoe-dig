// Corley's Island: the townsfolk: people out walking the lakeside town's sidewalks, crossing at the crosswalks, looking
// in the shop windows and going in and out of the General Store; and cars driven into town from the cross street's ends
// and the beach road, which keep right, stop at the four-way stop and take their turn, wait for anyone in the way (people,
// the worker, a machine, another car), and park at the General Store or the marina, where the driver gets out, walks in,
// comes back a while later and drives off.
// The people are 46 characters (models/peds/peds.json) each built whole from MakeHuman's CC0 bodies, skins, hair and
// clothes by tools/peds (since v667 from_forge.mjs, out of High's own people; first build_folk.py in Blender, pack_folk.py): its own mesh (models/peds/folk_hi.bin, ~15,000
// triangles, or folk_lo.bin, ~3,000, below High) and texture (folk/<id>.webp, folk_lo/), skinned to 9 parts and drawn
// as one instanced mesh per character whose limbs swing in the vertex shader about its own joints (TF_GLSL, from
// cruise-brandon's PD_GLSL). The traffic cars are cruise-brandon's (the owner's other game, its CREDITS.md):
// models/cars.glb, tools/models/cars.js (sedan, hatchback, wagon, SUV and van from the CC-BY models in CREDITS.md): sedans, hatchbacks, wagons, SUVs, minivans, pickups and vans on treaded tyres
// and alloys, each in its own clear-coated colour.
// They are each device's own: not saved or synced, and how many is the Graphics setting Townsfolk (gfx.js `town`), fewer
// after dark. Nothing loads or moves until the camera comes within TF_NEAR of the town.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const TF_NEAR=360,TF_BOX=[-200,200,540,780],TF_CARS={sedan:4,hatch:3,wagon:1,suv:4,minivan:2,pickup:3,van:1};
// the paints, as often as they are seen on the road: whites, blacks, silvers and greys most, then a few colours (metallic: m)
const TF_PAINT=[[0xe9e9e6,0,4],[0xf2f0ea,0,2],[0x101113,0,3],[0xa9adb0,1,3],[0x5a5e62,1,3],[0x2b2e33,1,2],[0x7e1416,1,2],[0x1c335c,1,2],[0x23382d,1,1],[0xb3a284,1,1],[0x6e869b,1,1],[0x8a4a1c,1,1]];
// [people, cars] for the Townsfolk setting: Off, Few, Some, Busy
// (people trimmed about a third, Nov 10, for speed: were 24, 42, 120)
const TF_N=[[0,0],[16,9],[27,15],[78,21]];
// in the rooms (TF_ROOMS, interiors.js): customers in each shop besides its staff, for the setting; how near the camera
// must come for a room to fill (it empties again past TF_RFAR); the most drawn in the rooms at once
const TF_RN=[0,1,2,3],TF_RNEAR=70,TF_RFAR=95,TF_ROOM_CAP=130,TF_STAFF_OVER=10;
const tf={q:2,on:false,parked:[],parkedOn:false,load:0,bodies:null,chars:null,tex:null,M:null,cars:{},people:[],drive:[],t:0,spawnT:0,o:new THREE.Object3D(),fr:new THREE.Frustum(),fm:new THREE.Matrix4(),v:new THREE.Vector3()};
function tfGfx(q){tf.q=q??2;if(tf.M)for(const k in tf.M){const B=tf.M[k];B.m.castShadow=!!gfxCur.pbr;if(B.lo)B.lo.m.castShadow=!!gfxCur.pbr;if(B.fg&&B.fg.object)B.fg.object.castShadow=!!gfxCur.pbr}}
// ---------- the walks: sidewalk centre lines, crosswalks (x) and the ways to the store's door ----------
const MSX=5.3,MCN=646.85,MCS=657.15,TF_DOOR=[0,742.4],TF_GATE=[64,679.5];
// (the sidewalks are cut where the mid-block crosswalks land, MST_XW in mainland.js)
const [TF_XN,TF_XS]=MST_XW.z,TF_XX=MST_XW.x[1];
const TF_WALK=[[[-MSX,580],[-MSX,TF_XN]],[[-MSX,TF_XN],[-MSX,MCN]],[[MSX,580],[MSX,TF_XN]],[[MSX,TF_XN],[MSX,MCN]],[[-MSX,MCS],[-MSX,TF_XS]],[[-MSX,TF_XS],[-MSX,723]],[[MSX,MCS],[MSX,TF_XS]],[[MSX,TF_XS],[MSX,723]],
  [[-MSX,MCN],[-TF_XX,MCN]],[[-TF_XX,MCN],[-127,MCN]],[[MSX,MCN],[TF_XX,MCN]],[[TF_XX,MCN],[127,MCN]],[[-MSX,MCS],[-TF_XX,MCS]],[[-TF_XX,MCS],[-127,MCS]],[[MSX,MCS],[TF_XX,MCS]],[[TF_XX,MCS],[64,MCS]],[[64,MCS],[127,MCS]],[[64,MCS],[64,661],TF_GATE],
  {x:1,p:[[-MSX,TF_XN],[MSX,TF_XN]]},{x:1,p:[[-MSX,TF_XS],[MSX,TF_XS]]},{x:1,p:[[-TF_XX,MCN],[-TF_XX,MCS]]},{x:1,p:[[TF_XX,MCN],[TF_XX,MCS]]},
  {x:1,p:[[-MSX,MCN],[-5,645],[5,645],[MSX,MCN]]},{x:1,p:[[-MSX,MCS],[-5,659],[5,659],[MSX,MCS]]},
  {x:1,p:[[-MSX,MCN],[-7.8,648.3],[-7.8,655.7],[-MSX,MCS]]},{x:1,p:[[MSX,MCN],[7.8,648.3],[7.8,655.7],[MSX,MCS]]},
  [[-MSX,723],[-5.9,727],[-5.9,741.6],TF_DOOR],[[MSX,723],[6,727],[6,741.6],TF_DOOR],
  // Harbor Square (square.js): from the foot of Main Street's west sidewalk along the beach road to the green, round
  // it, and over the road to the promenade
  [[-MSX,580],[-12,578.5],[SQ.gx1,SQ.gz0]],[[SQ.gx1,SQ.gz0],[-57,SQ.gz0]],[[-57,SQ.gz0],[SQ.gx0,SQ.gz0]],[[SQ.gx0,SQ.gz0],[SQ.gx0,SQ.gz1]],
  [[SQ.gx0,SQ.gz1],[SQ.gx1,SQ.gz1]],[[SQ.gx1,SQ.gz1],[SQ.gx1,SQ.gz0]],{x:1,p:[[-57,SQ.gz0],[-57,568.6]]},{x:1,p:[[SQ.gx1,SQ.gz0],[SQ.gx1,568.6]]},
  [[-110,568.6],[-57,568.6]],[[-57,568.6],[SQ.gx1,568.6]],
  // the waterfront (waterfront.js): the promenade, the pier, the Landing, the shops along the beach road and the park
  ...WF_WALK].map(e=>{const p=e.p||e,L=[0];
    for(let i=1;i<p.length;i++)L.push(L[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));return {p,L,len:L[L.length-1],x:!!e.x,a:null,b:null}});
// the nodes where walks meet, each with its walks
const TF_NODES=[];
for(const e of TF_WALK)for(const end of ['a','b']){const q=end==='a'?e.p[0]:e.p[e.p.length-1];let n=TF_NODES.find(n=>Math.hypot(n.x-q[0],n.z-q[1])<0.05);
  if(!n)TF_NODES.push(n={x:q[0],z:q[1],e:[],door:[TF_DOOR,TF_GATE].some(D=>Math.hypot(q[0]-D[0],q[1]-D[1])<0.05)});n.e.push(e);e[end]=n}
// a point s along a polyline {p, L}: [x, z, dx, dz]
function tfAt(w,s){const p=w.p,L=w.L;let i=1;while(i<p.length-1&&L[i]<s)i++;const a=p[i-1],b=p[i],d=L[i]-L[i-1]||1,t=Math.min(1,Math.max(0,(s-L[i-1])/d));
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,(b[0]-a[0])/d,(b[1]-a[1])/d]}
const tfLine=pts=>{const L=[0];for(let i=1;i<pts.length;i++)L.push(L[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));return {p:pts,L,len:L[L.length-1]}};
// how high the surface is above the ground where someone stands: the asphalt, the raised sidewalks and the store's walk
function tfLift(x,z){if(x<-6&&x>-114&&z<616){const p=padAt(x,z);return p>-1e8?Math.max(0,p-baseHeight(x,z)):0}{const l=wfLift(x,z);if(l!==null)return l}if(Math.abs(x-TF_GATE[0])<1.4&&z>658.8&&z<TF_GATE[1]+0.5)return z<661?0.17-(z-658.8)/2.2*0.14:0.03;if(z>724.5)return z>740.2&&Math.abs(x)<15.5?0.12:0.04;if(x>56&&z<615)return 0.04;
  if(Math.abs(x)<MST.x+0.1&&z>556||Math.abs(z-MST.cz)<MST.cw+0.1&&Math.abs(x)>MST.x)return MST.lift;
  if(Math.abs(x)<MST.x+MST.curb+MST.walk+0.2&&z>576||Math.abs(z-MST.cz)<MST.cw+3.5&&Math.abs(x)<128)return mstRamp(x,z);return 0}
// ---------- the drives: poses [x, z, heading of travel, flags] joined by smooth curves ----------
// flags: 's' a stop sign (the car stops with its middle here, waits its turn), 'r' the stretch up to here is driven in
// reverse (backing out of a stall). Keep right: Main Street's lanes at x ±2, the cross street's at z 650.25 (west) and
// 653.75 (east), the beach roads 1.25 m either side of their middle
const N_=Math.PI,S_=0,E_=Math.PI/2,W_=-Math.PI/2;
// a lane: a road's middle line (as ISLAND_ROADS has it) offset to the right of travel by o, as poses
function tfLane(pts,o){const n=pts.length,P=[];for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)],c=pts[i],
    d1=i?Math.atan2(c[0]-a[0],c[1]-a[1]):null,d2=i<n-1?Math.atan2(b[0]-c[0],b[1]-c[1]):null,h=d1===null?d2:d2===null?d1:d1+Math.atan2(Math.sin(d2-d1),Math.cos(d2-d1))/2,
    k=o/Math.max(0.5,Math.cos(d1===null||d2===null?0:Math.atan2(Math.sin(d2-d1),Math.cos(d2-d1))/2));P.push([c[0]-Math.cos(h)*k,c[1]+Math.sin(h)*k,h])}return P}
const TF_BWR=[[-176,576.1],[-170,576],[-60,574],[-4,574]],TF_BER=[[4,574],[26,574],[36,582],[57.5,586.4]];
const TF_IN={E:[[146,650.25,W_],[140,650.25,W_]],W:[[-146,653.75,E_],[-140,653.75,E_]],B:tfLane(TF_BWR,1.25).slice(0,3)};
// the right turns at the four-way stop, round the curb's corner close in (a wide bezier would cut over the sidewalk)
const TF_RT_N=[[13.1,650.25,W_,'s'],[5.5,650.25,W_],[2,646.75,N_]],TF_RT_S=[[-13.1,653.75,E_,'s'],[-5.5,653.75,E_],[-2,657.25,S_]];
const TF_TO_ST={E:[[13.1,650.25,W_,'s'],[-2,657.5,S_],[-2,716,S_]],W:[...TF_RT_S,[-2,661,S_],[-2,716,S_]],
  B:[[-8,575.25,E_],[-2,581,S_],[-2,639.5,S_,'s'],[-2,716,S_]]};
const TF_BEACH_E=[[8,575.25,E_],...tfLane(TF_BER,1.25).slice(1)],TF_BEACH_W=tfLane(TF_BER.slice().reverse(),1.25).slice(0,3);
const TF_TO_MAR={E:[...TF_RT_N,[2,639,N_],[2,579.5,N_],[6.5,575.25,E_],...TF_BEACH_E],W:[[-13.1,653.75,E_,'s'],[2,642,N_],[2,579.5,N_],[6.5,575.25,E_],...TF_BEACH_E],B:[[-8,575.25,E_],...TF_BEACH_E]};
const TF_OUT_N={E:[[6.5,653.75,E_],[140,653.75,E_],[146,653.75,E_]],W:[[-6.5,650.25,W_],[-140,650.25,W_],[-146,650.25,W_]],
  B:[[2,581,N_],...tfLane(TF_BWR.slice().reverse(),1.25)]};
const TF_OUT_S={E:[[-2,581,S_],[-2,639.5,S_,'s'],[6.5,653.75,E_],[140,653.75,E_],[146,653.75,E_]],W:[[-2,581,S_],[-2,639.5,S_,'s'],[-6.5,650.25,W_],[-140,650.25,W_],[-146,650.25,W_]],
  B:tfLane(TF_BWR.slice().reverse(),1.25)};
// the stalls: the General Store's lot (nose to the store; the ones clear of its lamp poles) and the marina car park's north row;
// the aisles have a lane each way
const TF_STALLS=[...[-7.8,-11,-20.6,-23.8,8.2,14.6].map(x=>({k:'st',x,z:736.5,car:null})),...Array.from({length:14},(_,i)=>({k:'mar',x:65+i*3,z:585.9,car:null}))];
function tfArrive(from,S){const P=[...TF_IN[from]];
  if(S.k==='st'){P.push(...TF_TO_ST[from],[-2,722,S_]);
    if(S.x<0){if(S.x<-9){P.push([-5.5,727.5,W_]);if(S.x+4<-6.5)P.push([S.x+4,727.5,W_])}}
    else{P.push([2,729.5,E_]);if(S.x-4>3)P.push([S.x-4,729.5,E_])}
    P.push([S.x,S.z,S_])}
  else{P.push(...TF_TO_MAR[from],[62,594,E_]);if(S.x-4.5>63.5)P.push([S.x-4.5,594,E_]);P.push([S.x,S.z,N_])}
  return P}
function tfLeave(S,to){const P=[];
  if(S.k==='st'){const s=S.x<0?-1:1,bx=S.x+s*3.1;P.push([S.x,S.z,N_],[bx,s<0?729.5:727.5,s<0?W_:E_,'r'],[bx,s<0?729.5:727.5,s<0?E_:W_],[2,722,N_],[2,664.6,N_,'s'],...TF_OUT_N[to])}
  else P.push([S.x,S.z,S_],[S.x+3.2,590.8,E_,'r'],[S.x+3.2,590.8,W_],[62,590.8,W_],...TF_BEACH_W,[6,572.75,W_],...TF_OUT_S[to]);
  return P}
// samples every half metre: position, heading of travel, reverse, the speed it can be taken at, distance along; and the
// stops (stop signs, and where a car changes from reverse to forward)
function tfPath(poses,park){const X=[],Z=[],R=[],stop=[];
  for(let i=0;i<poses.length-1;i++){const [ax,az,ah]=poses[i],[bx,bz,bh,f]=poses[i+1],d=Math.hypot(bx-ax,bz-az),rev=!!(f&&f.includes('r'));
    if(d>0.01){const c=d*0.4,p1x=ax+Math.sin(ah)*c,p1z=az+Math.cos(ah)*c,p2x=bx-Math.sin(bh)*c,p2z=bz-Math.cos(bh)*c,n=Math.max(2,Math.ceil(d/0.5));
      for(let k=X.length?1:0;k<=n;k++){const t=k/n,u=1-t,A=u*u*u,B=3*u*u*t,C=3*u*t*t,D=t*t*t;X.push(A*ax+B*p1x+C*p2x+D*bx);Z.push(A*az+B*p1z+C*p2z+D*bz);R.push(rev?1:0)}}
    if(f&&f.includes('s'))stop.push({i:X.length-1,sign:true})}
  const n=X.length,S=new Float32Array(n),H=new Float32Array(n),V=new Float32Array(n);
  for(let i=1;i<n;i++)S[i]=S[i-1]+Math.hypot(X[i]-X[i-1],Z[i]-Z[i-1]);
  for(let i=0;i<n;i++){let a=Math.max(0,i-1),b=Math.min(n-1,i+1);if(R[a]!==R[i])a=i;if(R[b]!==R[i])b=i;if(a===b)b=Math.min(n-1,i+1);H[i]=Math.atan2(X[b]-X[a],Z[b]-Z[a])}
  const F=H.map((h,i)=>h+(R[i]?Math.PI:0));
  for(let i=1;i<n;i++)if(R[i]!==R[i-1])stop.push({i:i-1,cusp:true});stop.sort((p,q)=>p.i-q.i);
  // the turns: no more than about 0.2 g round them; slow in the lots, across Harbor Square and backing up
  for(let i=0;i<n;i++){const a=Math.max(0,i-3),b=Math.min(n-1,i+3);let dh=Math.abs(H[b]-H[a]);if(dh>Math.PI)dh=2*Math.PI-dh;
    const k=dh/Math.max(0.5,S[b]-S[a]),lot=Z[i]>723||X[i]>56&&Z[i]<615||X[i]>-108&&X[i]<-8&&Z[i]<579;V[i]=Math.min(TU.tfCarV,Math.sqrt(2/Math.max(k,1e-4)),lot?3.5:1e9,R[i]?1.4:1e9)}
  for(let i=n-2;i>=0;i--)V[i]=Math.min(V[i],Math.sqrt(V[i+1]*V[i+1]+2*2.2*(S[i+1]-S[i])));
  return {X,Z,R,S,H,F,V,stop,n,len:S[n-1],park}}
// ---------- loading: the people and their textures, then the cars, once the town is near ----------
// the limbs swing about each character's own joint heights (uJ: knee, hip, elbow, shoulder, from tools/peds)
const TF_GLSL=`#define TF_LSX 1.
attribute vec3 aSk;attribute vec4 aWalk;uniform vec4 uJ;
mat3 pdRot(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
vec3 pdRx(vec3 q,float a,float y){q.y-=y;q=pdRot(a)*q;q.y+=y;return q;}
mat3 pdRotZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
vec3 pdRz(vec3 q,float a,float y,float x){q.y-=y;q.x-=x;q=pdRotZ(a)*q;q.y+=y;q.x+=x;return q;}
void pdPart(float pP,inout vec3 p,inout vec3 n){pP=floor(pP+0.5);if(pP<0.5)return;float leg=pP<2.5||(pP>4.5&&pP<6.5)?1.:0.,L=mod(pP,2.);
  if(abs(aWalk.z)>0.001){float lp=abs(aWalk.z),fc=aWalk.z<0.?1.:0.,sx=L>0.5?TF_LSX:-TF_LSX,one=sx>0.?1.:0.;
    if(pP>4.5){if(leg>0.5){float k=mix(0.12,mix(1.0,0.35,fc),one)*lp;p=pdRx(p,k,uJ.x);n=pdRot(k)*n;}else{float e=-mix(0.7,mix(0.45,1.1,fc),one)*lp;p=pdRx(p,e,uJ.z);n=pdRot(e)*n;}}
    if(leg>0.5){float h=-0.55*one*(1.-fc)*lp,ab=sx*mix(0.28,0.14,one)*lp;p=pdRx(p,h,uJ.y);n=pdRot(h)*n;p=pdRz(p,ab,uJ.y,sx*0.1);n=pdRotZ(ab)*n;}
    else{float fl=-0.3*(1.-fc)*lp,ab=sx*mix(mix(1.1,0.3,fc),mix(1.4,2.2,fc),one)*lp;p=pdRx(p,fl,uJ.w);n=pdRot(fl)*n;p=pdRz(p,ab,uJ.w,sx*0.17);n=pdRotZ(ab)*n;}
    return;}
  if(aWalk.y<-0.5){if(pP>4.5){float k=leg>0.5?1.5:-1.1;p=pdRx(p,k,leg>0.5?uJ.x:uJ.z);n=pdRot(k)*n;}float s=leg>0.5?-1.5:-0.22;p=pdRx(p,s,leg>0.5?uJ.y:uJ.w);n=pdRot(s)*n;return;}
  float am=abs(aWalk.y),sg=leg>0.5?(L>0.5?1.:-1.):(L>0.5?-1.:1.),sw=sin(aWalk.x)*am*sg,cw=cos(aWalk.x)*sg;
  if(pP>4.5){if(leg>0.5){float k=am*1.5*max(0.,-cw)+am*0.25;p=pdRx(p,k,uJ.x);n=pdRot(k)*n;}
    else{float e=-0.22-am*0.5*max(0.,-sin(aWalk.x)*sg);p=pdRx(p,e,uJ.z);n=pdRot(e)*n;}}
  float a=leg>0.5?sw:sw*0.85;p=pdRx(p,a,leg>0.5?uJ.y:uJ.w);n=pdRot(a)*n;}
void pdSkin(inout vec3 p,inout vec3 n){vec3 p1=p,n1=n,p2=p,n2=n;pdPart(aSk.x,p1,n1);pdPart(aSk.y,p2,n2);p=mix(p1,p2,aSk.z);n=normalize(mix(n1,n2,aSk.z));}`;
// whether the people near you are drawn on the detailed mesh of these: Medium and Work, where Human Forge's are not
const tfHiWant=()=>!gfxCur.forge&&(gfxCur.pbr||!!gfxCur.folkHi);
// the detailed mesh brought in after Graphics went down to such a level from one that had loaded the light one only: it
// becomes each character's own (B.m), and the light one the far one (B.lo), as if it had loaded so
// (one person a frame: all 46 in one go held a frame 0.2 s on the test machine)
function tfHiLater(){if(tf.hiQ){const Q=tf.hiQ,c=Q.L.pop(),B=c&&tf.M[c.id];if(!Q.L.length)tf.hiQ=null;if(!B||B.lo)return;
    const lo={m:B.m,walk:B.walk,n:0,cap:B.cap,tex:B.tex,texing:B.texing};Object.assign(B,tfMeshOne(c,Q.b,'hi','models/peds/folk/',B.cap),{texing:0,lo});return}
  if(tf.hiT||tf.load!==2||!tf.M||!tfHiWant()||Object.values(tf.M).some(B=>B.lo))return;tf.hiT=1;
  fetch('models/peds/folk_hi.bin').then(r=>{if(!r.ok)throw new Error('folk_hi.bin');return r.arrayBuffer()}).then(b=>{tf.hiQ={b,L:tf.chars.slice()}}).catch(e=>{tf.hiT=0;console.warn('townsfolk hi:',e)})}
// each character's mesh (folk_hi.bin near you on Medium and Work graphics, folk_lo.bin on Low and past gfxCur.folkHi)
// and texture (folk/<id>.webp, folk_lo/), loaded
// when someone first wears that look. Where Human Forge draws the people (gfxCur.forge), these meshes only stand in
// until a character's crowd is built (or if it fails), so the light ones do: 4 MB less to fetch at the start
function tfLoad(){if(tf.load)return;tf.load=1;const B='models/peds/',lod=tfHiWant()?'hi':'lo',j=u=>fetch(B+u).then(r=>{if(!r.ok)throw new Error(u);return r});
  Promise.all([j('peds.json').then(r=>r.json()),j('folk.json').then(r=>r.json()),j('folk_'+lod+'.bin').then(r=>r.arrayBuffer())]).then(([ch,fk,buf])=>{
    const by={};for(const f of fk.chars)by[f.id]=f;tf.chars=ch.chars.filter(c=>by[c.id]);for(const c of tf.chars)c.folk=by[c.id];
    tf.use=new Array(tf.chars.length).fill(0);tfMeshes(buf,lod,B+(lod==='hi'?'folk/':'folk_lo/'));tf.load=2;
    // and with the detailed look, the light one too, for people farther off than gfxCur.folkHi (tfDraw): loaded after
    if(lod==='hi')j('folk_lo.bin').then(r=>r.arrayBuffer()).then(b=>{for(const c of tf.chars){const H=tf.M[c.id];if(H)H.lo=tfMeshOne(c,b,'lo',B+'folk_lo/',H.cap)}}).catch(e=>console.warn('townsfolk lo:',e))}).catch(e=>{console.warn('townsfolk:',e);tf.load=-1});
  mdlLoad('cars',sc=>{const top=sc.getObjectByName('cars')||sc;for(const k in TF_CARS){const hi=top.getObjectByName(k),lo=top.getObjectByName(k+'_lo');if(hi&&lo)tfCarModel(k,hi,lo)}
    // no car drives in until every kind's shaders and pictures are ready (gpuWarm, main.js), so none stalls a frame
    const W=new THREE.Group();for(const k in tf.cars){const g=tf.cars[k].g.clone(true);g.traverse(o=>{if(o.userData.paint)o.material=tfCarPaint(0.5)});W.add(g)}
    tf.carsW=1;gpuWarm(W).then(()=>{tf.carsOk=1})})}
// one character's mesh from the packed file (layout in tools/peds/pack_folk.py)
function tfGeo(buf,r){const g=new THREE.BufferGeometry(),nv=r.nv,n=new Int8Array(buf,r.n,nv*4),N=new Float32Array(nv*3),k=new Uint8Array(buf,r.sk,nv*4),K=new Float32Array(nv*3);
  for(let i=0;i<nv;i++){N[3*i]=n[4*i]/127;N[3*i+1]=n[4*i+1]/127;N[3*i+2]=n[4*i+2]/127;K[3*i]=k[4*i];K[3*i+1]=k[4*i+1];K[3*i+2]=k[4*i+2]/255}
  g.setAttribute('position',new THREE.Float32BufferAttribute(Float32Array.from(new Int16Array(buf,r.p,nv*3),v=>v/1000),3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(Float32Array.from(new Uint16Array(buf,r.uv,nv*2),v=>v/65535),2));g.setAttribute('aSk',new THREE.BufferAttribute(K,3));
  g.setIndex(new THREE.BufferAttribute(r.u32?new Uint32Array(buf,r.i,r.ni):new Uint16Array(buf,r.i,r.ni),1));return g}
// one instanced mesh per character, each on its own material (its texture, its joints) sharing one shader; hair,
// eyebrows and glasses cut out of the texture
function tfMeshes(buf,lod,texDir){const cap=TF_N[3][0]+TF_N[3][1]+4+TF_ROOM_CAP;tf.M={};
  for(const c of tf.chars)tf.M[c.id]=tfMeshOne(c,buf,lod,texDir,cap)
  // the textured look's shader, built now in the background so the first picture to arrive doesn't stall a frame
  const c0=tf.chars[0];if(c0){const W=new THREE.InstancedMesh(tf.M[c0.id].m.geometry,tfMat({value:new THREE.Vector4()}),1),t=new THREE.DataTexture(new Uint8Array(4),1,1);
    t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;W.material.map=t;W.material.color.set(0xffffff);W.castShadow=!!gfxCur.pbr;gpuWarm(W)}}
function tfMeshOne(c,buf,lod,texDir,cap){const f=c.folk,J=f.joint,uJ={value:new THREE.Vector4(J.knee,J.hip,J.elbow,J.shoulder)};
  const mat=tfMat(uJ),g=tfGeo(buf,f[lod]),walk=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4);walk.setUsage(THREE.DynamicDrawUsage);g.setAttribute('aWalk',walk);
  const m=new THREE.InstancedMesh(g,mat,cap);m.count=0;m.frustumCulled=false;m.castShadow=!!gfxCur.pbr;m.receiveShadow=true;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.visible=false;
  scene.add(m);return {m,walk,n:0,cap,tex:texDir+c.id+'.webp'}}
// skin and cloth (tfSkinLook, on every townsperson's material): their texture holds both, so skin is told from the colour
// (warm, moderately saturated: tfSkin); skin takes a softer, slightly glossier finish and light glowing warm through
// its edges against the light, cloth a soft sheen of fibres at its edges. Both only add to light already falling on
// them, so a person in shade or at night stays dark. How strongly: Tuning tfLook (read live)
const tfLookU={value:1},tfLookN={value:0};
const TF_LOOK_F=`uniform float uTfLook,uTfUp,uTfAdd,uTfN;
float tfSkin(vec3 c){float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),s=(mx-mn)/max(mx,1e-3);
  return step(c.b,c.g)*step(c.g,c.r)*smoothstep(0.18,0.3,s)*(1.0-smoothstep(0.62,0.78,s))*smoothstep(0.04,0.1,mx)*smoothstep(0.02,0.06,c.r-c.b);}`;
// cloth's folds (High's close-ups and the people near you): worked out from where the point is on the body at rest, so
// they stay put as it moves. Soft drapes down the body and skirt of a coat, creases across the arm at the elbow, across the
// leg at the knee and over the shoe, pulls from the armpit; each person's own by uTfSeed. p: metres on a 5 ft 9 person.
const tfFoldU={value:1};
const TF_FOLD_P=`
uniform float uTfFold,uTfSeed,uTfTall,uTfLock;
float tfHs(vec3 p){p=fract(p*0.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float tfNo(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(mix(tfHs(i),tfHs(i+vec3(1,0,0)),f.x),mix(tfHs(i+vec3(0,1,0)),tfHs(i+vec3(1,1,0)),f.x),f.y),mix(mix(tfHs(i+vec3(0,0,1)),tfHs(i+vec3(1,0,1)),f.x),mix(tfHs(i+vec3(0,1,1)),tfHs(i+vec3(1,1,1)),f.x),f.y),f.z);}
float tfRg(float n){n=1.0-abs(2.0*n-1.0);return n*n*(3.0-2.0*n);}
float tfGa(float x,float w){x/=w;return exp(-x*x);}
float tfFolds(vec3 p,float top){
  float ax=abs(p.x),mx=clamp(p.x*14.0,-1.0,1.0),sd=10.0+mx*7.0;vec3 s=vec3(uTfSeed*7.0,uTfSeed*3.0,uTfSeed);
  vec3 wp=p+0.05*(vec3(tfNo(p*7.0+s),tfNo(p*7.0+s+9.0),tfNo(p*7.0+s+21.0))-0.5);
  float arm=smoothstep(-0.012,0.02,(ax-0.2)-(1.295-p.y)*0.66)*step(1.0,p.y);
  // along the arm and across it (it hangs out from the body at rest)
  float al=(ax-0.17)*0.66+(1.39-p.y)*0.75,ac=(ax-0.17)*0.75-(1.39-p.y)*0.66;
  float el=tfGa(al-0.26,0.1),cu=smoothstep(0.42,0.5,al)*0.8,sh=tfGa(al-0.03,0.07);
  float ha=tfRg(tfNo(vec3((al+wp.x-p.x+0.35*ac)*30.0+sd,ac*9.0,p.z*10.0)+s))*(0.3+el+0.6*cu+0.5*sh);
  // the body and the skirt of a coat
  float lo=smoothstep(1.02,0.8,p.y);
  float hb=tfRg(tfNo(vec3(wp.x*13.0,p.y*2.6,wp.z*13.0)+s))*(0.45+0.8*lo)
    +tfRg(tfNo(vec3(wp.x*9.0,(wp.y-ax*0.8)*13.0,wp.z*5.0)+s+40.0))*(0.35+0.5*tfGa(p.y-1.05,0.1)+0.6*tfGa(ax-0.17,0.05)*tfGa(p.y-1.27,0.12));
  // trousers: at the knee, the crotch and over the shoe
  float kn=tfGa(p.y-0.5,0.09),an=smoothstep(0.24,0.1,p.y),cr=tfGa(p.y-0.9,0.07);
  float hl=tfRg(tfNo(vec3(wp.x*8.0,(wp.y+p.z*0.5)*24.0,wp.z*8.0)+s+70.0))*(0.18+0.8*kn+1.1*an+0.6*cr)+0.45*tfRg(tfNo(vec3(wp.x*18.0,p.y*3.0,wp.z*18.0)+s+90.0));
  return mix(mix(hl,hb,top),ha,arm);}
`,TF_FOLD_F=`
  {float fk=uTfFold*step(vHfFbP.y/uTfTall,0.84)*(vHfFb0.x>4.5&&vHfFb0.x<5.5?0.0:1.0);
  if(vHfFb0.y>0.0&&fk>0.0){vec3 fp=vHfFbP*(1.75/uTfTall);float tp=clamp(vTfTop,0.0,1.0);tp=max(tp,smoothstep(0.98,1.04,fp.y));
    float fh=tfFolds(fp,tp),am=fk*mix(0.009,0.016,tp)*(vHfFb0.x>1.5&&vHfFb0.x<2.5?0.6:abs(vHfFb0.y-9.0)<0.1?0.6:1.0);
    vec2 fg=vec2(dFdx(fh),dFdy(fh));fg*=min(1.0,45.0*length(fwidth(fp))/(length(fg)+1e-7));normal=hfFbBump(-vViewPosition,normal,fg*am,gl_FrontFacing?1.0:-1.0);
    diffuseColor.rgb*=mix(1.0,mix(0.84,1.04,smoothstep(0.0,0.6,fh)),fk);}}
`;

// hair in locks: each lock's own shade and roundness across the strands, darker in the gaps between, single strands in it
const TF_HAIR_F=`
  {float ha=hfHairAxis;vec2 hs=max(hfHairRect.zw-hfHairRect.xy,vec2(0.05)),hu=HF_UV/hs;float c=ha<0.5?hu.x:hu.y,l=ha<0.5?hu.y:hu.x;
  float wv=c+0.02*sin(l*9.0+c*17.0)+0.012*sin(l*21.0+c*41.0),k1=tfNo(vec3(wv*26.0,l*2.0,3.0)),k2=tfNo(vec3(wv*85.0,l*3.0,11.0)),k3=tfNo(vec3(c*320.0,l*5.0,23.0));
  float fw=fwidth(c),f2=1.0-smoothstep(0.3,1.0,fw*85.0),f3=1.0-smoothstep(0.3,1.0,fw*320.0),hh=0.0035*k1+0.0016*k2*f2+0.0004*k3*f3;
  vec2 hg=vec2(dFdx(hh),dFdy(hh));hg*=min(1.0,1.1*length(fwidth(vViewPosition))/(length(hg)+1e-9));
  if(hfInHair()>0.5){float ka=uTfFold*uTfLock;normal=tfBump(-vViewPosition,normal,hg*ka,gl_FrontFacing?1.0:-1.0);
    diffuseColor.rgb*=mix(1.0,(0.62+0.6*smoothstep(0.1,0.75,k1))*(1.0+0.45*(k2-0.5)*f2)*(1.0+0.5*(k3-0.5)*f3),ka);}}
`,TF_BUMP=`vec3 tfBump(vec3 pos,vec3 n,vec2 dH,float fd){vec3 sx=dFdx(pos),sy=dFdy(pos),r1=cross(sy,n),r2=cross(n,sx);float det=dot(sx,r1)*fd;return normalize(abs(det)*n-sign(det)*(dH.x*r1+dH.y*r2));}
`;
// (uTfLock 0: tied hair whose picture runs both ways, where the locks came out as a weave)
const tfSeed=id=>{let h=7;for(const c of id||'')h=(h*31+c.charCodeAt(0))%997;return h/97};
function tfSkinLook(M,id){if(!M||M.userData.tfLook||!M.isMeshStandardMaterial)return M;M.userData.tfLook=1;const uUp={value:id&&tfSkinUp[id]||1},uAd={value:id&&tfTops[id]?tfTops[id].a:0};const ob=M.onBeforeCompile,ck=M.customProgramCacheKey;
  M.onBeforeCompile=(sh,r)=>{if(ob)ob.call(M,sh,r);sh.uniforms.uTfLook=tfLookU;sh.uniforms.uTfN=tfLookN;sh.uniforms.uTfUp=uUp;sh.uniforms.uTfAdd=uAd;sh.uniforms.uTfFold=tfFoldU;sh.uniforms.uTfSeed={value:tfSeed(id)};sh.uniforms.uTfLock={value:/^(k8_girl|k11_girl|f30_jog)$/.test(id)?0:1};sh.uniforms.uTfTall={value:M.userData.tfTall||1.75};const cl=sh.vertexShader.includes('attribute float hfCloth;')&&sh.fragmentShader.includes('vHfFb0'),cw=!cl&&sh.vertexShader.includes('hfM = hfMat();');
    // (light past full sun on them, a lamp a few steps off with street lamps beside it, eased down, sooner at night, uTfN, and its warm colour with it: faces and coats washed out, brown skin turned orange, in the worker's headlamp)
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+TF_LOOK_F)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nfloat tfSk=tfSkin(diffuseColor.rgb)*min(uTfLook,1.0);'+(cl?'if(vHfFb0.y>0.0)tfSk=0.0;':cw?'tfSk*=1.0-min(vTfCl,1.0);':'')+'roughnessFactor=mix(roughnessFactor,0.55,tfSk);')
      .replace('#include <aomap_fragment>','#include <aomap_fragment>\n{vec3 q=reflectedLight.directDiffuse/max(diffuseColor.rgb,vec3(0.004));float L=max(q.r,max(q.g,q.b)),kn=mix(1.3,0.6,uTfN),L2=L>kn?kn+(L-kn)*mix(0.3,0.12,uTfN):L;float k=L2/max(L,1e-3);reflectedLight.directDiffuse*=k*mix(vec3(1.0),vec3(L)/max(q,vec3(0.3*L+1e-3)),0.6*uTfN);reflectedLight.directSpecular*=k;}\n{float rim=pow(1.0-clamp(abs(dot(normal,normalize(vViewPosition))),0.0,1.0),3.0);vec3 lit=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;\n'+
        'reflectedLight.indirectDiffuse+=lit*rim*mix(vec3(0.16),vec3(0.42,0.16,0.09),tfSk)*uTfLook;reflectedLight.directDiffuse*=mix(vec3(1.0),vec3(1.05,0.985,0.96),tfSk*min(uTfLook,1.0));}\n'+
        // (clothes: the sky's blue from above and the bricks' red from below, turned by every fold, made grey cloth look stained in
        // blue and olive patches: most of that light's colour let go, its strength kept)
        (cl||cw?'{float ck='+(cl?'step(0.001,vHfFb0.y)':'min(vTfCl,1.0)')+'*0.7*min(uTfLook,1.0);vec3 q=reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(0.004));reflectedLight.indirectDiffuse*=mix(vec3(1.0),vec3(dot(q,vec3(0.2126,0.7152,0.0722)))/max(q,vec3(0.004)),ck);}':''))
      // (hair's shine kept to a few times what the hair itself gives back: a lamp close by laid grey bars over black hair)
      .replace('reflectedLight.directSpecular += hs * diffuseColor.a;','{vec3 hd=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,h3=reflectedLight.directSpecular+hs;float hb=max(hc.r,max(hc.g,hc.b))+1e-4,hk=max(hd.r,max(hd.g,hd.b))/hb*(hb*1.5+0.009)+1e-5,h2=max(h3.r,max(h3.g,h3.b));reflectedLight.directSpecular=h3*mix(1.0,hk/(hk+h2),min(uTfLook,1.0));}');
    // the top's own colour (tfTopMark): a close-up's a uniform; the crowd's per person, its instance colour kept to the top (black: as it was made).
    // The cloth's light and dark is kept and its own colour let go, or the picture's faint blotches come up with it
    if(cl){sh.uniforms.uTfTop=M.userData.tfTop||(M.userData.tfTop={value:new THREE.Vector3(0,0,0)});
      sh.vertexShader=sh.vertexShader.replace('attribute float hfCloth;','attribute vec4 hfCloth;\nvarying float vTfTop;').replace('int(hfCloth + 0.5)','int(hfCloth.x + 0.5)').replace('#include <color_vertex>','#include <color_vertex>\nvTfTop=hfCloth.z;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uTfTop;varying float vTfTop;').replace('roughnessFactor = clamp(roughnessFactor * (1.0 + 0.3 * relief * (0.5 - h)), 0.04, 1.0);\n  }',m=>m+TF_FOLD_F+(sh.fragmentShader.includes('float hfInHair()')?TF_HAIR_F:'')).replace('uniform vec3 uTfTop;',m=>m).replace(/void\s+main\s*\(\s*\)/,m=>TF_FOLD_P+TF_BUMP+m).replace('#include <color_fragment>','if(vHfFb0.y<=0.0&&hfInHair()<0.5)diffuseColor.rgb*=uTfUp/(1.0+diffuseColor.rgb*(uTfUp-1.0));\n#include <color_fragment>\nif(vTfTop>0.5&&uTfTop.x+uTfTop.y+uTfTop.z>0.0)diffuseColor.rgb=uTfTop*(uTfAdd+dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722)));')}
    else if(cw){sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vTfTop,vTfCl;')
        .replace('#include <uv_vertex>','#include <uv_vertex>\n{float k=step(1.5,uv.x)+step(3.5,uv.x);vTfCl=step(0.5,k);vTfTop=vTfCl*step(k,1.5);\n#ifdef USE_MAP\nvMapUv.x-=2.0*k;\n#endif\n#ifdef USE_NORMALMAP\nvNormalMapUv.x-=2.0*k;\n#endif\n}')
        .replace('#include <color_vertex>','#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nif(vTfTop<0.5||vColor.r+vColor.g+vColor.b<=0.0)vColor.rgb=vec3(1.0);else vTfTop=2.0;\n#endif');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vTfTop,vTfCl;').replace('#include <color_fragment>',''+(sh.fragmentShader.includes('float hfInHair()')?'if(vTfCl<0.5&&hfInHair()<0.5)diffuseColor.rgb*=uTfUp/(1.0+diffuseColor.rgb*(uTfUp-1.0));':'')+'if(vTfTop>1.5)diffuseColor.rgb=vec3(uTfAdd+dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722)));\n#include <color_fragment>')}
    // Human Forge's pictures are read as sRGB by the card; the game's own colour step (core.js) took them from sRGB once more,
    // which turned skin and shut eyelids orange, lips red and coats maroon: three.js's own step for these people
    // (the light people of Low and Medium too)
    sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',SC0.color_fragment)};
  M.customProgramCacheKey=()=>(ck?ck.call(M):'')+'|tfLook6';M.needsUpdate=true;return M}
// The jacket or sweater of each look, marked on its mesh (the garment that covers most of the chest, by
// its fabric; a close-up's in the third byte of _CLOTH, a crowd's as 2 added to u, and 4 on other clothes, as a crowd has no attribute to spare), and its mean colour, so it can be given another: more people are about than looks (32), and two
// of one look side by side were the same person twice (tfTopOf). A suit, or a top whose cloth is the trousers' too, stays.
const TF_TOPS=['#6b3a38','#3d4a5c','#8c7453','#4f5742','#8f897d','#4a4852','#6f5140','#3f5250','#63686d','#343d50'].map(c=>[1,3,5].map(i=>(parseInt(c.slice(i,i+2),16)/255)**2.2)).map(c=>({r:c[0],g:c[1],b:c[2]})),TF_TOP1=new THREE.Vector3(0,0,0),tfTops={},tfSkinUp={};
function tfTopMark(g,H,uv){const C=g.attributes.hfCloth,P=g.attributes.position,X=g.index;if(!C||C.itemSize!==4||!P||!X)return null;const a=C.array,n=P.count,N={},L={};let lb=0;
  for(let i=0;i<n;i++){const k=a[i*4],y=P.getY(i)/H;if(!k)continue;if(y>0.62&&y<0.78)N[k]=(N[k]||0)+1;if(y<0.2&&y>0.1){lb++;L[k]=(L[k]||0)+1}}
  let f=0;for(const k in N)if(!f||N[k]>N[f])f=+k;if((L[f]||0)>lb*0.1)f=0;
  // (piece by piece: a knitted hat over a knitted sweater is not the sweater)
  const R=new Int32Array(n),lo=new Float32Array(n).fill(9),I=X.array,up=i=>{while(R[i]!==i)i=R[i]=R[R[i]];return i};for(let i=0;i<n;i++)R[i]=i;for(let i=0;i<I.length;i+=3){const p=up(I[i]);R[up(I[i+1])]=p;R[up(I[i+2])]=p}
  for(let i=0;i<n;i++){const p=up(i);lo[p]=Math.min(lo[p],P.getY(i)/H)}
  const U=g.attributes.uv,M=new Uint8Array(n);for(let i=0;i<n;i++)M[i]=!a[i*4]?0:f&&a[i*4]===f&&lo[up(i)]<0.86?1:2;
  if(uv){if(!g.userData.tfTop){g.userData.tfTop=M;for(let i=0;i<n;i++)if(M[i])U.setX(i,U.getX(i)+2*M[i]);U.needsUpdate=true}}else{for(let i=0;i<n;i++)a[i*4+2]=M[i]===1?1:0;C.needsUpdate=true}return M}
// (its mean colour, from the look's own picture at the marked points)
function tfTopSet(id,t){const G=t.lods.md||t.lods.hi||Object.values(t.lods)[0],H=t.height||1.75;let any=null;for(const k in t.lods)any=tfTopMark(t.lods[k],H,true)||any;const im=t.tex&&t.tex.image;if(!any||!im||!im.width)return;
  try{const c=document.createElement('canvas'),S=c.width=c.height=256,x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,S,S);const D=x.getImageData(0,0,S,S).data,U=G.attributes.uv,A=G.userData.tfTop,m=[0,0,0],hr=t.hair&&t.hair.rect;let n=0,sl=0,sn=0;if(!A)return;const at=(u,w)=>(Math.min(S-1,Math.max(0,(t.tex.flipY?1-w:w)*S|0))*S+Math.min(S-1,Math.max(0,u*S|0)))*4,ln=v=>Math.pow(v/255,2.2);
    for(let i=0;i<U.count;i+=2){const u=U.getX(i)-2*A[i],w=U.getY(i),q=at(u,w);if(A[i]===1){for(let j=0;j<3;j++)m[j]+=ln(D[q+j]);n++}
      else if(!A[i]&&!(hr&&u>=hr[0]&&u<=hr[2]&&w>=hr[1]&&w<=hr[3])){sl+=ln(D[q])*0.2126+ln(D[q+1])*0.7152+ln(D[q+2])*0.0722;sn++}}
    if(n<20)return;for(let j=0;j<3;j++)m[j]/=n;const l=Math.max(0.006,m[0]*0.2126+m[1]*0.7152+m[2]*0.0722);
    // (a dark one's shades drawn closer to its mean (a, added to each): brought up to a lighter colour, differences too small to see in black cloth came out as pale patches)
    const v=clamp(l/0.07,0.2,1);tfTops[id]={l,a:l*(1-v)/v,k:TF_TOPS.map(c=>new THREE.Vector3(c.r*v/l,c.g*v/l,c.b*v/l))}}catch(e){}}
// p's: the first of a look wears it as it was made (near-black ones in a colour, or the winter town is all in black); each
// other of that look (p.tw, tfTwin) in a colour of theirs, the same whenever they are about
function tfTopOf(p){const T=tfTops[p.body],w=p.tw||0;if(!T||!w&&T.l>0.03)return TF_TOP1;let h=0;for(const c of p.body)h=(h*31+c.charCodeAt(0))>>>0;return T.k[(h+w*3)%T.k.length]}
function tfMat(uJ){const mat=new THREE.MeshStandardMaterial({roughness:0.86,envMap:skyEnv,envMapIntensity:0.5,alphaTest:0.5,side:THREE.DoubleSide,color:0x808080});
  mat.onBeforeCompile=sh=>{sh.uniforms.uJ=uJ;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\n'+TF_GLSL)
    .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvec3 pdP=position,pdN=objectNormal;pdSkin(pdP,pdN);objectNormal=pdN;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=pdP;')};
  mat.customProgramCacheKey=()=>'townfolk2';return tfSkinLook(mat)}
// a character's texture, the first time someone in town wears it
// (v614) packed when models/peds/ktx.json lists it (tools/ktx_people.mjs: the .ktx2 beside the WebP, 1.4 MB unpacked on
// the card for a light one, about a sixth of that packed), else the WebP as before
const tfPd={idx:null};
function tfPdIdx(){return tfPd.idx||(tfPd.idx=!KTX_ON?Promise.resolve({}):fetch('models/peds/ktx.json').then(r=>r.ok?r.json():null).then(j=>j&&j.format==='island-peds-tex/1'&&j.tex||{}).catch(()=>({})))}
function tfTex(B){if(B.texing)return;B.texing=1;const M=B.m.material;const put=t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
    gpuUp([t]).then(()=>{M.map=t;M.color.set(0xffffff);M.needsUpdate=true})},webp=()=>new THREE.TextureLoader().load(B.tex,put,undefined,()=>{}),
    k=B.tex.replace(/^models\/peds\//,'').replace(/\.webp$/,'');
  tfPdIdx().then(T=>{if(!T[k])return webp();ktxReady().then(L=>L.loadAsync(B.tex.replace(/\.webp$/,'.ktx2'))).then(put,webp)})}
// ---------- Human Forge (High and Ultra graphics, gfxCur.forge): the same 46 people rigged with a skeleton and real
// animation clips (models/people, from the human-forge repo; README "Townsfolk"), one GPU-skinned crowd per character
// in use. The runtime loads with the townsfolk (near town only); until it and a character's crowd are ready, or if
// either fails, that character draws on its old mesh. The crowds' clocks are never run (no forge.update): each person
// keeps their own clip time (p.ct), handed over as the clip's offset, since tfDraw packs whoever is in view every frame
// (and, with Human Forge's mocap_action pack loaded, TF_FALL: a shot's stagger and a real fall, tfFdOf)
// (Human Forge's pack `standing`: the weight on one leg, hands hanging, in the pockets, folded or crossed, and quieter
// talking, tfStand picks). TF_SLOW: a clip's share of the 15 frames a second it is baked at (slow ones need few), and no
// mirrored copy of it: only walks, runs and sitting have one. A person's baked poses were 10.6 MB on the card, now 6
const TF_STAND=['stand_easy','stand_easy_r','stand_pockets','stand_folded','stand_crossarms','talk_easy','talk_both'],TF_SLOW=Object.assign(Object.fromEntries(AC_CLIPS.concat('point').map(k=>[k,1])),{idle:0.35,stand_listen:0.35,talk:0.6,drive:0.35,phone:0.6,read:0.5,sit_listen:0.5},Object.fromEntries(TF_STAND.map(k=>[k,k[0]==='t'?0.6:0.35])));
const TF_FG_CLIPS=['walk','walk_brisk','walk_easy','walk_sway','walk_old','idle','talk',...TF_STAND,'sit','drive','run','point','die_b','die_f','cower',...AC_CLIPS],TF_ONCE=new Set(['reach_high','pick_up_low','sit_down','stand_up']),TF_FALL=['hit_chest','fall_down'],TF_FALLK=new Set(TF_FALL);
function tfForge(){const F=tf.F||(tf.F={st:0});if(F.st||!gfxCur.forge)return;F.st=1;
  // (the mocap_action pack, 0.5 MB, only here on High and Ultra: the shot's stagger and the fall, TF_FALL; without it they go down as before)
  const go=()=>HumanForge.load(THREE,'models/people/',{pace:()=>LOADP.done?TU.tfUltraMs??3:0}).then(f=>{F.f=f;F.ref=f.library.anims.ref_pelvis||0.97;return f.pack('mocap_action').then(()=>{F.act=!!(f.clips.fall_down&&f.clips.hit_chest)},e=>console.warn('townsfolk falls:',e)).then(()=>f.pack('standing')).catch(e=>console.warn('townsfolk standing:',e))}).then(()=>{F.st=2}).catch(e=>{console.warn('townsfolk forge:',e);F.st=-1});
  if(!window.HumanForgeFace){const q=document.createElement('script');q.src='models/people/human-forge-face.js';document.head.appendChild(q)}
  if(window.HumanForge)return go();const s=document.createElement('script');s.src='models/people/human-forge.js';s.onload=go;s.onerror=()=>{F.st=-1};document.head.appendChild(s)}
// a character's crowd, the first time someone in view wears that look; the walk's ground speed scales with the
// person's size (the clip's own speed is a 6 ft person's)
// A townsperson's two pictures (colour and relief, 1024 px, read from the person's file by Human Forge's runtime) are
// swapped for their packed copies (models/people/tex, tools/ktx_people.mjs) before the crowd is first drawn, so the
// plain ones never reach the card: 5.6 MB each there, 1.4 MB packed (owner's yes, Dec 7; v559). Only the crowd's own
// material's pictures, and any other part's that shares them; one not listed, or that fails to load, stays as it came.
const tfPk={idx:null,n:0};
function tfPackIdx(){return tfPk.idx||(tfPk.idx=!KTX_ON?Promise.resolve({}):fetch('models/people/tex/index.json').then(r=>r.ok?r.json():null).then(j=>j&&j.format==='island-people-tex/1'&&j.tex||{}).catch(()=>({})))}
async function tfPack(m,name){try{const idx=await tfPackIdx(),M0=[].concat(m.material||[])[0];if(!M0)return;const mats=new Set();m.traverse(o=>{for(const M of [].concat(o.material||[]))if(M)mats.add(M)});
    for(const [slot,suf] of [['map','_c'],['normalMap','_n']]){const old=M0[slot];if(!idx[name+suf]||!old||!old.isTexture||old.isCompressedTexture)continue;
      let t;try{t=await(await ktxReady()).loadAsync('models/people/tex/'+name+suf+'.ktx2')}catch(e){continue}
      t.anisotropy=old.anisotropy;t.wrapS=old.wrapS;t.wrapT=old.wrapT;for(const M of mats)for(const k in M)if(M[k]===old)M[k]=t;old.dispose();tfPk.n++}}catch(e){}}
// (behind the loading cover the next crowd is started as soon as this one is built, not once its shaders are too, v571:
// they share one shader, which took 27 s to build on the owner's v564 load with Chrome's kept shaders gone, and the
// other 28 crowds stood waiting behind the first; they were then made one by one after it, the last at 72 s)
function tfForgeCrowd(B,id){B.fg=1;const F=tf.F,pm0=performance.now();tf.fgBusy=(tf.fgBusy||0)+1;let held=true;const free=()=>{if(held){held=false;tf.fgBusy--}};
  F.f.preload(['island_'+id]).then(([t])=>{pfMark('Townsperson '+id+' loaded',pm0);const pm1=performance.now();tfTopSet(id,t);tfDieClips(t);tfWalkClips(t);const wc=typeof wnClipNames==='function'?wnClipNames(id):[];if(wc.length)wnClips(t,id);return F.f.crowd('island_'+id,{max:B.cap,clips:(F.act?TF_FG_CLIPS.concat(TF_FALL):TF_FG_CLIPS).concat(wc.filter(k=>k!=='shovel'||t.clips.some(c=>c.name===k))),fpsK:TF_SLOW,lod:gfxCur.forge,castShadow:true,receiveShadow:true}).then(c=>{const m=c.object,M=m.material;
    M.roughness=0.86;M.envMap=skyEnv;M.envMapIntensity=0.5;tfSkinLook(M,id);m.castShadow=!!gfxCur.pbr;m.visible=false;c.stride=F.f.clips.walk.speed*c.type.hip/F.ref;c.runS=(F.f.clips.run||F.f.clips.walk).speed*c.type.hip/F.ref;tfBlendOn(c);c.fdOff=tfFdOff(t);scene.add(m);pfMark('Townsperson '+id+' crowd built',pm1);
      {const ph=m.children.find(o=>/^forge_phones_/.test(o.name));if(ph&&ph.geometry.attributes.hfPh)tfPh.push({ph,m,a:ph.geometry.attributes.hfPh})}
      // (in the warm's hands from now, not only once its packed pictures are in: drawn by the near world's first draws
      // in between, the church crowd held the owner's loads 2.6 and 7.3 s, v617 and v619)
      if(typeof gpuPend==='object')m.traverse(o=>gpuPend.add(o));
      return tfPack(m,'island_'+id).then(()=>{if(!LOADP.done)free();return gpuWarm(m)}).then(()=>{B.fg=c})})})
    .catch(e=>{B.fgErr=1;console.warn('townsfolk forge:',id,e)}).finally(free)}
// built ahead, wherever the camera is (from the first frames, behind the start card): every character's look and, on
// High and Ultra, their crowd, one at a time a quarter second apart, so none is built on the frame someone first walks
// into view (each crowd bakes its clips in one go, the stutter coming into town and round the brewery's many faces)
// (Dec 8) each crowd's phones are a draw of their own (every person's, shrunk to nothing in the hand of whoever has
// none out: Human Forge's hfPh, held now and held before), drawn whether or not anyone had a phone: 18 draws on Main
// Street. A crowd with no phone out or being put away is not drawn (looked at five times a second, in play only)
const tfPh=[];
function tfPhoneOut(c,i){const e=tfPh.find(e=>e.m===c.object);if(!e)return false;const A=e.a.array;return i*2+1<A.length&&(A[i*2]>0||A[i*2+1]>0)}
setInterval(()=>{if(typeof LOADP==='undefined'||!LOADP.done)return;for(const e of tfPh){const A=e.a.array,n=Math.min(e.m.count,A.length>>1);let any=false;for(let i=0;i<n&&!any;i++)if(A[i*2]>0||A[i*2+1]>0)any=true;e.ph.visible=any}},200);
function tfPrep(dt){if(!tf.load)tfLoad();if(tf.load!==2)return;if(tfHiWant())tfHiLater();if(gfxCur.forge&&!(tf.F&&tf.F.st))tfForge();
  if((tf.prepT=(tf.prepT||0)-dt)>0)return;tf.prepT=LOADP.done?0.25:0;const M=tf.M;
  for(const k in M)if(!M[k].texing&&!tfOffId(k)){tfTex(M[k]);break}
  if(tf.F&&tf.F.st===2&&gfxCur.forge&&!tf.fgBusy)for(const k in M)if(!M[k].fg&&!tfOffId(k)){tfForgeCrowd(M[k],k);break}
  if(!LOADP.done&&tf.F&&tf.F.st===2)tfUhBoot()}
// (whoever the owner left out, tfOff, is not made ready: nothing of theirs is loaded until they are let back in)
// how many characters are ready to draw (their crowd built on High and Ultra, else their look's picture), of how many:
// the loading cover waits for all of them (start.js), so nobody is built mid-game when they first walk into view
function tfReady(){if(tf.q===undefined)return [0,1];if(!tf.q)return [1,1];if(tf.load===-1)return [1,1];if(tf.load!==2||!tf.M)return [0,1];const fg=gfxCur.forge&&!(tf.F&&tf.F.st===-1);let n=0,t=0;
  for(const k in tf.M){if(tfOffId(k))continue;const B=tf.M[k];t++;if(fg?(B.fg&&B.fg!==1)||B.fgErr:B.texing)n++}if(fg&&!(tf.F&&tf.F.st===2))n=0;
  if(fg&&gfxCur.fgUltra&&!PHONE){t++;if(tf.F&&tf.F.uhBoot===2)n++}return t?[n,t]:[1,1]}
// one clip easing into the next (TU.tfBlend seconds) instead of cutting: each person carries the clip they left (p.bk)
// at the time they left it (p.bct), held still, and the new clip's share (p.bw, 0 to 1). The crowd's shader (Human
// Forge's, patched before it is first built, so there is still one shader per crowd) mixes the two clips' skin
// matrices by that share; hfBl 1 is no blend, so the far and the settled cost what they did. (Human Forge 1.12's
// hfSkin2 blends the two baked rows bone by bone and lays the look, ground and their own walk over once, as the clip
// they are in has it)
// hfBl rides in hfAnim2.x's fraction (row + (1 - share) / 2): a separate attribute put the crowd's hair shader (with
// Human Forge's strand directions and the instance matrix and colour) one over the 16 vertex inputs a graphics card
// allows, and it failed to build, so no crowd drew its hair (found Dec 5, 2026)
// The skin matrix is worked out by Human Forge's hfSkin2 (about 8,000 words of shader with the look, ground and walk
// laid over each bone), and every place the shader calls it is a whole copy once compiled: as Human Forge writes it,
// two in hfMatOf times two in hfMat (the clip it fades from), plus the blend here, five copies. On Windows (Direct3D)
// building that took the owner's v535 load 76 s and froze one frame 30 s whenever the crowd's shaders were new to
// the browser. So hfMatOf and hfMat are replaced by one that picks the rows first and calls hfSkin2 at most twice:
// the clip now and the one it eases from (this blend's when there is one, else Human Forge's own fade). Same picture,
// but for the rare moment both fades run at once, when this one is shown (Dec 6, 2026)
const TF_BL_PARS=`attribute vec4 hfAnim2;
#define hfBl (1.0 - fract(hfAnim2.x) * 2.0)
`,TF_BL_MAT=`vec3 hfRowsOf(vec4 an, float rt) {
        float hfF = (hfTime * rt + an.w) * an.z;
        if (hfQ > 0.5 && hfStep.y < 0.0) { float hfSt2 = -hfStep.y, hfR = floor(hfF / hfSt2) * hfSt2; return vec3(an.x + mod(hfR, an.y), an.x + mod(hfR + hfSt2, an.y), (hfF - hfR) / hfSt2); }
        if (hfQ > 0.0 && hfStep.y > 0.0) hfF = mix(hfF, floor(hfF / hfStep.y) * hfStep.y, hfQ);
        float hfI = floor(hfF); return vec3(an.x + mod(hfI, an.y), an.x + mod(hfI + 1.0, an.y), hfF - hfI);
      }
      mat4 hfMat() {
        vec3 a = hfRowsOf(hfAnim, hfRate), b = a; float w = 1.0;
        if (hfBl < 0.999) { float F = hfAnim2.w * hfAnim2.z, I = floor(F), R0 = floor(hfAnim2.x); b = vec3(R0 + mod(I, hfAnim2.y), R0 + mod(I + 1.0, hfAnim2.y), F - I); w = hfBl; }
        else { float k = hfFade.z > 0.0 ? clamp((hfTime - hfFade.y) / hfFade.z, 0.0, 1.0) : 1.0; if (k < 1.0) { b = hfRowsOf(hfAnimB, hfFade.x); w = k * k * (3.0 - 2.0 * k); } }
        mat4 m = hfSkin2(int(a.x), int(a.y), a.z);
        if (w < 0.999) m = hfSkin2(int(b.x), int(b.y), b.z) * (1.0 - w) + m * w;
        return m;
      }`;
// the stretch of Human Forge's shader from hfMatOf to the end of hfMat (-1 when it is not as expected)
function tfBlCut(v){const i=v.indexOf('mat4 hfMatOf(vec4 an, float rt) {'),j=v.indexOf('mat4 hfMat() {',i),k=v.indexOf('return m;',j),e=v.indexOf('}',k);
  return i<0||j<0||k<0||e<0||v.indexOf('hfMatOf(',e)>=0?null:[i,e+1]}
// TF_ADD supplies the exact clip offset each frame, with Forge speed and fade both zero.
// Drop its unused previous clip and fade inputs for bodies, shadows and held phones.
// Retain our own hfAnim2 transition and leave the separate close-up rigs untouched.
function tfBlendMat(M,phone=false){if(!M||M.userData.tfBl)return;M.userData.tfBl=1;const ob=M.onBeforeCompile,ck=M.customProgramCacheKey;
  M.onBeforeCompile=function(sh,r){if(ob)ob.call(this,sh,r);const v=sh.vertexShader
      .replace('attribute vec4 hfAnimB;', '#define hfAnimB hfAnim\n')
      .replace('attribute vec4 hfFade;', 'const vec4 hfFade = vec4(0.0);');
    sh.vertexShader=v;if(phone)return;
    const c=tfBlCut(v);if(!c||v.indexOf('hfM = hfMat();')<0||v.indexOf('mat4 hfM;')<0){console.warn('townsfolk: clip blending left out (the crowd shader has changed)');return}
    const w=v.slice(0,c[0])+TF_BL_MAT+v.slice(c[1]);sh.vertexShader=w.replace('mat4 hfM;',TF_BL_PARS+'mat4 hfM;')};
  M.customProgramCacheKey=function(){return (ck?ck.call(this):'')+(phone?'|tfPh3':'|tfBl3')};M.needsUpdate=true}
function tfBlendOn(c){const m=c.object,G=m.geometry;G.setAttribute('hfAnim2',new THREE.InstancedBufferAttribute(new Float32Array(c.max*4),4));
  tfBlendMat(m.material);if(m.customDepthMaterial)tfBlendMat(m.customDepthMaterial);
  for(const o of m.children)if(/^forge_phones_/.test(o.name))tfBlendMat(o.material,true)}
// a clip change: the one left is held where it was and eased out (not into or out of a made fall, which has its own
// timing; into the mocap fall it is)
function tfBlendFrom(p,k){if(p.fk&&(TU.tfBlend??0.3)>0.02&&(!p.dead||TF_FALLK.has(k))){p.bk=p.fk;p.bct=p.ct||0;p.bw=0}else p.bw=1}
function tfBlendSet(p,c,i,dt){const A2=c.object.geometry.attributes.hfAnim2;if(!A2)return;
  if(p.bw<1&&p.bk&&c.clips[p.bk]){p.bw=Math.min(1,p.bw+dt/Math.max(0.05,TU.tfBlend??0.3));const A=c.clips[p.bk],w=p.bw*p.bw*(3-2*p.bw);A2.setXYZW(i,Math.floor(A.start)+(1-w)*0.5,A.frames,A.fps,p.bct);A2.needsUpdate=true;return}
  const x=A2.getX(i),r=Math.floor(x);if(x!==r){A2.setX(i,r);A2.needsUpdate=true}}
// person p as instance i of crowd c: walking (pace = their speed), sitting (the clip's origin is on the floor under the
// seat's middle, its seat 18 in up like the rooms' chairs and benches), driving (its seat 14 in up: lifted to where the
// old seated pose's seat was, 18 in over p.y), or standing easy or talking (staff and customers)
function tfFgClip(p,c,dt,hp,die){let k=die?die.k:p.cower>0&&!hp&&c.clips.cower?'cower':p.cop&&p.aim>0&&!hp&&c.clips.point?'point':hp&&(p.dead||p.hurt)?(hp.kneel?'sit':'idle'):p.drv?'drive':p.sit?'sit':p.spd>(p.fk==='walk'?0.15:0.3)?'walk':0;
  if(!k){if(p.fk!=='idle'&&p.fk!=='talk'||p.t>(p.tp??0)+1)p.tk=Math.random()<(p.room?p.spot.staff?0.5:p.spot.chat?0.85:0.35:p.mnChat>performance.now()/1000?0.75:0.06);p.tp=p.t;k=p.tk?'talk':'idle';
    // saying a line (talk.js talkShow): the talk clip, gesturing; told one: standing still to listen, not gesturing too
    const n=performance.now()/1000;if(p.tkSay>n)k='talk';else if(p.tkHear>n)k='idle'}
  if(k==='walk'&&(p.flee>0&&p.spd>2.2||p.mnJog&&p.spd>2)&&c.clips.run)k='run';
  // what they are doing with their hands (acts.js): eating, pouring, on the phone, listening...
  if(!die&&!hp&&!p.drv&&!(p.cower>0)&&typeof acClip==='function')k=acClip(p,k,c);
  // out on the ice, on a sled, shoveling (winter.js)
  if(p.wn&&!die&&!hp&&!(p.cower>0))k=wnClip(p,c)||k;
  if((k==='idle'||k==='talk'||k==='stand_listen')&&!hp&&!die&&!(p.cower>0)&&c.clips.stand_easy)k=tfStand(p,k);
  if(k==='walk'){const w=tfWalkOf(p);if(c.clips[w])k=w}
  const A=c.clips[k];if(k!==p.fk){tfBlendFrom(p,k);p.fk=k;p.ct=k==='walk'||TF_WALKS[k]||k==='run'||k==='carry_plate'||TF_ONCE.has(k)?0.01:Math.random()*A.duration}
  if(die)p.ct=Math.min(A.duration-0.02,die.t);else if(TF_ONCE.has(k))p.ct=Math.min(A.duration-0.02,p.ct+dt);else if(k==='carry_plate')p.ct=(p.ct+dt*p.spd/(c.stride*p.sc))%A.duration;else if(k==='cower'||k==='point')p.ct=Math.min(A.duration-0.02,k==='point'?0.5:(p.ct||0)+dt);else if(!(p.dead||p.hurt))p.ct=(p.ct+dt*(k==='walk'?p.spd/(c.stride*p.sc):TF_WALKS[k]?p.spd/(c.stride*TF_WALKS[k].k*p.sc):k==='run'?p.spd/(c.runS*p.sc):p.wn?p.wn.rate:1))%A.duration;return k}
// how someone stands or talks: a few ways of their own (long coats and children keep the hands free of pockets and folds),
// another one now and then, a hand with something in it left hanging
const TF_COAT=/^(f45_mom|f60_sherpa|m29_coat|f52_wavy|f40_long|m55_parka|f33_cardigan|f80_jacket|f50_scrubs|f15_pack|m68_fisher|f16_teen|f27_waves)$/;
function tfStand(p,k){if(k==='talk')return p.stT=p.fk==='talk_easy'||p.fk==='talk_both'?p.fk:Math.random()<0.65?'talk_easy':'talk_both';
  const n=performance.now()/1000,full=p.carry||p.cup||p.room&&p.spot&&p.spot.staff;
  if(!p.stK||n>p.stN){const kid=p.body[0]==='k',r=Math.random();p.stN=n+18+Math.random()*40;
    p.stK=!kid&&r<0.24?'stand_pockets':!kid&&!TF_COAT.test(p.body)&&r<0.36?'stand_folded':!kid&&!TF_COAT.test(p.body)&&r<0.5?'stand_crossarms':r<0.76?'stand_easy':'stand_easy_r'}
  return full&&/pock|fold|cross/.test(p.stK)?'stand_easy':p.stK}
const TF_PL={x:0,y:0,z:0,heading:0,tilt:0,roll:0,scale:1,slope:null};
function tfFgAt(p,hp,die){const o=TF_PL,f=p.sit&&!p.drv?0.05:0;o.scale=p.sc;o.slope=hp?null:tfSlope(p);
  if(hp){o.x=p.x;o.y=p.y+hp.dy-(!p.sit&&!die?0.32*p.sc*(+hp.kneel||0):0);o.z=p.z;o.heading=hp.yaw;o.tilt=hp.tilt;o.roll=hp.roll;
    // the mocap fall starts its body a little off its origin: moved back under where they stood, as it eases in
    if(die&&die.w){const C=Math.cos(hp.yaw),S=Math.sin(hp.yaw);o.x-=die.w*(die.dx*C+die.dz*S);o.z-=die.w*(die.dz*C-die.dx*S)}}
  else{o.x=p.x+Math.sin(p.yaw)*f;o.y=p.y+(p.drv?0.1:o.slope&&p.gsUp||0);o.z=p.z+Math.cos(p.yaw)*f;o.heading=p.yaw;tfLean(p);o.tilt=p.lnF;o.roll=p.lnS;if(p.wn)wnAt(p,o)}return o}
// the body's lean on foot (on top of the clip's own): into a turn as the speed and the turn ask (the way a cyclist leans,
// a fraction of it), forward with the pace and while speeding up, back a touch slowing down; eased, so it never snaps
function tfLean(p){const n=performance.now()/1000,dt=Math.min(0.1,n-(p.lnT||n));p.lnT=n;if(p.lnF===undefined){p.lnF=p.lnS=0;p.lnY=p.yaw;p.lnV=p.spd||0}
  const k=TU.tfLean??1,on=k>0&&!p.sit&&!p.drv&&dt>0;let w=0,acc=0;
  if(on){let d=p.yaw-p.lnY;d=Math.atan2(Math.sin(d),Math.cos(d));w=Math.abs(d)<0.6?d/dt:0;acc=((p.spd||0)-p.lnV)/dt}
  p.lnY=p.yaw;p.lnV=p.spd||0;const v=on?p.spd||0:0,e=Math.min(1,dt*5);
  p.lnS+=(clamp(-v*w/9.8*0.3*k,-0.06,0.06)-p.lnS)*e;p.lnF+=(clamp((0.011*v+0.012*clamp(acc,-2,2))*k+(on?p.mnH||0:0),-0.03,0.12)-p.lnF)*e}
const tfDieFor=(p,c)=>(p.hit&&c.clips.fall_down&&tfFdOf(p,c))||(p.dead&&!p.sit&&c.clips.die_b?tfDieOf(p):null);
// shot, on High and Ultra (the mocap_action pack): whoever is hit and stays up (an arm, a leg, the gut, slumping)
// staggers first (hit_chest, eased in and out, then on as before: running off, going down on a leg, kneeling); one shot
// dead in the chest from in front falls over backwards for real (fall_down, from a stumble back to lying still on the
// ground, its last frame held). Which, worked out once a shot (H.fd: 0 neither, 1 the fall, 2 the stagger), only for a
// fresh one seen (not seated, driving, thrown or cowering). Where the shot body lies for the game (tfHitPose, the same
// on every Graphics level) is as before; only the drawing changes (tfFdVis)
const TF_STAG=0.32,TF_NOOFF=[0,0];
function tfFdOf(p,c){const H=p.hit,o=tfFdOf.o||(tfFdOf.o={k:'',t:0,w:0,dx:0,dz:0});
  if(H.fd===undefined)H.fd=H.t>0.25||p.sit||p.drv||p.fly||p.cower>0||p.crawl?0:p.dead?(H.k==='chest'&&H.fwd<0?1:0):2;
  if(!H.fd)return null;const t=H.t;o.w=0;
  if(H.fd===2){if(t>=TF_STAG||p.dead)return null;o.k='hit_chest';o.t=t;return o}
  const u=Math.min(1,t/Math.max(0.05,TU.tfBlend??0.3)),f=c.fdOff||TF_NOOFF;o.k='fall_down';o.t=t;o.w=u*u*(3-2*u);o.dx=f[0]*p.sc;o.dz=f[1]*p.sc;return o}
// the fall clip's first frame: its pelvis off the origin (in the person's frame, x their left, z ahead; the clip's root
// is turned z-up, so its y is our -z), to put back
function tfFdOff(t){const C=t&&t.clips.find(c=>c.name==='fall_down'),T=C&&C.tracks.find(k=>k.name==='pelvis.position');return T?[T.values[0],-T.values[1]]:TF_NOOFF}
// how the shot are drawn with those clips (from tfHitPose's pose): the fall lies along the ground's slope as the made
// one does once down (tfSettle's p.slA), not turned over by the whole body; the staggering stay on their feet, the
// kneeling sinking to their knees after it, not at once
const TF_HV={tilt:0,roll:0,yaw:0,dy:0,kneel:0};
function tfFdVis(p,hp,die){const H=p.hit,t=H.t,o=Object.assign(TF_HV,hp);
  if(H.fd===1){if(die&&die.k==='fall_down'){o.tilt=o.roll=o.dy=0;o.kneel=0;if(p.slA!==undefined){const r=Math.min(1,(t-TF_LAND.chest)*4);if(r>0){o.tilt=p.slA*r;o.dy=p.slY*r}}}}
  else if(o.kneel){const u=Math.min(1,Math.max(0,(t-TF_STAG)/0.3));o.kneel=Math.max(0.001,u*u*(3-2*u))}
  return o}
function tfFgPose(p,c,dt){let hp=p.dead||p.hurt||p.hit?tfHitPose(p):null;const die=tfDieFor(p,c);if(hp&&p.hit&&p.hit.fd)hp=tfFdVis(p,hp,die);const k=tfFgClip(p,c,dt,hp,die),i=tfFgAdd(p,c,tfFgAt(p,hp,die),k);if(i<0)return;tfBlendSet(p,c,i,dt);tfFgLook(p,c,i,dt,hp)}
// person p into crowd c this frame (tfDraw clear()s each crowd first): placed (o), in clip k at their own clip time, the
// crowd's clock not moving it (speed 0: c.update runs only for making way); their seed (p.sd) keeps their own walk
// (Human Forge 1.12) and their step aside (1.13) theirs whichever slot they are packed into
const TF_ADD={x:0,y:0,z:0,heading:0,tilt:0,roll:0,scale:1,slope:null,seed:0,clip:'idle',offset:0,speed:0,fade:0};
function tfFgAdd(p,c,o,k){const a=Object.assign(TF_ADD,o);a.seed=p.sd||(p.sd=tf.sdN=(tf.sdN||0)+1);a.clip=k;a.offset=p.ct||0;const i=c.add(a);if(p.wn){p.wnC=c;p.wnI=i}
  const I=c.object.instanceColor;if(i>=0&&I&&tfTops[p.body]){const v=tfTopOf(p),q=I.array,j=i*3;if(q[j]!==Math.fround(v.x)||q[j+1]!==Math.fround(v.y)||q[j+2]!==Math.fround(v.z)){q[j]=v.x;q[j+1]=v.y;q[j+2]=v.z;I.needsUpdate=true}}return i}
// making way (Human Forge 1.13, High and Ultra): walkers in town step aside from you on foot and from the machine you
// drive (its length as a few points), glance at it and ease back; those standing take a half step out of its way.
// Drawn only (where the game has them is unchanged); the close-up heroes take their crowd slot's step aside too
const TF_WAYP=[{x:0,y:0,z:0},{x:0,y:0,z:0},{x:0,y:0,z:0},{x:0,y:0,z:0}],TF_WAYA=[];
function tfWayFoot(){return mode==='walk'&&!wk.inside&&walker.visible?wk:null}
function tfWayRide(){const k=wk.inside||rideOf(mode),R=k&&WK_RIDES[k],o=R&&R.o;if(!o||!isFinite(o.x)||mode==='walk'&&!wk.inside)return null;
  const C=R.c||[0],s=Math.sin(o.yaw||0),c=Math.cos(o.yaw||0);TF_WAYA.length=0;for(let j=0;j<C.length&&j<TF_WAYP.length;j++){const q=TF_WAYP[j];q.x=o.x+s*C[j];q.y=o.y||0;q.z=o.z+c*C[j];TF_WAYA.push(q)}return TF_WAYA}
function tfWayOn(c){const r=TU.tfWay??1.2;if(r<=0){if(c.way)c.makeWay(null,null);c.way=0;return}if(c.way===r)return;c.way=r;c.makeWay(null,null);c.makeWay(null,tfWayFoot,{radius:r});c.makeWay(null,tfWayRide,{radius:r+0.6})}
// the ground's slope under person p (rise per metre along x, z; Human Forge 1.10 sets their feet on it in the crowd's
// shader), from the ground, walk pads and decks (hAt) about them, kept until they move 8 in; none indoors, driving, at a
// step's edge (the heights round them not in a line) or with TU.tfFeet off
function tfSlope(p){if(p.drv||!((TU.tfFeet??1)>0))return null;
  // indoors only on a flight of stairs: its pitch (the shader's feet take up to 0.6 of it), and the body lifted half a
  // riser (p.gsUp), so the feet stand on the treads (which are at or over the ramp the body rides), not in them
  if(p.room||p.go){if(p.gsx===undefined||Math.abs(p.x-p.gsx)+Math.abs(p.z-p.gsz)>0.1){tfTread(p.x,p.z,p.y+0.45);const f=tfTread.f;p.gs=null;p.gsUp=0;
      if(f){const g=f.rise/(2*f.hz);p.gs=[g*f.s,g*f.c];p.gsUp=tfRiser(f)/2}p.gsx=p.x;p.gsz=p.z}return p.gs}
  if(p.gsx===undefined||Math.abs(p.x-p.gsx)+Math.abs(p.z-p.gsz)>0.2){p.gsUp=0;const d=0.3,l=p.y+0.45,h=(x,z)=>hAt(x,z,l),c=h(p.x,p.z),e=h(p.x+d,p.z),w=h(p.x-d,p.z),n=h(p.x,p.z+d),s=h(p.x,p.z-d);
    p.gs=Math.abs(e+w-2*c)>0.08||Math.abs(n+s-2*c)>0.08?null:[(e-w)/(2*d),(n-s)/(2*d)];p.gsx=p.x;p.gsz=p.z}return p.gs}
// a crowd copy's head, neck and chest turned (Human Forge 1.10 c.turn) to whoever they talk with, or in a glance at you
// (or the machine you drive) when you come within 23 ft in front of them, as the close-up heroes do (talkBend); eased
function tfFgLook(p,c,i,dt,hp){if(!c.turn)return;const n=performance.now()/1000;let y=0,pt=0;
  if(!hp&&!p.dead&&!(p.cower>0)&&!p.drv){const o=p.tkSay>n?p.tkTo:p.tkHear>n?p.tkBy:null;let tx=0,ty=0,tz=0,ok=false;
    if(o&&!o.dead&&isFinite(o.x)){tx=o.x;ty=o.y+1.55*(o.sc||1);tz=o.z;ok=true}
    else{const gk=TU.tfGlance??1,me=mode==='walk'?wk:camera.position,gx=me.x-p.x,gz=me.z-p.z,gd=Math.hypot(gx,gz);let ga=Math.atan2(gx,gz)-p.yaw;ga=Math.atan2(Math.sin(ga),Math.cos(ga));
      if(!(gk>0&&gd>0.6&&gd<7&&Math.abs(ga)<1.9))p.glT=0;else if(!p.glT&&n>(p.glA||0)){if(Math.random()<dt*gk*(gd<3?0.9:0.35))p.glT=n+1.2+Math.random()*2.8;else p.glA=n+0.25}
      if(p.glT&&n>p.glT){p.glT=0;p.glA=n+(4+Math.random()*10)/Math.max(0.2,gk)}
      if(p.glT){tx=me.x;ty=me===wk?wk.y+1.6:me.y;tz=me.z;ok=true}}
    if(ok){let a=Math.atan2(tx-p.x,tz-p.z)-p.yaw;a=Math.atan2(Math.sin(a),Math.cos(a));
      if(Math.abs(a)<2.1){y=clamp(a,-1.15,1.15);pt=clamp(Math.atan2(p.y+1.55*(p.sc||1)-ty,Math.max(0.5,Math.hypot(tx-p.x,tz-p.z))),-0.35,0.35)}}
    // where a walker's eyes go on their own (manner.js: both ways at a curb, a passing car, shop windows)
    else if(p.mnGO&&p.mnGt>n){y=p.mnGY;pt=p.mnGP}}
  // (Dec 16) the standing clip (idle) holds the head bowed about 30 degrees, as if everyone stood about staring at
  // the pavement: raised to level while they stand (Tuning tfHeadUp), on top of whatever they look at
  // only the clips that bow it (idle, idle_stand; the pool's idle_strong and stand_listen already hold the
  // head level: raised as well, one at the bus stop stood face to the sky, v646), not with a phone out (they look at
  // it: Human Forge's hfPh), and never past 0.6 rad up in all
  if(!hp&&!p.dead&&!(p.cower>0)&&c.playing&&/^(idle|idle_stand)(~m)?$/.test(c.playing(i))&&!tfPhoneOut(c,i))pt=Math.max(-0.6,pt-(TU.tfHeadUp??0.55));
  const e=Math.min(1,dt*4);p.lkY=(p.lkY||0)+(y-(p.lkY||0))*e;p.lkP=(p.lkP||0)+(pt-(p.lkP||0))*e;c.turn(i,p.lkY,p.lkP)}
// ---------- Ultra graphics close up (gfxCur.fgUltra, not phones): the few townsfolk nearest the camera, within
// TU.tfUltraR, swap from their crowd copy to a hero on their ultra mesh (Human Forge's ultra tier, ~100k triangles,
// fetched from R2 the first time). The hero takes the crowd copy's place, clip and clip time (p.ct) every frame, its
// mixer stepped to that time (no forge.update: that would run the crowds' clocks), so the swap does not show; the crowd
// copy is skipped while it shows. One hero loads at a time; idle ones wait in a pool (tfUhPoolN), and the ultra meshes
// and maps of characters not seen lately are freed past TU.tfUltraKeep, since each is ~60 MB on the GPU. Heroes are
// loaded ahead (tfUhPre) for the characters of the nearest people within TU.tfUltraPre (a room's staff as you walk up
// to its door), and one behind the loading cover (tfUhBoot) so the skin's shader is compiled before play
const tfUhKeep=()=>Math.max(2,Math.round(TU.tfUltraKeep??8)),tfUhPoolN=()=>tfUhKeep()+(gfxCur.fgUltra||0);
const TF_UH_STICK=1.5,TF_UH_HOLD=3,_tfQ=new THREE.Quaternion(),_tfQ2=new THREE.Quaternion(),_tfE=new THREE.Euler(),_tfUp=new THREE.Vector3(0,1,0);
function tfUhOn(){return !!(gfxCur.fgUltra&&!PHONE&&tf.F&&tf.F.st===2)}
// who gets a hero this frame: the nearest few in view whose character's crowd is ready (a little farther for those who
// already have one, so nobody flickers at the edge)
function tfUhPick(cx,cz){const F=tf.F,U=F.uh||(F.uh={free:[],res:[],busy:0}),R=TU.tfUltraR||6,R2=(R+0.8)**2,n=gfxCur.fgUltra,c=[];
  for(const p of tf.people){if(p.inside)continue;const d2=(p.x-cx)**2+(p.z-cz)**2;if(d2>(p.uh?R2:R*R))continue;const B=tf.M[p.body];if(!B||!B.fg||B.fg===1||!tfSeen(p.x,p.z,1.3))continue;c.push([d2,p])}
  // sticky: one who has a hero keeps it unless another is nearer by TF_UH_STICK or they have had it under TF_UH_HOLD s,
  // so people sat at much the same distance (a full taproom) do not swap between their crowd copy and their hero, and
  // load heroes, every few frames as the camera sways
  const now=performance.now()/1000,key=([d2,p])=>Math.sqrt(d2)-(p.uh?(now-(p.uhT||0)<TF_UH_HOLD?1e3:TF_UH_STICK):0);
  c.sort((a,b)=>key(a)-key(b));const want=new Set(c.slice(0,n).map(a=>a[1]));
  for(const p of tf.people)if(p.uh&&!want.has(p))tfUhFree(p);for(const p of U.gone||[])if(p.uh&&tf.people.indexOf(p)<0)tfUhFree(p);U.gone=[...want];
  // High (gfxCur.fgCalm): a hero is only fetched and sent to the graphics card while the view has stood nearly still
  // for a second (you have stopped by someone); walking on, people keep their crowd copies unless their hero is already
  // in the pool. On the PC's v588 tour the walk down Main Street loaded hero after hero as people passed: 29 stutters,
  // 37 long tasks up to 220 ms and 40 slow frames of pictures going to the card, where v587 had next to none
  const mv=Math.hypot(cx-(U.cx??cx),cz-(U.cz??cz)),dtm=Math.max(1e-3,now-(U.ct||now));U.cx=cx;U.cz=cz;U.ct=now;
  if(U.stillT===undefined||mv/dtm>0.6||dtm>1)U.stillT=now;const calm=!gfxCur.fgCalm||now-U.stillT>1;
  for(const p of want)if(!p.uh){const i=U.free.findIndex(h=>h.id==='island_'+p.body);if(i>=0){p.uh=U.free.splice(i,1)[0];p.uhT=now;tfUhUse(p.uh.id)}else if(!U.busy&&calm)tfUhLoad(p.body)}
  if(calm)tfUhPre(cx,cz);return want}
// load ahead: the characters of the nearest people within TU.tfUltraPre whose crowd is ready, up to TU.tfUltraKeep of
// them (U.want, which the pool keeps over others), one hero at a time, checked every half second
function tfUhPre(cx,cz){const U=tf.F.uh,now=performance.now();if(U.busy||now<(U.preT||0))return;U.preT=now+500;
  const R=TU.tfUltraPre??25,c=[];for(const p of tf.people){if(p.inside||p.dead)continue;const d2=(p.x-cx)**2+(p.z-cz)**2;if(d2>R*R)continue;const B=tf.M[p.body];if(B&&B.fg&&B.fg!==1)c.push([d2,p.body])}
  c.sort((a,b)=>a[0]-b[0]);const ids=[];for(const [,b] of c){const id='island_'+b;if(!ids.includes(id))ids.push(id);if(ids.length>=tfUhKeep())break}
  U.want=new Set(ids);const have=new Set([...U.free.map(h=>h.id),...tf.people.filter(p=>p.uh).map(p=>p.uh.id)]);
  const id=ids.find(i=>!have.has(i));if(id)tfUhLoad(id.slice(7))}
// behind the loading cover on Ultra: one hero loaded and warmed, so the ultra skin's shader is compiled before play
// (start.js waits for it through tfReady)
function tfUhBoot(){const F=tf.F;if(!tfUhOn()||F.uhBoot||!tf.chars||!tf.chars.length)return;const B=tf.M[tf.chars[0].id];if(!B||!B.fg||B.fg===1)return;
  // (v637-v639 also booted a long-haired close-up, early, for its three 'hfsw_g' shaders: A/B tests on the owner's PC
  // showed no gain, the wait moving to whatever shader was asked for last, for 64 MB more pictures; taken out in v641)
  const U=F.uh||(F.uh={free:[],res:[],busy:0});if(U.busy)return;F.uhBoot=1;tfUhLoad(tf.chars[0].id,()=>{F.uhBoot=2})}
function tfUhUse(id){const U=tf.F.uh,i=U.res.indexOf(id);if(i>=0)U.res.splice(i,1);U.res.push(id)}
function tfUhLoad(body,done){const F=tf.F,U=F.uh,id='island_'+body,fin=()=>{if(done)done()};U.busy=1;tfUhUse(id);const t0=performance.now();
  F.f.hero(id,{ultra:true,autoLod:false,castShadow:!!gfxCur.pbr,receiveShadow:true}).then(h=>{U.busy=0;if(!h.ultra){h.dispose();fin();return}
    if(window.HumanForgeFace)try{HumanForgeFace.rig(THREE,h)}catch(e){console.warn('townsfolk face:',e)}
    h.object.traverse(o=>{if(o.isMesh){const M=o.material;if(o.geometry.attributes.hfCloth){tfTopMark(o.geometry,h.type.height||1.75);h._tfTop=M.userData.tfTop={value:new THREE.Vector3(0,0,0)}}M.userData.tfTall=h.type.height||1.75;M.envMap=skyEnv;M.envMapIntensity=0.5;tfSkinLook(M,body);o.castShadow=!!gfxCur.pbr}});h.object.visible=false;
    // (only their ultra level is ever drawn: the others off, or their shaders and pictures are made for nothing)
    for(const k of ['hi','md','lo']){const m=h.object.getObjectByName('body_'+k);if(m)m.removeFromParent()}
    scene.add(h.object);(U.types||(U.types={}))[id]=h.type;pfMark('Close-up made '+id,t0,'');
    U.busy=1;return gpuWarm(h.object).then(()=>{U.busy=0;tfUhPool(h);fin()})})
    .catch(e=>{U.busy=0;fin();console.warn('townsfolk ultra:',id,e)})}
function tfUhFree(p){const h=p.uh;p.uh=null;h.object.visible=false;tfUhHold(null,h);tfUhReach(null,h);tfUhPool(h)}
// a close-up going in or out of a shop reaches for the door's handle as it swings open (Human Forge 1.15 h.reach: the
// palm brought to the handle, the fingers closing round it), with the hand on the handle's side that holds nothing,
// and lets go once the door is most of the way open or they are past it; sliding doors open by themselves
function tfUhReach(p,h){if(!h.reach)return;const R=h._tfR||(h._tfR={s:null,v:new THREE.Vector3(),l:new THREE.Vector3()});
  const G=p&&!p.dead&&!p.hurt&&p.go,d=G&&G.E&&G.E.d;let s=null;
  if(d&&!d.sl&&d.a<0.85){const mx=d.x+Math.cos(d.f)*d.w/2,mz=d.z-Math.sin(d.f)*d.w/2,ux=Math.sin(d.f),uz=Math.cos(d.f),
      zs=((p.x-mx)*ux+(p.z-mz)*uz)>=0?0.07:-0.07,a=d.f+d.a*Math.PI*0.48,c=Math.cos(a),n=Math.sin(a),hx=d.w*0.8;
    R.v.set(d.x+hx*c+zs*n,d.y+1.04,d.z-hx*n+zs*c);
    if(Math.hypot(R.v.x-p.x,R.v.z-p.z)<1.0){h.object.updateMatrixWorld(true);R.l.copy(R.v);h.object.worldToLocal(R.l);
      const hold=h._tfH&&h._tfH.k?'r':null;s=R.l.x>0?'l':'r';if(s===hold)s=s==='l'?'r':'l'}}
  if(s===R.s)return;if(R.s)h.reach(R.s,null);R.s=s;if(s)h.reach(s,R.v,{ease:5,grip:0.6})}
// into the pool, dropping the oldest idle hero past tfUhPoolN() (keeping those wanted ahead); then free the GPU copies of characters past TU.tfUltraKeep
function tfUhPool(h){const U=tf.F.uh,W=U.want||new Set();U.free.push(h);while(U.free.length>tfUhPoolN()){let i=U.free.findIndex(x=>!W.has(x.id));if(i<0)i=0;const o=U.free.splice(i,1)[0];o.dispose();o.object.traverse(m=>{if(m.isMesh)m.material.dispose()})}
  const live=new Set([...U.free.map(h=>h.id),...tf.people.filter(p=>p.uh).map(p=>p.uh.id)]);
  while(U.res.length>tfUhKeep()){const i=U.res.findIndex(id=>!live.has(id));if(i<0)break;const id=U.res.splice(i,1)[0],t=tf.F.f.library&&tfUhType(id);
    if(t&&t.ultra){const q=t.ultra;t.ultra=null;q.then(u=>{if(!u)return;u.geo.dispose();for(const x of [u.tex,u.normal,u.rough])if(x)x.dispose()})}}}
function tfUhType(id){const U=tf.F.uh;U.types=U.types||{};return U.types[id]}
// every hero back to the pool (graphics lowered, the town out of reach)
function tfUhOff(){for(const p of tf.people)if(p.uh)tfUhFree(p);for(const p of tf.F.uh.gone||[])if(p.uh)tfUhFree(p);tf.F.uh.gone=[]}
// feet on the ground under them (the close-up people only): the ground found under each foot (a curb, a step, the
// stairs, a slope), the hips lowered to the lower foot's, and each leg bent (thigh and knee, two-bone IK) to bring its
// ankle up to where its own ground is, the foot keeping its angle; eased, so a step up is not a jump (TU.tfFeet)
const _ik={H:new THREE.Vector3(),K:new THREE.Vector3(),A:new THREE.Vector3(),T:new THREE.Vector3(),u:new THREE.Vector3(),v:new THREE.Vector3(),n:new THREE.Vector3(),q:new THREE.Quaternion(),r:new THREE.Quaternion(),f:new THREE.Quaternion(),w:new THREE.Quaternion()};
function tfFootG(p,x,z){tfTread.f=null;if(p.room||p.go){const q=tfTread(x,z,p.y+0.45);return q>-1e8&&Math.abs(q-p.y)<0.6?q:p.y}return baseHeight(x,z)+tfLift(x,z)}
// the floor under x, z as padAt finds it, but a flight of the town's stairs (Building Forge's, forgetown.js: a pad a
// run, its rise over 1 ft, the ramp through the treads' back edges) stepped to the tread there: risers of about 7 in
// (tfRiser) from its foot, each tread level from its riser on up. tfTread.f: the flight found, else null
function tfRiser(p){return p.rise/Math.max(1,Math.round(p.rise/0.18))}
function tfTread(x,z,lim){const L=WP_G.get(wpKey(Math.floor(x/WP_C),Math.floor(z/WP_C)));tfTread.f=null;if(!L)return -1e9;let y=-1e9;
  for(const p of L){const dx=x-p.x,dz=z-p.z,u=dx*p.c-dz*p.s,v=dx*p.s+dz*p.c;if(u<-p.hx||u>p.hx||v<-p.hz||v>p.hz)continue;
    let t=p.l===null?p.t:baseHeight(x,z)+p.l,st=0;
    if(p.rise){const f=(v+p.hz)/(2*p.hz);if(p.bf&&p.rise>0.3){const r=tfRiser(p);t+=r*Math.min(Math.round(p.rise/r),Math.ceil(f*p.rise/r-1e-3));st=1}else t+=p.rise*f}
    if((p.up||PAD_ALL)&&lim!==undefined&&t>lim)continue;if(p.holes&&wpHoled(p,x,z))continue;if(t>y){y=t;tfTread.f=st?p:null}}
  return y}
function tfIkTurn(bo,R){const I=_ik,wq=bo.getWorldQuaternion(I.w),pq=bo.parent.getWorldQuaternion(I.f).invert();bo.quaternion.copy(pq.multiply(R.clone().multiply(wq)));bo.updateMatrixWorld(true)}
function tfFootIK(p,h,dt){if(p.wn&&(p.wn.flat||p.wn.sk))return;const k=TU.tfFeet??1,g=h.object,B=h._ik||(h._ik=['l','r'].map(s=>({t:g.getObjectByName('thigh_'+s),c:g.getObjectByName('calf_'+s),f:g.getObjectByName('foot_'+s)})));
  // what the last pass bent, put back where the clip left it (the mixer only writes a bone when its clip's value changes)
  const Dn=h._ikDone||(h._ikDone=[]);for(const d of Dn)if(d[0].quaternion.equals(d[1]))d[0].quaternion.copy(d[2]);Dn.length=0;
  const on=k>0&&B.every(L=>L.t&&L.c&&L.f)&&!p.sit&&!p.drv&&!p.dead&&!p.hurt&&!p.hit&&!(p.cower>0);
  g.updateMatrixWorld(true);const I=_ik,dy=[0,0];
  // (on a flight each foot finds its own tread, as much as a riser and a half from the ramp the body rides, and the hips
  // follow the lower foot up as well as down)
  let fl=0;if(on)B.forEach((L,i)=>{L.f.getWorldPosition(I.A);const g=tfFootG(p,I.A.x,I.A.z),m=tfTread.f?0.45:0.3;if(tfTread.f)fl=1;dy[i]=clamp(g-p.y,-m,m)*Math.min(1,k)});
  const e=Math.min(1,dt*10),P=p.ik||(p.ik={d:0,l:0,r:0});P.d+=((fl?Math.min(dy[0],dy[1]):Math.min(0,dy[0],dy[1]))-P.d)*e;P.l+=(dy[0]-P.l)*e;P.r+=(dy[1]-P.r)*e;
  if(Math.abs(P.d)<0.003&&Math.abs(P.l)<0.004&&Math.abs(P.r)<0.004)return;
  g.position.y+=P.d;g.updateMatrixWorld(true);
  B.forEach((L,i)=>{const up=(i?P.r:P.l)-P.d;if(up<0.004)return;const o=[L.t,L.c,L.f].map(x=>[x,null,x.quaternion.clone()]);
    L.t.getWorldPosition(I.H);L.c.getWorldPosition(I.K);L.f.getWorldPosition(I.A);const fq=L.f.getWorldQuaternion(new THREE.Quaternion());
    I.T.copy(I.A);I.T.y+=up;const a=I.H.distanceTo(I.K),b=I.K.distanceTo(I.A),c=clamp(I.H.distanceTo(I.T),Math.abs(a-b)+1e-3,a+b-1e-3);
    I.u.subVectors(I.H,I.K);I.v.subVectors(I.A,I.K);const th0=I.u.angleTo(I.v),th1=Math.acos(clamp((a*a+b*b-c*c)/(2*a*b),-1,1));
    // the knee is a hinge about the body's left-right axis, bending the shin back as it closes
    I.n.set(1,0,0).applyQuaternion(g.getWorldQuaternion(I.r));tfIkTurn(L.c,I.q.setFromAxisAngle(I.n,th0-th1));L.f.getWorldPosition(I.A);
    I.u.subVectors(I.A,I.H).normalize();I.v.subVectors(I.T,I.H).normalize();tfIkTurn(L.t,I.q.setFromUnitVectors(I.u,I.v));
    const pq=L.f.parent.getWorldQuaternion(I.r).invert();L.f.quaternion.copy(pq.multiply(fq));L.f.updateMatrixWorld(true);for(const d of o){d[1]=d[0].quaternion.clone();Dn.push(d)}})}
// the face (Human Forge's face add-on, the close-up people only): blinks, the eyes on whoever they talk with (or on
// you, glancing: talkBend), looking about otherwise, the lips moving as they speak (TU.tfFace); the dead's eyes shut
const _tfFv=new THREE.Vector3();
function tfFace(p,h,dt){const F=h.face;if(!F)return;const k=TU.tfFace??1;if(k<=0){F.set({blink:0,jaw:0,yaw:0,pitch:0});return}
  // a passing reaction (tfReact) shows in the lids, jaw and eyes through Human Forge's own face drive (1.12), which
  // stands aside again once this ticks the face
  if(!p.dead&&p.rxE>performance.now()/1000)return;
  if(p.dead){F.tick(dt,{blink:1});return}
  const n=performance.now()/1000,real=p.fcT?Math.min(1,n-p.fcT):0,S=p.tkB,say=p.tkSay>n||p.pubSay>n,o=p.tkSay>n?p.tkTo:p.tkHear>n?p.tkBy:p.pubLt>n?p.pubTo:null,V=_tfFv;let look=null;
  if(o&&!o.dead&&isFinite(o.x)){V.set(o.x,o.y+1.55*(o.sc||1),o.z);look=V}
  else if(S&&S.gw>0.35){if(mode==='walk')V.set(wk.x,wk.y+1.6,wk.z);else V.copy(camera.position);look=V}
  p.fcT=n;F.tick(dt,{real,talk:say?Math.min(1,k):0,look,lids:p.hurt?0.5:0})}
// a close-up townsperson's passing reaction (Human Forge 1.12 h.react: the head, chest, shoulders, lids, jaw and eyes):
// a shot past them or near them ('surprise'), hit and still up ('wince'); s seconds. Only on a hero; the crowd copy
// has its own cower, stagger and run
function tfReact(p,k,s){const h=p.uh;if(!h||!h.react||p.dead)return;h.react(k,s);p.rxE=performance.now()/1000+s}
// person p on their hero: the crowd copy's clip, clip time and place (false, and back on the crowd, for a clip it lacks)
// (tfDraw then adds them to their crowd, out of its drawn count, so making way reaches them too, and shows them: tfUhShow)
function tfUhPose(p,c,dt){const h=p.uh,die=tfDieFor(p,c);let hp=p.dead||p.hurt||p.hit?tfHitPose(p):null;if(hp&&p.hit&&p.hit.fd)hp=tfFdVis(p,hp,die);const k=tfFgClip(p,c,dt,hp,die),o=tfFgAt(p,hp,die),g=h.object;
  _tfQ.setFromAxisAngle(_tfUp,o.heading);if(o.tilt||o.roll)_tfQ.multiply(_tfQ2.setFromEuler(_tfE.set(o.tilt,0,o.roll,'XYZ')));
  g.position.set(o.x,o.y-(o.slope&&p.gsUp||0),o.z);g.quaternion.copy(_tfQ);g.scale.setScalar(o.scale);
  if(!h.actions[k]){tfUhFree(p);return false}const U=p.uhAt||(p.uhAt=Object.assign({},TF_PL));Object.assign(U,o);U.slope=o.slope?[o.slope[0],o.slope[1]]:null;p.uhK=k;p.uhI=-1;return true}
const _tfM=new THREE.Matrix4(),_tfV=new THREE.Vector3(),_tfS=new THREE.Vector3();
function tfUhShow(p,c,dt){const h=p.uh,k=p.uhK,g=h.object,a=h.actions[k];
  // stepping aside (their crowd slot's place and heading as making way left it)
  if(p.uhI>=0&&c.offsetOf){c.offsetOf(p.uhI,_tfV);if(_tfV.x||_tfV.z){c.object.getMatrixAt(p.uhI,_tfM);_tfM.decompose(_tfS,_tfQ,_tfV);g.position.x=_tfS.x;g.position.z=_tfS.z;g.quaternion.copy(_tfQ)}}
  if(h._tfTop)h._tfTop.value.copy(tfTopOf(p));if(h.clip!==k)h.play(k,{fade:p.dead&&!TF_FALLK.has(k)?0:TU.tfBlend??0.3});a.time=Math.max(0,p.ct-dt);h.breathe=!p.dead&&!p.hurt;tfUhHold(p,h);tfUhReach(p,h);h.update(dt);p.bw=1;tfFootIK(p,h,dt);if(typeof talkBend==='function')talkBend(p,h);tfFace(p,h,dt);tfUhUpright(h);h.lod('ultra');g.visible=tf.on}
// what a close-up person carries (p.carry: a paper cup or a shopping bag, TF_CARRY) in their right hand (Human Forge
// 1.14 h.hold: under the hand, the fingers closed round it) in place of the instanced copy at the hand's rough place
// (tfCarryDraw leaves them out); the parcel carried in both hands stays as it was. While something is held the weight
// shifts and resting arms are off, so a cup never goes into a pocket or under crossed arms. Each frame it is stood
// upright (tfUhUpright) about where the hand grips it, the cup's middle and the bag's handles, as people keep a
// coffee level and a bag hangs: the grip itself is the runtime's, made for a raised hand (a drink), and would lay a cup
// held by a swinging arm on its side
const TF_HOLD={cup:{grip:'cup',y:0},bag:{grip:'bag',y:-0.2},pint:{grip:'cup',y:0}};
function tfUhHold(p,h){if(!h.hold)return;const k=p&&!p.dead&&!p.hurt&&TF_HOLD[p.carry]?p.carry:null,H=h._tfH||(h._tfH={k:null,m:{}});if(H.k===k)return;
  if(H.k)h.hold(null,{hand:'r'});H.k=k;h.shift=!k;if(!k)return;
  let m=H.m[k];if(!m){const G=tf.holdG||(tf.holdG={});if(!G[k]){const T=TF_CARRY[k],g=T.g();g.translate(0,TF_HOLD[k].y,0);G[k]={g,m:new THREE.MeshStandardMaterial({color:T.c,roughness:0.75})}}m=H.m[k]=new THREE.Mesh(G[k].g,G[k].m);m.name='tf_hold_'+k}
  m.castShadow=!!gfxCur.pbr;h.hold(m,{hand:'r',grip:TF_HOLD[k].grip})}
function tfUhUpright(h){const H=h._tfH;if(!H||!H.k)return;const m=H.m[H.k],a=m.parent;if(!a)return;a.updateMatrixWorld(true);a.getWorldQuaternion(_tfQ).invert();h.object.getWorldQuaternion(_tfQ2);m.quaternion.copy(_tfQ.multiply(_tfQ2))}
// a car model (a node of models/cars.glb, standing on y = 0, nose to +z) on the game's materials; its paint is set per
// car (tfCarPaint), its own:<name> materials keep the model's textures, and its wheels (wheel_* nodes, their origins at the hubs) turn about x. Each car holds the detailed
// model and its light one (<kind>_lo), and shows the light one past TF_CAR_HI (tfDraw)
function tfCarModel(k,hi,lo){const root=new THREE.Group();for(const o of [hi,lo]){o.position.set(0,0,0);o.rotation.set(0,0,0);root.add(o)}lo.visible=false;root.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(hi),sz=box.getSize(new THREE.Vector3());
  root.traverse(o=>{if(o.isMesh){const n=o.material.name;if(/^own:/.test(n)){o.material.envMap=skyEnv;o.material.envMapIntensity=0.8}else o.material=mdlMatOf(n);o.userData.paint=n==='carpaint';o.castShadow=!/^(tint|under|seat)$/.test(n);o.receiveShadow=true}
    if(/^wheel_/.test(o.name)){const t=o.children.find(c=>/_tire$/.test(c.name));t.geometry.computeBoundingBox();o.userData.q0=o.quaternion.clone();o.userData.r=t.geometry.boundingBox.max.y}});
  tf.cars[k]={g:root,gs:tfCarStatic(root),len:sz.z,wid:sz.x-0.2}}
// a parked car never moves or turns its wheels: its detailed and light models each merged into one mesh per material
// (the light one was 19 meshes, a draw call each, and twice that with shadows; now a handful). Same two children, so
// tfDraw swaps them as it does a driving car's; the paint stays its own mesh (userData.paint) for each car's colour
function tfCarStatic(root){const out=new THREE.Group(),inv=new THREE.Matrix4(),M=new THREE.Matrix4();root.updateMatrixWorld(true);
  for(const part of root.children){const grp=new THREE.Group(),by=new Map();inv.copy(part.matrixWorld).invert();
    part.traverse(o=>{if(!o.isMesh||Array.isArray(o.material))return;const k=o.material.uuid+(o.userData.paint?'|p':'')+(o.castShadow?'|s':'');(by.get(k)||by.set(k,[]).get(k)).push(o)});
    for(const L of by.values()){let nv=0,ni=0;for(const o of L){const G=o.geometry;nv+=G.attributes.position.count;ni+=G.index?G.index.count:G.attributes.position.count}
      const P=new Float32Array(nv*3),N=new Float32Array(nv*3),U=new Float32Array(nv*2),I=new Uint32Array(ni);let v=0,i=0;
      for(const o of L){const G=o.geometry.clone();G.applyMatrix4(M.multiplyMatrices(inv,o.matrixWorld));if(!G.attributes.normal)G.computeVertexNormals();
        const n=G.attributes.position.count;P.set(G.attributes.position.array,v*3);N.set(G.attributes.normal.array,v*3);if(G.attributes.uv)U.set(G.attributes.uv.array,v*2);
        if(G.index)for(let j=0;j<G.index.count;j++)I[i++]=G.index.array[j]+v;else for(let j=0;j<n;j++)I[i++]=j+v;v+=n;G.dispose()}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('uv',new THREE.BufferAttribute(U,2));
      g.setIndex(new THREE.BufferAttribute(nv<65536?Uint16Array.from(I):I,1));g.computeBoundingSphere();
      const m=new THREE.Mesh(g,L[0].material);m.userData.paint=!!L[0].userData.paint;m.castShadow=L[0].castShadow;m.receiveShadow=true;grp.add(m)}
    grp.visible=part.visible;out.add(grp)}
  return out}
// a paint for a new car: picked by how common it is; clear-coated on High graphics
function tfCarPaint(u){const W=TF_PAINT.reduce((n,p)=>n+p[2],0);let r=(u??Math.random())*W,p=TF_PAINT[0];for(const q of TF_PAINT){r-=q[2];if(r<0){p=q;break}}
  const coat=!!gfxCur.pbr&&gfxCur.coat!==false,k=p[0]+'_'+!!gfxCur.pbr+'_'+coat;tf.paint=tf.paint||{};if(tf.paint[k])return tf.paint[k];
  const o={color:p[0],metalness:p[1]?0.55:0.05,roughness:p[1]?0.32:0.28,envMap:skyEnv,envMapIntensity:1.1};
  const pm=coat?new THREE.MeshPhysicalMaterial(Object.assign(o,{clearcoat:1,clearcoatRoughness:0.08})):new THREE.MeshStandardMaterial(o);return tf.paint[k]=typeof snPatch==='function'?snPatch(pm,1):pm}
// ---------- people ----------
// a person's look: the character least seen in town just now (children a third as often), a little taller or shorter;
// never one the owner left out (TU.tfOut for the first 32, tfOut2 for the next: a bit per character; with every one left out the town stands empty: tfNone,
// no traffic either); a driver is never a child; leaning
// to whoever their day has there (lifeScore, lives.js: staff in their hours, residents at home, the rest out)
function tfOff(i){const m=(i<32?TU.tfOut:TU.tfOut2)||0;return i<64&&Math.floor(m/2**(i%32))%2===1}
const tfOffId=id=>{const i=tf.chars.findIndex(c=>c.id===id);return i>=0&&tfOff(i)},tfNone=()=>!!tf.chars&&tf.chars.length>0&&tf.chars.every((c,i)=>tfOff(i));
// (a look already worn by someone close by counts against it: two of one face standing together are the same person twice)
function tfNear(o){const N={};if(o&&isFinite(o.x))for(const q of tf.people){if(q===o||q.inside)continue;const d=Math.hypot(q.x-o.x,q.z-o.z);if(d<45)N[q.body]=(N[q.body]||0)+(d<18?30:8)}return N}
function tfLook(adult,o,young){const C=tf.chars,as=o&&o.as?C.findIndex(c=>c.id===o.as):-1;if(as>=0){tf.use[as]++;return {ci:as,body:C[as].id,sc:0.97+Math.random()*0.06,g:0}}
  const near=tfNear(o),all=C.every((c,i)=>tfOff(i));let best=0,bs=1e9;for(let i=0;i<C.length;i++){if(!all&&tfOff(i)||adult&&C[i].body==='k'&&C.some(c=>c.body!=='k')||young!=null&&rtYoung(C[i].id)!==young)continue;const sc=tf.use[i]*(C[i].body==='k'?3:1)+Math.random()*0.9+(typeof lifeScore==='function'?lifeScore(C[i].id,o):0)+(typeof dyScore==='function'?dyScore(C[i].id):0)+(typeof rtScore==='function'?rtScore(C[i].id):0)+(near[C[i].id]||0);if(sc<bs){bs=sc;best=i}}
  const c=C[best];tf.use[best]++;return {ci:best,body:c.id,sc:0.97+Math.random()*0.06,g:0}}
function tfPerson(o){const cr=o&&(o.crew||o.spot&&o.spot.staff),p=Object.assign(tfLook(o&&o.drv||cr,o,cr?false:null),{x:0,z:0,y:0,yaw:0,ph:Math.random()*6,amp:0,spd:0,vt:TU.tfWalk*(0.82+Math.random()*0.32),side:0.32,wait:0,inside:0,blk:0,look:0},o);
  delete p.as;delete p.crew;p.y=baseHeight(p.x,p.z)+tfLift(p.x,p.z);tfTwin(p);tf.people.push(p);return p}
// more people than looks (32): the first of a look in town is the person the library made, with their name, life,
// memory and what they think of him; anyone else in that look is someone else (p.tw 1, 2...: talk.js talkTwin), known
// to memory and reputation as tfWho(p). first: p is that person whoever else has the look (a regular taking it)
function tfTwin(p,first){const u=new Set();for(const q of tf.people)if(q!==p&&q.body===p.body)u.add(q.tw||0);let n=0;if(!first)while(u.has(n))n++;p.tw=n;
  if(first)for(const q of tf.people)if(q!==p&&q.body===p.body&&!q.tw)tfTwin(q)}
// and as they walk about: a passer-by out of your sight, or too far off to know, near another of their look, becomes
// someone else (one at a time, once a second; never the look's own person, tw 0, nor anyone with business on hand)
function tfApart(dt){if((tf.apT=(tf.apT||0)-dt)>0||typeof rtFree!=='function')return;tf.apT=1;const cx=camera.position.x,cz=camera.position.z;
  for(const p of tf.people){if(!p.tw||p.uh||p.wn||!rtFree(p)||typeof TALK==='object'&&TALK.with===p||tfSeen(p.x,p.z,2)&&Math.hypot(p.x-cx,p.z-cz)<90)continue;
    if(!tf.people.some(q=>q!==p&&q.body===p.body&&!q.inside&&Math.hypot(q.x-p.x,q.z-p.z)<30))continue;
    if(tfOther(p))return}}
// p becomes someone else of about their age (true), where nobody sees it
function tfOther(p){const n=tfLook(!!p.drv,p,rtYoung(p.body));if(n.body===p.body){tf.use[n.ci]--;return false}
  tf.use[p.ci]--;p.ci=n.ci;p.body=n.body;p.ws=null;p.mnA=undefined;p.fk=null;p.bk=null;tfTwin(p);return true}
function tfWho(p){return p&&p.tw?p.body+'~'+p.tw:p&&p.body}
// someone run down (tfRunOver): p.dead counts the seconds since; they go over backwards, flat in about 0.7 s
const tfFall=p=>p.dead?Math.min(1,(p.dead/0.7)**2)*Math.PI/2*0.97:0;
// how someone shot moves (pistol.js, gunHit; p.hit: k where, t seconds since, side +1 their right, fwd +1 shot from
// behind, ux/uz the shot's way): into o, the turn forward (tilt, + falls on their face), the roll (+ onto their right),
// the heading, the lift off the ground and whether their knees are bent (the seated pose); otherwise as tfFall
const TF_HP={tilt:0,roll:0,yaw:0,dy:0,kneel:0};
function tfHitPose(p){const o=TF_HP,H=p.hit;o.tilt=o.roll=o.dy=0;o.kneel=0;o.yaw=p.yaw;
  if(!H){if(p.dead){const f=tfFall(p);o.tilt=-f;o.dy=f*0.08;tfSettle(p,o,p.dead,0.7)}return o}
  const t=H.t,s=H.side,b=H.fwd,c=x=>Math.min(1,Math.max(0,x)),e=x=>x*x,m=x=>x*x*(3-2*x),Q=Math.PI/2*0.96;
  if(H.k==='head'){const a=c(t/0.18),f=e(c((t-0.12)/0.5));o.kneel=t<0.3?1:0;o.tilt=0.35*a+(Q-0.35)*f;o.roll=s*0.45*f;o.yaw+=s*0.35*f;o.dy=f*0.1}
  else if(H.k==='chest'){const a=m(c(t/0.42)),f=e(c((t-0.36)/0.55));o.tilt=b*(0.22*a+(Q-0.22)*f);o.yaw+=s*0.7*a;o.roll=-s*0.2*f;o.dy=f*0.08}
  else if(H.k==='gut'){const a=m(c(t/0.3)),k=c((t-0.75)/0.3),f=e(c((t-1.15)/0.5));o.kneel=t>0.75&&t<1.4?1:0;o.tilt=0.7*a+(Q-0.7)*f;o.roll=s*0.3*f;o.dy=-0.04*k*(1-f)+f*0.09}
  else if(H.k==='leg'){const a=m(c(t/0.22)),f=e(c((t-0.25)/0.45)),w=p.crawl?Math.sin(t*5)*0.05:0;o.kneel=t<0.4?1:0;o.roll=s*(0.35*a+(Q-0.35)*f)+w;o.tilt=0.25*f;o.dy=f*0.14}
  else if(H.k==='slump'){const a=m(c(t/0.4));o.kneel=1;o.tilt=0.55*a;o.roll=s*0.35*a}
  else if(H.k==='arm'){const a=Math.sin(Math.PI*c(t/0.5));o.yaw+=s*0.9*a;o.tilt=-0.15*a;o.roll=s*0.15*a}
  if(H.jolt>0){o.tilt+=H.jolt*0.3*Math.sin(t*40)}
  if(p.dead)tfSettle(p,o,H.t,TF_LAND[H.k]);
  return o}
// falling dead: how long each fall takes to reach the ground. tfSettle: as they land they bounce a little, then lie
// along the ground's slope (the head end up or down hill, worked out once as they land; a room's floor is flat)
const TF_LAND={head:0.62,chest:0.91,gut:1.65,leg:0.7};
function tfSettle(p,o,t,tl){if(!tl||t<tl)return;const u=t-tl,ax=Math.abs(o.tilt)>=Math.abs(o.roll)?'tilt':'roll',s=Math.sign(o[ax])||1;
  o[ax]-=s*0.1*Math.exp(-u*6)*Math.sin(u*16);
  if(p.slA===undefined){p.slA=0;p.slY=0;if(!p.room){const fx=Math.sin(o.yaw),fz=Math.cos(o.yaw),hx=ax==='tilt'?fx*s:-fz*s,hz=ax==='tilt'?fz*s:fx*s,L=1.6*p.sc,g=(x,z)=>surfAt(x,z)+tfLift(x,z),g0=g(p.x,p.z);
    p.slA=clamp(Math.atan2(g(p.x+hx*L,p.z+hz*L)-g0,L),-0.5,0.5);p.slY=Math.max(0,g(p.x+hx*L*0.5,p.z+hz*L*0.5)-g0-Math.sin(p.slA)*L*0.5);p.slX=ax}}
  o[p.slX||ax]-=s*p.slA*Math.min(1,u*4);o.dy+=p.slY}
// the dead on the old meshes: how limp (0 to 1, as they go down), negative when they lie on their face
function tfLimp(p){const H=p.hit,tl=H?TF_LAND[H.k]:0.7,t=H?H.t:p.dead,u=tl?Math.min(1,t/tl):1;return (tfDieOf(p).k==='die_f'?-1:1)*Math.max(0.001,u*u)}
// which fall (Human Forge): onto the back (die_b) or the face (die_f), and how far into it (s, the clip reaching the
// ground at 0.9 s as the body does)
function tfDieOf(p){const H=p.hit,o=tfDieOf.o||(tfDieOf.o={k:'',t:0});if(!H){o.k='die_b';o.t=p.dead*0.9/0.7;return o}
  o.k=H.k==='head'||H.k==='gut'||H.k==='chest'&&H.fwd>0?'die_f':'die_b';o.t=H.k==='leg'?p.dead:H.t*0.9/(TF_LAND[H.k]||0.9);return o}
// a third, cower: crouched low, hands over the head (people too frightened to run, pistol.js gunScare); pel lowers the
// hips by that much of their height.
// two clips made here for each character and baked with its others: the body goes limp as it falls (knees buckle, arms
// fly up and out, the head lolls) and settles sprawled, on its back (die_b: arms flung wide, a knee up, the head
// turned) or on its face (die_f: an arm up by the head, the other along the side, the face turned to one side). Each
// is a turn of the bones (a right-side bone's mirrored: + turns out, as on the left) from the idle clip's stance, about the body's own axes (x its left, y up, z ahead) taken in
// the bone's parent's frame, so a turned upper arm carries its forearm
const TF_DIE={cower:[[0,{}],[0.3,{pel:0.42,thigh:[-1.6,0,0.15],calf:[2.3,0,0],foot:[-0.55,0,0],spine_01:[0.3,0,0],spine_02:[0.35,0,0],neck_01:[0.55,0,0],upperarm:[-2.4,0,0.4],lowerarm:[-2.2,0,0]}],
    [0.8,{pel:0.43,thigh:[-1.6,0,0.15],calf:[2.3,0,0],foot:[-0.55,0,0],spine_01:[0.3,0,0],spine_02:[0.4,0,0],neck_01:[0.6,0,0],upperarm:[-2.4,0,0.45],lowerarm:[-2.25,0,0]}],
    [1.4,{pel:0.42,thigh:[-1.6,0,0.15],calf:[2.3,0,0],foot:[-0.55,0,0],spine_01:[0.3,0,0],spine_02:[0.35,0,0],neck_01:[0.55,0,0],upperarm:[-2.4,0,0.4],lowerarm:[-2.2,0,0]}]],
  die_b:[[0,{}],[0.22,{thigh:[-0.3,0,0],calf:[0.55,0,0],upperarm:[-0.5,0,0.5],lowerarm:[-0.4,0,0],neck_01:[0.25,0,0],spine_02:[0.15,0,0]}],
    [0.55,{thigh:[-0.25,0,0],calf:[0.4,0,0],upperarm:[-0.9,0,1.0],lowerarm:[-0.3,0,0],neck_01:[-0.35,0,0],spine_02:[-0.1,0,0]}],
    [0.9,{thigh_l:[-0.05,0,0.25],calf_l:[0.1,0,0],thigh_r:[-0.6,0,0.1],calf_r:[1.05,0,0],foot_l:[0,0.4,0],foot_r:[0,0.3,0],upperarm_l:[-0.2,0,1.5],upperarm_r:[-0.1,0,1.2],lowerarm_l:[-0.45,0,0],lowerarm_r:[-0.85,0,0],neck_01:[-0.25,0.2,0],head:[-0.1,0.45,0]}],
    [1.05,{thigh_l:[-0.08,0,0.22],calf_l:[0.15,0,0],thigh_r:[-0.68,0,0.1],calf_r:[1.15,0,0],foot_l:[0,0.4,0],foot_r:[0,0.3,0],upperarm_l:[-0.35,0,1.3],upperarm_r:[-0.25,0,1.05],lowerarm_l:[-0.6,0,0],lowerarm_r:[-1.0,0,0],neck_01:[-0.15,0.2,0],head:[-0.05,0.45,0]}],
    [1.35,{thigh_l:[-0.05,0,0.25],calf_l:[0.1,0,0],thigh_r:[-0.62,0,0.1],calf_r:[1.08,0,0],foot_l:[0,0.45,0],foot_r:[0,0.35,0],upperarm_l:[-0.25,0,1.42],upperarm_r:[-0.15,0,1.15],lowerarm_l:[-0.5,0,0],lowerarm_r:[-0.9,0,0],neck_01:[-0.22,0.2,0],head:[-0.1,0.5,0]}]],
  die_f:[[0,{}],[0.2,{thigh:[-0.5,0,0],calf:[1.0,0,0],upperarm:[-0.3,0,0.15],lowerarm:[-0.3,0,0],neck_01:[0.5,0,0],spine_02:[0.2,0,0]}],
    [0.55,{thigh:[-0.3,0,0],calf:[0.7,0,0],upperarm:[-0.9,0,0.4],lowerarm:[-0.4,0,0],neck_01:[0.2,0,0],spine_02:[0.1,0,0]}],
    [0.9,{thigh_l:[0,0,0.3],calf_l:[0.35,0,0],thigh_r:[0,0,0.08],calf_r:[0.05,0,0],foot_l:[0.4,0.3,0],foot_r:[0.5,0.2,0],upperarm_l:[-0.2,0,2.2],lowerarm_l:[-1.1,0,0],upperarm_r:[0.3,0,0.25],lowerarm_r:[-0.15,0,0],neck_01:[-0.1,-0.5,0],head:[0,-0.6,0]}],
    [1.05,{thigh_l:[-0.05,0,0.28],calf_l:[0.45,0,0],thigh_r:[-0.05,0,0.08],calf_r:[0.12,0,0],foot_l:[0.4,0.3,0],foot_r:[0.5,0.2,0],upperarm_l:[-0.35,0,2.0],lowerarm_l:[-1.25,0,0],upperarm_r:[0.15,0,0.35],lowerarm_r:[-0.3,0,0],neck_01:[-0.05,-0.5,0],head:[0,-0.6,0]}],
    [1.35,{thigh_l:[0,0,0.3],calf_l:[0.38,0,0],thigh_r:[0,0,0.08],calf_r:[0.06,0,0],foot_l:[0.4,0.3,0],foot_r:[0.5,0.2,0],upperarm_l:[-0.25,0,2.15],lowerarm_l:[-1.15,0,0],upperarm_r:[0.25,0,0.28],lowerarm_r:[-0.2,0,0],neck_01:[-0.1,-0.5,0],head:[0,-0.62,0]}]]};
function tfDieClips(t){if(!t||t.clips.some(c=>c.name==='die_b'))return;const idle=t.clips.find(c=>c.name==='idle');if(!idle)return;
  const by={},g=new THREE.Group(),bones=t.jointIdx.map(ni=>{const n=t.J.nodes[ni],b=new THREE.Bone();b.name=n.name;if(n.translation)b.position.fromArray(n.translation);if(n.rotation)b.quaternion.fromArray(n.rotation);by[ni]=b;return b});
  t.jointIdx.forEach(ni=>{const q=t.parent[ni];(by[q]||g).add(by[ni])});
  const mx=new THREE.AnimationMixer(g),a=mx.clipAction(idle);a.play();a.time=0.3;mx.update(0);g.updateMatrixWorld(true);
  const base=bones.map(b=>({b,q0:b.quaternion.clone(),P:b.parent.getWorldQuaternion(new THREE.Quaternion()),p0:b.position.clone()})),X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0),Z=new THREE.Vector3(0,0,1);
  const q=new THREE.Quaternion(),D=new THREE.Quaternion(),Pi=new THREE.Quaternion();
  for(const name of ['die_b','die_f','cower']){const K=TF_DIE[name],times=K.map(k=>k[0]),tracks=[];
    for(const B of base){const n=B.b.name,side=/_l$/.test(n)?1:/_r$/.test(n)?-1:0,root=n.replace(/_[lr]$/,''),vals=[];
      for(const [,P] of K){const r=P[n]||P[root];q.copy(B.q0);
        if(r){const s=side||1;D.setFromAxisAngle(X,r[0]).multiply(q.clone().setFromAxisAngle(Y,r[1]*s)).multiply(q.clone().setFromAxisAngle(Z,r[2]*s));
          Pi.copy(B.P).invert();q.copy(Pi).multiply(D).multiply(B.P).multiply(B.q0)}
        vals.push(q.x,q.y,q.z,q.w)}
      tracks.push(new THREE.QuaternionKeyframeTrack(n+'.quaternion',times,vals));
      if(n==='pelvis')tracks.push(new THREE.VectorKeyframeTrack('pelvis.position',times,K.flatMap(([,P])=>[B.p0.x,B.p0.y*(1-(P.pel||0)),B.p0.z])))}
    t.clips.push(new THREE.AnimationClip(name,1.4,tracks))}}
// walking styles, made here from the one walk clip and baked with the others (so the crowd's shader is the same one):
// sw scales how far a bone swings about its average (arms, hips, the trunk's twist; legs only for the old, whose steps
// are shorter: k, the stride's share), pose turns it from there about the body's axes as TF_DIE does (+x bends forward,
// a right-side bone mirrored). Who walks which: tfWalkOf, by age, sex and a roll of their own.
const TF_WALKS={walk_brisk:{k:1,sw:{upperarm:1.45,lowerarm:1.35,spine_01:1.2,spine_02:1.2,pelvis:1.1},pose:{spine_02:[0.05,0,0],neck_01:[-0.05,0,0],lowerarm:[-0.2,0,0]}},
  walk_easy:{k:1,sw:{upperarm:0.65,lowerarm:0.6,pelvis:1.3,spine_01:1.15},pose:{spine_03:[0.05,0,0],neck_01:[0.07,0,0],head:[0.03,0,0],upperarm:[0.05,0,-0.04]}},
  walk_sway:{k:1,sw:{pelvis:1.7,spine_01:1.35,spine_02:0.8,upperarm:0.85,lowerarm:0.9},pose:{spine_03:[-0.03,0,0],neck_01:[-0.03,0,0],upperarm:[0,0,-0.05]}},
  walk_old:{k:0.82,sw:{upperarm:0.45,lowerarm:0.5,thigh:0.82,calf:0.85,foot:0.8,ball:0.8,pelvis:0.75,spine_01:0.7,spine_02:0.7},pose:{spine_01:[0.08,0,0],spine_02:[0.11,0,0],spine_03:[0.05,0,0],neck_01:[-0.13,0,0],head:[-0.07,0,0],upperarm:[-0.12,0,0.04],lowerarm:[-0.35,0,0]}}};
function tfWalkClips(t){if(!t||t.clips.some(c=>c.name==='walk_old'))return;const W=t.clips.find(c=>c.name==='walk'),idle=t.clips.find(c=>c.name==='idle');if(!W||!idle)return;
  const by={},g=new THREE.Group(),bones=t.jointIdx.map(ni=>{const n=t.J.nodes[ni],b=new THREE.Bone();b.name=n.name;if(n.translation)b.position.fromArray(n.translation);if(n.rotation)b.quaternion.fromArray(n.rotation);by[ni]=b;return b});
  t.jointIdx.forEach(ni=>{const q=t.parent[ni];(by[q]||g).add(by[ni])});
  const mx=new THREE.AnimationMixer(g),a=mx.clipAction(idle);a.play();a.time=0.3;mx.update(0);g.updateMatrixWorld(true);
  const P={};bones.forEach(b=>{P[b.name]=b.parent.getWorldQuaternion(new THREE.Quaternion())});
  const X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0),Z=new THREE.Vector3(0,0,1),q=new THREE.Quaternion(),m=new THREE.Quaternion(),mi=new THREE.Quaternion(),d=new THREE.Quaternion(),D=new THREE.Quaternion(),Pi=new THREE.Quaternion(),ax=new THREE.Vector3();
  for(const name in TF_WALKS){const S=TF_WALKS[name],tracks=W.tracks.map(tr=>{const T=tr.clone(),bn=tr.name.split('.')[0],prop=tr.name.split('.').pop();if(prop!=='quaternion'||!P[bn])return T;
      const side=/_l$/.test(bn)?1:/_r$/.test(bn)?-1:0,root=bn.replace(/_[lr]$/,''),sw=S.sw[bn]??S.sw[root]??1,r=S.pose[bn]||S.pose[root],v=T.values,n=v.length/4;if(sw===1&&!r)return T;
      // the average turn (signs lined up with the first), then each key's turn from it, scaled
      let sx=0,sy=0,sz=0,sq=0;for(let i=0;i<n;i++){const f=v[i*4]*v[0]+v[i*4+1]*v[1]+v[i*4+2]*v[2]+v[i*4+3]*v[3]<0?-1:1;sx+=v[i*4]*f;sy+=v[i*4+1]*f;sz+=v[i*4+2]*f;sq+=v[i*4+3]*f}m.set(sx,sy,sz,sq).normalize();mi.copy(m).invert();
      if(r){const s2=side||1;D.setFromAxisAngle(X,r[0]).multiply(q.clone().setFromAxisAngle(Y,r[1]*s2)).multiply(q.clone().setFromAxisAngle(Z,r[2]*s2));Pi.copy(P[bn]).invert()}
      for(let i=0;i<n;i++){q.fromArray(v,i*4);d.copy(mi).multiply(q);if(d.w<0)d.set(-d.x,-d.y,-d.z,-d.w);
        const an=2*Math.acos(Math.min(1,d.w)),sn=Math.sqrt(Math.max(0,1-d.w*d.w));if(sn>1e-6){ax.set(d.x/sn,d.y/sn,d.z/sn);d.setFromAxisAngle(ax,an*sw)}
        q.copy(m).multiply(d);if(r)q.premultiply(D.clone().premultiply(Pi).multiply(P[bn]));q.toArray(v,i*4)}
      return T});
    t.clips.push(new THREE.AnimationClip(name,W.duration,tracks))}}
// a person's way of walking, rolled once: the old (65 and up) stooped and short-stepped; children and teens brisk;
// otherwise a woman's hips sway more often than not, and anyone may walk brisk, easy or plainly
function tfWalkOf(p){if(p.ws)return p.ws;const id=p.body||'',m=/^(cal_)?([mfk])(\d*)/.exec(id),sx=m?m[1]?id.slice(-1):m[2]:'m',age=m&&m[3]?+m[3]:sx==='k'?8:35,r=Math.random();
  return p.ws=age>=65?'walk_old':age<18||sx==='k'?(r<0.7?'walk_brisk':'walk'):sx==='f'?(r<0.55?'walk_sway':r<0.75?'walk_brisk':r<0.9?'walk':'walk_easy'):(r<0.35?'walk':r<0.65?'walk_brisk':'walk_easy')}
// a step of it: knocked back a pace by a chest shot (half one by the gut), the leg-shot dragging themselves away
// from him on the ground, slowing to a stop; walls stop them
function tfHitStep(p,dt){const H=p.hit;H.t+=dt;if(H.jolt>0)H.jolt-=dt;if(H.k==='arm'&&H.t>0.6&&!p.dead){p.hit=null;return}
  let v=0,ux=H.ux,uz=H.uz;const l=Math.hypot(ux,uz)||1;ux/=l;uz/=l;
  if(H.k==='chest')v=H.t<0.42?1.6*(1-H.t/0.42):0;else if(H.k==='gut')v=H.t<0.3?0.9*(1-H.t/0.3):0;
  else if(H.k==='leg'&&p.hurt&&H.t>1.4&&H.t<14){p.crawl=1;v=0.22*(1-(H.t-1.4)/12.6);const dx=p.x-wk.x,dz=p.z-wk.z,d=Math.hypot(dx,dz)||1;ux=dx/d;uz=dz/d}else p.crawl=0;
  if(!v)return;const nx=p.x+ux*v*dt,nz=p.z+uz*v*dt;if(SOLIDS.some(s=>!s.foot&&solidOut(s,nx,nz,0.3)))return;
  p.x=nx;p.z=nz;p.y=baseHeight(nx,nz)+tfLift(nx,nz)}
function tfDrop(p){if(p.go||p.goTo)tfGoEnd(p);const i=tf.people.indexOf(p);if(i>=0){tf.people.splice(i,1);tf.use[p.ci]--;if(p.room){p.room.n--;if(p.spot&&p.spot.who===p)p.spot.who=null}}}
// someone on the walks at a random spot (out of sight unless fill: the walks are empty, as when the town first comes near)
function tfSpawnWalker(fill){for(let t=0;t<8;t++){const w=TF_WALK[(Math.random()*TF_WALK.length)|0];if(w.x)continue;const s=Math.random()*w.len,[x,z]=tfAt(w,s);
    if(!fill&&tfSeen(x,z,1)&&Math.hypot(x-camera.position.x,z-camera.position.z)<90)continue;
    const p=tfPerson({w,s,dir:Math.random()<0.5?1:-1,x,z});p.side=0.32*(Math.random()<0.8?1:-1);if(Math.random()<0.08)p.carry=Math.random()<0.5?'cup':'bag';return p}}
// in view of the camera (within r of a point seen) and not too far off
const _tfSph=new THREE.Sphere();
function tfSeen(x,z,r,y){_tfSph.center.set(x,(y??baseHeight(x,z))+1,z);_tfSph.radius=r||2;return tf.fr.intersectsSphere(_tfSph)}
// what someone walking at (x, z) toward (dx, dz) would bump into within reach: another person, the worker, a car
function tfBlocked(p,dx,dz,reach){const rx=-dz,rz=dx;
  const hit=(x,z,r)=>{const ox=x-p.x,oz=z-p.z,f=ox*dx+oz*dz;return f>0&&f<reach+r&&Math.abs(ox*rx+oz*rz)<0.32+r};
  if(!(p.ghost>0))for(const q of tf.people)if(q!==p&&!q.inside&&!q.drv&&!(q.tg&&q.tg.lead===p)&&!(p.tg&&p.tg.lead===q)&&hit(q.x,q.z,0.25))return true;
  if(walker.visible&&mode==='walk'&&hit(wk.x,wk.z,0.3))return true;
  if(!(p.ghost>0))for(const c of tf.drive)if(c.v>0.3||c.st!=='park')for(const lz of [-1.4,0,1.4])if(hit(c.x+Math.sin(c.yaw)*lz,c.z+Math.cos(c.yaw)*lz,1.0))return true;
  return false}
// a crosswalk is clear to step onto: no car on it or at its edge, none headed over it that could not stop short of it
function tfXOk(w){const [mx,mz]=tfAt(w,w.len/2);for(const c of tf.drive){const ox=mx-c.x,oz=mz-c.z,d=Math.hypot(ox,oz);if(d<c.len/2+2.2)return false;
    if(c.v>0.6){const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),f=ox*fx+oz*fz;if(f>-c.len/2&&f<c.len/2+8+c.v*3.5&&Math.abs(ox*fz-oz*fx)<4)return false}}return true}
// turning as people do: no faster than TU.tfTurn, and slowing into a sharp corner (back up to pace once they face the way)
function tfTurn(p,a,dt){a=Math.atan2(Math.sin(a),Math.cos(a));const r=(TU.tfTurn??3.5)*dt;p.yaw+=clamp(a*Math.min(1,dt*7),-r,r);return Math.max(0.35,1-Math.max(0,Math.abs(a)-0.35)*0.55)}
function tfWalkStep(p,dt){
  if(p.inside>0){p.inside-=dt;if(p.inside<=0){p.inside=0;if(p.car){p.path=tfLine(p.path.p.slice().reverse());p.s=0;p.back=true}}return}
  let dx,dz,x,z;if(typeof mnrTick==='function')mnrTick(p,dt);
  if(p.path){if(p.s>=p.path.len){if(p.back){const c=p.car;c.boardT=1.2;c.ped=null;c.drv=p;Object.assign(p,{drv:c,sit:1,path:null,back:false});tfDriverPlace(c);return}p.inside=p.dlv?5+Math.random()*5:15+Math.random()*50;p.spd=0;return}
    [x,z,dx,dz]=tfAt(p.path,p.s)}
  else{const w=p.w,[ax,az,ex,ez]=tfAt(w,p.s),sd=p.side+(p.mnS||0);dx=ex*p.dir;dz=ez*p.dir;x=ax-dz*sd;z=az+dx*sd;
    // at a walk's end: on to another (round the corner, over a crosswalk, into the store) or turn back
    if(p.dir>0&&p.s>=w.len||p.dir<0&&p.s<=0){const n=p.dir>0?w.b:w.a;if(n.door&&!p.wait){p.inside=8+Math.random()*30;p.x=n.x;p.z=n.z}tfPick(p,n,w);return}
    // now and then a look in a shop window (the shops face the street: away from it)
    // (and in a hard rain, with no umbrella, under a shop's front facing the street till it eases: manner.js)
    if(!w.x&&p.wait<=0&&(Math.abs(x)>MSX-0.6&&Math.abs(x)<MSX+0.7&&z<724||Math.abs(Math.abs(z-MST.cz)-5.15)<0.7)){const sl=Math.abs(z-MST.cz)<6&&Math.abs(x)>MSX+1?(z<MST.cz?N_:S_):(x<0?W_:E_),sh=typeof mnrShel==='function'?mnrShel(p,dt,sl):-1;
      if(sh>=0||Math.random()<dt*0.035){p.wait=sh>=0?20+Math.random()*30:3+Math.random()*6;p.shel=sh>=0?0.01:0;p.look=sl;if(sh>=0){p.x+=Math.sin(sl)*sh;p.z+=Math.cos(sl)*sh;p.look+=Math.PI}}}
    p.xw=false;if(w.x&&!p.xok&&(p.dir>0?p.s<0.6:p.s>w.len-0.6)){if(typeof mnrCurb==='function'&&mnrCurb(p,dt)){p.spd=0;p.amp+=(0-p.amp)*Math.min(1,dt*6);tfTurn(p,Math.atan2(dx,dz)-p.yaw,dt);return}if(tfXOk(w))p.xok=true;else{p.spd=0;p.xw=true;p.amp+=(0-p.amp)*Math.min(1,dt*6);return}}
    // at a side street's mouth (SUB_APRONS, suburbs.js) with a car turning in or out: wait at its edge
    if(!w.x)for(const A of SUB_APRONS){const ox=A[0]-x;if(Math.abs(ox)<4.6&&Math.abs(ox)>3.1&&ox*dx>0&&z>A[1]-0.6&&z<A[2]+0.6&&
      tf.drive.some(c=>c.v>0.3&&Math.abs(c.x-A[0])<9&&Math.abs(c.z-(A[1]+A[2])/2)<10)){p.spd=0;p.amp+=(0-p.amp)*Math.min(1,dt*6);return}}}
  if(p.wait>0){p.wait-=dt;p.spd=0;p.amp+=(0-p.amp)*Math.min(1,dt*6);let d=p.look-p.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));p.yaw+=d*Math.min(1,dt*3);return}
  // held up a while by someone in the way: step to the other side, and if that does not do it, edge round them
  if(p.ghost>0)p.ghost-=dt;const bl=tfBlocked(p,dx,dz,0.9);p.blk=bl?p.blk+dt:0;if(p.blk>2){if(!p.path&&!p.flip){p.side=-p.side;p.flip=1}else{p.ghost=2.5;p.flip=0}p.blk=0}
  const tk=tfTurn(p,Math.atan2(dx,dz)-p.yaw,dt);p.spd+=((bl?0:Math.min(p.vt*tk*(p.mnK||1),p.mnCap??9))-p.spd)*Math.min(1,dt*(bl?8:2));const ds=p.spd*dt;
  if(p.path)p.s+=ds;else{const s0=p.s;p.s=Math.min(p.w.len,Math.max(0,p.s+ds*p.dir));if(p.w.ents&&p.w.ents.length)tfEntCross(p,s0)}
  p.x+=(x-p.x)*Math.min(1,dt*8);p.z+=(z-p.z)*Math.min(1,dt*8);
  p.amp+=(Math.min(1,p.spd/1.2)*0.42-p.amp)*Math.min(1,dt*6);p.ph+=p.spd*dt*Math.PI*2/(1.5*p.sc)}
// at node n (come by walk w): the next walk, not straight back unless it is a dead end (where they may stop a moment)
// On an errand (p.goal, talk.js talkErrand) they take the walk that leads to its node soonest, and mark it reached there.
function tfPick(p,n,w){if(p.goal&&n===p.goal.n)p.goal.here=1;let opts=n.e.filter(e=>e!==w);if(!opts.length){opts=[w];if(Math.random()<0.4){p.wait=2+Math.random()*4;p.look=p.yaw+Math.PI}}
  const gw=p.goal&&p.goal.w,e=gw&&gw!==w&&(gw.a===n||gw.b===n)?gw:p.goal&&!p.goal.here&&tfGoalPick(n,opts,p.goal.n)||opts[(Math.random()*opts.length)|0];p.w=e;p.xok=false;p.dir=e.a===n?1:-1;if(typeof mnrNewWalk==='function')mnrNewWalk(p);p.s=p.dir>0?0:e.len}
// ---------- errands: the shortest way along the walks to a node ----------
// each node's distance to node g along the walks (Dijkstra, kept per goal; the walks never change while the game runs)
const TF_DIST=new Map();
function tfDistTo(g){let D=TF_DIST.get(g);if(D)return D;D=new Map([[g,0]]);const q=[g];
  while(q.length){q.sort((a,b)=>D.get(a)-D.get(b));const n=q.shift(),d=D.get(n);
    for(const e of n.e){const m=e.a===n?e.b:e.a,nd=d+e.len;if(!D.has(m)||nd<D.get(m)){if(!D.has(m))q.push(m);D.set(m,nd)}}}
  TF_DIST.set(g,D);return D}
// the node nearest a spot
function tfNodeNear(x,z){let b=null,bd=1e9;for(const n of TF_NODES){const d=Math.hypot(n.x-x,n.z-z);if(d<bd){bd=d;b=n}}return b}
// at node n, of the walks opts, the one that leads to g soonest
function tfGoalPick(n,opts,g){const D=tfDistTo(g);let b=null,bd=1e9;for(const e of opts){const m=e.a===n?e.b:e.a,d=e.len+(D.has(m)?D.get(m):1e9);if(d<bd){bd=d;b=e}}return b}
// on a walk, turn the way that leads to g soonest
function tfGoalDir(p,g){const w=p.w,D=tfDistTo(g),da=p.s+(D.has(w.a)?D.get(w.a):1e9),db=w.len-p.s+(D.has(w.b)?D.get(w.b):1e9);p.dir=db<da?1:-1}
// ---------- cars ----------
// the driver's seat of each kind (tools/models/cars.js; the wheel on the left, +x): how far forward of the car's middle,
// and the seated driver's height above the ground (low in the seat, the head clear of the roof)
const TF_SEAT={sedan:[0.38,0.18],hatch:[0.3,0.2],wagon:[0.38,0.18],suv:[0.35,0.32],minivan:[1.0,0.32],pickup:[0.55,0.38],van:[1.2,0.4],bus:[4.0,0.95]},TF_SEAT_X=0.37;
// the trips through town without stopping, from each entry: on along the cross street, or turning onto Main Street for the
// beach road (or up from the beach road onto the cross street); and round the neighbourhoods (L, keeping off the four-way
// stop): west, down the street at x -107, along z 700 and back up x -63 and out west; east, down x 107, along z 734 and
// up x 160 to its end in the woods (SUB_STREETS, suburbs.js: their lanes 1.5 m either side of the middle)
const TF_THRU={E:{W:[[13.1,650.25,W_,'s'],[-140,650.25,W_],[-146,650.25,W_]],B:[...TF_RT_N,[2,639,N_],...TF_OUT_N.B],
    L:[[112,650.25,W_],[105.5,660,S_],[105.5,727,S_],[112,735.5,E_],[153,735.5,E_],[161.5,727,N_],[161.5,624,N_]]},
  W:{E:[[-13.1,653.75,E_,'s'],[140,653.75,E_],[146,653.75,E_]],B:[[-13.1,653.75,E_,'s'],[2,642,N_],...TF_OUT_N.B],
    L:[[-113,653.75,E_],[-108.5,659,S_],[-108.5,694,S_],[-102,701.5,E_],[-68,701.5,E_],[-61.5,695,N_],[-61.5,659,N_],[-67,650.25,W_],[-140,650.25,W_],[-146,650.25,W_]]},
  B:{E:[[-8,575.25,E_],...TF_OUT_S.E],W:[[-8,575.25,E_],...TF_OUT_S.W]}};
function tfSpawnCar(){const ks=Object.keys(tf.cars);if(!ks.length)return;const ends=['E','W','B'].filter(k=>{const [x,z]=TF_IN[k][0];return (!tfSeen(x,z,3)||Math.hypot(x-camera.position.x,z-camera.position.z)>110)&&
    !tf.drive.some(c=>Math.hypot(c.x-x,c.z-z)<c.len+6)});
  // (and clear of any car still pulling away from it, so two never start inside each other)
  // (the rest only pass through: all of them once a third of the cars, or every stall, are parking)
  const free=TF_STALLS.filter(s=>!s.car&&paveHas(s.x,s.z));if(!ends.length)return;
  // (and while the four-way stop is backed up, only trips round the neighbourhoods, which keep off it)
  const jam=tf.drive.filter(q=>q.st!=='park'&&q.v<0.3&&Math.abs(q.x)<40&&Math.abs(q.z-MST.cz)<40).length>=4,
    from=ends[(Math.random()*ends.length)|0],mar=free.filter(s=>s.k==='mar');if(jam&&from==='B')return;
  const thru=jam||!free.length||tf.drive.filter(c=>c.S).length>=TF_N[tf.q][1]/3||Math.random()<0.25,pick=Math.random()<0.55?free.filter(s=>s.k==='st'):mar,
    S=thru?null:(pick.length?pick:free)[(Math.random()*(pick.length?pick:free).length)|0],tos=Object.keys(TF_THRU[from]).filter(k=>k!=='L'),to=TF_THRU[from].L&&(jam||Math.random()<0.55)?'L':tos[(Math.random()*tos.length)|0];
  let r=Math.random()*ks.reduce((n,k)=>n+TF_CARS[k],0),k=ks[0];for(const q of ks){r-=TF_CARS[q];if(r<0){k=q;break}}
  tfCarNew(k,tf.cars[k],S?tfPath(tfArrive(from,S),true):tfPath([...TF_IN[from],...TF_THRU[from][to]],false),S,tfCarPaint())}
// a new car of kind k (its model M: {g, len, wid}) on its way along path, to stall S (or null), in its paint (or the
// model's own): with a driver at the wheel. The town bus and the delivery van (street.js) come in this way too
function tfCarNew(k,M,path,S,paint){const g=M.g.clone(true);scene.add(g);const wheels=[];g.traverse(o=>{if(o.userData.q0){o.userData.q0=o.quaternion.clone();wheels.push(o)}if(o.userData.paint&&paint)o.material=paint});
  // (a clone's userData is a JSON copy, so each wheel's rest turn is taken again from its own quaternion)
  const c={k,g,wheels,len:M.len,wid:M.wid,S,path,s:0,i:0,v:8,yaw:0,x:0,z:0,st:S?'in':'out',si:0,wait:0,arr:0,stuck:0,rot:0,yld:0};
  if(S)S.car=c;tf.drive.push(c);c.drv=tfPerson({drv:c,car:c,sit:1});tfCarPlace(c);return c}
function tfCarDrop(c){scene.remove(c.g);if(typeof crUndent==='function')crUndent(c.g);if(c.S&&c.S.car===c)c.S.car=null;tf.drive.splice(tf.drive.indexOf(c),1);if(c.ped)tfDrop(c.ped);if(c.drv)tfDrop(c.drv)}
// the driver in the seat, sitting, facing the way the car faces
function tfDriverPlace(c){const p=c.drv,[sz,sy]=TF_SEAT[c.k]||TF_SEAT.sedan,h=c.yaw,k=Math.cos(h),n=Math.sin(h);
  p.x=c.x+k*TF_SEAT_X+n*sz;p.z=c.z-n*TF_SEAT_X+k*sz;p.y=c.g.position.y+sy;p.yaw=h;p.amp=0}
function tfCarPlace(c){const P=c.path;while(c.i<P.n-2&&P.S[c.i+1]<c.s)c.i++;const i=c.i,t=Math.min(1,Math.max(0,(c.s-P.S[i])/((P.S[i+1]-P.S[i])||1)));
  c.x=P.X[i]+(P.X[i+1]-P.X[i])*t;c.z=P.Z[i]+(P.Z[i+1]-P.Z[i])*t;const h=P.F[i]+Math.atan2(Math.sin(P.F[i+1]-P.F[i]),Math.cos(P.F[i+1]-P.F[i]))*t;c.yaw=h;
  // (swung out to the left round a double-parked van, tfPassOk)
  if(c.ox>0.01){c.x+=Math.cos(h)*c.ox;c.z-=Math.sin(h)*c.ox}
  const f=c.len*0.36,sy=Math.sin(h),cy=Math.cos(h),ax=c.x+sy*f,az=c.z+cy*f,bx=c.x-sy*f,bz=c.z-cy*f,yf=baseHeight(ax,az)+Math.max(0.04,raiseAt(ax,az)),yb=baseHeight(bx,bz)+Math.max(0.04,raiseAt(bx,bz));
  c.g.position.set(c.x,(yf+yb)/2,c.z);c.g.rotation.set(0,0,0);c.g.rotateY(h);c.g.rotateX(-Math.atan2(yf-yb,2*f));if(c.drv)tfDriverPlace(c)}
// the way ahead clear? the slowest speed it allows (people, the worker, machines, other cars; looking along the path)
function tfCarAhead(c){const P=c.path,rev=P.R[Math.min(P.n-1,c.i+1)],j=Math.min(P.n-1,c.i+(rev?4:10)),ax=P.X[j]-c.x,az=P.Z[j]-c.z,al=Math.hypot(ax,az)||1,dx=ax/al,dz=az/al,rx=-dz,rz=dx,
    reach=3+c.v*1.6,half=c.len/2;let lim=1e9;
  // (by: the car that holds it up most, if a car does)
  const see=(x,z,r,q)=>{const ox=x-c.x,oz=z-c.z,f=ox*dx+oz*dz;if(f<=0||f>half+reach+r||Math.abs(ox*rx+oz*rz)>c.wid/2+0.25+r)return;const l=Math.sqrt(2*4*Math.max(0,f-half-r-1.1));if(l<lim){lim=l;c.by=q||null}};c.by=null;
  // (anyone waiting at the curb to cross is waiting for it; held up long by someone who will not move, it edges on)
  // (and someone on a crosswalk ahead, or waiting at its curb: stop at its yield line and let them over; for someone
  // waiting, a few seconds at most, and not once in the four-way stop's junction, which it must clear)
  if(c.stuck>8)lim=1;else for(const p of tf.people){if(p.inside||p.drv||p.room)continue;if(!p.xw)see(p.x,p.z,0.3);
    if(rev||!p.w||!p.w.x||!p.xw&&!p.xok)continue;const [mx,mz]=tfAt(p.w,p.w.len/2),fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),ox=mx-c.x,oz=mz-c.z,f=ox*fx+oz*fz;
    if(f>half+(p.xw?3.2:1.6)&&f<half+25&&Math.abs(ox*fz-oz*fx)<3){if(p.xw){c.yw=1;if(c.yld>=4||Math.abs(c.x)<9&&Math.abs(c.z-MST.cz)<9)continue}const l=Math.sqrt(2*3*Math.max(0,f-half-3.2));if(l<lim){lim=l;c.by=null}}}
  if(walker.visible&&mode==='walk')see(wk.x,wk.z,0.35);
  for(const k in WK_RIDES){const R=WK_RIDES[k],o=R.o;if(!o||!R.c)continue;if(Math.abs(o.x-c.x)>30||Math.abs(o.z-c.z)>30)continue;for(const lz of R.c)see(o.x+Math.sin(o.yaw)*lz,o.z+Math.cos(o.yaw)*lz,R.r)}
  // (an oncoming car only when right in its path: lanes pass close on the bends; two held up by each other where their
  // ways cross: the first in the list goes)
  // (held up over 20 s by other cars, which can only be a knot of them: it eases on through them a few seconds)
  if(c.stuck>20)c.gh=3;if(!(c.gh>0))for(const q of tf.drive)if(q!==c){const on=Math.sin(q.yaw)*dx+Math.cos(q.yaw)*dz<-0.5&&q.st!=='park';if(c.ign===q){if(Math.hypot(q.x-c.x,q.z-c.z)>9)c.ign=null;else continue}
    if(on&&c.stuck>4||c.stuck>6&&q.stuck>6&&tf.drive.indexOf(c)<tf.drive.indexOf(q)){c.ign=q;continue}
    // (a delivery van double-parked ahead in its lane: round it by the other lane once that is clear, tfPassOk)
    if(q.dbl&&q.st==='park'){if(c.pass===q)continue;const ox=q.x-c.x,oz=q.z-c.z,f=ox*dx+oz*dz;if(f>0&&f<22&&Math.abs(ox*rx+oz*rz)<2.4&&tfPassOk(c,q)){c.pass=q;continue}}for(const lz of [-q.len*0.3,0,q.len*0.3])see(q.x+Math.sin(q.yaw)*lz,q.z+Math.cos(q.yaw)*lz,on?0.2:1.0,q)}
  return lim}
// overtaking q (a double-parked van): only with nothing coming the other way for 45 m, and not in or by the four-way stop
function tfPassOk(c,q){const dx=Math.sin(c.yaw),dz=Math.cos(c.yaw);if(Math.abs(c.x)<16&&Math.abs(c.z-MST.cz)<16||Math.abs(q.x)<16&&Math.abs(q.z-MST.cz)<16)return false;
  for(const o of tf.drive){if(o===c||o===q)continue;const ox=o.x-c.x,oz=o.z-c.z,f=ox*dx+oz*dz;if(f>-4&&f<45&&Math.abs(ox*dz-oz*dx)<6&&(Math.sin(o.yaw)*dx+Math.cos(o.yaw)*dz<0.3||o.pass===q))return false}return true}
// the four-way stop: its turn once it has stopped a moment, no other car is in the junction and nobody stopped before it is waiting
// (the cars given their turn hold the junction until they have gone in and out again, two let go in the same moment
// would meet; but a car may go with those coming the other way when neither turns left)
const tfInJ=q=>Math.abs(q.x)<7.5&&Math.abs(q.z-MST.cz)<7;
// a car's way over the junction from its stop sign: the heading it comes in on, and whether it turns left
function tfMove(c){const P=c.path,i=P.stop[c.si].i,j=Math.min(P.n-1,i+44),d=P.H[j]-P.H[i];return {h:P.H[i],left:Math.atan2(Math.sin(d),Math.cos(d))>0.6}}
function tfMyTurn(c){if(c.wait<1.2)return false;const m=tfMove(c),
    ok=q=>{const n=q.atSign?tfMove(q):q.mv;if(!n||n.left||m.left)return false;const d=n.h-m.h;return Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))>2.6};
  tf.jset=(tf.jset||[]).filter(q=>tf.drive.includes(q)&&(tf.t-q.jt<2.5||tfInJ(q)));
  for(const q of tf.jset)if(q!==c&&!ok(q))return false;
  for(const q of tf.drive)if(q!==c){if(tfInJ(q)&&!tf.jset.includes(q))return false;if(q.atSign&&q.wait>=1.2&&(q.arr<c.arr||q.arr===c.arr&&tf.drive.indexOf(q)<tf.drive.indexOf(c))&&!ok(q))return false}
  c.mv=m;c.jt=tf.t;tf.jset.push(c);return true}
function tfCarStep(c,dt){const P=c.path;
  if(c.wreck){c.v=Math.max(0,c.v-4*dt);c.s=Math.min(P.len,c.s+c.v*dt);tfCarPlace(c);if(c.drv&&tf.people.includes(c.drv))tfDriverPlace(c);else if((c.wreckT=(c.wreckT||0)+dt)>30&&!tfSeen(c.x,c.z,3))tfCarDrop(c);return}
  if(c.st==='park'){if(c.boardT>0){c.boardT-=dt;if(c.boardT<=0){c.boardT=0;const to=['E','W','B'][(Math.random()*3)|0];c.path=tfPath(c.S.out||tfLeave(c.S,to),false);c.s=0;c.i=0;c.si=0;c.st='out';c.S.car=null}}return}
  const nx=P.stop[c.si];let vt=P.V[Math.min(P.n-1,c.i+1)];c.atSign=false;
  if(P.park){const d=P.len-c.s;vt=Math.min(vt,Math.sqrt(2*2.2*Math.max(0,d))+(d>0.03?0.2:0))}
  if(nx){const d=P.S[nx.i]-c.s;vt=Math.min(vt,Math.sqrt(2*3*Math.max(0,d-0.05)));
    if(d<0.35&&c.v<0.25){if(!c.wait)c.arr=tf.t;c.wait+=dt;c.atSign=!!nx.sign;
      if(nx.cusp?c.wait>0.8:tfMyTurn(c)){c.si++;c.wait=0;c.atSign=false;c.s=P.S[nx.i]+0.02}else vt=0}}
  if(c.pass){const q=c.pass;if(!tf.drive.includes(q)||q.st!=='park'||(q.x-c.x)*Math.sin(c.yaw)+(q.z-c.z)*Math.cos(c.yaw)<-(q.len+c.len)/2-2)c.pass=null}
  if(c.pass||c.ox)c.ox=Math.max(0,(c.ox||0)+((c.pass?2.8:0)-(c.ox||0))*Math.min(1,dt*1.4)-(c.pass?0:0.002));
  c.yw=0;const lim=tfCarAhead(c);vt=Math.min(vt,lim);c.yld=c.yw?c.yld+(c.v<0.3?dt:0):0;
  // stuck: held up by people, the worker, a machine, or cars in a knot; not when queued behind cars that are going,
  // waiting at the stop sign or letting people over. qd: how many cars back in such a queue (worked out along it
  // frame by frame; round a knot it only grows)
  const B=c.by;c.qd=lim>=0.3?0:!B?(c.yw?0:1e9):B.atSign||B.yw||B.v>0.3?1:(B.qd??1e9)+1;c.stuck=vt<0.3&&!c.atSign&&c.qd>25?c.stuck+dt:0;
  // (hit by a machine: stopped a few seconds, crash.js crCarHit)
  if(c.hold>0){c.hold-=dt;vt=0}
  c.v+=Math.max(-5*dt,Math.min(2*dt,vt-c.v));if(c.v<0.02&&vt<0.02)c.v=0;
  c.s=Math.min(P.len,c.s+c.v*dt);tfCarPlace(c);c.rot+=c.v*dt*(P.R[c.i+1]?-1:1);
  for(const w of c.wheels){w.quaternion.setFromAxisAngle(WK_X,c.rot/(w.userData.r||0.35)).multiply(w.userData.q0)}
  if(c.s>=P.len-0.05&&(c.v<0.1||!P.park)){
    if(P.park&&c.S.out){c.st='park';c.v=0;stlArrive(c)}
    else if(P.park){c.st='park';c.v=0;const s=Math.sin(c.yaw),k=Math.cos(c.yaw),lx=k*(c.wid/2+0.4),lz=-s*(c.wid/2+0.4),x=c.x+lx+s*0.4,z=c.z+lz+k*0.4,
        door=c.S.k==='st'?TF_DOOR:c.S.x>=80?[93,577.7]:[46,579.3],mid=c.S.k==='st'?[x,741.4]:[x,581.3];
      const p=c.drv;c.drv=null;Object.assign(p,{drv:null,sit:0,path:tfLine([[x,z],mid,door]),s:0,x,z,yaw:c.yaw+Math.PI/2,spd:0,back:false,inside:0});
      p.y=baseHeight(x,z)+tfLift(x,z);c.ped=p}
    else tfCarDrop(c)}
  // a car stuck a long while (blocked in) gives up once nobody is looking, or after a minute and a half anyway
  else if(c.stuck>40&&!tfSeen(c.x,c.z,3)||c.stuck>90)tfCarDrop(c);if(c.gh>0)c.gh-=dt}
// ---------- the people in the rooms: staff at their posts, customers browsing, queueing, sitting at tables ----------
// a room within TF_RNEAR of the camera fills to its staff and customers (its big counts, or TF_RN beside its staff),
// each on a spot of their own; past TF_RFAR it empties. Now and then a customer goes (when nobody is looking) and
// someone else comes to another spot; a spot with a path (a waiter, a bartender, a shopper) is walked round and round,
// along lines clear of the furniture
// every quarter second: each room near the camera has the people it wants. A room first coming near fills at once;
// after that a shop with a door (tfEnt) gets its people through it: staff walk in before opening and out after closing
// (tfStaffOn), customers turn in from the walk (tfEntCross) or are called along it when the hour wants more (tfCall),
// and walk out when done (tfExit). Other rooms fill and empty as before (out of sight)
function tfRoomsTick(dt){tf.rmT=(tf.rmT||0)-dt;if(tf.rmT>0)return;tf.rmT=0.25;if(!tf.shopsOk)tfShopsInit();
  const cx=camera.position.x,cz=camera.position.z,cap=Math.min(TF_ROOM_CAP,tfShopLeft());let n=tf.people.reduce((k,p)=>k+(p.room||p.goTo||p.go&&!p.go.out?1:0),0);
  for(const R of TF_ROOMS){if(R.residence)continue;const d=R.off?1e9:Math.hypot(R.x-cx,R.z-cz)-R.r;
    if(d>TF_RFAR){if(R.n||R.cInc)for(const p of tf.people.slice())if(p.room===R||(p.go||p.goTo)&&(p.go||p.goTo).R===R)tfDrop(p);R.live=0;continue}
    if(d>TF_RNEAR&&!R.n&&!(R.live&&R.ent))continue;const E=R.live?tfEnt(R):null;
    const open=townRoomOpen(R),staff=R.spots.filter(sp=>sp.staff).length,cust=R.si===11?Math.max(neighborhood.crowd(),Math.round((R.big?R.big[tf.q]:TF_RN[tf.q])*townBusy(R))):R.grp?(open&&(R.patio||townBusy()>0.35)?R.spots.length:0):Math.max(tf.q&&R.minC&&!R.bfOn?R.minC:0,Math.round((R.big?R.big[tf.q]:TF_RN[tf.q])*townBusy(R))),
      want=open?Math.min(R.spots.length,staff+cust):0;
    if(E){n+=tfDoorRoom(R,E,open?Math.min(cust,R.spots.length-staff):0,cap-n);continue}
    R.live=1;if(R.n>want)townRoomEmpty(R,want);
    while(R.n<want&&(n<cap||R.patio)){const free=neighborhood.places(R).filter(sp=>!sp.who),st=free.filter(sp=>sp.staff),sp=st.length?st[0]:free[(Math.random()*free.length)|0];if(!sp)break;
      tfRoomPut(R,sp);n++}}}
// someone put straight at a spot in a room (a seated one outdoors now and then with a drink in hand)
function tfRoomPut(R,sp){const as=sp.staff?tfDue(R):null;if(as)tfFrom(as);const p=tfPerson({as,room:R,spot:sp,x:sp.x,z:sp.z,yaw:sp.yaw,sit:sp.sit?1:0,t:6+Math.random()*30,look:0,s:sp.at||0});p.y=sp.path&&R.ground?baseHeight(sp.x,sp.z):sp.y;sp.who=p;R.n++;
  if(sp.sit&&R.ground&&Math.random()<0.4)p.carry='cup';return p}
function tfRoomStep(p,dt){const sp=p.spot,R=p.room;if(typeof acRoom==='function'&&acRoom(p,dt))return;
  if(sp.path){// walking the aisles, stopping at a table now and then
    if(p.wait>0){p.wait-=dt;p.spd=0}else{p.spd+=(p.vt*0.8-p.spd)*Math.min(1,dt*2);p.s=(p.s+p.spd*dt)%sp.path.len;if(Math.random()<dt*0.05){p.wait=2+Math.random()*5;p.plate=Math.random()<0.6}}
    const [x,z,dx,dz]=tfAt(sp.path,p.s);p.x=x;p.z=z;p.y=R.ground?baseHeight(x,z):sp.y;let d=Math.atan2(dx,dz)-p.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));p.yaw+=d*Math.min(1,dt*5);
    p.amp+=(Math.min(1,p.spd/1.2)*0.42-p.amp)*Math.min(1,dt*6);p.ph+=p.spd*dt*Math.PI*2/(1.5*p.sc);return}
  p.spd=0;p.amp+=(0-p.amp)*Math.min(1,dt*6);let a=sp.yaw+p.look-p.yaw;a=Math.atan2(Math.sin(a),Math.cos(a));p.yaw+=a*Math.min(1,dt*2.5);
  p.t-=dt;if(p.t>0)return;p.t=6+Math.random()*25;
  // (in a bar the glass says when they go, pub.js: p.pubGo)
  if(sp.staff||!p.pubGo&&(p.pint>0.02&&typeof pubOn==='function'&&pubOn()&&pubBar(R)||Math.random()<(p.stay?0.85:0.45))){p.look=sp.sit?0:(Math.random()-0.5)*1.4;return}
  // done: a customer walks out (tfExit), or where there is no door goes when nobody is looking, and someone else comes
  // in to another spot
  if(R.ent&&tfEnt(R)){if(!tfExit(p))p.t=2+Math.random()*4;return}
  if(!tfSeen(p.x,p.z,1.5))tfDrop(p)}
// ---------- in and out of the shops' doors ----------
// A shop room (rmFurnish: R.dO) is linked to its door (RM_DOORS, the one in the middle of its glass) and the nearest
// sidewalk (TF_WALK): R.ent {R, d (the door), mx, mz (its middle), ux, uz (out through it), w, s (where on the walk), wx,
// wz}, kept on the walk too (w.ents), and worked out again if the map editor moves the door. Walkers going by an open
// shop turn in now and then (tfEntCross, tfVisit: Tuning tfShopGo, by the hour and what it sells, tfShopW), walk up to
// the door (it opens: d.hold, interiors.js), in by a clear path to a free spot (tfInPath, round the room's furniture,
// R.sol) and stay a while (tfShopStay); then they walk back out to the walk and carry on (tfExit), some with a bag or a
// cup in hand (tfCarry, TF_CARRY). Staff come along the walk and in before opening and go home after closing
// (tfStaffOn, tfStaffGap). Groups of two or three chat at the mouths of a few gaps between the shops (R.grp, joined and
// left from the walk the same way, without a door). p.goTo {R, E, sp}: on the walk, headed for E; p.go {R, E, sp, out,
// path, s}: walking in or out. tf.trans counts both (at most tfShopTransit); a spot is held (sp.who) from the start
const TF_SHOP_HR={am:[[8,1.5,1],[14.5,1.5,0.35]],meal:[[12.5,1.2,1],[18.5,1.4,0.8],[8.5,1.5,0.3]],pm:[[19.5,2.5,1],[13,1.5,0.35]],treat:[[15,3,1]],day:[[13,3.2,1]]};
// how much a shop draws people in at this hour, 0.15 to 1: cafés and bakeries in the morning, places to eat at noon and
// supper, pubs and the theater in the evening, treats in the afternoon, stores and offices through the day (R.vk)
function tfShopW(R){if(!R.vk){const S=R.si!=null&&MAIN_SHOPS[R.si],n=(S?S[0]+' '+S[1]:R.nm||'').toLowerCase();
    R.vk=R.grp?'day':/pub|tavern|bar\b|brew|grill|theat|wine/.test(n)?'pm':/coffee|caf|bak|donut|bagel|breakfast/.test(n)?'am':/sweet|fudge|candy|ice cream|gelato/.test(n)?'treat':R.kind==='eat'?'meal':'day'}
  const h=townHour();let v=0.15;for(const [c,w,a] of TF_SHOP_HR[R.vk])v+=a*Math.exp(-(((h-c)/w)**2)/2);return Math.min(1,v)}
// what a customer comes out of R holding, if anything
function tfCarryOf(R){tfShopW(R);const k=R.vk;return R.grp?null:k==='am'||k==='treat'?'cup':k==='meal'?(Math.random()<0.4?'cup':null):k==='day'&&/shop|gun|art/.test(R.kind)?'bag':null}
// the staff are in: from tfStaffGap before opening to as long after closing
function tfStaffOn(R){const h=townHour(),e=(TU.tfStaffGap??1200)/3600;return townRoomOpen(R)||townRoomOpen(R,(h+e)%24)||townRoomOpen(R,(h+24-e)%24)}
// once, when the town is first near: the walks' entrance lists, the chatting groups, each shop's entrance
function tfShopsInit(){tf.shopsOk=1;tf.trans=0;for(const w of TF_WALK)w.ents=[];
  const G=MAIN_GAPS,st=Math.max(2,Math.floor(G.length/3));
  for(let i=1;i<G.length;i+=st){const [sx,gz]=G[i],cx=sx*6.55,R={x:cx,z:gz,r:3,ground:1,grp:1,hrs:[8,21],spots:[],n:0,big:null};
    for(const [x,z] of [[sx*6.35,gz-0.5],[sx*6.35,gz+0.5],[sx*6.95,gz]])R.spots.push({x,z,y:baseHeight(x,z)+tfLift(x,z),yaw:Math.atan2(cx-x,gz-z),chat:1});
    TF_ROOMS.push(R)}
  for(const R of TF_ROOMS)tfEnt(R)}
// R's entrance (above), or null for a room without one
function tfEnt(R){if(R.via&&!R.bfOn)return tfEntVia(R);const E=R.ent;if(E===null)return null;if(E&&(!E.d||E.d.x===E.dx&&E.d.z===E.dz))return E;
  let d=E?E.d:null,mx=R.x,mz=R.z,ux=0,uz=0;
  if(R.dO!=null){if(!d){const [a,b]=R.P(R.dO+0.03,0);let bd=0.5;for(const q of RM_DOORS){if(q.k!=='shop'&&q.k!=='bf')continue;const e=Math.hypot(q.x+Math.cos(q.f)*q.w/2-a,q.z-Math.sin(q.f)*q.w/2-b);if(e<bd){bd=e;d=q}}}
    if(!d)return R.ent=null;mx=d.x+Math.cos(d.f)*d.w/2;mz=d.z-Math.sin(d.f)*d.w/2;ux=Math.sin(d.f);uz=Math.cos(d.f)}
  else if(!R.grp)return R.ent=null;
  if(E&&E.w){const i=E.w.ents.indexOf(E);if(i>=0)E.w.ents.splice(i,1)}
  // (a Building Forge building's door stands farther back from the walk: the waterfront's storefronts 16 ft, v645)
  const best=tfNearWalk(mx+ux*0.8,mz+uz*0.8,R.grp?2.2:R.bfOn?6.5:3.5);
  if(!best)return R.ent=null;const N=Object.assign({R,d,dx:d?d.x:0,dz:d?d.z:0,mx,mz,ux,uz},best);best.w.ents.push(N);return R.ent=N}
// the nearest point of a sidewalk (not a crosswalk) to ox, oz within bd: {w, s, wx, wz}, or null
function tfNearWalk(ox,oz,bd){let best=null;
  for(const w of TF_WALK){if(w.x)continue;for(let i=1;i<w.p.length;i++){const a=w.p[i-1],b=w.p[i],ex=b[0]-a[0],ez=b[1]-a[1],L=Math.hypot(ex,ez)||1,
      t=Math.max(0,Math.min(L,((ox-a[0])*ex+(oz-a[1])*ez)/L)),px=a[0]+ex/L*t,pz=a[1]+ez/L*t,e=Math.hypot(ox-px,oz-pz);if(e<bd){bd=e;best={w,s:w.L[i-1]+t,wx:px,wz:pz}}}}
  return best}
// a room with its own way in (R.via, the brewery's taproom in mainland.js: points relative to the room's middle as it
// was built, from just inside its door out to where it meets a sidewalk, and the way from just inside to each spot):
// its entrance, worked out again when the map editor moves or turns the room; no door to open, the floor's pads walked
function tfViaW(R,a,b){const V=R.via,d=(R.f||0)-V.f,c=Math.cos(d),n=Math.sin(d);return [R.x+a*c+b*n,R.z-a*n+b*c]}
function tfEntVia(R){const E=R.ent,k=R.x+','+R.z+','+R.f;if(E!==undefined&&R.viaK===k)return E;R.viaK=k;
  if(E&&E.w){const i=E.w.ents.indexOf(E);if(i>=0)E.w.ents.splice(i,1)}
  const O=R.via.out,[ox,oz]=tfViaW(R,...O[O.length-1]),best=tfNearWalk(ox,oz,4);if(!best)return R.ent=null;
  const [mx,mz]=tfViaW(R,...O[1]);const N=Object.assign({R,d:null,via:1,mx,mz,ux:0,uz:0},best);best.w.ents.push(N);return R.ent=N}
// the way from the sidewalk's edge of R's own way in to spot sp (world points)
function tfViaPath(R,sp){const V=R.via,d=(R.f||0)-V.f,c=Math.cos(d),n=Math.sin(d),dx=sp.x-R.x,dz=sp.z-R.z,a=dx*c-dz*n,b=dx*n+dz*c;
  return V.out.slice().reverse().concat(V.in(a,b).slice(1)).map(q=>tfViaW(R,q[0],q[1]))}
// the way in from just inside the door to spot sp, round the room's furniture (world points), or null if there is none;
// kept on the spot until it or the door moves
function tfInPath(R,E,sp){const k=sp.x*7+sp.z*13+E.mx*3+E.mz;if(sp.inK===k)return sp.inP;sp.inK=k;if(!E.d)return sp.inP=E.via?tfViaPath(R,sp):[[sp.x,sp.z]];
  const D=R.dO+0.03,vx=E.uz,vz=-E.ux,lo=(x,z)=>[D+(x-E.mx)*E.ux+(z-E.mz)*E.uz,(x-E.mx)*vx+(z-E.mz)*vz],[so,ss]=lo(sp.x,sp.z),f=R.dO-0.45,lim=R.W-0.2,m0=R.W-0.45;
  // the shortest clear way of two or three straight legs from a, b to to, ts round the boxes of sol (a seat's own
  // piece let be, within 0.6 m of it)
  const way=(a,b,to,ts,sol)=>{
    const clear=c=>{for(let i=1;i<c.length;i++){const [a0,b0]=c[i-1],[a1,b1]=c[i],n=Math.max(1,Math.ceil(Math.hypot(a1-a0,b1-b0)/0.15));
        for(let j=0;j<=n;j++){const o=a0+(a1-a0)*j/n,s=b0+(b1-b0)*j/n;if((o-to)**2+(s-ts)**2<0.36)continue;if(Math.abs(s)>lim||o<0.3-R.dO)return false;
          for(const [bo,bs,hs,ho] of sol)if(Math.abs(o-bo)<ho+0.22&&Math.abs(s-bs)<hs+0.22)return false}}return true};
    const C=[[[a,b],[to,b],[to,ts]],[[a,b],[a,ts],[to,ts]]];for(let m=-m0;m<=m0+1e-6;m+=0.5)C.push([[a,b],[a,m],[to,m],[to,ts]]);
    let best=null,bl=1e9;for(const c of C){let L=0;for(let i=1;i<c.length;i++)L+=Math.abs(c[i][0]-c[i-1][0])+Math.abs(c[i][1]-c[i-1][1]);if(L<bl&&clear(c)){bl=L;best=c}}return best};
  // upstairs the tables stand in rows, and no way of three straight legs gets to most seats: the shortest way over a
  // 10 in grid of what is clear (4-way flood from a, b), then straightened wherever two of its points see each other
  const grid=(a,b,to,ts,sol,pd=0.22)=>{const h=0.25,o0=0.3-R.dO,nO=Math.ceil((R.dO-o0)/h)+1,nS=Math.ceil(2*lim/h)+1,
    free=(o,s)=>{if((o-to)**2+(s-ts)**2<0.36||(o-a)**2+(s-b)**2<0.1)return true;if(Math.abs(s)>lim||o<o0||o>R.dO)return false;
      for(const [bo,bs,hs,ho] of sol)if(Math.abs(o-bo)<ho+pd&&Math.abs(s-bs)<hs+pd)return false;return true},
    ci=v=>Math.max(0,Math.min(nO-1,Math.round((v-o0)/h))),cj=v=>Math.max(0,Math.min(nS-1,Math.round((v+lim)/h))),pt=k=>[o0+((k/nS)|0)*h,(k%nS)*h-lim],
    k0=ci(a)*nS+cj(b),k1=ci(to)*nS+cj(ts),prev=new Int32Array(nO*nS).fill(-1),Q=[k0];prev[k0]=k0;
    for(let q=0;q<Q.length&&prev[k1]<0;q++){const k=Q[q],i=(k/nS)|0,j=k%nS;
      for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const i2=i+di,j2=j+dj;if(i2<0||j2<0||i2>=nO||j2>=nS)continue;const k2=i2*nS+j2;if(prev[k2]>=0)continue;const [o,s]=pt(k2);if(!free(o,s))continue;prev[k2]=k;Q.push(k2)}}
    if(prev[k1]<0)return null;const P=[[to,ts]];for(let k=k1;k!==k0;k=prev[k])P.push(pt(k));P.push([a,b]);P.reverse();
    const sees=(p,q)=>{const n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/0.1));for(let j=1;j<n;j++)if(!free(p[0]+(q[0]-p[0])*j/n,p[1]+(q[1]-p[1])*j/n))return false;return true};
    const out=[P[0]];for(let i=0;i<P.length-1;){let j=P.length-1;while(j>i+1&&!sees(P[i],P[j]))j--;out.push(P[j]);i=j}return out};
  // (the seat's own piece let be whole: a booth's seats are inside its box, more than 0.6 m from its open side)
  const own=sol=>sol.filter(([bo,bs,hs,ho])=>!(Math.abs(so-bo)<ho+0.05&&Math.abs(ss-bs)<hs+0.05));
  let best;const U=R.up;
  if(sp.up){// upstairs: in to the foot of the flight, up it, and on from its head
    const A=U&&way(f,0,U.ao,U.as,U.sol0),B=A&&grid(U.bo,U.bs,so,ss,own(U.sol));best=B?A.concat(U.via,B):null}
  // (on the ground floor too where no way of three legs gets there: Building Forge rooms packed with tables, the
  // Lakeside taproom's and the waterfront's, v645)
  // (the last, squeezing sideways between chairs: a small café's tables stand closer than a body's width with their chairs)
  else{const S=own(R.sol);best=way(f,0,so,ss,S)||grid(f,0,so,ss,S)||grid(f,0,so,ss,S,0.06)}
  return sp.inP=best&&best.map(([o,s])=>[E.mx+(o-D)*E.ux+s*vx,E.mz+(o-D)*E.uz+s*vz])}
// the whole way from the walk to spot sp (world points), or null
function tfRoute(R,E,sp){const P=tfInPath(R,E,sp);if(!P)return null;const L=[[E.wx,E.wz]];if(E.d)L.push([E.mx+E.ux*0.7,E.mz+E.uz*0.7],[E.mx,E.mz]);return L.concat(P)}
// a free customer's spot in R someone can walk to
// (a roof deck's seats less often than the room's, and seldom in rain or the cold: on the PC's v644 test every customer
// came in to the roof tables at seven and the taproom stood empty)
function tfUpW(){const r=typeof weather==='object'?weather.r||0:0,T=typeof airTemp==='function'?airTemp():60;return r>0.25?0.05:T<45?0.12:T<58?0.3:0.55}
function tfFreeSpot(R,E){const L=R.spots.filter(sp=>!sp.staff&&!sp.who&&!sp.path),uw=tfUpW();let up=null;
  for(let k=L.length;k>0;k--){const i=(Math.random()*k)|0,sp=L[i];L[i]=L[k-1];if(sp.up&&Math.random()>uw){if(!up&&tfInPath(R,E,sp))up=sp;continue}if(tfInPath(R,E,sp))return sp}
  return up&&Math.random()<uw*2?up:null}
// p takes spot sp of R, on the way to it
function tfHold(p,R,E,sp){sp.who=p;if(!sp.staff)R.cInc=(R.cInc||0)+1;tf.trans=(tf.trans||0)+1;p.goTo={R,E,sp}}
function tfGoEnd(p){const G=p.go||p.goTo;p.go=p.goTo=null;if(!G)return;tf.trans=Math.max(0,(tf.trans||0)-1);
  if(!G.out){if(!G.sp.staff)G.R.cInc=Math.max(0,(G.R.cInc||0)-1);if(G.sp.who===p)G.sp.who=null}}
// a door room's comings and goings (tfRoomsTick); wantC: the customers the hour wants; room: how many more the rooms have
// room for (below 0: over). Returns 1 when someone was sent for
function tfDoorRoom(R,E,wantC,room){let sIn=0,sCome=0,cIn=0;const ps=[],cap=TU.tfShopTransit??8,ok=p=>!p.dead&&!p.hurt&&!p.hit&&!(p.cower>0)&&!(p.flee>0);
  for(const sp of R.spots){const q=sp.who;if(!q)continue;if(q.room===R){ps.push(q);if(sp.staff)sIn++;else cIn++}else if(sp.staff)sCome++}
  const wantS=tfStaffOn(R)?R.spots.filter(sp=>sp.staff).length:0;R.wantC=wantC;R.cIn=cIn;
  // going, one at a time: the customers the hour no longer wants, then (once they are out) the staff after hours
  if((R.exT=(R.exT||0)-0.25)<=0){R.exT=1.2+Math.random()*2;let p=null;
    if(cIn>wantC)p=ps.find(p=>!p.spot.staff&&ok(p)&&!(p.reg?.id==="walt"&&neighborhood.morning()));else if(sIn>wantS&&!cIn&&!R.cInc)p=ps.filter(p=>p.spot.staff&&ok(p)).sort((a,b)=>(a.reg?1:0)-(b.reg?1:0))[0];
    if(p&&!tfExit(p)&&!tfSeen(p.x,p.z,1.5))tfDrop(p)}
  // (the staff come even when the town's shops are full, a few past the limit: a shop open with nobody at the counter is
  // worse than a customer fewer, and customers wait till there is room again)
  if(room<=-TF_STAFF_OVER||(tf.trans||0)>=cap+(sIn+sCome<wantS?3:0))return 0;
  // coming: the staff to their posts first, then the customers the hour wants (walkers going by turn in too)
  if(sIn+sCome<wantS){const sp=R.spots.find(sp=>sp.staff&&!sp.who);if(!sp)return 0;if(tfRoute(R,E,sp)&&tfCall(R,E,sp)){R.stW=0;return 1}
    // (with both ends of a short walk in your sight nobody can set out: on the PC's v685 test the bank had no staff all day.
    // After a few seconds they are at their post, in by the back, where you can't see it)
    if(tfHid(sp.x,sp.z,1.5)&&((R.stW=(R.stW||0)+0.25)>4||!tfRoute(R,E,sp))){R.stW=0;tfRoomPut(R,sp);return 1}return 0}
  if(room>0&&cIn+(R.cInc||0)<wantC&&(R.callT=(R.callT||0)-0.25)<=0){R.callT=3+Math.random()*6;const sp=tfFreeSpot(R,E);if(sp&&tfCall(R,E,sp))return 1}
  return 0}
// someone sent for: a walker on E's walk headed its way, or someone new along it out of sight (or well off). To a staff
// post comes whoever works there (lifeDue, lives.js), before it was any passer-by: on the PC's v678 test Dot's diner opened
// with a stranger at the counter (nor does another shop's keeper fill in). They come from wherever they are about, unless you can see them there: then someone fills in
// out of your sight there: behind you, or with a wall between
function tfHid(x,z,r){if(!tfSeen(x,z,r))return true;const c=camera.position,y=baseHeight(x,z);return typeof gunLos==='function'&&!gunLos(c.x,c.y,c.z,x,y+1.4,z)&&Math.hypot(x-c.x,z-c.z)>5}
const tfOwn=id=>tf.people.find(q=>q.body===id&&!q.tw);
function tfDue(R){const id=typeof lifeDue==='function'?lifeDue(R):null,q=id&&tfOwn(id);
  return q&&(q.uh||q.reg||q.cop||q.dead||q.hurt||q.hit||typeof TALK==='object'&&TALK.with===q||!tfHid(q.x,q.z,2)&&Math.hypot(q.x-camera.position.x,q.z-camera.position.z)<90)?null:id}
// (they were out walking: gone from there; at the wheel, at a table or at the bus stop: that was somebody else)
function tfFrom(id){const q=tfOwn(id);if(q){if(q.wn)wnGone(q);else if(rtFree(q))tfDrop(q);else tfOther(q)}}
function tfCall(R,E,sp){const w=E.w;const as=sp.staff?tfDue(R):null;
  for(const q of tf.people)if(!(as?q.body!==as||q.tw:sp.staff&&(rtYoung(q.body)||TOWN_REGS.some(G=>G.look===q.body)))&&q.w===w&&!q.room&&!q.go&&!q.goTo&&!q.car&&!q.drv&&!q.cop&&!q.inside&&!q.path&&!q.dead&&!q.hurt&&!q.ord&&!q.off&&!(q.flee>0)&&(E.s-q.s)*q.dir>3&&(E.s-q.s)*q.dir<40){tfHold(q,R,E,sp);return true}
  const cx=camera.position.x,cz=camera.position.z;
  for(const k of [35,-35,22,-22]){const s=Math.min(w.len,Math.max(0,E.s+k));if(Math.abs(s-E.s)<6)continue;const [x,z]=tfAt(w,s);if(tfSeen(x,z,1)&&Math.hypot(x-cx,z-cz)<55)continue;
    if(as)tfFrom(as);
    const p=tfPerson({w,s,dir:s<E.s?1:-1,x,z,as,crew:sp.staff});p.side=0.32;tfHold(p,R,E,sp);return true}
  return false}
// a walker on a walk going from s0 to p.s: past an entrance, the one headed for it turns in, anyone else may
function tfEntCross(p,s0){if(p.s===s0||p.car||p.drv||p.cop||p.go||p.flee>0)return;for(const E of p.w.ents){if((s0-E.s)*(p.s-E.s)>0)continue;if(p.nd&&p.nd.R){if(p.nd.R===E.R&&ndIn(p,E))return;continue}if(p.ord){if(ordShopIn(p,E))return;continue}
    if(p.goTo){if(p.goTo.E===E)tfGoIn(p);return}tfVisit(p,E);if(p.goTo)return}}
function tfVisit(p,E){const R=E.R;if(!R.live||(tf.trans||0)>=(TU.tfShopTransit??8)||!townRoomOpen(R)||(R.cIn||0)+(R.cInc||0)>=(R.wantC||0)+1)return;
  if(Math.random()>(TU.tfShopGo??0.3)*tfShopW(R)*(p.carry?0.4:1))return;const sp=tfFreeSpot(R,E);if(!sp)return;tfHold(p,R,E,sp);tfGoIn(p)}
// off the walk and in
function tfGoIn(p){const G=p.goTo;let P=tfRoute(G.R,G.E,G.sp);if(!P){tfGoEnd(p);return}
  // (a bar's customer to the bar first, pub.js)
  const b=typeof pubOrderGo==='function'?pubOrderGo(p,G):null,Pb=b&&tfRoute(G.R,G.E,b);if(b&&!Pb)b.q=null;if(Pb)P=Pb;if(G.E&&G.E.d&&typeof ambBell==='function')ambBell(G.E.mx,G.E.mz,Math.hypot(G.E.mx-p.x,G.E.mz-p.z)/Math.max(0.8,p.vt||1.3));P[0]=[p.x,p.z];p.goTo=null;p.go={R:G.R,E:G.E,sp:G.sp,out:0,path:tfLine(P),s:0,bar:Pb?b:null};p.wait=0}
// done in R: out the door to the walk (false: not now)
function tfExit(p){const R=p.room,sp=p.spot,E=tfEnt(R);if(!E||(tf.trans||0)>=(TU.tfShopTransit??8))return false;const P=tfRoute(R,E,sp);if(!P)return false;if(E.d&&typeof ambBell==='function')ambBell(E.mx,E.mz,Math.hypot(E.mx-p.x,E.mz-p.z)/Math.max(0.8,p.vt||1.3));
  P[P.length-1]=[p.x,p.z];P.reverse();R.n--;if(sp.who===p)sp.who=null;p.room=null;p.spot=null;p.sit=0;tf.trans=(tf.trans||0)+1;
  if(p.carry==='pint')p.carry=null;p.pint=null;
  if(!sp.staff&&!p.carry&&Math.random()<(TU.tfCarry??0.6))p.carry=tfCarryOf(R);p.go={R,E,sp,out:1,path:tfLine(P),s:0};tf.outs=(tf.outs||0)+1;return true}
// a step along the way in or out: the door opens as they come to it, the floor inside, the walk outside
function tfGoStep(p,dt){const G=p.go,E=G.E;if(G.bar&&G.s>=G.path.len){pubAtBar(p,G,dt);return}const P=G.path;
  // (a shopkeeper unlocking the door first thing, or locking it after the last one out: routine.js)
  if(typeof rtDoor==='function'&&rtDoor(p,G,dt))return;
  if(G.s>=P.len){if(G.out){tfGoEnd(p);Object.assign(p,{w:E.w,s:E.s,dir:Math.random()<0.5?1:-1,side:0.32*(Math.random()<0.8?1:-1),xok:false,wait:0,blk:0});return}
    const R=G.R,sp=G.sp;p.go=null;tf.trans=Math.max(0,(tf.trans||0)-1);if(!sp.staff)R.cInc=Math.max(0,(R.cInc||0)-1);if(sp.who!==p){tfDrop(p);return}
    Object.assign(p,{room:R,spot:sp,sit:sp.sit?1:0,t:sp.staff?6+Math.random()*25:(TU.tfShopStay??45)*(0.5+Math.random()),look:0,spd:0,x:sp.x,z:sp.z,y:sp.y});R.n++;tf.ins=(tf.ins||0)+1;if(typeof pubSettle==='function')pubSettle(p);return}
  const [x,z,dx,dz]=tfAt(P,G.s);if(p.ghost>0)p.ghost-=dt;const bl=tfBlocked(p,dx,dz,0.7);p.blk=bl?p.blk+dt:0;if(p.blk>1.2){p.ghost=2;p.blk=0}
  const tk=tfTurn(p,Math.atan2(dx,dz)-p.yaw,dt);p.spd+=((bl?0:p.vt*tk)-p.spd)*Math.min(1,dt*(bl?8:3));G.s+=p.spd*dt;p.x+=(x-p.x)*Math.min(1,dt*10);p.z+=(z-p.z)*Math.min(1,dt*10);
  p.amp+=(Math.min(1,p.spd/1.2)*0.42-p.amp)*Math.min(1,dt*6);p.ph+=p.spd*dt*Math.PI*2/(1.5*p.sc);
  let gy=baseHeight(p.x,p.z)+tfLift(p.x,p.z);if(E.via){const q=padAt(p.x,p.z);if(q>gy)gy=q}if(E.d){const ox=p.x-E.mx,oz=p.z-E.mz;if(ox*ox+oz*oz<6.8&&(G.lk!==1||G.out&&ox*E.ux+oz*E.uz<0.3))E.d.hold=Math.max(E.d.hold,0.5);if(ox*E.ux+oz*E.uz<0)gy=G.sp.up?Math.max(E.d.y,padAt(p.x,p.z,p.y+0.4)):E.d.y;
    // outside it, the floor they are on, not the highest one there (tfLift: by Harbor Light's door, the roof terrace
    // 22 ft up, and people rose into the air at the doorway; PC test v644)
    else{const q=padAt(p.x,p.z,p.y+0.4);if(q>-1e8&&gy>q+0.3)gy=Math.max(q,baseHeight(p.x,p.z))}}   // (bound upstairs: the flight's and that floor's own height)
  p.y+=(gy-p.y)*Math.min(1,dt*8)}
// what people carry: a paper coffee cup or a shopping bag at the right hand (as it swings walking, in the lap seated),
// one instanced mesh each, for those drawn this frame (tfDraw)
const TF_CARRY={cup:{g:()=>new THREE.CylinderGeometry(0.042,0.034,0.14,10),c:0xf1ece2,y:0.02},bag:{g:()=>new THREE.BoxGeometry(0.3,0.34,0.13),c:0xb08a5a,y:-0.2},
  // (a parcel carried in both hands in front: the delivery driver, street.js)
  box:{g:()=>new THREE.BoxGeometry(0.46,0.32,0.36),c:0xa8865a,y:0,f:1},
  // (a pint carried from the bar, or held standing at one, pub.js)
  pint:{g:()=>new THREE.CylinderGeometry(0.045,0.036,0.15,10),c:0xc8861c,y:0.02}};
function tfCarryDraw(L){const C=tf.carM||(tf.carM={}),o3=tf.o;
  for(const k in TF_CARRY){let I=C[k];if(!I){if(!L.length)continue;const T=TF_CARRY[k];I=C[k]=new THREE.InstancedMesh(T.g(),new THREE.MeshStandardMaterial({color:T.c,roughness:0.75}),48);I.frustumCulled=false;scene.add(I)}I.count=0}
  for(const p of L){const I=C[p.carry],T=TF_CARRY[p.carry];if(!I||I.count>=48||p.uh&&p.uh._tfH&&p.uh._tfH.k===p.carry)continue;const sc=p.sc,c=Math.cos(p.yaw),n=Math.sin(p.yaw);let hx=-0.2,hy,hz;
    if(T.f){hx=0;hy=1.02;hz=0.36}else if(p.sit){hy=0.64;hz=0.33}else{const a=Math.sin(p.ph)*p.amp*0.85;hy=1.4-0.64*Math.cos(a);hz=-0.64*Math.sin(a)}
    o3.position.set(p.x+(hx*c+hz*n)*sc,p.y+(hy+T.y)*sc,p.z+(hz*c-hx*n)*sc);o3.rotation.set(0,p.yaw,0);o3.scale.setScalar(1);o3.updateMatrix();I.setMatrixAt(I.count++,o3.matrix)}
  for(const k in C){C[k].visible=tf.on&&C[k].count>0;C[k].castShadow=!!gfxCur.pbr;C[k].instanceMatrix.needsUpdate=true}}
// what is on the table before someone seated at one (a Building Forge seat by a table or the bar: sp.tf, how far ahead
// of the seat, sp.th, how high over the floor; forgetown.js bfSeatAim): a pint of beer at a pub or brewery, with a plate
// of food now and then; a plate and a drink where people eat; a coffee mug at a café. The same for that person each time
// (p.tbl), set out once they sit (not while walking in), one instanced mesh per part for those drawn this frame (tfDraw)
const TF_TABLE={beer:{g:()=>new THREE.CylinderGeometry(0.04,0.032,0.15,12).translate(0,0.075,0),c:0xc8861c,r:0.12},
  foam:{g:()=>new THREE.CylinderGeometry(0.041,0.04,0.022,12).translate(0,0.161,0),c:0xf2e8cf,r:0.85},
  plate:{g:()=>new THREE.CylinderGeometry(0.13,0.1,0.016,20).translate(0,0.008,0),c:0xf3f1ea,r:0.3},
  food:{g:()=>new THREE.SphereGeometry(0.075,12,8).scale(1,0.5,0.85).translate(0,0.03,0),c:0x9b5b2c,r:0.7},
  mug:{g:()=>new THREE.CylinderGeometry(0.045,0.042,0.1,12).translate(0,0.05,0),c:0xece6da,r:0.35}};
// the parts before p: [part, across (to their right is minus), ahead (from the glass's spot)]
function tfTableOf(p){const R=p.room;tfShopW(R);const r=p.tbl??(p.tbl=Math.random()),k=R.vk,bar=p.spot.dy>0,out=[];
  if(k==='pm'){if(r<0.9)out.push(['beer',-0.12,0],['foam',-0.12,0]);if(!bar&&r>0.55||bar&&r>0.85)out.push(['plate',0.06,0],['food',0.06,0])}
  else if(k==='meal'){if(r<0.85)out.push(['plate',0,0],['food',0,0]);if(r>0.3)out.push(['beer',-0.17,0.06])}
  else if(k==='am'||k==='treat'){if(r<0.8)out.push(['mug',-0.1,0])}
  return out}
function tfTableDraw(L){const C=tf.tblM||(tf.tblM={}),o3=tf.o;
  for(const k in TF_TABLE){let I=C[k];if(!I){if(!L.length)continue;const T=TF_TABLE[k];I=C[k]=new THREE.InstancedMesh(T.g(),new THREE.MeshStandardMaterial({color:T.c,roughness:T.r,envMap:skyEnv,envMapIntensity:0.6}),64);I.frustumCulled=false;scene.add(I)}I.count=0}
  for(const p of L){const sp=p.spot,y=sp.y-(sp.dy||0)+sp.th,c=Math.cos(sp.yaw),n=Math.sin(sp.yaw),bx=sp.x+n*sp.tf,bz=sp.z+c*sp.tf;
    // (the glass going down as they drink it, pub.js p.pint: the foam with it, gone once it is nearly empty)
    const lv=p.pint==null?1:Math.max(0.06,p.pint);
    for(const [k,a,f] of p.tbI||(p.tbI=tfTableOf(p))){const I=C[k];if(!I||I.count>=64||k==='foam'&&lv<0.15)continue;
      o3.position.set(bx+n*f+c*a,y+(k==='foam'?(lv-1)*0.15:0),bz+c*f-n*a);o3.rotation.set(0,sp.yaw,0);o3.scale.set(1,k==='beer'?lv:1,1);o3.updateMatrix();I.setMatrixAt(I.count++,o3.matrix)}}
  for(const k in C){C[k].visible=tf.on&&C[k].count>0;C[k].castShadow=!!gfxCur.pbr;C[k].instanceMatrix.needsUpdate=true}}
// ---------- the cars parked in the neighbourhoods' driveways and at their curbs (TF_PARKED, suburbs.js) ----------
// each always the same kind and colour; solid while shown (they come and go with the townsfolk)
const TF_CAR_HI=45;
function tfParkedShow(on){if(on===tf.parkedOn)return;tf.parkedOn=on;const ks=Object.keys(TF_CARS);
  if(on&&!tf.parked.length&&tf.carsOk&&ks.every(k=>tf.cars[k]))TF_PARKED.forEach((P,i)=>{const h=hash(P.x*0.37+1.3,P.z*0.71-0.4),k=P.k||ks[Math.floor(h*ks.length)%ks.length],M=tf.cars[k],g=M.gs.clone(true);
    const paint=tfCarPaint(hash(P.z*0.53,P.x*0.29+2.2));g.traverse(o=>{if(o.userData.paint)o.material=paint});g.position.set(P.x,P.y,P.z);g.rotation.y=P.yaw;g.children[1].visible=false;scene.add(g);g.updateMatrix();
    const c=Math.abs(Math.cos(P.yaw)),s=Math.abs(Math.sin(P.yaw));tf.parked.push({g,k,paint,y:P.y,yaw:P.yaw,x:P.x,z:P.z,sol:{x:P.x,z:P.z,hx:(s*M.len+c*M.wid)/2,hz:(c*M.len+s*M.wid)/2}})});
  if(on&&!tf.parked.length){tf.parkedOn=false;return}
  for(const c of tf.parked){c.g.visible=on;const i=SOLIDS.indexOf(c.sol);if(on&&i<0)SOLIDS.push(c.sol);else if(!on&&i>=0)SOLIDS.splice(i,1)}}
// ---------- each frame ----------
function tfTick(dt){tfLookU.value=TU.tfLook??1;tfFoldU.value=TU.tfFold??1;tfLookN.value=1-clamp(DAY.lum,0,1);if(!tf.q){if(tf.on)tfShow(false);return}tfPrep(dt);if(tfNone()){if(tf.on)tfShow(false);return}
  const cx=camera.position.x,cz=camera.position.z,B=TF_BOX,dd=Math.hypot(Math.max(B[0]-cx,0,cx-B[1]),Math.max(B[2]-cz,0,cz-B[3]));
  if(dd>TF_NEAR){if(tf.on)tfShow(false);return}
  if(!tf.load)tfLoad();if(tf.load!==2)return;if(tfHiWant())tfHiLater();if(gfxCur.forge&&!(tf.F&&tf.F.st))tfForge();
  dt=Math.min(dt,0.1);tf.t+=dt;camera.updateMatrixWorld();tf.fm.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);tf.fr.setFromProjectionMatrix(tf.fm);
  const night=townBusy(),[np,nc]=TF_N[tf.q],left=tfLeft(),wantP=Math.min(left,Math.round(np*night*(typeof dressOut==="function"?dressOut():1))),wantC=Math.min(Math.max(0,left-wantP),Math.round(nc*night)),walkers=tf.people.filter(p=>!p.car&&!p.room&&!p.wn);
  if(!tf.on){tfShow(true);while(walkers.length<wantP){const p=tfSpawnWalker(true);if(!p)break;walkers.push(p)}}
  tf.spawnT-=dt;if(tf.spawnT<=0){tf.spawnT=1.5+Math.random()*2;
    if(walkers.length<wantP)tfSpawnWalker(false);
    else if(walkers.length>wantP){const p=walkers.find(p=>!p.go&&!p.goTo&&!(p.ord&&p.ord.k!=='home')&&!p.pu&&!p.dy&&!p.tg&&!(p.off&&p.off.tag!=='back')&&(p.inside||!tfSeen(p.x,p.z,1)));if(p)tfDrop(p)}
    if(tf.carsOk&&tf.drive.reduce((n,c)=>n+(c.st==='park'?0.5:1),0)<wantC&&Object.keys(tf.cars).length>=3&&Math.random()<0.5)tfSpawnCar()}
  for(const c of tf.drive.slice())tfCarStep(c,dt);
  tfRunOver(dt);
  tfRoomsTick(dt);if(!tf.parkedOn&&tf.carsOk&&Object.keys(tf.cars).length===Object.keys(TF_CARS).length)tfParkedShow(true);
  for(const p of tf.people.slice()){if(p.hit)tfHitStep(p,dt);if(p.hurt&&!p.dead)p.hurt+=dt;
    if(p.dead||p.hurt){const t=p.dead||p.hurt;if(p.dead)p.dead+=dt;if(p.fly)tfFly(p,dt);if(t>TU.gunBody&&(!tfSeen(p.x,p.z,1)||t>TU.gunBody*3))tfDrop(p);continue}if(p.cower>0){p.cower=Math.max(0,p.cower-dt);continue}if(p.wn){wnStep(p,dt);continue}if(p.room){tfRoomStep(p,dt);continue}if(p.go){tfGoStep(p,dt);continue}if(p.rt&&typeof rtCrewStep==='function'&&rtCrewStep(p,dt))continue;if(p.bus){stlPedStep(p,dt);continue}if(p.drv||p.cop)continue;if(p.off){roStep(p,dt);continue}tfWalkStep(p,dt);p.y+=(baseHeight(p.x,p.z)+tfLift(p.x,p.z)-p.y)*Math.min(1,dt*8)}
  if(mode==='walk'&&walker.visible){for(const c of tf.drive)wkPushRound(c,[-c.len*0.3,0,c.len*0.3],c.wid/2);for(const p of tf.people)if(!p.inside&&!p.drv&&!p.dead&&!p.hurt)wkPushRound(p,[0],0.22)}
  tfApart(dt);if(typeof wnTick==='function')wnTick(dt);tfDraw(dt);if(typeof wnDraw==='function')wnDraw();tfChip(dt)}
function tfShow(on){tf.on=on;if(!on&&typeof wnTick==='function')wnTick(0);for(const k in tf.carM||{})tf.carM[k].visible=false;$('#tfChip').hidden=!on||PHONE;for(const k in tf.M||{}){tf.M[k].m.visible=on;if(tf.M[k].lo)tf.M[k].lo.m.visible=false}for(const k in tf.pkI||{})for(const im of tf.pkI[k].all)im.visible=false;for(const c of tf.drive)c.g.visible=on;tfParkedShow(on);
  if(!on){if(tf.F&&tf.F.uh)tfUhOff();for(const k in tf.M||{}){const c=tf.M[k].fg;if(c&&c.object)c.object.visible=false}for(const c of tf.drive.slice())tfCarDrop(c);for(const p of tf.people.slice())tfDrop(p)}}
// the breeze (rain.js's rainWind, in gusts, mph) on the townsfolk's loose shirts, skirts and hair (Human Forge 1.14
// forge.wind, m/s), passed on ten times a second
function tfWind(dt){const f=tf.F&&tf.F.f;if(!f||!f.wind||typeof rainWind==='undefined'||(tf.windT=(tf.windT||0)-dt)>0)return;tf.windT=0.1;f.wind({x:rainWind.x*0.447,y:0,z:rainWind.y*0.447})}
// Who is drawn, and whose shadow (Dec 24: people and their shadows were the most of what Main Street cost on the PC, and
// most of them stood inside the shops). Someone in a building whose openings are known (interiors.js rmEnc), seen from
// outside it, is drawn only where one of its windows or outside doors could show them, with room to spare all round;
// 9 is not drawn. The sun does not reach them under the roof, so like the furniture round them they cast no shadow (2).
// Out of doors they cast into the near shadow map (0) or, past its edge, only into the far one (1). With you in the
// building, everyone in it draws and casts as ever. TU.folkHide 0: everyone draws and casts
const TF_VR=1.4,tfVL=[[],[],[]],tfVm=new THREE.Vector3();
function tfVis(p,cr){if(p.vx===undefined||Math.abs(p.x-p.vx)+Math.abs(p.z-p.vz)+Math.abs(p.y-p.vy)>0.15||p.vn!==IN_ROOMS.length){p.vx=p.x;p.vz=p.z;p.vy=p.y;p.vn=IN_ROOMS.length;p.vr=p.drv?null:rmRoomAt(p.x,p.z,p.y+0.4)}
  const r=p.vr;if(r&&r.enc&&r.bfL&&!(cr&&cr.bfL===r.bfL)&&!tfDeck(r.bfL))return tfPortSees(r,p)?2:9;
  const sh=sun.shadow.camera,v=tfVm.set(p.x,p.y+1,p.z).applyMatrix4(sh.matrixWorldInverse),m=5;return v.x>sh.left-m&&v.x<sh.right+m&&v.y>sh.bottom-m&&v.y<sh.top+m?0:1}
function tfDeck(L){if(L.deck===undefined){const it=bf.lib[L.id];L.deck=!!(it&&(it.rooms||[]).some(q=>q.open))}return L.deck}
// could an opening of room r's building show person p (a ball TF_VR about their middle) to the camera outside it: the
// line between them crosses the opening's plane within the opening, widened by the ball as seen on that plane
function tfPortSees(r,p){const c=camera.position,f=(x,z)=>r.sf*x+r.cf*z,g=(x,z)=>r.cf*x-r.sf*z,co=f(c.x-r.x,c.z-r.z),cs=g(c.x-r.x,c.z-r.z),cy=c.y-r.y,po=f(p.x-r.x,p.z-r.z),ps=g(p.x-r.x,p.z-r.z),py=p.y-r.y+0.9,b=r.enc.box;
  if(co>b.o0-1&&co<b.o1+1&&cs>b.s0-1&&cs<b.s1+1&&cy>b.y0-1&&cy<b.y1+1)return true;
  const D=Math.hypot(po-co,ps-cs,py-cy);
  for(const q of r.enc.ports){const no=q.n[0],ns=q.n[1],dc=(co-q.a[0])*no+(cs-q.a[1])*ns,dp=(po-q.a[0])*no+(ps-q.a[1])*ns;if(dc<=-0.3)continue;
    // along the opening (u) and up (y), from its corner a
    const uo=q.b[0]-q.a[0],us=q.b[1]-q.a[1],l=Math.hypot(uo,us)||1,pu=((po-q.a[0])*uo+(ps-q.a[1])*us)/l;
    if(dp>-TF_VR){if(pu>-TF_VR&&pu<l+TF_VR&&py>q.y0-TF_VR&&py<q.y1+TF_VR)return true;continue}
    if(dc<0.3)return true;
    const t=dc/(dc-dp),R=TF_VR*t*D/(dc-dp)+0.1,cu=((co-q.a[0])*uo+(cs-q.a[1])*us)/l,u=cu+(pu-cu)*t,y=cy+(py-cy)*t;
    if(u>-R&&u<l+R&&y>q.y0-R&&y<q.y1+R)return true}
  return false}
// a crowd's shadow pass draws only those who cast into that map: its first shN people into the near one, shF into the far
function tfShOn(){const u=this.userData;u.shC=this.count;this.count=Math.min(this.count,arguments[3]===sunFar.shadow.camera?u.shF:u.shN)}
function tfShOff(){this.count=this.userData.shC}
function tfShSet(o){const b=o.onBeforeShadow,a=o.onAfterShadow;o.userData.shN=o.userData.shF=1e9;
  o.onBeforeShadow=function(){tfShOn.apply(this,arguments);b.apply(this,arguments)};o.onAfterShadow=function(){a.apply(this,arguments);tfShOff.call(this)}}
function tfDraw(dt){const M=tf.M,o3=tf.o,cx=camera.position.x,cy=camera.position.y,cz=camera.position.z,fo=tf.F&&tf.F.st===2&&!!gfxCur.forge,fh=gfxCur.folkHi||40,UL=tf.uhL||(tf.uhL=[]);UL.length=0;for(const k in M){M[k].n=M[k].fn=0;if(M[k].lo)M[k].lo.n=0;const c=M[k].fg;if(c&&c.clear)c.clear()}
  const uh=fo&&tfUhOn()?tfUhPick(cx,cz):null;if(!uh&&tf.F&&tf.F.uh)tfUhOff();
  const CL=tf.carL||(tf.carL=[]),TL=tf.tblL||(tf.tblL=[]);CL.length=TL.length=0;
  // (sorted by whose shadow falls where, so a crowd's shadow draws take the first of its people: tfVis)
  // (behind the loading cover everyone draws and casts, so every kind of shader is drawn once there, not first in play)
  const hide=fo&&TU.folkHide!==0&&LOADP.done&&!renderer.xr.isPresenting&&!edOn,cr=hide?rmRoomAt(cx,cz,cy):null;for(const L of tfVL)L.length=0;
  for(const p of tf.people){if(p.inside)continue;const B=M[p.body];if(!B)continue;
    if((p.x-cx)**2+(p.z-cz)**2>(p.room?TF_RFAR*TF_RFAR:p.drv?TF_CAR_HI*TF_CAR_HI:220*220)||!tfSeen(p.x,p.z,1.3,p.y)||!gfxSees(p.x,p.y+0.9,p.z,0.9*p.sc))continue;
    const v=hide?tfVis(p,cr):0;if(v<3)tfVL[v].push(p)}
  for(let v=0;v<3;v++){for(const p of tfVL[v]){const B=M[p.body];
    if(p.carry){if(p.dead||p.hurt||p.hit||p.drv)p.carry=null;else if((p.x-cx)**2+(p.z-cz)**2<3600)CL.push(p)}
    if(p.room&&p.sit&&p.spot.tf&&!(p.dead||p.hurt||p.hit)&&(p.x-cx)**2+(p.z-cz)**2<1600)TL.push(p);
    const hp=p.dead||p.hurt||p.hit?tfHitPose(p):null,kn=hp&&hp.kneel||!hp&&p.cower>0;o3.position.set(p.x,p.y+(p.sit||kn?-0.42*p.sc:Math.abs(Math.cos(p.ph))*0.025*p.amp*p.sc),p.z);
    if(hp){o3.rotation.set(hp.tilt,hp.yaw,hp.roll,'YXZ');o3.position.y+=hp.dy}else o3.rotation.set(0,p.yaw,0,'YXZ');o3.scale.setScalar(p.sc);o3.updateMatrix();
    if(fo){if(!B.fg)tfForgeCrowd(B,p.body);if(B.fg!==1){if(!p.uh)tfFgPose(p,B.fg,dt);else if(!tfUhPose(p,B.fg,dt))tfFgPose(p,B.fg,0);else UL.push(p);continue}}
    // past gfxCur.folkHi, the light mesh (folk_lo, once its picture is in): about 3,500 triangles to the detailed one's 15,000
    let D=B;if(B.lo){if(!B.lo.texing)tfTex(B.lo);if(((p.x-cx)**2+(p.z-cz)**2>fh*fh||!B.m.material.map)&&B.lo.n<B.lo.cap&&B.lo.m.material.map)D=B.lo;if(D!==B&&!B.texing&&(p.x-cx)**2+(p.z-cz)**2<=fh*fh)tfTex(B)}if(D===B&&B.n>=B.cap)continue;
    if(!D.texing)tfTex(D);const i=D.n++,w=D.walk.array;D.m.setMatrixAt(i,o3.matrix);w[4*i]=p.ph;const lp=p.dead&&!p.sit?tfLimp(p):0;w[4*i+1]=(kn&&!lp)||p.sit&&!(p.dead||p.hurt)?-1:p.dead||p.hurt?0:p.amp;w[4*i+2]=lp;w[4*i+3]=p.g}
    if(fo&&v<2)for(const k in M){const c=M[k].fg;if(c&&c.object){const u=c.object.userData;if(u.shN===undefined)tfShSet(c.object);if(v===0)u.shN=c.count;u.shF=c.count}}}
  // (High and Ultra) each crowd's count drawn, then the close-up heroes into their crowds past it (making way reaches
  // them; not drawn there), the crowds' making way worked out (c.update: their clocks stand still, every clip given
  // speed 0), and the heroes shown
  if(fo){tfWind(dt);for(const k in M){const c=M[k].fg;if(c&&c.clear)M[k].fn=c.count}
    for(const p of UL){const c=M[p.body].fg;p.uhI=tfFgAdd(p,c,p.uhAt,p.uhK)}
    for(const k in M){const c=M[k].fg;if(c&&c.clear&&c.makeWay){tfWayOn(c);if(c.way&&c.count)c.update(dt,camera)}}
    for(const p of UL)tfUhShow(p,M[p.body].fg,dt)}
  tfCarryDraw(CL);tfTableDraw(TL);
  for(const k in M){const B=M[k];for(const D of B.lo?[B,B.lo]:[B]){D.m.count=D.n;D.m.visible=tf.on&&D.n>0;D.m.instanceMatrix.needsUpdate=true;D.walk.needsUpdate=true}
    const c=B.fg;if(c&&c.object){c.object.count=B.fn;c.object.visible=fo&&tf.on&&B.fn>0}}
  for(const c of tf.drive){const d2=(c.x-cx)**2+(c.z-cz)**2;c.g.visible=d2<400*400;const hi=d2<TF_CAR_HI*TF_CAR_HI;c.g.children[0].visible=hi;c.g.children[1].visible=!hi}
  // parked cars: the detailed model near, and farther off (to 400 m) the light one, every light parked car's parts of
  // one material joined into one mesh for the whole town (tfParkJoin): a dozen draws for them all
  const PI=tfParkInst(),SL={};let ls=0,gs=0,ci=0;
  for(const c of tf.parked){const d2=(c.x-cx)**2+(c.z-cz)**2,hi=d2<TF_CAR_HI*TF_CAR_HI;c.g.visible=hi&&tf.parkedOn;ci++;
    const e=c.g.matrix.elements;gs+=(e[12]*3.1+e[14]*1.7+e[13]*0.9+e[0]*5.3+e[2]*2.9)*ci;
    c.lo=!hi&&d2<=400*400&&tf.parkedOn&&!!PI[c.k];if(c.lo){(SL[c.k]||(SL[c.k]=[])).push(c);ls+=ci*(ci+7)+1e6}}
  tfParkJoinFill(ls,gs+ci*1e7);tfParkShadowFill(SL,gs)}
// the parked cars' paint for their light models: white, so each copy's own colour shows (setColorAt)
function tfCarPaintBase(m){const b=m.clone();b.color.set(0xffffff);b.userData.snP=0;return typeof snPatch==='function'?snPatch(b,1):b}
// the parked cars' light models as instanced meshes, one set per kind (built once the parked cars are)
function tfParkInst(){if(tf.pkI)return tf.pkI;if(!tf.parked.length)return {};const n={};for(const c of tf.parked)n[c.k]=(n[c.k]||0)+1;tf.pkI={};
  for(const k in n){const lo=tf.cars[k].gs.children[1],K=tf.pkI[k]={cap:n[k],all:[]};tfParkShadow(K,lo)}
  return tf.pkI}
// The light parked cars joined (v586). They were instanced meshes, one per kind of car and material (seven kinds, nine
// or so parts and two paints each): about 80 draws on Main Street, where every draw is main-thread time. A parked car
// never moves, and the kinds share their materials (models.js mdlMatOf), so every car's part of one material is now
// one plain mesh for the whole town, built once in the world's space: a draw per material, about a dozen. The paint
// is two meshes, metallic and solid, each car's colour carried per vertex. Which cars a mesh shows is its index list,
// written again only when a car goes to or from its detailed model (or the cars are hidden): c.lo, tfDraw. The same
// shapes, materials and colours as before; what the instanced ones left out (a car out of view, a part a pixel
// across) is drawn now, about 250,000 small triangles. The town can be cut into squares TF_PK_CELL across, a set of
// meshes each: at 320 m Main Street still saw four squares, 46 draws against 14 for the same triangles, so it is one
// square. Moved cars (gs changes) build it again
function tfCarPaintJoin(m){const b=tfCarPaintBase(m);b.vertexColors=true;return b}
const TF_PK_CELL=1e5;
function tfParkJoin(gs){const J=tf.pkJ={E:[],ls:-1,gs,pm:new Map(),up:0,upT:0},by=new Map(),v=new THREE.Vector3(),nm=new THREE.Matrix3();
  for(const c of tf.parked){if(!tf.pkI[c.k])continue;const lo=tf.cars[c.k].gs.children[1];
    for(const m of lo.children){const g=m.geometry;if(!g.index||!g.attributes.normal||!g.attributes.uv)continue;const paint=!!m.userData.paint,mk=paint?'paint|'+(c.paint.metalness>0.3):m.material.uuid,key=mk+'|'+Math.floor(c.x/TF_PK_CELL)+','+Math.floor(c.z/TF_PK_CELL);
      let E=by.get(key);if(!E){let pm=null;if(paint){pm=J.pm.get(mk);if(!pm)J.pm.set(mk,pm=tfCarPaintJoin(c.paint))}E={mat:paint?pm:m.material,paint,L:[],nv:0,ni:0};by.set(key,E);J.E.push(E)}
      E.L.push({c,g});E.nv+=g.attributes.position.count;E.ni+=g.index.count}}
  for(const E of J.E){const P=new Float32Array(E.nv*3),N=new Float32Array(E.nv*3),U=new Float32Array(E.nv*2),C=E.paint?new Float32Array(E.nv*3):null,I=E.full=new Uint32Array(E.ni);let o=0,q=0;
    for(const e of E.L){const g=e.g,p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,ix=g.index.array,M=e.c.g.matrix,col=e.c.paint.color;nm.getNormalMatrix(M);
      for(let i=0;i<p.count;i++){const a=(o+i)*3;v.fromBufferAttribute(p,i).applyMatrix4(M);P[a]=v.x;P[a+1]=v.y;P[a+2]=v.z;
        v.fromBufferAttribute(n,i).applyMatrix3(nm).normalize();N[a]=v.x;N[a+1]=v.y;N[a+2]=v.z;U[(o+i)*2]=u.getX(i);U[(o+i)*2+1]=u.getY(i);
        if(C){C[a]=col.r;C[a+1]=col.g;C[a+2]=col.b}}
      e.i0=q;e.n=ix.length;for(let i=0;i<ix.length;i++)I[q++]=ix[i]+o;o+=p.count}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('uv',new THREE.BufferAttribute(U,2));
    if(C)g.setAttribute('color',new THREE.BufferAttribute(C,3));const ix=new THREE.BufferAttribute(new Uint32Array(E.ni),1);ix.setUsage(THREE.DynamicDrawUsage);g.setIndex(ix);g.setDrawRange(0,0);g.computeBoundingSphere();
    const m=E.m=new THREE.Mesh(g,E.mat);m.castShadow=false;m.receiveShadow=true;m.visible=false;m.matrixAutoUpdate=false;scene.add(m)}
  return J}
// once a frame: ls says which cars are on their light model, gs where every parked car stands
function tfParkJoinFill(ls,gs){if(!tf.pkI)return;let J=tf.pkJ;
  if(J&&J.gs!==gs){for(const E of J.E){scene.remove(E.m);E.m.geometry.dispose()}for(const m of J.pm.values())m.dispose();J=null}
  if(!J)J=tfParkJoin(gs);
  // a mesh is first drawn (its points sent to the graphics card, a megabyte or so each) by itself, one every third
  // frame: on the PC's v586 tours all fourteen first shown in one frame stalled the card 2.5 s and 0.6 s, in two
  // tours of three, as the cars first came within reach on the ride to the dock
  if(J.up<J.E.length&&++J.upT>=3){J.upT=0;const E=J.E[J.up++];E.up=true;E.m.visible=E.k>0}
  if(J.ls===ls)return;J.ls=ls;
  for(const E of J.E){const ix=E.m.geometry.index,A=ix.array;let k=0;for(const e of E.L)if(e.c.lo){A.set(E.full.subarray(e.i0,e.i0+e.n),k);k+=e.n}
    E.k=k;E.m.geometry.setDrawRange(0,k);E.m.visible=k>0&&!!E.up;if(k){ix.clearUpdateRanges();ix.addUpdateRange(0,k);ix.needsUpdate=true}}}
// The light parked cars' shadows (v585). Each kind's seven or so parts cast by themselves, and their copies are listed
// again every frame from what is in view, so the kept shadow (shadowproxy.js shc) took every part for a moving thing:
// about 86 shadow draws a frame on Main Street, a tenth of all the frame's draws. Now the parts cast nothing and each
// kind has one shadow-only mesh (its casting parts joined, positions only; shpExtra switches it on for the shadow pass
// alone) holding every light parked car of the kind, in view or not, listed again only when that set changes (a car
// going to or from its detailed model, cars moved or hidden): it stands still, so it is kept with the rest of the
// still world, and a car just out of view keeps its shadow
function tfParkShadow(K,lo){const L=lo.children.filter(m=>m.castShadow&&m.geometry.attributes.position);K.sh=null;K.shSig=-1;if(!L.length||typeof shpExtra==='undefined')return;
  let nv=0,ni=0;for(const m of L){const g=m.geometry;nv+=g.attributes.position.count;ni+=g.index?g.index.count:g.attributes.position.count}
  const P=new Float32Array(nv*3),I=nv>65535?new Uint32Array(ni):new Uint16Array(ni),v=new THREE.Vector3();let o=0,q=0;
  for(const m of L){const g=m.geometry,p=g.attributes.position,ix=g.index;m.updateMatrix();
    for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrix);P[(o+i)*3]=v.x;P[(o+i)*3+1]=v.y;P[(o+i)*3+2]=v.z}
    if(ix)for(let i=0;i<ix.count;i++)I[q++]=o+ix.getX(i);else for(let i=0;i<p.count;i++)I[q++]=o+i;o+=p.count}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setIndex(new THREE.BufferAttribute(I,1));g.computeBoundingSphere();
  const side=L.some(m=>m.material.side===THREE.DoubleSide)?THREE.DoubleSide:L[0].material.side;
  const im=new THREE.InstancedMesh(g,shpMat(side),K.cap);im.count=0;im.frustumCulled=false;im.castShadow=true;im.visible=false;im.userData.shProxy=true;scene.add(im);shpExtra.push(im);K.sh=im;
  for(const m of L)m.userData.shCast=1}
// once a frame, after the parked cars are sorted near and far: which cars each kind's shadow mesh holds (L: by kind)
function tfParkShadowFill(L,gs){const PI=tf.pkI;if(!PI)return;
  for(const k in PI){const K=PI[k],im=K.sh;if(!im)continue;const A=L[k]||[];let sig=A.length*1e9+gs;for(const c of A){const e=c.g.matrix.elements;sig+=e[12]*13.7+e[14]*7.3}
    if(sig===K.shSig)continue;K.shSig=sig;let n=0;for(const c of A)im.setMatrixAt(n++,c.g.matrix);im.count=n;im.instanceMatrix.needsUpdate=true}}
// ---------- run over ----------
// whatever machine he is driving: going faster than TU.runKill it knocks anyone it touches flying (counted in tf.runs),
// slower than that they jump out of its way; the people round about run off either way
const tfRun={x:0,z:0,k:null};
function tfRunOver(dt){const k=mode==='walk'?null:rideOf(mode),R=k&&WK_RIDES[k];if(!R){tfRun.k=null;return}
  const o=R.o,dx=o.x-tfRun.x,dz=o.z-tfRun.z,same=tfRun.k===k;Object.assign(tfRun,{x:o.x,z:o.z,k});
  const d=Math.hypot(dx,dz);if(!same||d>5||dt<=0)return;const v=d/dt,sy=Math.sin(o.yaw),cy=Math.cos(o.yaw);
  for(const p of tf.people){if(p.dead||p.inside||p.drv||p.room)continue;
    let hit=false;for(const lz of R.c)if(Math.hypot(p.x-o.x-sy*lz,p.z-o.z-cy*lz)<R.r+0.25){hit=true;break}
    if(!hit)continue;
    if(v<TU.runKill/2.237){if(typeof gunRun==='function')gunRun(p,4);continue}
    // thrown along the way it was going and a little off to the side they were on, higher the faster it was
    const ux=dx/d,uz=dz/d,sd=Math.sign((p.x-o.x)*uz-(p.z-o.z)*ux)||1,f=Math.min(v,25);
    Object.assign(p,{dead:1e-3,sit:0,wait:0,spd:0,amp:0,flee:0,yaw:Math.atan2(o.x-p.x,o.z-p.z),
      fly:{vx:ux*f*0.9+uz*sd*f*0.25,vz:uz*f*0.9-ux*sd*f*0.25,vy:Math.min(7,1.2+f*0.3)}});if(p.vt0){p.vt=p.vt0;p.vt0=0}
    dustPuff(p.x,p.y+0.4,p.z,4,[-0.55,-1.05,-1]);tf.runs=(tf.runs||0)+1;if(typeof gunScare==='function')gunScare(p.x,p.z,p)}}
// a body in the air: falls under gravity, then slides to a stop on the ground (walls stop it)
function tfFly(p,dt){const F=p.fly,g=baseHeight(p.x,p.z)+tfLift(p.x,p.z),nx=p.x+F.vx*dt,nz=p.z+F.vz*dt;
  if(SOLIDS.some(s=>!s.foot&&Math.abs(nx-s.x)<s.hx+0.2&&Math.abs(nz-s.z)<s.hz+0.2)){F.vx*=-0.25;F.vz*=-0.25}else{p.x=nx;p.z=nz}
  F.vy-=9.8*dt;p.y+=F.vy*dt;
  if(p.y<=g){p.y=g;F.vy=Math.abs(F.vy)>2?-F.vy*0.3:0;const s=Math.hypot(F.vx,F.vz),k=s>0?Math.max(0,s-7*dt)/s:0;F.vx*=k;F.vz*=k;
    if(!F.vy&&s<0.05)p.fly=null}}
// the town's people: TU.townPop of them each time the game starts, less everyone he has killed since (they do not come
// back, so the crowd about town thins out as it falls)
function tfLeft(){return Math.max(0,Math.round(TU.townPop)-(typeof gun==='object'?gun.downs:0)+(tf.shopKills||0)-(tf.runs||0))}
// the same for the people in the shops and houses (TU.shopPop, less those shot indoors, tf.shopKills from pistol.js)
function tfShopLeft(){return Math.max(0,Math.round(TU.shopPop)-(tf.shopKills||0))}
// the count in the corner (desktop, in town): how many townsfolk are left, and how many he has shot and run down
function tfChip(dt){if(PHONE)return;tf.chipT=(tf.chipT||0)-dt;if(tf.chipT>0)return;tf.chipT=0.25;
  const shot=typeof gun==='object'?gun.downs:0,run=tf.runs||0;
  $('#tfChipVal').textContent=tfLeft();$('#tfShopVal').textContent=tfShopLeft();$('#tfChipShot').textContent=shot;$('#tfChipRun').textContent=run;$('#tfChipDead').textContent=shot+run}
