// Corley's Island: your own character (☰ Play → My character, or the [look] key on foot). The worker on foot can be
// anyone: man or woman, any age from 20 to 70, slim to heavy, soft to strong, 4 ft 10 in to 6 ft 8 in, of any ancestry,
// with eleven face shapes, a skin, eye colour, brows and hair in any colour, and clothes from a wardrobe of about 35
// MakeHuman pieces (tops, an outer layer, trousers, shoes, hats, glasses), each in its own colour.
// How it is made (tools/player, README "Player look"): one MakeHuman body (models/player/body.bin) with its shapes (each
// slider blends two of them: plyPoints), the game_engine skeleton moved with them (plySkeleton), and the clothes hung on
// the reshaped body by their MHCLO fits, the way MakeHuman does it (plyFit: each point from three body points and an
// offset), so a piece costs no shape data of its own. The body under the clothes is cut away by each piece's own list
// (dele); hair under a hat is cut at its rim. A garment that takes a colour keeps only its shading in its picture
// (linear data, brightness / mean / 2) and the colour is the material's (plyMat). The built person takes the place of
// models/worker.glb (walker.js wkMdlSetup: the same bone names, so every pose and the guns work the same).
// Saved as bhd_look (synced with the site, sync.js); a device with no look keeps the old worker (no extra loading).
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.

const PLY_URL=(window.PLY_BASE||'')+'models/player/';
// the sliders: id, label, group, range, the shapes at their low and high ends (player.json shapes), how the value shows
const PLY_SLIDERS=[
  {k:'gender',n:'Man / woman',g:'body',lo:0,hi:1,s:[null,'female'],f:v=>v<0.15?'Man':v>0.85?'Woman':'Between'},
  {k:'age',n:'Age',g:'body',lo:-1,hi:1,s:['young','old'],f:v=>Math.round(plyAgeYears(v))+''},
  {k:'weight',n:'Weight',g:'body',lo:-1,hi:1,s:['thin','heavy'],x:1.6},
  {k:'muscle',n:'Muscle',g:'body',lo:-1,hi:1,s:['soft','strong'],x:1.6},
  {k:'height',n:'Height',g:'body',lo:1.47,hi:2.03,f:v=>plyFtIn(v)},
  {k:'bust',n:'Bust',g:'body',lo:-1,hi:1,s:['bust_lo','bust_hi'],fem:1},
  {k:'african',n:'African ancestry',g:'body',lo:0,hi:1,s:[null,'african']},
  {k:'asian',n:'Asian ancestry',g:'body',lo:0,hi:1,s:[null,'asian']},
  {k:'face',n:'Face width',g:'face',lo:-1,hi:1,s:['face_narrow','face_wide']},
  {k:'shape',n:'Face shape (oval / square)',g:'face',lo:-1,hi:1,s:['face_oval','face_square']},
  {k:'jaw',n:'Jaw',g:'face',lo:-1,hi:1,s:['jaw_narrow','jaw_wide']},
  {k:'chin',n:'Chin',g:'face',lo:-1,hi:1,s:['chin_in','chin_out']},
  {k:'cheek',n:'Cheekbones',g:'face',lo:-1,hi:1,s:['cheek_lo','cheek_hi']},
  {k:'nose',n:'Nose size',g:'face',lo:-1,hi:1,s:['nose_small','nose_big']},
  {k:'noseL',n:'Nose length',g:'face',lo:-1,hi:1,s:['nose_short','nose_long']},
  {k:'eyes',n:'Eye size',g:'face',lo:-1,hi:1,s:['eyes_small','eyes_big']},
  {k:'lips',n:'Lips',g:'face',lo:-1,hi:1,s:['lips_thin','lips_full']},
  {k:'ears',n:'Ears',g:'face',lo:-1,hi:1,s:['ears_small','ears_big']},
  {k:'neck',n:'Neck',g:'face',lo:-1,hi:1,s:['neck_thin','neck_thick']}];
// the slots the creator dresses, in the order they go on
const PLY_SLOTS=[['hair','Hair'],['top','Top'],['outer','Over the top'],['bottom','Trousers'],['shoes','Shoes'],['hat','Hat'],['glasses','Glasses']];
// the colours offered for clothes and hair (any other through the colour picker)
const PLY_CLOTH=['#1d1d20','#3a3d42','#6d7378','#b9b7b0','#e6e2da','#24304a','#34507a','#7c95b5','#2f4a3a','#4a4f36','#6b6a3a','#5a3d24','#8a7660','#c9bca4','#7a3b26','#8a2a22','#5a2330','#7e6f82','#d98c05','#c6ec1c'];
const PLY_HAIRC=['#0e0c0b','#1a1410','#2a1d16','#3b2a1e','#5a4030','#6a4a2c','#8a6a4a','#a07a4e','#c9a46a','#d9b56a','#e8d3a0','#8a3a1e','#b0562a','#8f8c86','#b8b4ac','#e6e2da'];
// the old worker as a look: a man in his late thirties, weathered, short brown hair, T-shirt, jeans, boots, hi-vis vest
// and hard hat (where the creator starts)
const PLY_WORKER={v:1,sh:{gender:0,age:0.2,weight:0,muscle:0.2,height:1.78},skin:'work_m',eyes:'brown',brows:'brows_m',
  wear:{hair:{id:'short02',c:'#3b2a1e'},top:{id:'tee',c:'#6d7378'},outer:{id:'hivis'},bottom:{id:'jeans',c:'#34507a'},shoes:{id:'boots',c:'#5a3d24'},hat:{id:'hardhat',c:'#d98c05'},glasses:null}};
const ply={data:null,dp:null,bins:{},tex:{},look:null,busy:null,gen:0,on:false,cam:{yaw:0,pitch:0.1,d:3.2,face:0,drag:null},panel:null,tab:'body'};
function plyFtIn(m){const i=Math.round(m/0.0254);return Math.floor(i/12)+' ft '+(i%12)+' in'}
// the age slider: -1 about 20, 0 about 35, 1 about 70 (the shapes 'young' and 'old' are MakeHuman's 21 and 68)
function plyAgeYears(v){return v<0?35+v*14:35+v*33}
function plySaved(){try{const s=localStorage.getItem('bhd_look');if(!s)return null;const o=JSON.parse(s);return o&&o.v===1?o:null}catch(e){return null}}
function plySave(look){try{localStorage.setItem('bhd_look',JSON.stringify(look))}catch(e){}}
function plyData(){return ply.dp||(ply.dp=fetch(PLY_URL+'player.json').then(r=>{if(!r.ok)throw new Error('player.json '+r.status);return r.json()}).then(d=>{ply.data=d;return d}))}
// a .bin's arrays by name (player.json's [offset, dtype, shape])
const PLY_T={uint8:Uint8Array,int8:Int8Array,uint16:Uint16Array,uint32:Uint32Array,int32:Int32Array,float32:Float32Array};
function plyBin(name,idx){return ply.bins[name]||(ply.bins[name]=fetch(PLY_URL+name+'.bin').then(r=>{if(!r.ok)throw new Error(name+' '+r.status);return r.arrayBuffer()}).then(buf=>{
  const o={};for(const k in idx){const [off,dt,sh]=idx[k];o[k]=new PLY_T[dt](buf,off,sh.reduce((a,b)=>a*b,1))}return o}))}
function plyTex(path,lin){const key=path+(lin?':l':'');if(ply.tex[key])return ply.tex[key];
  return ply.tex[key]=new Promise(ok=>new THREE.TextureLoader().load(PLY_URL+path,t=>{t.colorSpace=lin?THREE.NoColorSpace:THREE.SRGBColorSpace;t.anisotropy=4;ok(t)},undefined,()=>ok(null)))}
function plyPiece(id){return ply.data.pieces[id]}
// the shape weights a look asks for: { shape id: weight }
function plyWeights(sh){const w={},add=(k,v)=>{if(k&&v)w[k]=(w[k]||0)+v},g=Math.max(0,Math.min(1,sh.gender||0));
  for(const S of PLY_SLIDERS){if(!S.s)continue;let v=sh[S.k]||0;if(!v)continue;v*=v>0?(S.x||1):(S.x||1);
    if(S.fem)v*=g;if(v<0)add(S.s[0],-v);else add(S.s[1],v)}
  return w}
// the body's points (base mesh space, z up, metres) and the skeleton's joints with the shapes blended in
function plyPoints(B,D,w){const P=Float32Array.from(B.base),J=D.rest.map(r=>[r[0][3],r[1][3],r[2][3]]);
  for(const k in w){const S=D.shapes[k];if(!S)continue;const ix=B['s_'+k+'_i'],dd=B['s_'+k+'_d'],f=w[k]*S.scale;
    for(let i=0;i<ix.length;i++){const p=ix[i]*3;P[p]+=dd[i*3]*f;P[p+1]+=dd[i*3+1]*f;P[p+2]+=dd[i*3+2]*f}
    for(let j=0;j<J.length;j++){const d=S.joints[j];J[j][0]+=d[0]*w[k];J[j][1]+=d[1]*w[k];J[j][2]+=d[2]*w[k]}}
  return {P,J}}
// a piece's points hung on the body as MPFB's fit_clothes_to_human does: three body points' weighted sum and the offset,
// scaled by the body's measures between the MHCLO's reference points
function plyFit(pc,A,P){const n=A.ref.length/3,out=new Float32Array(n*3),sc=pc.scale,size=(s,ax)=>s?Math.abs(P[s[0]*3+ax]-P[s[1]*3+ax])/s[2]:0.1;
  const xs=size(sc[0],0),ys=size(sc[1],2),zs=size(sc[2],1);
  for(let i=0;i<n;i++){const a=A.ref[i*3]*3,b=A.ref[i*3+1]*3,c=A.ref[i*3+2]*3,u=A.rw[i*3],v=A.rw[i*3+1],t=A.rw[i*3+2];
    out[i*3]=u*P[a]+v*P[b]+t*P[c]+A.off[i*3]*xs;out[i*3+1]=u*P[a+1]+v*P[b+1]+t*P[c+1]+A.off[i*3+1]*zs;out[i*3+2]=u*P[a+2]+v*P[b+2]+t*P[c+2]+A.off[i*3+2]*ys}
  return out}
// smooth normals per point (not per corner, so UV seams don't show)
function plyNormals(X,pt,tri){const n=X.length/3,N=new Float32Array(n*3);
  for(let i=0;i<tri.length;i+=3){const a=pt[tri[i]]*3,b=pt[tri[i+1]]*3,c=pt[tri[i+2]]*3;
    const ux=X[b]-X[a],uy=X[b+1]-X[a+1],uz=X[b+2]-X[a+2],vx=X[c]-X[a],vy=X[c+1]-X[a+1],vz=X[c+2]-X[a+2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;for(const p of [a,b,c]){N[p]+=nx;N[p+1]+=ny;N[p+2]+=nz}}
  for(let i=0;i<n;i++){const l=Math.hypot(N[i*3],N[i*3+1],N[i*3+2])||1;N[i*3]/=l;N[i*3+1]/=l;N[i*3+2]/=l}return N}
// a mesh from points in base mesh space: corners (pt, uv), triangles (minus those cut), skin weights per point; X to
// the game's frame (y up, the person facing +z), scaled and stood on the ground
function plyGeo(A,X,N,keepTri,bi,bw,T){const nc=A.pt.length,pos=new Float32Array(nc*3),nor=new Float32Array(nc*3),uv=new Float32Array(nc*2),si=new Uint16Array(nc*4),sw=new Float32Array(nc*4);
  for(let i=0;i<nc;i++){const p=A.pt[i]*3;pos[i*3]=X[p]*T.s;pos[i*3+1]=(X[p+2]-T.z0)*T.s;pos[i*3+2]=-X[p+1]*T.s;
    nor[i*3]=N[p];nor[i*3+1]=N[p+2];nor[i*3+2]=-N[p+1];uv[i*2]=A.uv[i*2]/65535;uv[i*2+1]=A.uv[i*2+1]/65535;
    const q=A.pt[i]*4;for(let k=0;k<4;k++){si[i*4+k]=bi?bi[q+k]:T.bone;sw[i*4+k]=bi?bw[q+k]/255:(k?0:1)}}
  let idx=A.tri;if(keepTri){const L=[];for(let t=0;t<A.tri.length/3;t++)if(keepTri(t))L.push(A.tri[t*3],A.tri[t*3+1],A.tri[t*3+2]);idx=L}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(si,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4));
  g.setIndex(nc>65535?new THREE.Uint32BufferAttribute(idx,1):new THREE.Uint16BufferAttribute(idx,1));g.computeBoundingSphere();return g}
// a material: the skin and eyes named as wkRig expects ('body', 'high-poly'); a piece that takes a colour has its
// shading alone in its picture (linear) and the colour doubled in the material
function plyMat(name,map,o){o=o||{};const m=new THREE.MeshStandardMaterial({name,map:map||null,roughness:o.rough??0.85,metalness:0});
  if(o.tint){m.color.set(o.tint);if(o.lin&&map)m.color.multiplyScalar(2)}
  if(o.alpha){m.alphaTest=o.alphaTest||0.5;m.side=THREE.DoubleSide}
  if(o.side)m.side=o.side;
  // layers that lie close: the inner ones a little further back in depth, so the outer one wins where they meet
  if(o.depth){m.polygonOffset=true;m.polygonOffsetFactor=o.depth;m.polygonOffsetUnits=o.depth*2}return m}
// how far back in depth each layer is drawn (plyMat depth): the skin under everything, shoes under the trousers' hems,
// trousers under the top, the top under the outer layer
const PLY_DEPTH={body:4,shoes:3,bottom:2,top:1};
// the skeleton in the game's frame: each joint's rest frame (base mesh space) turned to y up, at its moved place
function plySkeleton(D,J,T){const C=new THREE.Matrix4().set(1,0,0,0, 0,0,1,0, 0,-1,0,0, 0,0,0,1),W=[],bones=[];
  for(let i=0;i<D.bones.length;i++){const r=D.rest[i],M=new THREE.Matrix4().set(r[0][0],r[0][1],r[0][2],0, r[1][0],r[1][1],r[1][2],0, r[2][0],r[2][1],r[2][2],0, 0,0,0,1);
    M.premultiply(C);M.setPosition(J[i][0]*T.s,(J[i][2]-T.z0)*T.s,-J[i][1]*T.s);W.push(M)}
  const inv=new THREE.Matrix4();
  for(let i=0;i<D.bones.length;i++){const b=new THREE.Bone();b.name=D.bones[i];const p=D.parents[i],L=W[i].clone();
    if(p>=0)L.premultiply(inv.copy(W[p]).invert());L.decompose(b.position,b.quaternion,b.scale);bones.push(b);if(p>=0)bones[p].add(b)}
  return {bones,inv:W.map(m=>m.clone().invert()),roots:bones.filter((b,i)=>D.parents[i]<0)}}
// what a look wears, piece by piece: [{pid, slot, c}]
function plyWorn(look){const L=[],W=look.wear||{};let legs=false;
  for(const [s] of PLY_SLOTS){const w=W[s];if(!w||!w.id)continue;const pid=(s==='hair'?'hair_':'c_')+w.id;const pc=ply.data.pieces[pid];if(!pc)continue;
    if(pc.legs)legs=true;L.push({pid,slot:s,c:w.c||pc.tint})}
  return legs?L.filter(x=>x.slot!=='bottom'):L}
// builds the person a look describes: a Group of skinned meshes on one skeleton, standing on y 0 facing +z
async function plyBuild(look){const D=await plyData();const B=await plyBin('body',D.body.bin);
  const worn=plyWorn(look),need=new Set(['eyes','lashes',look.brows==='brows_f'?'brows_f':'brows_m',...worn.map(x=>x.pid)]);
  if(worn.some(x=>x.pid==='c_hivis'))need.add('c_tee');
  const A={};await Promise.all([...need].map(async p=>{A[p]=await plyBin(p,D.pieces[p].bin)}));
  const sh=look.sh||{},{P,J}=plyPoints(B,D,plyWeights(sh));
  // stood on the ground and sized to the height asked for (the body's own points, not the helpers)
  let z0=1e9,z1=-1e9;for(let i=0;i<13380;i++){const z=P[i*3+2];if(z<z0)z0=z;if(z>z1)z1=z}
  const T={s:(sh.height||1.78)/(z1-z0),z0,bone:D.bones.indexOf('head')};
  const SK=plySkeleton(D,J,T),g=new THREE.Group();g.name='player';for(const r of SK.roots)g.add(r);
  const skel=new THREE.Skeleton(SK.bones,SK.inv),I=new THREE.Matrix4();
  const add=(geo,mat,name,order)=>{const m=new THREE.SkinnedMesh(geo,mat);m.name=name;m.bind(skel,I);if(order)m.renderOrder=order;g.add(m);return m};
  // the pictures, all at once
  const skin=D.skins.find(s=>s.id===look.skin)||D.skins[0],eye=D.eyes.find(e=>e.id===look.eyes)||D.eyes[0];
  const texP={skin:plyTex(skin.map),eye:plyTex(eye.map)};for(const p of need){const pc=D.pieces[p];if(pc.map&&p!=='eyes')texP[p]=plyTex(pc.map,pc.lin)}
  const tx={};await Promise.all(Object.entries(texP).map(async([k,v])=>{tx[k]=await v}));
  // the fitted points of every piece
  const F={};for(const p of need)if(A[p].ref)F[p]=plyFit(D.pieces[p],A[p],P);
  // the body, less what the clothes hide
  const hid=new Uint8Array(B.base.length/3);for(const w of worn){const d=A[w.pid].dele;if(d)for(let i=0;i<d.length;i++)hid[d[i]]=1}
  const bodyN=plyNormals(P,B.pt,B.tri);
  add(plyGeo(B,P,bodyN,t=>!(hid[B.pt[B.tri[t*3]]]||hid[B.pt[B.tri[t*3+1]]]||hid[B.pt[B.tri[t*3+2]]]),B.bi,B.bw,T),plyMat('body',tx.skin,{rough:0.62,depth:PLY_DEPTH.body}),'body');
  add(plyGeo(A.eyes,F.eyes,plyNormals(F.eyes,A.eyes.pt,A.eyes.tri),null,A.eyes.bi,A.eyes.bw,T),plyMat('high-poly',tx.eye,{rough:0.1,alpha:1,alphaTest:0.5,side:THREE.FrontSide}),'eyes');
  const hairC=(look.wear&&look.wear.hair&&look.wear.hair.c)||'#3b2a1e',bp=need.has('brows_f')?'brows_f':'brows_m';
  add(plyGeo(A[bp],F[bp],plyNormals(F[bp],A[bp].pt,A[bp].tri),null,A[bp].bi,A[bp].bw,T),plyMat('brows',tx[bp],{tint:plyDarker(hairC),lin:true,alpha:1,alphaTest:0.35}),'brows',2);
  add(plyGeo(A.lashes,F.lashes,plyNormals(F.lashes,A.lashes.pt,A.lashes.tri),null,A.lashes.bi,A.lashes.bw,T),plyMat('lashes',tx.lashes,{alpha:1,alphaTest:0.35}),'lashes',2);
  // a hat's rim: hair above it is cut
  const hat=worn.find(w=>w.slot==='hat');let rim=null;
  if(hat){if(hat.pid==='c_hardhat')rim=D.pieces.c_hardhat.rim+plyHeadTop(P)-D.pieces.c_hardhat.hc[2];
    else{const X=F[hat.pid],zs=[];for(let i=2;i<X.length;i+=3)zs.push(X[i]);zs.sort((a,b)=>a-b);rim=zs[Math.floor(zs.length*0.12)]}}
  // the top's hem round the body (its points near the middle, not the sleeves) and the trousers' hems
  const cuts={};for(const w of worn){if(w.slot!=='top'&&w.slot!=='bottom')continue;const X=F[w.pid];if(!X)continue;let lo=1e9;
    for(let i=0;i<X.length;i+=3)if(w.slot==='bottom'||Math.abs(X[i])<0.17)lo=Math.min(lo,X[i+2]);
    if(w.slot==='top'&&D.pieces[w.pid].legs)continue;cuts[w.slot]=lo}
  const ow=worn.find(w=>w.slot==='outer'&&A[w.pid].ref),near=ow?plyNear(P):null,cover=ow?plyCover(F[ow.pid],B,P,near):null;
  for(const w of worn){let m;const pc=D.pieces[w.pid],a=A[w.pid];
    if(w.pid==='c_hardhat'){m=add(plyHardHat(pc,a,P,T),plyMat('hat',null,{tint:w.c||pc.tint,rough:0.3}),'hat');continue}
    if(w.pid==='c_hivis'){const X=F.c_tee,N=plyNormals(X,A.c_tee.pt,A.c_tee.tri),top=worn.find(x=>x.slot==='top'),out=0.012+((top&&D.pieces[top.pid].thick)||0.005);
      const Y=new Float32Array(X.length);for(let i=0;i<X.length;i++)Y[i]=X[i]+N[i]*out;
      const v={pt:a.pt,uv:a.uv,tri:a.tri};add(plyGeo(v,Y,N,null,A.c_tee.bi,A.c_tee.bw,T),plyMat('vest',tx[w.pid],{alpha:1,alphaTest:0.5}),'vest',1);continue}
    const X=F[w.pid],N=plyNormals(X,a.pt,a.tri);
    // what lies under another piece is cut where it would show through: hair above a hat's rim, trousers above the
    // top's hem (the waistband), boots' shafts inside the trouser legs
    // a top under an outer layer: what the outer layer covers goes (its body points, plyCover)
    if(w.slot==='top'&&cover){const nb=new Int32Array(X.length/3);for(let i=0;i<nb.length;i++)nb[i]=near(X[i*3],X[i*3+1],X[i*3+2]);
      const keep2=t=>{for(let k=0;k<3;k++){const j=nb[a.pt[a.tri[t*3+k]]];if(j<0||!cover[j])return true}return false};
      add(plyGeo(a,X,N,keep2,a.bi,a.bw,T),plyMat(w.pid,tx[w.pid],{tint:pc.lin?w.c:null,lin:pc.lin,depth:PLY_DEPTH.top}),w.pid);continue}
    const cut=w.slot==='hair'?rim:w.slot==='bottom'&&cuts.top!=null?cuts.top+0.035:w.slot==='shoes'&&cuts.bottom!=null?cuts.bottom+0.05:null;
    const keep=cut!=null?(t=>{for(let k=0;k<3;k++)if(X[a.pt[a.tri[t*3+k]]*3+2]<cut)return true;return false}):null;
    const mat=plyMat(w.slot==='hair'?'hair':w.pid,tx[w.pid],{tint:pc.lin?w.c:null,lin:pc.lin,alpha:pc.alpha,alphaTest:w.slot==='hair'?0.5:0.4,rough:w.slot==='hair'?0.7:0.85,depth:PLY_DEPTH[w.slot]});
    // the outer layers drawn after the inner ones where they meet
    add(plyGeo(a,X,N,keep,a.bi,a.bw,T),mat,w.pid,w.slot==='hair'?3:pc.z>50?1:0)}
  g.userData.look=JSON.parse(JSON.stringify(look));g.userData.height=sh.height||1.78;return g}
// the body points a piece lies over: each of its points' nearest body point (a 4 cm grid), and once more round them
// along the body's triangles. A piece under it whose points' nearest body points are all covered is hidden there
function plyNear(P){const G=new Map(),k=(x,y,z)=>(Math.floor(x/0.04)+512)*1048576+(Math.floor(y/0.04)+512)*1024+(Math.floor(z/0.04)+512);
  for(let i=0;i<13380;i++){const h=k(P[i*3],P[i*3+1],P[i*3+2]);let L=G.get(h);if(!L)G.set(h,L=[]);L.push(i)}
  return (x,y,z)=>{let best=-1,bd=1e9;const cx=Math.floor(x/0.04),cy=Math.floor(y/0.04),cz=Math.floor(z/0.04);
    for(let r=1;r<=3&&best<0;r++)for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++)for(let c=-r;c<=r;c++){const L=G.get((cx+a+512)*1048576+(cy+b+512)*1024+(cz+c+512));if(!L)continue;
      for(const i of L){const d=(P[i*3]-x)**2+(P[i*3+1]-y)**2+(P[i*3+2]-z)**2;if(d<bd){bd=d;best=i}}}
    return best}}
function plyCover(X,B,P,near){const n=P.length/3,c=new Uint8Array(n);for(let i=0;i<X.length;i+=3){const j=near(X[i],X[i+1],X[i+2]);if(j>=0)c[j]=1}
  const T=B.tri,pt=B.pt;let c2=c;for(let r=0;r<2;r++){const c3=c2.slice();for(let t=0;t<T.length;t+=3){const x=pt[T[t]],y=pt[T[t+1]],z=pt[T[t+2]];if(c2[x]+c2[y]+c2[z]>=1)c3[x]=c3[y]=c3[z]=1}c2=c3}return c2}
function plyHeadTop(P){let z=-1e9;for(let i=0;i<13380;i++)if(P[i*3+2]>z)z=P[i*3+2];return z}
function plyDarker(h){const c=new THREE.Color(h);c.multiplyScalar(0.8);return '#'+c.getHexString()}
// the hard hat, made round the head at the base (pack_player.py): moved and sized with the head as it is now
function plyHardHat(pc,a,P,T){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z1=-1e9;
  // the head's box from the points above the jaw's level near the top (the head bone's points)
  const top=plyHeadTop(P);for(let i=0;i<13380;i++){const z=P[i*3+2];if(z<top-0.24)continue;const x=P[i*3],y=P[i*3+1];if(Math.abs(x)>0.13)continue;
    if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z>z1)z1=z}
  const hx=(x1-x0)/2,hy=(y1-y0)/2,cx=(x0+x1)/2,cy=(y0+y1)/2,kx=hx/pc.hx,ky=hy/pc.hy,k=(kx+ky)/2;
  const n=a.pos.length/3,X=new Float32Array(n*3);
  for(let i=0;i<n;i++){X[i*3]=cx+(a.pos[i*3]-pc.hc[0])*kx;X[i*3+1]=cy+(a.pos[i*3+1]-pc.hc[1])*ky;X[i*3+2]=z1+(a.pos[i*3+2]-pc.hc[2])*k}
  const pt=new Uint32Array(n);for(let i=0;i<n;i++)pt[i]=i;const uv=new Uint16Array(n*2);
  return plyGeo({pt,uv,tri:a.tri},X,plyNormals(X,pt,a.tri),null,null,null,T)}
// ---------- putting him in the game (walker.js) ----------
// at start: a saved look is built in place of the worker's file; false when there is none (walker.js loads its own)
function plyStart(){const L=plySaved();if(!L)return false;
  plyBuild(L).then(g=>{wkMdl.loading=false;wkMdlSetup(g)},e=>{console.warn('look',e);wkMdl.loading=false;ply.failed=true;wkMdlLoad()});return true}
// a new look in play: built, its shaders and pictures readied (gpuWarm, main.js), then it takes the old one's place
function plyBusy(on){ply.busy=on;const e=ply.panel&&ply.panel.querySelector('#plyBusy');if(e)e.textContent=on?'Building…':''}
function plyApply(look){const gen=++ply.gen;ply.look=look;plyBusy(true);
  return plyBuild(look).then(async g=>{if(gen!==ply.gen)return plyDispose(g);
    try{if(typeof gpuWarm==='function'){walker.add(g);g.visible=false;await gpuWarm(g,true);walker.remove(g);g.visible=true}}catch(e){}
    if(gen!==ply.gen)return plyDispose(g);plySwap(g);plyBusy(false)},e=>{console.warn('look',e);if(gen===ply.gen)plyBusy(false)})}
function plySwap(g){const old=wkMdl.g;if(old){walker.remove(old);if(old.name==='player')plyDispose(old)}
  if(typeof gun==='object'){gun.headOff=null;gun.vmBody=null}wkMdlSetup(g)}
function plyDispose(g){g.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of [].concat(o.material))m.dispose()}})}
// back to the plain worker (the file): Reset in the creator
function plyPlain(){try{localStorage.removeItem('bhd_look')}catch(e){}ply.gen++;const old=wkMdl.g;if(old&&old.name==='player'){walker.remove(old);plyDispose(old);wkMdl.g=null;wkMdl.j=null}wkMdlLoad()}
// the eye's height on foot (main.js's first-person camera): the worker's 1.78 m, or yours
function plyEye(){const g=wkMdl.g;return g&&g.userData.height?g.userData.height*(WK_H/1.78):WK_H}

// ---------- the creator (☰ Play → My character, or [look]) ----------
// The game holds you still, the screen clears to a panel on the right and the camera circles round you (drag to turn
// him, the wheel to come closer); every change is built and shown at once (plyApply, a quarter second after the last).
// Done keeps it (bhd_look); Cancel puts back what you had.
const PLY_AGE=['young','middle-aged','older'];
// a skin's counterpart for the other sex (the same tone and age) when Man / woman crosses the middle
function plySkinFor(id,g){const D=ply.data,s=D.skins.find(x=>x.id===id);if(!s||(s.g===1)===(g<0.5))return id;
  const want=g<0.5?1:0,c=D.skins.filter(x=>x.g===want);
  return (c.find(x=>x.tone===s.tone&&x.age===(s.age??1))||c.find(x=>x.tone===s.tone)||c[0]||s).id}
function plySkinName(s){return s.name+(s.age==null?'':', '+PLY_AGE[s.age]||'')+(s.g===1?' (man)':s.g===0?' (woman)':'')}
function plyCopy(o){return JSON.parse(JSON.stringify(o))}
function plySet(on){on=!!on;if(on===ply.on)return;
  if(on){if(mode!=='walk'){toast(say('lookWalk'),'warn',3500);return}if(edOn||vrOn()||(typeof photoOn!=='undefined'&&photoOn))return;
    plyData().then(()=>{ply.on=true;ply.orig=plySaved();ply.edit=plyCopy(ply.orig||PLY_WORKER);ply.cam.yaw=0;ply.cam.d=2.9;ply.cam.face=0;
      if(typeof clearKeys==='function')clearKeys();if(document.pointerLockElement)document.exitPointerLock();
      $('#menu').hidden=true;document.body.classList.add('plyon');plyPanel().hidden=false;plyShow();toast(say('lookOn'),'tip',4200)},
      e=>{console.warn('look',e);toast(say('lookFail'),'warn',4000)})}
  else{ply.on=false;document.body.classList.remove('plyon');if(ply.panel)ply.panel.hidden=true;firstCam=true;clearTimeout(ply.t)}}
// Done: kept (and synced); Cancel: back to what it was
function plyDone(){const L=plyCopy(ply.edit);plySave(L);clearTimeout(ply.t);
  if(!wkMdl.g||wkMdl.g.name!=='player'||JSON.stringify(wkMdl.g.userData.look)!==JSON.stringify(L))plyApply(L);
  plySet(false);toast(say('lookSaved'),'good',2600)}
function plyCancel(){clearTimeout(ply.t);const o=ply.orig,cur=wkMdl.g&&wkMdl.g.userData.look;
  if(!o){if(wkMdl.g&&wkMdl.g.name==='player')plyPlain()}else if(JSON.stringify(cur)!==JSON.stringify(o))plyApply(o);plySet(false)}
// a change: shown a quarter second after the last one (a slider dragged builds once it rests)
function plyChange(){plyShow();clearTimeout(ply.t);ply.t=setTimeout(()=>plyApply(plyCopy(ply.edit)),250)}
// a random person (Surprise me): a man or a woman, any age and build, a skin, hair and clothes that go with them
function plyRandom(){const D=ply.data,r=Math.random,pick=a=>a[Math.floor(r()*a.length)],g=r()<0.5?0:1,sx=(lo,hi)=>lo+(hi-lo)*r();
  const fits=p=>p.g==null||p.g===(g?0:1),of=s=>Object.values(D.pieces).filter(p=>p.slot===s&&fits(p)&&p.id!=='hivis'&&p.id!=='hardhat');
  const sh={gender:g,age:sx(-1,1)*0.9,weight:sx(-0.7,0.9),muscle:sx(-0.6,0.8),height:g?sx(1.55,1.78):sx(1.66,1.93)};
  if(g)sh.bust=sx(-0.6,0.8);const anc=r();if(anc<0.22)sh.african=sx(0.6,1);else if(anc<0.4)sh.asian=sx(0.6,1);
  for(const s of PLY_SLIDERS)if(s.g==='face')sh[s.k]=Math.round(sx(-0.6,0.6)*20)/20;
  const tone=sh.african?3:sh.asian?2:pick([1,1,2]),ag=sh.age<-0.3?0:sh.age<0.4?1:2;
  const sk=D.skins.filter(s=>s.g===(g?0:1)&&s.tone===tone&&s.id.length===6);
  const skin=(sk.find(s=>s.age===ag)||sk[0]||pick(D.skins)).id,hc=sh.age>0.75&&r()<0.6?pick(['#8f8c86','#b8b4ac']):pick(sh.african||sh.asian?PLY_HAIRC.slice(0,3):PLY_HAIRC.slice(0,13));
  const cl=()=>pick(PLY_CLOTH.slice(0,18)),wear={hair:{id:pick(of('hair')).id,c:hc},top:{id:pick(of('top').filter(p=>!p.legs)).id,c:cl()},
    bottom:{id:pick(of('bottom')).id,c:pick(['#24304a','#34507a','#1d1d20','#3a3d42','#5a3d24','#6b6a3a','#4a4f36','#8a7660'])},shoes:{id:pick(of('shoes')).id,c:pick(['#1d1d20','#3a2a1e','#5a3d24','#8a7660','#4a4f36'])}};
  if(r()<0.35)wear.outer={id:pick(of('outer')).id,c:cl()};if(r()<0.3)wear.hat={id:pick(of('hat')).id,c:cl()};if(r()<0.2)wear.glasses={id:pick(of('glasses')).id};
  ply.edit={v:1,sh,skin,eyes:pick(D.eyes).id,brows:g?'brows_f':'brows_m',wear};plyChange()}
function plyPanel(){if(ply.panel)return ply.panel;const b=document.createElement('div');b.id='lookPanel';b.hidden=true;
  b.innerHTML='<div class="plyHead"><span class="plyT">My character</span><span id="plyBusy"></span></div>'+
    '<div class="plyTabs"><button data-t="body">Body</button><button data-t="face">Face</button><button data-t="hair">Skin and hair</button><button data-t="clothes">Clothes</button></div>'+
    '<div id="plyBody"></div><div class="plyFoot"><button id="plyRand">Surprise me</button><button id="plyWorker">The worker</button><button id="plyCancel">Cancel</button><button id="plyDone" class="plyMain">Done</button></div>';
  // (the panel brings its own style rules, as the photo bar does, so the screen's style sheet and its editor stay as they are)
  const st=document.createElement('style');st.textContent=
    'body.plyon>*:not(#view):not(#lookPanel):not(#notices){display:none!important}'+
    '#lookPanel{position:fixed;right:14px;top:14px;bottom:14px;width:380px;max-width:calc(100vw - 28px);z-index:60;display:flex;flex-direction:column;background:rgba(18,20,22,0.88);border:1px solid rgba(255,255,255,0.18);border-radius:var(--r);font:600 var(--t2)/1.25 var(--f-body);color:#eee}'+
    '#lookPanel[hidden]{display:none}.plyHead{display:flex;justify-content:space-between;align-items:center;padding:12px 14px 6px}.plyT{font-size:1.15em}#plyBusy{opacity:0.7;font-weight:500}'+
    '.plyTabs{display:flex;gap:4px;padding:4px 10px 8px;border-bottom:1px solid rgba(255,255,255,0.14)}.plyTabs button,.plyFoot button,.plyOpt{height:34px;padding:0 10px;border:1px solid rgba(255,255,255,0.22);background:transparent;color:inherit;border-radius:var(--r);font:inherit;cursor:pointer}'+
    '.plyTabs button.on,.plyOpt.on{background:rgba(255,255,255,0.16);border-color:rgba(255,255,255,0.6)}#plyBody{flex:1;overflow-y:auto;padding:10px 14px}'+
    '.plyRow{margin:0 0 12px}.plyRow>.plyL{display:flex;justify-content:space-between;margin-bottom:4px}.plyRow>.plyL span:last-child{opacity:0.75;font-weight:500;font-variant-numeric:tabular-nums}'+
    '.plyRow input[type=range]{width:100%}.plyOpts{display:flex;flex-wrap:wrap;gap:5px}.plyOpt{height:auto;min-height:32px;padding:5px 9px;font-weight:500}'+
    '.plySw{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px;align-items:center}.plySw button{width:26px;height:26px;border:1px solid rgba(255,255,255,0.3);border-radius:4px;padding:0;cursor:pointer}.plySw button.on{outline:2px solid #fff;outline-offset:1px}'+
    '.plySw input[type=color]{width:34px;height:28px;border:0;background:none;padding:0;cursor:pointer}.plyH{margin:14px 0 6px;font-size:1.05em;border-top:1px solid rgba(255,255,255,0.12);padding-top:10px}.plyH:first-child{border:0;margin-top:0;padding-top:0}'+
    '.plyFoot{display:flex;gap:6px;flex-wrap:wrap;padding:10px 14px;border-top:1px solid rgba(255,255,255,0.14)}.plyFoot .plyMain{margin-left:auto;background:rgba(255,255,255,0.14)}'+
    '@media (max-width:700px){#lookPanel{top:auto;height:52vh;left:8px;right:8px;bottom:8px;width:auto}}';
  document.head.appendChild(st);document.body.appendChild(b);ply.panel=b;
  b.querySelectorAll('.plyTabs button').forEach(x=>x.onclick=()=>{ply.tab=x.dataset.t;ply.cam.face=ply.tab==='face'||ply.tab==='hair'?1:0;plyShow(true)});
  b.querySelector('#plyRand').onclick=plyRandom;b.querySelector('#plyWorker').onclick=()=>{ply.edit=plyCopy(PLY_WORKER);plyChange()};
  b.querySelector('#plyCancel').onclick=plyCancel;b.querySelector('#plyDone').onclick=plyDone;
  // the panel's own keys and wheel stay its own
  b.addEventListener('wheel',e=>e.stopPropagation(),{passive:true});return b}
// the panel's contents for the tab open (all made again on a change of tab; a slider being dragged is left alone)
function plyShow(full){const b=plyPanel(),L=ply.edit,D=ply.data,body=b.querySelector('#plyBody');
  b.querySelectorAll('.plyTabs button').forEach(x=>x.classList.toggle('on',x.dataset.t===ply.tab));
  b.querySelector('#plyBusy').textContent=ply.busy?'Building…':'';
  if(!full&&body.dataset.tab===ply.tab&&body.contains(document.activeElement)&&document.activeElement.type==='range'){plyLabels();return}
  body.dataset.tab=ply.tab;const h=[];const sh=L.sh||(L.sh={});
  const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
  const opt=(attr,val,name,on)=>`<button class="plyOpt${on?' on':''}" ${attr}="${esc(val)}">${esc(name)}</button>`;
  const sw=(path,cur,list)=>`<div class="plySw" data-sw="${path}">`+list.map(c=>`<button style="background:${c}" data-c="${c}"${c.toLowerCase()===(cur||'').toLowerCase()?' class="on"':''} title="${c}"></button>`).join('')+`<input type="color" value="${esc(cur||'#888888')}" title="Any colour"></div>`;
  if(ply.tab==='body'||ply.tab==='face')for(const s of PLY_SLIDERS){if(s.g!==ply.tab||(s.fem&&(sh.gender||0)<0.3))continue;const v=sh[s.k]??(s.k==='height'?1.78:0);
    h.push(`<div class="plyRow"><div class="plyL"><span>${s.n}</span><span data-v="${s.k}"></span></div><input type="range" data-k="${s.k}" min="${s.lo}" max="${s.hi}" step="${s.k==='height'?0.0127:0.02}" value="${v}"></div>`)}
  if(ply.tab==='hair'){const g=sh.gender||0;
    h.push('<div class="plyH">Skin</div><div class="plyOpts">'+D.skins.slice().sort((a,b)=>((b.g===(g<0.5?1:0))-(a.g===(g<0.5?1:0)))).map(s=>opt('data-skin',s.id,plySkinName(s),s.id===L.skin)).join('')+'</div>');
    h.push('<div class="plyH">Eyes</div><div class="plyOpts">'+D.eyes.map(e=>opt('data-eyes',e.id,{brownlight:'Light brown',lightblue:'Light blue',bluegreen:'Blue-green',grey:'Grey'}[e.id]||e.id[0].toUpperCase()+e.id.slice(1),e.id===L.eyes)).join('')+'</div>');
    h.push('<div class="plyH">Eyebrows</div><div class="plyOpts">'+['brows_m','brows_f'].map(id=>opt('data-brows',id,D.pieces[id].name,id===L.brows)).join('')+'</div>');
    const w=(L.wear||{}).hair;h.push('<div class="plyH">Hair</div><div class="plyOpts">'+opt('data-wear','hair:','None',!w||!w.id)+
      Object.values(D.pieces).filter(p=>p.slot==='hair').map(p=>opt('data-wear','hair:'+p.id,p.name,w&&w.id===p.id)).join('')+'</div>'+sw('hair',w&&w.c||'#3b2a1e',PLY_HAIRC))}
  if(ply.tab==='clothes')for(const [s,n] of PLY_SLOTS){if(s==='hair')continue;const w=(L.wear||{})[s],legs=s==='bottom'&&L.wear&&L.wear.top&&D.pieces['c_'+L.wear.top.id]&&D.pieces['c_'+L.wear.top.id].legs;
    h.push(`<div class="plyH">${n}</div>`+(legs?'<div style="opacity:0.7;font-weight:500">Coveralls take their place</div>':'<div class="plyOpts">'+(s==='top'?'':opt('data-wear',s+':','None',!w||!w.id))+
      Object.values(D.pieces).filter(p=>p.slot===s).map(p=>opt('data-wear',s+':'+p.id,p.name,w&&w.id===p.id)).join('')+'</div>'));
    const pc=w&&w.id&&D.pieces['c_'+w.id];if(pc&&pc.tint&&!legs)h.push(sw(s,w.c||pc.tint,PLY_CLOTH))}
  body.innerHTML=h.join('');plyLabels();
  body.querySelectorAll('input[type=range]').forEach(x=>x.oninput=()=>{const k=x.dataset.k,v=+x.value,was=sh[k];sh[k]=v;
    if(k==='gender'&&((was||0)<0.5)!==(v<0.5)){L.skin=plySkinFor(L.skin,v);L.brows=v<0.5?'brows_m':'brows_f'}plyChange()});
  body.querySelectorAll('[data-skin]').forEach(x=>x.onclick=()=>{L.skin=x.dataset.skin;plyChange();plyShow(true)});
  body.querySelectorAll('[data-eyes]').forEach(x=>x.onclick=()=>{L.eyes=x.dataset.eyes;plyChange();plyShow(true)});
  body.querySelectorAll('[data-brows]').forEach(x=>x.onclick=()=>{L.brows=x.dataset.brows;plyChange();plyShow(true)});
  body.querySelectorAll('[data-wear]').forEach(x=>x.onclick=()=>{const [s,id]=x.dataset.wear.split(':'),W=L.wear||(L.wear={});
    if(!id)W[s]=null;else{const pc=D.pieces[(s==='hair'?'hair_':'c_')+id],keep=W[s]&&W[s].c;W[s]={id};if(pc.tint)W[s].c=s==='hair'?keep||pc.tint:pc.tint}
    plyChange();plyShow(true)});
  body.querySelectorAll('[data-sw]').forEach(x=>{const s=x.dataset.sw,set=c=>{const W=L.wear||(L.wear={});if(W[s]){W[s].c=c;plyChange();plyShow(true)}};
    x.querySelectorAll('button').forEach(y=>y.onclick=()=>set(y.dataset.c));x.querySelector('input').onchange=e=>set(e.target.value)})}
// the values shown beside the sliders
function plyLabels(){const sh=ply.edit.sh||{};for(const e of ply.panel.querySelectorAll('[data-v]')){const s=PLY_SLIDERS.find(x=>x.k===e.dataset.v),v=sh[s.k]??(s.k==='height'?1.78:0);
  e.textContent=s.f?s.f(v):s.lo===0?(v<0.05?'None':Math.round(v*100)+'%'):(Math.abs(v)<0.08?'Average':v<0?(v<-0.6?'Much less':'Less'):(v>0.6?'Much more':'More'))}}
// the camera circles round him, the panel's side kept clear: the whole of him, or his face (Face, Skin and hair)
function plyCam(dt){const c=ply.cam,g=wkMdl.g,H=(g&&g.userData.height)||1.78,f=ply.cam.fk=(ply.cam.fk??0)+((c.face?1:0)-(ply.cam.fk??0))*Math.min(1,dt*5);
  const d=c.d*(1-f*0.68),ty=wk.y+H*(0.55+f*0.38),yaw=wk.yaw+c.yaw,sx=Math.sin(yaw),cz=Math.cos(yaw),wide=innerWidth>700,sh=wide?d*0.22:0;
  const tx=wk.x+cz*sh,tz=wk.z-sx*sh,cy=ty+Math.sin(c.pitch)*d,lift=wide?0:-d*0.18;
  camera.position.set(tx+sx*Math.cos(c.pitch)*d,cy+lift,tz+cz*Math.cos(c.pitch)*d);camera.lookAt(tx,ty+lift,tz);camera.updateMatrixWorld();walker.visible=true}
// drag to turn him, the wheel closer and further
{const cv=renderer.domElement;
  cv.addEventListener('pointerdown',e=>{if(ply.on)ply.cam.drag={x:e.clientX,y:e.clientY}});
  addEventListener('pointermove',e=>{const D=ply.cam.drag;if(!ply.on||!D)return;ply.cam.yaw-=(e.clientX-D.x)*0.008;ply.cam.pitch=Math.max(-0.5,Math.min(0.7,ply.cam.pitch+(e.clientY-D.y)*0.004));D.x=e.clientX;D.y=e.clientY});
  addEventListener('pointerup',()=>{ply.cam.drag=null});
  cv.addEventListener('wheel',e=>{if(ply.on)ply.cam.d=Math.max(1.4,Math.min(5,ply.cam.d*(1+e.deltaY*0.001)))},{passive:true})}
