// Corley's Island: the light townsfolk (Low and Medium graphics, and the stand-ins on High) made from the same people as
// High's: Human Forge's crowd files (models/people/island_<id>.glb: their winter clothes, hair and skin in one picture),
// so everyone looks the same on every Graphics level. Each one's 'md' mesh is stood with the arms hanging (the game
// swings the limbs itself, TF_GLSL), its bones' weights gathered into the game's nine parts, and written in the layout
// of tools/peds/pack_folk.py: folk.json, folk_hi.bin (md as it is), folk_lo.bin (cut to about LO triangles, the face
// apart from the rest, so that it keeps enough of its own to still be a face), folk/<id>.webp
// (1024 px) and folk_lo/<id>.webp (512 px).
//   node tools/peds/from_forge.mjs        then  node tools/ktx_people.mjs  (packs the pictures)
// Run it after new people are copied in from human-forge. (build_folk.py and pack_folk.py made the first ones.)
import fs from 'fs';import path from 'path';import os from 'os';import {execSync} from 'child_process';import {createRequire} from 'module';
import {fileURLToPath} from 'url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..','..'),DEPS=path.join(os.tmpdir(),'folk-deps');
if(!fs.existsSync(path.join(DEPS,'node_modules','@gltf-transform')))
  execSync(`npm install --silent --no-audit --no-fund --prefix "${DEPS}" @gltf-transform/core@4 @gltf-transform/extensions@4 meshoptimizer@0.22 three@0.170.0 sharp@0.34`,{stdio:'inherit'});
const need=createRequire(path.join(DEPS,'x.js')),{NodeIO}=need('@gltf-transform/core'),{ALL_EXTENSIONS}=need('@gltf-transform/extensions'),{MeshoptDecoder,MeshoptSimplifier}=need('meshoptimizer'),T=need('three'),sharp=need('sharp');
const LO=2900,FACE=1000,BODY=2350,OUT=path.join(ROOT,'models/peds'),IN=path.join(ROOT,'models/people');
await MeshoptDecoder.ready;await MeshoptSimplifier.ready;MeshoptSimplifier.useExperimentalFeatures=true;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const FING=/^(lowerarm|hand|thumb|index|middle|ring|pinky)/;
const partOf=b=>{const s=/_l$/.test(b)?0:/_r$/.test(b)?1:-1,n=b.slice(0,-2);return s<0?0:n==='thigh'?1+s:n==='upperarm'?3+s:/^(calf|foot|ball)/.test(n)?5+s:FING.test(n)?7+s:0};
const clean=(v,a,b)=>Math.min(b,Math.max(a,v));
function mesh(P,N,U,S,I){// the used corners only, then the bytes
  const at=new Map(),keep=[];const idx=Array.from(I,i=>{if(!at.has(i)){at.set(i,keep.length);keep.push(i)}return at.get(i)}),n=keep.length,u32=n>65535;
  const p=new Int16Array(n*3),o=new Int8Array(n*4),u=new Uint16Array(n*2),k=new Uint8Array(n*4);
  keep.forEach((i,j)=>{for(let c=0;c<3;c++){p[j*3+c]=Math.round(P[i*3+c]*1000);o[j*4+c]=Math.round(N[i*3+c]*127);k[j*4+c]=S[i*3+c]}for(let c=0;c<2;c++)u[j*2+c]=Math.round(clean(U[i*2+c],0,1)*65535)});
  const out={nv:n,ni:idx.length,u32},parts=[['p',p],['n',o],['uv',u],['sk',k],['i',u32?Uint32Array.from(idx):Uint16Array.from(idx)]],b=[];let len=0;
  for(const [key,a] of parts){out[key]=len;const q=Buffer.from(a.buffer,a.byteOffset,a.byteLength),pad=(4-q.length%4)%4;b.push(q,Buffer.alloc(pad));len+=q.length+pad}
  out.tris=idx.length/3;return [out,Buffer.concat(b)]}
// a mesh's triangles in two: the connected piece with the most of them at the height of the head (its face, neck and
// ears) and everything else
function faceOf(P,I,h){const at=new Map(),id=[],up=[],find=x=>{while(up[x]!==x)x=up[x]=up[up[x]];return x};
  for(let i=0;i<P.length/3;i++){const k=[0,1,2].map(c=>Math.round(P[i*3+c]*1e4)).join();if(!at.has(k)){at.set(k,up.length);up.push(up.length)}id.push(at.get(k))}
  for(let i=0;i<I.length;i+=3)for(const j of [1,2])up[find(id[I[i]])]=find(id[I[i+j]]);
  const n=new Map();for(let i=0;i<I.length;i+=3)if(P[I[i]*3+1]>h*0.87){const k=find(id[I[i]]);n.set(k,(n.get(k)||0)+1)}
  const top=[...n].sort((a,b)=>b[1]-a[1])[0][0],a=[],b=[];for(let i=0;i<I.length;i+=3)(find(id[I[i]])===top?a:b).push(I[i],I[i+1],I[i+2]);
  return [Uint32Array.from(a),Uint32Array.from(b)]}
// smoother normals for a mesh cut down to few triangles: at each point, the average of the fullest mesh's (its 'hi'
// level: Q, M) round it, nearer ones counting more, and only those that face much the same way (so a lapel or a pocket
// keeps its edge). rad: how far to look (m), wide for cloth, whose big triangles showed one by one, small for the face
function smoothN(P,N,Q,M,rad){const c=0.04,G=new Map(),key=(x,y,z)=>x*73856093^y*19349663^z*83492791,cell=v=>Math.floor(v/c),out=new Float32Array(N.length);
  for(let i=0;i<Q.length/3;i++){const k=key(cell(Q[i*3]),cell(Q[i*3+1]),cell(Q[i*3+2]));if(!G.has(k))G.set(k,[]);G.get(k).push(i)}
  for(let i=0;i<P.length/3;i++){const [x,y,z]=P.subarray(i*3,i*3+3),n=N.subarray(i*3,i*3+3),r=rad(i),R=Math.ceil(2*r/c),seen=new Set();let a=n[0]*0.02,b=n[1]*0.02,d=n[2]*0.02;
    for(let u=-R;u<=R;u++)for(let v=-R;v<=R;v++)for(let w=-R;w<=R;w++){const k=key(cell(x)+u,cell(y)+v,cell(z)+w);if(seen.has(k))continue;seen.add(k);
      for(const j of G.get(k)||[]){const q=((Q[j*3]-x)**2+(Q[j*3+1]-y)**2+(Q[j*3+2]-z)**2)/(r*r);if(q>4)continue;
        const f=n[0]*M[j*3]+n[1]*M[j*3+1]+n[2]*M[j*3+2];if(f<0.3)continue;const g=Math.exp(-q)*(f-0.3);a+=M[j*3]*g;b+=M[j*3+1]*g;d+=M[j*3+2]*g}}
    const l=Math.hypot(a,b,d)||1;out[i*3]=a/l;out[i*3+1]=b/l;out[i*3+2]=d/l}
  return out}
const all=a=>{const n=a.getCount(),k=a.getElementSize(),o=new Float32Array(n*k),e=[];for(let i=0;i<n;i++)o.set(a.getElement(i,e),i*k);return o};
const chars=JSON.parse(fs.readFileSync(path.join(OUT,'peds.json'))).chars,res={v:1,chars:[]},bins={hi:[],lo:[]},len={hi:0,lo:0};
for(const c of chars){
  const doc=await io.read(path.join(IN,`island_${c.id}.glb`)),R=doc.getRoot(),me=R.listMeshes().find(m=>/_md$/.test(m.getName())),pr=me.listPrimitives()[0],skin=R.listSkins()[0],J=skin.listJoints();
  // the skeleton as three.js objects, the arms turned to hang a little out from the sides
  const obj=new Map(),mk=(n,parent)=>{const o=new T.Object3D();o.name=n.getName();o.position.fromArray(n.getTranslation());o.quaternion.fromArray(n.getRotation());o.scale.fromArray(n.getScale());obj.set(n,o);if(parent)parent.add(o);for(const k of n.listChildren())mk(k,o);return o};
  const top=new T.Object3D();for(const n of R.listScenes()[0].listChildren())top.add(mk(n));top.updateMatrixWorld(true);
  const B=n=>[...obj.values()].find(o=>o.name===n),pos=o=>o.getWorldPosition(new T.Vector3());
  const aim=(b,k,d)=>{const o=B(b),q=new T.Quaternion().setFromUnitVectors(pos(B(k)).sub(pos(o)).normalize(),new T.Vector3(...d).normalize()),w=q.multiply(o.getWorldQuaternion(new T.Quaternion()));
    o.quaternion.copy(o.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(w));top.updateMatrixWorld(true)};
  for(const [s,x] of [['l',1],['r',-1]]){aim('upperarm_'+s,'lowerarm_'+s,[x*Math.sin(7*Math.PI/180),-1,-0.02]);aim('lowerarm_'+s,'hand_'+s,[x*Math.sin(6*Math.PI/180),-1,-0.02+0.06])}
  const inv=skin.getInverseBindMatrices(),M=J.map((n,i)=>obj.get(n).matrixWorld.clone().multiply(new T.Matrix4().fromArray(inv.getElement(i,[])))),part=J.map(n=>partOf(n.getName()));
  const A=k=>pr.getAttribute(k),n=A('POSITION').getCount(),P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2),S=new Uint8Array(n*3),v=new T.Vector3(),w=new T.Vector3(),m=new T.Matrix4();
  const P0=all(A('POSITION')),I0=Uint32Array.from(pr.getIndices().getArray()),onFace=new Uint8Array(n);for(const i of faceOf(P0,I0,c.h)[0])onFace[i]=1;
  const full=R.listMeshes().find(m=>/_hi$/.test(m.getName())).listPrimitives()[0],N0=smoothN(P0,all(A('NORMAL')),all(full.getAttribute('POSITION')),all(full.getAttribute('NORMAL')),i=>onFace[i]?0.006:0.03);
  for(let i=0;i<n;i++){const j=A('JOINTS_0').getElement(i,[]),g=A('WEIGHTS_0').getElement(i,[]),t=g[0]+g[1]+g[2]+g[3]||1,W=new Array(9).fill(0);m.elements.fill(0);
    for(let k=0;k<4;k++)if(g[k]){for(let e=0;e<16;e++)m.elements[e]+=M[j[k]].elements[e]*g[k]/t;W[part[j[k]]]+=g[k]/t}
    v.fromArray(A('POSITION').getElement(i,[])).applyMatrix4(m).toArray(P,i*3);w.fromArray(N0,i*3).transformDirection(m).toArray(N,i*3);
    const uv=A('TEXCOORD_0').getElement(i,[]);U[i*2]=uv[0];U[i*2+1]=1-uv[1];
    const o=W.map((x,k)=>[x,k]).sort((a,b)=>b[0]-a[0]),two=o[1][0]>0.02;S[i*3]=o[0][1];S[i*3+1]=two?o[1][1]:o[0][1];S[i*3+2]=two?Math.round(255*o[1][0]/(o[0][0]+o[1][0])):0}
  const I=Uint32Array.from(pr.getIndices().getArray()),at=new Float32Array(n*5);for(let i=0;i<n;i++){at.set(N.subarray(i*3,i*3+3),i*5);at.set(U.subarray(i*2,i*2+2),i*5+3)}
  // the light mesh: the face (the skin's own piece of the mesh, faceOf) cut by itself, else the cut-down spends it on hems and hair
  const cut=(X,n)=>X.length>n*3?MeshoptSimplifier.simplifyWithAttributes(X,P,3,at,5,[0.3,0.3,0.3,1,1],null,n*3,0.05,[])[0]:X;
  const [face,rest]=faceOf(P,I,c.h),nf=Math.min(FACE,face.length/3),L=I.length>LO*3?Uint32Array.from([...cut(face,nf),...cut(rest,BODY)]):I;
  const y=b=>+pos(B(b)).y.toFixed(4),rec={id:c.id,h:c.h,joint:{hip:y('thigh_l'),knee:y('calf_l'),shoulder:y('upperarm_l'),elbow:y('lowerarm_l')}};
  for(const [k,X] of [['hi',I],['lo',L]]){const [info,data]=mesh(P,N,U,S,X);for(const q of ['p','n','uv','sk','i'])info[q]+=len[k];len[k]+=data.length;bins[k].push(data);rec[k]=info}
  res.chars.push(rec);
  const img=pr.getMaterial().getBaseColorTexture().getImage();
  await sharp(img).resize(1024,1024,{kernel:'lanczos3'}).webp({quality:82,effort:4}).toFile(path.join(OUT,'folk',c.id+'.webp'));
  await sharp(img).resize(512,512,{kernel:'lanczos3'}).webp({quality:80,effort:4}).toFile(path.join(OUT,'folk_lo',c.id+'.webp'));
  let y1=0;for(let i=0;i<n;i++)y1=Math.max(y1,P[i*3+1]);console.log(c.id,rec.hi.tris,rec.lo.tris,'top',y1.toFixed(2),'of',c.h)}
for(const k in bins)fs.writeFileSync(path.join(OUT,`folk_${k}.bin`),Buffer.concat(bins[k]));
fs.writeFileSync(path.join(OUT,'folk.json'),JSON.stringify(res));console.log('hi',len.hi,'lo',len.lo);
