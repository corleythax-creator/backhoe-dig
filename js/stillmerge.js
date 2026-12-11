// Corley's Island: still things drawn together (item 188). The bridges, the town's streets and lots, the Family
// Island and the far land are built from hundreds of small separate meshes that never move (a railing, a post, a kerb,
// a deck board), and each one in view costs a draw call: from Main Street by day about 200 of the frame's 650 view
// draws. Here the still, solid meshes those files add that share a material (and the same shadow flags, layers and
// draw order) and stand in the same part of the map (a 240 m square) are joined into one mesh in world space, drawn
// in their place: the same triangles and the same picture in fewer draws (Main Street by day, headless: 945 to 888).
// Nothing about the things themselves changes. A joined mesh is hidden by taking it off every layer (the renderer,
// the shadows and far-cull all skip such a mesh; .visible stays the game's own), and each is watched: if it moves,
// hides, changes its shape, material or flags, its group is taken apart at once and it draws by itself again (joined
// again once it has been still a while). The map editor takes everything apart while it is open (things are picked
// and moved one by one there). Left alone: see-through, instanced and skinned meshes, signs that sharpen as you come
// near, anything with a draw hook of its own, big meshes (they gain nothing) and shadow stand-ins.
// Off with Tuning stillMerge 0. smStats() says what is joined.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const SM={src:{bridges:1,mainland:1,family:1,scenery:1,marina:1,waterfront:1,square:1,suburbs:1,jessica:1,dexter:1},cell:240,maxV:6000,groups:new Map(),of:new WeakMap(),cool:new WeakMap(),
  why:{},todo:[],scanT:0,chk:0,go:0,on:false,root:null,draws:0,made:0,undone:0};
function smMask(o){const U=o.userData;return U.fcMask!==undefined?(U.fcMask|o.layers.mask):o.layers.mask}
function smSig(g){let s=g.index?'i':'n';const A=g.attributes;for(const k of Object.keys(A).sort()){const a=A[k];if(a.isInterleavedBufferAttribute||a.isInstancedBufferAttribute||(k==='position'||k==='normal')&&!(a.array instanceof Float32Array))return '';s+='|'+k+a.itemSize+a.array.constructor.name[0]+a.array.BYTES_PER_ELEMENT+(a.normalized?'n':'')}return s}
function smShown(o){for(let q=o;q;q=q.parent)if(!q.visible)return false;return true}
// may this mesh be joined, and under which key
function smKey(o,now){if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||o.isBatchedMesh||!o.frustumCulled||!o.geometry||SM.of.has(o))return '';
  const U=o.userData,m=o.material,g=o.geometry;if(U.shProxy||U.sign||U.sm||U.terFar||U.noMerge||Array.isArray(m)||!m||m.transparent||m.alphaTest>0&&m.alphaToCoverage)return '';
  if(o.onBeforeRender!==THREE.Object3D.prototype.onBeforeRender||o.onAfterRender!==THREE.Object3D.prototype.onAfterRender||o.customDepthMaterial||o.morphTargetInfluences)return '';
  const P=g.attributes.position;if(!P||P.count<3||P.count>SM.maxV||g.drawRange.start!==0||g.drawRange.count!==Infinity||g.morphAttributes.position)return '';
  const mask=smMask(o);if(!mask||!smShown(o))return '';const c=SM.cool.get(o);if(c&&now<c)return '';
  const sig=smSig(g);if(!sig)return '';if(!g.boundingSphere)g.computeBoundingSphere();
  const e=o.matrixWorld.elements,s=g.boundingSphere.center,x=e[0]*s.x+e[4]*s.y+e[8]*s.z+e[12],z=e[2]*s.x+e[6]*s.y+e[10]*s.z+e[14];if(!isFinite(x+z))return '';
  return m.uuid+'|'+(o.castShadow?1:0)+(o.receiveShadow?1:0)+(U.farSm?1:0)+(U.keep?1:0)+'|'+mask+'|'+o.renderOrder+'|'+Math.floor(x/SM.cell)+','+Math.floor(z/SM.cell)+'|'+sig}
// the meshes those files added that could be joined, by key (only keys with two or more, and not joined already)
function smScan(){const by=new Map(),now=performance.now();
  for(const top of scene.children){const U=top.userData;if(!top.visible||!U.pfSrc||!SM.src[U.pfSrc]||U.sm)continue;
    top.traverseVisible(o=>{const k=smKey(o,now);if(!k)return;const key=U.pfSrc+'|'+k;let L=by.get(key);if(!L)by.set(key,L=[]);L.push(o)})}
  SM.todo.length=0;for(const [key,L] of by)if(L.length>1&&!SM.groups.has(key))SM.todo.push([key,L]);
  SM.todo.sort((a,b)=>a[1].length-b[1].length)}
const _smV=new THREE.Vector3(),_smN=new THREE.Matrix3();
function smJoin(key,L){let nv=0,ni=0;const g0=L[0].geometry,idx=!!g0.index;
  for(const o of L){nv+=o.geometry.attributes.position.count;ni+=idx?o.geometry.index.count:0}
  const out=new THREE.BufferGeometry(),A={};
  for(const k in g0.attributes){const a=g0.attributes[k];A[k]=new a.array.constructor(nv*a.itemSize)}
  const I=idx?(nv>65535?new Uint32Array(ni):new Uint16Array(ni)):null;let vo=0,io=0;const src=[];
  for(const o of L){const g=o.geometry,M=o.matrixWorld,n=g.attributes.position.count,flip=M.determinant()<0;_smN.getNormalMatrix(M);
    for(const k in A){const a=g.attributes[k],arr=A[k],sz=a.itemSize,o0=vo*sz;
      if(k==='position'){for(let i=0;i<n;i++){_smV.fromBufferAttribute(a,i).applyMatrix4(M);arr[o0+i*3]=_smV.x;arr[o0+i*3+1]=_smV.y;arr[o0+i*3+2]=_smV.z}}
      else if(k==='normal'&&!a.normalized&&sz===3){for(let i=0;i<n;i++){_smV.fromBufferAttribute(a,i).applyMatrix3(_smN).normalize();arr[o0+i*3]=_smV.x;arr[o0+i*3+1]=_smV.y;arr[o0+i*3+2]=_smV.z}}
      else if(k==='tangent'&&sz===4){for(let i=0;i<n;i++){_smV.fromBufferAttribute(a,i).transformDirection(M);arr[o0+i*4]=_smV.x;arr[o0+i*4+1]=_smV.y;arr[o0+i*4+2]=_smV.z;arr[o0+i*4+3]=a.getW(i)*(flip?-1:1)}}
      else arr.set(a.array.length===n*sz?a.array:a.array.subarray(0,n*sz),o0)}
    if(idx){const ix=g.index.array,c=ix.length;if(flip)for(let i=0;i+2<c;i+=3){I[io+i]=vo+ix[i];I[io+i+1]=vo+ix[i+2];I[io+i+2]=vo+ix[i+1]}else for(let i=0;i<c;i++)I[io+i]=vo+ix[i];io+=c}
    else if(flip)for(const k in A){const arr=A[k],sz=g.attributes[k].itemSize;for(let t=0;t+2<n;t+=3){const a=(vo+t+1)*sz,b=(vo+t+2)*sz;for(let j=0;j<sz;j++){const w=arr[a+j];arr[a+j]=arr[b+j];arr[b+j]=w}}}
    vo+=n;src.push({o,m:Float64Array.from(M.elements),g:g.id,pv:g.attributes.position.version,mat:o.material,cs:o.castShadow,rs:o.receiveShadow,ro:o.renderOrder,mask:smMask(o)})}
  for(const k in A){const a=g0.attributes[k];out.setAttribute(k,new THREE.BufferAttribute(A[k],a.itemSize,a.normalized))}
  if(I)out.setIndex(new THREE.BufferAttribute(I,1));out.computeBoundingSphere();out.computeBoundingBox();
  const f=L[0],mesh=new THREE.Mesh(out,f.material);mesh.castShadow=f.castShadow;mesh.receiveShadow=f.receiveShadow;mesh.renderOrder=f.renderOrder;mesh.layers.mask=src[0].mask;
  mesh.matrixAutoUpdate=false;mesh.name='sm:'+key.split('|')[0];mesh.userData.sm=true;mesh.userData.farSm=!!f.userData.farSm;if(f.userData.keep)mesh.userData.keep=f.userData.keep;
  const G={key,mesh,src};
  // the parts come off every layer (far-cull's own mask given back first: it leaves a mesh on no layer alone)
  for(const s of src){const o=s.o;if(typeof fcullShow==='function')fcullShow(o);o.layers.mask=0;SM.of.set(o,G)}
  smRoot(key.split('|')[0]).add(mesh);SM.groups.set(key,G);SM.draws+=src.length-1;SM.made++}
// one holder per file, marked as that file's, so the profiler and the tour still count the joined meshes under it
function smRoot(f){SM.root=SM.root||{};let r=SM.root[f];if(!r){r=SM.root[f]=new THREE.Group();r.name='sm:'+f;r.matrixAutoUpdate=false;r.userData.sm=true;r.userData.pfSrc=f;scene.add(r);r.userData.pfSrc=f}return r}
// (who: the part that changed. It waits 20 s before it may be joined again, and one that changes a second time is
// left to draw by itself for good: a gate, a float on the water, a flag. The group's other parts join again without it)
function smApart(G,who){if(!SM.groups.has(G.key))return;SM.groups.delete(G.key);
  for(const s of G.src){const o=s.o;if(SM.of.get(o)===G){SM.of.delete(o);if(!o.layers.mask)o.layers.mask=s.mask}}
  if(who){const U=who.userData;U.smOut=(U.smOut||0)+1;if(U.smOut>1)U.noMerge=true;else SM.cool.set(who,performance.now()+20000);SM.scanT=Math.min(SM.scanT,performance.now()+1500)}
  if(G.mesh.parent)G.mesh.parent.remove(G.mesh);G.mesh.geometry.dispose();SM.draws-=G.src.length-1;SM.undone++}
function smAllApart(){for(const G of [...SM.groups.values()])smApart(G,null);SM.todo.length=0}
// has anything in the group changed since it was joined
function smChanged(G){for(const s of G.src){const o=s.o,g=o.geometry;
    const w=o.layers.mask!==0||o.userData.fcMask!==undefined?'layers':o.material!==s.mat?'material':!g||g.id!==s.g||g.attributes.position.version!==s.pv?'shape':o.castShadow!==s.cs||o.receiveShadow!==s.rs?'shadow flags':o.renderOrder!==s.ro?'order':!smShown(o)?'hidden':'';
    if(w){SM.why[w]=(SM.why[w]||0)+1;return o}
    const e=o.matrixWorld.elements,m=s.m;for(let i=0;i<16;i++)if(e[i]!==m[i]){SM.why.moved=(SM.why.moved||0)+1;return o}}return null}
function smTick(){const now=performance.now();
  if(typeof LOADP!=='object'||!LOADP.done){SM.go=0;return}if(!SM.go)SM.go=now+6000;if(now<SM.go)return;
  const on=(TU.stillMerge??1)>0&&!edOn&&!(typeof bench==='object'&&bench.on)&&!renderer.xr.isPresenting&&!document.hidden;
  if(!on){if(SM.groups.size)smAllApart();SM.on=false;return}SM.on=true;
  // watch: a third of the groups each tick (all of them about three times a second)
  const Gs=[...SM.groups.values()],n=Math.ceil(Gs.length/3);for(let i=0;i<n&&Gs.length;i++){const G=Gs[(SM.chk+i)%Gs.length],who=smChanged(G);if(who)smApart(G,who)}SM.chk+=n;
  // join: a few milliseconds' worth each tick; look for more every 6 s
  if(!SM.todo.length&&now>SM.scanT){SM.scanT=now+6000;smScan()}
  const t0=performance.now();while(SM.todo.length&&performance.now()-t0<4){const [key,L]=SM.todo.pop(),t=performance.now(),ok=L.filter(o=>smKey(o,t)===key.slice(key.indexOf('|')+1));if(ok.length>1&&!SM.groups.has(key))smJoin(key,ok)}}
function smStats(){let v=0;for(const G of SM.groups.values())v+=G.mesh.geometry.attributes.position.count;return {why:SM.why,groups:SM.groups.size,drawsSaved:SM.draws,vertices:v,made:SM.made,undone:SM.undone,waiting:SM.todo.length}}
setInterval(smTick,110);
